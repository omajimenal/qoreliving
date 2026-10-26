import Link from 'next/link';
import { ArrowLeft, CheckCircle2, DollarSign, FileText, Home, Mail, Phone, User, Wallet, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getUnitDetail } from '@/modules/residents/actions';
import { ResidentEditDialog } from '@/modules/residents/resident-edit-dialog';
import { InvoicePaymentDialog } from '@/modules/residents/invoice-payment-dialog';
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
    <main className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/admin/residentes"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Volver al padrón de residentes
      </Link>

      {/* HEADER */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <span
            className={`grid h-16 w-16 place-items-center rounded-2xl ${
              unit.isOccupied ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Home size={32} strokeWidth={1.8} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-extrabold text-slate-900">{unit.unitNumber}</h1>
              {unit.isOccupied && unit.isActive === false && (
                <Badge
                  variant="outline"
                  className="rounded-full border-rose-200/80 bg-rose-50/80 text-rose-700 font-semibold px-2.5 py-0.5"
                >
                  Inactivo
                </Badge>
              )}
              {unit.isOccupied ? (
                <Badge
                  variant="outline"
                  className={
                    isSolvent
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                      : 'border-rose-200 bg-rose-50 text-rose-700 font-semibold'
                  }
                >
                  {isSolvent ? 'Al corriente' : 'Con adeudo'}
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-slate-200 bg-slate-100 text-slate-600 font-semibold"
                >
                  Deshabitada / Vacía
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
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

      {/* 2-COLUMN GRID: HABITANTE & FINANZAS */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* CARD HABITANTE CON BOTÓN DE EDITAR DIRECTO */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-6 shadow-sm">
          <CardHeader className="p-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <User size={20} />
                </span>
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline" className="text-xs text-slate-500">
                    {unit.isOccupied ? (unit.occupantType === 'RESIDENT_OWNER' ? 'Propietario Titular' : 'Inquilino Titular') : 'Sin Habitante'}
                  </Badge>
                  {unit.isOccupied && unit.isActive === false && (
                    <Badge
                      variant="outline"
                      className="rounded-full border-rose-200/80 bg-rose-50/80 text-rose-700 font-semibold text-xs px-2 py-0.5"
                    >
                      Inactivo
                    </Badge>
                  )}
                </div>
              </div>

              {/* BOTÓN DE ESTADO, RESETEAR Y EDITAR SOBRE LA CARD */}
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
                      triggerSize="sm"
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
                      triggerSize="sm"
                      triggerLabel="Restablecer Acceso"
                      triggerClassName="rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    />
                  </>
                )}
                <ResidentEditDialog
                  resident={unit}
                  triggerVariant="outline"
                  triggerSize="sm"
                  triggerLabel={unit.isOccupied ? 'Editar datos' : 'Asignar habitante'}
                  triggerClassName="rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                />
              </div>
            </div>
            <CardTitle className="mt-4 text-xl">Datos del Habitante</CardTitle>
            <CardDescription>Información del titular responsable para contacto y notificaciones.</CardDescription>
          </CardHeader>

          <CardContent className="p-0 mt-5 space-y-4">
            {unit.isOccupied ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-3">
                <div>
                  <p className="text-xs text-slate-400">Nombre completo</p>
                  <p className="text-base font-bold text-slate-900">
                    {unit.firstName} {unit.lastName}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">Teléfono celular</p>
                  <div className="mt-1 flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                      <Phone size={14} className="text-slate-400" />
                      {unit.phone || 'Sin registrar'}
                    </p>
                    {unit.phone && (
                      <a
                        href={`https://wa.me/52${unit.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-bold text-emerald-600 hover:underline"
                      >
                        Enviar WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-400">Correo electrónico</p>
                  <p className="text-sm font-semibold text-slate-800 flex items-center gap-1.5 truncate">
                    <Mail size={14} className="text-slate-400 shrink-0" />
                    <span className="truncate">{unit.email || 'Sin correo registrado'}</span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">Vivienda sin habitante registrado</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Esta casa está disponible o pendiente de entrega. Puedes dar de alta al propietario o inquilino tocando el botón de abajo.
                </p>
                <ResidentEditDialog
                  resident={unit}
                  triggerVariant="default"
                  triggerSize="sm"
                  triggerLabel="Dar de alta habitante"
                  triggerClassName="rounded-xl bg-blue-600 text-white hover:bg-blue-700"
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* CARD FINANZAS Y SALDO */}
        <Card className="rounded-3xl border-slate-200/80 bg-white p-6 shadow-sm">
          <CardHeader className="p-0">
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <Wallet size={20} />
              </span>
              <Badge
                variant="outline"
                className={`text-xs font-semibold ${
                  !unit.isOccupied
                    ? 'border-slate-200 bg-slate-100 text-slate-600'
                    : balance > 0
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {!unit.isOccupied
                  ? 'Sin cuotas asignadas'
                  : balance > 0
                  ? `${overdueInvoicesCount} mes(es) vencidos`
                  : 'Al corriente'}
              </Badge>
            </div>
            <CardTitle className="mt-4 text-xl">Situación Financiera</CardTitle>
            <CardDescription>Balance condominal al corte y cuotas pendientes.</CardDescription>
          </CardHeader>

          <CardContent className="p-0 mt-5 space-y-4">
            <div
              className={`rounded-2xl p-5 ${
                !unit.isOccupied
                  ? 'border border-slate-200 bg-slate-50/60'
                  : balance > 0
                  ? 'border border-rose-200 bg-rose-50/60'
                  : 'border border-emerald-200 bg-emerald-50/60'
              }`}
            >
              <p className="text-xs uppercase tracking-wider text-slate-500">Saldo pendiente de pago</p>
              <p
                className={`mt-2 text-3xl font-extrabold ${
                  !unit.isOccupied
                    ? 'text-slate-700'
                    : balance > 0
                    ? 'text-rose-700'
                    : 'text-emerald-700'
                }`}
              >
                ${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
              </p>
              <p className="mt-2 text-xs text-slate-600">
                {!unit.isOccupied
                  ? 'Vivienda deshabitada sin cargos acumulados.'
                  : balance > 0
                  ? 'Puedes registrar el pago de cada mes pendiente en la tabla inferior para emitir su recibo.'
                  : 'Vivienda al corriente con todos sus compromisos condominales.'}
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
              <span>Cuotas pagadas este ciclo:</span>
              <span className="font-bold text-slate-800">{paidInvoicesCount} de {unit.invoices.length}</span>
            </div>
          </CardContent>
        </Card>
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

      {/* HISTORIAL DE CUOTAS Y CONTROL DE PAGOS */}
      <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <CardHeader className="p-6 border-b border-slate-100">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <FileText size={20} />
              </span>
              <div>
                <CardTitle className="text-lg">Historial de Cuotas y Control de Pagos</CardTitle>
                <CardDescription>
                  Listado de mensualidades para {unit.unitNumber}. Puedes liquidar cada mes y emitir su recibo.
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                {paidInvoicesCount} Pagados
              </span>
              {overdueInvoicesCount > 0 && (
                <span className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200">
                  {overdueInvoicesCount} Vencidos
                </span>
              )}
              {pendingInvoicesCount > 0 && (
                <span className="rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 border border-amber-200">
                  {pendingInvoicesCount} Próximos
                </span>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Mes / Concepto</th>
                  <th className="px-6 py-3.5">Vencimiento</th>
                  <th className="px-6 py-3.5">Monto</th>
                  <th className="px-6 py-3.5">Estado</th>
                  <th className="px-6 py-3.5 text-right">Gestión de Pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unit.invoices.map((inv) => {
                  const isPaid = inv.status === 'PAID';
                  const isOverdue = inv.status === 'OVERDUE';
                  const isPending = inv.status === 'PENDING';

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900">{inv.month || inv.concept}</p>
                        <p className="text-xs text-slate-400">{inv.concept}</p>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {inv.dueDate}
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900">
                        ${inv.amount} MXN
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant="outline"
                          className={
                            isPaid
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                              : isOverdue
                              ? 'border-rose-200 bg-rose-50 text-rose-700 font-semibold'
                              : 'border-amber-200 bg-amber-50 text-amber-700 font-semibold'
                          }
                        >
                          {isPaid ? 'PAGADO' : isOverdue ? 'VENCIDO' : 'PENDIENTE'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end">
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
            <p className="p-8 text-center text-sm text-slate-400">
              No hay cuotas registradas para esta vivienda.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
