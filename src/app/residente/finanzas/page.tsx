import { desc, eq } from 'drizzle-orm';
import { AlertTriangle, CheckCircle2, CircleDollarSign, FileText, Receipt, Wallet } from 'lucide-react';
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
    { unitNumber: 'Casa 01', currentBalance: '0.00', solvencyStatus: 'SOLVENT' },
  ];
  let invoices: Array<{ id: string; concept: string; dueDate: string; amount: string; status: 'PAID' | 'OVERDUE' | 'PENDING' }> = [];
  let receipts: Array<{ receipt: { id: string; receiptFolio: string; amountPaid: string; verificationHash: string; pdfUrl?: string | null }; invoice: { concept: string } }> = [];

  try {
    const results = await Promise.all([
      db.select().from(units).where(eq(units.id, context.unitId)).limit(1),
      db.select().from(maintenanceInvoices).where(eq(maintenanceInvoices.unitId, context.unitId)).orderBy(desc(maintenanceInvoices.dueDate)),
      db
        .select({ receipt: paymentReceipts, invoice: maintenanceInvoices })
        .from(paymentReceipts)
        .innerJoin(maintenanceInvoices, eq(paymentReceipts.invoiceId, maintenanceInvoices.id))
        .where(eq(maintenanceInvoices.unitId, context.unitId))
        .orderBy(desc(paymentReceipts.id)),
    ]);
    if (results[0].length > 0) unit = results[0];
    invoices = results[1] as typeof invoices;
    receipts = results[2] as typeof receipts;
  } catch (err) {
    console.warn('Advertencia DB al consultar finanzas de residente:', err);
  }

  const currentUnit = unit[0];
  const solvent = currentUnit?.solvencyStatus === 'SOLVENT';
  const paidTotal = invoices
    .filter((inv) => inv.status === 'PAID')
    .reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  const pendingTotal = Number(currentUnit?.currentBalance || 0);

  return (
    <main className="min-h-screen bg-[#F8FAFC] p-4 text-slate-900 md:p-8 pb-16">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">QoreLiving · Mi residencia</p>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">Estado de cuenta</h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">{currentUnit?.unitNumber ?? 'Casa'}</p>
        </header>

        {/* TARJETAS DE BALANCE RESIDENCIAL: GRID 2x2 EN MÓVIL, 4 COLS EN DESKTOP */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 md:gap-4">
          {/* SALDO ACTUAL */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Saldo actual</p>
              <span className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${solvent ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                <Wallet size={15} />
              </span>
            </div>
            <div>
              <p className={`text-xl sm:text-2xl font-bold tracking-tight mt-1 ${solvent ? 'text-slate-900' : 'text-rose-700'}`}>
                ${currentUnit?.currentBalance ?? '0.00'}
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">
                {solvent ? 'Al corriente en cuotas' : 'Pago pendiente'}
              </p>
            </div>
          </div>

          {/* TOTAL APORTADO / RECAUDADO */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Total aportado</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-700 mt-1">
                ${paidTotal > 0 ? paidTotal.toLocaleString('es-MX', { minimumFractionDigits: 0 }) : '0'}
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Cuotas cubiertas</p>
            </div>
          </div>

          {/* POR LIQUIDAR */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Por liquidar</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-amber-700 mt-1">
                ${pendingTotal > 0 ? pendingTotal.toLocaleString('es-MX', { minimumFractionDigits: 0 }) : '0'}
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Cargos pendientes</p>
            </div>
          </div>

          {/* RECIBOS OFICIALES */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Recibos emitidos</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <Receipt size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">
                {receipts.length}
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Comprobantes válidos</p>
            </div>
          </div>
        </div>

        {/* TABLA DE CUOTAS */}
        <Card className="rounded-2xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="p-5 pb-3">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <CircleDollarSign size={18} />
              </span>
              <div>
                <CardTitle className="text-base font-bold text-slate-900">Cuotas del Mantenimiento</CardTitle>
                <CardDescription className="text-xs text-slate-500">Historial y vencimiento de cuotas asignadas.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="p-3">Concepto</th>
                    <th className="p-3">Vencimiento</th>
                    <th className="p-3">Importe</th>
                    <th className="p-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((invoice) => (
                    <tr className="hover:bg-slate-50/60" key={invoice.id}>
                      <td className="p-3 font-medium text-slate-900">{invoice.concept}</td>
                      <td className="p-3 text-xs text-slate-500">{invoice.dueDate}</td>
                      <td className="p-3 font-semibold text-slate-900">${invoice.amount}</td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={
                            invoice.status === 'PAID'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 text-xs'
                              : invoice.status === 'OVERDUE'
                              ? 'border-rose-200 bg-rose-50 text-rose-700 text-xs'
                              : 'border-amber-200 bg-amber-50 text-amber-700 text-xs'
                          }
                        >
                          {invoice.status === 'PAID' ? 'Pagada' : invoice.status === 'OVERDUE' ? 'Vencida' : 'Pendiente'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {invoices.length === 0 && <p className="mt-4 text-xs text-slate-400">No hay cuotas registradas.</p>}
          </CardContent>
        </Card>

        {/* RECIBOS EMITIDOS */}
        <Card id="recibos" className="rounded-2xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="p-5 pb-3">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <FileText size={18} />
              </span>
              <div>
                <CardTitle className="text-base font-bold text-slate-900">Recibos Emitidos</CardTitle>
                <CardDescription className="text-xs text-slate-500">Comprobantes oficiales de tus aportaciones.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <div className="space-y-3">
              {receipts.map(({ receipt, invoice }) => (
                <details className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 transition" key={receipt.id}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-900 text-sm">
                    <span className="font-mono text-xs text-blue-700">{receipt.receiptFolio}</span>
                    <span className="text-emerald-700">${receipt.amountPaid} MXN</span>
                  </summary>
                  <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-3 text-xs text-slate-500">
                    <p>Concepto: <span className="font-medium text-slate-700">{invoice.concept}</span></p>
                    <p>Hash: <span className="font-mono text-[11px] text-slate-600">{receipt.verificationHash}</span></p>
                    <div className="pt-2">
                      <a
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
                        href={`/recibos/${receipt.receiptFolio}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <CheckCircle2 size={14} />
                        Ver / Imprimir Recibo Oficial
                      </a>
                    </div>
                  </div>
                </details>
              ))}
            </div>
            {receipts.length === 0 && <p className="mt-4 text-xs text-slate-400">Aún no hay recibos emitidos.</p>}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
