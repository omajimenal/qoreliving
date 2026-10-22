'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Layers,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createTenant, toggleTenantActiveStatus } from './actions';

export type TenantItem = {
  id: string;
  tradeName: string;
  legalName: string;
  taxId: string;
  isActive: boolean;
  createdAt: Date;
  developmentCount: number;
  clusterCount?: number;
};

export function TenantManagementView({ initialTenants }: { initialTenants: TenantItem[] }) {
  const [tenantsList, setTenantsList] = useState<TenantItem[]>(initialTenants);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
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
      {/* Barra de Filtros y Acciones */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input
              type="text"
              placeholder="Buscar por nombre, razón social o RFC..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11 w-full rounded-2xl border border-slate-200/90 bg-white pl-10 pr-4 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-1 shadow-sm text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilterStatus('ALL')}
              className={`rounded-xl px-3 py-1.5 transition ${
                filterStatus === 'ALL'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({tenantsList.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('ACTIVE')}
              className={`rounded-xl px-3 py-1.5 transition ${
                filterStatus === 'ACTIVE'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Activos ({tenantsList.filter((t) => t.isActive).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('SUSPENDED')}
              className={`rounded-xl px-3 py-1.5 transition ${
                filterStatus === 'SUSPENDED'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Suspendidos ({tenantsList.filter((t) => !t.isActive).length})
            </button>
          </div>
        </div>

        <Button
          onClick={() => setModalOpen(true)}
          className="h-11 rounded-2xl bg-[#0284C7] px-4 font-semibold text-white shadow-sm hover:bg-[#0369A1]"
        >
          <Plus size={18} className="mr-1.5" />
          Dar de Alta Tenant
        </Button>
      </div>

      {/* Tabla de Tenants */}
      <Card className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-4">Empresa / Razón Social</th>
                <th className="px-6 py-4">RFC</th>
                <th className="px-6 py-4 text-center">Desarrollos</th>
                <th className="px-6 py-4 text-center">Clústeres</th>
                <th className="px-6 py-4 text-center">Estatus Plataforma</th>
                <th className="px-6 py-4 text-right">Acciones de Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTenants.map((tenant) => {
                const isSuspended = !tenant.isActive;
                return (
                  <tr
                    key={tenant.id}
                    className={`transition ${
                      isSuspended ? 'bg-rose-50/20 hover:bg-rose-50/40' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
                            isSuspended
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-sky-50 text-[#0284C7]'
                          }`}
                        >
                          <Building2 size={20} />
                        </span>
                        <div>
                          <p className="font-bold text-slate-900">{tenant.tradeName}</p>
                          <p className="text-xs text-slate-500">{tenant.legalName}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="font-mono text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {tenant.taxId}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Layers size={14} className="text-slate-400" />
                        {tenant.developmentCount}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Sparkles size={14} className="text-amber-500" />
                        {tenant.clusterCount ?? tenant.developmentCount}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-center">
                      {tenant.isActive ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 shadow-xs">
                          <CheckCircle2 size={13} className="text-emerald-600" /> Activo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 shadow-xs">
                          <ShieldAlert size={13} className="text-rose-600" /> Suspendido
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {tenant.isActive ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={pending}
                            onClick={() => handleToggleStatus(tenant.id, tenant.isActive)}
                            className="h-9 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-xs font-semibold"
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
                            className="h-9 rounded-xl border border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 text-xs font-semibold"
                            title="Reactivar el servicio para este tenant"
                          >
                            <PlayCircle size={15} className="mr-1" />
                            Reactivar
                          </Button>
                        )}

                        <Link
                          href="/superuser/desarrollos"
                          className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200/90 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs hover:border-[#0284C7] hover:text-[#0284C7]"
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
              <Building2 size={36} className="mx-auto text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No se encontraron empresas</p>
              <p className="mt-1 text-xs text-slate-400">Intenta con otro término de búsqueda o filtro.</p>
            </div>
          )}
        </div>
      </Card>

      {/* Modal: Alta de Nuevo Tenant */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in">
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
                  });
                  setTenantsList((prev) => [
                    {
                      id: newTenant.id,
                      tradeName: newTenant.tradeName,
                      legalName: newTenant.legalName,
                      taxId: newTenant.taxId,
                      isActive: newTenant.isActive,
                      createdAt: new Date(),
                      developmentCount: 0,
                      clusterCount: 0,
                    },
                    ...prev,
                  ]);
                  setModalOpen(false);
                } catch (actionError) {
                  setError(
                    actionError instanceof Error
                      ? actionError.message
                      : 'No fue posible dar de alta la empresa.'
                  );
                }
              });
            }}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                  Platform Owner · Alta B2B
                </span>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  Dar de Alta Nueva Empresa (Tenant)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div>
              <label htmlFor="tradeName" className="block text-sm font-semibold text-slate-800">
                Nombre comercial de la empresa <span className="text-rose-500">*</span>
              </label>
              <input
                id="tradeName"
                required
                name="tradeName"
                placeholder="Ej. Inmobiliaria Cumbres / Administradora Integral"
                className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label htmlFor="legalName" className="block text-sm font-semibold text-slate-800">
                Razón Social completa <span className="text-rose-500">*</span>
              </label>
              <input
                id="legalName"
                required
                name="legalName"
                placeholder="Ej. Cumbres Residenciales S.A. de C.V."
                className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label htmlFor="taxId" className="block text-sm font-semibold text-slate-800">
                RFC / Identificación Fiscal <span className="text-rose-500">*</span>
              </label>
              <input
                id="taxId"
                required
                name="taxId"
                placeholder="Ej. CUM190812AB3"
                className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm uppercase text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-11 rounded-2xl border-slate-200 text-slate-700 font-semibold"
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
    </div>
  );
}
