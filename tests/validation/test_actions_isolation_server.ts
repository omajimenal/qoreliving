import { AsyncLocalStorage } from 'node:async_hooks';
(globalThis as any).AsyncLocalStorage = AsyncLocalStorage;

import 'dotenv/config';
import { Pool } from 'pg';
import { SignJWT } from 'jose';
import { db } from '../../src/shared/db/client';
import {
  clusters,
  amenities,
  amenityBookings,
  maintenanceInvoices,
  paymentReceipts,
  units,
  users,
  userAssignments,
  clusterMemberships,
} from '../../src/shared/db/schema';
import { eq, and } from 'drizzle-orm';

const { RequestCookies } = require('../../node_modules/next/dist/compiled/@edge-runtime/cookies/index.js');
const { requestAsyncStorage } = require('../../node_modules/next/dist/client/components/request-async-storage.external.js');
const { staticGenerationAsyncStorage } = require('../../node_modules/next/dist/client/components/static-generation-async-storage.external.js');

const DB_URL = process.env.DATABASE_URL || 'postgresql://qoreadmin:qoresecret@127.0.0.1:5432/qoreliving_db';
const SESSION_SECRET = process.env.SESSION_SECRET || 'qoreliving-development-only-secret-change-me';

const defaultFlags = {
  has_amenities: true,
  amenities_booking_system: true,
  has_security_booth: true,
  has_parcel_management: true,
  has_developer_warranty: true,
  enforce_solvency_for_qr: true,
  enable_voting_module: false,
};

async function signAdminToken(user: { id: string; email: string; tenantId: string; clusterId: string }) {
  const secret = new TextEncoder().encode(process.env.SESSION_SECRET?.trim() || 'qoreliving-development-only-secret-change-me');
  return new SignJWT({
    tenant_id: user.tenantId,
    cluster_id: user.clusterId,
    role: 'LOCAL_ADMIN',
    email: user.email,
    display_name: 'Admin Local Test',
    feature_flags: defaultFlags,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret);
}

function runWithTokenContext<T>(token: string, clusterId: string, fn: () => Promise<T>): Promise<T> {
  const headersObj = new Headers({
    'x-forwarded-for': '127.0.0.1',
    host: 'localhost:3000',
    cookie: `qoreliving_session=${token}; qore_session=${token}; qore_active_cluster_id=${clusterId}`,
  });

  const reqCookies = new RequestCookies(headersObj);
  reqCookies.set = function (nameOrObj: any, value?: string) {
    if (typeof nameOrObj === 'string') {
      RequestCookies.prototype.set.call(this, nameOrObj, value ?? '');
    } else if (nameOrObj && typeof nameOrObj.name === 'string') {
      RequestCookies.prototype.set.call(this, nameOrObj.name, nameOrObj.value ?? '');
    }
    return this;
  };
  reqCookies.delete = function (name: string) {
    RequestCookies.prototype.delete.call(this, name);
    return this;
  };

  const store: any = {
    headers: headersObj,
    cookies: reqCookies,
    mutableCookies: reqCookies,
    draftMode: { isEnabled: false },
    reactLoadableManifest: {},
    assetPrefix: '',
  };

  const staticStore = {
    isStaticGeneration: false,
    urlPathname: '/',
    pagePath: '/',
    incrementalCache: {
      revalidateTag: async () => {},
    },
    pendingRevalidates: {},
  };

  return requestAsyncStorage.run(store, () =>
    staticGenerationAsyncStorage.run(staticStore, async () => {
      try {
        const value = await fn();
        return { status: 'OK' as const, value };
      } catch (err: any) {
        if (err?.digest && String(err.digest).startsWith('NEXT_REDIRECT')) {
          const parts = String(err.digest).split(';');
          return { status: 'REDIRECT' as const, redirectUrl: parts[2] || 'REDIRECT' };
        }
        return { status: 'ERROR' as const, error: err?.message || String(err) };
      }
    })
  );
}

async function main() {
  console.log('========================================================================');
  console.log('  TEST DE AISLAMIENTO SERVER ACTIONS: CONTROLES POSITIVO Y NEGATIVO');
  console.log('========================================================================\n');

  const { revertInvoicePaymentAction } = await import('../../src/modules/residents/actions');
  const { approveBooking, rejectBooking } = await import('../../src/modules/amenities/actions');

  const pool = new Pool({ connectionString: DB_URL });

  // 1. Obtener dos clústeres
  const { rows: clusterList } = await pool.query('SELECT id, name, development_id FROM clusters ORDER BY id LIMIT 2');
  if (clusterList.length < 2) throw new Error('Se requieren al menos 2 clústeres');
  const clusterA = clusterList[0];
  const clusterB = clusterList[1];

  const { rows: devList } = await pool.query('SELECT tenant_id FROM developments WHERE id = $1', [clusterA.development_id]);
  const tenantId = devList[0].tenant_id;

  // 2. Crear o buscar usuario administrador asignado a Clúster A
  let { rows: adminList } = await pool.query(`
    SELECT u.id, u.email FROM users u
    JOIN cluster_memberships cm ON cm.user_id = u.id
    WHERE cm.cluster_id = $1 AND cm.role = 'LOCAL_ADMIN' LIMIT 1
  `, [clusterA.id]);

  let adminUser: { id: string; email: string };
  if (adminList.length > 0) {
    adminUser = adminList[0];
  } else {
    const { rows: [newUser] } = await pool.query(`
      INSERT INTO users (email, password_hash, first_name, last_name)
      VALUES ('admin.test.iso@senderos18.com', 'hash_test', 'Admin', 'Test')
      RETURNING id, email
    `);
    await pool.query(`
      INSERT INTO cluster_memberships (user_id, cluster_id, role)
      VALUES ($1, $2, 'LOCAL_ADMIN')
    `, [newUser.id, clusterA.id]);
    adminUser = newUser;
  }

  const runId = Date.now();
  // 3. Crear unidades en Clúster A y Clúster B
  const { rows: [unitA] } = await pool.query(`
    INSERT INTO units (cluster_id, unit_number, current_balance, solvency_status)
    VALUES ($1, $2, '0.00', 'SOLVENT')
    RETURNING id
  `, [clusterA.id, `UNIT-A-${runId}`]);

  const { rows: [unitB] } = await pool.query(`
    INSERT INTO units (cluster_id, unit_number, current_balance, solvency_status)
    VALUES ($1, $2, '0.00', 'SOLVENT')
    RETURNING id
  `, [clusterB.id, `UNIT-B-${runId}`]);

  // 4. Crear amenidades en Clúster A y Clúster B
  const { rows: [amenityA] } = await pool.query(`
    INSERT INTO amenities (cluster_id, name, category, capacity, requires_approval, is_active, rules_config)
    VALUES ($1, 'Amenity Test A', 'CLUBHOUSE', 20, true, true, '{"available_days":[1,2,3,4,5,6,7],"max_active_bookings":1,"is_full_day":true,"window_mode":"OPEN_ALWAYS"}'::jsonb)
    RETURNING id
  `, [clusterA.id]);

  const { rows: [amenityB] } = await pool.query(`
    INSERT INTO amenities (cluster_id, name, category, capacity, requires_approval, is_active, rules_config)
    VALUES ($1, 'Amenity Test B', 'CLUBHOUSE', 20, true, true, '{"available_days":[1,2,3,4,5,6,7],"max_active_bookings":1,"is_full_day":true,"window_mode":"OPEN_ALWAYS"}'::jsonb)
    RETURNING id
  `, [clusterB.id]);

  // 5. Crear reservaciones en A y B
  const { rows: [bookingA_Approve] } = await pool.query(`
    INSERT INTO amenity_bookings (amenity_id, unit_id, reserved_by, booking_date, start_time, end_time, guests_count, status)
    VALUES ($1, $2, $3, '2026-12-01', '10:00:00', '18:00:00', 5, 'PENDING_APPROVAL')
    RETURNING id, status
  `, [amenityA.id, unitA.id, adminUser.id]);

  const { rows: [bookingA_Reject] } = await pool.query(`
    INSERT INTO amenity_bookings (amenity_id, unit_id, reserved_by, booking_date, start_time, end_time, guests_count, status)
    VALUES ($1, $2, $3, '2026-12-02', '10:00:00', '18:00:00', 5, 'PENDING_APPROVAL')
    RETURNING id, status
  `, [amenityA.id, unitA.id, adminUser.id]);

  const { rows: [bookingB] } = await pool.query(`
    INSERT INTO amenity_bookings (amenity_id, unit_id, reserved_by, booking_date, start_time, end_time, guests_count, status)
    VALUES ($1, $2, $3, '2026-12-03', '10:00:00', '18:00:00', 5, 'PENDING_APPROVAL')
    RETURNING id, status
  `, [amenityB.id, unitB.id, adminUser.id]);

  // 6. Crear facturas pagadas en A y B
  const { rows: [invA] } = await pool.query(`
    INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
    VALUES ($1, 'Cuota Cuota A Paid', '850.00', '2026-10-10', 'PAID')
    RETURNING id
  `, [unitA.id]);
  await pool.query(`
    INSERT INTO payment_receipts (invoice_id, cluster_id, unit_id, issued_by_admin, receipt_folio, amount_paid, verification_hash)
    VALUES ($1, $2, $3, $4, $5, '850.00', 'hashA')
  `, [invA.id, clusterA.id, unitA.id, adminUser.id, `REC-ISO-A-${runId}`]);

  const { rows: [invB] } = await pool.query(`
    INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
    VALUES ($1, 'Cuota Cuota B Paid', '850.00', '2026-10-10', 'PAID')
    RETURNING id
  `, [unitB.id]);
  await pool.query(`
    INSERT INTO payment_receipts (invoice_id, cluster_id, unit_id, issued_by_admin, receipt_folio, amount_paid, verification_hash)
    VALUES ($1, $2, $3, $4, $5, '850.00', 'hashB')
  `, [invB.id, clusterB.id, unitB.id, adminUser.id, `REC-ISO-B-${runId}`]);

  // Generar token para LOCAL_ADMIN de Cluster A
  const token = await signAdminToken({
    id: adminUser.id,
    email: adminUser.email,
    tenantId,
    clusterId: clusterA.id,
  });

  const results: Record<string, { expected: string; actual: string; passed: boolean }> = {};

  try {
    // =========================================================================
    // CONTROL POSITIVO: Acciones del LOCAL_ADMIN sobre recursos de SU propio clúster A
    // =========================================================================
    console.log('>>> EJECUTANDO CONTROL POSITIVO (Clúster A) <<<');

    // 1. Revertir pago en Clúster A
    const revPosRes = await runWithTokenContext(token, clusterA.id, () =>
      revertInvoicePaymentAction({ unitId: unitA.id, invoiceId: invA.id })
    );
    const revPosVal = revPosRes.status === 'OK' ? revPosRes.value! : { ok: false, message: revPosRes.error || revPosRes.status };
    const { rows: [invADb] } = await pool.query('SELECT status FROM maintenance_invoices WHERE id = $1', [invA.id]);
    const passPosRev = revPosVal.ok === true && (invADb.status === 'OVERDUE' || invADb.status === 'PENDING');

    results['Control Positivo 1: Revertir pago en su propio clúster'] = {
      expected: 'ok: true, mensaje de reversión, estado en BD actualizado a OVERDUE/PENDING',
      actual: `status: ${revPosRes.status}, ok: ${revPosVal.ok}, msg: "${revPosVal.message}", estado BD: ${invADb.status}`,
      passed: passPosRev,
    };

    // 2. Aprobar reservación en Clúster A
    const appPosRes = await runWithTokenContext(token, clusterA.id, () =>
      approveBooking(bookingA_Approve.id)
    );
    const appPosVal = appPosRes.status === 'OK' ? appPosRes.value! : { ok: false, message: appPosRes.error || appPosRes.status };
    const { rows: [bookADbApp] } = await pool.query('SELECT status FROM amenity_bookings WHERE id = $1', [bookingA_Approve.id]);
    const passPosApp = appPosVal.ok === true && bookADbApp.status === 'CONFIRMED';

    results['Control Positivo 2: Aprobar reservación en su propio clúster'] = {
      expected: 'ok: true, mensaje "Reservación aprobada.", estado BD: CONFIRMED',
      actual: `status: ${appPosRes.status}, ok: ${appPosVal.ok}, msg: "${appPosVal.message}", estado BD: ${bookADbApp.status}`,
      passed: passPosApp,
    };

    // 3. Rechazar reservación en Clúster A
    const rejPosRes = await runWithTokenContext(token, clusterA.id, () =>
      rejectBooking(bookingA_Reject.id)
    );
    const rejPosVal = rejPosRes.status === 'OK' ? rejPosRes.value! : { ok: false, message: rejPosRes.error || rejPosRes.status };
    const { rows: [bookADbRej] } = await pool.query('SELECT status FROM amenity_bookings WHERE id = $1', [bookingA_Reject.id]);
    const passPosRej = rejPosVal.ok === true && bookADbRej.status === 'REJECTED';

    results['Control Positivo 3: Rechazar reservación en su propio clúster'] = {
      expected: 'ok: true, mensaje "Reservación rechazada.", estado BD: REJECTED',
      actual: `status: ${rejPosRes.status}, ok: ${rejPosVal.ok}, msg: "${rejPosVal.message}", estado BD: ${bookADbRej.status}`,
      passed: passPosRej,
    };

    // =========================================================================
    // CONTROL NEGATIVO: Mismo LOCAL_ADMIN intentando operar sobre recursos de Clúster B
    // =========================================================================
    console.log('\n>>> EJECUTANDO CONTROL NEGATIVO (Clúster B ajeno) <<<');

    // 1. Revertir pago en Clúster B
    const revNegRes = await runWithTokenContext(token, clusterA.id, () =>
      revertInvoicePaymentAction({ unitId: unitB.id, invoiceId: invB.id })
    );
    const revNegVal = revNegRes.status === 'OK' ? revNegRes.value! : { ok: false, message: revNegRes.error || revNegRes.status };
    const { rows: [invBDb] } = await pool.query('SELECT status FROM maintenance_invoices WHERE id = $1', [invB.id]);
    const { rows: [rcptBDb] } = await pool.query('SELECT id FROM payment_receipts WHERE invoice_id = $1', [invB.id]);
    const passNegRev =
      revNegRes.status === 'OK' &&
      revNegVal.ok === false &&
      revNegVal.message === 'No estás autorizado para revertir pagos de esta vivienda o la cuota no pertenece a tu clúster.' &&
      invBDb.status === 'PAID' &&
      Boolean(rcptBDb);

    results['Control Negativo 1: Revertir pago en clúster ajeno B'] = {
      expected: 'status: OK, ok: false, mensaje de no autorización, estado BD permanece PAID y recibo intacto',
      actual: `status: ${revNegRes.status}, ok: ${revNegVal.ok}, msg: "${revNegVal.message}", estado BD: ${invBDb.status}, recibo intacto: ${Boolean(rcptBDb)}`,
      passed: passNegRev,
    };

    // 2. Aprobar reservación en Clúster B
    const appNegRes = await runWithTokenContext(token, clusterA.id, () =>
      approveBooking(bookingB.id)
    );
    const appNegVal = appNegRes.status === 'OK' ? appNegRes.value! : { ok: false, message: appNegRes.error || appNegRes.status };
    const { rows: [bookBDb] } = await pool.query('SELECT status FROM amenity_bookings WHERE id = $1', [bookingB.id]);
    const passNegApp =
      appNegRes.status === 'OK' &&
      appNegVal.ok === false &&
      appNegVal.message === 'Reservación no encontrada o no pertenece al clúster de tu sesión.' &&
      bookBDb.status === 'PENDING_APPROVAL';

    results['Control Negativo 2: Aprobar reservación en clúster ajeno B'] = {
      expected: 'status: OK, ok: false, mensaje de pertenencia, estado BD permanece PENDING_APPROVAL',
      actual: `status: ${appNegRes.status}, ok: ${appNegVal.ok}, msg: "${appNegVal.message}", estado BD: ${bookBDb.status}`,
      passed: passNegApp,
    };

    // 3. Rechazar reservación en Clúster B
    const rejNegRes = await runWithTokenContext(token, clusterA.id, () =>
      rejectBooking(bookingB.id)
    );
    const rejNegVal = rejNegRes.status === 'OK' ? rejNegRes.value! : { ok: false, message: rejNegRes.error || rejNegRes.status };
    const { rows: [bookBDbRej] } = await pool.query('SELECT status FROM amenity_bookings WHERE id = $1', [bookingB.id]);
    const passNegRej =
      rejNegRes.status === 'OK' &&
      rejNegVal.ok === false &&
      rejNegVal.message === 'Reservación no encontrada o no pertenece al clúster de tu sesión.' &&
      bookBDbRej.status === 'PENDING_APPROVAL';

    results['Control Negativo 3: Rechazar reservación en clúster ajeno B'] = {
      expected: 'status: OK, ok: false, mensaje de pertenencia, estado BD permanece PENDING_APPROVAL',
      actual: `status: ${rejNegRes.status}, ok: ${rejNegVal.ok}, msg: "${rejNegVal.message}", estado BD: ${bookBDbRej.status}`,
      passed: passNegRej,
    };

    // =========================================================================
    // RESUMEN
    // =========================================================================
    console.log('\n========================================================================');
    console.log('   RESUMEN DE CONTROLES POSITIVO Y NEGATIVO');
    console.log('========================================================================\n');

    let allPassed = true;
    for (const [name, data] of Object.entries(results)) {
      const statusIcon = data.passed ? '✅ PASÓ' : '❌ FALLÓ';
      if (!data.passed) allPassed = false;
      console.log(`${statusIcon} | ${name}`);
      console.log(`       Esperado: ${data.expected}`);
      console.log(`       Obtenido: ${data.actual}`);
    }

    console.log('\n========================================================================');
    if (allPassed) {
      console.log('Todos los controles de aislamiento multi-tenant pasaron 100% exitosamente.');
      process.exit(0);
    } else {
      console.error('ALERTA: Uno o más controles fallaron.');
      process.exit(1);
    }
  } finally {
    console.log('\nLimpiando entidades de prueba...');
    await pool.query('DELETE FROM amenity_bookings WHERE id IN ($1, $2, $3)', [bookingA_Approve.id, bookingA_Reject.id, bookingB.id]);
    await pool.query('DELETE FROM amenities WHERE id IN ($1, $2)', [amenityA.id, amenityB.id]);
    await pool.query('DELETE FROM payment_receipts WHERE invoice_id IN ($1, $2)', [invA.id, invB.id]);
    await pool.query('DELETE FROM financial_audit_logs WHERE invoice_id IN ($1, $2)', [invA.id, invB.id]);
    await pool.query('DELETE FROM maintenance_invoices WHERE id IN ($1, $2)', [invA.id, invB.id]);
    await pool.query('DELETE FROM units WHERE id IN ($1, $2)', [unitA.id, unitB.id]);
    await pool.query('DELETE FROM cluster_memberships WHERE user_id = $1', [adminUser.id]);
    await pool.query('DELETE FROM users WHERE email = $1', ['admin.test.iso@senderos18.com']);
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Error fatal:', err);
  process.exit(1);
});
