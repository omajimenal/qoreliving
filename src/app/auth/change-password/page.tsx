import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { ChangePasswordClient } from './change-password-client';

export const dynamic = 'force-dynamic';

export default async function ChangePasswordPage() {
  const context = await getCurrentClusterContext('change-password');

  // Si el usuario ya cuenta con contraseña personalizada activa, redirigir a su panel
  if (!context.mustChangePassword) {
    redirect('/dashboard');
  }

  return (
    <ChangePasswordClient
      userDisplayName={context.displayName}
      userEmail={context.email}
    />
  );
}
