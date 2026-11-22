import Link from 'next/link';
import { ChevronRight, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

/** Tarjeta horizontal compacta con la situación financiera de la unidad. */
export function FinanceSummaryCard({ balance, isSolvent }: { balance: number; isSolvent: boolean }) {
  const formatted = `$${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
  return (
    <Link
      href="/residente/finanzas"
      className="flex min-h-[72px] items-center gap-3.5 rounded-[2rem] p-4 sm:p-5 liquid-glass-elevated dark:border-white/10 transition-all hover:scale-[1.005] hover:shadow-lg active:scale-[0.98]"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-500/15 border border-emerald-400/30 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 shadow-xs">
        <Wallet size={22} strokeWidth={1.8} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Saldo actual</p>
        <p className="text-xl font-extrabold leading-tight text-slate-900 dark:text-white tracking-tight">{balance > 0 ? formatted : '$0.00'}</p>
      </div>
      <Badge
        variant="outline"
        className={
          isSolvent
            ? 'border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold liquid-pill px-3 py-1 text-xs'
            : 'border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 font-bold liquid-pill px-3 py-1 text-xs'
        }
      >
        {isSolvent ? '● Al corriente' : '● Adeudo'}
      </Badge>
      <span className="hidden text-xs font-bold text-blue-700 dark:text-sky-400 sm:inline">Estado de cuenta</span>
      <ChevronRight size={18} className="shrink-0 text-slate-400 dark:text-slate-500" aria-hidden />
    </Link>
  );
}
