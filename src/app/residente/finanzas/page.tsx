import { desc, eq } from 'drizzle-orm';
import { CheckCircle2, CircleDollarSign, FileText, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { db } from '@/shared/db/client';
import { maintenanceInvoices, paymentReceipts, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export const dynamic = 'force-dynamic';

export default async function ResidentFinancePage() {
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) throw new Error('La sesión residente no tiene una unidad asignada.');
  let unit: Array<{ unitNumber: string; currentBalance: string; solvencyStatus: 'SOLVENT' | 'DELINQUENT' }> = [
    { unitNumber: 'Casa 01', currentBalance: '0.00', solvencyStatus: 'SOLVENT' }
  ];
  let invoices: Array<{ id: string; concept: string; dueDate: string; amount: string; status: 'PAID' | 'OVERDUE' | 'PENDING' }> = [];
  let receipts: Array<{ receipt: { id: string; receiptFolio: string; amountPaid: string; verificationHash: string; pdfUrl?: string | null }; invoice: { concept: string } }> = [];

  try {
    const results = await Promise.all([
      db.select().from(units).where(eq(units.id, context.unitId)).limit(1),
      db.select().from(maintenanceInvoices).where(eq(maintenanceInvoices.unitId, context.unitId)).orderBy(desc(maintenanceInvoices.dueDate)),
      db.select({ receipt: paymentReceipts, invoice: maintenanceInvoices }).from(paymentReceipts).innerJoin(maintenanceInvoices, eq(paymentReceipts.invoiceId, maintenanceInvoices.id)).where(eq(maintenanceInvoices.unitId, context.unitId)).orderBy(desc(paymentReceipts.id))
    ]);
    if (results[0].length > 0) unit = results[0];
    invoices = results[1] as typeof invoices;
    receipts = results[2] as typeof receipts;
  } catch (err) {
    console.warn('Advertencia DB al consultar finanzas de residente:', err);
  }
  const currentUnit = unit[0];
  const solvent = currentUnit?.solvencyStatus === 'SOLVENT';

  return <main className="min-h-screen bg-[#F8FAFC] p-4 text-slate-900 md:p-8"><div className="mx-auto max-w-5xl space-y-6"><header><p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">QoreLiving · Mi residencia</p><h1 className="mt-2 text-3xl font-bold">Estado de cuenta</h1><p className="mt-1 text-slate-500">{currentUnit?.unitNumber ?? 'Casa'}</p></header><Card className={`rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] ${solvent ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}><CardContent className="p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-sm text-slate-500">Saldo actual</p><p className="mt-2 text-4xl font-bold">${currentUnit?.currentBalance ?? '0.00'} <span className="text-base font-normal text-slate-500">MXN</span></p><Badge variant="outline" className={`mt-3 ${solvent ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>{solvent ? 'Al corriente' : 'Con adeudo'}</Badge></div><span className={`grid h-12 w-12 place-items-center rounded-2xl ${solvent ? 'bg-emerald-600 text-white' : 'bg-rose-500 text-white'}`}><Wallet size={24} /></span></div></CardContent></Card><Card className="border-slate-200/70 bg-white shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)]"><CardHeader><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><CircleDollarSign size={20} /></span><div><CardTitle>Cuotas</CardTitle><CardDescription>Historial de cargos de mantenimiento.</CardDescription></div></div></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="text-slate-500"><tr><th className="p-3">Concepto</th><th className="p-3">Vencimiento</th><th className="p-3">Importe</th><th className="p-3">Estado</th></tr></thead><tbody>{invoices.map((invoice) => <tr className="border-t border-slate-100" key={invoice.id}><td className="p-3 font-medium text-slate-800">{invoice.concept}</td><td className="p-3 text-slate-500">{invoice.dueDate}</td><td className="p-3">${invoice.amount}</td><td className="p-3"><Badge variant="outline" className={invoice.status === 'PAID' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : invoice.status === 'OVERDUE' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>{invoice.status}</Badge></td></tr>)}</tbody></table></div>{invoices.length === 0 && <p className="mt-4 text-sm text-slate-500">No hay cuotas registradas.</p>}</CardContent></Card><Card id="recibos" className="border-slate-200/70 bg-white shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)]"><CardHeader><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><FileText size={20} /></span><div><CardTitle>Recibos emitidos</CardTitle><CardDescription>Comprobantes oficiales de tus pagos.</CardDescription></div></div></CardHeader><CardContent><div className="space-y-3">{receipts.map(({ receipt, invoice }) => <details className="rounded-2xl border border-slate-100 bg-slate-50 p-4" key={receipt.id}><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium text-slate-800"><span>{receipt.receiptFolio}</span><span className="text-emerald-700">${receipt.amountPaid} MXN</span></summary><div className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-sm text-slate-500"><p>Concepto: {invoice.concept}</p><p>Hash de verificación: <span className="font-mono text-xs">{receipt.verificationHash}</span></p><div className="pt-2"><a className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#0369A1]" href={`/recibos/${receipt.receiptFolio}`} target="_blank" rel="noreferrer"><CheckCircle2 size={14} />Ver / Imprimir Recibo Oficial</a></div></div></details>)}</div>{receipts.length === 0 && <p className="mt-4 text-sm text-slate-500">Aún no hay recibos emitidos.</p>}</CardContent></Card></div></main>;

}
