import { Pool } from 'pg';
import { db } from '../../src/shared/db/client';
import {
  clusters,
  developments,
  financialAuditLogs,
  maintenanceInvoices,
  paymentReceipts,
  tenants,
  units,
  users,
} from '../../src/shared/db/schema';
import {
  generateSequentialFolio,
  processPaymentInDb,
} from '../../src/modules/finance/billing-service';
import { eq, and, sql } from 'drizzle-orm';

const DB_URL =
  process.env.DATABASE_URL ||
  'postgresql://qoreadmin:qoresecret@127.0.0.1:5432/qoreliving_db';

async function main() {
  console.log('===============================================================');
  console.log('   SUITE DE PRUEBAS DE REGRESIÓN B-13: CORRELATIVOS Y ADVISORY LOCK');
  console.log('===============================================================\n');

  const pool = new Pool({ connectionString: DB_URL });

  async function insertReceipt(tx: any, invoiceId: string, adminId: string, folio: string, amount: string, hash: string) {
  await tx.execute(sql`
    INSERT INTO payment_receipts (invoice_id, issued_by_admin, receipt_folio, amount_paid, verification_hash)
    VALUES (${invoiceId}, ${adminId}, ${folio}, ${amount}, ${hash})
  `);
}
  const { rows: clusterRows } = await pool.query(`
    SELECT c.id, c.name 
    FROM clusters c 
    JOIN units u ON u.cluster_id = c.id 
    GROUP BY c.id, c.name 
    HAVING count(u.id) >= 2 
    ORDER BY c.id ASC 
    LIMIT 2
  `);
  if (clusterRows.length < 1) throw new Error('Se requiere al menos 1 clúster en BD local');
  const clusterA = clusterRows[0];
  const clusterB = clusterRows.length > 1 ? clusterRows[1] : null;

  const { rows: userRows } = await pool.query('SELECT id FROM users LIMIT 1');
  if (userRows.length < 1) throw new Error('Se requiere un usuario en BD local');
  const adminId = userRows[0].id;

  const { rows: unitRows } = await pool.query(
    'SELECT id, unit_number FROM units WHERE cluster_id = $1 LIMIT 3',
    [clusterA.id]
  );
  if (unitRows.length < 2) throw new Error('Se requieren al menos 2 viviendas en clúster A');
  const unitA1 = unitRows[0];
  const unitA2 = unitRows[1];

  const prefixA = `TESTB13-A-`;
  const prefixB = `TESTB13-B-`;
  const year = 2026;
  const fullPrefixA = `${prefixA}${year}-`;
  const fullPrefixB = `${prefixB}${year}-`;

  const results: Record<string, { expected: string; actual: string; passed: boolean }> = {};

  // Limpieza inicial idempotente para permitir reejecuciones consecutivas
  // (Nota: financial_audit_logs es estrictamente inmutable y append-only por trigger prevent_financial_audit_mutation)
  await pool.query(`
    DELETE FROM payment_receipts WHERE receipt_folio LIKE 'TESTB13-%';
    DELETE FROM maintenance_invoices WHERE concept IN ('Cuota Caso A', 'Cuota Caso B', 'Cuota D1', 'Cuota D2', 'Cuota Caso E', 'Cuota Caso F');
  `);

  try {
    // -------------------------------------------------------------------------
    // Caso a: Pagar -> Revertir -> Pagar la misma factura
    // Esperado: El segundo folio es 000002, sin error 23505
    // -------------------------------------------------------------------------
    console.log('--- Caso a: Pagar -> Revertir -> Pagar la misma factura ---');
    const { rows: [invA] } = await pool.query(
      `INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
       VALUES ($1, 'Cuota Caso A', 500.00, '2026-11-15', 'OVERDUE') RETURNING id`,
      [unitA1.id]
    );

    // Pago 1
    const folioA1 = await db.transaction(async (tx) => {
      const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
      await insertReceipt(tx, invA.id, adminId, folio, '500.00', 'hash-a1');
      await tx.insert(financialAuditLogs).values({
        clusterId: clusterA.id,
        unitId: unitA1.id,
        invoiceId: invA.id,
        performedByAdminId: adminId,
        actionType: 'MANUAL_PAYMENT_OVERRIDE',
        previousStatus: 'OVERDUE',
        newStatus: 'PAID',
        amount: '500.00',
        paymentMethod: 'EFECTIVO',
        reason: 'Pago inicial',
        receiptFolio: folio,
      });
      return folio;
    });
    console.log(`  Pago 1 emitido: ${folioA1}`);

    // Reversión 1
    await pool.query('DELETE FROM payment_receipts WHERE receipt_folio = $1', [folioA1]);
    await pool.query("UPDATE maintenance_invoices SET status = 'OVERDUE' WHERE id = $1", [invA.id]);
    console.log(`  Pago 1 revertido (recibo eliminado, bitácora inmutable conservada)`);

    // Pago 2 (misma factura)
    let folioA2 = '';
    let errorA2 = '';
    try {
      folioA2 = await db.transaction(async (tx) => {
        const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
        await insertReceipt(tx, invA.id, adminId, folio, '500.00', 'hash-a2');
        await tx.insert(financialAuditLogs).values({
          clusterId: clusterA.id,
          unitId: unitA1.id,
          invoiceId: invA.id,
          performedByAdminId: adminId,
          actionType: 'MANUAL_PAYMENT_OVERRIDE',
          previousStatus: 'OVERDUE',
          newStatus: 'PAID',
          amount: '500.00',
          paymentMethod: 'EFECTIVO',
          reason: 'Pago 2 tras reversión',
          receiptFolio: folio,
        });
        return folio;
      });
      console.log(`  Pago 2 emitido: ${folioA2}`);
    } catch (e: any) {
      errorA2 = e.message;
      console.error(`  Pago 2 falló con: ${e.message}`);
    }

    const expectedA = `${fullPrefixA}000002`;
    results['Caso a (pagar->revertir->pagar misma factura)'] = {
      expected: `Folio consecutivo ${expectedA} sin error 23505`,
      actual: errorA2 ? `Error: ${errorA2}` : `Folio emitido ${folioA2}`,
      passed: folioA2 === expectedA && !errorA2,
    };

    // -------------------------------------------------------------------------
    // Caso b: Pagar A -> Revertir A -> Pagar B en el mismo clúster
    // Esperado: Folio consecutivo 000003 no reutilizado
    // -------------------------------------------------------------------------
    console.log('\n--- Caso b: Pagar A -> Revertir A -> Pagar B en el mismo clúster ---');
    const { rows: [invB] } = await pool.query(
      `INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
       VALUES ($1, 'Cuota Caso B', 600.00, '2026-11-15', 'OVERDUE') RETURNING id`,
      [unitA2.id]
    );

    // Revertir A2 si existe
    if (folioA2) {
      await pool.query('DELETE FROM payment_receipts WHERE receipt_folio = $1', [folioA2]);
      await pool.query("UPDATE maintenance_invoices SET status = 'OVERDUE' WHERE id = $1", [invA.id]);
      console.log(`  Pago anterior ${folioA2} revertido`);
    }

    let folioB = '';
    let errorB = '';
    try {
      folioB = await db.transaction(async (tx) => {
        const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
        await insertReceipt(tx, invB.id, adminId, folio, '600.00', 'hash-b');
        await tx.insert(financialAuditLogs).values({
          clusterId: clusterA.id,
          unitId: unitA2.id,
          invoiceId: invB.id,
          performedByAdminId: adminId,
          actionType: 'MANUAL_PAYMENT_OVERRIDE',
          previousStatus: 'OVERDUE',
          newStatus: 'PAID',
          amount: '600.00',
          paymentMethod: 'TRANSFERENCIA',
          reason: 'Pago unidad B',
          receiptFolio: folio,
        });
        return folio;
      });
      console.log(`  Pago B emitido: ${folioB}`);
    } catch (e: any) {
      errorB = e.message;
      console.error(`  Pago B falló con: ${e.message}`);
    }

    const expectedB = `${fullPrefixA}000003`;
    results['Caso b (pagar A->revertir A->pagar B)'] = {
      expected: `Folio consecutivo ${expectedB} no reutilizado`,
      actual: errorB ? `Error: ${errorB}` : `Folio emitido ${folioB}`,
      passed: folioB === expectedB && !errorB,
    };

    // -------------------------------------------------------------------------
    // Caso c: Pagar -> Revertir -> Pagar -> Revertir -> Pagar (varios ciclos)
    // Esperado: Folios estrictamente monótonos crecientes (000004, 000005)
    // -------------------------------------------------------------------------
    console.log('\n--- Caso c: Múltiples ciclos de pago y reversión ---');
    if (folioB) {
      await pool.query('DELETE FROM payment_receipts WHERE receipt_folio = $1', [folioB]);
    }

    let folioC1 = '';
    let folioC2 = '';
    let errorC = '';
    try {
      // Ciclo 1 (debe ser 000004)
      folioC1 = await db.transaction(async (tx) => {
        const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
        await insertReceipt(tx, invB.id, adminId, folio, '600.00', 'hash-c1');
        await tx.insert(financialAuditLogs).values({
          clusterId: clusterA.id,
          unitId: unitA2.id,
          invoiceId: invB.id,
          performedByAdminId: adminId,
          actionType: 'MANUAL_PAYMENT_OVERRIDE',
          previousStatus: 'OVERDUE',
          newStatus: 'PAID',
          amount: '600.00',
          paymentMethod: 'TRANSFERENCIA',
          reason: 'Ciclo 1',
          receiptFolio: folio,
        });
        return folio;
      });

      // Revertir Ciclo 1
      await pool.query('DELETE FROM payment_receipts WHERE receipt_folio = $1', [folioC1]);

      // Ciclo 2 (debe ser 000005)
      folioC2 = await db.transaction(async (tx) => {
        const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
        await insertReceipt(tx, invB.id, adminId, folio, '600.00', 'hash-c2');
        await tx.insert(financialAuditLogs).values({
          clusterId: clusterA.id,
          unitId: unitA2.id,
          invoiceId: invB.id,
          performedByAdminId: adminId,
          actionType: 'MANUAL_PAYMENT_OVERRIDE',
          previousStatus: 'OVERDUE',
          newStatus: 'PAID',
          amount: '600.00',
          paymentMethod: 'TRANSFERENCIA',
          reason: 'Ciclo 2',
          receiptFolio: folio,
        });
        return folio;
      });
      console.log(`  Ciclos resultantes: ${folioC1} -> ${folioC2}`);
    } catch (e: any) {
      errorC = e.message;
      console.error(`  Caso c falló con: ${e.message}`);
    }

    results['Caso c (múltiples ciclos pago->reversión)'] = {
      expected: `${fullPrefixA}000004 seguido de ${fullPrefixA}000005`,
      actual: errorC ? `Error: ${errorC}` : `${folioC1} seguido de ${folioC2}`,
      passed: folioC1 === `${fullPrefixA}000004` && folioC2 === `${fullPrefixA}000005` && !errorC,
    };

    // -------------------------------------------------------------------------
    // Caso d: Dos pagos concurrentes en el mismo clúster (Promise.all)
    // Esperado: Folios distintos y consecutivos (000006 y 000007), bajo pg_advisory_xact_lock
    // -------------------------------------------------------------------------
    console.log('\n--- Caso d: Dos pagos concurrentes en el mismo clúster (Promise.all) ---');
    const { rows: [invD1] } = await pool.query(
      `INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
       VALUES ($1, 'Cuota D1', 300.00, '2026-11-15', 'OVERDUE') RETURNING id`,
      [unitA1.id]
    );
    const { rows: [invD2] } = await pool.query(
      `INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
       VALUES ($1, 'Cuota D2', 300.00, '2026-11-15', 'OVERDUE') RETURNING id`,
      [unitA2.id]
    );

    let folioD1 = '';
    let folioD2 = '';
    let errorD = '';
    try {
      const folios = await Promise.all([
        db.transaction(async (tx) => {
          const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
          // Pequeño retardo artificial para forzar concurrencia si no hubiera lock
          await new Promise((r) => setTimeout(r, 50));
          await insertReceipt(tx, invD1.id, adminId, folio, '300.00', 'hash-d1');
          await tx.insert(financialAuditLogs).values({
            clusterId: clusterA.id,
            unitId: unitA1.id,
            invoiceId: invD1.id,
            performedByAdminId: adminId,
            actionType: 'MANUAL_PAYMENT_OVERRIDE',
            previousStatus: 'OVERDUE',
            newStatus: 'PAID',
            amount: '300.00',
            paymentMethod: 'EFECTIVO',
            reason: 'Concurrente 1',
            receiptFolio: folio,
          });
          return folio;
        }),
        db.transaction(async (tx) => {
          const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
          await insertReceipt(tx, invD2.id, adminId, folio, '300.00', 'hash-d2');
          await tx.insert(financialAuditLogs).values({
            clusterId: clusterA.id,
            unitId: unitA2.id,
            invoiceId: invD2.id,
            performedByAdminId: adminId,
            actionType: 'MANUAL_PAYMENT_OVERRIDE',
            previousStatus: 'OVERDUE',
            newStatus: 'PAID',
            amount: '300.00',
            paymentMethod: 'EFECTIVO',
            reason: 'Concurrente 2',
            receiptFolio: folio,
          });
          return folio;
        }),
      ]);
      folioD1 = folios[0];
      folioD2 = folios[1];
      console.log(`  Folios concurrentes emitidos: ${folioD1} y ${folioD2}`);
    } catch (e: any) {
      errorD = e.message;
      console.error(`  Caso d falló con: ${e.message}`);
    }

    const foliosDSet = new Set([folioD1, folioD2]);
    const expectedDSet = new Set([`${fullPrefixA}000006`, `${fullPrefixA}000007`]);
    const passedD =
      !errorD &&
      foliosDSet.size === 2 &&
      folioD1 !== folioD2 &&
      expectedDSet.has(folioD1) &&
      expectedDSet.has(folioD2);

    results['Caso d (concurrencia Promise.all)'] = {
      expected: 'Folios 000006 y 000007 distintos y consecutivos sin colisión',
      actual: errorD ? `Error: ${errorD}` : `${folioD1} y ${folioD2}`,
      passed: passedD,
    };

    // -------------------------------------------------------------------------
    // Caso e: Dos clústers con prefijos distintos
    // Esperado: Contadores independientes (Clúster B empieza en 000001 sin afectarse por A)
    // -------------------------------------------------------------------------
    console.log('\n--- Caso e: Dos clústers con prefijos distintos ---');
    const { rows: [invE] } = await pool.query(
      `INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
       VALUES ($1, 'Cuota Caso E', 100.00, '2026-11-15', 'OVERDUE') RETURNING id`,
      [unitA1.id]
    );
    const targetClusterBId = clusterB ? clusterB.id : '10000000-0000-4000-8000-000000000004';
    let folioE_ClusterB = '';
    let errorE = '';
    try {
      folioE_ClusterB = await db.transaction(async (tx) => {
        const folio = await generateSequentialFolio(tx, targetClusterBId, prefixB, year);
        await insertReceipt(tx, invE.id, adminId, folio, '100.00', 'hash-e');
        await tx.insert(financialAuditLogs).values({
          clusterId: clusterA.id,
          unitId: unitA1.id,
          invoiceId: invE.id,
          performedByAdminId: adminId,
          actionType: 'MANUAL_PAYMENT_OVERRIDE',
          previousStatus: 'OVERDUE',
          newStatus: 'PAID',
          amount: '100.00',
          paymentMethod: 'EFECTIVO',
          reason: 'Clúster B inicio',
          receiptFolio: folio,
        });
        return folio;
      });
      console.log(`  Folio emitido en Clúster B (prefijo ${prefixB}): ${folioE_ClusterB}`);
    } catch (e: any) {
      errorE = e.message;
      console.error(`  Caso e falló con: ${e.message}`);
    }

    const expectedE = `${fullPrefixB}000001`;
    results['Caso e (contadores independientes entre clústers/prefijos)'] = {
      expected: `Clúster B inicia en ${expectedE}`,
      actual: errorE ? `Error: ${errorE}` : `Folio emitido ${folioE_ClusterB}`,
      passed: folioE_ClusterB === expectedE && !errorE,
    };

    // -------------------------------------------------------------------------
    // Caso f: Folio existente SOLO en financial_audit_logs (recibo ya borrado)
    // Esperado: Se tiene en cuenta y genera el siguiente consecutivo sin colisionar
    // -------------------------------------------------------------------------
    console.log('\n--- Caso f: Folio existente SOLO en financial_audit_logs ---');
    const { rows: [invF] } = await pool.query(
      `INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
       VALUES ($1, 'Cuota Caso F', 99.00, '2026-11-15', 'OVERDUE') RETURNING id`,
      [unitA1.id]
    );
    // Insertamos un folio huérfano alto directamente en financial_audit_logs (simulando reversión antigua)
    const orphanFolio = `${fullPrefixA}000099`;
    await pool.query(
      `INSERT INTO financial_audit_logs (cluster_id, unit_id, invoice_id, performed_by_admin_id, action_type, previous_status, new_status, amount, payment_method, reason, receipt_folio)
       VALUES ($1, $2, $3, $4, 'MANUAL_PAYMENT_OVERRIDE', 'OVERDUE', 'PAID', 99.00, 'EFECTIVO', 'Folio histórico huérfano', $5)`,
      [clusterA.id, unitA1.id, invF.id, adminId, orphanFolio]
    );

    let folioF = '';
    let errorF = '';
    try {
      folioF = await db.transaction(async (tx) => {
        const folio = await generateSequentialFolio(tx, clusterA.id, prefixA, year);
        await insertReceipt(tx, invF.id, adminId, folio, '99.00', 'hash-f');
        await tx.insert(financialAuditLogs).values({
          clusterId: clusterA.id,
          unitId: unitA1.id,
          invoiceId: invF.id,
          performedByAdminId: adminId,
          actionType: 'MANUAL_PAYMENT_OVERRIDE',
          previousStatus: 'OVERDUE',
          newStatus: 'PAID',
          amount: '99.00',
          paymentMethod: 'EFECTIVO',
          reason: 'Nuevo pago tras salto de folio',
          receiptFolio: folio,
        });
        return folio;
      });
      console.log(`  Folio siguiente generado tras existir 000099 en bitácora: ${folioF}`);
    } catch (e: any) {
      errorF = e.message;
      console.error(`  Caso f falló con: ${e.message}`);
    }

    const expectedF = `${fullPrefixA}000100`;
    results['Caso f (folio solo en financial_audit_logs respetado)'] = {
      expected: `Siguiente consecutivo ${expectedF}`,
      actual: errorF ? `Error: ${errorF}` : `Folio emitido ${folioF}`,
      passed: folioF === expectedF && !errorF,
    };
  } finally {
    await pool.end();
  }

  console.log('===============================================================');
  console.log('                     RESUMEN DE PRUEBAS B-13                   ');
  console.log('===============================================================');
  let allPassed = true;
  for (const [testName, res] of Object.entries(results)) {
    const status = res.passed ? '✅ PASÓ' : '❌ FALLÓ';
    if (!res.passed) allPassed = false;
    console.log(`${status} | ${testName}`);
    console.log(`       Esperado: ${res.expected}`);
    console.log(`       Obtenido: ${res.actual}`);
  }
  console.log('===============================================================');

  if (!allPassed) {
    console.error('Una o más pruebas de regresión B-13 fallaron.');
    process.exit(1);
  } else {
    console.log('Todas las pruebas de regresión B-13 pasaron exitosamente.');
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('Error fatal en suite B-13:', err);
  process.exit(1);
});
