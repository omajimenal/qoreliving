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
  Mail,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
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
      {/* HEADER & METRIC SUMMARY */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
            Padrón Residencial · {clusterName}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Habitantes y Viviendas
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Directorio de casas, propietarios, números de contacto y control de adeudos.
          </p>
        </div>

        {/* ACCIONES DE IMPORTACIÓN MASIVA Y PLANTILLA */}
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/admin/unidades/plantilla"
            download="plantilla_padron_qoreliving.csv"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900"
          >
            <Download className="h-4 w-4 text-slate-500" />
            <span>Descargar Plantilla CSV</span>
          </a>

          <MassImportDialog />
        </div>
      </header>


      {/* METRIC CHIPS CON TOTAL DE CASAS DEL FRACCIONAMIENTO */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3 md:gap-4">
        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Total Fraccionamiento</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Home size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">{totalHousesCount}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Casas / lotes del clúster</p>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Casas Habitadas</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Users size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-purple-700 mt-1">{occupiedUnits}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">{occupancyPercentage}% de ocupación</p>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Deshabitadas</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
              <Home size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-700 mt-1">{vacantUnits}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">{100 - occupancyPercentage}% sin habitar</p>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Al corriente</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-700 mt-1">{solventUnits}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">
              {occupiedUnits ? Math.round((solventUnits / occupiedUnits) * 100) : 0}% de solvencia
            </p>
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Con adeudo</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-rose-700 mt-1">{delinquentUnits}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">
              {totalDebt > 0 ? `$${totalDebt.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN` : 'Sin adeudos pendientes'}
            </p>
          </div>
        </div>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por casa, habitante, teléfono o correo..."
            className="flex min-h-[44px] w-full rounded-2xl border border-slate-200/80 bg-white pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1 shadow-sm">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFilter('ALL')}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
              filter === 'ALL'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Todas ({totalHousesCount})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFilter('OCCUPIED')}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
              filter === 'OCCUPIED'
                ? 'bg-purple-50 text-purple-700'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Habitadas ({occupiedUnits})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFilter('VACANT')}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
              filter === 'VACANT'
                ? 'bg-slate-100 text-slate-800'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Deshabitadas ({vacantUnits})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFilter('SOLVENT')}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
              filter === 'SOLVENT'
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Al corriente ({solventUnits})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFilter('DELINQUENT')}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
              filter === 'DELINQUENT'
                ? 'bg-rose-50 text-rose-700'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Con adeudo ({delinquentUnits})
          </Button>
        </div>
      </div>

      {/* LIST OF HOUSES / RESIDENTS */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => {
          const isOccupied = item.isOccupied;
          const isSolvent = item.solvencyStatus === 'SOLVENT';
          const balance = parseFloat(item.currentBalance) || 0;

          return (
            <Link
              key={item.unitId}
              href={`/admin/residentes/${item.unitId}`}
              className={`group block rounded-3xl border bg-white p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] transition-all duration-200 hover:-translate-y-1 hover:shadow-md cursor-pointer ${
                isOccupied
                  ? 'border-slate-200/80 hover:border-blue-300'
                  : 'border-slate-200/60 bg-gradient-to-b from-white to-slate-50/50 hover:border-slate-400'
              }`}
            >
              <div>
                {/* TOP BAR */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid h-12 w-12 place-items-center rounded-2xl transition ${
                        isOccupied
                          ? 'bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white'
                          : 'bg-slate-100 text-slate-400 group-hover:bg-slate-600 group-hover:text-white'
                      }`}
                    >
                      <Home size={22} strokeWidth={1.8} />
                    </span>
                    <div>
                      <h3
                        className={`text-xl font-bold transition ${
                          isOccupied
                            ? 'text-slate-900 group-hover:text-blue-700'
                            : 'text-slate-800 group-hover:text-slate-900'
                        }`}
                      >
                        {item.unitNumber}
                      </h3>
                      <p className="text-xs text-slate-400">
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
                      <Badge
                        variant="outline"
                        className="rounded-full border-rose-200/80 bg-rose-50/80 px-2.5 py-1 text-xs font-semibold text-rose-700"
                      >
                        Inactivo
                      </Badge>
                    )}
                    {isOccupied ? (
                      <Badge
                        variant="outline"
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isSolvent
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-rose-200 bg-rose-50 text-rose-700'
                        }`}
                      >
                        {isSolvent ? 'Al corriente' : 'Con adeudo'}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="rounded-full border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                      >
                        Deshabitada
                      </Badge>
                    )}
                    <ChevronRight
                      size={18}
                      className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600"
                    />
                  </div>
                </div>

                {/* HABITANTE INFO */}
                <div
                  className={`mt-4 rounded-2xl border p-3.5 space-y-2 ${
                    isOccupied
                      ? 'border-slate-100 bg-slate-50/70'
                      : 'border-dashed border-slate-200 bg-white/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                    <div className="flex min-w-0 items-center gap-2">
                      <User
                        size={15}
                        className={isOccupied ? 'text-blue-600 shrink-0' : 'text-slate-400 shrink-0'}
                      />
                      <span
                        className={`truncate ${
                          isOccupied ? 'text-slate-800' : 'text-slate-500 font-medium'
                        }`}
                      >
                        {isOccupied
                          ? `${item.firstName} ${item.lastName}`
                          : 'Sin habitante registrado'}
                      </span>
                    </div>

                    {isOccupied && item.committeeRole && item.committeeRole !== 'NONE' && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                        <ShieldCheck size={11} className="text-emerald-700" />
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
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Phone size={13} className="text-slate-400" />
                      <span>{item.phone}</span>
                    </div>
                  )}

                  {isOccupied && item.email && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                      <Mail size={13} className="text-slate-400 shrink-0" />
                      <span className="truncate">{item.email}</span>
                    </div>
                  )}

                  {!isOccupied && (
                    <p className="text-[11px] text-slate-400 italic">
                      Toca esta vivienda para asignar los datos del habitante
                    </p>
                  )}
                </div>

                {/* ACCIÓN DE ADMINISTRACIÓN: GESTIÓN DE CUENTA Y CONTRASEÑA */}
                {isOccupied && item.residentId && currentUserRole && (
                  <div
                    className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1.5"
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
                      triggerSize="sm"
                      triggerClassName="h-8 px-2.5 text-[11px]"
                    />
                    <ResetPasswordDialog
                      targetUserId={item.residentId}
                      targetUserName={`${item.firstName} ${item.lastName}`}
                      targetUserEmail={item.email}
                      targetUserRole={item.occupantType || 'RESIDENT_OWNER'}
                      clusterId={item.clusterId}
                      currentUserRole={currentUserRole}
                      currentUserClusterId={currentUserClusterId}
                      triggerVariant="outline"
                      triggerSize="sm"
                      triggerLabel="Restablecer Acceso"
                      triggerClassName="h-8 px-2.5 text-[11px] font-semibold border-slate-200 text-slate-700 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800"
                    />
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <Card className="rounded-3xl border-dashed border-slate-200 bg-white p-12 text-center">
          <p className="text-base font-medium text-slate-700">No se encontraron viviendas</p>
          <p className="mt-1 text-sm text-slate-400">
            Intenta cambiar el término de búsqueda o el filtro seleccionado.
          </p>
        </Card>
      )}
    </div>
  );
}
