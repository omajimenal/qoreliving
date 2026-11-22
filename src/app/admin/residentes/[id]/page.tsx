import Link from 'next/link';
import { ArrowLeft, CheckCircle2, DollarSign, FileText, Home, Mail, Phone, User, Wallet, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getUnitDetail } from '@/modules/residents/actions';
import { ResidentEditDialog } from '@/modules/residents/resident-edit-dialog';
import { InvoicePaymentDialog } from '@/modules/residents/invoice-payment-dialog';
import { ResidentReceiptDrawer } from '@/modules/residents/resident-receipt-drawer';
import { ResetPasswordDialog } from '@/modules/auth/components/reset-password-dialog';
import { UserStatusActionDialog } from '@/modules/auth/components/user-status-action-dialog';
import { ResidentCommitteeCard } from '@/modules/admin/resident-committee-card';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';

export const dynamic = 'force-dynamic';

export default async function ResidentDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const context = await requireFinanceAdminContext(true);
  const unit = await getUnitDetail(params.id);
  const balance = parseFloat(unit.currentBalance) || 0;
  const isSolvent = unit.solvencyStatus === 'SOLVENT';

  const paidInvoicesCount = unit.invoices.filter((i) => i.status === 'PAID').length;
  const overdueInvoicesCount = unit.invoices.filter((i) => i.status === 'OVERDUE').length;
  const pendingInvoicesCount = unit.invoices.filter((i) => i.status === 'PENDING').length;

  return (
    <main className="mx-auto max-w-5xl space-y-6 pb-16">
      <Link
        href="/admin/residentes"
        className="liquid-pill inline-flex min-h-[42px] items-center gap-2 px-4 py-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 shadow-2xs transition-all active:scale-95"
      >
        <ArrowLeft size={15} /> Volver al padrón de residentes
      </Link>

      {/* =========================================================================
          HEADER PROFILE BANNER (Liquid Glass Elevated)
         ========================================================================= */}
      <section className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-center shadow-sm">
        <div className="flex items-center gap-4">
          <span
            className={`grid h-16 w-16 place-items-center rounded-2xl shadow-2xs ${
              unit.isOccupied ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25' : 'bg-slate-200/60 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-slate-700'
            }`}
          >
            <Home size={32} strokeWidth={2} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{unit.unitNumber}</h1>
              {unit.isOccupied && unit.isActive === false && (
                <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold text-rose-800 dark:text-rose-300 bg-rose-500/15 border-rose-500/25">
                  Inactivo
                </span>
              )}
              {unit.isOccupied ? (
                <span
                  className={`liquid-pill px-2.5 py-0.5 text-xs font-extrabold ${
                    isSolvent
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/15 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {isSolvent ? 'Al corriente' : 'Con adeudo'}
                </span>
              ) : (
                <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold text-slate-600 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800 border-slate-300/60 dark:border-slate-700">
                  Deshabitada / Vacía
                </span>
              )}
            </div>
            <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              {unit.clusterName} · {unit.isOccupied ? (unit.occupantType === 'RESIDENT_OWNER' ? 'Propietario registrado' : 'Inquilino') : 'Vivienda vacía / sin entregar'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unit.isOccupied && unit.residentId && (
            <>
              <UserStatusActionDialog
                targetUserId={unit.residentId}
                targetUserName={`${unit.firstName} ${unit.lastName}`}
                targetUserEmail={unit.email}
                targetUserRole={unit.occupantType || 'RESIDENT_OWNER'}
                targetIsActive={unit.isActive ?? true}
                clusterId={unit.clusterId}
                currentUserRole={context.role}
                currentUserClusterId={context.clusterId}
                showStatusBadge={false}
                triggerSize="default"
              />
              <ResetPasswordDialog
                targetUserId={unit.residentId}
                targetUserName={`${unit.firstName} ${unit.lastName}`}
                targetUserEmail={unit.email}
                targetUserRole={unit.occupantType || 'RESIDENT_OWNER'}
                clusterId={unit.clusterId}
                currentUserRole={context.role}
                currentUserClusterId={context.clusterId}
                triggerVariant="outline"
                triggerSize="default"
                triggerLabel="Restablecer Acceso"
              />
            </>
          )}
          <ResidentEditDialog
            resident={unit}
            triggerVariant="default"
            triggerLabel={unit.isOccupied ? 'Editar Vivienda' : 'Asignar Habitante'}
          />
        </div>
      </section>

      {/* =========================================================================
          2-COLUMN GRID: HABITANTE & FINANZAS
         ========================================================================= */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* CARD HABITANTE */}
        <div className="liquid-glass rounded-[2rem] p-6 sm:p-7 shadow-sm border border-white/70 dark:border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/50 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 shadow-2xs">
                  <User size={20} />
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700">
                    {unit.isOccupied ? (unit.occupantType === 'RESIDENT_OWNER' ? 'Propietario Titular' : 'Inquilino Titular') : 'Sin Habitante'}
                  </span>
                  {unit.isOccupied && unit.isActive === false && (
                    <span className="liquid-pill px-2 py-0.5 text-xs font-extrabold text-rose-800 dark:text-rose-300 bg-rose-500/15 border-rose-500/25">
                      Inactivo
                    </span>
                  )}
                </div>
              </div>

              {/* BOTÓN DE EDITAR SOBRE LA CARD */}
              <div className="flex flex-wrap items-center gap-2">
                <ResidentEditDialog
                  resident={unit}
                  triggerVariant="outline"
                  triggerSize="sm"
                  triggerLabel={unit.isOccupied ? 'Editar datos' : 'Asignar habitante'}
                  triggerClassName="rounded-xl border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-4">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Datos del Habitante</h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">Información del titular responsable para contacto y notificaciones.</p>
            </div>

            <div className="mt-5 space-y-4">
              {unit.isOccupied ? (
                <div className="liquid-glass-subtle rounded-2xl p-4.5 space-y-3.5 border border-white/60 dark:border-white/10">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Nombre completo</p>
                    <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                      {unit.firstName} {unit.lastName}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Teléfono celular</p>
                    <div className="mt-1 flex items-center justify-between">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <Phone size={14} className="text-slate-400 dark:text-slate-500" />
                        {unit.phone || 'Sin registrar'}
                      </p>
                      {unit.phone && (
                        <a
                          href={`https://wa.me/52${unit.phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="liquid-pill px-2.5 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25 hover:bg-emerald-500/25 transition-all"
                        >
                          Enviar WhatsApp
                        </a>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Correo electrónico</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 truncate mt-0.5">
                      <Mail size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
                      <span className="truncate">{unit.email || 'Sin correo registrado'}</span>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-6 text-center space-y-3">
                  <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">Vivienda sin habitante registrado</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto font-medium">
                    Esta casa está disponible o pendiente de entrega. Puedes dar de alta al propietario o inquilino tocando el botón de abajo.
                  </p>
                  <ResidentEditDialog
                    resident={unit}
                    triggerVariant="default"
                    triggerSize="sm"
                    triggerLabel="Dar de alta habitante"
                    triggerClassName="rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CARD FINANZAS Y SALDO */}
        <div className="liquid-glass rounded-[2rem] p-6 sm:p-7 shadow-sm border border-white/70 dark:border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/50 dark:border-white/10">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 shadow-2xs">
                <Wallet size={20} />
              </span>
              <span
                className={`liquid-pill px-2.5 py-0.5 text-xs font-extrabold ${
                  !unit.isOccupied
                    ? 'border-slate-300/60 dark:border-slate-700 bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    : balance > 0
                    ? 'border-rose-500/30 bg-rose-500/15 text-rose-800 dark:text-rose-300'
                    : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {!unit.isOccupied
                  ? 'Sin cuotas asignadas'
                  : balance > 0
                  ? `${overdueInvoicesCount} mes(es) vencidos`
                  : 'Al corriente'}
              </span>
            </div>

            <div className="mt-4">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Situación Financiera</h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">Balance condominal al corte y cuotas pendientes.</p>
            </div>

            <div className="mt-5 space-y-4">
              <div
                className={`rounded-2xl p-5 border ${
                  !unit.isOccupied
                    ? 'border-slate-200/80 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40'
                    : balance > 0
                    ? 'border-rose-500/30 bg-rose-500/15'
                    : 'border-emerald-500/30 bg-emerald-500/15'
                }`}
              >
                <p className="text-xs uppercase tracking-wider font-extrabold text-slate-500 dark:text-slate-400">Saldo pendiente de pago</p>
                <p
                  className={`mt-2 text-3xl font-black tracking-tight ${
                    !unit.isOccupied
                      ? 'text-slate-700 dark:text-slate-300'
                      : balance > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  ${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </p>
                <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                  {!unit.isOccupied
                    ? 'Vivienda deshabitada sin cargos acumulados.'
                    : balance > 0
                    ? 'Puedes registrar el pago de cada mes pendiente en la tabla inferior para emitir su recibo.'
                    : 'Vivienda al corriente con todos sus compromisos condominales.'}
                </p>
              </div>

              <div className="liquid-glass-subtle flex items-center justify-between rounded-2xl p-3.5 text-xs text-slate-500 dark:text-slate-400 border border-white/60 dark:border-white/10">
                <span className="font-semibold">Cuotas pagadas este ciclo:</span>
                <span className="font-black text-slate-900 dark:text-white">{paidInvoicesCount} de {unit.invoices.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECCIÓN CARGOS DE COMITÉ Y DELEGACIÓN */}
      {unit.isOccupied && unit.residentId && (
        <ResidentCommitteeCard
          targetUserId={unit.residentId}
          clusterId={unit.clusterId}
          residentName={`${unit.firstName} ${unit.lastName}`}
          initialCommitteeRole={unit.committeeRole}
          initialCanHostEvents={unit.canHostCommunityEvents}
        />
      )}

      {/* =========================================================================
          HISTORIAL DE CUOTAS Y CONTROL DE PAGOS
         ========================================================================= */}
      <section className="liquid-glass rounded-[2.25rem] shadow-sm overflow-hidden border border-white/70 dark:border-white/10">
        <div className="p-6 border-b border-slate-200/50 dark:border-white/10 bg-white/40 dark:bg-slate-800/40">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 shadow-2xs">
                <FileText size={20} />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">Historial de Cuotas y Control de Pagos</h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  Listado de mensualidades para {unit.unitNumber}. Puedes liquidar cada mes y emitir su recibo.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25">
                {paidInvoicesCount} Pagados
              </span>
              {overdueInvoicesCount > 0 && (
                <span className="liquid-pill px-3 py-1 text-xs font-extrabold text-rose-800 dark:text-rose-300 bg-rose-500/15 border-rose-500/25">
                  {overdueInvoicesCount} Vencidos
                </span>
              )}
              {pendingInvoicesCount > 0 && (
                <span className="liquid-pill px-3 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/15 border-amber-500/25">
                  {pendingInvoicesCount} Próximos
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/40 dark:bg-slate-800/40 text-xs font-extrabold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200/60 dark:border-white/10">
                <tr>
                  <th className="px-6 py-3.5">Mes / Concepto</th>
                  <th className="px-6 py-3.5">Vencimiento</th>
                  <th className="px-6 py-3.5">Monto</th>
                  <th className="px-6 py-3.5">Estado</th>
                  <th className="px-6 py-3.5 text-right">Gestión de Pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/80 dark:divide-slate-800/60">
                {unit.invoices.map((inv) => {
                  const isPaid = inv.status === 'PAID';
                  const isOverdue = inv.status === 'OVERDUE';
                  const isPending = inv.status === 'PENDING';

                  return (
                    <tr key={inv.id} className="hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-black text-slate-900 dark:text-white">{inv.month || inv.concept}</p>
                        <p className="text-xs font-medium text-slate-400 dark:text-slate-500">{inv.concept}</p>
                      </td>
                      <td className="px-6 py-4 text-slate-600 dark:text-slate-300 font-medium">
                        {inv.dueDate}
                      </td>
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white">
                        ${inv.amount} MXN
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`liquid-pill px-2.5 py-0.5 text-xs font-extrabold ${
                            isPaid
                              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                              : isOverdue
                              ? 'border-rose-500/30 bg-rose-500/15 text-rose-800 dark:text-rose-300'
                              : 'border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {isPaid ? 'PAGADO' : isOverdue ? 'VENCIDO' : 'PENDIENTE'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isPaid && (
                            <ResidentReceiptDrawer
                              invoice={inv}
                              unitNumber={unit.unitNumber}
                              clusterName={unit.clusterName}
                              residentName={unit.isOccupied ? `${unit.firstName} ${unit.lastName}` : undefined}
                            />
                          )}
                          <InvoicePaymentDialog
                            invoice={inv}
                            unitId={unit.unitId}
                            unitNumber={unit.unitNumber}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {unit.invoices.length === 0 && (
            <p className="p-8 text-center text-sm font-medium text-slate-400 dark:text-slate-500">
              No hay cuotas registradas para esta vivienda.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
