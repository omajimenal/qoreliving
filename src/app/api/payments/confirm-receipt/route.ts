import { stat } from 'node:fs/promises';
import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/shared/db/client';
import { financialAuditLogs, maintenanceInvoices, paymentProofs, units } from '@/shared/db/schema';
import type { ConfirmReceiptResponse, ReceiptApiErrorCode } from '@/shared/types/receipts';
import { isTrackingKeyAlreadyUsed, lockTrackingKey } from '@/server/services/receipt-duplicate.service';
import { normalizeTrackingKey } from '@/server/services/receipt-extractor.service';
import { getApiSessionContext, isResidentContext } from '@/server/services/session.service';
import { resolveReceiptPath, StorageError } from '@/server/services/storage.service';
import { sendPushToClusterAdmins } from '@/shared/lib/web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const confirmReceiptSchema = z.object({
  receiptPath: z.string().trim().min(5).max(300),
  tracking_key: z.string().trim().min(4, 'Ingresa una clave de rastreo o folio válido.').max(100),
  amount: z.coerce
    .number()
    .finite()
    .positive('El monto debe ser mayor a 0.')
    .max(99_999_999.99, 'El monto excede el límite permitido.'),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD.'),
  bank: z.string().trim().min(2, 'Indica el banco emisor.').max(120),
  chargeId: z.string().uuid('Selecciona una cuota válida.'),
});

class ConfirmFlowError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ReceiptApiErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'ConfirmFlowError';
  }
}

function fail(status: number, code: ReceiptApiErrorCode, message: string) {
  return NextResponse.json<ConfirmReceiptResponse>({ ok: false, code, message }, { status });
}

export async function POST(request: NextRequest) {
  try {
    // 1. Validar sesión del residente
    const context = await getApiSessionContext('resident');
    if (!context) {
      return fail(401, 'UNAUTHORIZED', 'Sesión no válida. Inicia sesión nuevamente.');
    }
    if (!isResidentContext(context)) {
      return fail(403, 'FORBIDDEN', 'Solo los residentes con una vivienda asignada pueden reportar pagos.');
    }

    // 2. Validar payload de entrada
    const rawBody = await request.json().catch(() => null);
    const parsed = confirmReceiptSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Datos del comprobante incompletos o inválidos.';
      return fail(400, 'INVALID_INPUT', firstIssue);
    }

    const { receiptPath, amount, date, bank, chargeId } = parsed.data;
    const normalizedKey = normalizeTrackingKey(parsed.data.tracking_key);
    if (normalizedKey.length < 4) {
      return fail(400, 'INVALID_INPUT', 'La clave de rastreo SPEI o referencia no es válida.');
    }

    // 3. Verificar que el comprobante pertenezca al tenant de la sesión y exista en disco
    const cleanRelativePath = receiptPath.replace(/^\/+/, '');
    if (!cleanRelativePath.startsWith(`${context.tenantId}/`)) {
      return fail(403, 'FORBIDDEN', 'El comprobante no corresponde a tu comunidad.');
    }

    try {
      const absolutePath = resolveReceiptPath(cleanRelativePath);
      const fileStat = await stat(absolutePath);
      if (!fileStat.isFile() || fileStat.size === 0) {
        return fail(404, 'RECEIPT_NOT_FOUND', 'No se encontró el archivo del comprobante. Vuelve a subirlo.');
      }
    } catch (err) {
      if (err instanceof StorageError) {
        return fail(400, 'INVALID_INPUT', err.message);
      }
      return fail(404, 'RECEIPT_NOT_FOUND', 'No se encontró el archivo del comprobante. Vuelve a subirlo.');
    }

    const formattedAmount = amount.toFixed(2);
    const viewUrl = `/api/payments/receipt-view/${cleanRelativePath}`;
    const adminNotes = JSON.stringify({
      stage: 'PRE_CONCILIATED',
      bank,
      date,
      trackingKey: normalizedKey,
      amount: Number(formattedAmount),
      receiptPath: cleanRelativePath,
      submittedAt: new Date().toISOString(),
    });

    // 4. Transacción atómica: advisory lock + re-validación anti-fraude + registro en payment_proofs y financial_audit_logs
    const paymentId = await db.transaction(async (tx) => {
      await lockTrackingKey(tx, context.clusterId, normalizedKey);

      const alreadyUsed = await isTrackingKeyAlreadyUsed(context.clusterId, normalizedKey, tx);
      if (alreadyUsed) {
        throw new ConfirmFlowError(
          409,
          'DUPLICATE_TRACKING_KEY',
          'Esta clave de rastreo ya fue registrada anteriormente en la privada.'
        );
      }

      const [invoiceRow] = await tx
        .select({
          invoice: maintenanceInvoices,
          unit: units,
        })
        .from(maintenanceInvoices)
        .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
        .where(
          and(
            eq(maintenanceInvoices.id, chargeId),
            eq(units.id, context.unitId),
            eq(units.clusterId, context.clusterId)
          )
        )
        .for('update')
        .limit(1);

      if (!invoiceRow) {
        throw new ConfirmFlowError(404, 'CHARGE_NOT_PAYABLE', 'La cuota seleccionada no pertenece a tu vivienda.');
      }
      if (invoiceRow.invoice.status === 'PAID' || invoiceRow.invoice.status === 'CANCELLED') {
        throw new ConfirmFlowError(409, 'CHARGE_NOT_PAYABLE', 'Esta cuota ya fue liquidada o cancelada.');
      }

      const [existingProof] = await tx
        .select({ id: paymentProofs.id })
        .from(paymentProofs)
        .where(
          and(
            eq(paymentProofs.invoiceId, chargeId),
            sql`${paymentProofs.status}::text <> 'REJECTED'`
          )
        )
        .limit(1);

      if (existingProof) {
        throw new ConfirmFlowError(
          409,
          'CHARGE_UNDER_REVIEW',
          'Esta cuota ya cuenta con un comprobante en revisión por la administración.'
        );
      }

      // Intentamos insertar con 'PRE_CONCILIATED'; si la BD aún no tiene ese valor en el enum proof_status,
      // usamos SAVEPOINT para caer limpiamente en 'PENDING_REVIEW' sin abortar la transacción.
      let insertedProofId: string;
      await tx.execute(sql`SAVEPOINT sp_insert_proof`);
      try {
        const [proof] = await tx
          .insert(paymentProofs)
          .values({
            invoiceId: chargeId,
            uploadedBy: context.userId,
            amountReported: formattedAmount,
            referenceFolio: normalizedKey,
            proofFileUrl: viewUrl,
            status: 'PRE_CONCILIATED',
            adminNotes,
          })
          .returning({ id: paymentProofs.id });
        insertedProofId = proof.id;
        await tx.execute(sql`RELEASE SAVEPOINT sp_insert_proof`);
      } catch {
        await tx.execute(sql`ROLLBACK TO SAVEPOINT sp_insert_proof`);
        const [proof] = await tx
          .insert(paymentProofs)
          .values({
            invoiceId: chargeId,
            uploadedBy: context.userId,
            amountReported: formattedAmount,
            referenceFolio: normalizedKey,
            proofFileUrl: viewUrl,
            status: 'PENDING_REVIEW',
            adminNotes,
          })
          .returning({ id: paymentProofs.id });
        insertedProofId = proof.id;
      }

      const year = new Date().getUTCFullYear();
      const auditFolio = `PRE-${year}-${insertedProofId.replace(/-/g, '').slice(0, 10).toUpperCase()}`;

      await tx.insert(financialAuditLogs).values({
        clusterId: context.clusterId,
        unitId: context.unitId,
        invoiceId: chargeId,
        performedByAdminId: context.userId,
        actionType: 'MANUAL_PAYMENT_OVERRIDE',
        previousStatus: invoiceRow.invoice.status,
        newStatus: 'PRE_CONCILIATED',
        amount: formattedAmount,
        paymentMethod: 'TRANSFERENCIA',
        referenceFolio: normalizedKey,
        reason: `Pre-conciliación IA enviada por residente (${bank} · ${date})`,
        receiptFolio: auditFolio,
      });

      return insertedProofId;
    });

    // Notificar a los administradores locales del clúster sobre el nuevo comprobante recibido
    void sendPushToClusterAdmins(context.clusterId, {
      title: '💰 Nuevo Comprobante de Pago',
      message: `Comprobante de $${formattedAmount} MXN (${bank}) recibido para conciliación.`,
      actionUrl: '/admin/finanzas/conciliaciones',
      category: 'FINANZAS',
      tag: `proof-new-${paymentId}-${Date.now()}`,
    });

    revalidatePath('/residente/finanzas');
    revalidatePath('/residente');
    revalidatePath('/admin/finanzas');

    return NextResponse.json<ConfirmReceiptResponse>({ ok: true, paymentId });
  } catch (error) {
    if (error instanceof ConfirmFlowError) {
      return fail(error.status, error.code, error.message);
    }
    console.error('[confirm-receipt] Error al confirmar comprobante:', error);
    return fail(500, 'INTERNAL_ERROR', 'No fue posible registrar el comprobante. Intenta nuevamente.');
  }
}

