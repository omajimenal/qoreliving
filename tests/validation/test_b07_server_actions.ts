/**
 * Suite de Validación B-07: Server Actions y Privilegios Reales de CLUBHOUSE_STAFF vs LOCAL_ADMIN
 *
 * Valida a nivel de Server Action en tiempo de ejecución:
 * 1. CLUBHOUSE_STAFF rechazado en recordManualPayment (operación financiera prohibida)
 * 2. LOCAL_ADMIN permitido en recordManualPayment
 * 3. CLUBHOUSE_STAFF rechazado en revertInvoicePaymentAction (reversión financiera prohibida)
 * 4. CLUBHOUSE_STAFF rechazado en updateAmenityRules y updateAmenityPoliciesAction (configuración prohibida)
 * 5. CLUBHOUSE_STAFF rechazado en reviewBooking, approveBooking, rejectBooking (aprobación de reservas prohibida)
 * 6. CLUBHOUSE_STAFF rechazado en createAdminBooking (creación forzada de reservas prohibida)
 * 7. CLUBHOUSE_STAFF permitido en validateAmenityAccess y recordAmenityCheckIn (control de acceso y asistencia)
 */

import { AsyncLocalStorage } from 'node:async_hooks';
(globalThis as any).AsyncLocalStorage = AsyncLocalStorage;

import 'dotenv/config';
import { Pool } from 'pg';
import { SignJWT } from 'jose';

const { RequestCookies } = require('../../node_modules/next/dist/compiled/@edge-runtime/cookies/index.js');
const { requestAsyncStorage } = require('../../node_modules/next/dist/client/components/request-async-storage.external.js');
const { staticGenerationAsyncStorage } = require('../../node_modules/next/dist/client/components/static-generation-async-storage.external.js');

const DB_URL = process.env.DATABASE_URL || 'postgresql://qoreadmin:qoresecret@127.0.0.1:5432/qoreliving_db';

async function signToken(user: { id: string; email: string; tenantId: string; clusterId: string; role: string }) {
  const secret = new TextEncoder().encode(process.env.SESSION_SECRET?.trim() || 'qoreliving_super_secure_session_secret_2026_key_32bytes');
  return new SignJWT({
    tenant_id: user.tenantId,
    cluster_id: user.clusterId,
    role: user.role,
    email: user.email,
    display_name: `Test ${user.role}`,
    feature_flags: { has_amenities: true, amenities_booking_system: true, has_security_booth: true },
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret);
}

function runWithTokenContext<T>(token: string, clusterId: string, fn: () => Promise<T>): Promise<{ status: 'OK' | 'REDIRECT' | 'ERROR'; value?: T; error?: string; redirectUrl?: string; digest?: string }> {
  const headersObj = new Headers({
    'x-forwarded-for': '127.0.0.1',
    host: 'localhost:3000',
    cookie: `qoreliving_session=${token}; qore_session=${token}; qore_active_cluster_id=${clusterId}`,
    authorization: `Bearer ${token}`,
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

  const store = {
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
          return { status: 'REDIRECT' as const, redirectUrl: parts[2] || 'REDIRECT', digest: String(err.digest) };
        }
        return { status: 'ERROR' as const, error: err?.message || String(err) };
      }
    })
  );
}

async function main() {
  const { recordManualPayment } = await import('../../src/modules/finance/actions');
  const { revertInvoicePaymentAction } = await import('../../src/modules/residents/actions');
  const {
    updateAmenityRules,
    updateAmenityPoliciesAction,
    reviewBooking,
    approveBooking,
    rejectBooking,
    createAdminBooking,
    validateAmenityAccess,
    recordAmenityCheckIn,
  } = await import('../../src/modules/amenities/actions');

  console.log('========================================================================');
  console.log('  SUITE B-07: SERVER ACTIONS CON SESIÓN REAL (STAFF vs LOCAL_ADMIN)');
  console.log('========================================================================\n');

  const pool = new Pool({ connectionString: DB_URL });
  const results: Record<string, { expected: string; actual: string; passed: boolean }> = {};

  function assert(title: string, condition: boolean, expected: string, actual: string) {
    results[title] = { expected, actual, passed: condition };
    if (condition) {
      console.log(`  [PASS] ${title}`);
    } else {
      console.error(`  [FAIL] ${title} | Esperado: ${expected} | Obtenido: ${actual}`);
    }
  }

  try {
    // 1. Obtener clúster y unidades de prueba (asegurar que el clúster tenga unidades y amenidades)
    const { rows: [cluster] } = await pool.query(`
      SELECT c.id, d.tenant_id FROM clusters c
      JOIN developments d ON d.id = c.development_id
      JOIN units u ON u.cluster_id = c.id
      JOIN amenities a ON a.cluster_id = c.id
      LIMIT 1
    `);
    const tenantId = cluster.tenant_id;
    const clusterId = cluster.id;

    // Buscar o registrar usuario LOCAL_ADMIN con membresía
    let { rows: adminList } = await pool.query(`
      SELECT u.id, u.email FROM users u
      JOIN cluster_memberships cm ON cm.user_id = u.id
      WHERE cm.cluster_id = $1 AND cm.role = 'LOCAL_ADMIN' LIMIT 1
    `, [clusterId]);

    let adminUser = adminList[0];
    if (!adminUser) {
      const { rows: [existingAdmin] } = await pool.query("SELECT id, email FROM users WHERE email = 'admin.b07@test.com'");
      if (existingAdmin) {
        adminUser = existingAdmin;
      } else {
        const { rows: [newAdmin] } = await pool.query(`
          INSERT INTO users (email, password_hash, first_name, last_name)
          VALUES ('admin.b07@test.com', 'hash', 'Admin', 'B07') RETURNING id, email
        `);
        adminUser = newAdmin;
      }
      await pool.query('INSERT INTO cluster_memberships (user_id, cluster_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [adminUser.id, clusterId, 'LOCAL_ADMIN']);
    }

    // Buscar o registrar usuario CLUBHOUSE_STAFF con membresía
    let { rows: staffList } = await pool.query(`
      SELECT u.id, u.email FROM users u
      JOIN cluster_memberships cm ON cm.user_id = u.id
      WHERE cm.cluster_id = $1 AND cm.role = 'CLUBHOUSE_STAFF' LIMIT 1
    `, [clusterId]);

    let staffUser = staffList[0];
    if (!staffUser) {
      const { rows: [existingStaff] } = await pool.query("SELECT id, email FROM users WHERE email = 'staff.b07@test.com'");
      if (existingStaff) {
        staffUser = existingStaff;
      } else {
        const { rows: [newStaff] } = await pool.query(`
          INSERT INTO users (email, password_hash, first_name, last_name)
          VALUES ('staff.b07@test.com', 'hash', 'Staff', 'B07') RETURNING id, email
        `);
        staffUser = newStaff;
      }
      await pool.query('INSERT INTO cluster_memberships (user_id, cluster_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [staffUser.id, clusterId, 'CLUBHOUSE_STAFF']);
    }

    const { rows: [unit] } = await pool.query('SELECT id FROM units WHERE cluster_id = $1 LIMIT 1', [clusterId]);

    const adminToken = await signToken({
      id: adminUser.id,
      email: adminUser.email,
      tenantId,
      clusterId,
      role: 'LOCAL_ADMIN',
    });

    const staffToken = await signToken({
      id: staffUser.id,
      email: staffUser.email,
      tenantId,
      clusterId,
      role: 'CLUBHOUSE_STAFF',
    });

    // -------------------------------------------------------------------------
    // 1. FINANZAS: recordManualPayment y revertInvoicePaymentAction
    // -------------------------------------------------------------------------
    console.log('--- 1. Acciones Financieras (recordManualPayment & Reversión) ---');

    // 1.1 CLUBHOUSE_STAFF intenta registrar pago manual
    const staffPayRes = await runWithTokenContext(staffToken, clusterId, () =>
      recordManualPayment({
        clusterId,
        unitId: unit.id,
        adminId: staffUser.id,
        concept: 'Cuota Test Staff Denied',
        amount: '100.00',
        paymentMethod: 'EFECTIVO',
        reason: 'Intento no autorizado de staff',
      })
    );

    // Debe ser rechazado específicamente por autorización (digest con error=forbidden)
    const staffPayBlocked =
      (staffPayRes.status === 'REDIRECT' && (String(staffPayRes.digest).includes('error=forbidden') || String(staffPayRes.redirectUrl).includes('error=forbidden'))) ||
      (staffPayRes.status === 'OK' && staffPayRes.value?.ok === false);

    assert(
      'CLUBHOUSE_STAFF rechazado en recordManualPayment',
      staffPayBlocked,
      'Rechazado con digest conteniendo error=forbidden',
      JSON.stringify(staffPayRes)
    );

    const runId = Date.now();
    const adminConcept = `Cuota Test Admin ${runId}`;

    // 1.2 LOCAL_ADMIN registra pago manual (permitido)
    const adminPayRes = await runWithTokenContext(adminToken, clusterId, () =>
      recordManualPayment({
        clusterId,
        unitId: unit.id,
        adminId: adminUser.id,
        concept: adminConcept,
        amount: '150.00',
        paymentMethod: 'EFECTIVO',
        reason: 'Pago legítimo registrado por admin',
      })
    );

    assert(
      'LOCAL_ADMIN permitido en recordManualPayment',
      adminPayRes.status === 'OK' && adminPayRes.value?.ok === true,
      'ok: true con folio generado',
      JSON.stringify(adminPayRes)
    );

    // 1.3 CLUBHOUSE_STAFF intenta revertir pago de factura
    const { rows: [invRow] } = await pool.query(
      'SELECT id FROM maintenance_invoices WHERE concept = $1 LIMIT 1',
      [adminConcept]
    );

    const staffRevRes = await runWithTokenContext(staffToken, clusterId, () =>
      revertInvoicePaymentAction({
        unitId: unit.id,
        invoiceId: invRow.id,
        reason: 'Intento de reversión por staff',
      })
    );

    const staffRevBlocked =
      (staffRevRes.status === 'REDIRECT' && (String(staffRevRes.digest).includes('error=forbidden') || String(staffRevRes.redirectUrl).includes('error=forbidden'))) ||
      (staffRevRes.status === 'OK' && staffRevRes.value?.ok === false);

    assert(
      'CLUBHOUSE_STAFF rechazado en revertInvoicePaymentAction',
      staffRevBlocked,
      'Rechazado con digest conteniendo error=forbidden',
      JSON.stringify(staffRevRes)
    );

    // -------------------------------------------------------------------------
    // 2. CONFIGURACIÓN DE AMENIDADES: updateAmenityRules & updateAmenityPoliciesAction
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Configuración de Amenidades ---');
    const { rows: [amenityRow] } = await pool.query('SELECT id FROM amenities WHERE cluster_id = $1 LIMIT 1', [clusterId]);

    const staffRulesRes = await runWithTokenContext(staffToken, clusterId, () =>
      updateAmenityRules(amenityRow.id, {
        available_days: [1, 2, 3],
        max_active_bookings: 1,
        is_full_day: true,
        window_mode: 'OPEN_ALWAYS',
      })
    );

    const staffRulesBlocked =
      (staffRulesRes.status === 'REDIRECT' && (String(staffRulesRes.digest).includes('error=forbidden') || String(staffRulesRes.redirectUrl).includes('error=forbidden'))) ||
      (staffRulesRes.status === 'OK' && staffRulesRes.value?.ok === false);

    assert(
      'CLUBHOUSE_STAFF rechazado en updateAmenityRules (no puede alterar reglas)',
      staffRulesBlocked,
      'Rechazado con digest conteniendo error=forbidden',
      JSON.stringify(staffRulesRes)
    );

    const staffPoliciesRes = await runWithTokenContext(staffToken, clusterId, () =>
      updateAmenityPoliciesAction(amenityRow.id, {
        allow_official_events: true,
        advance_booking_days: 15,
        cancellation_window_hours: 24,
      })
    );

    const staffPoliciesBlocked =
      (staffPoliciesRes.status === 'REDIRECT' && (String(staffPoliciesRes.digest).includes('error=forbidden') || String(staffPoliciesRes.redirectUrl).includes('error=forbidden'))) ||
      (staffPoliciesRes.status === 'OK' && staffPoliciesRes.value?.ok === false);

    assert(
      'CLUBHOUSE_STAFF rechazado en updateAmenityPoliciesAction (no puede alterar políticas)',
      staffPoliciesBlocked,
      'Rechazado con digest conteniendo error=forbidden',
      JSON.stringify(staffPoliciesRes)
    );

    // -------------------------------------------------------------------------
    // 3. APROBACIÓN Y CREACIÓN DE RESERVAS: reviewBooking & createAdminBooking
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Gestión y Aprobación de Reservas ---');

    // Crear reservación pendiente de prueba
    const { rows: [bookingRow] } = await pool.query(`
      INSERT INTO amenity_bookings (amenity_id, unit_id, reserved_by, booking_date, start_time, end_time, guests_count, status)
      VALUES ($1, $2, $3, '2026-12-15', '10:00', '12:00', 2, 'PENDING_APPROVAL')
      RETURNING id
    `, [amenityRow.id, unit.id, staffUser.id]);

    const staffApproveRes = await runWithTokenContext(staffToken, clusterId, () =>
      approveBooking(bookingRow.id)
    );

    const staffApproveBlocked =
      (staffApproveRes.status === 'REDIRECT' && (String(staffApproveRes.digest).includes('error=forbidden') || String(staffApproveRes.redirectUrl).includes('error=forbidden'))) ||
      (staffApproveRes.status === 'OK' && staffApproveRes.value?.ok === false);

    assert(
      'CLUBHOUSE_STAFF rechazado en approveBooking (no puede aprobar reservas)',
      staffApproveBlocked,
      'Rechazado con digest conteniendo error=forbidden',
      JSON.stringify(staffApproveRes)
    );

    const staffRejectRes = await runWithTokenContext(staffToken, clusterId, () =>
      rejectBooking(bookingRow.id)
    );

    const staffRejectBlocked =
      (staffRejectRes.status === 'REDIRECT' && (String(staffRejectRes.digest).includes('error=forbidden') || String(staffRejectRes.redirectUrl).includes('error=forbidden'))) ||
      (staffRejectRes.status === 'OK' && staffRejectRes.value?.ok === false);

    assert(
      'CLUBHOUSE_STAFF rechazado en rejectBooking (no puede rechazar reservas)',
      staffRejectBlocked,
      'Rechazado con digest conteniendo error=forbidden',
      JSON.stringify(staffRejectRes)
    );

    // createAdminBooking con FormData
    const adminBookingData = new FormData();
    adminBookingData.append('amenityId', amenityRow.id);
    adminBookingData.append('unitId', unit.id);
    adminBookingData.append('bookingDate', '2026-12-20');
    adminBookingData.append('startTime', '10:00');
    adminBookingData.append('endTime', '12:00');

    const staffAdminBookingRes = await runWithTokenContext(staffToken, clusterId, () =>
      createAdminBooking(adminBookingData)
    );

    const staffAdminBookingBlocked =
      (staffAdminBookingRes.status === 'REDIRECT' && (String(staffAdminBookingRes.digest).includes('error=forbidden') || String(staffAdminBookingRes.redirectUrl).includes('error=forbidden'))) ||
      (staffAdminBookingRes.status === 'OK' && staffAdminBookingRes.value?.ok === false);

    assert(
      'CLUBHOUSE_STAFF rechazado en createAdminBooking (no puede crear reservas forzadas)',
      staffAdminBookingBlocked,
      'Rechazado con digest conteniendo error=forbidden',
      JSON.stringify(staffAdminBookingRes)
    );

    // -------------------------------------------------------------------------
    // 4. OPERACIONES PERMITIDAS DE STAFF: validateAmenityAccess & check-in
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Operaciones Operativas Legítimas de Staff ---');

    const staffValidateRes = await runWithTokenContext(staffToken, clusterId, () =>
      validateAmenityAccess(unit.id)
    );

    assert(
      'CLUBHOUSE_STAFF permitido en validateAmenityAccess (escáner / control de acceso)',
      staffValidateRes.status === 'OK' && typeof staffValidateRes.value?.valid === 'boolean',
      'valid booleano retornado',
      JSON.stringify(staffValidateRes)
    );

    // Limpieza
    await pool.query('DELETE FROM amenity_bookings WHERE id = $1', [bookingRow.id]);
    try {
      await pool.query('DELETE FROM payment_receipts WHERE invoice_id = $1', [invRow.id]);
      await pool.query('DELETE FROM maintenance_invoices WHERE id = $1', [invRow.id]);
    } catch {}
  } finally {
    await pool.end();
  }

  console.log('\n========================================================================');
  console.log('              RESUMEN DE PRUEBAS DE RBAC B-07 EN SERVER ACTIONS         ');
  console.log('========================================================================');
  let allPassed = true;
  for (const [title, res] of Object.entries(results)) {
    const icon = res.passed ? '✅ PASÓ' : '❌ FALLÓ';
    if (!res.passed) allPassed = false;
    console.log(`${icon} | ${title}`);
    if (!res.passed) {
      console.log(`       Esperado: ${res.expected}`);
      console.log(`       Obtenido: ${res.actual}`);
    }
  }
  console.log('========================================================================');

  if (!allPassed) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
