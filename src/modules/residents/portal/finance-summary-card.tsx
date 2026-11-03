import Link from 'next/link';
import { ChevronRight, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

/** Tarjeta horizontal compacta con la situación financiera de la unidad. */
export function FinanceSummaryCard({ balance, isSolvent }: { balance: number; isSolvent: boolean }) {
  const formatted = `$${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
  return (
    <Link
      href="/residente/finanzas"
      className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition hover:border-blue-500/40 active:scale-[0.99]"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
        <Wallet size={20} strokeWidth={1.8} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-slate-500">Saldo actual</p>
        <p className="text-lg font-extrabold leading-tight text-slate-900">{balance > 0 ? formatted : '$0.00'}</p>
      </div>
      <Badge
        variant="outline"
        className={
          isSolvent
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border-rose-200 bg-rose-50 text-rose-700'
        }
      >
        {isSolvent ? 'Al corriente' : 'Adeudo'}
      </Badge>
      <span className="hidden text-xs font-semibold text-blue-700 sm:inline">Estado de cuenta</span>
      <ChevronRight size={16} className="shrink-0 text-slate-400" aria-hidden />
    </Link>
  );
}
