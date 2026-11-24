import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/shared/db/client';
import {
  clusters,
  developments,
  maintenanceInvoices,
  paymentProofs,
  units,
} from '@/shared/db/schema';
import { processPaymentInDb } from '@/modules/finance/billing-service';
import { getApiSessionContext } from '@/server/services/session.service';
import { getClusterTodayStr } from '@/shared/lib/timezone';
import { sendPushToUnitResidents, sendPushToUser } from '@/shared/lib/web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ADMIN_ROLES = new Set(['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER']);

const reviewProofSchema = z.object({
  proofId: z.string().uuid('Identificador de comprobante inválido.'),
  action: z.enum(['APPROVE', 'REJECT']),
  rejectionReason: z.string().trim().max(500).optional(),
});

export type ReviewProofResponse =
  | {
      ok: true;
      proofId: string;
      status: 'APPROVED' | 'REJECTED';
      receiptFolio?: string;
      message: string;
    }
  | {
      ok: false;
      code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'INVALID_INPUT' | 'NOT_FOUND' | 'ALREADY_REVIEWED' | 'INTERNAL_ERROR';
      message: string;
    };

class ReviewFlowError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: Exclude<ReviewProofResponse, { ok: true }>['code'],
    message: string
  ) {
    super(message);
    this.name = 'ReviewFlowError';
  }
}

function fail(
  status: number,
  code: Exclude<ReviewProofResponse, { ok: true }>['code'],
  message: string
) {
  return NextResponse.json<ReviewProofResponse>({ ok: false, code, message }, { status });
}

function mergeAdminNotes(
  existingNotes: string | null,
  patch: Record<string, unknown>
): string {
  if (!existingNotes) return JSON.stringify(patch);
  try {
    const parsed = JSON.parse(existingNotes);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return JSON.stringify({ ...parsed, ...patch });
    }
  } catch {
    // Si era texto plano previo, lo preservamos en `previousNotes`
  }
  return JSON.stringify({ previousNotes: existingNotes, ...patch });
}

export async function POST(request: NextRequest) {
  try {
    // 1. Validar sesión administrativa
    const session = await getApiSessionContext('protected');
    if (!session) {
      return fail(401, 'UNAUTHORIZED', 'Sesión no válida. Inicia sesión nuevamente.');
    }
    if (!ADMIN_ROLES.has(session.role)) {
      return fail(403, 'FORBIDDEN', 'No tienes permisos para aprobar o rechazar comprobantes.');
    }

    // 2. Validar payload
    const rawBody = await request.json().catch(() => null);
    const parsed = reviewProofSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Solicitud inválida.';
      return fail(400, 'INVALID_INPUT', firstIssue);
    }

    const { proofId, action, rejectionReason } = parsed.data;
    if (action === 'REJECT' && (!rejectionReason || rejectionReason.trim().length < 3)) {
      return fail(400, 'INVALID_INPUT', 'Indica un motivo de rechazo para notificar al residente.');
    }

    // 3. Transacción atómica
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          proof: paymentProofs,
          invoice: maintenanceInvoices,
          unit: units,
          cluster: clusters,
          development: developments,
        })
        .from(paymentProofs)
        .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentProofs.invoiceId))
        .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
        .innerJoin(clusters, eq(clusters.id, units.clusterId))
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(paymentProofs.id, proofId))
        .for('update')
        .limit(1);

      if (!row) {
        throw new ReviewFlowError(404, 'NOT_FOUND', 'No se encontró el comprobante solicitado.');
      }

      // Validar alcance de tenant / clúster
      const allowedClusters = new Set([
        session.clusterId,
        ...session.assignedClusters.map((c) => c.id),
      ]);

      if (session.role === 'LOCAL_ADMIN') {
        if (
          row.development.tenantId !== session.tenantId ||
          !allowedClusters.has(row.unit.clusterId)
        ) {
          throw new ReviewFlowError(
            403,
            'FORBIDDEN',
            'Este comprobante no pertenece a tu privada asignada.'
          );
        }
      } else if (session.role === 'TENANT_ADMIN') {
        if (row.development.tenantId !== session.tenantId) {
          throw new ReviewFlowError(
            403,
            'FORBIDDEN',
            'Este comprobante no pertenece a tu organización.'
          );
        }
      }

      const currentProofStatus = String(row.proof.status);
      if (currentProofStatus === 'APPROVED' || currentProofStatus === 'REJECTED') {
        throw new ReviewFlowError(
          409,
          'ALREADY_REVIEWED',
          'Este comprobante ya fue procesado anteriormente.'
        );
      }

      if (action === 'APPROVE') {
        const updatedNotes = mergeAdminNotes(row.proof.adminNotes, {
          stage: 'APPROVED',
          approvedBy: session.userId,
          approvedAt: new Date().toISOString(),
        });

        await tx
          .update(paymentProofs)
          .set({
            status: 'APPROVED',
            adminNotes: updatedNotes,
          })
          .where(eq(paymentProofs.id, row.proof.id));

        const amountToCredit = Number(row.proof.amountReported || row.invoice.amount).toFixed(2);
        const { receiptFolio } = await processPaymentInDb(tx, {
          invoiceId: row.invoice.id,
          unitId: row.unit.id,
          clusterId: row.unit.clusterId,
          adminId: session.userId,
          amount: amountToCredit,
          paymentMethod: 'TRANSFERENCIA',
          referenceFolio: row.proof.referenceFolio || null,
          reason: `Conciliación bancaria con IA aprobada (Folio SPEI: ${row.proof.referenceFolio || 'S/N'})`,
        });

        // Si en algún entorno existe la columna `paid_at` en `maintenance_invoices`, actualizarla con SAVEPOINT seguro
        await tx.execute(sql`SAVEPOINT sp_invoice_paid_at`);
        try {
          await tx.execute(
            sql`UPDATE maintenance_invoices SET paid_at = NOW() WHERE id = ${row.invoice.id}`
          );
          await tx.execute(sql`RELEASE SAVEPOINT sp_invoice_paid_at`);
        } catch {
          await tx.execute(sql`ROLLBACK TO SAVEPOINT sp_invoice_paid_at`);
        }

        return {
          status: 'APPROVED' as const,
          receiptFolio,
          unitId: row.unit.id,
          uploadedBy: row.proof.uploadedBy,
        };
      }

      // action === 'REJECT'
      const reasonText = rejectionReason!.trim();
      const updatedNotes = mergeAdminNotes(row.proof.adminNotes, {
        stage: 'REJECTED',
        rejectedBy: session.userId,
        rejectedAt: new Date().toISOString(),
        rejectionReason: reasonText,
      });

      await tx
        .update(paymentProofs)
        .set({
          status: 'REJECTED',
          adminNotes: updatedNotes,
        })
        .where(eq(paymentProofs.id, row.proof.id));

      // Restaurar o mantener la factura en PENDING u OVERDUE si no estaba pagada
      if (row.invoice.status !== 'PAID') {
        const today = getClusterTodayStr();
        const restoredStatus = row.invoice.dueDate < today ? 'OVERDUE' : 'PENDING';
        await tx
          .update(maintenanceInvoices)
          .set({ status: restoredStatus })
          .where(eq(maintenanceInvoices.id, row.invoice.id));
      }

      return {
        status: 'REJECTED' as const,
        receiptFolio: undefined,
        unitId: row.unit.id,
        uploadedBy: row.proof.uploadedBy,
        rejectionReason: reasonText,
      };
    });

    if (result.status === 'APPROVED' && result.unitId) {
      void sendPushToUnitResidents(result.unitId, {
        title: '✅ Comprobante de Pago Aprobado',
        message: `Tu comprobante de cuota fue validado con éxito. Folio de recibo emitido: ${result.receiptFolio}`,
        category: 'FINANCE',
        actionUrl: '/residente/finanzas',
        tag: `proof-approved-${proofId}-${Date.now()}`,
      });
    } else if (result.status === 'REJECTED' && result.unitId) {
      void sendPushToUnitResidents(result.unitId, {
        title: '⚠️ Comprobante Rechazado',
        message: `Tu comprobante fue rechazado: ${result.rejectionReason}. Puedes subir uno nuevo.`,
        category: 'FINANCE',
        actionUrl: '/residente/finanzas',
        tag: `proof-rejected-${proofId}-${Date.now()}`,
      });
    }

    revalidatePath('/admin/finanzas');
    revalidatePath('/admin/finanzas/conciliaciones');
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${result.unitId}`);
    revalidatePath('/residente/finanzas');
    revalidatePath('/residente');

    return NextResponse.json<ReviewProofResponse>({
      ok: true,
      proofId,
      status: result.status,
      receiptFolio: result.receiptFolio,
      message:
        result.status === 'APPROVED'
          ? `Comprobante aprobado y recibo ${result.receiptFolio} emitido.`
          : 'Comprobante rechazado. La cuota quedó habilitada para nuevo envío.',
    });
  } catch (error) {
    if (error instanceof ReviewFlowError) {
      return fail(error.status, error.code, error.message);
    }
    console.error('[review-proof] Error al procesar revisión de comprobante:', error);
    return fail(
      500,
      'INTERNAL_ERROR',
      'Ocurrió un error al procesar la revisión del comprobante.'
    );
  }
}

