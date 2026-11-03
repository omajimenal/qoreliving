import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import {
  clusters,
  maintenanceInvoices,
  paymentProofs,
  units,
  users,
} from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import {
  AdminConciliationInbox,
  type ConciliationProofItem,
} from '@/modules/finance/admin-conciliation-inbox';

export const dynamic = 'force-dynamic';

interface ParsedAdminNotes {
  bank?: string;
  date?: string;
  submittedAt?: string;
}

function parseProofMetadata(adminNotes: string | null): ParsedAdminNotes {
  if (!adminNotes) return {};
  try {
    const parsed = JSON.parse(adminNotes) as Record<string, unknown>;
    return {
      bank: typeof parsed.bank === 'string' ? parsed.bank : undefined,
      date: typeof parsed.date === 'string' ? parsed.date : undefined,
      submittedAt: typeof parsed.submittedAt === 'string' ? parsed.submittedAt : undefined,
    };
  } catch {
    return {};
  }
}

export default async function AdminConciliationPage() {
  const context = await requireFinanceAdminContext(true);

  let clusterName = context.clusterName || 'Clúster Activo';
  let items: ConciliationProofItem[] = [];

  try {
    const [clusterRow, proofRows] = await Promise.all([
      db
        .select({ name: clusters.name })
        .from(clusters)
        .where(eq(clusters.id, context.clusterId))
        .limit(1),
      db
        .select({
          proof: paymentProofs,
          proofStatusText: sql<string>`${paymentProofs.status}::text`,
          invoice: maintenanceInvoices,
          unit: units,
          resident: users,
        })
        .from(paymentProofs)
        .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentProofs.invoiceId))
        .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
        .innerJoin(users, eq(users.id, paymentProofs.uploadedBy))
        .where(
          and(
            eq(units.clusterId, context.clusterId),
            sql`${paymentProofs.status}::text in ('PENDING_REVIEW', 'PRE_CONCILIATED')`
          )
        )
        .orderBy(desc(paymentProofs.id)),
    ]);

    if (clusterRow[0]?.name) {
      clusterName = clusterRow[0].name;
    }

    items = proofRows.map(({ proof, proofStatusText, invoice, unit, resident }) => {
      const meta = parseProofMetadata(proof.adminNotes);
      const residentFullName = `${resident.firstName} ${resident.lastName}`.trim() || resident.email;
      return {
        proofId: proof.id,
        status:
          proofStatusText === 'PRE_CONCILIATED' ? 'PRE_CONCILIATED' : 'PENDING_REVIEW',
        amountReported: String(proof.amountReported),
        referenceFolio: proof.referenceFolio,
        proofFileUrl: proof.proofFileUrl,
        aiBank: meta.bank ?? null,
        aiDate: meta.date ?? null,
        aiSubmittedAt: meta.submittedAt ?? null,
        invoiceId: invoice.id,
        invoiceConcept: invoice.concept,
        invoiceAmount: String(invoice.amount),
        invoiceDueDate: String(invoice.dueDate),
        invoiceStatus: String(invoice.status),
        unitId: unit.id,
        unitNumber: unit.unitNumber,
        residentName: residentFullName,
        residentEmail: resident.email,
      };
    });
  } catch (error) {
    console.warn('Advertencia DB en /admin/finanzas/conciliaciones:', error);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      <AdminConciliationInbox initialItems={items} clusterName={clusterName} />
    </div>
  );
}

