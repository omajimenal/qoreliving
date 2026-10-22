import { and, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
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

  // 1. Intentar buscar por ID en la base de datos
  try {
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
      passData = {
        passId: row.pass.id,
        token: tokenParam ?? row.pass.qrToken ?? row.pass.tokenHash,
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
  } catch (err) {
    console.warn('Advertencia DB al consultar pase público:', err);
  }

  // 2. Si no se encontró por DB pero viene token JWT firmado
  if (!passData && tokenParam) {
    try {
      const { payload } = await jwtVerify(tokenParam, getSessionSecretForAuth());
      if (payload.type === 'VISITOR_PASS') {
        passData = {
          passId: typeof payload.passId === 'string' ? payload.passId : id,
          token: tokenParam,
          unitNumber: typeof payload.unitNumber === 'string' ? payload.unitNumber : 'Casa 01',
          clusterName: typeof payload.clusterName === 'string' ? payload.clusterName : 'Senderos Mz 18 Lt 1',
          developmentName: typeof payload.developmentName === 'string' ? payload.developmentName : 'Los Héroes Tecámac',
          hostName: typeof payload.hostName === 'string' ? payload.hostName : 'Residente QoreLiving',
          visitorName: typeof payload.visitorName === 'string' ? payload.visitorName : 'Visitante',
          accessType: payload.accessType === 'VEHICLE' ? 'VEHICLE' : 'PEDESTRIAN',
          vehiclePlates: typeof payload.vehiclePlates === 'string' ? payload.vehiclePlates : undefined,
          validFrom: typeof payload.validFrom === 'string' ? payload.validFrom : new Date().toISOString(),
          validUntil: typeof payload.validUntil === 'string' ? payload.validUntil : new Date(Date.now() + 86400000).toISOString(),
          status: 'ACTIVE',
        };
      }
    } catch {}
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
