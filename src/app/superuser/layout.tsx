import { AppShell } from '@/shared/components/AppShell';
import { requirePlatformOwnerContext } from '@/shared/lib/platform-auth';

export default async function SuperuserLayout({ children }: { children: React.ReactNode }) {
  const context = await requirePlatformOwnerContext();
  return <AppShell context={context}>{children}</AppShell>;
}
