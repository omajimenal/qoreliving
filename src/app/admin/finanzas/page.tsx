import { revalidatePath } from 'next/cache';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, financialAuditLogs, maintenanceInvoices, units, users } from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { recordManualPayment, type ManualPaymentInput } from '@/modules/finance/actions';

export const dynamic = 'force-dynamic';

export default async function AdminFinancePage() {
  const context = await requireFinanceAdminContext(true);
  let cluster: Array<{ id: string; name: string }> = [{ id: context.clusterId, name: 'Senderos Mz 18 Lt 1' }];
  let clusterUnits: Array<{ id: string; unitNumber: string; currentBalance: string }> = [
    { id: '10000000-0000-4000-8000-000000000011', unitNumber: 'Casa 01', currentBalance: '0.00' },
    { id: '10000000-0000-4000-8000-000000000012', unitNumber: 'Casa 02', currentBalance: '1700.00' },
  ];
  let auditRows: Array<{ audit: { id: string; createdAt: Date; amount: string; previousStatus: string; newStatus: string; reason: string; receiptFolio: string }; unit: { unitNumber: string }; admin: { firstName: string; lastName: string } }> = [];

  try {
    const results = await Promise.all([
      db.select().from(clusters).where(eq(clusters.id, context.clusterId)).limit(1),
      db.select().from(units).where(eq(units.clusterId, context.clusterId)).orderBy(units.unitNumber),
      db.select({ audit: financialAuditLogs, unit: units, admin: users }).from(financialAuditLogs).innerJoin(units, eq(financialAuditLogs.unitId, units.id)).innerJoin(users, eq(financialAuditLogs.performedByAdminId, users.id)).where(eq(financialAuditLogs.clusterId, context.clusterId)).orderBy(desc(financialAuditLogs.createdAt))
    ]);
    if (results[0].length > 0) cluster = results[0];
    if (results[1].length > 0) clusterUnits = results[1];
    auditRows = results[2];
  } catch (err) {
    console.warn('Advertencia DB en /admin/finanzas (usando datos de respaldo):', err);
  }
  async function savePayment(formData: FormData) { 'use server'; const input: ManualPaymentInput = { unitId: String(formData.get('unitId')), clusterId: context.clusterId, concept: String(formData.get('concept')), amount: String(formData.get('amount')), paymentMethod: String(formData.get('paymentMethod')) as ManualPaymentInput['paymentMethod'], referenceFolio: String(formData.get('referenceFolio') ?? ''), reason: String(formData.get('reason')), adminId: context.userId }; const result = await recordManualPayment(input); if (!result.ok) throw new Error(result.message); revalidatePath('/admin/finanzas'); }
  return <main className="mx-auto min-h-screen max-w-7xl space-y-8 p-6"><header><p className="text-sm font-semibold uppercase tracking-[0.25em] text-sky-400">QoreLiving · Finanzas</p><h1 className="mt-2 text-3xl font-bold">Administración financiera</h1><p className="mt-1 text-slate-400">{cluster[0]?.name ?? 'Clúster activo'}</p></header>
    <section className="rounded-2xl border border-slate-700 bg-slate-900 p-6"><h2 className="text-xl font-semibold">Registro rápido de pago</h2><p className="mt-1 text-sm text-slate-400">La operación actualiza la cuota, el saldo, el recibo y la bitácora en una sola transacción.</p><form action={savePayment} className="mt-5 grid gap-4 md:grid-cols-2"><label className="text-sm text-slate-300">Unidad / Casa<select required className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="unitId" defaultValue=""><option value="" disabled>Selecciona una casa</option>{clusterUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.unitNumber} · saldo ${unit.currentBalance}</option>)}</select></label><label className="text-sm text-slate-300">Concepto<input required className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="concept" placeholder="Cuota de mantenimiento octubre 2026" /></label><label className="text-sm text-slate-300">Monto<input required className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="amount" inputMode="decimal" placeholder="850.00" /></label><label className="text-sm text-slate-300">Método de pago<select required className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="paymentMethod" defaultValue="TRANSFERENCIA"><option value="TRANSFERENCIA">Transferencia</option><option value="EFECTIVO">Efectivo</option><option value="TARJETA">Tarjeta</option><option value="OTRO">Otro</option></select></label><label className="text-sm text-slate-300">Referencia / Folio bancario<input className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="referenceFolio" maxLength={100} /></label><label className="text-sm text-slate-300 md:col-span-2">Motivo / Justificación obligatoria<textarea required minLength={5} className="mt-1 min-h-24 w-full rounded-lg bg-slate-800 p-3" name="reason" placeholder="Describe por qué se registra o ajusta manualmente este pago." /></label><button className="rounded-lg bg-sky-500 px-5 py-3 font-semibold text-slate-950 hover:bg-sky-400 md:col-span-2">Registrar Pago y Emitir Recibo</button></form></section>
    <section className="rounded-2xl border border-slate-700 bg-slate-900 p-6"><h2 className="text-xl font-semibold">Historial de Auditoría</h2><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="text-slate-400"><tr><th className="p-3">Fecha</th><th className="p-3">Casa</th><th className="p-3">Administrador</th><th className="p-3">Monto</th><th className="p-3">Estatus</th><th className="p-3">Motivo</th><th className="p-3">Recibo</th></tr></thead><tbody>{auditRows.map(({ audit, unit, admin }) => <tr className="border-t border-slate-800 align-top" key={audit.id}><td className="p-3 whitespace-nowrap">{audit.createdAt.toISOString()}</td><td className="p-3">{unit.unitNumber}</td><td className="p-3">{admin.firstName} {admin.lastName}</td><td className="p-3">${audit.amount} MXN</td><td className="p-3 whitespace-nowrap">{audit.previousStatus} → {audit.newStatus}</td><td className="max-w-xs p-3 text-slate-300">{audit.reason}</td><td className="p-3 font-mono text-xs">{audit.receiptFolio}</td></tr>)}</tbody></table></div>{auditRows.length === 0 && <p className="mt-4 text-slate-400">Aún no existen movimientos auditados.</p>}</section>
  </main>;
}
