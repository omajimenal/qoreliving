import { LoginClient } from './login-client';

export const dynamic = 'force-dynamic';

const demos = [
  ['Platform Owner · Master', 'master@qoreliving.com', 'SUPERUSER'],
  ['Admin Local · Senderos Multiclúster', 'admin.senderos@qoreliving.com', 'LOCAL_ADMIN'],
  ['Tenant Admin · SADASI', 'sadasi@qoreliving.com', 'TENANT_ADMIN'],
  ['Residente · Casa 01', 'residente@senderos18.com', 'RESIDENT_OWNER'],
  ['Nuevo Residente (Primer Ingreso)', 'nuevo.residente@senderos18.com', 'RESIDENT_OWNER'],
  ['Vigilancia · Caseta Principal', 'vigilancia@senderos18.com', 'SECURITY_GUARD'],
  ['Staff · Casa Club', 'staff@senderos18.com', 'CLUBHOUSE_STAFF'],
] as const;

export default function LoginPage({ searchParams }: { searchParams?: { error?: string } }) {
  try {
    const errorParam = searchParams?.error;
    const isForbidden = errorParam === 'forbidden';
    const errorMessage =
      errorParam && errorParam !== 'forbidden'
        ? (errorParam === 'invalid_credentials' ? 'Credenciales inválidas o servicio no disponible.' : decodeURIComponent(errorParam))
        : undefined;

    const showDemoSection =
      process.env.NODE_ENV !== 'production' &&
      (process.env.NODE_ENV === 'development' || process.env.FALLBACK_DEV_AUTH === 'true');

    return (
      <main className="min-h-screen bg-transparent">
        <LoginClient
          isForbidden={isForbidden}
          errorMessage={errorMessage}
          demos={demos}
          showDemoSection={showDemoSection}
        />
      </main>
    );
  } catch (err) {
    // Manejo defensivo: evita pantalla blanca (500) en caso de fallo de red o timeout
    console.error('Error defensivo en inicialización de /login:', err);
    return (
      <main className="min-h-screen bg-transparent">
        <LoginClient
          isForbidden={false}
          errorMessage="El servicio se encuentra temporalmente en mantenimiento. Puedes reintentar en unos momentos."
          demos={demos}
          showDemoSection={process.env.NODE_ENV !== 'production' && process.env.FALLBACK_DEV_AUTH === 'true'}
        />
      </main>
    );
  }
}
