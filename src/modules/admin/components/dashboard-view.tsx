'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Home,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { LocalAdminDashboardData } from '../dashboard-actions';

interface LocalAdminDashboardViewProps {
  data: LocalAdminDashboardData;
  role: string;
}

export function LocalAdminDashboardView({ data, role }: LocalAdminDashboardViewProps) {
  const [hoveredTrendMonth, setHoveredTrendMonth] = useState<string | null>(null);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const { financialSummary, unitRoster, trend, topDelinquentUnits, recentPayments } = data;

  // Cálculo para la gráfica de barras de 6 meses
  const maxBilled = Math.max(
    ...trend.map((t) => Math.max(t.facturado, t.cobrado)),
    1000
  );

  // Cálculo para la gráfica de dona (Estado de Cartera)
  const totalUnits = Math.max(1, unitRoster.totalUnits);
  const paidPercent = Math.round((unitRoster.paidUnits / totalUnits) * 100);
  const pendingPercent = Math.round((unitRoster.pendingUnits / totalUnits) * 100);
  const delinquentPercent = Math.max(0, 100 - paidPercent - pendingPercent);

  // Parámetros SVG para la dona
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const paidStroke = (paidPercent / 100) * circumference;
  const pendingStroke = (pendingPercent / 100) * circumference;
  const delinquentStroke = (delinquentPercent / 100) * circumference;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* =========================================================================
          ENCABEZADO EJECUTIVO (Liquid Glass)
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/15 border-emerald-500/30 dark:border-emerald-500/30 flex items-center gap-1.5 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
              Sistema en Línea
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-slate-400">
              Panel Operativo Local
            </span>
          </div>

          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {data.clusterName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            Control de cobranza, estado de cartera y operaciones condominales en tiempo real.
          </p>
        </div>

        {/* SELECTOR DE PERÍODO & ACCIONES DIRECTAS */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="liquid-glass-subtle inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs">
            <Clock size={15} className="text-slate-400 dark:text-slate-500" />
            <span className="text-slate-500 dark:text-slate-400">Ciclo:</span>
            <span className="text-slate-900 dark:text-white font-extrabold">{data.currentPeriod}</span>
          </div>

          <Button
            asChild
            variant="outline"
            className="min-h-[46px] rounded-2xl border-blue-200/80 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/15 hover:bg-blue-100/90 dark:hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 font-extrabold text-xs shadow-xs px-4.5 active:scale-[0.98] transition-all"
          >
            <Link href={'/admin/finanzas/conciliaciones' as never}>
              <Sparkles size={16} className="mr-2 text-blue-600 dark:text-blue-400" />
              <span>Conciliación IA</span>
            </Link>
          </Button>

          <Button
            asChild
            className="min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-extrabold text-xs shadow-md shadow-emerald-600/20 px-5 active:scale-[0.98] transition-all"
          >
            <Link href="/admin/finanzas">
              <Wallet size={16} className="mr-2" />
              <span>Gestión de Cuotas</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* =========================================================================
          FILA 1: KPIs RÁPIDOS (4 TARJETAS LIQUID GLASS ELEVATED)
         ========================================================================= */}
      <section className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-6 items-stretch">
        {/* KPI 1: % COBRANZA DEL MES */}
        <div className="liquid-glass-elevated rounded-[2rem] h-auto min-h-fit p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 hover:shadow-lg">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
                % Cobranza del Mes
              </span>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-2xs">
                <TrendingUp size={20} />
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 my-1">
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {financialSummary.collectionRate}%
                </span>
                <span
                  className={`liquid-pill text-[11px] font-extrabold px-2.5 py-0.5 inline-flex ${
                    financialSummary.collectionRate >= 80
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/25'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25'
                  }`}
                >
                  {financialSummary.collectionRate >= 80 ? 'Meta saludable' : 'Atención requerida'}
                </span>
              </div>

              {/* BARRA DE PROGRESO CON GRADIENTE ESMERALDA */}
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/60 dark:bg-slate-800 p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700 rounded-full shadow-xs"
                  style={{ width: `${Math.min(100, financialSummary.collectionRate)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed font-medium text-slate-500 dark:text-slate-400">
            <span>Recaudado: <strong className="text-slate-800 dark:text-slate-200">{formatCurrency(financialSummary.totalCollected)}</strong></span>
            <span>de {formatCurrency(financialSummary.totalBilled)}</span>
          </div>
        </div>

        {/* KPI 2: CARTERA VENCIDA TOTAL */}
        <div className="liquid-glass-elevated rounded-[2rem] h-auto min-h-fit p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 hover:shadow-lg">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
                Cartera Vencida
              </span>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-2xs">
                <AlertTriangle size={20} />
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 my-1">
              <span className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight">
                {formatCurrency(financialSummary.delinquentBalance)}
              </span>
              <span className="liquid-pill text-[11px] font-extrabold px-2.5 py-0.5 inline-flex bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/25">
                {unitRoster.delinquentUnits} {unitRoster.delinquentUnits === 1 ? 'vivienda' : 'viviendas'} en mora
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed font-medium text-slate-400 dark:text-slate-500">
            <span>Saldo histórico acumulado no liquidado.</span>
          </div>
        </div>

        {/* KPI 3: VIVIENDAS ACTIVAS */}
        <div className="liquid-glass-elevated rounded-[2rem] h-auto min-h-fit p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 hover:shadow-lg">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
                Viviendas Habitadas
              </span>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-2xs">
                <Home size={20} />
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 my-1">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {unitRoster.activeUnits} <span className="text-sm font-semibold text-slate-400 dark:text-slate-500">/ {unitRoster.totalUnits}</span>
              </span>
              <span className="liquid-pill text-[11px] font-extrabold px-2.5 py-0.5 inline-flex bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-500/25">
                {Math.round((unitRoster.activeUnits / totalUnits) * 100)}% Ocupación
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed font-medium text-slate-500 dark:text-slate-400">
            <span>Deshabitadas: <strong className="text-slate-800 dark:text-slate-200">{unitRoster.vacantUnits}</strong></span>
            <Link
              href="/admin/residentes"
              className="font-extrabold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition inline-flex items-center gap-0.5"
            >
              Padrón <ChevronRightIcon />
            </Link>
          </div>
        </div>

        {/* KPI 4: INCIDENCIAS ABIERTAS */}
        <div className="liquid-glass-elevated rounded-[2rem] h-auto min-h-fit p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 hover:shadow-lg">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
                Incidencias Abiertas
              </span>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-2xs">
                <ShieldAlert size={20} />
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 my-1">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {data.openIncidentsCount}
              </span>
              <span
                className={`liquid-pill text-[11px] font-extrabold px-2.5 py-0.5 inline-flex ${
                  data.openIncidentsCount === 0
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/25'
                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25'
                }`}
              >
                {data.openIncidentsCount === 0 ? 'Sin reportes' : 'En atención'}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed font-medium text-slate-500 dark:text-slate-400">
            <span>Áreas comunes y servicios</span>
            <Link
              href="/admin/incidencias"
              className="font-extrabold text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 transition inline-flex items-center gap-0.5"
            >
              Ver tickets <ChevronRightIcon />
            </Link>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FILA 2: VISUALIZACIONES GRÁFICAS (TENDENCIA Y ESTADO DE CARTERA)
         ========================================================================= */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* GRÁFICA DE BARRAS: TENDENCIA SEMESTRAL (2 COLUMNAS) */}
        <div className="lg:col-span-2 liquid-glass rounded-[2.25rem] p-6 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-200/50 dark:border-white/10">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Tendencia Semestral de Cobranza
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Comparativa de monto facturado vs. monto recaudado en los últimos 6 meses.
              </p>
            </div>

            {/* LEYENDA */}
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <span className="h-3 w-3 rounded-md bg-[#1E3A8A] dark:bg-blue-600" />
                Facturado
              </span>
              <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <span className="h-3 w-3 rounded-md bg-emerald-600 dark:bg-emerald-500 shadow-2xs" />
                Recaudado
              </span>
            </div>
          </div>

          <div className="pt-5">
            {/* GRÁFICA DE BARRAS SVG Y FLEX CONTAINER */}
            <div className="h-64 w-full flex items-end justify-between gap-3 pt-6 border-b border-slate-200/60 dark:border-slate-800 pb-2">
              {trend.map((item) => {
                const billedHeight = Math.max(12, Math.round((item.facturado / maxBilled) * 190));
                const collectedHeight = Math.max(10, Math.round((item.cobrado / maxBilled) * 190));
                const efficiency = Math.round((item.cobrado / (item.facturado || 1)) * 100);
                const isHovered = hoveredTrendMonth === item.month;

                return (
                  <div
                    key={item.month}
                    className="flex-1 flex flex-col items-center group relative cursor-pointer"
                    onMouseEnter={() => setHoveredTrendMonth(item.month)}
                    onMouseLeave={() => setHoveredTrendMonth(null)}
                  >
                    {/* TOOLTIP FLOTANTE LIQUID GLASS */}
                    {isHovered && (
                      <div className="absolute -top-18 z-20 whitespace-nowrap rounded-2xl border border-slate-700/80 bg-slate-900/90 backdrop-blur-md px-3.5 py-2 text-[11px] text-white shadow-xl pointer-events-none transition-all animate-in fade-in zoom-in-95">
                        <p className="font-extrabold text-slate-200">{item.month}</p>
                        <p className="text-emerald-400 font-bold">Cobrado: {formatCurrency(item.cobrado)} ({efficiency}%)</p>
                        <p className="text-blue-300 font-medium">Facturado: {formatCurrency(item.facturado)}</p>
                      </div>
                    )}

                    {/* GRUPO DE BARRAS PARALELAS */}
                    <div className="w-full flex items-end justify-center gap-1 sm:gap-2 h-48">
                      {/* BARRA FACTURADO */}
                      <div
                        className="w-1/2 max-w-[24px] rounded-t-lg bg-[#1E3A8A]/90 dark:bg-blue-600/80 group-hover:bg-[#1E3A8A] dark:group-hover:bg-blue-500 transition-all shadow-2xs"
                        style={{ height: `${billedHeight}px` }}
                      />
                      {/* BARRA COBRADO */}
                      <div
                        className="w-1/2 max-w-[24px] rounded-t-lg bg-emerald-600 dark:bg-emerald-500 group-hover:bg-emerald-500 dark:group-hover:bg-emerald-400 transition-all shadow-xs"
                        style={{ height: `${collectedHeight}px` }}
                      />
                    </div>

                    {/* ETIQUETA DEL MES */}
                    <span className="mt-3 text-xs font-bold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                      {item.month}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500 dark:text-slate-400 gap-1">
              <span>Base de cálculo mensual: Cuota ordinaria × {unitRoster.totalUnits} viviendas</span>
              <span className="font-extrabold text-slate-700 dark:text-slate-300">Promedio de recaudación: ~{financialSummary.collectionRate}%</span>
            </div>
          </div>
        </div>

        {/* GRÁFICA DE DONA: ESTADO DE CARTERA (1 COLUMNA) */}
        <div className="liquid-glass rounded-[2.25rem] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-200/50 dark:border-white/10">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Estado de Cartera
            </h2>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Distribución de las {unitRoster.totalUnits} viviendas del clúster.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center py-4">
            {/* DONA SVG CON CÁLCULO DE SEGMENTOS EXACTOS */}
            <div className="relative grid place-items-center">
              <svg width="170" height="170" viewBox="0 0 170 170" className="-rotate-90">
                {/* Círculo base de fondo */}
                <circle
                  cx="85"
                  cy="85"
                  r={radius}
                  stroke="rgba(226, 232, 240, 0.6)"
                  strokeWidth="16"
                  fill="transparent"
                  className="stroke-slate-200/60 dark:stroke-slate-800"
                />

                {/* Segmento: Al Corriente (Esmeralda #059669) */}
                <circle
                  cx="85"
                  cy="85"
                  r={radius}
                  stroke="#059669"
                  strokeWidth="16"
                  fill="transparent"
                  strokeDasharray={`${paidStroke} ${circumference}`}
                  strokeDashoffset="0"
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />

                {/* Segmento: Pendiente (Azul #3b82f6) */}
                {pendingPercent > 0 && (
                  <circle
                    cx="85"
                    cy="85"
                    r={radius}
                    stroke="#3b82f6"
                    strokeWidth="16"
                    fill="transparent"
                    strokeDasharray={`${pendingStroke} ${circumference}`}
                    strokeDashoffset={-paidStroke}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                )}

                {/* Segmento: En Mora (Rojo #e11d48) */}
                {delinquentPercent > 0 && (
                  <circle
                    cx="85"
                    cy="85"
                    r={radius}
                    stroke="#e11d48"
                    strokeWidth="16"
                    fill="transparent"
                    strokeDasharray={`${delinquentStroke} ${circumference}`}
                    strokeDashoffset={-(paidStroke + pendingStroke)}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                )}
              </svg>

              {/* CENTRO DE LA DONA */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{paidPercent}%</span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Al corriente
                </span>
              </div>
            </div>

            {/* DESGLOSE Y LEYENDA TIPO WIDGETS LIQUID */}
            <div className="mt-5 w-full space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-2xl bg-emerald-500/10 dark:bg-emerald-950/40 p-2.5 text-emerald-950 dark:text-emerald-200 font-bold border border-emerald-500/20 dark:border-emerald-500/30">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500 shadow-xs" />
                  Al Corriente
                </span>
                <span className="font-extrabold">{unitRoster.paidUnits} casas ({paidPercent}%)</span>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-blue-500/10 dark:bg-blue-950/40 p-2.5 text-blue-950 dark:text-blue-200 font-bold border border-blue-500/20 dark:border-blue-500/30">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-500 dark:bg-blue-400 shadow-xs" />
                  Factura Pendiente
                </span>
                <span className="font-extrabold">{unitRoster.pendingUnits} casas ({pendingPercent}%)</span>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-rose-500/10 dark:bg-rose-950/40 p-2.5 text-rose-950 dark:text-rose-200 font-bold border border-rose-500/20 dark:border-rose-500/30">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-600 dark:bg-rose-500 shadow-xs" />
                  Con Saldo en Mora
                </span>
                <span className="font-extrabold text-rose-700 dark:text-rose-400">{unitRoster.delinquentUnits} casas ({delinquentPercent}%)</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FILA 3: MÓDULOS ACCIONABLES (TOP MOROSOS & FEED DE ÚLTIMOS PAGOS)
         ========================================================================= */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* TABLA: VIVIENDAS CON MAYOR SALDO PENDIENTE */}
        <div className="liquid-glass rounded-[2.25rem] p-6 shadow-sm">
          <div className="pb-4 flex flex-row items-center justify-between border-b border-slate-200/50 dark:border-white/10">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Viviendas con Mayor Saldo Pendiente
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Top 5 de unidades con adeudo histórico acumulado.
              </p>
            </div>

            <Button asChild variant="ghost" size="sm" className="text-xs text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 font-extrabold gap-1 rounded-xl">
              <Link href="/admin/residentes">
                <span>Ver todas</span>
                <ArrowRight size={14} />
              </Link>
            </Button>
          </div>

          <div className="pt-4">
            {topDelinquentUnits.length > 0 ? (
              <div className="space-y-2">
                {topDelinquentUnits.map((item, idx) => (
                  <div
                    key={item.unitId || idx}
                    className="liquid-glass-subtle flex items-center justify-between p-3.5 rounded-2xl border border-white/60 dark:border-white/10 hover:bg-white/70 dark:hover:bg-slate-800/60 transition-all shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rose-500/15 text-rose-700 dark:text-rose-400 font-black text-xs border border-rose-500/25">
                        {item.unitNumber.replace(/casa\s*/i, 'C-')}
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                          {item.unitNumber} · <span className="font-bold text-slate-700 dark:text-slate-300">{item.residentName}</span>
                        </p>
                        <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {item.monthsOverdue} {item.monthsOverdue === 1 ? 'cuota vencida' : 'cuotas vencidas'}
                          {item.phone && ` · Tel: ${item.phone}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-black text-sm text-rose-600 dark:text-rose-400">
                        {formatCurrency(item.balance)}
                      </span>
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-[36px] h-8 px-3 rounded-xl border-slate-200/90 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/60 dark:hover:bg-blue-950/40 hover:text-blue-900 dark:hover:text-blue-200 active:scale-95 transition-all"
                      >
                        <Link href={`/admin/residentes/${item.unitId}`}>
                          <span>Ficha</span>
                          <ArrowUpRight size={13} className="ml-1 text-slate-400 dark:text-slate-500" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-emerald-300/80 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-8 text-center">
                <CheckCircle2 size={34} className="mx-auto text-emerald-600 dark:text-emerald-400 mb-2" />
                <p className="font-extrabold text-sm text-emerald-950 dark:text-emerald-200">
                  ¡Excelente! No hay viviendas con morosidad registrada
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                  Todas las unidades habitadas se encuentran al corriente de sus cuotas ordinarias.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* FEED: ÚLTIMOS PAGOS APLICADOS */}
        <div className="liquid-glass rounded-[2.25rem] p-6 shadow-sm">
          <div className="pb-4 flex flex-row items-center justify-between border-b border-slate-200/50 dark:border-white/10">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Últimos Pagos Aplicados
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Recibos foliados emitidos y validados en el sistema.
              </p>
            </div>

            <Button asChild variant="ghost" size="sm" className="text-xs text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 font-extrabold gap-1 rounded-xl">
              <Link href="/admin/finanzas">
                <span>Cobranza</span>
                <ArrowRight size={14} />
              </Link>
            </Button>
          </div>

          <div className="pt-4">
            {recentPayments.length > 0 ? (
              <div className="space-y-2">
                {recentPayments.map((receipt) => (
                  <div
                    key={receipt.receiptId || receipt.folio}
                    className="liquid-glass-subtle flex items-center justify-between p-3.5 rounded-2xl border border-white/60 dark:border-white/10 hover:bg-white/70 dark:hover:bg-slate-800/60 transition-all shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                        <Receipt size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                          {receipt.unitNumber} · <span className="font-bold text-slate-700 dark:text-slate-300">{receipt.residentName}</span>
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium truncate">
                          Folio: <code className="text-slate-600 dark:text-slate-400 font-bold">{receipt.folio}</code> · {receipt.paidAt}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <span className="font-black text-sm text-emerald-700 dark:text-emerald-400 block">
                          {formatCurrency(receipt.amount)}
                        </span>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          {receipt.paymentMethod}
                        </span>
                      </div>

                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-[36px] h-8 px-3 rounded-xl border-slate-200/90 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:border-emerald-400 dark:hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-900 dark:hover:text-emerald-200 active:scale-95 transition-all"
                      >
                        <Link href={`/recibos/${receipt.folio}`}>
                          <Eye size={13} className="mr-1 text-slate-400 dark:text-slate-500" />
                          <span>Recibo</span>
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300/80 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/40 p-8 text-center">
                <FileText size={34} className="mx-auto text-slate-400 dark:text-slate-500 mb-2" />
                <p className="font-extrabold text-sm text-slate-700 dark:text-slate-300">
                  No se han registrado pagos en este ciclo
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  Los recibos foliados emitidos aparecerán reflejados en este feed en tiempo real.
                </p>
                <Button asChild size="sm" className="mt-4 rounded-xl bg-emerald-600 dark:bg-emerald-500 text-white font-extrabold text-xs">
                  <Link href="/admin/finanzas">Registrar Cobranza</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================================
          ACCESOS DIRECTOS OPERATIVOS (Liquid Glass Elevated)
         ========================================================================= */}
      <section className="liquid-glass-elevated rounded-[2.25rem] p-6 text-slate-900 dark:text-white shadow-sm border border-white/80 dark:border-white/10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-black flex items-center gap-2 text-slate-900 dark:text-white">
              <Sparkles size={19} className="text-emerald-600 dark:text-emerald-400" />
              <span>Accesos Rápidos del Administrador</span>
            </h3>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              Atajos directos a los flujos operativos principales de la privada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              asChild
              variant="outline"
              className="min-h-[46px] rounded-2xl border-slate-200/90 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold shadow-2xs active:scale-[0.98] transition-all"
            >
              <Link href="/admin/residentes">
                <Users size={16} className="mr-2 text-blue-600 dark:text-blue-400" />
                Padrón de Casas
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="min-h-[46px] rounded-2xl border-slate-200/90 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold shadow-2xs active:scale-[0.98] transition-all"
            >
              <Link href="/admin/amenidades">
                <Building size={16} className="mr-2 text-purple-600 dark:text-purple-400" />
                Amenidades
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="min-h-[46px] rounded-2xl border-slate-200/90 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold shadow-2xs active:scale-[0.98] transition-all"
            >
              <Link href="/admin/incidencias">
                <AlertTriangle size={16} className="mr-2 text-amber-600 dark:text-amber-400" />
                Incidencias
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function ChevronRightIcon() {
  return (
    <svg className="h-3 w-3 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
    </svg>
  );
}
