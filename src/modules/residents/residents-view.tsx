'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  DollarSign,
  Download,
  FileSpreadsheet,
  Home,
  LayoutGrid,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table as TableIcon,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ResidentEditDialog } from './resident-edit-dialog';
import { MassImportDialog } from './mass-import-dialog';
import { ResetPasswordDialog } from '@/modules/auth/components/reset-password-dialog';
import { UserStatusActionDialog } from '@/modules/auth/components/user-status-action-dialog';
import type { ResidentItem } from './actions';

export function ResidentsView({
  residents,
  clusterName,
  totalHousesProjected = 30,
  currentUserRole,
  currentUserClusterId,
}: {
  residents: ResidentItem[];
  clusterName: string;
  totalHousesProjected?: number;
  currentUserRole?: string;
  currentUserClusterId?: string;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'OCCUPIED' | 'VACANT' | 'SOLVENT' | 'DELINQUENT'>('ALL');
  const [viewMode, setViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');

  const filtered = residents.filter((item) => {
    const isOccupied = item.isOccupied;
    const matchesFilter =
      filter === 'ALL' ||
      (filter === 'OCCUPIED' && isOccupied) ||
      (filter === 'VACANT' && !isOccupied) ||
      (filter === 'SOLVENT' && isOccupied && item.solvencyStatus === 'SOLVENT') ||
      (filter === 'DELINQUENT' && isOccupied && item.solvencyStatus === 'DELINQUENT');

    const query = search.toLowerCase().trim();
    if (!query) return matchesFilter;

    const matchesSearch =
      item.unitNumber.toLowerCase().includes(query) ||
      `${item.firstName} ${item.lastName}`.toLowerCase().includes(query) ||
      item.phone.toLowerCase().includes(query) ||
      item.email.toLowerCase().includes(query);

    return matchesFilter && matchesSearch;
  });

  const totalHousesCount = residents.length;
  const occupiedUnits = residents.filter((r) => r.isOccupied).length;
  const vacantUnits = totalHousesCount - occupiedUnits;
  const solventUnits = residents.filter((r) => r.isOccupied && r.solvencyStatus === 'SOLVENT').length;
  const delinquentUnits = residents.filter((r) => r.isOccupied && r.solvencyStatus === 'DELINQUENT').length;
  const totalDebt = residents.reduce((sum, r) => sum + (parseFloat(r.currentBalance) || 0), 0);
  const occupancyPercentage = totalHousesCount
    ? Math.round((occupiedUnits / totalHousesCount) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* =========================================================================
          HEADER & METRIC SUMMARY (Liquid Glass Elevated)
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-500/15 border-blue-500/30">
            Padrón Residencial · {clusterName}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Habitantes y Viviendas
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            Directorio de casas, propietarios, números de contacto y control de adeudos.
          </p>
        </div>

        {/* ACCIONES DE IMPORTACIÓN MASIVA Y PLANTILLA */}
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/admin/unidades/plantilla"
            download="plantilla_padron_qoreliving.csv"
            className="liquid-pill inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-white/80 dark:bg-slate-800/80 px-4.5 text-xs font-extrabold text-slate-700 dark:text-slate-200 shadow-2xs transition-all hover:bg-white dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white active:scale-95"
          >
            <Download className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <span>Descargar Plantilla CSV</span>
          </a>

          <MassImportDialog />
        </div>
      </header>

      {/* =========================================================================
          METRIC CHIPS CON TOTAL DE CASAS DEL FRACCIONAMIENTO
         ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* TOTAL */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm transition hover:shadow-md border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">Total Clúster</p>
            <span className="w-9 h-9 rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/25 flex items-center justify-center shrink-0 shadow-2xs">
              <Home size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">{totalHousesCount}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Casas / lotes del clúster</p>
          </div>
        </div>

        {/* HABITADAS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm transition hover:shadow-md border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">Casas Habitadas</p>
            <span className="w-9 h-9 rounded-2xl bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/25 flex items-center justify-center shrink-0 shadow-2xs">
              <Users size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl font-black tracking-tight text-purple-700 dark:text-purple-400">{occupiedUnits}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">{occupancyPercentage}% de ocupación</p>
          </div>
        </div>

        {/* DESHABITADAS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm transition hover:shadow-md border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">Deshabitadas</p>
            <span className="w-9 h-9 rounded-2xl bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300/60 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-2xs">
              <Home size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl font-black tracking-tight text-slate-700 dark:text-slate-300">{vacantUnits}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">{100 - occupancyPercentage}% sin habitar</p>
          </div>
        </div>

        {/* AL CORRIENTE */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm transition hover:shadow-md border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">Al corriente</p>
            <span className="w-9 h-9 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0 shadow-2xs">
              <CheckCircle2 size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl font-black tracking-tight text-emerald-700 dark:text-emerald-400">{solventUnits}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              {occupiedUnits ? Math.round((solventUnits / occupiedUnits) * 100) : 0}% de solvencia
            </p>
          </div>
        </div>

        {/* CON ADEUDO */}
        <div className="col-span-2 lg:col-span-1 liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm transition hover:shadow-md border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">Con adeudo</p>
            <span className="w-9 h-9 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 flex items-center justify-center shrink-0 shadow-2xs">
              <AlertTriangle size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl font-black tracking-tight text-rose-700 dark:text-rose-400">{delinquentUnits}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              {totalDebt > 0 ? `$${totalDebt.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN` : 'Sin adeudos pendientes'}
            </p>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SEARCH, FILTERS AND VIEW TOGGLE (Sticky on Mobile)
         ========================================================================= */}
      <div className="sticky top-16 z-20 -mx-3 sm:mx-0 px-3 sm:px-0 py-3 backdrop-blur-xl bg-slate-50/80 dark:bg-slate-950/80 border-y border-slate-200/50 dark:border-white/10 sm:border-y-0 sm:bg-transparent sm:backdrop-blur-none transition-all">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={17} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por casa, habitante, teléfono o correo..."
              className="liquid-input flex min-h-[46px] w-full rounded-2xl pl-10 pr-4 text-sm text-slate-900 dark:text-white shadow-2xs outline-none transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-full bg-slate-200/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setFilter('ALL')}
                className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
                  filter === 'ALL'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                    : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
                }`}
              >
                Todas ({totalHousesCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('OCCUPIED')}
                className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
                  filter === 'OCCUPIED'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                    : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
                }`}
              >
                Habitadas ({occupiedUnits})
              </button>
              <button
                type="button"
                onClick={() => setFilter('VACANT')}
                className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
                  filter === 'VACANT'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                    : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
                }`}
              >
                Deshabitadas ({vacantUnits})
              </button>
              <button
                type="button"
                onClick={() => setFilter('SOLVENT')}
                className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
                  filter === 'SOLVENT'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                    : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
                }`}
              >
                Al corriente ({solventUnits})
              </button>
              <button
                type="button"
                onClick={() => setFilter('DELINQUENT')}
                className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
                  filter === 'DELINQUENT'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                    : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
                }`}
              >
                Con adeudo ({delinquentUnits})
              </button>
            </div>

            {/* TOGGLE VISTA TARJETAS / VISTA TABLA DENSA (DESKTOP) */}
            <div className="hidden md:inline-flex items-center gap-1 p-1 rounded-full bg-slate-200/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setViewMode('CARDS')}
                title="Vista de Tarjetas"
                className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-3 text-xs transition-all ${
                  viewMode === 'CARDS'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-bold'
                    : 'bg-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-medium'
                }`}
              >
                <LayoutGrid size={15} />
                <span>Tarjetas</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('TABLE')}
                title="Vista de Tabla Densa"
                className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-3 text-xs transition-all ${
                  viewMode === 'TABLE'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-bold'
                    : 'bg-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-medium'
                }`}
              >
                <TableIcon size={15} />
                <span>Tabla Densa</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          LIST OF HOUSES / RESIDENTS (CARDS VIEW)
         ========================================================================= */}
      {viewMode === 'CARDS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
          {filtered.map((item) => {
            const isOccupied = item.isOccupied;
            const isSolvent = item.solvencyStatus === 'SOLVENT';
            const balance = parseFloat(item.currentBalance) || 0;

            return (
              <Link
                key={item.unitId}
                href={`/admin/residentes/${item.unitId}`}
                className={`group h-full flex flex-col justify-between p-5 rounded-[1.75rem] transition-all duration-200 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${
                  isOccupied
                    ? 'liquid-glass border border-white/70 dark:border-white/10 hover:border-blue-400 dark:hover:border-blue-500'
                    : 'liquid-glass-subtle border border-white/50 dark:border-white/10 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="space-y-4">
                  {/* TOP BAR */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid h-12 w-12 place-items-center rounded-2xl transition-all shadow-2xs ${
                          isOccupied
                            ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 group-hover:bg-blue-600 group-hover:text-white'
                            : 'bg-slate-200/60 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-600 group-hover:text-white'
                        }`}
                      >
                        <Home size={22} strokeWidth={2} />
                      </span>
                      <div>
                        <h3
                          className={`text-xl font-black transition-colors ${
                            isOccupied
                              ? 'text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400'
                              : 'text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white'
                          }`}
                        >
                          {item.unitNumber}
                        </h3>
                        <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                          {isOccupied
                            ? item.occupantType === 'RESIDENT_OWNER'
                              ? 'Propietario'
                              : 'Inquilino'
                            : 'Vivienda vacía · Sin habitar'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isOccupied && item.isActive === false && (
                        <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold text-rose-800 dark:text-rose-300 bg-rose-500/15 border-rose-500/25">
                          Inactivo
                        </span>
                      )}
                      {isOccupied ? (
                        <span
                          className={`liquid-pill px-2.5 py-0.5 text-xs font-extrabold ${
                            isSolvent
                              ? 'border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                              : 'border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                          }`}
                        >
                          {isSolvent ? 'Al corriente' : 'Con adeudo'}
                        </span>
                      ) : (
                        <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold text-slate-600 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800 border-slate-300/60 dark:border-slate-700">
                          Deshabitada
                        </span>
                      )}
                      <ChevronRight
                        size={18}
                        className="text-slate-300 dark:text-slate-600 transition-all group-hover:translate-x-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                      />
                    </div>
                  </div>

                  {/* HABITANTE INFO */}
                  <div
                    className={`rounded-2xl p-3.5 space-y-2 border ${
                      isOccupied
                        ? 'liquid-glass-subtle border-white/60 dark:border-white/10'
                        : 'border-dashed border-slate-300/70 dark:border-slate-700 bg-white/40 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-bold">
                      <div className="flex min-w-0 items-center gap-2">
                        <User
                          size={15}
                          className={isOccupied ? 'text-blue-600 dark:text-blue-400 shrink-0' : 'text-slate-400 dark:text-slate-500 shrink-0'}
                        />
                        <span
                          className={`truncate ${
                            isOccupied ? 'text-slate-900 dark:text-white font-extrabold' : 'text-slate-500 dark:text-slate-400 font-medium'
                          }`}
                        >
                          {isOccupied
                            ? `${item.firstName} ${item.lastName}`
                            : 'Sin habitante registrado'}
                        </span>
                      </div>

                      {isOccupied && item.committeeRole && item.committeeRole !== 'NONE' && (
                        <span className="liquid-pill inline-flex shrink-0 items-center gap-1 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25">
                          <ShieldCheck size={11} className="text-emerald-700 dark:text-emerald-400" />
                          {item.committeeRole === 'PRESIDENTE'
                            ? 'Presidente'
                            : item.committeeRole === 'SECRETARIO'
                            ? 'Secretario'
                            : item.committeeRole === 'TESORERO'
                            ? 'Tesorero'
                            : 'Vocal'}
                        </span>
                      )}
                    </div>

                    {isOccupied && item.phone && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                        <Phone size={13} className="text-slate-400 dark:text-slate-500" />
                        <span>{item.phone}</span>
                      </div>
                    )}

                    {isOccupied && item.email && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
                        <Mail size={13} className="text-slate-400 dark:text-slate-500 shrink-0" />
                        <span className="truncate">{item.email}</span>
                      </div>
                    )}

                    {!isOccupied && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 italic font-medium">
                        Toca esta vivienda para asignar los datos del habitante
                      </p>
                    )}
                  </div>
                </div>

                {/* ACCIÓN DE ADMINISTRACIÓN: GESTIÓN DE CUENTA Y CONTRASEÑA */}
                {isOccupied && item.residentId && currentUserRole && (
                  <div
                    className="mt-4 pt-3 border-t border-slate-200/50 dark:border-white/10 flex flex-wrap items-center justify-end gap-1.5"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                  >
                    <UserStatusActionDialog
                      targetUserId={item.residentId}
                      targetUserName={`${item.firstName} ${item.lastName}`}
                      targetUserEmail={item.email}
                      targetUserRole={item.occupantType || 'RESIDENT_OWNER'}
                      targetIsActive={item.isActive ?? true}
                      clusterId={item.clusterId}
                      currentUserRole={currentUserRole}
                      currentUserClusterId={currentUserClusterId}
                      showStatusBadge={false}
                      triggerVariant="ghost"
                      triggerSize="sm"
                      triggerClassName={`h-8 px-2.5 text-[11px] font-bold rounded-xl transition-colors ${
                        item.isActive === false
                          ? 'bg-slate-100/80 hover:bg-emerald-50 text-slate-700 hover:text-emerald-600 border border-slate-200/80 dark:bg-white/5 dark:hover:bg-emerald-500/15 dark:text-slate-200 dark:hover:text-emerald-300 dark:border-white/10'
                          : 'bg-slate-100/80 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-slate-200/80 dark:bg-white/5 dark:hover:bg-rose-500/15 dark:text-slate-200 dark:hover:text-rose-300 dark:border-white/10'
                      }`}
                    />
                    <ResetPasswordDialog
                      targetUserId={item.residentId}
                      targetUserName={`${item.firstName} ${item.lastName}`}
                      targetUserEmail={item.email}
                      targetUserRole={item.occupantType || 'RESIDENT_OWNER'}
                      clusterId={item.clusterId}
                      currentUserRole={currentUserRole}
                      currentUserClusterId={currentUserClusterId}
                      triggerVariant="ghost"
                      triggerSize="sm"
                      triggerLabel="Restablecer Acceso"
                      triggerClassName="h-8 px-2.5 text-[11px] font-bold rounded-xl transition-colors bg-amber-50/90 hover:bg-amber-100 text-amber-700 border border-amber-200/80 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/25"
                    />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {/* =========================================================================
          LIST OF HOUSES / RESIDENTS (DENSE TABLE VIEW - DESKTOP OPTIMIZED)
         ========================================================================= */}
      {viewMode === 'TABLE' && (
        <div className="liquid-glass rounded-[2rem] border border-white/70 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/70 dark:border-white/10 bg-slate-50/60 dark:bg-white/5 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Vivienda</th>
                  <th className="py-3 px-4">Habitante Principal</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4 text-center">Ocupación</th>
                  <th className="py-3 px-4 text-center">Solvencia</th>
                  <th className="py-3 px-4 text-right">Saldo Actual</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filtered.map((item) => {
                  const isOccupied = item.isOccupied;
                  const isSolvent = item.solvencyStatus === 'SOLVENT';
                  const balance = parseFloat(item.currentBalance) || 0;

                  return (
                    <tr
                      key={item.unitId}
                      className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors group"
                    >
                      {/* VIVIENDA */}
                      <td className="py-3 px-4 font-black text-slate-900 dark:text-white text-sm">
                        <Link
                          href={`/admin/residentes/${item.unitId}`}
                          className="hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1.5"
                        >
                          <span>{item.unitNumber}</span>
                          <ChevronRight size={13} className="text-slate-300 dark:text-slate-600 group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                      </td>

                      {/* HABITANTE */}
                      <td className="py-3 px-4">
                        {isOccupied ? (
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {item.firstName} {item.lastName}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] text-slate-400 dark:text-slate-500">
                                {item.occupantType === 'RESIDENT_OWNER' ? 'Propietario' : 'Inquilino'}
                              </span>
                              {item.committeeRole && item.committeeRole !== 'NONE' && (
                                <span className="liquid-pill px-1.5 py-0.2 text-[9px] font-black uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25">
                                  {item.committeeRole}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 italic text-[11px]">
                            Sin habitante asignado
                          </span>
                        )}
                      </td>

                      {/* CONTACTO */}
                      <td className="py-3 px-4">
                        {isOccupied ? (
                          <div className="space-y-0.5">
                            {item.phone && (
                              <p className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                                {item.phone}
                              </p>
                            )}
                            {item.email && (
                              <p className="text-slate-400 dark:text-slate-500 truncate max-w-[180px] text-[10px]">
                                {item.email}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>

                      {/* OCUPACIÓN */}
                      <td className="py-3 px-4 text-center">
                        {isOccupied ? (
                          <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-extrabold text-blue-800 dark:text-blue-300 bg-blue-500/15 border-blue-500/25">
                            Habitada
                          </span>
                        ) : (
                          <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-extrabold text-slate-600 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800 border-slate-300/60 dark:border-slate-700">
                            Deshabitada
                          </span>
                        )}
                      </td>

                      {/* SOLVENCIA */}
                      <td className="py-3 px-4 text-center">
                        {isOccupied ? (
                          <span
                            className={`liquid-pill px-2.5 py-0.5 text-[10px] font-extrabold ${
                              isSolvent
                                ? 'border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                                : 'border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                            }`}
                          >
                            {isSolvent ? 'Al corriente' : 'Con adeudo'}
                          </span>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>

                      {/* SALDO ACTUAL */}
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {isOccupied ? (
                          balance > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">
                              ${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400">$0.00</span>
                          )
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>

                      {/* ACCIONES RÁPIDAS */}
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            href={`/admin/residentes/${item.unitId}`}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition"
                          >
                            <span>Detalle</span>
                            <ChevronRight size={12} />
                          </Link>

                          {isOccupied && item.residentId && currentUserRole && (
                            <>
                              <UserStatusActionDialog
                                targetUserId={item.residentId}
                                targetUserName={`${item.firstName} ${item.lastName}`}
                                targetUserEmail={item.email}
                                targetUserRole={item.occupantType || 'RESIDENT_OWNER'}
                                targetIsActive={item.isActive ?? true}
                                clusterId={item.clusterId}
                                currentUserRole={currentUserRole}
                                currentUserClusterId={currentUserClusterId}
                                showStatusBadge={false}
                                triggerVariant="ghost"
                                triggerSize="sm"
                                triggerClassName={`h-[30px] px-2 text-[10px] font-bold rounded-xl transition-colors ${
                                  item.isActive === false
                                    ? 'bg-slate-100/80 hover:bg-emerald-50 text-slate-700 hover:text-emerald-600 border border-slate-200/80 dark:bg-white/5 dark:hover:bg-emerald-500/15 dark:text-slate-200 dark:hover:text-emerald-300 dark:border-white/10'
                                    : 'bg-slate-100/80 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-slate-200/80 dark:bg-white/5 dark:hover:bg-rose-500/15 dark:text-slate-200 dark:hover:text-rose-300 dark:border-white/10'
                                }`}
                              />
                              <ResetPasswordDialog
                                targetUserId={item.residentId}
                                targetUserName={`${item.firstName} ${item.lastName}`}
                                targetUserEmail={item.email}
                                targetUserRole={item.occupantType || 'RESIDENT_OWNER'}
                                clusterId={item.clusterId}
                                currentUserRole={currentUserRole}
                                currentUserClusterId={currentUserClusterId}
                                triggerVariant="ghost"
                                triggerSize="sm"
                                triggerLabel="Acceso"
                                triggerClassName="h-[30px] px-2 text-[10px] font-bold rounded-xl transition-colors bg-amber-50/90 hover:bg-amber-100 text-amber-700 border border-amber-200/80 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/25"
                              />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <div className="liquid-glass rounded-[2.25rem] border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
          <p className="text-base font-bold text-slate-700 dark:text-slate-200">No se encontraron viviendas</p>
          <p className="mt-1 text-sm font-medium text-slate-400 dark:text-slate-500">
            Intenta cambiar el término de búsqueda o el filtro seleccionado.
          </p>
        </div>
      )}
    </div>
  );
}
