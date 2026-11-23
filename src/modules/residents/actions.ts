'use server';

import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/shared/db/client';
import {
  clusterBillingProfiles,
  clusterMemberships,
  clusters,
  developments,
  financialAuditLogs,
  maintenanceInvoices,
  paymentProofs,
  paymentReceipts,
  units,
  userAssignments,
  users,
  type CommitteeRole,
} from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getCurrentClusterContext, isInMemoryFallbackAllowed } from '@/shared/lib/cluster-context';
import { sanitizeClientError } from '@/shared/lib/errors';
import { sendPushToUser } from '@/shared/lib/web-push';
import {
  ensureCurrentMonthInvoiceForUnit,
  getClusterBillingProfile,
  getClusterOverdueCutoffDateStr,
  getMexicoCurrentDateParts,
  processPaymentInDb,
  upsertClusterBillingProfile,
} from '@/modules/finance/billing-service';

export type ResidentItem = {
  unitId: string;
  unitNumber: string;
  clusterId: string;
  clusterName: string;
  solvencyStatus: 'SOLVENT' | 'DELINQUENT';
  currentBalance: string;
  residentId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  occupantType: 'RESIDENT_OWNER' | 'RESIDENT_TENANT';
  pendingInvoicesCount: number;
  isOccupied: boolean;
  isActive?: boolean;
  committeeRole?: CommitteeRole;
  canHostCommunityEvents?: boolean;
};

export type UnitInvoice = {
  id: string;
  unitId: string;
  month: string;
  concept: string;
  amount: string;
  dueDate: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE' | 'CANCELLED';
  paidAt?: string;
  paymentMethod?: string;
  receiptFolio?: string;
};

export type UnitDetail = ResidentItem & {
  invoices: UnitInvoice[];
};

// Base de datos reactiva en memoria de recibos mensuales por vivienda
let inMemoryInvoicesByUnit: Record<string, UnitInvoice[]> = {
  '10000000-0000-4000-8000-000000000011': [
    {
      id: 'inv-101-nov-26',
      unitId: '10000000-0000-4000-8000-000000000011',
      month: 'Noviembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-11-10',
      status: 'PENDING',
    },
    {
      id: 'inv-101-oct-26',
      unitId: '10000000-0000-4000-8000-000000000011',
      month: 'Octubre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-10-10',
      status: 'PAID',
      paidAt: '2026-10-06',
      paymentMethod: 'TRANSFERENCIA',
      receiptFolio: 'REC-MZ18LT1-2026-0038',
    },
    {
      id: 'inv-101-sep-26',
      unitId: '10000000-0000-4000-8000-000000000011',
      month: 'Septiembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-09-10',
      status: 'PAID',
      paidAt: '2026-09-08',
      paymentMethod: 'TRANSFERENCIA',
      receiptFolio: 'REC-MZ18LT1-2026-0027',
    },
    {
      id: 'inv-101-ago-26',
      unitId: '10000000-0000-4000-8000-000000000011',
      month: 'Agosto 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-08-10',
      status: 'PAID',
      paidAt: '2026-08-04',
      paymentMethod: 'TRANSFERENCIA',
      receiptFolio: 'REC-MZ18LT1-2026-0019',
    },
    {
      id: 'inv-101-jul-26',
      unitId: '10000000-0000-4000-8000-000000000011',
      month: 'Julio 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-07-10',
      status: 'PAID',
      paidAt: '2026-07-07',
      paymentMethod: 'TRANSFERENCIA',
      receiptFolio: 'REC-MZ18LT1-2026-0011',
    },
  ],
  '10000000-0000-4000-8000-000000000012': [
    {
      id: 'inv-102-nov-26',
      unitId: '10000000-0000-4000-8000-000000000012',
      month: 'Noviembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-11-10',
      status: 'PENDING',
    },
    {
      id: 'inv-102-oct-26',
      unitId: '10000000-0000-4000-8000-000000000012',
      month: 'Octubre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-10-10',
      status: 'OVERDUE',
    },
    {
      id: 'inv-102-sep-26',
      unitId: '10000000-0000-4000-8000-000000000012',
      month: 'Septiembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-09-10',
      status: 'OVERDUE',
    },
    {
      id: 'inv-102-ago-26',
      unitId: '10000000-0000-4000-8000-000000000012',
      month: 'Agosto 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-08-10',
      status: 'PAID',
      paidAt: '2026-08-11',
      paymentMethod: 'EFECTIVO',
      receiptFolio: 'REC-MZ18LT1-2026-0020',
    },
    {
      id: 'inv-102-jul-26',
      unitId: '10000000-0000-4000-8000-000000000012',
      month: 'Julio 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-07-10',
      status: 'PAID',
      paidAt: '2026-07-09',
      paymentMethod: 'TRANSFERENCIA',
      receiptFolio: 'REC-MZ18LT1-2026-0012',
    },
  ],
  '10000000-0000-4000-8000-000000000015': [
    {
      id: 'inv-105-nov-26',
      unitId: '10000000-0000-4000-8000-000000000015',
      month: 'Noviembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-11-10',
      status: 'PENDING',
    },
    {
      id: 'inv-105-oct-26',
      unitId: '10000000-0000-4000-8000-000000000015',
      month: 'Octubre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-10-10',
      status: 'OVERDUE',
    },
    {
      id: 'inv-105-sep-26',
      unitId: '10000000-0000-4000-8000-000000000015',
      month: 'Septiembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-09-10',
      status: 'PAID',
      paidAt: '2026-09-05',
      paymentMethod: 'TRANSFERENCIA',
      receiptFolio: 'REC-MZ18LT1-2026-0028',
    },
  ],
};

function generateDefaultMonthlyInvoices(unitId: string, currentBalance: string): UnitInvoice[] {
  const isOverdue = Number(currentBalance) > 0;
  return [
    {
      id: `inv-${unitId.slice(0, 4)}-nov-26`,
      unitId,
      month: 'Noviembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-11-10',
      status: 'PENDING',
    },
    {
      id: `inv-${unitId.slice(0, 4)}-oct-26`,
      unitId,
      month: 'Octubre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-10-10',
      status: isOverdue ? 'OVERDUE' : 'PAID',
      paidAt: isOverdue ? undefined : '2026-10-05',
      paymentMethod: isOverdue ? undefined : 'TRANSFERENCIA',
      receiptFolio: isOverdue ? undefined : `REC-MZ18LT1-2026-${unitId.slice(0, 4)}`,
    },
    {
      id: `inv-${unitId.slice(0, 4)}-sep-26`,
      unitId,
      month: 'Septiembre 2026',
      concept: 'Cuota ordinaria mantenimiento',
      amount: '850.00',
      dueDate: '2026-09-10',
      status: 'PAID',
      paidAt: '2026-09-08',
      paymentMethod: 'TRANSFERENCIA',
      receiptFolio: `REC-MZ18LT1-2026-S${unitId.slice(0, 3)}`,
    },
  ];
}

let inMemoryFallbackResidents: ResidentItem[] = [
  {
    unitId: '10000000-0000-4000-8000-000000000011',
    unitNumber: 'Casa 01',
    clusterId: '10000000-0000-4000-8000-000000000003',
    clusterName: 'Senderos Mz 18 Lt 1',
    solvencyStatus: 'SOLVENT',
    currentBalance: '0.00',
    residentId: '10000000-0000-4000-8000-000000000023',
    firstName: 'Juan Carlos',
    lastName: 'Pérez Morales',
    email: 'residente1@senderos18.com',
    phone: '55 1234 5678',
    occupantType: 'RESIDENT_OWNER',
    pendingInvoicesCount: 0,
    isOccupied: true,
    committeeRole: 'PRESIDENTE',
    canHostCommunityEvents: true,
  },
  {
    unitId: '10000000-0000-4000-8000-000000000012',
    unitNumber: 'Casa 02',
    clusterId: '10000000-0000-4000-8000-000000000003',
    clusterName: 'Senderos Mz 18 Lt 1',
    solvencyStatus: 'DELINQUENT',
    currentBalance: '1700.00',
    residentId: '10000000-0000-4000-8000-000000000024',
    firstName: 'María Elena',
    lastName: 'González Trejo',
    email: 'residente2@senderos18.com',
    phone: '55 8765 4321',
    occupantType: 'RESIDENT_OWNER',
    pendingInvoicesCount: 2,
    isOccupied: true,
  },
  {
    unitId: '10000000-0000-4000-8000-000000000013',
    unitNumber: 'Casa 03',
    clusterId: '10000000-0000-4000-8000-000000000003',
    clusterName: 'Senderos Mz 18 Lt 1',
    solvencyStatus: 'SOLVENT',
    currentBalance: '0.00',
    residentId: '10000000-0000-4000-8000-000000000031',
    firstName: 'Carlos Alberto',
    lastName: 'Ramírez Soto',
    email: 'carlos.ramirez@gmail.com',
    phone: '55 4321 8765',
    occupantType: 'RESIDENT_TENANT',
    pendingInvoicesCount: 0,
    isOccupied: true,
  },
  {
    unitId: '10000000-0000-4000-8000-000000000014',
    unitNumber: 'Casa 04',
    clusterId: '10000000-0000-4000-8000-000000000003',
    clusterName: 'Senderos Mz 18 Lt 1',
    solvencyStatus: 'SOLVENT',
    currentBalance: '0.00',
    residentId: '10000000-0000-4000-8000-000000000032',
    firstName: 'Ana Sofía',
    lastName: 'Martínez Ruiz',
    email: 'ana.martinez@gmail.com',
    phone: '55 9876 5432',
    occupantType: 'RESIDENT_OWNER',
    pendingInvoicesCount: 0,
    isOccupied: true,
  },
  {
    unitId: '10000000-0000-4000-8000-000000000015',
    unitNumber: 'Casa 05',
    clusterId: '10000000-0000-4000-8000-000000000003',
    clusterName: 'Senderos Mz 18 Lt 1',
    solvencyStatus: 'DELINQUENT',
    currentBalance: '850.00',
    residentId: '10000000-0000-4000-8000-000000000033',
    firstName: 'Roberto',
    lastName: 'Díaz Lozano',
    email: 'roberto.diaz@gmail.com',
    phone: '55 6543 2109',
    occupantType: 'RESIDENT_OWNER',
    pendingInvoicesCount: 1,
    isOccupied: true,
  },
];

export async function syncResidentInMemory(item: ResidentItem) {
  if (!isInMemoryFallbackAllowed()) return;
  const idx = inMemoryFallbackResidents.findIndex(
    (r) => r.clusterId === item.clusterId && (r.unitId === item.unitId || r.unitNumber === item.unitNumber)
  );
  if (idx >= 0) {
    inMemoryFallbackResidents[idx] = { ...inMemoryFallbackResidents[idx], ...item };
  } else {
    inMemoryFallbackResidents.push(item);
  }
}


function generateClusterUnits(clusterId: string, totalHouses: number, clusterName: string): ResidentItem[] {
  const result: ResidentItem[] = [];
  const existingForCluster = inMemoryFallbackResidents.filter((r) => r.clusterId === clusterId);

  // Incluir todas las unidades existentes o importadas del clúster
  result.push(...existingForCluster);

  // Complementar con viviendas vacantes estándar si aún no existen
  for (let i = 1; i <= totalHouses; i++) {
    const unitNumber = `Casa ${String(i).padStart(2, '0')}`;
    const alreadyExists = result.some((r) => r.unitNumber === unitNumber);

    if (!alreadyExists) {
      const unitId = `unit-${clusterId.slice(0, 8)}-${String(i).padStart(3, '0')}`;
      const vacantUnit: ResidentItem = {
        unitId,
        unitNumber,
        clusterId,
        clusterName,
        solvencyStatus: 'SOLVENT',
        currentBalance: '0.00',
        firstName: 'Sin habitante',
        lastName: 'registrado',
        email: '',
        phone: '',
        occupantType: 'RESIDENT_OWNER',
        pendingInvoicesCount: 0,
        isOccupied: false,
      };
      inMemoryFallbackResidents.push(vacantUnit);
      result.push(vacantUnit);
    }
  }

  return result.sort((a, b) => a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true }));
}


export async function getClusterUnitsWithResidents(clusterId?: string): Promise<ResidentItem[]> {
  const context = await requireFinanceAdminContext(true);
  // Hardening RBAC: El administrador local y personal de staff sólo consultan su clúster asignado
  let targetClusterId =
    context.role === 'LOCAL_ADMIN' || context.role === 'CLUBHOUSE_STAFF'
      ? context.clusterId
      : clusterId || context.clusterId;
  targetClusterId = targetClusterId || '10000000-0000-4000-8000-000000000003';

  const settings = await getClusterSettings(targetClusterId);
  const totalHouses = settings.totalHousesInCluster || 30;

  try {
    const rows = await db
      .select({
        unit: units,
        cluster: clusters,
        user: users,
        assignment: userAssignments,
        membership: clusterMemberships,
        pendingCount: sql<number>`count(distinct case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.id} else null end)::int`,
      })
      .from(units)
      .innerJoin(clusters, eq(clusters.id, units.clusterId))
      .leftJoin(
        userAssignments,
        and(
          eq(userAssignments.unitId, units.id),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
        )
      )
      .leftJoin(users, eq(users.id, userAssignments.userId))
      .leftJoin(
        clusterMemberships,
        and(
          eq(clusterMemberships.userId, users.id),
          eq(clusterMemberships.clusterId, units.clusterId)
        )
      )
      .leftJoin(maintenanceInvoices, eq(maintenanceInvoices.unitId, units.id))
      .where(eq(units.clusterId, targetClusterId))
      .groupBy(units.id, clusters.id, users.id, userAssignments.id, clusterMemberships.id)
      .orderBy(units.unitNumber);

    if (rows.length > 0) {
      const dbItemsByUnit = new Map<string, ResidentItem>();
      rows.forEach(({ unit, cluster, user, assignment, membership, pendingCount }) => {
        const hasUser = Boolean(
          user && user.isActive !== false && user.firstName && user.firstName !== 'Sin habitante'
        );
        const existingForUnit = dbItemsByUnit.get(unit.id);
        if (existingForUnit && existingForUnit.isOccupied && !hasUser) {
          return;
        }
        const item: ResidentItem = {
          unitId: unit.id,
          unitNumber: unit.unitNumber,
          clusterId: cluster.id,
          clusterName: cluster.name,
          solvencyStatus: unit.solvencyStatus,
          currentBalance: unit.currentBalance,
          residentId: user?.id,
          firstName: user?.firstName ?? 'Sin habitante',
          lastName: user?.lastName ?? 'registrado',
          email: user?.email ?? '',
          phone: user?.phone ?? '',
          occupantType: (assignment?.role as 'RESIDENT_OWNER' | 'RESIDENT_TENANT') ?? 'RESIDENT_OWNER',
          pendingInvoicesCount: Number(pendingCount ?? 0),
          isOccupied: hasUser,
          isActive: user?.isActive ?? true,
          committeeRole: membership?.committeeRole ?? 'NONE',
          canHostCommunityEvents: membership?.canHostCommunityEvents ?? false,
        };
        dbItemsByUnit.set(unit.id, item);

        if (isInMemoryFallbackAllowed()) {
          const existingIdx = inMemoryFallbackResidents.findIndex((r) => r.unitId === unit.id);
          if (existingIdx >= 0) {
            inMemoryFallbackResidents[existingIdx] = item;
          } else {
            inMemoryFallbackResidents.push(item);
          }
        }
      });

      return Array.from(dbItemsByUnit.values()).sort((a, b) =>
        a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true })
      );
    }

    if (!isInMemoryFallbackAllowed()) {
      return [];
    }
  } catch (err) {
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar padrón de residentes (usando lista generada):', err);
  }

  return generateClusterUnits(targetClusterId, totalHouses, settings.clusterName);
}

export async function getUnitDetail(unitId: string): Promise<UnitDetail> {
  const context = await requireFinanceAdminContext(true);

  let resident: ResidentItem | undefined;
  let invoices: UnitInvoice[] = [];

  try {
    const unitScope =
      context.role === 'SUPERUSER'
        ? eq(units.id, unitId)
        : and(eq(units.id, unitId), eq(units.clusterId, context.clusterId));

    const [row] = await db
      .select({
        unit: units,
        cluster: clusters,
        user: users,
        assignment: userAssignments,
        membership: clusterMemberships,
      })
      .from(units)
      .innerJoin(clusters, eq(clusters.id, units.clusterId))
      .leftJoin(
        userAssignments,
        and(
          eq(userAssignments.unitId, units.id),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
        )
      )
      .leftJoin(users, eq(users.id, userAssignments.userId))
      .leftJoin(
        clusterMemberships,
        and(
          eq(clusterMemberships.userId, users.id),
          eq(clusterMemberships.clusterId, units.clusterId)
        )
      )
      .where(unitScope)
      .limit(1);

    if (!row && context.role !== 'SUPERUSER') {
      const [existsElsewhere] = await db
        .select({ id: units.id })
        .from(units)
        .where(eq(units.id, unitId))
        .limit(1);
      if (existsElsewhere) {
        throw new Error('No estás autorizado para consultar viviendas de otro clúster.');
      }
    }

    if (row) {
      await ensureCurrentMonthInvoiceForUnit(row.unit.id, row.cluster.id);

      const [updatedUnit] = await db
        .select({ currentBalance: units.currentBalance, solvencyStatus: units.solvencyStatus })
        .from(units)
        .where(eq(units.id, unitId))
        .limit(1);

      const invoiceRows = await db
        .select({
          invoice: maintenanceInvoices,
          receipt: paymentReceipts,
        })
        .from(maintenanceInvoices)
        .leftJoin(paymentReceipts, eq(paymentReceipts.invoiceId, maintenanceInvoices.id))
        .where(eq(maintenanceInvoices.unitId, unitId))
        .orderBy(desc(maintenanceInvoices.dueDate));

      resident = {
        unitId: row.unit.id,
        unitNumber: row.unit.unitNumber,
        clusterId: row.cluster.id,
        clusterName: row.cluster.name,
        solvencyStatus: updatedUnit?.solvencyStatus ?? row.unit.solvencyStatus,
        currentBalance: updatedUnit?.currentBalance ?? row.unit.currentBalance,
        residentId: row.user?.id,
        firstName: row.user?.firstName ?? 'Sin habitante',
        lastName: row.user?.lastName ?? 'registrado',
        email: row.user?.email ?? 'contacto@privada.com',
        phone: row.user?.phone ?? '',
        occupantType: (row.assignment?.role as 'RESIDENT_OWNER' | 'RESIDENT_TENANT') ?? 'RESIDENT_OWNER',
        pendingInvoicesCount: invoiceRows.filter((i) => i.invoice.status === 'PENDING' || i.invoice.status === 'OVERDUE').length,
        isOccupied: Boolean(row.user && row.user.firstName && row.user.firstName !== 'Sin habitante'),
        isActive: row.user?.isActive ?? true,
        committeeRole: row.membership?.committeeRole ?? 'NONE',
        canHostCommunityEvents: row.membership?.canHostCommunityEvents ?? false,
      };

      if (invoiceRows.length > 0) {
        invoices = invoiceRows.map(({ invoice: inv, receipt: rec }) => {
          const isPaid = inv.status === 'PAID';
          const fallbackFolio = isPaid
            ? `REC-MZ18LT1-2026-${inv.id.slice(-4).toUpperCase()}`
            : undefined;

          return {
            id: inv.id,
            unitId: inv.unitId,
            month: inv.concept.includes('2026') ? inv.concept : `${inv.concept} (2026)`,
            concept: inv.concept,
            amount: inv.amount,
            dueDate: inv.dueDate,
            status: inv.status as UnitInvoice['status'],
            paidAt: rec?.createdAt ? new Date(rec.createdAt).toISOString().split('T')[0] : (isPaid ? inv.dueDate : undefined),
            paymentMethod: rec?.paymentMethod || (isPaid ? 'TRANSFERENCIA' : undefined),
            receiptFolio: rec?.receiptFolio || fallbackFolio,
          };
        });
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('No estás autorizado')) {
      throw err;
    }
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar detalle de vivienda:', err);
  }

  if (!resident && !isInMemoryFallbackAllowed()) {
    throw new Error('Vivienda no encontrada en el clúster activo.');
  }

  const safeResident: ResidentItem =
    resident ??
    inMemoryFallbackResidents.find((item) => item.unitId === unitId) ?? {
      unitId,
      unitNumber: 'Casa',
      clusterId: context.clusterId || '10000000-0000-4000-8000-000000000003',
      clusterName: 'Senderos Mz 18 Lt 1',
      solvencyStatus: 'SOLVENT',
      currentBalance: '0.00',
      firstName: 'Sin habitante',
      lastName: 'registrado',
      email: '',
      phone: '',
      occupantType: 'RESIDENT_OWNER',
      pendingInvoicesCount: 0,
      isOccupied: false,
      isActive: true,
    };

  // Si no hay facturas de base de datos, usamos las cuotas en memoria solo si el fallback está habilitado
  if (invoices.length === 0 && isInMemoryFallbackAllowed()) {
    if (safeResident.isOccupied) {
      invoices = inMemoryInvoicesByUnit[unitId] ?? generateDefaultMonthlyInvoices(unitId, safeResident.currentBalance);
      inMemoryInvoicesByUnit[unitId] = invoices;
    } else {
      invoices = inMemoryInvoicesByUnit[unitId] ?? [];
    }
  }

  return {
    ...safeResident,
    invoices,
  };
}

export type UpdateResidentInput = {
  unitId: string;
  residentId?: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  currentBalance: string;
  solvencyStatus: 'SOLVENT' | 'DELINQUENT';
  occupantType?: 'RESIDENT_OWNER' | 'RESIDENT_TENANT';
};

export async function updateResidentAndUnit(
  input: UpdateResidentInput
): Promise<{ ok: boolean; message: string }> {
  try {
    const context = await requireFinanceAdminContext(true);
    const [targetUnit] = await db
      .select({ clusterId: units.clusterId })
      .from(units)
      .where(eq(units.id, input.unitId))
      .limit(1);
    if (context.role !== 'SUPERUSER' && targetUnit && targetUnit.clusterId !== context.clusterId) {
      return { ok: false, message: 'No estás autorizado para modificar viviendas de otro clúster.' };
    }
    if (input.residentId) {
      const [residentScope] = await db
        .select({ id: userAssignments.id })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.userId, input.residentId),
            eq(userAssignments.unitId, input.unitId)
          )
        )
        .limit(1);
      if (!residentScope) {
        return { ok: false, message: 'El residente especificado no pertenece a esta vivienda.' };
      }
    }

    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const email = input.email.trim().toLowerCase();
    const phone = input.phone.trim();
    const balanceNum = parseFloat(input.currentBalance) || 0;
    const formattedBalance = balanceNum.toFixed(2);
    const solvency = balanceNum <= 0 ? 'SOLVENT' : input.solvencyStatus;
    const isNowOccupied = Boolean(firstName && firstName !== 'Sin habitante');

    // Actualizar en memoria el respaldo si el fallback está habilitado
    if (isInMemoryFallbackAllowed()) {
      const existingIndex = inMemoryFallbackResidents.findIndex((item) => item.unitId === input.unitId);
      if (existingIndex >= 0) {
        inMemoryFallbackResidents[existingIndex] = {
          ...inMemoryFallbackResidents[existingIndex],
          firstName: firstName || 'Sin habitante',
          lastName: lastName || 'registrado',
          phone,
          email,
          currentBalance: formattedBalance,
          solvencyStatus: solvency,
          occupantType: input.occupantType ?? inMemoryFallbackResidents[existingIndex].occupantType,
          isOccupied: isNowOccupied,
        };
      } else {
        inMemoryFallbackResidents.push({
          unitId: input.unitId,
          unitNumber: 'Casa',
          clusterId: '10000000-0000-4000-8000-000000000003',
          clusterName: 'Senderos Mz 18 Lt 1',
          firstName: firstName || 'Sin habitante',
          lastName: lastName || 'registrado',
          phone,
          email,
          currentBalance: formattedBalance,
          solvencyStatus: solvency,
          occupantType: input.occupantType ?? 'RESIDENT_OWNER',
          pendingInvoicesCount: 0,
          isOccupied: isNowOccupied,
        });
      }

      if (isNowOccupied && (!inMemoryInvoicesByUnit[input.unitId] || inMemoryInvoicesByUnit[input.unitId].length === 0)) {
        inMemoryInvoicesByUnit[input.unitId] = generateDefaultMonthlyInvoices(input.unitId, formattedBalance);
      }
    }

    // Intentar persistir en PostgreSQL si la base está accesible
    try {
      await db
        .update(units)
        .set({
          currentBalance: formattedBalance,
          solvencyStatus: solvency,
        })
        .where(
          context.role === 'SUPERUSER'
            ? eq(units.id, input.unitId)
            : and(eq(units.id, input.unitId), eq(units.clusterId, context.clusterId))
        );

      if (input.residentId) {
        await db
          .update(users)
          .set({
            firstName,
            lastName,
            email,
            phone: phone || null,
          })
          .where(eq(users.id, input.residentId));
      }
    } catch (dbErr) {
      if (!isInMemoryFallbackAllowed()) throw dbErr;
      console.warn('Advertencia DB al guardar cambios de residente (guardado en memoria):', dbErr);
    }

    revalidatePath('/admin');
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${input.unitId}`);
    revalidatePath('/admin/finanzas');
    revalidatePath('/residente');

    return {
      ok: true,
      message: `Información de la vivienda actualizada correctamente.`,
    };
  } catch (error) {
    console.error('updateUnitResidentAction', error);
    return {
      ok: false,
      message: sanitizeClientError(error, 'No fue posible actualizar la información.'),
    };
  }
}

export type PayInvoiceInput = {
  unitId: string;
  invoiceId: string;
  paymentMethod: 'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'DEPOSITO' | 'AJUSTE' | 'OTRO';
  referenceFolio?: string;
  notes?: string;
};

export async function payInvoiceAction(
  input: PayInvoiceInput
): Promise<{ ok: boolean; message: string; receiptFolio?: string }> {
  try {
    const context = await requireFinanceAdminContext(true);

    const isElectronicOrBank = ['TRANSFERENCIA', 'DEPOSITO', 'TARJETA'].includes(input.paymentMethod);
    const rawReference = input.referenceFolio?.trim() || '';
    if (isElectronicOrBank && !rawReference) {
      const fieldDesc =
        input.paymentMethod === 'TRANSFERENCIA'
          ? 'la clave de rastreo / referencia SPEI'
          : input.paymentMethod === 'DEPOSITO'
          ? 'el folio del comprobante / movimiento de depósito'
          : 'el código de autorización de la terminal';
      return { ok: false, message: `Para pagos con ${input.paymentMethod}, es obligatorio ingresar ${fieldDesc}.` };
    }
    const cleanReference = isElectronicOrBank ? rawReference : (input.paymentMethod === 'OTRO' ? rawReference || null : null);

    let emittedFolio = '';

    // 1. Persistir en DB de forma transaccional y robusta
    try {
      const [invoiceRow] = await db
        .select()
        .from(maintenanceInvoices)
        .where(eq(maintenanceInvoices.id, input.invoiceId))
        .limit(1);

      const [unitRow] = await db
        .select()
        .from(units)
        .where(eq(units.id, input.unitId))
        .limit(1);

      if (unitRow && context.role !== 'SUPERUSER' && unitRow.clusterId !== context.clusterId) {
        return { ok: false, message: 'No estás autorizado para registrar pagos de otro clúster.' };
      }
      if (!unitRow || !invoiceRow || invoiceRow.unitId !== unitRow.id) {
        return { ok: false, message: 'La factura no pertenece a la vivienda especificada.' };
      }

      if (invoiceRow && unitRow) {
        const clusterId = unitRow.clusterId || context.clusterId;
        const result = await db.transaction(async (tx) => {
          return await processPaymentInDb(tx, {
            invoiceId: invoiceRow.id,
            unitId: unitRow.id,
            clusterId,
            adminId: context.userId,
            amount: invoiceRow.amount,
            paymentMethod: input.paymentMethod,
            referenceFolio: cleanReference,
            reason: input.notes?.trim() || 'Cobro registrado desde padrón de residentes',
            conceptOverride: invoiceRow.concept,
          });
        });
        emittedFolio = result.receiptFolio;
      }
    } catch (dbErr) {
      if (!isInMemoryFallbackAllowed()) throw dbErr;
      console.warn('Advertencia DB al registrar pago transaccional:', dbErr);
    }

    if (!emittedFolio) {
      const year = new Date().getUTCFullYear();
      const randomFolioSuffix = Math.floor(1000 + Math.random() * 9000);
      emittedFolio = `REC-S18-${year}-${randomFolioSuffix}`;
    }

    const paidAt = new Date().toISOString().slice(0, 10);

    // 2. Actualizar en memoria si el fallback en memoria está habilitado
    if (isInMemoryFallbackAllowed()) {
      const unitInvoices = inMemoryInvoicesByUnit[input.unitId] ?? [];
      inMemoryInvoicesByUnit[input.unitId] = unitInvoices.map((inv) => {
        if (inv.id === input.invoiceId) {
          return {
            ...inv,
            status: 'PAID' as const,
            paidAt,
            paymentMethod: input.paymentMethod,
            receiptFolio: emittedFolio,
          };
        }
        return inv;
      });

      // Recalcular saldo y solvencia de la unidad
      inMemoryFallbackResidents = inMemoryFallbackResidents.map((unit) => {
        if (unit.unitId === input.unitId) {
          const remainingInvoices = inMemoryInvoicesByUnit[input.unitId]?.filter(
            (inv) => inv.status === 'OVERDUE'
          ) ?? [];
          const newBalance = remainingInvoices.reduce((sum, inv) => sum + (parseFloat(inv.amount) || 0), 0);
          return {
            ...unit,
            currentBalance: newBalance.toFixed(2),
            solvencyStatus: newBalance <= 0 ? 'SOLVENT' : 'DELINQUENT',
            pendingInvoicesCount: remainingInvoices.length,
          };
        }
        return unit;
      });
    }

    revalidatePath('/admin');
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${input.unitId}`);
    revalidatePath('/admin/finanzas');
    revalidatePath('/residente');
    revalidatePath('/residente/finanzas');

    return {
      ok: true,
      message: `Pago registrado con éxito. Recibo emitido: ${emittedFolio}`,
      receiptFolio: emittedFolio,
    };
  } catch (error) {
    console.error('payInvoiceAction', error);
    return {
      ok: false,
      message: sanitizeClientError(error, 'No fue posible registrar el pago.'),
    };
  }
}

export async function revertInvoicePaymentAction(input: {
  unitId: string;
  invoiceId: string;
  reason?: string;
}): Promise<{ ok: boolean; message: string }> {
  try {
    const context = await requireFinanceAdminContext(true);

    const [scopedInvoice] = await db
      .select({
        invoiceId: maintenanceInvoices.id,
        unitId: units.id,
        clusterId: units.clusterId,
        status: maintenanceInvoices.status,
        amount: maintenanceInvoices.amount,
        dueDate: maintenanceInvoices.dueDate,
        concept: maintenanceInvoices.concept,
        graceDays: clusters.graceDays,
      })
      .from(maintenanceInvoices)
      .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
      .innerJoin(clusters, eq(clusters.id, units.clusterId))
      .where(
        and(
          eq(maintenanceInvoices.id, input.invoiceId),
          eq(maintenanceInvoices.unitId, input.unitId),
          context.role === 'SUPERUSER' ? sql`true` : eq(units.clusterId, context.clusterId)
        )
      )
      .limit(1);

    if (!scopedInvoice) {
      return {
        ok: false,
        message: 'No estás autorizado para revertir pagos de esta vivienda o la cuota no pertenece a tu clúster.',
      };
    }

    if (scopedInvoice.status !== 'PAID') {
      return {
        ok: false,
        message: 'Solo se pueden revertir cuotas en estado pagado.',
      };
    }

    const trimmedReason = input.reason?.trim();
    const reversalReason =
      trimmedReason && trimmedReason.length >= 5
        ? trimmedReason
        : 'Reversión de pago de cuota por administración';

    const { todayStr } = getMexicoCurrentDateParts();
    const overdueCutoffStr = getClusterOverdueCutoffDateStr(todayStr, scopedInvoice.graceDays);
    const invoiceDueDateStr =
      typeof scopedInvoice.dueDate === 'string'
        ? scopedInvoice.dueDate
        : (scopedInvoice.dueDate as Date).toISOString().slice(0, 10);
    const newInvoiceStatus: 'PENDING' | 'OVERDUE' =
      invoiceDueDateStr < overdueCutoffStr ? 'OVERDUE' : 'PENDING';

    if (isInMemoryFallbackAllowed()) {
      const unitInvoices = inMemoryInvoicesByUnit[input.unitId] ?? [];
      inMemoryInvoicesByUnit[input.unitId] = unitInvoices.map((inv) => {
        if (inv.id === input.invoiceId) {
          return {
            ...inv,
            status: newInvoiceStatus,
            paidAt: undefined,
            paymentMethod: undefined,
            receiptFolio: undefined,
          };
        }
        return inv;
      });

      // Recalcular saldo de la unidad
      inMemoryFallbackResidents = inMemoryFallbackResidents.map((unit) => {
        if (unit.unitId === input.unitId) {
          const remainingInvoices =
            inMemoryInvoicesByUnit[input.unitId]?.filter(
              (inv) => inv.status === 'OVERDUE' || inv.status === 'PENDING'
            ) ?? [];
          const newBalance = remainingInvoices.reduce(
            (sum, inv) => sum + (parseFloat(inv.amount) || 0),
            0
          );
          const hasOverdueInvoices = remainingInvoices.some(
            (inv) => inv.status === 'OVERDUE' || (inv.dueDate && inv.dueDate < overdueCutoffStr)
          );
          return {
            ...unit,
            currentBalance: newBalance.toFixed(2),
            solvencyStatus: hasOverdueInvoices ? 'DELINQUENT' : 'SOLVENT',
            pendingInvoicesCount: remainingInvoices.length,
          };
        }
        return unit;
      });
    }

    try {
      await db.transaction(async (tx) => {
        // Concurrencia: bloquear la cuota para evitar doble reversión simultánea
        const [lockedInvoice] = await tx
          .select({
            id: maintenanceInvoices.id,
            status: maintenanceInvoices.status,
            amount: maintenanceInvoices.amount,
          })
          .from(maintenanceInvoices)
          .where(
            and(
              eq(maintenanceInvoices.id, scopedInvoice.invoiceId),
              eq(maintenanceInvoices.unitId, scopedInvoice.unitId)
            )
          )
          .for('update')
          .limit(1);

        if (!lockedInvoice || lockedInvoice.status !== 'PAID') {
          throw new Error('La cuota no se encuentra en estado pagado.');
        }

        // Obtener y bloquear el recibo emitido para extraer su folio
        const [receiptRow] = await tx
          .select({
            id: paymentReceipts.id,
            receiptFolio: paymentReceipts.receiptFolio,
            amountPaid: paymentReceipts.amountPaid,
          })
          .from(paymentReceipts)
          .where(
            and(
              eq(paymentReceipts.invoiceId, scopedInvoice.invoiceId),
              eq(paymentReceipts.clusterId, scopedInvoice.clusterId)
            )
          )
          .for('update')
          .limit(1);

        const originalFolio =
          receiptRow?.receiptFolio ||
          `REC-REV-${scopedInvoice.invoiceId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
        const reversalFolio = `${originalFolio.replace(/-REV$/, '')}-REV`;

        // 1. Eliminar recibo emitido acotando por clusterId e invoiceId
        await tx
          .delete(paymentReceipts)
          .where(
            and(
              eq(paymentReceipts.invoiceId, scopedInvoice.invoiceId),
              eq(paymentReceipts.clusterId, scopedInvoice.clusterId)
            )
          );

        // 2. Revertir estado de la factura (PENDING u OVERDUE según dueDate + graceDays)
        await tx
          .update(maintenanceInvoices)
          .set({ status: newInvoiceStatus })
          .where(
            and(
              eq(maintenanceInvoices.id, scopedInvoice.invoiceId),
              eq(maintenanceInvoices.unitId, scopedInvoice.unitId)
            )
          );

        // 3. Sincronizar payment_proofs asociados: cambiar APPROVED, PRE_CONCILIATED, PENDING_REVIEW a REJECTED
        await tx
          .update(paymentProofs)
          .set({
            status: 'REJECTED',
            adminNotes: `Pago revertido por administración: ${reversalReason}`,
          })
          .where(
            and(
              eq(paymentProofs.invoiceId, scopedInvoice.invoiceId),
              inArray(paymentProofs.status, ['APPROVED', 'PRE_CONCILIATED', 'PENDING_REVIEW'])
            )
          );

        // 4. Asentar registro en la bitácora financiera inmutable con sufijo -REV
        await tx.insert(financialAuditLogs).values({
          clusterId: scopedInvoice.clusterId,
          unitId: scopedInvoice.unitId,
          invoiceId: scopedInvoice.invoiceId,
          performedByAdminId: context.userId,
          actionType: 'PAYMENT_REVERSAL',
          previousStatus: 'PAID',
          newStatus: newInvoiceStatus,
          amount: scopedInvoice.amount,
          paymentMethod: 'TRANSFERENCIA',
          referenceFolio: originalFolio,
          reason: reversalReason,
          receiptFolio: reversalFolio,
        });

        // 5. Recalcular saldo y solvencia de la vivienda con reglas canónicas
        const [balanceRow] = await tx
          .select({
            balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)`,
            overdueCount: sql<number>`count(case when ${maintenanceInvoices.status} = 'OVERDUE' or (${maintenanceInvoices.status} = 'PENDING' and ${maintenanceInvoices.dueDate}::text < ${overdueCutoffStr}) then 1 end)::int`,
          })
          .from(maintenanceInvoices)
          .where(eq(maintenanceInvoices.unitId, scopedInvoice.unitId));

        const balance = Number(balanceRow?.balance ?? 0).toFixed(2);
        const hasOverdue = Number(balanceRow?.overdueCount ?? 0) > 0;
        await tx
          .update(units)
          .set({
            currentBalance: balance,
            solvencyStatus: hasOverdue ? 'DELINQUENT' : 'SOLVENT',
          })
          .where(
            and(
              eq(units.id, scopedInvoice.unitId),
              eq(units.clusterId, scopedInvoice.clusterId)
            )
          );
      });
    } catch (dbErr) {
      if (!isInMemoryFallbackAllowed()) throw dbErr;
      console.warn('Advertencia DB al revertir pago:', dbErr);
    }

    revalidatePath('/admin');
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${input.unitId}`);
    revalidatePath('/admin/finanzas');
    revalidatePath('/residente');
    revalidatePath('/residente/finanzas');

    // Notificar a los residentes de la vivienda por Push
    try {
      const assignees = await db
        .select({ userId: userAssignments.userId })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.unitId, scopedInvoice.unitId),
            inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
          )
        );
      for (const a of assignees) {
        void sendPushToUser(a.userId, {
          title: 'Pago revertido',
          message: `El pago de tu cuota fue revertido: ${reversalReason}. Puedes subir un nuevo comprobante.`,
          category: 'FINANCE',
          actionUrl: '/residente/finanzas',
          tag: `reversal-${scopedInvoice.invoiceId}-${Date.now()}`,
        });
      }
    } catch (pushErr) {
      console.warn('Advertencia push en reversión:', pushErr);
    }

    return {
      ok: true,
      message: `El pago ha sido revertido a estado ${newInvoiceStatus === 'OVERDUE' ? 'vencido' : 'pendiente'}.`,
    };
  } catch (error) {
    console.error('revertInvoicePaymentAction', error);
    return {
      ok: false,
      message: sanitizeClientError(error, 'No fue posible revertir el pago.'),
    };
  }
}

export type ClusterSettings = {
  clusterId?: string;
  totalHousesInCluster: number;
  maintenanceFee: string;
  dueDay: number;
  graceDays?: number;
  clusterName: string;
  developmentName: string;
  adminPhone?: string;
  guardPhone?: string;
  // Perfil emisor de comprobantes y recibos
  issuerName?: string;
  managerName?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  receiptPrefix?: string;
};

const defaultClusterSettingsMap: Record<string, ClusterSettings> = {
  '10000000-0000-4000-8000-000000000003': {
    clusterId: '10000000-0000-4000-8000-000000000003',
    totalHousesInCluster: 150,
    maintenanceFee: '850.00',
    dueDay: 10,
    clusterName: 'Senderos Mz 18 Lt 1',
    developmentName: 'Los Héroes Tecámac',
    adminPhone: '55 8765 4321',
    guardPhone: '55 1122 3344',
    issuerName: 'Administración Senderos Mz 18 Lt 1',
    managerName: 'Administración Local Senderos',
    contactEmail: 'administracion@senderos18.com',
    contactPhone: '55 8765 4321',
    address: 'Av. Bosque de los Encinos S/N, Los Héroes Tecámac, Estado de México',
    receiptPrefix: 'REC-S18-',
  },
  '10000000-0000-4000-8000-000000000004': {
    clusterId: '10000000-0000-4000-8000-000000000004',
    totalHousesInCluster: 30,
    maintenanceFee: '850.00',
    dueDay: 10,
    clusterName: 'Senderos Mz 18 Lt 2',
    developmentName: 'Los Héroes Tecámac',
    adminPhone: '55 8765 4321',
    guardPhone: '55 1122 3344',
    issuerName: 'Administración Senderos Mz 18 Lt 2',
    managerName: 'Administración Local Senderos 2',
    contactEmail: 'administracion@senderos18.com',
    contactPhone: '55 8765 4321',
    address: 'Los Héroes Tecámac, Estado de México',
    receiptPrefix: 'REC-S18LT2-',
  },
  '10000000-0000-4000-8000-000000000005': {
    clusterId: '10000000-0000-4000-8000-000000000005',
    totalHousesInCluster: 25,
    maintenanceFee: '850.00',
    dueDay: 10,
    clusterName: 'Senderos Mz 23 Lt 1',
    developmentName: 'Los Héroes Tecámac',
    adminPhone: '55 8765 4321',
    guardPhone: '55 1122 3344',
    issuerName: 'Administración Senderos Mz 23 Lt 1',
    managerName: 'Administración Local Senderos 23',
    contactEmail: 'administracion@senderos23.com',
    contactPhone: '55 8765 4321',
    address: 'Los Héroes Tecámac, Estado de México',
    receiptPrefix: 'REC-S23-',
  },
};

let inMemoryClusterSettingsMap: Record<string, ClusterSettings> = {
  ...defaultClusterSettingsMap,
};

export async function getClusterSettings(clusterId?: string): Promise<ClusterSettings> {
  let targetId = clusterId;
  if (!targetId) {
    try {
      const ctx = await getCurrentClusterContext('admin');
      targetId = ctx.clusterId;
    } catch {
      targetId = '10000000-0000-4000-8000-000000000003';
    }
  }
  targetId = targetId || '10000000-0000-4000-8000-000000000003';

  // Consultar perfil de emisor y parámetros del clúster desde la base de datos
  const billingProfile = await getClusterBillingProfile(targetId);
  let dbClusterRow: {
    name: string;
    maintenanceFee: string;
    dueDayOfMonth: number;
    graceDays: number;
    developmentName: string;
  } | null = null;
  let dbUnitsCount = 0;

  try {
    const [row] = await db
      .select({
        name: clusters.name,
        maintenanceFee: clusters.maintenanceFee,
        dueDayOfMonth: clusters.dueDayOfMonth,
        graceDays: clusters.graceDays,
        developmentName: developments.name,
      })
      .from(clusters)
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .where(eq(clusters.id, targetId))
      .limit(1);
    if (row) dbClusterRow = row;

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(units)
      .where(eq(units.clusterId, targetId));
    dbUnitsCount = Number(countRow?.count ?? 0);
  } catch (err) {
    console.warn('Advertencia DB al consultar parámetros de clusters:', err);
  }

  if (!inMemoryClusterSettingsMap[targetId]) {
    inMemoryClusterSettingsMap[targetId] = {
      clusterId: targetId,
      totalHousesInCluster: dbUnitsCount > 0 ? dbUnitsCount : 150,
      maintenanceFee: dbClusterRow?.maintenanceFee ?? '850.00',
      dueDay: dbClusterRow?.dueDayOfMonth ?? 10,
      graceDays: dbClusterRow?.graceDays ?? 0,
      clusterName:
        dbClusterRow?.name ??
        (targetId === '10000000-0000-4000-8000-000000000004'
          ? 'Senderos Mz 18 Lt 2'
          : targetId === '10000000-0000-4000-8000-000000000005'
          ? 'Senderos Mz 23 Lt 1'
          : 'Senderos Mz 18 Lt 1'),
      developmentName: dbClusterRow?.developmentName ?? 'Los Héroes Tecámac',
      adminPhone: '55 8765 4321',
      guardPhone: '55 1122 3344',
      issuerName: billingProfile.issuerName,
      managerName: billingProfile.managerName,
      contactEmail: billingProfile.email,
      contactPhone: billingProfile.phone,
      address: billingProfile.address,
      receiptPrefix: billingProfile.receiptPrefix,
    };
  }

  const base = inMemoryClusterSettingsMap[targetId];
  const parsedDbFee = Number(dbClusterRow?.maintenanceFee);
  const effectiveFee =
    dbClusterRow && Number.isFinite(parsedDbFee) && parsedDbFee > 0
      ? parsedDbFee.toFixed(2)
      : base.maintenanceFee;
  const effectiveDueDay = dbClusterRow?.dueDayOfMonth ?? base.dueDay ?? 10;
  const effectiveGraceDays = dbClusterRow?.graceDays ?? base.graceDays ?? 0;
  const effectiveTotalHouses = dbUnitsCount > 0 ? dbUnitsCount : base.totalHousesInCluster;

  return {
    ...base,
    totalHousesInCluster: effectiveTotalHouses,
    clusterName: dbClusterRow?.name || base.clusterName,
    developmentName: dbClusterRow?.developmentName || base.developmentName,
    maintenanceFee: effectiveFee,
    dueDay: effectiveDueDay,
    graceDays: effectiveGraceDays,
    issuerName: billingProfile.issuerName || base.issuerName,
    managerName: billingProfile.managerName || base.managerName,
    contactEmail: billingProfile.email || base.contactEmail,
    contactPhone: billingProfile.phone || base.contactPhone,
    address: billingProfile.address || base.address,
    receiptPrefix: billingProfile.receiptPrefix || base.receiptPrefix,
  };
}

export async function updateClusterSettings(
  settings: Partial<ClusterSettings> & { clusterId?: string }
): Promise<{ ok: boolean; message: string }> {
  const context = await requireFinanceAdminContext(true);
  const targetId = context.role === 'LOCAL_ADMIN' ? context.clusterId : (settings.clusterId || context.clusterId);

  const current = await getClusterSettings(targetId);
  inMemoryClusterSettingsMap[targetId] = {
    ...current,
    ...settings,
    clusterId: targetId,
  };

  // Persistir perfil de facturación en base de datos PostgreSQL
  if (
    settings.issuerName ||
    settings.receiptPrefix ||
    settings.contactEmail ||
    settings.contactPhone ||
    settings.address ||
    settings.managerName
  ) {
    try {
      await upsertClusterBillingProfile({
        clusterId: targetId,
        issuerName: settings.issuerName || current.issuerName || `Administración ${current.clusterName}`,
        managerName: settings.managerName || current.managerName,
        email: settings.contactEmail || current.contactEmail,
        phone: settings.contactPhone || current.contactPhone,
        address: settings.address || current.address,
        receiptPrefix: settings.receiptPrefix || current.receiptPrefix || 'REC-S18-',
      });
    } catch (err) {
      console.warn('Advertencia al persistir cluster_billing_profiles en DB:', err);
    }
  }

  // Persistir maintenanceFee, dueDayOfMonth, graceDays y nombre en public.clusters
  try {
    const clusterUpdatePayload: Partial<{
      name: string;
      maintenanceFee: string;
      dueDayOfMonth: number;
      graceDays: number;
    }> = {};

    if (settings.clusterName?.trim()) {
      clusterUpdatePayload.name = settings.clusterName.trim();
    }
    if (settings.maintenanceFee) {
      const feeNum = Number(settings.maintenanceFee);
      if (Number.isFinite(feeNum) && feeNum > 0) {
        clusterUpdatePayload.maintenanceFee = feeNum.toFixed(2);
      }
    }
    if (typeof settings.dueDay === 'number' && Number.isFinite(settings.dueDay)) {
      clusterUpdatePayload.dueDayOfMonth = Math.min(28, Math.max(1, Math.floor(settings.dueDay)));
    }
    if (typeof settings.graceDays === 'number' && Number.isFinite(settings.graceDays)) {
      clusterUpdatePayload.graceDays = Math.min(30, Math.max(0, Math.floor(settings.graceDays)));
    }

    if (Object.keys(clusterUpdatePayload).length > 0) {
      await db
        .update(clusters)
        .set(clusterUpdatePayload)
        .where(eq(clusters.id, targetId));
    }

    if (settings.developmentName?.trim()) {
      const [clusterRow] = await db
        .select({ developmentId: clusters.developmentId })
        .from(clusters)
        .where(eq(clusters.id, targetId))
        .limit(1);
      if (clusterRow?.developmentId) {
        await db
          .update(developments)
          .set({ name: settings.developmentName.trim() })
          .where(eq(developments.id, clusterRow.developmentId));
      }
    }

    // Si se configura un total de viviendas mayor al existente en DB, crear las viviendas faltantes
    if (
      typeof settings.totalHousesInCluster === 'number' &&
      Number.isFinite(settings.totalHousesInCluster) &&
      settings.totalHousesInCluster > 0
    ) {
      const desiredTotal = Math.min(500, Math.floor(settings.totalHousesInCluster));
      const newUnits = Array.from({ length: desiredTotal }, (_, idx) => ({
        clusterId: targetId,
        unitNumber: `Casa ${String(idx + 1).padStart(2, '0')}`,
        solvencyStatus: 'SOLVENT' as const,
        currentBalance: '0.00',
      }));
      await db.insert(units).values(newUnits).onConflictDoNothing();
    }
  } catch (err) {
    console.warn('Advertencia DB al actualizar parámetros financieros en clusters:', err);
  }

  if (settings.clusterName) {
    inMemoryFallbackResidents = inMemoryFallbackResidents.map((r) =>
      r.clusterId === targetId ? { ...r, clusterName: settings.clusterName! } : r
    );
  }

  revalidatePath('/admin/residentes');
  revalidatePath('/admin/configuracion');
  revalidatePath('/admin/finanzas');
  revalidatePath('/admin');
  revalidatePath('/residente');
  revalidatePath('/residente/finanzas');
  revalidatePath('/residente/qr');

  return { ok: true, message: 'Parámetros y perfil de facturación actualizados correctamente.' };
}

export async function getFallbackResidentByUnit(
  unitId: string,
  unitNumber?: string
): Promise<ResidentItem | null> {
  if (!isInMemoryFallbackAllowed()) return null;
  const normalizedNum = unitNumber?.trim().toLowerCase();
  const match = inMemoryFallbackResidents.find(
    (r) => r.unitId === unitId || (normalizedNum ? r.unitNumber.toLowerCase() === normalizedNum : false)
  );
  return match || null;
}
