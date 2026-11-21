import { NextResponse, type NextRequest } from 'next/server';
import { eq, or } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import {
  clusters,
  developments,
  maintenanceInvoices,
  parcels,
  paymentProofs,
  supportTickets,
  units,
} from '@/shared/db/schema';
import { getApiSessionContext } from '@/server/services/session.service';
import { getStorageDriver } from '@/shared/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ADMIN_ROLES = new Set(['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN']);
const RESIDENT_ROLES = new Set(['RESIDENT_OWNER', 'RESIDENT_TENANT']);

export async function GET(
  _request: NextRequest,
  contextParams: { params: Promise<{ path: string[] }> | { path: string[] } }
) {
  try {
    const session = await getApiSessionContext('protected');
    if (!session) {
      return NextResponse.json({ error: 'No autorizado. Se requiere sesión activa.' }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(contextParams.params);
    const segments = resolvedParams.path ?? [];
    if (segments.length < 2) {
      return NextResponse.json({ error: 'Ruta de archivo inválida.' }, { status: 400 });
    }

    // Comprobación anti-path-traversal estricta
    if (segments.some((part) => !part || part === '.' || part === '..' || part.includes('\0') || part.includes('\\'))) {
      return NextResponse.json({ error: 'Intento de navegación de ruta no permitido.' }, { status: 400 });
    }

    let folder = 'receipts';
    let pathTenantId = '';
    let fileName = '';
    let relativePath = '';

    // Manejar formato: /api/files/<folder>/<tenantId>/<filename> o /api/files/<tenantId>/<filename>
    if (segments.length >= 3) {
      folder = segments[0];
      pathTenantId = segments[1];
      fileName = segments.slice(2).join('/');
      relativePath = `${folder}/${pathTenantId}/${fileName}`;
    } else {
      pathTenantId = segments[0];
      fileName = segments[1];
      relativePath = `${pathTenantId}/${fileName}`;
    }

    if (!UUID_PATTERN.test(pathTenantId)) {
      return NextResponse.json({ error: 'Identificador de organización inválido.' }, { status: 400 });
    }

    const allowedClusterIds = new Set([
      session.clusterId,
      ...session.assignedClusters.map((c) => c.id),
    ]);

    let authorized = false;

    if (session.role === 'SUPERUSER') {
      authorized = true;
    } else if (folder === 'receipts') {
      // 1. COMPROBANTES DE PAGO: Solo Admin del clúster o Residente titular/pagador
      if (ADMIN_ROLES.has(session.role)) {
        if (session.role === 'TENANT_ADMIN') {
          authorized = session.tenantId === pathTenantId;
        } else {
          // LOCAL_ADMIN: debe pertenecer a su clúster asignado
          const [proofRecord] = await db
            .select({ clusterId: units.clusterId, tenantId: developments.tenantId })
            .from(paymentProofs)
            .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentProofs.invoiceId))
            .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
            .innerJoin(clusters, eq(clusters.id, units.clusterId))
            .innerJoin(developments, eq(developments.id, clusters.developmentId))
            .where(
              or(
                eq(paymentProofs.proofFileUrl, relativePath),
                eq(paymentProofs.proofFileUrl, `/api/files/${relativePath}`),
                eq(paymentProofs.proofFileUrl, `/api/payments/receipt-view/${relativePath}`)
              )
            )
            .limit(1);

          if (proofRecord) {
            authorized = proofRecord.tenantId === session.tenantId && allowedClusterIds.has(proofRecord.clusterId);
          } else {
            authorized = session.tenantId === pathTenantId;
          }
        }
      } else if (RESIDENT_ROLES.has(session.role)) {
        const [proofRecord] = await db
          .select({ uploadedBy: paymentProofs.uploadedBy, unitId: units.id })
          .from(paymentProofs)
          .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentProofs.invoiceId))
          .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
          .where(
            or(
              eq(paymentProofs.proofFileUrl, relativePath),
              eq(paymentProofs.proofFileUrl, `/api/files/${relativePath}`),
              eq(paymentProofs.proofFileUrl, `/api/payments/receipt-view/${relativePath}`)
            )
          )
          .limit(1);

        if (proofRecord) {
          authorized =
            proofRecord.uploadedBy === session.userId ||
            (Boolean(session.unitId) && proofRecord.unitId === session.unitId);
        } else {
          authorized = pathTenantId === session.tenantId && Boolean(session.unitId);
        }
      }
    } else if (folder === 'tickets') {
      // 2. FOTOGRAFÍAS DE INCIDENCIAS/TICKETS
      if (ADMIN_ROLES.has(session.role)) {
        if (session.role === 'TENANT_ADMIN') {
          authorized = session.tenantId === pathTenantId;
        } else {
          // LOCAL_ADMIN: clúster asignado
          const [ticket] = await db
            .select({ clusterId: units.clusterId })
            .from(supportTickets)
            .innerJoin(units, eq(units.id, supportTickets.unitId))
            .where(
              or(
                eq(supportTickets.photoUrl, relativePath),
                eq(supportTickets.photoUrl, `/api/files/${relativePath}`)
              )
            )
            .limit(1);

          authorized = ticket ? allowedClusterIds.has(ticket.clusterId) : session.tenantId === pathTenantId;
        }
      } else if (RESIDENT_ROLES.has(session.role)) {
        const [ticket] = await db
          .select({ createdBy: supportTickets.createdBy, unitId: supportTickets.unitId })
          .from(supportTickets)
          .where(
            or(
              eq(supportTickets.photoUrl, relativePath),
              eq(supportTickets.photoUrl, `/api/files/${relativePath}`)
            )
          )
          .limit(1);

        if (ticket) {
          authorized = ticket.createdBy === session.userId || ticket.unitId === session.unitId;
        } else {
          authorized = pathTenantId === session.tenantId && Boolean(session.unitId);
        }
      }
    } else if (folder === 'parcels') {
      // 3. FOTOGRAFÍAS DE PAQUETERÍA
      if (session.role === 'SECURITY_GUARD' || ADMIN_ROLES.has(session.role)) {
        authorized = session.tenantId === pathTenantId;
      } else if (RESIDENT_ROLES.has(session.role)) {
        const [parcel] = await db
          .select({ unitId: parcels.unitId })
          .from(parcels)
          .where(
            or(
              eq(parcels.photoUrl, relativePath),
              eq(parcels.photoUrl, `/api/files/${relativePath}`)
            )
          )
          .limit(1);

        authorized = parcel ? parcel.unitId === session.unitId : pathTenantId === session.tenantId;
      }
    } else {
      // Otras carpetas generales (amenidades, etc.): solo usuarios del tenant
      authorized = session.tenantId === pathTenantId;
    }

    if (!authorized) {
      return NextResponse.json(
        { error: 'No tienes permiso para visualizar o descargar este archivo.' },
        { status: 403 }
      );
    }

    const driver = getStorageDriver();
    let fileResult;
    try {
      fileResult = await driver.read(relativePath);
    } catch (err: any) {
      // Soporte retrocompatible: buscar en subcarpeta receipts/ si se consultó directamente por UUID
      try {
        if (!relativePath.startsWith('receipts/')) {
          fileResult = await driver.read(`receipts/${relativePath}`);
        } else {
          throw err;
        }
      } catch {
        return NextResponse.json({ error: 'Archivo no encontrado.' }, { status: 404 });
      }
    }

    const safeFilename = fileName.split('/').pop() || 'archivo';
    const isPdf = fileResult.mimeType === 'application/pdf';

    return new NextResponse(new Uint8Array(fileResult.buffer), {
      status: 200,
      headers: {
        'Content-Type': fileResult.mimeType,
        'Content-Length': String(fileResult.buffer.length),
        'Content-Disposition': `${isPdf ? 'inline' : 'inline'}; filename="${safeFilename}"`,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error en Route Handler /api/files:', error);
    return NextResponse.json({ error: 'Error interno al recuperar el archivo.' }, { status: 500 });
  }
}
