import type { ClusterContext, SessionRole } from '@/shared/lib/cluster-context';

export type Capability =
  | 'platform.metrics'
  | 'platform.tenants'
  | 'platform.structure'
  | 'finance.manage'
  | 'amenities.manage'
  | 'amenities.book'
  | 'tickets.manage'
  | 'tickets.create'
  | 'warranty.manage'
  | 'access.scan'
  | 'access.visitors'
  | 'parcels.manage'
  | 'parcels.view'
  | 'resident.qr'
  | 'resident.finance';

const roleCapabilities: Record<SessionRole, readonly Capability[]> = {
  SUPERUSER: ['platform.metrics', 'platform.tenants', 'platform.structure', 'finance.manage', 'amenities.manage', 'tickets.manage', 'warranty.manage', 'access.scan', 'access.visitors', 'parcels.manage'],
  TENANT_ADMIN: ['platform.structure', 'finance.manage', 'amenities.manage', 'tickets.manage', 'warranty.manage', 'access.scan', 'access.visitors', 'parcels.manage'],
  LOCAL_ADMIN: ['finance.manage', 'amenities.manage', 'tickets.manage', 'access.scan', 'access.visitors', 'parcels.manage'],
  RESIDENT_OWNER: ['amenities.book', 'tickets.create', 'access.visitors', 'parcels.view', 'resident.qr', 'resident.finance'],
  RESIDENT_TENANT: ['amenities.book', 'tickets.create', 'access.visitors', 'parcels.view', 'resident.qr', 'resident.finance'],
  SECURITY_GUARD: ['access.scan', 'parcels.manage'],
  CLUBHOUSE_STAFF: ['access.scan', 'amenities.book', 'amenities.manage', 'finance.manage']
};

export function getRoleCapabilities(role: SessionRole): readonly Capability[] {
  return roleCapabilities[role];
}

export function hasCapability(role: SessionRole, capability: Capability): boolean {
  return roleCapabilities[role].includes(capability);
}

export function assertCapability(context: ClusterContext, capability: Capability): void {
  if (!hasCapability(context.role, capability)) throw new Error('No tienes permisos para realizar esta acción.');
}
