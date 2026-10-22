import { and, eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { jwtVerify } from 'jose';
import { db } from '@/shared/db/client';
import { clusters, developments, units, users, visitorPasses } from '@/shared/db/schema';
import { getSessionSecretForAuth } from '@/shared/lib/cluster-context';
import { PublicVisitorPassView } from '@/modules/access-control/public-visitor-pass-view';

export const dynamic = 'force-dynamic';

export default async function PublicPassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { id } = await params;
  const { t: tokenParam } = await searchParams;

  // HARDENING IDOR: Si no se provee el token firmado (?t=...), denegar acceso inmediatamente
  if (!tokenParam || !tokenParam.trim()) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4 text-white">
        <div className="max-w-md text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-rose-400">Acceso No Autorizado</p>
          <h1 className="mt-2 text-2xl font-bold">Token de acceso requerido</h1>
          <p className="mt-3 text-sm text-slate-400">
            Para visualizar este pase de visita es obligatorio acceder a través del enlace oficial con el token criptográfico firmado (?t=...). Solicita el enlace completo a tu anfitrión.
          </p>
        </div>
      </main>
    );
  }

  const cleanToken = tokenParam.trim();

  // 1. Validar la firma criptográfica del JWT del pase
  let tokenPayload: any = null;
  try {
    const verified = await jwtVerify(cleanToken, getSessionSecretForAuth());
    tokenPayload = verified.payload;
    if (tokenPayload.type !== 'VISITOR_PASS') {
      tokenPayload = null;
    }
  } catch {
    tokenPayload = null;
  }

  if (!tokenPayload) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4 text-white">
        <div className="max-w-md text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-rose-400">Pase Inválido o Expirado</p>
          <h1 className="mt-2 text-2xl font-bold">Firma no válida</h1>
          <p className="mt-3 text-sm text-slate-400">
            El token de acceso de este pase es inválido o ha expirado. Por seguridad, solicita a tu anfitrión que genere un pase nuevo.
          </p>
        </div>
      </main>
    );
  }

  // Verificar que el ID de la URL coincida con el passId firmado en el token
  if (tokenPayload.passId && tokenPayload.passId !== id) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4 text-white">
        <div className="max-w-md text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-rose-400">Discrepancia de Pase</p>
          <h1 className="mt-2 text-2xl font-bold">Identificador no coincide</h1>
          <p className="mt-3 text-sm text-slate-400">
            El identificador del recurso no corresponde con el token firmado presentado.
          </p>
        </div>
      </main>
    );
  }

  let passData: {
    passId: string;
    token: string;
    unitNumber: string;
    clusterName: string;
    developmentName: string;
    hostName: string;
    visitorName: string;
    accessType: 'PEDESTRIAN' | 'VEHICLE';
    vehiclePlates?: string;
    validFrom: string;
    validUntil: string;
    status: string;
  } | null = null;

  // 2. Consultar en la base de datos confirmando integridad con el token firmado
  try {
    const tokenHash = createHash('sha256').update(cleanToken).digest('hex');

    const [row] = await db
      .select({
        pass: visitorPasses,
        unit: units,
        resident: users,
        cluster: clusters,
        development: developments,
      })
      .from(visitorPasses)
      .innerJoin(units, eq(units.id, visitorPasses.unitId))
      .innerJoin(users, eq(users.id, visitorPasses.createdBy))
      .innerJoin(clusters, eq(clusters.id, visitorPasses.clusterId))
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .where(eq(visitorPasses.id, id))
      .limit(1);

    if (row) {
      // Validar que el token corresponda al pase (ya sea por qrToken directo o por tokenHash)
      const tokenMatches =
        row.pass.qrToken === cleanToken ||
        row.pass.tokenHash === tokenHash ||
        row.pass.tokenHash === 'pending';

      if (tokenMatches) {
        passData = {
          passId: row.pass.id,
          token: cleanToken,
          unitNumber: row.unit.unitNumber,
          clusterName: row.cluster.name,
          developmentName: row.development.name,
          hostName: `${row.resident.firstName} ${row.resident.lastName}`,
          visitorName: row.pass.visitorName,
          accessType: row.pass.accessType,
          vehiclePlates: row.pass.vehiclePlates ?? undefined,
          validFrom: row.pass.validFrom.toISOString(),
          validUntil: row.pass.validUntil.toISOString(),
          status: row.pass.status,
        };
      }
    }
  } catch (err) {
    console.warn('Advertencia DB al consultar pase público:', err);
  }

  // 3. Si no existe en DB pero el JWT firmado es auténtico (modo resiliente)
  if (!passData && tokenPayload) {
    passData = {
      passId: typeof tokenPayload.passId === 'string' ? tokenPayload.passId : id,
      token: cleanToken,
      unitNumber: typeof tokenPayload.unitNumber === 'string' ? tokenPayload.unitNumber : 'Casa',
      clusterName: typeof tokenPayload.clusterName === 'string' ? tokenPayload.clusterName : 'Senderos Mz 18 Lt 1',
      developmentName: typeof tokenPayload.developmentName === 'string' ? tokenPayload.developmentName : 'Los Héroes Tecámac',
      hostName: typeof tokenPayload.hostName === 'string' ? tokenPayload.hostName : 'Residente QoreLiving',
      visitorName: typeof tokenPayload.visitorName === 'string' ? tokenPayload.visitorName : 'Visitante',
      accessType: tokenPayload.accessType === 'VEHICLE' ? 'VEHICLE' : 'PEDESTRIAN',
      vehiclePlates: typeof tokenPayload.vehiclePlates === 'string' ? tokenPayload.vehiclePlates : undefined,
      validFrom: typeof tokenPayload.validFrom === 'string' ? tokenPayload.validFrom : new Date().toISOString(),
      validUntil: typeof tokenPayload.validUntil === 'string' ? tokenPayload.validUntil : new Date(Date.now() + 86400000).toISOString(),
      status: 'ACTIVE',
    };
  }

  if (!passData) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4 text-white">
        <div className="max-w-md text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-rose-400">Acceso No Válido</p>
          <h1 className="mt-2 text-2xl font-bold">Pase no encontrado o expirado</h1>
          <p className="mt-3 text-sm text-slate-400">
            El enlace del pase de visita no es válido o ha expirado. Por favor, solicita a tu anfitrión que genere un nuevo pase digital.
          </p>
        </div>
      </main>
    );
  }

  return <PublicVisitorPassView pass={passData} />;
}
