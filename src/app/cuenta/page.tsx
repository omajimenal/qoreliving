import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AccountView } from '@/modules/account/account-view';

export const dynamic = 'force-dynamic';

export default async function CuentaPage() {
  const context = await getCurrentClusterContext('protected');
  return <AccountView context={context} />;
}
