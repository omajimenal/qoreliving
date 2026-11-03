import { readFile } from 'node:fs/promises';
import { NextResponse, type NextRequest } from 'next/server';
import { eq, or } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, developments, maintenanceInvoices, paymentProofs, units } from '@/shared/db/schema';
import { getApiSessionContext } from '@/server/services/session.service';
import { detectReceiptMimeType, resolveReceiptPath, StorageError } from '@/server/services/storage.service';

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
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(contextParams.params);
    const segments = resolvedParams.path ?? [];
    if (segments.length < 2) {
      return NextResponse.json({ error: 'Ruta de comprobante inválida.' }, { status: 400 });
    }

    const [pathTenantId, ...rest] = segments;
    if (!UUID_PATTERN.test(pathTenantId) || rest.some((part) => !part || part === '.' || part === '..')) {
      return NextResponse.json({ error: 'Ruta de comprobante inválida.' }, { status: 400 });
    }

    const relativePath = `${pathTenantId}/${rest.join('/')}`;
    const viewUrl = `/api/payments/receipt-view/${relativePath}`;

    // Buscar si el comprobante ya está enlazado en payment_proofs
    const [proofRecord] = await db
      .select({
        proofId: paymentProofs.id,
        uploadedBy: paymentProofs.uploadedBy,
        unitId: units.id,
        clusterId: units.clusterId,
        tenantId: developments.tenantId,
      })
      .from(paymentProofs)
      .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentProofs.invoiceId))
      .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
      .innerJoin(clusters, eq(clusters.id, units.clusterId))
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .where(or(eq(paymentProofs.proofFileUrl, viewUrl), eq(paymentProofs.proofFileUrl, relativePath)))
      .limit(1);

    let authorized = false;

    if (session.role === 'SUPERUSER') {
      authorized = true;
    } else if (ADMIN_ROLES.has(session.role)) {
      const allowedClusterIds = new Set([
        session.clusterId,
        ...session.assignedClusters.map((c) => c.id),
      ]);
      if (proofRecord) {
        if (session.role === 'TENANT_ADMIN') {
          authorized = proofRecord.tenantId === session.tenantId;
        } else {
          authorized =
            proofRecord.tenantId === session.tenantId && allowedClusterIds.has(proofRecord.clusterId);
        }
      } else {
        authorized = pathTenantId === session.tenantId;
      }
    } else if (RESIDENT_ROLES.has(session.role)) {
      if (proofRecord) {
        authorized =
          proofRecord.uploadedBy === session.userId ||
          (Boolean(session.unitId) && proofRecord.unitId === session.unitId);
      } else {
        // Pre-confirmación: el residente acaba de subir el comprobante en su propio tenant
        authorized = pathTenantId === session.tenantId && Boolean(session.unitId);
      }
    }

    if (!authorized) {
      return NextResponse.json({ error: 'No tienes permiso para visualizar este comprobante.' }, { status: 403 });
    }

    let fileBuffer: Buffer;
    try {
      const absolutePath = resolveReceiptPath(relativePath);
      fileBuffer = await readFile(absolutePath);
    } catch (err) {
      if (err instanceof StorageError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      return NextResponse.json({ error: 'Comprobante no encontrado.' }, { status: 404 });
    }

    const mimeType = detectReceiptMimeType(fileBuffer) ?? 'application/octet-stream';

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(fileBuffer.byteLength),
        'Cache-Control': 'private, max-age=300',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('[receipt-view] Error al servir comprobante:', error);
    return NextResponse.json({ error: 'Error al cargar el comprobante.' }, { status: 500 });
  }
}

