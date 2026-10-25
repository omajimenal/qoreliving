'use server';

import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isRedirectError } from 'next/dist/client/components/redirect';
import { jwtVerify, SignJWT } from 'jose';
import { eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { users } from '@/shared/db/schema';
import { getSessionSecretForAuth } from '@/shared/lib/cluster-context';

export interface ChangePasswordResult {
  success: boolean;
  error?: string;
  redirectUrl?: string;
}

/**
 * Server Action para actualizar la contraseña requerida / forzosa.
 * Valida sesión, aplica bcrypt con coste 12, actualiza must_change_password = false
 * y redirige o retorna la URL al dashboard.
 */
export async function updateRequiredPasswordAction(
  input: FormData | string
): Promise<ChangePasswordResult> {
  try {
    let password = '';
    let confirmPassword = '';
    let isFormData = false;

    if (typeof input === 'string') {
      password = input.trim();
    } else if (input instanceof FormData) {
      isFormData = true;
      password = String(input.get('password') ?? input.get('newPassword') ?? '').trim();
      confirmPassword = String(input.get('confirmPassword') ?? '').trim();
    }

    if (!password) {
      return { success: false, error: 'Por favor ingresa una nueva contraseña.' };
    }

    if (password.length < 8) {
      return { success: false, error: 'La nueva contraseña debe tener al menos 8 caracteres.' };
    }

    if (!/[A-Z]/.test(password)) {
      return { success: false, error: 'La nueva contraseña debe incluir al menos una letra mayúscula.' };
    }

    if (!/\d/.test(password)) {
      return { success: false, error: 'La nueva contraseña debe incluir al menos un número.' };
    }

    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      return {
        success: false,
        error: 'La nueva contraseña debe incluir al menos un carácter especial (!@#$%...).',
      };
    }

    if (isFormData && confirmPassword && password !== confirmPassword) {
      return { success: false, error: 'Las contraseñas no coinciden.' };
    }

    // 1. Extraer y validar la sesión activa del usuario
    const cookieStore = await cookies();
    const token =
      cookieStore.get('qoreliving_session')?.value ||
      cookieStore.get('qore_session')?.value;

    if (!token) {
      return {
        success: false,
        error: 'Sesión no encontrada o expirada. Por favor inicia sesión nuevamente.',
      };
    }

    const { payload } = await jwtVerify(token, getSessionSecretForAuth());
    const userId = typeof payload.sub === 'string' ? payload.sub : undefined;

    if (!userId) {
      return { success: false, error: 'Usuario no identificado en la sesión activa.' };
    }

    // 2. Generar el hash de la nueva clave usando bcrypt con coste 12
    const salt = await bcrypt.genSalt(12);
    const newPasswordHash = await bcrypt.hash(password, salt);

    // 3. Actualizar el registro en la base de datos vía Drizzle ORM
    await db
      .update(users)
      .set({
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      })
      .where(eq(users.id, userId));

    // 4. Sincronizar Supabase Auth si está configurado
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (supabaseUrl && serviceRoleKey) {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(supabaseUrl, serviceRoleKey);
        await supabase.auth.admin.updateUserById(userId, { password });
      }
    } catch (supabaseErr) {
      console.warn('[AUTH] Advertencia al sincronizar con Supabase Auth:', supabaseErr);
    }

    // 5. Reemitir JWT con must_change_password: false
    const newToken = await new SignJWT({
      tenant_id: payload.tenant_id,
      cluster_id: payload.cluster_id,
      unit_id: payload.unit_id,
      role: payload.role,
      email: payload.email,
      display_name: payload.display_name,
      feature_flags: payload.feature_flags,
      must_change_password: false,
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(getSessionSecretForAuth());

    const sessionCookieOpts = {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 8, // 8 horas
    };

    cookieStore.set('qoreliving_session', newToken, sessionCookieOpts);
    cookieStore.set('qore_session', newToken, sessionCookieOpts);

    if (isFormData) {
      redirect('/dashboard');
    }

    return {
      success: true,
      redirectUrl: '/dashboard',
    };
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('[AUTH] Error en updateRequiredPasswordAction:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al guardar la contraseña.',
    };
  }
}
