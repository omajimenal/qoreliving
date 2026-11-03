import { createHash } from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import {
  clusterBillingProfiles,
  clusters,
  developments,
  financialAuditLogs,
  maintenanceInvoices,
  paymentReceipts,
  tenants,
  units,
  userAssignments,
  users,
  type IssuerSnapshot,
  type PayerSnapshot,
} from '@/shared/db/schema';
import { sendPaymentReceiptEmail } from '@/modules/email';
import { getFallbackResidentByUnit } from '@/modules/residents/actions';

export function normalizeClusterCode(clusterName: string): string {
  const match = /mz\s*(\d+)\s*lt\s*(\d+)/i.exec(clusterName);
  if (match) {
    return `S${match[1]}`;
  }
  return clusterName.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 10);
}

export async function getClusterBillingProfile(clusterId: string): Promise<IssuerSnapshot> {
  try {
    const [profile] = await db
      .select()
      .from(clusterBillingProfiles)
      .where(eq(clusterBillingProfiles.clusterId, clusterId))
      .limit(1);

    // Consultar jerarquía territorial y datos de la empresa / razón social
    const [clusterRow] = await db
      .select({
        cluster: clusters,
        development: developments,
        tenant: tenants,
      })
      .from(clusters)
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .innerJoin(tenants, eq(tenants.id, developments.tenantId))
      .where(eq(clusters.id, clusterId))
      .limit(1);

    const businessName = clusterRow?.tenant.legalName || clusterRow?.tenant.tradeName || 'SADASI S.A. de C.V.';
    const rfc = clusterRow?.tenant.taxId || 'SAD850101XYZ';
    const fallbackAddress = clusterRow
      ? `${clusterRow.development.name}, ${clusterRow.development.locationCity}, ${clusterRow.development.locationState}`
      : 'Bosques de Chapultepec Mz 18 Lt 1, Los Héroes Tecámac, Estado de México';

    if (profile) {
      let prefix = (profile.receiptPrefix || 'REC-S18-').trim().toUpperCase();
      if (!prefix.endsWith('-')) prefix += '-';
      return {
        issuerName: profile.issuerName,
        businessName,
        managerName: profile.managerName || 'Administración Condominal',
        email: profile.email || 'contacto@notificaciones.qoreliving.xyz',
        phone: profile.phone || '55 8765 4321',
        address: profile.address || fallbackAddress,
        rfc,
        receiptPrefix: prefix,
      };
    }

    if (clusterRow) {
      const code = normalizeClusterCode(clusterRow.cluster.name);
      return {
        issuerName: `Administración ${clusterRow.cluster.name}`,
        businessName,
        managerName: 'Administración Local',
        email: 'administracion@notificaciones.qoreliving.xyz',
        phone: '55 8765 4321',
        address: fallbackAddress,
        rfc,
        receiptPrefix: `REC-${code}-`,
      };
    }
  } catch (err) {
    console.warn('Advertencia DB al consultar billing profile:', err);
  }

  return {
    issuerName: 'Administración Condominal QoreLiving',
    businessName: 'SADASI S.A. de C.V.',
    managerName: 'Administración General',
    email: 'administracion@notificaciones.qoreliving.xyz',
    phone: '55 8765 4321',
    address: 'Bosques de Chapultepec Mz 18 Lt 1, Los Héroes Tecámac, Estado de México',
    rfc: 'SAD850101XYZ',
    receiptPrefix: 'REC-S18-',
  };
}

export async function upsertClusterBillingProfile(data: {
  clusterId: string;
  issuerName: string;
  managerName?: string;
  email?: string;
  phone?: string;
  address?: string;
  receiptPrefix: string;
}): Promise<void> {
  let prefix = data.receiptPrefix.trim().toUpperCase();
  if (!prefix.endsWith('-')) prefix += '-';

  await db
    .insert(clusterBillingProfiles)
    .values({
      clusterId: data.clusterId,
      issuerName: data.issuerName.trim(),
      managerName: data.managerName?.trim() || null,
      email: data.email?.trim() || null,
      phone: data.phone?.trim() || null,
      address: data.address?.trim() || null,
      receiptPrefix: prefix,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: clusterBillingProfiles.clusterId,
      set: {
        issuerName: data.issuerName.trim(),
        managerName: data.managerName?.trim() || null,
        email: data.email?.trim() || null,
        phone: data.phone?.trim() || null,
        address: data.address?.trim() || null,
        receiptPrefix: prefix,
        updatedAt: new Date(),
      },
    });
}

export async function generateSequentialFolio(
  tx: any,
  clusterId: string,
  prefix: string
): Promise<string> {
  const year = new Date().getUTCFullYear();
  let cleanPrefix = prefix.trim().toUpperCase();
  if (!cleanPrefix.endsWith('-')) cleanPrefix += '-';
  const fullPrefix = `${cleanPrefix}${year}-`;

  const [countRow] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(paymentReceipts)
    .where(sql`${paymentReceipts.receiptFolio} like ${`${fullPrefix}%`}`);

  let nextSequence = Number(countRow?.count ?? 0) + 1;
  let candidateFolio = `${fullPrefix}${String(nextSequence).padStart(6, '0')}`;

  // Comprobar colisión por si hay folios previos
  while (true) {
    const [existing] = await tx
      .select({ id: paymentReceipts.id })
      .from(paymentReceipts)
      .where(eq(paymentReceipts.receiptFolio, candidateFolio))
      .limit(1);

    if (!existing) break;
    nextSequence += 1;
    candidateFolio = `${fullPrefix}${String(nextSequence).padStart(6, '0')}`;
  }

  return candidateFolio;
}

export type RecordPaymentTransactionOptions = {
  invoiceId: string;
  unitId: string;
  clusterId: string;
  adminId: string;
  amount: string;
  paymentMethod: 'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'OTRO';
  referenceFolio?: string | null;
  reason: string;
  conceptOverride?: string;
};

export async function processPaymentInDb(
  tx: any,
  options: RecordPaymentTransactionOptions
): Promise<{ receiptFolio: string; verificationHash: string }> {
  const [unit] = await tx
    .select()
    .from(units)
    .where(and(eq(units.id, options.unitId), eq(units.clusterId, options.clusterId)))
    .for('update')
    .limit(1);

  if (!unit) throw new Error('Vivienda no encontrada o no pertenece al clúster.');

  let [invoice] = await tx
    .select()
    .from(maintenanceInvoices)
    .where(eq(maintenanceInvoices.id, options.invoiceId))
    .for('update')
    .limit(1);

  if (!invoice) throw new Error('Cuota no encontrada en el sistema.');
  if (invoice.status === 'PAID') throw new Error('Esta cuota ya se encuentra liquidada.');
  if (invoice.status === 'CANCELLED') throw new Error('No se puede cobrar una cuota cancelada.');

  const previousStatus = invoice.status;
  await tx
    .update(maintenanceInvoices)
    .set({ status: 'PAID' })
    .where(eq(maintenanceInvoices.id, invoice.id));

  // Obtener perfil emisor configurable
  // 1. Obtener perfil emisor congelado
  const issuerSnapshot = await getClusterBillingProfile(options.clusterId);
  const receiptFolio = await generateSequentialFolio(
    tx,
    options.clusterId,
    issuerSnapshot.receiptPrefix || 'REC-S18-'
  );

  // 2. Buscar titular residente asignado a la vivienda en este instante
  const [residentAssignment] = await tx
    .select({
      userId: userAssignments.userId,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
      phone: users.phone,
    })
    .from(userAssignments)
    .innerJoin(users, eq(users.id, userAssignments.userId))
    .where(
      and(
        eq(userAssignments.unitId, unit.id),
        inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
      )
    )
    .limit(1);

  let payerFullName = residentAssignment
    ? `${residentAssignment.firstName} ${residentAssignment.lastName}`.trim()
    : '';

  const fallbackResident = await getFallbackResidentByUnit(unit.id, unit.unitNumber);
  if (
    (!payerFullName ||
      /^residente\s+casa\s+\d+$/i.test(payerFullName) ||
      payerFullName === 'Sin habitante registrado') &&
    fallbackResident &&
    fallbackResident.firstName &&
    fallbackResident.firstName !== 'Sin habitante'
  ) {
    payerFullName = `${fallbackResident.firstName} ${fallbackResident.lastName}`.trim();
  }

  if (!payerFullName) {
    payerFullName = 'Propietario / Residente Registrado';
  }

  // Snapshot inmutable del pagador
  const payerSnapshot: PayerSnapshot = {
    fullName: payerFullName,
    unitNumber: unit.unitNumber,
    unitId: unit.id,
    userId: residentAssignment?.userId || fallbackResident?.residentId || null,
    email: residentAssignment?.email || fallbackResident?.email || null,
    phone: residentAssignment?.phone || fallbackResident?.phone || null,
  };

  // 3. Sellar criptográficamente todos los datos congelados del recibo con SHA-256
  const verificationHash = createHash('sha256')
    .update(
      `${receiptFolio}:${invoice.id}:${options.amount}:${unit.id}:${options.adminId}:${payerSnapshot.fullName}:${payerSnapshot.unitNumber}:${issuerSnapshot.issuerName}:${issuerSnapshot.businessName || ''}:${issuerSnapshot.address || ''}:${issuerSnapshot.rfc || ''}`
    )
    .digest('hex');

  const concept = options.conceptOverride || invoice.concept;

  // 4. Insertar recibo formal inmutable en payment_receipts
  await tx.insert(paymentReceipts).values({
    invoiceId: invoice.id,
    issuedByAdmin: options.adminId,
    receiptFolio,
    amountPaid: options.amount,
    pdfUrl: null,
    verificationHash,
    clusterId: options.clusterId,
    unitId: unit.id,
    userId: payerSnapshot.userId || null,
    paymentMethod: options.paymentMethod,
    concept,
    issuerSnapshot,
    payerSnapshot,
  });

  // Recalcular saldo deudor y solvencia
  const [balanceRow] = await tx
    .select({
      balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)`,
    })
    .from(maintenanceInvoices)
    .where(eq(maintenanceInvoices.unitId, unit.id));

  const balance = Number(balanceRow?.balance ?? 0).toFixed(2);
  await tx
    .update(units)
    .set({
      currentBalance: balance,
      solvencyStatus: Number(balance) <= 0 ? 'SOLVENT' : 'DELINQUENT',
    })
    .where(eq(units.id, unit.id));

  // Registrar auditoría financiera
  await tx.insert(financialAuditLogs).values({
    clusterId: options.clusterId,
    unitId: unit.id,
    invoiceId: invoice.id,
    performedByAdminId: options.adminId,
    actionType: 'MANUAL_PAYMENT_OVERRIDE',
    previousStatus,
    newStatus: 'PAID',
    amount: options.amount,
    paymentMethod: options.paymentMethod,
    referenceFolio: options.referenceFolio?.trim() || null,
    reason: options.reason,
    receiptFolio,
  });

  // Despachar comprobante de pago foliado por correo en segundo plano
  const recipientEmail = payerSnapshot.email;
  if (recipientEmail) {
    void sendPaymentReceiptEmail({
      to: recipientEmail,
      name: payerSnapshot.fullName,
      unitAddress: payerSnapshot.unitNumber,
      receiptFolio,
      amount: options.amount,
      paymentMethod: options.paymentMethod,
      paymentDate: new Date().toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      concept,
      issuerName: issuerSnapshot.issuerName,
      verificationHash,
    });
  }

  return { receiptFolio, verificationHash };
}

const SPANISH_MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const DEFAULT_CLUSTER_MAINTENANCE_FEE = '850.00';

/**
 * Inicialización perezosa (lazy check) de la cuota ordinaria del mes en curso para una vivienda.
 * - Si no existe una cuota con vencimiento en el mes actual (`YYYY-MM`), crea:
 *   * Concepto: "Cuota de Mantenimiento - <Mes> <Año>" (ej. "Cuota de Mantenimiento - Noviembre 2026")
 *   * Fecha de vencimiento: día 10 del mes (`YYYY-MM-10`)
 *   * Monto: `clusters.maintenanceFee` (fallback `850.00`)
 *   * Estatus: `'PENDING'` (o `'OVERDUE'` si la fecha actual ya superó el día 10)
 * - Recalcula `units.currentBalance` con el total de cuotas `PENDING` y `OVERDUE`.
 */
export async function ensureCurrentMonthInvoiceForUnit(
  unitId: string,
  clusterId: string,
  referenceDate: Date = new Date()
): Promise<void> {
  if (!unitId || !clusterId) return;

  try {
    // Obtener año, mes y día en zona horaria de México
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Mexico_City',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(referenceDate);
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? referenceDate.getFullYear());
    const monthNum = Number(
      parts.find((p) => p.type === 'month')?.value ?? referenceDate.getMonth() + 1
    );
    const dayNum = Number(parts.find((p) => p.type === 'day')?.value ?? referenceDate.getDate());

    const monthPad = String(monthNum).padStart(2, '0');
    const yearMonthPrefix = `${year}-${monthPad}`;
    const dueDate = `${yearMonthPrefix}-10`;
    const monthName = SPANISH_MONTH_NAMES[monthNum - 1] ?? 'Mes';
    const concept = `Cuota de Mantenimiento - ${monthName} ${year}`;
    const initialStatus: 'PENDING' | 'OVERDUE' = dayNum > 10 ? 'OVERDUE' : 'PENDING';

    await db.transaction(async (tx) => {
      const [unitRow] = await tx
        .select({
          unit: units,
          clusterFee: clusters.maintenanceFee,
        })
        .from(units)
        .innerJoin(clusters, eq(clusters.id, units.clusterId))
        .where(and(eq(units.id, unitId), eq(units.clusterId, clusterId)))
        .limit(1);

      if (!unitRow) return;

      // Verificar si ya existe cuota del mes en curso (por prefijo de vencimiento YYYY-MM o por concepto)
      const [existing] = await tx
        .select({ id: maintenanceInvoices.id })
        .from(maintenanceInvoices)
        .where(
          and(
            eq(maintenanceInvoices.unitId, unitId),
            sql`(${maintenanceInvoices.dueDate}::text like ${`${yearMonthPrefix}-%`} or ${maintenanceInvoices.concept} = ${concept})`
          )
        )
        .limit(1);

      if (!existing) {
        const parsedClusterFee = Number(unitRow.clusterFee);
        const amount =
          Number.isFinite(parsedClusterFee) && parsedClusterFee > 0
            ? parsedClusterFee.toFixed(2)
            : DEFAULT_CLUSTER_MAINTENANCE_FEE;

        await tx
          .insert(maintenanceInvoices)
          .values({
            unitId,
            concept,
            amount,
            dueDate,
            status: initialStatus,
          })
          .onConflictDoNothing({
            target: [maintenanceInvoices.unitId, maintenanceInvoices.concept],
          });
      }

      // Sincronizar el saldo pendiente y solvencia de la vivienda con sus cuotas reales
      const [totals] = await tx
        .select({
          pendingAndOverdue: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)`,
          overdueCount: sql<number>`count(case when ${maintenanceInvoices.status} = 'OVERDUE' then 1 end)::int`,
        })
        .from(maintenanceInvoices)
        .where(eq(maintenanceInvoices.unitId, unitId));

      const nextBalance = Number(totals?.pendingAndOverdue ?? 0).toFixed(2);
      const hasOverdue = Number(totals?.overdueCount ?? 0) > 0;
      const nextSolvency: 'SOLVENT' | 'DELINQUENT' = hasOverdue ? 'DELINQUENT' : 'SOLVENT';

      if (
        unitRow.unit.currentBalance !== nextBalance ||
        unitRow.unit.solvencyStatus !== nextSolvency
      ) {
        await tx
          .update(units)
          .set({
            currentBalance: nextBalance,
            solvencyStatus: nextSolvency,
          })
          .where(eq(units.id, unitId));
      }
    });
  } catch (err) {
    console.warn('Advertencia al asegurar cuota mensual de la vivienda:', err);
  }
}
