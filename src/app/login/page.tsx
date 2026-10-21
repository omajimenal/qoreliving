import { loginAction, demoLoginAction } from '@/modules/auth/actions';

export const dynamic = 'force-dynamic';

const demos = [
  ['Platform Owner · QoreLiving', 'superadmin@qoreliving.com', 'SUPERUSER'],
  ['Admin Local · Mz 18 Lt 1', 'admin@senderos18.com', 'LOCAL_ADMIN'],
  ['Tenant Admin · SADASI Postventa', 'admin@sadasi.com', 'TENANT_ADMIN'],
  ['Residente Solvente · Casa 01', 'residente1@senderos18.com', 'RESIDENT_OWNER'],
  ['Residente Moroso · Casa 02', 'residente2@senderos18.com', 'RESIDENT_OWNER'],
  ['Guardia de Caseta', 'guardia@senderos18.com', 'SECURITY_GUARD'],
  ['Asistente Casa Club', 'staff@senderos18.com', 'CLUBHOUSE_STAFF']
] as const;

export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const isForbidden = searchParams.error === 'forbidden';

  return <main className="grid min-h-screen place-items-center bg-slate-950 p-6"><section className="w-full max-w-md space-y-6"><header><p className="text-sm font-semibold uppercase tracking-[0.3em] text-sky-400">OJIAL Consulting</p><h1 className="mt-3 text-4xl font-bold">QoreLiving</h1><p className="mt-2 text-slate-400">Accede a tu operación residencial.</p></header>{isForbidden && <div role="alert" className="rounded-2xl border border-amber-400/50 bg-amber-400/10 p-4 text-sm text-amber-100"><p className="font-semibold">Acceso No Autorizado (403)</p><p className="mt-1 text-amber-200/80">Tu usuario no tiene permisos de administrador para esta sección. Cambia de rol para continuar.</p><a className="mt-3 inline-block font-semibold text-sky-300 underline hover:text-sky-200" href="#demo">Cambiar de rol con Demo Switcher</a></div>}<form action={loginAction} className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-6"><h2 className="text-lg font-semibold">Iniciar sesión</h2><label className="block text-sm text-slate-300">Correo<input required className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="email" type="email" autoComplete="email" /></label><label className="block text-sm text-slate-300">Contraseña<input required className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="password" type="password" autoComplete="current-password" /></label><button className="w-full rounded-lg bg-sky-500 px-4 py-3 font-semibold text-slate-950 hover:bg-sky-400" type="submit">Entrar</button></form><section id="demo" className="rounded-2xl border border-sky-500/30 bg-slate-900/80 p-6"><h2 className="font-semibold text-sky-300">Acceso Rápido de Prueba (Demo)</h2><p className="mt-1 text-xs text-slate-400">Disponible únicamente con <code>FALLBACK_DEV_AUTH=true</code> en desarrollo.</p><div className="mt-4 space-y-2">{demos.map(([label, email, role]) => <form action={demoLoginAction} key={email}><input type="hidden" name="demoEmail" value={email} /><input type="hidden" name="demoRole" value={role} /><button className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-left text-sm hover:border-sky-400 hover:text-sky-300" type="submit">{label}</button></form>)}</div></section></section></main>;
}
