'use server';

import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, financialAuditLogs, maintenanceInvoices, paymentReceipts, units } from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';

export type ManualPaymentInput = { unitId: string; clusterId: string; concept: string; amount: string; paymentMethod: 'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'OTRO'; referenceFolio?: string; reason: string; adminId: string };
export type ActionResult = { ok: true; message: string; receiptFolio?: string } | { ok: false; message: string };
function receiptClusterCode(clusterName: string): string { const match = /mz\s*(\d+)\s*lt\s*(\d+)/i.exec(clusterName); return match ? `MZ${match[1]}LT${match[2]}` : clusterName.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 20); }

export async function recordManualPayment(input: ManualPaymentInput): Promise<ActionResult> {
  const concept = input.concept.trim();
  const reason = input.reason.trim();
  const amount = input.amount.trim();
  if (!concept || !reason || reason.length < 5 || !/^\d{1,10}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return { ok: false, message: 'Concepto, monto positivo y justificación obligatoria son requeridos.' };
  try {
    const context = await requireFinanceAdminContext(process.env.NODE_ENV === 'development' && process.env.FALLBACK_DEV_AUTH === 'true');
    if (context.userId !== input.adminId || context.clusterId !== input.clusterId) return { ok: false, message: 'La sesión no coincide con el alcance de la operación.' };
    const result = await db.transaction(async (tx) => {
      const [unit] = await tx.select().from(units).where(and(eq(units.id, input.unitId), eq(units.clusterId, input.clusterId))).for('update').limit(1);
      const [cluster] = await tx.select().from(clusters).where(eq(clusters.id, input.clusterId)).for('update').limit(1);
      if (!unit || !cluster) throw new Error('Unidad o clúster no encontrado.');
      let [invoice] = await tx.select().from(maintenanceInvoices).where(and(eq(maintenanceInvoices.unitId, unit.id), eq(maintenanceInvoices.concept, concept))).for('update').limit(1);
      if (!invoice) {
        const [created] = await tx.insert(maintenanceInvoices).values({ unitId: unit.id, concept, amount, dueDate: new Date().toISOString().slice(0, 10), status: 'PENDING' }).returning();
        invoice = created;
      }
      if (invoice.status === 'PAID') throw new Error('La cuota ya está pagada.');
      if (invoice.status === 'CANCELLED') throw new Error('No se puede registrar pago sobre una cuota cancelada.');
      const previousStatus = invoice.status;
      await tx.update(maintenanceInvoices).set({ status: 'PAID' }).where(eq(maintenanceInvoices.id, invoice.id));
      const year = new Date().getUTCFullYear();
      const prefix = `REC-${receiptClusterCode(cluster.name)}-${year}-`;
      const [countRow] = await tx.select({ count: sql<number>`count(*)::int` }).from(paymentReceipts).where(sql`${paymentReceipts.receiptFolio} like ${`${prefix}%`}`);
      const receiptFolio = `${prefix}${String(Number(countRow?.count ?? 0) + 1).padStart(4, '0')}`;
      const verificationHash = createHash('sha256').update(`${receiptFolio}:${invoice.id}:${amount}:${unit.id}:${context.userId}`).digest('hex');
      await tx.insert(paymentReceipts).values({ invoiceId: invoice.id, issuedByAdmin: context.userId, receiptFolio, amountPaid: amount, pdfUrl: null, verificationHash });
      const [balanceRow] = await tx.select({ balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)` }).from(maintenanceInvoices).where(eq(maintenanceInvoices.unitId, unit.id));
      const balance = Number(balanceRow?.balance ?? 0).toFixed(2);
      await tx.update(units).set({ currentBalance: balance, solvencyStatus: balance === '0.00' ? 'SOLVENT' : 'DELINQUENT' }).where(eq(units.id, unit.id));
      await tx.insert(financialAuditLogs).values({ clusterId: input.clusterId, unitId: unit.id, invoiceId: invoice.id, performedByAdminId: context.userId, actionType: 'MANUAL_PAYMENT_OVERRIDE', previousStatus, newStatus: 'PAID', amount, paymentMethod: input.paymentMethod, referenceFolio: input.referenceFolio?.trim() || null, reason, receiptFolio });
      return receiptFolio;
    });
    return { ok: true, message: `Pago registrado y recibo ${result} emitido.`, receiptFolio: result };
  } catch (error) { console.error('recordManualPayment', error); return { ok: false, message: error instanceof Error ? error.message : 'No fue posible registrar el pago.' }; }
}
