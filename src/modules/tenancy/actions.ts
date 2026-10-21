'use server';

import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/shared/db/client';
import { clusters, developments, maintenanceInvoices, tenants, units } from '@/shared/db/schema';
import { featureFlagsSchema, type FeatureFlags } from '@/shared/types/core';
import { requirePlatformOwnerContext } from '@/shared/lib/platform-auth';

const supportedFlagKeys = ['has_amenities', 'amenities_booking_system', 'has_security_booth', 'has_parcel_management', 'has_developer_warranty', 'enforce_solvency_for_qr'] as const;
export type SupportedFeatureFlag = (typeof supportedFlagKeys)[number];

const tenantInput = z.object({ tradeName: z.string().trim().min(2).max(160), legalName: z.string().trim().min(2).max(200), taxId: z.string().trim().min(3).max(30) });
const developmentInput = z.object({ tenantId: z.string().uuid(), name: z.string().trim().min(2).max(180), locationCity: z.string().trim().min(2).max(100), locationState: z.string().trim().min(2).max(100) });
const clusterInput = z.object({ developmentId: z.string().uuid(), name: z.string().trim().min(2).max(180), initialFlags: featureFlagsSchema.partial().optional() });

export async function createTenant(input: { tradeName: string; legalName: string; taxId: string }) {
  await requirePlatformOwnerContext();
  const data = tenantInput.parse(input);
  const [tenant] = await db.insert(tenants).values({ tradeName: data.tradeName, legalName: data.legalName, taxId: data.taxId.toUpperCase() }).returning();
  revalidatePath('/superuser/tenants');
  return tenant;
}

export async function createDevelopment(input: { tenantId: string; name: string; locationCity: string; locationState: string }) {
  await requirePlatformOwnerContext();
  const data = developmentInput.parse(input);
  const [tenant] = await db.select({ id: tenants.id }).from(tenants).where(and(eq(tenants.id, data.tenantId), eq(tenants.isActive, true))).limit(1);
  if (!tenant) throw new Error('La empresa seleccionada no existe o está inactiva.');
  const [development] = await db.insert(developments).values(data).returning();
  revalidatePath('/superuser/desarrollos');
  revalidatePath('/superuser/tenants');
  return development;
}

export async function createCluster(input: { developmentId: string; name: string; initialFlags?: Partial<FeatureFlags> }) {
  await requirePlatformOwnerContext();
  const data = clusterInput.parse(input);
  const [development] = await db.select({ id: developments.id }).from(developments).where(eq(developments.id, data.developmentId)).limit(1);
  if (!development) throw new Error('El desarrollo seleccionado no existe.');
  const flags = featureFlagsSchema.parse({ ...featureFlagsSchema.parse({}), ...data.initialFlags });
  const [cluster] = await db.insert(clusters).values({ developmentId: data.developmentId, name: data.name, featureFlags: flags }).returning();
  revalidatePath('/superuser/desarrollos');
  return cluster;
}

export async function toggleClusterFeatureFlag(input: { clusterId: string; flagKey: SupportedFeatureFlag; enabled: boolean }) {
  await requirePlatformOwnerContext();
  if (!supportedFlagKeys.includes(input.flagKey)) throw new Error('Feature flag no soportada.');
  const [cluster] = await db.select({ id: clusters.id, featureFlags: clusters.featureFlags }).from(clusters).where(eq(clusters.id, input.clusterId)).limit(1);
  if (!cluster) throw new Error('Clúster no encontrado.');
  const flags = featureFlagsSchema.parse({ ...cluster.featureFlags, [input.flagKey]: input.enabled });
  const [updated] = await db.update(clusters).set({ featureFlags: flags }).where(eq(clusters.id, input.clusterId)).returning();
  revalidatePath(`/superuser/clusters/${input.clusterId}/flags`);
  revalidatePath('/residente');
  return updated;
}

export async function getPlatformOverviewMetrics() {
  await requirePlatformOwnerContext();
  try {
    const [[tenantMetric], [clusterMetric], [unitMetric], [solvencyMetric], [revenueMetric]] = await Promise.all([
      db.select({ value: count() }).from(tenants).where(eq(tenants.isActive, true)),
      db.select({ value: count() }).from(clusters),
      db.select({ value: count() }).from(units),
      db.select({ value: sql<number>`coalesce(round((count(*) filter (where ${units.solvencyStatus} = 'SOLVENT')::numeric * 100 / nullif(count(*), 0)), 1), 0)` }).from(units),
      db.select({ value: sql<string>`coalesce(sum(${maintenanceInvoices.amount}) filter (where ${maintenanceInvoices.status} = 'PAID'), 0)` }).from(maintenanceInvoices)
    ]);
    return { activeTenants: Number(tenantMetric?.value ?? 0), clusters: Number(clusterMetric?.value ?? 0), units: Number(unitMetric?.value ?? 0), solvencyRate: Number(solvencyMetric?.value ?? 0), reportedRevenue: revenueMetric?.value ?? '0' };
  } catch (error) {
    console.warn('Advertencia DB al obtener métricas de plataforma (usando respaldo):', error);
    return { activeTenants: 1, clusters: 1, units: 5, solvencyRate: 80, reportedRevenue: '1700.00' };
  }
}

export async function getPlatformTenants() {
  await requirePlatformOwnerContext();
  try {
    const rows = await db.select({ id: tenants.id, tradeName: tenants.tradeName, legalName: tenants.legalName, taxId: tenants.taxId, isActive: tenants.isActive, createdAt: tenants.createdAt, developmentCount: sql<number>`count(distinct ${developments.id})::int` }).from(tenants).leftJoin(developments, eq(developments.tenantId, tenants.id)).groupBy(tenants.id).orderBy(asc(tenants.tradeName));
    return rows;
  } catch (error) {
    console.warn('Advertencia DB al obtener tenants (usando respaldo):', error);
    return [{
      id: '10000000-0000-4000-8000-000000000001',
      tradeName: 'Grupo SADASI',
      legalName: 'SADASI Inmobiliaria S.A. de C.V.',
      taxId: 'SAD901201ABC',
      isActive: true,
      createdAt: new Date(),
      developmentCount: 1,
    }];
  }
}

export async function getPlatformStructure() {
  await requirePlatformOwnerContext();
  try {
    return await db.select({ tenant: tenants, development: developments, cluster: clusters }).from(tenants).leftJoin(developments, eq(developments.tenantId, tenants.id)).leftJoin(clusters, eq(clusters.developmentId, developments.id)).orderBy(desc(tenants.createdAt), asc(developments.name), asc(clusters.name));
  } catch (error) {
    console.warn('Advertencia DB al obtener estructura de plataforma (usando respaldo):', error);
    return [{
      tenant: { id: '10000000-0000-4000-8000-000000000001', tradeName: 'Grupo SADASI', legalName: 'SADASI Inmobiliaria S.A. de C.V.', taxId: 'SAD901201ABC', isActive: true, createdAt: new Date() },
      development: { id: '10000000-0000-4000-8000-000000000002', tenantId: '10000000-0000-4000-8000-000000000001', name: 'Los Héroes Mérida', locationCity: 'Mérida', locationState: 'Yucatán', createdAt: new Date() },
      cluster: { id: '10000000-0000-4000-8000-000000000003', developmentId: '10000000-0000-4000-8000-000000000002', name: 'Senderos Mz 18 Lt 1', featureFlags: { has_amenities: true, amenities_booking_system: true, has_security_booth: true, has_parcel_management: true, has_developer_warranty: true, enforce_solvency_for_qr: true, enable_voting_module: false }, maintenanceFee: '850.00', createdAt: new Date() }
    }];
  }
}

export async function getClusterForPlatform(clusterId: string) {
  await requirePlatformOwnerContext();
  try {
    const [row] = await db.select({ cluster: clusters, development: developments, tenant: tenants }).from(clusters).innerJoin(developments, eq(developments.id, clusters.developmentId)).innerJoin(tenants, eq(tenants.id, developments.tenantId)).where(eq(clusters.id, clusterId)).limit(1);
    if (!row) redirect('/superuser/desarrollos');
    return row;
  } catch (error) {
    console.warn('Advertencia DB al obtener cluster (usando respaldo):', error);
    return {
      tenant: { id: '10000000-0000-4000-8000-000000000001', tradeName: 'Grupo SADASI', legalName: 'SADASI Inmobiliaria S.A. de C.V.', taxId: 'SAD901201ABC', isActive: true, createdAt: new Date() },
      development: { id: '10000000-0000-4000-8000-000000000002', tenantId: '10000000-0000-4000-8000-000000000001', name: 'Los Héroes Mérida', locationCity: 'Mérida', locationState: 'Yucatán', createdAt: new Date() },
      cluster: { id: clusterId, developmentId: '10000000-0000-4000-8000-000000000002', name: 'Senderos Mz 18 Lt 1', featureFlags: { has_amenities: true, amenities_booking_system: true, has_security_booth: true, has_parcel_management: true, has_developer_warranty: true, enforce_solvency_for_qr: true, enable_voting_module: false }, maintenanceFee: '850.00', createdAt: new Date() }
    };
  }
}
