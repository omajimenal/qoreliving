import 'dotenv/config';
import { createHash } from 'node:crypto';
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { db, pool } from './client';
import {
  financialAuditLogs,
  maintenanceInvoices,
  paymentReceipts,
  units,
  userAssignments,
  users,
} from './schema';
import {
  generateSequentialFolio,
  getClusterBillingProfile,
} from '@/modules/finance/billing-service';

async function generateMissingReceipts() {
  console.log('\n=============================================================');
  console.log('🔍 INICIANDO REPARACIÓN RETROACTIVA DE RECIBOS HUÉRFANOS');
  console.log('=============================================================\n');

  try {
    // 1. Obtener IDs de facturas que ya tienen recibo
    const existingReceipts = await db.select({ invoiceId: paymentReceipts.invoiceId }).from(paymentReceipts);
    const existingInvoiceIds = existingReceipts.map((r) => r.invoiceId).filter(Boolean) as string[];

    console.log(`✓ Recibos existentes actualmente: ${existingInvoiceIds.length}`);

    // 2. Buscar facturas en estatus 'PAID' que no tengan recibo
    const orphanInvoicesQuery = db
      .select({
        invoice: maintenanceInvoices,
        unit: units,
      })
      .from(maintenanceInvoices)
      .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
      .where(
        and(
          eq(maintenanceInvoices.status, 'PAID'),
          existingInvoiceIds.length > 0
            ? notInArray(maintenanceInvoices.id, existingInvoiceIds)
            : undefined
        )
      );

    const orphanInvoices = await orphanInvoicesQuery;
    console.log(`✓ Facturas pagadas huérfanas encontradas: ${orphanInvoices.length}\n`);

    if (orphanInvoices.length === 0) {
      console.log(' No hay facturas pagadas sin recibo. El sistema se encuentra sincronizado.');
      return;
    }

    // 3. Buscar usuario administrador de respaldo para la emisión
    const [adminUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, 'admin.senderos@qoreliving.com'))
      .limit(1);

    const [superUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, 'admin@qoreliving.com'))
      .limit(1);

    const adminId = adminUser?.id || superUser?.id;
    if (!adminId) {
      throw new Error('No se encontró un usuario administrador para firmar el recibo.');
    }

    // 4. Generar recibo para cada factura huérfana
    for (const { invoice, unit } of orphanInvoices) {
      console.log(`Procesando factura ${invoice.id} para ${unit.unitNumber} (${invoice.concept})...`);

      const clusterId = unit.clusterId;
      const billingProfile = await getClusterBillingProfile(clusterId);

      await db.transaction(async (tx) => {
        const receiptFolio = await generateSequentialFolio(
          tx,
          clusterId,
          billingProfile.receiptPrefix || 'REC-S18-'
        );

        const verificationHash = createHash('sha256')
          .update(`${receiptFolio}:${invoice.id}:${invoice.amount}:${unit.id}:${adminId}`)
          .digest('hex');

        // Buscar residente titular
        const [resident] = await tx
          .select({ userId: userAssignments.userId })
          .from(userAssignments)
          .where(
            and(
              eq(userAssignments.unitId, unit.id),
              inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
            )
          )
          .limit(1);

        // Insertar recibo formal
        await tx.insert(paymentReceipts).values({
          invoiceId: invoice.id,
          issuedByAdmin: adminId,
          receiptFolio,
          amountPaid: invoice.amount,
          pdfUrl: null,
          verificationHash,
          clusterId,
          unitId: unit.id,
          userId: resident?.userId || null,
          paymentMethod: 'TRANSFERENCIA',
          concept: invoice.concept,
          issuerSnapshot: billingProfile,
        });

        // Insertar log de auditoría
        await tx.insert(financialAuditLogs).values({
          clusterId,
          unitId: unit.id,
          invoiceId: invoice.id,
          performedByAdminId: adminId,
          actionType: 'MANUAL_PAYMENT_OVERRIDE',
          previousStatus: 'OVERDUE',
          newStatus: 'PAID',
          amount: invoice.amount,
          paymentMethod: 'TRANSFERENCIA',
          referenceFolio: 'REGULARIZACION-RETROACTIVA',
          reason: 'Emisión retroactiva de recibo oficial seriado para pago registrado',
          receiptFolio,
        });

        console.log(`  ✓ Recibo emitido con éxito:`);
        console.log(`    • Folio: ${receiptFolio}`);
        console.log(`    • Vivienda: ${unit.unitNumber}`);
        console.log(`    • Monto: $${invoice.amount} MXN`);
        console.log(`    • Emisor: ${billingProfile.issuerName}`);
        console.log(`    • Hash: ${verificationHash}\n`);
      });
    }

    console.log(' Proceso de corrección retroactiva finalizado con éxito.');
  } catch (error) {
    console.error('❌ Error durante la generación retroactiva de recibos:', error);
    throw error;
  }
}

generateMissingReceipts()
  .then(async () => {
    await pool.end();
  })
  .catch(async () => {
    await pool.end();
    process.exit(1);
  });
