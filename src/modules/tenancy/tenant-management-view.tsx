'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  DollarSign,
  Edit2,
  Layers,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createTenant, toggleTenantActiveStatus, updateTenant } from './actions';

export type TenantItem = {
  id: string;
  tradeName: string;
  legalName: string;
  taxId: string;
  monthlyFee?: string | null;
  planName?: string | null;
  isActive: boolean;
  createdAt: Date;
  developmentCount: number;
  clusterCount?: number;
};

export function TenantManagementView({ initialTenants }: { initialTenants: TenantItem[] }) {
  const [tenantsList, setTenantsList] = useState<TenantItem[]>(initialTenants);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<TenantItem | null>(null);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const filteredTenants = tenantsList.filter((tenant) => {
    const matchesSearch =
      tenant.tradeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.legalName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.taxId.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;
    if (filterStatus === 'ACTIVE') return tenant.isActive;
    if (filterStatus === 'SUSPENDED') return !tenant.isActive;
    return true;
  });

  async function handleToggleStatus(tenantId: string, currentStatus: boolean) {
    const newStatus = !currentStatus;
    startTransition(async () => {
      try {
        await toggleTenantActiveStatus(tenantId, newStatus);
        setTenantsList((prev) =>
          prev.map((t) => (t.id === tenantId ? { ...t, isActive: newStatus } : t))
        );
      } catch (err) {
        console.error('Error al actualizar estado del tenant:', err);
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* STAT CARDS: GRID 2x2 EN MÓVIL, 3 COLS EN DESKTOP */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        <div
          onClick={() => setFilterStatus('ALL')}
          className={`cursor-pointer p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px] transition ${
            filterStatus === 'ALL'
              ? 'border-[#0284C7] ring-1 ring-[#0284C7]/20'
              : 'hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Total Empresas
            </p>
            <span className="w-8 h-8 rounded-xl bg-sky-500/10 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
              <Building2 size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
              {tenantsList.length}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              Clientes SaaS registrados
            </p>
          </div>
        </div>

        <div
          onClick={() => setFilterStatus('ACTIVE')}
          className={`cursor-pointer p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px] transition ${
            filterStatus === 'ACTIVE'
              ? 'border-emerald-500 ring-1 ring-emerald-500/20'
              : 'hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Empresas Activas
            </p>
            <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 mt-2">
              {tenantsList.filter((t) => t.isActive).length}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              Servicio y suscripción activa
            </p>
          </div>
        </div>

        <div
          onClick={() => setFilterStatus('SUSPENDED')}
          className={`cursor-pointer col-span-2 md:col-span-1 p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px] transition ${
            filterStatus === 'SUSPENDED'
              ? 'border-rose-500 ring-1 ring-rose-500/20'
              : 'hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Suspendidas
            </p>
            <span className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <ShieldAlert size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-rose-700 dark:text-rose-400 mt-2">
              {tenantsList.filter((t) => !t.isActive).length}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              Acceso bloqueado por mora
            </p>
          </div>
        </div>
      </div>

      {/* Barra de Filtros y Acciones */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              size={17}
            />
            <input
              type="text"
              placeholder="Buscar por nombre, razón social o RFC..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="liquid-input h-11 w-full pl-10 pr-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-white/10 p-1 shadow-sm text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilterStatus('ALL')}
              className={`liquid-pill px-3 py-1.5 transition ${
                filterStatus === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Todos ({tenantsList.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('ACTIVE')}
              className={`liquid-pill px-3 py-1.5 transition ${
                filterStatus === 'ACTIVE'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Activos ({tenantsList.filter((t) => t.isActive).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('SUSPENDED')}
              className={`liquid-pill px-3 py-1.5 transition ${
                filterStatus === 'SUSPENDED'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Suspendidos ({tenantsList.filter((t) => !t.isActive).length})
            </button>
          </div>
        </div>

        <Button
          onClick={() => {
            setError('');
            setCreateModalOpen(true);
          }}
          className="liquid-pill h-11 bg-[#0284C7] px-5 font-semibold text-white shadow-sm hover:bg-[#0369A1] active:scale-[0.99] cursor-pointer"
        >
          <Plus size={18} className="mr-1.5" />
          Dar de Alta Tenant
        </Button>
      </div>

      {/* Tabla de Tenants */}
      <div className="overflow-hidden rounded-[2.25rem] liquid-glass shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-white/20 dark:border-white/10 bg-white/40 dark:bg-white/5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">Empresa / Razón Social</th>
                <th className="px-6 py-4">RFC</th>
                <th className="px-6 py-4">Tarifa Mensual SaaS</th>
                <th className="px-6 py-4 text-center">Desarrollos</th>
                <th className="px-6 py-4 text-center">Clústeres</th>
                <th className="px-6 py-4 text-center">Estatus Plataforma</th>
                <th className="px-6 py-4 text-right">Acciones de Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filteredTenants.map((tenant) => {
                const isSuspended = !tenant.isActive;
                const monthlyNum = parseFloat(tenant.monthlyFee || '0');
                const plan = tenant.planName || 'ESTANDAR';

                return (
                  <tr
                    key={tenant.id}
                    className={`transition ${
                      isSuspended
                        ? 'bg-rose-50/20 dark:bg-rose-500/10 hover:bg-rose-50/40 dark:hover:bg-rose-500/20'
                        : 'hover:bg-white/40 dark:hover:bg-white/5'
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
                            isSuspended
                              ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                              : 'bg-sky-500/10 text-[#0284C7] dark:text-sky-400'
                          }`}
                        >
                          <Building2 size={20} />
                        </span>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {tenant.tradeName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {tenant.legalName}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-white/10 px-2.5 py-1 rounded-lg border border-slate-200/60 dark:border-white/10">
                        {tenant.taxId}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          ${monthlyNum.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                          Plan {plan}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                        <Layers size={14} className="text-slate-400 dark:text-slate-500" />
                        {tenant.developmentCount}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                        <Sparkles size={14} className="text-amber-500 dark:text-amber-400" />
                        {tenant.clusterCount ?? tenant.developmentCount}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-center">
                      {tenant.isActive ? (
                        <span className="liquid-pill inline-flex items-center gap-1.5 border border-emerald-500/20 dark:border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-xs">
                          <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" /> Activo
                        </span>
                      ) : (
                        <span className="liquid-pill inline-flex items-center gap-1.5 border border-rose-500/20 dark:border-rose-500/30 bg-rose-500/10 dark:bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-700 dark:text-rose-300 shadow-xs">
                          <ShieldAlert size={13} className="text-rose-600 dark:text-rose-400" /> Suspendido
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setError('');
                            setEditingTenant(tenant);
                          }}
                          className="liquid-pill h-9 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold cursor-pointer"
                          title="Editar información y tarifa SaaS"
                        >
                          <Edit2 size={13} className="mr-1" />
                          Editar
                        </Button>

                        {tenant.isActive ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={pending}
                            onClick={() => handleToggleStatus(tenant.id, tenant.isActive)}
                            className="liquid-pill h-9 border border-rose-200/80 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/20 hover:text-rose-800 dark:hover:text-rose-200 text-xs font-semibold cursor-pointer"
                            title="Suspender acceso temporalmente al tenant y sus clústeres"
                          >
                            <PauseCircle size={15} className="mr-1" />
                            Suspender
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={pending}
                            onClick={() => handleToggleStatus(tenant.id, tenant.isActive)}
                            className="liquid-pill h-9 border border-emerald-200/80 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/20 hover:text-emerald-800 dark:hover:text-emerald-200 text-xs font-semibold cursor-pointer"
                            title="Reactivar el servicio para este tenant"
                          >
                            <PlayCircle size={15} className="mr-1" />
                            Reactivar
                          </Button>
                        )}

                        <Link
                          href="/superuser/desarrollos"
                          className="liquid-pill inline-flex h-9 items-center gap-1 border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/10 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:border-[#0284C7] dark:hover:border-sky-400 hover:text-[#0284C7] dark:hover:text-sky-400"
                        >
                          Estructura <ArrowUpRight size={13} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredTenants.length === 0 && (
            <div className="p-12 text-center">
              <Building2 size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                No se encontraron empresas
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Intenta con otro término de búsqueda o filtro.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Alta de Nuevo Tenant (Atómica con Administrador Maestro) */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setError('');
              const form = new FormData(event.currentTarget);
              startTransition(async () => {
                try {
                  const newTenant = await createTenant({
                    tradeName: String(form.get('tradeName') ?? ''),
                    legalName: String(form.get('legalName') ?? ''),
                    taxId: String(form.get('taxId') ?? ''),
                    monthlyFee: String(form.get('monthlyFee') ?? '0'),
                    planName: String(form.get('planName') ?? 'ESTANDAR'),
                    adminFirstName: String(form.get('adminFirstName') ?? ''),
                    adminLastName: String(form.get('adminLastName') ?? ''),
                    adminEmail: String(form.get('adminEmail') ?? ''),
                    adminPassword: String(form.get('adminPassword') ?? ''),
                  });
                  setTenantsList((prev) => [
                    {
                      id: newTenant.id,
                      tradeName: newTenant.tradeName,
                      legalName: newTenant.legalName,
                      taxId: newTenant.taxId,
                      monthlyFee: newTenant.monthlyFee,
                      planName: newTenant.planName,
                      isActive: newTenant.isActive,
                      createdAt: new Date(),
                      developmentCount: 0,
                      clusterCount: 0,
                    },
                    ...prev,
                  ]);
                  setCreateModalOpen(false);
                } catch (actionError) {
                  setError(
                    actionError instanceof Error
                      ? actionError.message
                      : 'No fue posible dar de alta la empresa.'
                  );
                }
              });
            }}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto space-y-4 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
                  Platform Owner · Alta Atómica B2B
                </span>
                <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  Dar de Alta Nueva Empresa (Tenant)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={20} />
              </button>
            </div>

            {/* SECCIÓN 1: DATOS DE LA EMPRESA */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Información Fiscal y Comercial
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="tradeName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Nombre comercial de la empresa <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="tradeName"
                    required
                    name="tradeName"
                    placeholder="Ej. Inmobiliaria Cumbres / Administradora Integral"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="legalName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Razón Social completa <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="legalName"
                    required
                    name="legalName"
                    placeholder="Ej. Cumbres Residenciales S.A. de C.V."
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                </div>

                <div>
                  <label htmlFor="taxId" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    RFC / Identificación Fiscal <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="taxId"
                    required
                    name="taxId"
                    placeholder="Ej. CUM190812AB3"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm uppercase text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                </div>

                <div>
                  <label htmlFor="planName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Plan de Suscripción SaaS
                  </label>
                  <select
                    id="planName"
                    name="planName"
                    defaultValue="ESTANDAR"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  >
                    <option value="ESTANDAR">ESTANDAR (Base Clúster)</option>
                    <option value="PROFESIONAL">PROFESIONAL (Multi-Desarrollo)</option>
                    <option value="ENTERPRISE">ENTERPRISE (Corporativo)</option>
                    <option value="CUSTOM">PERSONALIZADO</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="monthlyFee" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Tarifa Mensual SaaS ($ MXN)
                  </label>
                  <input
                    id="monthlyFee"
                    name="monthlyFee"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Monto mensual recurrente facturado a la empresa por el uso de QoreLiving.
                  </p>
                </div>
              </div>
            </div>

            {/* SECCIÓN 2: ADMINISTRADOR MAESTRO INICIAL */}
            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-white/10">
              <div className="flex items-center gap-2">
                <UserCheck size={16} className="text-[#0284C7] dark:text-sky-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. Administrador Corporativo Inicial (TENANT_ADMIN)
                </h4>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Se creará su cuenta de acceso con cambio forzoso de contraseña en su primer ingreso.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="adminFirstName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Nombre(s)
                  </label>
                  <input
                    id="adminFirstName"
                    name="adminFirstName"
                    placeholder="Ej. Roberto"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="adminLastName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Apellido(s)
                  </label>
                  <input
                    id="adminLastName"
                    name="adminLastName"
                    placeholder="Ej. Garza Flores"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="adminEmail" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Correo corporativo
                  </label>
                  <input
                    id="adminEmail"
                    name="adminEmail"
                    type="email"
                    placeholder="ej. direccion@inmobiliaria.com"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="adminPassword" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Contraseña temporal inicial (Opcional)
                  </label>
                  <input
                    id="adminPassword"
                    name="adminPassword"
                    placeholder="Por defecto: QoreLiving2026!"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3.5 text-sm font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateModalOpen(false)}
                className="h-11 rounded-2xl border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold"
              >
                Cancelar
              </Button>
              <Button
                disabled={pending}
                type="submit"
                className="h-11 rounded-2xl bg-[#0284C7] font-semibold text-white shadow-sm hover:bg-[#0369A1]"
              >
                {pending ? 'Registrando...' : 'Dar de Alta Empresa'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Editar Tenant */}
      {editingTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setError('');
              const form = new FormData(event.currentTarget);
              startTransition(async () => {
                try {
                  const updated = await updateTenant({
                    id: editingTenant.id,
                    tradeName: String(form.get('tradeName') ?? ''),
                    legalName: String(form.get('legalName') ?? ''),
                    taxId: String(form.get('taxId') ?? ''),
                    monthlyFee: String(form.get('monthlyFee') ?? '0'),
                    planName: String(form.get('planName') ?? 'ESTANDAR'),
                  });
                  setTenantsList((prev) =>
                    prev.map((t) =>
                      t.id === editingTenant.id
                        ? {
                            ...t,
                            tradeName: updated.tradeName,
                            legalName: updated.legalName,
                            taxId: updated.taxId,
                            monthlyFee: updated.monthlyFee,
                            planName: updated.planName,
                          }
                        : t
                    )
                  );
                  setEditingTenant(null);
                } catch (actionError) {
                  setError(
                    actionError instanceof Error
                      ? actionError.message
                      : 'No fue posible actualizar la empresa.'
                  );
                }
              });
            }}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
                  Platform Owner · Editar Empresa
                </span>
                <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  Modificar Datos y Tarifa SaaS
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTenant(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="edit_tradeName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Nombre comercial <span className="text-rose-500">*</span>
                </label>
                <input
                  id="edit_tradeName"
                  required
                  name="tradeName"
                  defaultValue={editingTenant.tradeName}
                  className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit_legalName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Razón Social <span className="text-rose-500">*</span>
                </label>
                <input
                  id="edit_legalName"
                  required
                  name="legalName"
                  defaultValue={editingTenant.legalName}
                  className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit_taxId" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    RFC <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="edit_taxId"
                    required
                    name="taxId"
                    defaultValue={editingTenant.taxId}
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm uppercase text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="edit_planName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Plan
                  </label>
                  <select
                    id="edit_planName"
                    name="planName"
                    defaultValue={editingTenant.planName || 'ESTANDAR'}
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                  >
                    <option value="ESTANDAR">ESTANDAR</option>
                    <option value="PROFESIONAL">PROFESIONAL</option>
                    <option value="ENTERPRISE">ENTERPRISE</option>
                    <option value="CUSTOM">PERSONALIZADO</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="edit_monthlyFee" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Tarifa Mensual SaaS ($ MXN)
                </label>
                <input
                  id="edit_monthlyFee"
                  name="monthlyFee"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={editingTenant.monthlyFee || '0.00'}
                  className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-[#0284C7] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3.5 text-sm font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingTenant(null)}
                className="h-11 rounded-2xl border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold"
              >
                Cancelar
              </Button>
              <Button
                disabled={pending}
                type="submit"
                className="h-11 rounded-2xl bg-[#0284C7] font-semibold text-white shadow-sm hover:bg-[#0369A1]"
              >
                {pending ? 'Guardando...' : 'Guardar Cambios'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
