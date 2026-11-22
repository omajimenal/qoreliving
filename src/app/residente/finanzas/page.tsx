import { and, desc, eq, or, sql } from 'drizzle-orm';
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, Receipt, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { db } from '@/shared/db/client';
import { clusters, maintenanceInvoices, paymentProofs, paymentReceipts, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import {
  ensureCurrentMonthInvoiceForUnit,
  getClusterOverdueCutoffDateStr,
  getMexicoCurrentDateParts,
} from '@/modules/finance/billing-service';
import {
  ResidentReceiptConciliator,
  type ResidentInvoiceItem,
} from '@/modules/finance/resident-receipt-conciliator';

export const dynamic = 'force-dynamic';

export default async function ResidentFinancePage() {
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) throw new Error('La sesión residente no tiene una unidad asignada.');
  let unit: Array<{ unitNumber: string; currentBalance: string; solvencyStatus: 'SOLVENT' | 'DELINQUENT' }> = [
    { unitNumber: 'Casa 01', currentBalance: '0.00', solvencyStatus: 'SOLVENT' },
  ];
  let clusterConfig: { dueDayOfMonth: number; graceDays: number; maintenanceFee: string } = {
    dueDayOfMonth: 10,
    graceDays: 0,
    maintenanceFee: '850.00',
  };
  let invoices: Array<{ id: string; concept: string; dueDate: string; amount: string; status: 'PAID' | 'OVERDUE' | 'PENDING' }> = [];
  let activeProofs: Array<{ invoiceId: string; proofFileUrl: string; status: string }> = [];
  let receipts: Array<{
    receipt: {
      id: string;
      receiptFolio: string;
      amountPaid: string;
      verificationHash: string;
      paymentMethod?: string | null;
      concept?: string | null;
      createdAt?: Date | null;
      pdfUrl?: string | null;
    };
    invoice: { concept: string } | null;
  }> = [];

  try {
    await ensureCurrentMonthInvoiceForUnit(context.unitId, context.clusterId);

    const [unitRows, clusterRows, invoiceRows, receiptRows, proofRows] = await Promise.all([
      db.select().from(units).where(eq(units.id, context.unitId)).limit(1),
      db
        .select({
          dueDayOfMonth: clusters.dueDayOfMonth,
          graceDays: clusters.graceDays,
          maintenanceFee: clusters.maintenanceFee,
        })
        .from(clusters)
        .where(eq(clusters.id, context.clusterId))
        .limit(1),
      db
        .select()
        .from(maintenanceInvoices)
        .where(eq(maintenanceInvoices.unitId, context.unitId))
        .orderBy(desc(maintenanceInvoices.dueDate)),
      db
        .select({
          receipt: {
            id: paymentReceipts.id,
            receiptFolio: paymentReceipts.receiptFolio,
            amountPaid: paymentReceipts.amountPaid,
            verificationHash: paymentReceipts.verificationHash,
            paymentMethod: paymentReceipts.paymentMethod,
            concept: paymentReceipts.concept,
            createdAt: paymentReceipts.createdAt,
            pdfUrl: paymentReceipts.pdfUrl,
          },
          invoice: {
            concept: maintenanceInvoices.concept,
          },
        })
        .from(paymentReceipts)
        .leftJoin(maintenanceInvoices, eq(paymentReceipts.invoiceId, maintenanceInvoices.id))
        .where(
          or(
            eq(paymentReceipts.unitId, context.unitId),
            eq(maintenanceInvoices.unitId, context.unitId)
          )
        )
        .orderBy(desc(paymentReceipts.createdAt), desc(paymentReceipts.id))
        .catch((err) => {
          console.warn('Advertencia al consultar recibos emitidos:', err);
          return [];
        }),
      db
        .select({
          invoiceId: paymentProofs.invoiceId,
          proofFileUrl: paymentProofs.proofFileUrl,
          status: sql<string>`${paymentProofs.status}::text`,
          adminNotes: paymentProofs.adminNotes,
        })
        .from(paymentProofs)
        .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentProofs.invoiceId))
        .where(
          and(
            eq(maintenanceInvoices.unitId, context.unitId),
            sql`${paymentProofs.status}::text in ('PENDING_REVIEW', 'PRE_CONCILIATED', 'REJECTED')`
          )
        )
        .catch((err) => {
          console.warn('Advertencia al consultar comprobantes en revisión:', err);
          return [];
        }),
    ]);
    if (unitRows.length > 0) unit = unitRows;
    if (clusterRows.length > 0) clusterConfig = clusterRows[0];
    invoices = invoiceRows as typeof invoices;
    receipts = receiptRows as typeof receipts;
    activeProofs = proofRows;
  } catch (err) {
    console.warn('Advertencia DB al consultar finanzas de residente:', err);
  }

  const { todayStr, dueDate: currentMonthDueDate, concept: currentMonthConcept } =
    getMexicoCurrentDateParts(new Date(), clusterConfig.dueDayOfMonth);
  const overdueCutoffStr = getClusterOverdueCutoffDateStr(todayStr, clusterConfig.graceDays);
  const configuredDueDay = clusterConfig.dueDayOfMonth || 10;

  // Respaldo de sincronización: si la unidad reporta currentBalance > 0 pero la lista de cuotas quedó vacía
  if (invoices.length === 0 && Number(unit[0]?.currentBalance || 0) > 0) {
    invoices = [
      {
        id: `fallback-${context.unitId}`,
        concept: currentMonthConcept,
        dueDate: currentMonthDueDate,
        amount: Number(unit[0].currentBalance).toFixed(2),
        status: currentMonthDueDate < overdueCutoffStr ? 'OVERDUE' : 'PENDING',
      },
    ];
  }

  const proofByInvoiceId = new Map(activeProofs.map((p) => [p.invoiceId, p]));
  const conciliatorInvoices: ResidentInvoiceItem[] = invoices.map((inv) => {
    const proof = proofByInvoiceId.get(inv.id);
    const isUnderReview =
      inv.status !== 'PAID' &&
      (proof?.status === 'PENDING_REVIEW' || proof?.status === 'PRE_CONCILIATED');
    let rejectedReason: string | null = null;
    if (proof?.status === 'REJECTED' && inv.status !== 'PAID') {
      if ((proof as any).adminNotes) {
        try {
          const parsed = JSON.parse((proof as any).adminNotes);
          rejectedReason = parsed.rejectionReason || (proof as any).adminNotes;
        } catch {
          rejectedReason = String((proof as any).adminNotes).replace(
            /^Pago revertido por administración:\s*/,
            ''
          );
        }
      } else {
        rejectedReason = 'Verifica el monto o referencia del comprobante.';
      }
    }

    return {
      id: inv.id,
      concept: inv.concept,
      dueDate: inv.dueDate,
      amount: inv.amount,
      status: isUnderReview ? 'UNDER_REVIEW' : inv.status,
      proofUrl: proof?.proofFileUrl ?? null,
      rejectedReason,
    };
  });

  const currentUnit = unit[0];
  const paidTotal = invoices
    .filter((inv) => inv.status === 'PAID')
    .reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  const unpaidInvoicesTotal = invoices
    .filter((inv) => inv.status === 'PENDING' || inv.status === 'OVERDUE')
    .reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  const pendingTotal = Math.max(Number(currentUnit?.currentBalance || 0), unpaidInvoicesTotal);
  const displayBalance = pendingTotal.toFixed(2);
  const hasOverdueInvoice = invoices.some(
    (inv) => inv.status === 'OVERDUE' || (inv.status === 'PENDING' && inv.dueDate < overdueCutoffStr)
  );
  const solvent = currentUnit?.solvencyStatus === 'SOLVENT' && !hasOverdueInvoice;

  return (
    <main className="min-h-screen bg-transparent p-3 sm:p-4 md:p-8 text-slate-900 dark:text-slate-100 pb-24">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="px-1">
          <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[11px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400">
            <span>QoreLiving</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Mi residencia</span>
          </div>
          <h1 className="mt-2 text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Estado de cuenta</h1>
          <p className="mt-1 text-xs md:text-sm font-semibold text-slate-500 dark:text-slate-400">{currentUnit?.unitNumber ?? 'Casa'}</p>
        </header>

        {/* TARJETAS DE BALANCE RESIDENCIAL: GRID 2x2 EN MÓVIL, 4 COLS EN DESKTOP */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 md:gap-4">
          {/* SALDO ACTUAL */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated dark:border-white/10 flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Saldo actual</p>
              <span className={`w-8 h-8 sm:w-9 sm:h-9 rounded-2xl flex items-center justify-center shrink-0 border ${solvent ? 'bg-emerald-500/15 border-emerald-400/30 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300' : 'bg-rose-500/15 border-rose-400/30 dark:border-rose-500/30 text-rose-800 dark:text-rose-300'}`}>
                <Wallet size={16} />
              </span>
            </div>
            <div>
              <p className={`text-xl sm:text-2xl font-extrabold tracking-tight mt-2 ${solvent ? 'text-slate-900 dark:text-white' : 'text-rose-700 dark:text-rose-400'}`}>
                ${displayBalance}
              </p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                {solvent
                  ? pendingTotal > 0
                    ? `Al corriente · Vence día ${configuredDueDay}`
                    : 'Al corriente en cuotas'
                  : 'Pago vencido pendiente'}
              </p>
            </div>
          </div>

          {/* TOTAL APORTADO / RECAUDADO */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated dark:border-white/10 flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Total aportado</p>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <CheckCircle2 size={16} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-emerald-700 dark:text-emerald-400 mt-2">
                ${paidTotal > 0 ? paidTotal.toLocaleString('es-MX', { minimumFractionDigits: 0 }) : '0'}
              </p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Cuotas cubiertas</p>
            </div>
          </div>

          {/* POR LIQUIDAR */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated dark:border-white/10 flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Por liquidar</p>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-amber-500/15 border border-amber-400/30 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle size={16} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-amber-700 dark:text-amber-400 mt-2">
                ${pendingTotal > 0 ? pendingTotal.toLocaleString('es-MX', { minimumFractionDigits: 0 }) : '0'}
              </p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Cargos pendientes</p>
            </div>
          </div>

          {/* RECIBOS OFICIALES */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated dark:border-white/10 flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Recibos emitidos</p>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-blue-500/15 border border-blue-400/30 dark:border-blue-500/30 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Receipt size={16} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">
                {receipts.length}
              </p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Comprobantes válidos</p>
            </div>
          </div>
        </div>

        {/* CONCILIACIÓN BANCARIA CON IA Y TABLA DE CUOTAS */}
        <ResidentReceiptConciliator initialInvoices={conciliatorInvoices} />

        {/* RECIBOS EMITIDOS */}
        <Card id="recibos" className="rounded-[2.25rem] liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-lg py-0 gap-0 overflow-hidden">
          <CardHeader className="p-5 sm:p-6 pb-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/15 border border-emerald-400/30 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300">
                <FileText size={20} />
              </span>
              <div>
                <CardTitle className="text-lg font-extrabold text-slate-900 dark:text-white">Recibos Emitidos</CardTitle>
                <CardDescription className="text-xs text-slate-500 dark:text-slate-400">Comprobantes oficiales de tus aportaciones con sello digital.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 sm:p-6 pt-0">
            <div className="space-y-3">
              {receipts.map(({ receipt, invoice }) => {
                const concept = receipt.concept || invoice?.concept || 'Cuota de Mantenimiento Residencial';
                const formattedDate = receipt.createdAt
                  ? new Date(receipt.createdAt).toLocaleDateString('es-MX', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Reciente';

                return (
                  <div
                    key={receipt.id}
                    className="flex flex-col gap-3 rounded-[1.75rem] p-4 sm:p-5 liquid-glass-subtle dark:border-white/10 transition-all hover:scale-[1.005] hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-blue-500/15 border border-blue-400/30 dark:border-blue-500/30 px-3 py-0.5 font-mono text-xs font-bold text-blue-800 dark:text-blue-300">
                          {receipt.receiptFolio}
                        </span>
                        <span className="text-xs text-slate-300 dark:text-slate-600">·</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">{formattedDate}</span>
                        <Badge
                          variant="outline"
                          className="border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/40 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 liquid-pill"
                        >
                          ● Acreditado
                        </Badge>
                      </div>

                      <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white pt-0.5">{concept}</p>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          Método: <strong className="text-slate-700 dark:text-slate-200">{receipt.paymentMethod || 'TRANSFERENCIA'}</strong>
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="truncate max-w-[200px] sm:max-w-xs font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          Hash: {receipt.verificationHash.slice(0, 16)}...
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2.5 border-t border-slate-200/50 dark:border-white/10 pt-2.5 sm:border-0 sm:pt-0 shrink-0">
                      <p className="text-base sm:text-lg font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                        ${Number(receipt.amountPaid).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </p>

                      <a
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-slate-900 dark:bg-slate-100 px-5 py-2 text-xs font-bold text-white dark:text-slate-900 shadow-sm hover:bg-slate-800 dark:hover:bg-white active:scale-95 transition-all liquid-pill"
                        href={`/recibos/${encodeURIComponent(receipt.receiptFolio)}?h=${encodeURIComponent(receipt.verificationHash)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={14} />
                        <span>Ver Recibo</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
            {receipts.length === 0 && (
              <div className="flex flex-col items-center justify-center py-10 text-center rounded-[2rem] liquid-glass-subtle dark:border-white/10 p-6">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/80 dark:bg-white/10 border border-slate-200/60 dark:border-white/10 text-slate-400 dark:text-slate-500 mb-2">
                  <Receipt size={24} />
                </span>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Aún no hay recibos emitidos</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                  Al registrarse los pagos de tus cuotas ordinarias o extraordinarias, podrás consultar y descargar tus comprobantes oficiales aquí.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
