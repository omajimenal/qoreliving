import { notFound } from 'next/navigation';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import {
  clusters,
  developments,
  financialAuditLogs,
  maintenanceInvoices,
  paymentReceipts,
  tenants,
  units,
  userAssignments,
  users,
} from '@/shared/db/schema';
import { PublicReceiptView, type ReceiptData } from '@/modules/finance/public-receipt-view';

export const dynamic = 'force-dynamic';

export default async function ReciboFolioPage({
  params,
}: {
  params: { folio: string } | Promise<{ folio: string }>;
}) {
  const resolvedParams = await params;
  const folio = decodeURIComponent(resolvedParams.folio);

  let receiptData: ReceiptData | null = null;

  try {
    const [row] = await db
      .select({
        receipt: paymentReceipts,
        invoice: maintenanceInvoices,
        unit: units,
        cluster: clusters,
        development: developments,
        tenant: tenants,
        admin: users,
      })
      .from(paymentReceipts)
      .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentReceipts.invoiceId))
      .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
      .innerJoin(clusters, eq(clusters.id, units.clusterId))
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .innerJoin(tenants, eq(tenants.id, developments.tenantId))
      .leftJoin(users, eq(users.id, paymentReceipts.issuedByAdmin))
      .where(eq(paymentReceipts.receiptFolio, folio))
      .limit(1);

    if (row) {
      // Consultar log de auditoría para fecha y método de pago
      const [auditRow] = await db
        .select()
        .from(financialAuditLogs)
        .where(eq(financialAuditLogs.receiptFolio, folio))
        .limit(1);

      // Consultar residente asignado a la vivienda
      const [residentRow] = await db
        .select({ user: users })
        .from(userAssignments)
        .innerJoin(users, eq(users.id, userAssignments.userId))
        .where(
          and(
            eq(userAssignments.unitId, row.unit.id),
            inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
          )
        )
        .limit(1);

      const issuedDate = auditRow?.createdAt
        ? new Date(auditRow.createdAt).toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })
        : new Date().toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          });

      const snapshot = (row.receipt.issuerSnapshot as any) || {};

      receiptData = {
        receiptFolio: row.receipt.receiptFolio,
        amountPaid: row.receipt.amountPaid,
        verificationHash: row.receipt.verificationHash,
        concept: row.receipt.concept || row.invoice.concept,
        dueDate: row.invoice.dueDate,
        paymentMethod: row.receipt.paymentMethod || auditRow?.paymentMethod || 'TRANSFERENCIA',
        referenceFolio: auditRow?.referenceFolio || null,
        issuedAt: issuedDate,
        unitNumber: row.unit.unitNumber,
        clusterName: row.cluster.name,
        developmentName: row.development.name,
        locationCity: row.development.locationCity,
        locationState: row.development.locationState,
        tenantTradeName: row.tenant.tradeName,
        tenantLegalName: row.tenant.legalName,
        tenantTaxId: row.tenant.taxId,
        adminName:
          snapshot.managerName ||
          (row.admin ? `${row.admin.firstName} ${row.admin.lastName}` : 'Administración Condominal QoreLiving'),
        residentName: residentRow
          ? `${residentRow.user.firstName} ${residentRow.user.lastName}`
          : 'Propietario / Residente Registrado',
        issuerName: snapshot.issuerName || `Administración ${row.cluster.name}`,
        contactEmail: snapshot.email || 'administracion@senderos18.com',
        contactPhone: snapshot.phone || '55 8765 4321',
        issuerAddress:
          snapshot.address ||
          `${row.development.name}, ${row.development.locationCity}, ${row.development.locationState}`,
      };
    }
  } catch (error) {
    console.warn('Advertencia DB al consultar recibo por folio:', error);
  }

  // Fallback para recibos demo o si el folio inicia con REC-
  if (!receiptData && (folio.startsWith('REC-') || folio.startsWith('rec-'))) {
    receiptData = {
      receiptFolio: folio.toUpperCase(),
      amountPaid: '850.00',
      verificationHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      concept: 'Cuota de Mantenimiento Residencial',
      dueDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'TRANSFERENCIA',
      referenceFolio: 'SPEI-87492048',
      issuedAt: new Date().toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      unitNumber: '01',
      clusterName: 'Senderos Mz 18 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      locationCity: 'Tecámac',
      locationState: 'Estado de México',
      tenantTradeName: 'SADASI',
      tenantLegalName: 'SADASI S.A. de C.V.',
      tenantTaxId: 'SAD850101XYZ',
      adminName: 'Administrador Local Senderos',
      residentName: 'Residente Casa 01',
    };
  }

  if (!receiptData) {
    notFound();
  }

  return <PublicReceiptView receipt={receiptData} />;
}
