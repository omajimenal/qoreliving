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
} from '@/shared/db/schema';
import { sendPaymentReceiptEmail } from '@/modules/email';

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

    if (profile) {
      let prefix = (profile.receiptPrefix || 'REC-S18-').trim().toUpperCase();
      if (!prefix.endsWith('-')) prefix += '-';
      return {
        issuerName: profile.issuerName,
        managerName: profile.managerName || 'Administración Condominal',
        email: profile.email || 'contacto@qoreliving.com',
        phone: profile.phone || '55 8765 4321',
        address: profile.address || 'Privada Residencial',
        receiptPrefix: prefix,
      };
    }

    // Fallback consultando clúster y desarrollo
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

    if (clusterRow) {
      const code = normalizeClusterCode(clusterRow.cluster.name);
      return {
        issuerName: `Administración ${clusterRow.cluster.name}`,
        managerName: 'Administración Local',
        email: 'administracion@qoreliving.com',
        phone: '55 8765 4321',
        address: `${clusterRow.development.name}, ${clusterRow.development.locationCity}, ${clusterRow.development.locationState}`,
        receiptPrefix: `REC-${code}-`,
      };
    }
  } catch (err) {
    console.warn('Advertencia DB al consultar billing profile:', err);
  }

  return {
    issuerName: 'Administración Condominal QoreLiving',
    managerName: 'Administración General',
    email: 'administracion@qoreliving.com',
    phone: '55 8765 4321',
    address: 'Los Héroes Tecámac, Estado de México',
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
  const issuerSnapshot = await getClusterBillingProfile(options.clusterId);
  const receiptFolio = await generateSequentialFolio(
    tx,
    options.clusterId,
    issuerSnapshot.receiptPrefix || 'REC-S18-'
  );

  const verificationHash = createHash('sha256')
    .update(`${receiptFolio}:${invoice.id}:${options.amount}:${unit.id}:${options.adminId}`)
    .digest('hex');

  // Buscar titular residente de la vivienda si existe
  const [residentAssignment] = await tx
    .select({
      userId: userAssignments.userId,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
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

  const concept = options.conceptOverride || invoice.concept;

  // Insertar recibo formal inmutable en payment_receipts
  await tx.insert(paymentReceipts).values({
    invoiceId: invoice.id,
    issuedByAdmin: options.adminId,
    receiptFolio,
    amountPaid: options.amount,
    pdfUrl: null,
    verificationHash,
    clusterId: options.clusterId,
    unitId: unit.id,
    userId: residentAssignment?.userId || null,
    paymentMethod: options.paymentMethod,
    concept,
    issuerSnapshot,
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
  if (residentAssignment?.email) {
    void sendPaymentReceiptEmail({
      to: residentAssignment.email,
      name: `${residentAssignment.firstName} ${residentAssignment.lastName}`.trim(),
      unitAddress: unit.unitNumber,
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
