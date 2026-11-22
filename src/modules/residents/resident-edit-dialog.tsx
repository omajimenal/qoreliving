'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Edit3, Home, Phone, Mail, User, Wallet, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { updateResidentAndUnit, type ResidentItem } from './actions';

export function ResidentEditDialog({
  resident,
  triggerVariant = 'outline',
  triggerSize = 'default',
  triggerLabel = 'Editar información',
  triggerClassName = '',
}: {
  resident: ResidentItem;
  triggerVariant?: 'outline' | 'default' | 'ghost';
  triggerSize?: 'default' | 'sm' | 'lg';
  triggerLabel?: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const router = useRouter();

  const [form, setForm] = useState({
    firstName: resident.firstName === 'Sin habitante' ? '' : resident.firstName,
    lastName: resident.lastName === 'registrado' ? '' : resident.lastName,
    phone: resident.phone === 'Sin teléfono' ? '' : resident.phone,
    email: resident.email,
    currentBalance: resident.currentBalance,
    solvencyStatus: resident.solvencyStatus,
    occupantType: resident.occupantType,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const result = await updateResidentAndUnit({
        unitId: resident.unitId,
        residentId: resident.residentId,
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
        email: form.email,
        currentBalance: form.currentBalance,
        solvencyStatus: form.solvencyStatus,
        occupantType: form.occupantType,
      });

      if (result.ok) {
        setFeedback({ type: 'success', message: result.message });
        setTimeout(() => {
          setOpen(false);
          router.refresh();
        }, 900);
      } else {
        setFeedback({ type: 'error', message: result.message });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={triggerVariant}
          size={triggerSize}
          className={`min-h-[44px] gap-2 rounded-xl border-slate-200/80 font-medium hover:border-blue-400 hover:text-blue-700 ${triggerClassName}`}
        >
          <Edit3 size={15} />
          <span>{triggerLabel}</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <DialogHeader className="text-left">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              <Home size={14} /> {resident.clusterName}
            </span>
            <Badge
              variant="outline"
              className={
                !resident.isOccupied
                  ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold'
                  : resident.solvencyStatus === 'SOLVENT'
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold'
              }
            >
              {!resident.isOccupied
                ? 'Deshabitada'
                : resident.solvencyStatus === 'SOLVENT'
                ? 'Al corriente'
                : 'Con adeudo'}
            </Badge>
          </div>
          <DialogTitle className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {resident.isOccupied ? `Expediente de ${resident.unitNumber}` : `Asignar Habitante - ${resident.unitNumber}`}
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-500 dark:text-slate-400">
            {resident.isOccupied
              ? 'Edita los datos del habitante registrado y la situación de adeudos de la vivienda.'
              : 'Registra los datos del propietario o residente para dar de alta esta vivienda en el padrón residencial.'}
          </DialogDescription>
        </DialogHeader>

        {feedback && (
          <div
            className={`flex items-center gap-2.5 rounded-2xl p-4 text-sm ${
              feedback.type === 'success'
                ? 'border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                : 'border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.type === 'success' ? <Check size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* SECCIÓN HABITANTE */}
          <div className="space-y-3 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/60 dark:bg-slate-800/40 p-4">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <User size={14} className="text-blue-600 dark:text-blue-400" /> Datos del Habitante / Dueño
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nombre(s)
                <input
                  required
                  type="text"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  placeholder="Ej. Juan Carlos"
                  className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30"
                />
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Apellidos
                <input
                  required
                  type="text"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  placeholder="Ej. Pérez Morales"
                  className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5"><Phone size={12} /> Teléfono celular</span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="55 1234 5678"
                  className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30"
                />
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5"><Mail size={12} /> Correo electrónico</span>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="vecino@ejemplo.com"
                  className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tipo de habitante
              <select
                value={form.occupantType}
                onChange={(e) => setForm({ ...form, occupantType: e.target.value as 'RESIDENT_OWNER' | 'RESIDENT_TENANT' })}
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500"
              >
                <option value="RESIDENT_OWNER">Propietario / Dueño</option>
                <option value="RESIDENT_TENANT">Inquilino / Arrendatario</option>
              </select>
            </label>
          </div>

          {/* SECCIÓN FINANZAS Y ADEUDOS */}
          <div className="space-y-3 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/60 dark:bg-slate-800/40 p-4">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Wallet size={14} className="text-emerald-600 dark:text-emerald-400" /> Situación Financiera de la Casa
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Saldo / Adeudo actual ($ MXN)
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.currentBalance}
                  onChange={(e) => {
                    const val = e.target.value;
                    const num = parseFloat(val) || 0;
                    setForm({
                      ...form,
                      currentBalance: val,
                      solvencyStatus: num <= 0 ? 'SOLVENT' : 'DELINQUENT',
                    });
                  }}
                  className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-blue-500"
                />
                <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">
                  {parseFloat(form.currentBalance) <= 0 ? '✓ Sin adeudo pendiente' : '⚠ Adeudo acumulado'}
                </span>
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Estatus de solvencia
                <select
                  value={form.solvencyStatus}
                  onChange={(e) => setForm({ ...form, solvencyStatus: e.target.value as 'SOLVENT' | 'DELINQUENT' })}
                  className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-blue-500"
                >
                  <option value="SOLVENT">SOLVENTE (Al corriente / QR activo)</option>
                  <option value="DELINQUENT">MOROSO (Con adeudo / Restringido)</option>
                </select>
                <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">
                  Controla la apertura de amenidades y QR dinámico
                </span>
              </label>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              className="min-h-[44px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] rounded-xl bg-blue-600 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-500"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                'Guardar cambios'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
