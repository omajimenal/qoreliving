'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { switchActiveCluster } from '@/shared/lib/cluster-actions';
import type { AssignedCluster } from '@/shared/lib/cluster-context';

export function ClusterSwitcher({ activeClusterId, clusters }: { activeClusterId: string; clusters: AssignedCluster[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (clusters.length <= 1) return null;

  return (
    <label className="flex min-w-0 items-center gap-2 rounded-2xl border border-white/80 bg-white/70 px-3 py-2 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.3)] backdrop-blur-xl">
      <span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 sm:inline">
        Privada activa
      </span>
      <select
        aria-label="Seleccionar privada activa"
        value={activeClusterId}
        disabled={isPending}
        onChange={(event) => {
          const nextClusterId = event.target.value;
          startTransition(async () => {
            await switchActiveCluster(nextClusterId);
            window.location.reload();
          });
        }}
        className="min-h-7 max-w-[15rem] truncate bg-transparent text-xs font-semibold text-slate-700 outline-none disabled:opacity-60 cursor-pointer"
      >
        {clusters.map((cluster) => (
          <option value={cluster.id} key={cluster.id}>
            {cluster.name}
          </option>
        ))}
      </select>
    </label>
  );
}
