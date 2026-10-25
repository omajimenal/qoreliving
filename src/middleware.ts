import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const developmentSecret = 'qoreliving-development-only-secret-change-me';
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV !== 'production' && (process.env.NODE_ENV === 'development' || process.env.FALLBACK_DEV_AUTH === 'true')) {
    return developmentSecret;
  }
  return 'qoreliving-prod-session-fallback-secret-2026';
}

const roleRoutes: Record<string, string> = {
  SUPERUSER: '/superuser',
  LOCAL_ADMIN: '/admin',
  TENANT_ADMIN: '/tenant',
  RESIDENT_OWNER: '/residente',
  RESIDENT_TENANT: '/residente',
  SECURITY_GUARD: '/seguridad',
  CLUBHOUSE_STAFF: '/clubhouse',
};

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Ignorar rutas públicas, estáticas, API y recibos/pases públicos
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico' ||
    pathname === '/sw.js' ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/pases/') ||
    pathname.startsWith('/recibos/')
  ) {
    return NextResponse.next();
  }

  const token = req.cookies.get('qoreliving_session')?.value;

  // Si no hay sesión y trata de entrar a cambio de contraseña o primer-ingreso, mandar a login
  if (!token) {
    if (pathname === '/auth/change-password' || pathname === '/primer-ingreso') {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    return NextResponse.next();
  }

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(getSessionSecret()));
    const mustChangePassword = Boolean(payload.must_change_password);

    if (mustChangePassword) {
      // Si debe cambiar contraseña y no está en /auth/change-password, /primer-ingreso ni /login, redirigir
      if (
        pathname !== '/auth/change-password' &&
        pathname !== '/primer-ingreso' &&
        pathname !== '/login'
      ) {
        return NextResponse.redirect(new URL('/auth/change-password', req.url));
      }
    } else {
      // Si ya no debe cambiar contraseña e intenta entrar a cambio forzoso, redirigir a su panel
      if (pathname === '/auth/change-password' || pathname === '/primer-ingreso') {
        const role = typeof payload.role === 'string' ? payload.role : 'RESIDENT_OWNER';
        const dest = roleRoutes[role] || '/residente';
        return NextResponse.redirect(new URL(dest, req.url));
      }
    }
  } catch {
    // Si el token es inválido o expiró, permitir que el layout o page maneje la redirección
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Coincidir con todas las rutas excepto las estáticas
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
