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
          ENCABEZADO EJECUTIVO
         ========================================================================= */}
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
            >
              ● Sistema en Línea
            </Badge>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              Panel Operativo Local
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {data.clusterName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Control de cobranza, estado de cartera y operaciones condominales en tiempo real.
          </p>
        </div>

        {/* SELECTOR DE PERÍODO & ACCIONES DIRECTAS */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
            <Clock size={14} className="text-slate-400" />
            <span>Ciclo: </span>
            <span className="text-slate-900 font-bold">{data.currentPeriod}</span>
          </div>

          <Button
            asChild
            variant="outline"
            className="min-h-[44px] rounded-2xl border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 font-bold text-xs shadow-xs px-4"
          >
            <Link href={'/admin/finanzas/conciliaciones' as never}>
              <Sparkles size={15} className="mr-1.5" />
              <span>Conciliación IA</span>
            </Link>
          </Button>

          <Button
            asChild
            variant="default"
            className="min-h-[44px] rounded-2xl bg-[#00875a] hover:bg-[#00734c] text-white font-bold text-xs shadow-xs px-4"
          >
            <Link href="/admin/finanzas">
              <Wallet size={15} className="mr-1.5" />
              <span>Gestión de Cuotas</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* =========================================================================
          FILA 1: KPIs RÁPIDOS (4 TARJETAS HALLMARK)
         ========================================================================= */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: % COBRANZA DEL MES */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
          <CardHeader className="p-0 flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              % Cobranza del Mes
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-[#00875a]">
              <TrendingUp size={18} />
            </span>
          </CardHeader>
          <CardContent className="p-0 pt-1">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold text-slate-900">
                {financialSummary.collectionRate}%
              </span>
              <Badge
                variant="outline"
                className={`text-[11px] font-semibold ${
                  financialSummary.collectionRate >= 80
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                {financialSummary.collectionRate >= 80 ? 'Meta saludable' : 'Atención requerida'}
              </Badge>
            </div>

            {/* BARRA DE PROGRESO ESMERALDA #00875a */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-[#00875a] transition-all duration-700 rounded-full"
                style={{ width: `${Math.min(100, financialSummary.collectionRate)}%` }}
              />
            </div>

            <p className="mt-2 text-[11px] text-slate-500 flex justify-between">
              <span>Recaudado: <strong>{formatCurrency(financialSummary.totalCollected)}</strong></span>
              <span>de {formatCurrency(financialSummary.totalBilled)}</span>
            </p>
          </CardContent>
        </Card>

        {/* KPI 2: CARTERA VENCIDA TOTAL */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
          <CardHeader className="p-0 flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Cartera Vencida
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle size={18} />
            </span>
          </CardHeader>
          <CardContent className="p-0 pt-1">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold text-rose-600">
                {formatCurrency(financialSummary.delinquentBalance)}
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5">
              <Badge
                variant="outline"
                className="border-rose-200 bg-rose-50/70 text-rose-700 text-xs font-semibold px-2 py-0.5 rounded-full"
              >
                {unitRoster.delinquentUnits} {unitRoster.delinquentUnits === 1 ? 'vivienda' : 'viviendas'} en mora
              </Badge>
            </div>

            <p className="mt-2 text-[11px] text-slate-400">
              Saldo histórico acumulado no liquidado.
            </p>
          </CardContent>
        </Card>

        {/* KPI 3: VIVIENDAS ACTIVAS */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
          <CardHeader className="p-0 flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Viviendas Habitadas
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600">
              <Home size={18} />
            </span>
          </CardHeader>
          <CardContent className="p-0 pt-1">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold text-slate-900">
                {unitRoster.activeUnits} <span className="text-sm font-medium text-slate-400">/ {unitRoster.totalUnits}</span>
              </span>
              <Badge
                variant="outline"
                className="border-blue-200 bg-blue-50 text-blue-700 text-[11px] font-semibold"
              >
                {Math.round((unitRoster.activeUnits / totalUnits) * 100)}% Ocupación
              </Badge>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span>Deshabitadas: <strong>{unitRoster.vacantUnits}</strong></span>
              <Link
                href="/admin/residentes"
                className="font-semibold text-blue-600 hover:text-blue-800 transition inline-flex items-center gap-0.5"
              >
                Padrón <ChevronRightIcon />
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* KPI 4: INCIDENCIAS ABIERTAS */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
          <CardHeader className="p-0 flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Incidencias Abiertas
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <ShieldAlert size={18} />
            </span>
          </CardHeader>
          <CardContent className="p-0 pt-1">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold text-slate-900">
                {data.openIncidentsCount}
              </span>
              <Badge
                variant="outline"
                className={`text-[11px] font-semibold ${
                  data.openIncidentsCount === 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                {data.openIncidentsCount === 0 ? 'Sin reportes' : 'En atención'}
              </Badge>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span>Áreas comunes y servicios</span>
              <Link
                href="/admin/incidencias"
                className="font-semibold text-amber-700 hover:text-amber-900 transition inline-flex items-center gap-0.5"
              >
                Ver tickets <ChevronRightIcon />
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* =========================================================================
          FILA 2: VISUALIZACIONES GRÁFICAS (TENDENCIA Y ESTADO DE CARTERA)
         ========================================================================= */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* GRÁFICA DE BARRAS: TENDENCIA SEMESTRAL (2 COLUMNAS) */}
        <Card className="lg:col-span-2 rounded-3xl border-slate-200/80 bg-white p-6 shadow-xs">
          <CardHeader className="p-0 pb-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-slate-900">
                  Tendencia Semestral de Cobranza
                </CardTitle>
                <CardDescription className="text-xs text-slate-500 mt-0.5">
                  Comparativa de monto facturado vs. monto recaudado en los últimos 6 meses.
                </CardDescription>
              </div>

              {/* LEYENDA */}
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-3 w-3 rounded-xs bg-[#1E3A8A]" />
                  Facturado
                </span>
                <span className="flex items-center gap-1.5 text-[#00875a]">
                  <span className="h-3 w-3 rounded-xs bg-[#00875a]" />
                  Recaudado
                </span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0 pt-4">
            {/* GRÁFICA DE BARRAS SVG Y FLEX CONTAINER */}
            <div className="h-64 w-full flex items-end justify-between gap-3 pt-6 border-b border-slate-100 pb-2">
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
                    {/* TOOLTIP FLOTANTE */}
                    {isHovered && (
                      <div className="absolute -top-16 z-20 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-[11px] text-white shadow-xl pointer-events-none transition-all animate-in fade-in zoom-in-95">
                        <p className="font-bold text-slate-200">{item.month}</p>
                        <p className="text-emerald-400">Cobrado: {formatCurrency(item.cobrado)} ({efficiency}%)</p>
                        <p className="text-blue-300">Facturado: {formatCurrency(item.facturado)}</p>
                      </div>
                    )}

                    {/* GRUPO DE BARRAS PARALELAS */}
                    <div className="w-full flex items-end justify-center gap-1 sm:gap-2 h-48">
                      {/* BARRA FACTURADO */}
                      <div
                        className="w-1/2 max-w-[24px] rounded-t-md bg-[#1E3A8A]/90 group-hover:bg-[#1E3A8A] transition-all"
                        style={{ height: `${billedHeight}px` }}
                      />
                      {/* BARRA COBRADO */}
                      <div
                        className="w-1/2 max-w-[24px] rounded-t-md bg-[#00875a] group-hover:bg-[#00734c] transition-all shadow-xs"
                        style={{ height: `${collectedHeight}px` }}
                      />
                    </div>

                    {/* ETIQUETA DEL MES */}
                    <span className="mt-3 text-xs font-semibold text-slate-600 group-hover:text-slate-900">
                      {item.month}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
              <span>Base de cálculo mensual: Cuota ordinaria × {unitRoster.totalUnits} viviendas</span>
              <span className="font-medium text-slate-600">Promedio de recaudación: ~{financialSummary.collectionRate}%</span>
            </div>
          </CardContent>
        </Card>

        {/* GRÁFICA DE DONA: ESTADO DE CARTERA (1 COLUMNA) */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-6 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-0 pb-3">
            <CardTitle className="text-lg font-bold text-slate-900">
              Estado de Cartera
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Distribución de las {unitRoster.totalUnits} viviendas del clúster.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0 flex flex-col items-center justify-center py-2">
            {/* DONA SVG CON CÁLCULO DE SEGMENTOS EXACTOS */}
            <div className="relative grid place-items-center">
              <svg width="170" height="170" viewBox="0 0 170 170" className="-rotate-90">
                {/* Círculo base de fondo */}
                <circle
                  cx="85"
                  cy="85"
                  r={radius}
                  stroke="#f1f5f9"
                  strokeWidth="16"
                  fill="transparent"
                />

                {/* Segmento: Al Corriente (Esmeralda #00875a) */}
                <circle
                  cx="85"
                  cy="85"
                  r={radius}
                  stroke="#00875a"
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
                <span className="text-2xl font-black text-slate-900">{paidPercent}%</span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Al corriente
                </span>
              </div>
            </div>

            {/* DESGLOSE Y LEYENDA */}
            <div className="mt-5 w-full space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-emerald-50/60 p-2 text-emerald-950 font-medium border border-emerald-100/60">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#00875a]" />
                  Al Corriente
                </span>
                <span className="font-bold">{unitRoster.paidUnits} casas ({paidPercent}%)</span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-blue-50/60 p-2 text-blue-950 font-medium border border-blue-100/60">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                  Factura Pendiente
                </span>
                <span className="font-bold">{unitRoster.pendingUnits} casas ({pendingPercent}%)</span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-rose-50/60 p-2 text-rose-950 font-medium border border-rose-100/60">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                  Con Saldo en Mora
                </span>
                <span className="font-bold text-rose-700">{unitRoster.delinquentUnits} casas ({delinquentPercent}%)</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* =========================================================================
          FILA 3: MÓDULOS ACCIONABLES (TOP MOROSOS & FEED DE ÚLTIMOS PAGOS)
         ========================================================================= */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* TABLA: VIVIENDAS CON MAYOR SALDO PENDIENTE */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-6 shadow-xs">
          <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <span>Viviendas con Mayor Saldo Pendiente</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Top 5 de unidades con adeudo histórico acumulado.
              </CardDescription>
            </div>

            <Button asChild variant="ghost" size="sm" className="text-xs text-blue-700 hover:text-blue-900 font-semibold gap-1">
              <Link href="/admin/residentes">
                <span>Ver todas</span>
                <ArrowRight size={14} />
              </Link>
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            {topDelinquentUnits.length > 0 ? (
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100">
                {topDelinquentUnits.map((item, idx) => (
                  <div
                    key={item.unitId || idx}
                    className="flex items-center justify-between p-3.5 hover:bg-slate-50/80 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-700 font-bold text-xs border border-rose-200/60">
                        {item.unitNumber.replace(/casa\s*/i, 'C-')}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">
                          {item.unitNumber} · <span className="font-semibold text-slate-700">{item.residentName}</span>
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {item.monthsOverdue} {item.monthsOverdue === 1 ? 'cuota vencida' : 'cuotas vencidas'}
                          {item.phone && ` · Tel: ${item.phone}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-extrabold text-sm text-rose-600">
                        {formatCurrency(item.balance)}
                      </span>
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-[36px] h-8 px-2.5 rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-900"
                      >
                        <Link href={`/admin/residentes/${item.unitId}`}>
                          <span>Ficha</span>
                          <ArrowUpRight size={13} className="ml-1 text-slate-400" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-8 text-center">
                <CheckCircle2 size={32} className="mx-auto text-emerald-600 mb-2" />
                <p className="font-bold text-sm text-emerald-950">
                  ¡Excelente! No hay viviendas con morosidad registrada
                </p>
                <p className="text-xs text-emerald-700 mt-1">
                  Todas las unidades habitadas se encuentran al corriente de sus cuotas ordinarias.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* FEED: ÚLTIMOS PAGOS APLICADOS */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-6 shadow-xs">
          <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">
                Últimos Pagos Aplicados
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Recibos foliados emitidos y validados en el sistema.
              </CardDescription>
            </div>

            <Button asChild variant="ghost" size="sm" className="text-xs text-emerald-700 hover:text-emerald-900 font-semibold gap-1">
              <Link href="/admin/finanzas">
                <span>Cobranza</span>
                <ArrowRight size={14} />
              </Link>
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            {recentPayments.length > 0 ? (
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100">
                {recentPayments.map((receipt) => (
                  <div
                    key={receipt.receiptId || receipt.folio}
                    className="flex items-center justify-between p-3.5 hover:bg-slate-50/80 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-[#00875a] border border-emerald-200/60">
                        <Receipt size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">
                          {receipt.unitNumber} · <span className="font-semibold text-slate-700">{receipt.residentName}</span>
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          Folio: <code className="text-slate-600 font-medium">{receipt.folio}</code> · {receipt.paidAt}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <span className="font-extrabold text-sm text-emerald-700 block">
                          {formatCurrency(receipt.amount)}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {receipt.paymentMethod}
                        </span>
                      </div>

                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-[36px] h-8 px-2.5 rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900"
                      >
                        <Link href={`/recibos/${receipt.folio}`}>
                          <Eye size={13} className="mr-1 text-slate-400" />
                          <span>Recibo</span>
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
                <FileText size={32} className="mx-auto text-slate-400 mb-2" />
                <p className="font-bold text-sm text-slate-700">
                  No se han registrado pagos en este ciclo
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Los recibos foliados emitidos aparecerán reflejados en este feed en tiempo real.
                </p>
                <Button asChild size="sm" className="mt-4 rounded-xl bg-[#00875a] text-white font-bold text-xs">
                  <Link href="/admin/finanzas">Registrar Cobranza</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* =========================================================================
          ACCESOS DIRECTOS OPERATIVOS
         ========================================================================= */}
      <section className="rounded-3xl border border-slate-200/80 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Sparkles size={18} className="text-emerald-400" />
              <span>Accesos Rápidos del Administrador</span>
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Atajos a los flujos operativos principales de la privada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              asChild
              variant="outline"
              className="min-h-[44px] rounded-2xl border-white/20 bg-white/10 text-white hover:bg-white/20 text-xs font-semibold"
            >
              <Link href="/admin/residentes">
                <Users size={15} className="mr-1.5 text-blue-300" />
                Padrón de Casas
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="min-h-[44px] rounded-2xl border-white/20 bg-white/10 text-white hover:bg-white/20 text-xs font-semibold"
            >
              <Link href="/admin/amenidades">
                <Building size={15} className="mr-1.5 text-purple-300" />
                Amenidades
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="min-h-[44px] rounded-2xl border-white/20 bg-white/10 text-white hover:bg-white/20 text-xs font-semibold"
            >
              <Link href="/admin/incidencias">
                <AlertTriangle size={15} className="mr-1.5 text-amber-300" />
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
