import { and, eq, sql } from 'drizzle-orm';
import { db, type Database } from '@/shared/db/client';
import { financialAuditLogs, maintenanceInvoices, paymentProofs, units } from '@/shared/db/schema';
import { normalizeTrackingKey } from './receipt-extractor.service';

/** `db` o una transacción (`tx`) de Drizzle. */
type DbExecutor = Pick<Database, 'select'>;

/** Normalización SQL equivalente a `normalizeTrackingKey` (mayúsculas, sin espacios). */
const normalizedSql = (column: Parameters<typeof sql>[1]) =>
  sql`upper(regexp_replace(${column}, '[[:space:]]+', '', 'g'))`;

/**
 * Anti-fraude: indica si la clave de rastreo ya fue registrada en la privada
 * tanto en la bitácora financiera (`financial_audit_logs`) como en `payment_proofs`
 * (excluyendo comprobantes rechazados). Siempre acotado por `clusterId`.
 */
export async function isTrackingKeyAlreadyUsed(
  clusterId: string,
  trackingKey: string,
  executor: DbExecutor = db
): Promise<boolean> {
  const key = normalizeTrackingKey(trackingKey);
  if (!key) return false;

  const [inAuditLog, inProofs] = await Promise.all([
    executor
      .select({ id: financialAuditLogs.id })
      .from(financialAuditLogs)
      .where(
        and(
          eq(financialAuditLogs.clusterId, clusterId),
          sql`${financialAuditLogs.newStatus} <> 'CANCELLED'`,
          sql`${normalizedSql(financialAuditLogs.referenceFolio)} = ${key}`
        )
      )
      .limit(1),
    executor
      .select({ id: paymentProofs.id })
      .from(paymentProofs)
      .innerJoin(maintenanceInvoices, eq(maintenanceInvoices.id, paymentProofs.invoiceId))
      .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
      .where(
        and(
          eq(units.clusterId, clusterId),
          sql`${paymentProofs.status}::text <> 'REJECTED'`,
          sql`${normalizedSql(paymentProofs.referenceFolio)} = ${key}`
        )
      )
      .limit(1),
  ]);

  return inAuditLog.length > 0 || inProofs.length > 0;
}

/**
 * Bloqueo asesor a nivel de transacción por (clúster, clave): serializa confirmaciones concurrentes
 * de la misma clave para que "verificar + insertar" sea atómico. Se libera al hacer commit/rollback.
 */
export async function lockTrackingKey(
  executor: { execute: Database['execute'] },
  clusterId: string,
  trackingKey: string
): Promise<void> {
  const lockId = `${clusterId}:${normalizeTrackingKey(trackingKey)}`;
  await executor.execute(sql`select pg_advisory_xact_lock(hashtextextended(${lockId}, 0))`);
}
