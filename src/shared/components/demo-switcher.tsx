'use client';

import { ChevronDown, Users } from 'lucide-react';
import { useState } from 'react';
import { demoLoginAction } from '@/modules/auth/actions';
import type { SessionRole } from '@/shared/lib/cluster-context';

const demos: Array<{ label: string; email: string; role: SessionRole }> = [
  { label: 'Admin Local', email: 'admin@senderos18.com', role: 'LOCAL_ADMIN' },
  { label: 'Residente Solvente', email: 'residente1@senderos18.com', role: 'RESIDENT_OWNER' },
  { label: 'Residente Moroso', email: 'residente2@senderos18.com', role: 'RESIDENT_OWNER' },
  { label: 'Guardia Seguridad', email: 'guardia@senderos18.com', role: 'SECURITY_GUARD' },
  { label: 'Staff Casa Club', email: 'staff@senderos18.com', role: 'CLUBHOUSE_STAFF' },
  { label: 'Tenant SADASI', email: 'admin@sadasi.com', role: 'TENANT_ADMIN' },
  { label: 'SuperUser', email: 'superadmin@qoreliving.com', role: 'SUPERUSER' }
];

export function DemoSwitcher() {
  const [open, setOpen] = useState(false);
  return <div className="relative"><button type="button" onClick={() => setOpen((value) => !value)} className="flex min-h-11 items-center gap-2 rounded-2xl border border-white/80 bg-white/70 px-3 text-xs font-semibold text-slate-700 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.3)] backdrop-blur-xl hover:border-blue-300 hover:bg-white hover:text-blue-700"><Users size={16} />Cambiar rol<ChevronDown size={14} /></button>{open && <div className="absolute right-0 top-14 z-50 w-64 rounded-2xl border border-white/80 bg-white/85 p-2 shadow-[0_16px_40px_-16px_rgba(15,23,42,0.3)] backdrop-blur-xl"><p className="px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-slate-500">Demo Switcher</p>{demos.map((demo) => <form action={demoLoginAction} key={`${demo.email}-${demo.role}`}><input type="hidden" name="demoEmail" value={demo.email} /><input type="hidden" name="demoRole" value={demo.role} /><button type="submit" className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700">{demo.label}</button></form>)}</div>}</div>;
}
