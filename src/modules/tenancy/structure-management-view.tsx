'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  DollarSign,
  Flag,
  Layers,
  MapPin,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createCluster, createDevelopment } from './actions';

export type TenantOption = { id: string; tradeName: string };
export type DevelopmentOption = { id: string; name: string; tenantId: string };

export type RawStructureRow = {
  tenant: {
    id: string;
    tradeName: string;
    legalName: string;
    taxId: string;
    isActive: boolean;
  };
  development: {
    id: string;
    tenantId: string;
    name: string;
    locationCity: string;
    locationState: string;
  } | null;
  cluster: {
    id: string;
    developmentId: string;
    name: string;
    maintenanceFee: string | null;
    featureFlags: any;
  } | null;
};

type GroupedTenant = {
  id: string;
  tradeName: string;
  legalName: string;
  taxId: string;
  isActive: boolean;
  developments: Array<{
    id: string;
    name: string;
    locationCity: string;
    locationState: string;
    clusters: Array<{
      id: string;
      name: string;
      maintenanceFee: string;
      featureFlags: any;
    }>;
  }>;
};

export function StructureManagementView({
  rawRows,
  tenants,
  developments,
}: {
  rawRows: RawStructureRow[];
  tenants: TenantOption[];
  developments: DevelopmentOption[];
}) {
  const pathname = usePathname();
  const isTenantView = pathname?.startsWith('/tenant');
  const flagsBasePath = isTenantView ? '/tenant/clusters' : '/superuser/clusters';

  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'DEVELOPMENT' | 'CLUSTER'>('DEVELOPMENT');

  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [selectedDevId, setSelectedDevId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  // Group raw rows into a clean 3-level hierarchy: Tenant -> Developments -> Clusters
  const groupedTenants = rawRows.reduce<GroupedTenant[]>((acc, row) => {
    let tenant = acc.find((t) => t.id === row.tenant.id);
    if (!tenant) {
      tenant = {
        id: row.tenant.id,
        tradeName: row.tenant.tradeName,
        legalName: row.tenant.legalName,
        taxId: row.tenant.taxId,
        isActive: row.tenant.isActive,
        developments: [],
      };
      acc.push(tenant);
    }

    if (row.development) {
      let dev = tenant.developments.find((d) => d.id === row.development?.id);
      if (!dev) {
        dev = {
          id: row.development.id,
          name: row.development.name,
          locationCity: row.development.locationCity,
          locationState: row.development.locationState,
          clusters: [],
        };
        tenant.developments.push(dev);
      }

      if (row.cluster && !dev.clusters.some((c) => c.id === row.cluster?.id)) {
        dev.clusters.push({
          id: row.cluster.id,
          name: row.cluster.name,
          maintenanceFee: String(row.cluster.maintenanceFee ?? '850.00'),
          featureFlags: row.cluster.featureFlags,
        });
      }
    }

    return acc;
  }, []);

  const totalClustersCount = groupedTenants.reduce(
    (sum, t) => sum + t.developments.reduce((dSum, d) => dSum + d.clusters.length, 0),
    0
  );

  const totalDevelopmentsCount = groupedTenants.reduce(
    (sum, t) => sum + t.developments.length,
    0
  );

  // Filter based on search term
  const filteredTenants = groupedTenants
    .map((tenant) => {
      const tenantMatches =
        tenant.tradeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tenant.taxId.toLowerCase().includes(searchTerm.toLowerCase());

      const filteredDevelopments = tenant.developments.filter((dev) => {
        const devMatches =
          dev.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          dev.locationCity.toLowerCase().includes(searchTerm.toLowerCase()) ||
          dev.locationState.toLowerCase().includes(searchTerm.toLowerCase());

        const clusterMatches = dev.clusters.some((c) =>
          c.name.toLowerCase().includes(searchTerm.toLowerCase())
        );

        return tenantMatches || devMatches || clusterMatches;
      });

      return {
        ...tenant,
        developments: filteredDevelopments,
      };
    })
    .filter((tenant) => tenant.developments.length > 0 || !searchTerm);

  function openCreateDevelopment(preselectedTenant = '') {
    setModalMode('DEVELOPMENT');
    setSelectedTenantId(preselectedTenant || tenants[0]?.id || '');
    setError('');
    setMessage('');
    setModalOpen(true);
  }

  function openCreateCluster(preselectedDev = '') {
    setModalMode('CLUSTER');
    setSelectedDevId(preselectedDev || developments[0]?.id || '');
    setError('');
    setMessage('');
    setModalOpen(true);
  }

  const handleCreateDevelopment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        await createDevelopment({
          tenantId: String(form.get('tenantId') ?? selectedTenantId),
          name: String(form.get('name') ?? ''),
          locationCity: String(form.get('locationCity') ?? ''),
          locationState: String(form.get('locationState') ?? ''),
        });
        setMessage('Desarrollo residencial creado correctamente.');
        setModalOpen(false);
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No fue posible crear el desarrollo.');
      }
    });
  };

  const handleCreateCluster = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        await createCluster({
          developmentId: String(form.get('developmentId') ?? selectedDevId),
          name: String(form.get('name') ?? ''),
          maintenanceFee: String(form.get('maintenanceFee') ?? '850.00'),
          initialFlags: {},
        });
        setMessage('Privada / Clúster creado correctamente.');
        setModalOpen(false);
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No fue posible crear el clúster.');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* STAT CARDS: GRID 2x2 EN MÓVIL, 3 COLS EN DESKTOP */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3 md:gap-4">
        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Empresas B2B</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center shrink-0">
              <Building2 size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">{tenants.length}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Tenants registrados</p>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Desarrollos</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <MapPin size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-700 mt-1">{totalDevelopmentsCount}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Proyectos inmobiliarios</p>
          </div>
        </div>

        <div className="col-span-2 md:col-span-1 p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Privadas / Clústeres</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <Layers size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-violet-700 mt-1">{totalClustersCount}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Comunidades activas</p>
          </div>
        </div>
      </div>

      {/* Barra de Búsqueda y Botones de Acción */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[280px] flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              size={17}
            />
            <input
              type="text"
              placeholder="Buscar por desarrollo, privada, ciudad o empresa..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11 w-full rounded-2xl border border-slate-200/90 bg-white pl-10 pr-4 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>
        </div>

        {/* Botones de Acción: Limpios, directos y modales */}
        <div className="flex items-center gap-2.5">
          <Button
            onClick={() => openCreateDevelopment()}
            className="h-11 rounded-2xl bg-[#0284C7] px-4 font-semibold text-white shadow-sm hover:bg-[#0369A1] active:scale-[0.99]"
          >
            <Plus size={18} className="mr-1.5" />
            Nuevo Desarrollo
          </Button>

          <Button
            onClick={() => openCreateCluster()}
            className="h-11 rounded-2xl bg-emerald-600 px-4 font-semibold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99]"
          >
            <Layers size={18} className="mr-1.5" />
            Nueva Privada / Clúster
          </Button>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
          <CheckCircle2 size={18} className="text-emerald-600" />
          {message}
        </div>
      )}

      {/* Jerarquía Visual: Agrupada por Empresa (Tenant) y Desarrollo */}
      <div className="space-y-6">
        {filteredTenants.map((tenantGroup) => (
          <div
            key={tenantGroup.id}
            className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition hover:shadow-md"
          >
            {/* Cabecera del Tenant */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div className="flex items-center gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#0284C7]/10 text-[#0284C7]">
                  <Building2 size={20} />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {tenantGroup.tradeName}
                    </h3>
                    <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      Activo
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {tenantGroup.legalName} · RFC: <span className="font-mono">{tenantGroup.taxId}</span>
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => openCreateDevelopment(tenantGroup.id)}
                className="h-9 rounded-xl border border-sky-200 text-[#0284C7] hover:bg-sky-50 text-xs font-semibold"
              >
                <Plus size={14} className="mr-1" />
                Agregar Desarrollo a {tenantGroup.tradeName.split(' ')[0]}
              </Button>
            </div>

            {/* Contenido: Desarrollos y sus Privadas */}
            <div className="p-6">
              {tenantGroup.developments.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {tenantGroup.developments.map((dev) => (
                    <Card
                      key={dev.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition hover:border-[#0284C7]/40"
                    >
                      <div>
                        {/* Cabecera del Desarrollo */}
                        <div className="border-b border-slate-100 bg-slate-50/40 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-bold text-slate-900">{dev.name}</h4>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                <MapPin size={12} className="text-slate-400" />
                                {dev.locationCity}, {dev.locationState}
                              </p>
                            </div>
                            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {dev.clusters.length} privada{dev.clusters.length === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>

                        {/* Listado de Clústeres / Privadas */}
                        <div className="p-4 space-y-2.5">
                          {dev.clusters.length > 0 ? (
                            dev.clusters.map((cluster) => (
                              <div
                                key={cluster.id}
                                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 transition hover:bg-slate-100/60"
                              >
                                <div className="min-w-0 pr-2">
                                  <p className="truncate text-xs font-bold text-slate-800">
                                    {cluster.name}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    Cuota: ${Number(cluster.maintenanceFee).toLocaleString('es-MX', { minimumFractionDigits: 2 })}/mes
                                  </p>
                                </div>

                                <Link
                                  href={`${flagsBasePath}/${cluster.id}/flags`}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0284C7] hover:text-[#0284C7] shadow-2xs"
                                  title="Configurar Feature Flags para esta privada"
                                >
                                  <Flag size={11} />
                                  Flags <ArrowUpRight size={11} />
                                </Link>
                              </div>
                            ))
                          ) : (
                            <p className="py-4 text-center text-xs text-slate-400">
                              Sin privadas registradas en este desarrollo.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Botón contextual: Agregar Privada a este desarrollo específico */}
                      <div className="border-t border-slate-100 p-3 bg-slate-50/30">
                        <button
                          type="button"
                          onClick={() => openCreateCluster(dev.id)}
                          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100/60"
                        >
                          <Plus size={14} />
                          Agregar Privada a {dev.name}
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Esta empresa aún no tiene desarrollos inmobiliarios asignados.
                </div>
              )}
            </div>
          </div>
        ))}

        {filteredTenants.length === 0 && (
          <div className="p-12 text-center rounded-3xl border border-dashed border-slate-200 bg-white">
            <Layers size={36} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No se encontraron resultados</p>
            <p className="mt-1 text-xs text-slate-400">Prueba con otro término de búsqueda.</p>
          </div>
        )}
      </div>

      {/* Modal Unificado y Guiado para Crear Desarrollo o Clúster */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl animate-in zoom-in-95">
            {/* Cabecera del Modal con Selector de Tipo (Pestañas) */}
            <div className="border-b border-slate-100 bg-slate-50/80 p-5">
              <div className="flex items-center justify-between pb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                  Infraestructura Residencial
                </span>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Selector de Pestañas: Desarrollo vs Clúster */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/90 bg-white p-1">
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('DEVELOPMENT');
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                    modalMode === 'DEVELOPMENT'
                      ? 'bg-[#0284C7] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 size={14} />
                  1. Nuevo Desarrollo
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setModalMode('CLUSTER');
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                    modalMode === 'CLUSTER'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers size={14} />
                  2. Nueva Privada / Clúster
                </button>
              </div>
            </div>

            {/* Cuerpo del Formulario según la pestaña seleccionada */}
            <div className="p-6">
              {modalMode === 'DEVELOPMENT' ? (
                /* Formulario: Alta de Desarrollo */
                <form onSubmit={handleCreateDevelopment} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Empresa Propietaria (Tenant) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      name="tenantId"
                      value={selectedTenantId}
                      onChange={(e) => setSelectedTenantId(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                    >
                      <option value="">Selecciona la empresa...</option>
                      {tenants.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.tradeName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Nombre del Desarrollo <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      name="name"
                      placeholder="Ej. Los Héroes Tecámac / Bosque Real"
                      className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                        Ciudad <span className="text-rose-500">*</span>
                      </label>
                      <input
                        required
                        name="locationCity"
                        placeholder="Ej. Tecámac"
                        className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                        Estado <span className="text-rose-500">*</span>
                      </label>
                      <input
                        required
                        name="locationState"
                        placeholder="Ej. Estado de México"
                        className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                      {error}
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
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
                      {pending ? 'Creando...' : 'Crear Desarrollo'}
                    </Button>
                  </div>
                </form>
              ) : (
                /* Formulario: Alta de Privada / Clúster */
                <form onSubmit={handleCreateCluster} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Desarrollo al que Pertenecerá <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      name="developmentId"
                      value={selectedDevId}
                      onChange={(e) => setSelectedDevId(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    >
                      <option value="">Selecciona el desarrollo residencial...</option>
                      {developments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Nombre de la Privada o Clúster <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      name="name"
                      placeholder="Ej. Senderos Mz 18 Lt 1 / Privada Ceibas"
                      className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Cuota Base de Mantenimiento (MXN)
                    </label>
                    <div className="relative mt-1.5">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                        <DollarSign size={16} />
                      </span>
                      <input
                        name="maintenanceFee"
                        type="number"
                        step="0.01"
                        placeholder="850.00"
                        defaultValue="850.00"
                        className="h-11 w-full rounded-2xl border border-slate-200 bg-white pl-9 pr-4 text-sm text-slate-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Cuota mensual sugerida para las viviendas de este clúster.
                    </p>
                  </div>

                  {error && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                      {error}
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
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
                      className="h-11 rounded-2xl bg-emerald-600 font-semibold text-white shadow-sm hover:bg-emerald-700"
                    >
                      {pending ? 'Aprovisionando...' : 'Habilitar Clúster'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
