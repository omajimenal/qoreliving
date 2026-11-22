'use server';

import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, maintenanceInvoices, units } from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { sanitizeClientError } from '@/shared/lib/errors';
import { processPaymentInDb } from './billing-service';

export type ManualPaymentInput = {
  unitId: string;
  clusterId: string;
  concept: string;
  amount: string;
  paymentMethod: 'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'DEPOSITO' | 'AJUSTE' | 'OTRO';
  referenceFolio?: string;
  reason: string;
  adminId: string;
};
export type ActionResult = { ok: true; message: string; receiptFolio?: string } | { ok: false; message: string };

export async function recordManualPayment(input: ManualPaymentInput): Promise<ActionResult> {
  const concept = input.concept.trim();
  const reason = input.reason.trim();
  const amount = input.amount.trim();
  const paymentMethod = input.paymentMethod;
  const rawReference = input.referenceFolio?.trim() || '';

  if (!concept || !reason || reason.length < 5 || !/^\d{1,10}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
    return { ok: false, message: 'Concepto, monto positivo y justificación obligatoria son requeridos.' };
  }

  // Validación bancaria / electrónica vs. efectivo o ajuste
  const isElectronicOrBank = ['TRANSFERENCIA', 'DEPOSITO', 'TARJETA'].includes(paymentMethod);
  if (isElectronicOrBank && !rawReference) {
    const fieldDesc =
      paymentMethod === 'TRANSFERENCIA'
        ? 'la clave de rastreo / referencia SPEI'
        : paymentMethod === 'DEPOSITO'
        ? 'el folio del comprobante / movimiento de depósito'
        : 'el código de autorización de la terminal';
    return { ok: false, message: `Para pagos con ${paymentMethod}, es obligatorio ingresar ${fieldDesc}.` };
  }

  const cleanReferenceFolio = isElectronicOrBank ? rawReference : (paymentMethod === 'OTRO' ? rawReference || null : null);
  try {
    const context = await requireFinanceAdminContext(
      process.env.NODE_ENV === 'development' && process.env.FALLBACK_DEV_AUTH === 'true'
    );
    if (context.userId !== input.adminId || context.clusterId !== input.clusterId) {
      return { ok: false, message: 'La sesión no coincide con el alcance de la operación.' };
    }
    const result = await db.transaction(async (tx) => {
      const [unit] = await tx
        .select()
        .from(units)
        .where(and(eq(units.id, input.unitId), eq(units.clusterId, input.clusterId)))
        .for('update')
        .limit(1);
      const [cluster] = await tx.select().from(clusters).where(eq(clusters.id, input.clusterId)).for('update').limit(1);
      if (!unit || !cluster) throw new Error('Unidad o clúster no encontrado.');

      let [invoice] = await tx
        .select()
        .from(maintenanceInvoices)
        .where(and(eq(maintenanceInvoices.unitId, unit.id), eq(maintenanceInvoices.concept, concept)))
        .for('update')
        .limit(1);

      if (!invoice) {
        const [created] = await tx
          .insert(maintenanceInvoices)
          .values({
            unitId: unit.id,
            concept,
            amount,
            dueDate: new Date().toISOString().slice(0, 10),
            status: 'PENDING',
          })
          .returning();
        invoice = created;
      }

      const { receiptFolio } = await processPaymentInDb(tx, {
        invoiceId: invoice.id,
        unitId: unit.id,
        clusterId: input.clusterId,
        adminId: context.userId,
        amount,
        paymentMethod: input.paymentMethod,
        referenceFolio: cleanReferenceFolio,
        reason,
        conceptOverride: concept,
      });

      return receiptFolio;
    });

    revalidatePath('/admin/finanzas');
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${input.unitId}`);
    revalidatePath('/residente/finanzas');
    revalidatePath('/residente');

    return { ok: true, message: `Pago registrado y recibo ${result} emitido exitosamente.`, receiptFolio: result };
  } catch (error) {
    console.error('recordManualPayment', error);
    return { ok: false, message: sanitizeClientError(error, 'No fue posible registrar el pago.') };
  }
}
