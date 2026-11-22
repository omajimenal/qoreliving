import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify, SignJWT } from 'jose';

const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 días (2,592,000 segundos)
const SESSION_JWT_EXPIRATION = '30d';

const developmentSecret = 'qoreliving-development-only-secret-change-me';
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV !== 'production') {
    return developmentSecret;
  }
  throw new Error('FATAL: SESSION_SECRET environment variable is required in production.');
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

function getRollingCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
    expires: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000),
  };
}

export async function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  // Ignorar rutas públicas, estáticas, API y recibos/pases públicos
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico' ||
    pathname === '/sw.js' ||
    pathname === '/manifest.json' ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/pases/') ||
    pathname.startsWith('/recibos/')
  ) {
    return NextResponse.next();
  }

  const token =
    req.cookies.get('qoreliving_session')?.value ||
    req.cookies.get('qore_session')?.value;

  // Si no hay sesión y trata de entrar a cambio de contraseña o primer-ingreso, mandar a login
  if (!token) {
    if (pathname === '/auth/change-password' || pathname === '/primer-ingreso') {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    return NextResponse.next();
  }

  try {
    const secretKey = new TextEncoder().encode(getSessionSecret());
    const { payload } = await jwtVerify(token, secretKey);
    const mustChangePassword = Boolean(payload.must_change_password);
    const role = typeof payload.role === 'string' ? payload.role : 'RESIDENT_OWNER';
    const dest = roleRoutes[role] || '/residente';

    let response: NextResponse;

    if (mustChangePassword) {
      // Si debe cambiar contraseña y no está en /auth/change-password, /primer-ingreso ni /login, redirigir
      if (
        pathname !== '/auth/change-password' &&
        pathname !== '/primer-ingreso' &&
        pathname !== '/login'
      ) {
        response = NextResponse.redirect(new URL('/auth/change-password', req.url));
      } else {
        response = NextResponse.next();
      }
    } else if (
      pathname === '/' ||
      (pathname === '/login' && !searchParams.get('error')) ||
      pathname === '/auth/change-password' ||
      pathname === '/primer-ingreso'
    ) {
      // Si el residente abre la PWA en "/" o "/login" teniendo sesión activa válida, llevarlo directo a su panel
      response = NextResponse.redirect(new URL(dest, req.url));
    } else {
      response = NextResponse.next();
    }

    // Rolling session: renovar la vigencia del JWT y de la cookie a 30 días en cada petición activa
    if (typeof payload.sub === 'string') {
      const activeClusterId =
        req.cookies.get('qore_active_cluster_id')?.value ||
        req.cookies.get('qoreliving_active_cluster_id')?.value ||
        (typeof payload.cluster_id === 'string' ? payload.cluster_id : undefined);

      const refreshedToken = await new SignJWT({
        tenant_id: payload.tenant_id,
        cluster_id: activeClusterId || payload.cluster_id,
        unit_id: payload.unit_id,
        role: payload.role,
        email: payload.email,
        display_name: payload.display_name,
        feature_flags: payload.feature_flags,
        must_change_password: mustChangePassword,
      })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(payload.sub)
        .setIssuedAt()
        .setExpirationTime(SESSION_JWT_EXPIRATION)
        .sign(secretKey);

      const cookieOpts = getRollingCookieOptions();
      response.cookies.set('qoreliving_session', refreshedToken, cookieOpts);
      response.cookies.set('qore_session', refreshedToken, cookieOpts);

      if (activeClusterId) {
        response.cookies.set('qore_active_cluster_id', activeClusterId, cookieOpts);
        response.cookies.set('qoreliving_active_cluster_id', activeClusterId, cookieOpts);
      }
    }

    return response;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('FATAL:')) {
      throw err;
    }
    // Si el token es inválido, expiró o fue firmado con un secreto anterior,
    // limpiar las cookies de sesión y redirigir a /login sin bucle de redirecciones.
    const response =
      pathname === '/login'
        ? NextResponse.next()
        : NextResponse.redirect(new URL('/login', req.url));
    response.cookies.delete('qoreliving_session');
    response.cookies.delete('qore_session');
    response.cookies.delete('qore_active_cluster_id');
    response.cookies.delete('qoreliving_active_cluster_id');
    return response;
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
