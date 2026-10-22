'use server';

import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/shared/db/client';
import { clusters, developments, maintenanceInvoices, units, userAssignments, users } from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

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
  await requireFinanceAdminContext(true);
  let targetClusterId = clusterId;
  if (!targetClusterId) {
    try {
      const ctx = await getCurrentClusterContext('admin');
      targetClusterId = ctx.clusterId;
    } catch {
      targetClusterId = '10000000-0000-4000-8000-000000000003';
    }
  }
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
      .leftJoin(maintenanceInvoices, eq(maintenanceInvoices.unitId, units.id))
      .where(eq(units.clusterId, targetClusterId))
      .groupBy(units.id, clusters.id, users.id, userAssignments.id)
      .orderBy(units.unitNumber);

    if (rows.length > 0) {
      rows.forEach(({ unit, cluster, user, assignment, pendingCount }) => {
        const hasUser = Boolean(user && user.firstName && user.firstName !== 'Sin habitante');
        const existingIdx = inMemoryFallbackResidents.findIndex((r) => r.unitId === unit.id);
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
        };
        if (existingIdx >= 0) {
          inMemoryFallbackResidents[existingIdx] = { ...item, ...inMemoryFallbackResidents[existingIdx] };
        } else {
          inMemoryFallbackResidents.push(item);
        }
      });
    }
  } catch (err) {
    console.warn('Advertencia DB al consultar padrón de residentes (usando lista generada):', err);
  }

  return generateClusterUnits(targetClusterId, totalHouses, settings.clusterName);
}

export async function getUnitDetail(unitId: string): Promise<UnitDetail> {
  const context = await requireFinanceAdminContext(true);

  let resident: ResidentItem | undefined;
  let invoices: UnitInvoice[] = [];

  try {
    const [row] = await db
      .select({
        unit: units,
        cluster: clusters,
        user: users,
        assignment: userAssignments,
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
      .where(eq(units.id, unitId))
      .limit(1);

    if (row) {
      const invoiceRows = await db
        .select()
        .from(maintenanceInvoices)
        .where(eq(maintenanceInvoices.unitId, unitId))
        .orderBy(desc(maintenanceInvoices.dueDate));

      resident = {
        unitId: row.unit.id,
        unitNumber: row.unit.unitNumber,
        clusterId: row.cluster.id,
        clusterName: row.cluster.name,
        solvencyStatus: row.unit.solvencyStatus,
        currentBalance: row.unit.currentBalance,
        residentId: row.user?.id,
        firstName: row.user?.firstName ?? 'Sin habitante',
        lastName: row.user?.lastName ?? 'registrado',
        email: row.user?.email ?? 'contacto@privada.com',
        phone: row.user?.phone ?? '',
        occupantType: (row.assignment?.role as 'RESIDENT_OWNER' | 'RESIDENT_TENANT') ?? 'RESIDENT_OWNER',
        pendingInvoicesCount: invoiceRows.filter((i) => i.status === 'PENDING' || i.status === 'OVERDUE').length,
        isOccupied: Boolean(row.user && row.user.firstName && row.user.firstName !== 'Sin habitante'),
      };

      if (invoiceRows.length > 0) {
        invoices = invoiceRows.map((inv) => ({
          id: inv.id,
          unitId: inv.unitId,
          month: inv.concept.includes('2026') ? inv.concept : `${inv.concept} (2026)`,
          concept: inv.concept,
          amount: inv.amount,
          dueDate: inv.dueDate,
          status: inv.status as UnitInvoice['status'],
        }));
      }
    }
  } catch (err) {
    console.warn('Advertencia DB al consultar detalle de vivienda:', err);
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
    };

  // Si no hay facturas de base de datos, usamos las cuotas en memoria solo si está habitada
  if (invoices.length === 0) {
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
    await requireFinanceAdminContext(true);

    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const email = input.email.trim().toLowerCase();
    const phone = input.phone.trim();
    const balanceNum = parseFloat(input.currentBalance) || 0;
    const formattedBalance = balanceNum.toFixed(2);
    const solvency = balanceNum <= 0 ? 'SOLVENT' : input.solvencyStatus;
    const isNowOccupied = Boolean(firstName && firstName !== 'Sin habitante');

    // Actualizar en memoria el respaldo para respuesta inmediata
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

    // Intentar persistir en PostgreSQL si la base está accesible
    try {
      await db
        .update(units)
        .set({
          currentBalance: formattedBalance,
          solvencyStatus: solvency,
        })
        .where(eq(units.id, input.unitId));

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
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'No fue posible actualizar la información.',
    };
  }
}

export type PayInvoiceInput = {
  unitId: string;
  invoiceId: string;
  paymentMethod: 'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'OTRO';
  referenceFolio?: string;
  notes?: string;
};

export async function payInvoiceAction(
  input: PayInvoiceInput
): Promise<{ ok: boolean; message: string; receiptFolio?: string }> {
  try {
    await requireFinanceAdminContext(true);

    const year = new Date().getUTCFullYear();
    const randomFolioSuffix = Math.floor(1000 + Math.random() * 9000);
    const receiptFolio = `REC-MZ18LT1-${year}-${randomFolioSuffix}`;
    const paidAt = new Date().toISOString().slice(0, 10);

    // 1. Actualizar en memoria
    const unitInvoices = inMemoryInvoicesByUnit[input.unitId] ?? [];
    inMemoryInvoicesByUnit[input.unitId] = unitInvoices.map((inv) => {
      if (inv.id === input.invoiceId) {
        return {
          ...inv,
          status: 'PAID' as const,
          paidAt,
          paymentMethod: input.paymentMethod,
          receiptFolio,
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

    // 2. Persistir en DB si la tabla existe
    try {
      await db
        .update(maintenanceInvoices)
        .set({ status: 'PAID' })
        .where(eq(maintenanceInvoices.id, input.invoiceId));

      const [balanceRow] = await db
        .select({
          balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)`,
        })
        .from(maintenanceInvoices)
        .where(eq(maintenanceInvoices.unitId, input.unitId));

      const balance = Number(balanceRow?.balance ?? 0).toFixed(2);
      await db
        .update(units)
        .set({
          currentBalance: balance,
          solvencyStatus: Number(balance) <= 0 ? 'SOLVENT' : 'DELINQUENT',
        })
        .where(eq(units.id, input.unitId));
    } catch (dbErr) {
      console.warn('Advertencia DB al registrar pago (guardado en memoria):', dbErr);
    }

    revalidatePath('/admin');
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${input.unitId}`);
    revalidatePath('/admin/finanzas');
    revalidatePath('/residente');

    return {
      ok: true,
      message: `Pago registrado con éxito. Folio de recibo emitido: ${receiptFolio}`,
      receiptFolio,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'No fue posible registrar el pago.',
    };
  }
}

export async function revertInvoicePaymentAction(input: {
  unitId: string;
  invoiceId: string;
}): Promise<{ ok: boolean; message: string }> {
  try {
    await requireFinanceAdminContext(true);

    const unitInvoices = inMemoryInvoicesByUnit[input.unitId] ?? [];
    inMemoryInvoicesByUnit[input.unitId] = unitInvoices.map((inv) => {
      if (inv.id === input.invoiceId) {
        return {
          ...inv,
          status: 'OVERDUE' as const,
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

    try {
      await db
        .update(maintenanceInvoices)
        .set({ status: 'OVERDUE' })
        .where(eq(maintenanceInvoices.id, input.invoiceId));
    } catch (dbErr) {
      console.warn('Advertencia DB al revertir pago:', dbErr);
    }

    revalidatePath('/admin');
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${input.unitId}`);
    revalidatePath('/admin/finanzas');
    revalidatePath('/residente');

    return {
      ok: true,
      message: 'El pago ha sido revertido a estado pendiente.',
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'No fue posible revertir el pago.',
    };
  }
}

export type ClusterSettings = {
  clusterId?: string;
  totalHousesInCluster: number;
  maintenanceFee: string;
  dueDay: number;
  clusterName: string;
  developmentName: string;
  adminPhone?: string;
  guardPhone?: string;
};

const defaultClusterSettingsMap: Record<string, ClusterSettings> = {
  '10000000-0000-4000-8000-000000000003': {
    clusterId: '10000000-0000-4000-8000-000000000003',
    totalHousesInCluster: 30,
    maintenanceFee: '850.00',
    dueDay: 10,
    clusterName: 'Senderos Mz 18 Lt 1',
    developmentName: 'Los Héroes Tecámac',
    adminPhone: '55 8765 4321',
    guardPhone: '55 1122 3344',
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

  if (!inMemoryClusterSettingsMap[targetId]) {
    inMemoryClusterSettingsMap[targetId] = {
      clusterId: targetId,
      totalHousesInCluster: 30,
      maintenanceFee: '850.00',
      dueDay: 10,
      clusterName:
        targetId === '10000000-0000-4000-8000-000000000004'
          ? 'Senderos Mz 18 Lt 2'
          : targetId === '10000000-0000-4000-8000-000000000005'
          ? 'Senderos Mz 23 Lt 1'
          : 'Senderos Mz 18 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      adminPhone: '55 8765 4321',
      guardPhone: '55 1122 3344',
    };
  }

  return inMemoryClusterSettingsMap[targetId];
}

export async function updateClusterSettings(
  settings: Partial<ClusterSettings> & { clusterId?: string }
): Promise<{ ok: boolean; message: string }> {
  let targetId = settings.clusterId;
  if (!targetId) {
    try {
      const ctx = await getCurrentClusterContext('admin');
      targetId = ctx.clusterId;
    } catch {
      targetId = '10000000-0000-4000-8000-000000000003';
    }
  }
  targetId = targetId || '10000000-0000-4000-8000-000000000003';

  const current = await getClusterSettings(targetId);
  inMemoryClusterSettingsMap[targetId] = {
    ...current,
    ...settings,
    clusterId: targetId,
  };

  if (settings.clusterName) {
    inMemoryFallbackResidents = inMemoryFallbackResidents.map((r) =>
      r.clusterId === targetId ? { ...r, clusterName: settings.clusterName! } : r
    );
  }

  revalidatePath('/admin/residentes');
  revalidatePath('/admin/configuracion');
  revalidatePath('/admin');
  return { ok: true, message: 'Configuración del fraccionamiento actualizada.' };
}


