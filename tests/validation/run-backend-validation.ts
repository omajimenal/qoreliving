/**
 * Suite Exhaustiva de Validación Backend, Matriz RBAC, Aislamiento Multi-Tenant y Flujos Financieros (Fases B y D)
 * Ejecuta pruebas reales contra PostgreSQL 16 local (127.0.0.1:5439/qoreliving_db) y el servidor Next.js local (:3099).
 */
import { AsyncLocalStorage } from 'node:async_hooks';
(globalThis as any).AsyncLocalStorage = AsyncLocalStorage;

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { SignJWT } from 'jose';
import sharp from 'sharp';
import * as XLSX from 'xlsx';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq, sql } from 'drizzle-orm';
import * as schema from '../../src/shared/db/schema';
import { IDS } from './seed-validation';

const DB_URL =
  process.env.DATABASE_URL ||
  'postgresql://qoreadmin:qoresecret@127.0.0.1:5439/qoreliving_db';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3099';
const SESSION_SECRET =
  process.env.SESSION_SECRET || 'validation-only-32-byte-secret-key-2026';

// Inyectar requestAsyncStorage y staticGenerationAsyncStorage de Next.js 14 para poder invocar todas las Server Actions (incluyendo revalidatePath) en proceso
const { requestAsyncStorage } = require('../../node_modules/next/dist/client/components/request-async-storage.external.js');
const { staticGenerationAsyncStorage } = require('../../node_modules/next/dist/client/components/static-generation-async-storage.external.js');
const { RequestCookies } = require('../../node_modules/next/dist/compiled/@edge-runtime/cookies/index.js');

const defaultFlags: schema.FeatureFlags = {
  has_amenities: true,
  amenities_booking_system: true,
  has_security_booth: true,
  has_parcel_management: true,
  has_developer_warranty: true,
  enforce_solvency_for_qr: true,
  enable_voting_module: false,
};

export type TestRoleKey =
  | 'UNAUTH'
  | 'SUPERUSER'
  | 'TENANT_ADMIN_A'
  | 'TENANT_ADMIN_B'
  | 'LOCAL_ADMIN_A'
  | 'LOCAL_ADMIN_B'
  | 'CLUBHOUSE_STAFF_A'
  | 'SECURITY_GUARD_A'
  | 'RESIDENT_A1'
  | 'RESIDENT_A2_DELINQUENT'
  | 'RESIDENT_A3_FIRST_LOGIN'
  | 'RESIDENT_B1';

interface RoleDescriptor {
  userId: string;
  tenantId: string;
  clusterId: string;
  unitId?: string;
  role: string;
  email: string;
  displayName: string;
  mustChangePassword?: boolean;
}

export const ROLES: Record<Exclude<TestRoleKey, 'UNAUTH'>, RoleDescriptor> = {
  SUPERUSER: {
    userId: IDS.userSuper,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    role: 'SUPERUSER',
    email: 'superadmin@qoreliving.com',
    displayName: 'Platform Owner',
  },
  TENANT_ADMIN_A: {
    userId: IDS.userTenantA,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    role: 'TENANT_ADMIN',
    email: 'admin@sadasi.com',
    displayName: 'Tenant Admin Alfa',
  },
  TENANT_ADMIN_B: {
    userId: IDS.userTenantB,
    tenantId: IDS.tenantB,
    clusterId: IDS.clusterC_TenantB,
    role: 'TENANT_ADMIN',
    email: 'admin@beta.com',
    displayName: 'Tenant Admin Beta',
  },
  LOCAL_ADMIN_A: {
    userId: IDS.userAdminA,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    role: 'LOCAL_ADMIN',
    email: 'admin@senderos18.com',
    displayName: 'Admin Local Cluster A',
  },
  LOCAL_ADMIN_B: {
    userId: IDS.userAdminB,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterB,
    role: 'LOCAL_ADMIN',
    email: 'admin.b@senderos18.com',
    displayName: 'Admin Local Cluster B',
  },
  CLUBHOUSE_STAFF_A: {
    userId: IDS.userStaffA,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    role: 'CLUBHOUSE_STAFF',
    email: 'staff@senderos18.com',
    displayName: 'Staff Casa Club A',
  },
  SECURITY_GUARD_A: {
    userId: IDS.userGuardA,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    role: 'SECURITY_GUARD',
    email: 'guardia@senderos18.com',
    displayName: 'Guardia Caseta A',
  },
  RESIDENT_A1: {
    userId: IDS.userResidentA1,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    unitId: IDS.unitA1,
    role: 'RESIDENT_OWNER',
    email: 'residente1@senderos18.com',
    displayName: 'Juan Carlos Pérez (A1)',
  },
  RESIDENT_A2_DELINQUENT: {
    userId: IDS.userResidentA2,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    unitId: IDS.unitA2_Delinquent,
    role: 'RESIDENT_OWNER',
    email: 'residente2@senderos18.com',
    displayName: 'María Elena González (A2 Morosa)',
  },
  RESIDENT_A3_FIRST_LOGIN: {
    userId: IDS.userResidentA3_New,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterA,
    unitId: IDS.unitA3_FirstLogin,
    role: 'RESIDENT_OWNER',
    email: 'nuevo.residente@senderos18.com',
    displayName: 'Nuevo Residente (A3)',
    mustChangePassword: true,
  },
  RESIDENT_B1: {
    userId: IDS.userResidentB1,
    tenantId: IDS.tenantA,
    clusterId: IDS.clusterB,
    unitId: IDS.unitB1,
    role: 'RESIDENT_OWNER',
    email: 'residente.b1@senderos18.com',
    displayName: 'Pedro Sánchez (Cluster B)',
  },
};

export async function signRoleToken(roleKey: Exclude<TestRoleKey, 'UNAUTH'>): Promise<string> {
  const desc = ROLES[roleKey];
  const secret = new TextEncoder().encode(SESSION_SECRET);
  return new SignJWT({
    tenant_id: desc.tenantId,
    cluster_id: desc.clusterId,
    unit_id: desc.unitId,
    role: desc.role,
    email: desc.email,
    display_name: desc.displayName,
    feature_flags: defaultFlags,
    must_change_password: Boolean(desc.mustChangePassword),
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(desc.userId)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret);
}

/**
 * Ejecuta una Server Action dentro de un contexto simulado de Next.js (requestAsyncStorage)
 * con las cookies correspondientes al rol especificado.
 */
async function runWithRoleContext<T>(
  roleKey: TestRoleKey,
  fn: () => Promise<T>,
  ip = '127.0.0.10'
): Promise<{ status: 'OK' | 'REDIRECT' | 'ERROR'; value?: T; redirectUrl?: string; error?: string }> {
  const headersObj = new Headers({
    'x-forwarded-for': ip,
    host: 'localhost:3099',
  });

  if (roleKey !== 'UNAUTH') {
    const token = await signRoleToken(roleKey);
    const clusterId = ROLES[roleKey].clusterId;
    headersObj.set(
      'cookie',
      `qoreliving_session=${token}; qore_session=${token}; qore_active_cluster_id=${clusterId}`
    );
  }

  const reqCookies = new RequestCookies(headersObj);
  // Añadir métodos mutadores (.set / .delete) que las Server Actions invocan en cookies()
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
        return { status: 'OK', value };
      } catch (err: any) {
        if (err?.digest && String(err.digest).startsWith('NEXT_REDIRECT')) {
          const parts = String(err.digest).split(';');
          return { status: 'REDIRECT', redirectUrl: parts[2] || 'REDIRECT' };
        }
        return { status: 'ERROR', error: err?.message || String(err) };
      }
    })
  );
}

async function main() {
  const pool = new Pool({ connectionString: DB_URL, ssl: false });
  const db = drizzle(pool, { schema });
  const report: Record<string, any> = {
    timestamp: new Date().toISOString(),
    rlsVerification: {},
    apiEndpoints: [],
    serverActions: [],
    multiTenantIsolation: [],
    financialFlows: {},
  };

  console.log('===================================================================');
  console.log('🚀 INICIANDO VALIDACIÓN BACKEND, RBAC, MULTI-TENANT Y FINANZAS');
  console.log('===================================================================');

  // Diagnóstico inicial de estado de Unidad A1 (Casa 01)
  {
    const unitRow = await pool.query(
      'SELECT id, unit_number, current_balance, solvency_status FROM units WHERE id = $1',
      [IDS.unitA1]
    );
    const invoicesRows = await pool.query(
      'SELECT id, concept, amount, due_date, status FROM maintenance_invoices WHERE unit_id = $1 ORDER BY due_date ASC',
      [IDS.unitA1]
    );
    const bookingsRows = await pool.query(
      'SELECT id, amenity_id, booking_date, start_time, end_time, status FROM amenity_bookings WHERE unit_id = $1 ORDER BY booking_date ASC',
      [IDS.unitA1]
    );
    console.log('[DIAGNÓSTICO INICIAL BD] Estado de Unidad A1:', {
      unit: unitRow.rows[0] || null,
      invoicesCount: invoicesRows.rowCount,
      invoices: invoicesRows.rows,
      bookingsCount: bookingsRows.rowCount,
      bookings: bookingsRows.rows,
    });
  }

  // =========================================================================
  // 1. VERIFICACIÓN H-01: RLS EN POSTGRESQL (qoreadmin vs rol sin BYPASSRLS)
  // =========================================================================
  console.log('\n--- [1] Verificando H-01: Comportamiento de RLS en PostgreSQL ---');
  await pool.query(`
    DO $$ BEGIN
      CREATE ROLE qore_app_nobyprls LOGIN PASSWORD 'apppass' NOBYPASSRLS;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
    GRANT USAGE ON SCHEMA public TO qore_app_nobyprls;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO qore_app_nobyprls;
  `);

  const ownerUnitsCount = await pool.query('SELECT count(*)::int AS cnt FROM units');
  const ownerAnnouncementsCount = await pool.query('SELECT count(*)::int AS cnt FROM announcements');

  const noByprlsPool = new Pool({
    connectionString: DB_URL.replace('qoreadmin:qoresecret', 'qore_app_nobyprls:apppass'),
    ssl: false,
  });
  const rlsWithoutSetConfig = await noByprlsPool.query('SELECT count(*)::int AS cnt FROM units');
  const rlsVisitorPassesNoPolicy = await noByprlsPool.query(
    'SELECT count(*)::int AS cnt FROM cluster_memberships'
  );
  await noByprlsPool.end();

  report.rlsVerification = {
    asOwnerQoreadmin_UnitsVisible: ownerUnitsCount.rows[0].cnt,
    asAppRoleWithoutSetConfig_UnitsVisible: rlsWithoutSetConfig.rows[0].cnt,
    asAppRole_TableWithoutRLS_ClusterMembershipsVisible: rlsVisitorPassesNoPolicy.rows[0].cnt,
  };
  console.log('Resultado H-01 (RLS):', JSON.stringify(report.rlsVerification));

  // =========================================================================
  // 2. ENDPOINTS HTTP (/api/*) - CASO FELIZ, ENTRADA INVÁLIDA, SIN SESIÓN, ROL INCORRECTO
  // =========================================================================
  console.log('\n--- [2] Probando los 8 Route Handlers (/api/*) contra ' + BASE_URL + ' ---');
  const tokenResidentA1 = await signRoleToken('RESIDENT_A1');
  const tokenResidentB1 = await signRoleToken('RESIDENT_B1');
  const tokenAdminA = await signRoleToken('LOCAL_ADMIN_A');
  const tokenAdminB = await signRoleToken('LOCAL_ADMIN_B');
  const tokenGuardA = await signRoleToken('SECURITY_GUARD_A');

  const cookieHeader = (tok: string, clusterId: string) =>
    `qoreliving_session=${tok}; qore_session=${tok}; qore_active_cluster_id=${clusterId}`;

  // 2.1 GET /api/health
  {
    const res = await fetch(`${BASE_URL}/api/health`);
    const body = await res.json();
    report.apiEndpoints.push({
      endpoint: 'GET /api/health',
      case: 'Happy Path',
      status: res.status,
      body,
    });
    console.log('GET /api/health ->', res.status, JSON.stringify(body));
  }

  // 2.2 GET /api/admin/unidades/plantilla (B-11 / H-06: Sin autenticación vs rol residente vs rol admin)
  {
    const resUnauthCsv = await fetch(`${BASE_URL}/api/admin/unidades/plantilla`);
    const resUnauthXlsx = await fetch(`${BASE_URL}/api/admin/unidades/plantilla?format=xlsx`);
    const resResident = await fetch(`${BASE_URL}/api/admin/unidades/plantilla`, {
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
    });
    const resAdminCsv = await fetch(`${BASE_URL}/api/admin/unidades/plantilla`, {
      headers: { cookie: cookieHeader(tokenAdminA, IDS.clusterA) },
    });
    const textCsv = await resAdminCsv.text();
    const resAdminXlsx = await fetch(`${BASE_URL}/api/admin/unidades/plantilla?format=xlsx`, {
      headers: { cookie: cookieHeader(tokenAdminA, IDS.clusterA) },
    });
    report.apiEndpoints.push({
      endpoint: 'GET /api/admin/unidades/plantilla',
      case: 'Regression B-11 / H-06 (Unauth -> 401, Resident -> 403, Admin -> 200)',
      unauthStatusCsv: resUnauthCsv.status,
      unauthStatusXlsx: resUnauthXlsx.status,
      residentRoleStatus: resResident.status,
      adminStatusCsv: resAdminCsv.status,
      adminStatusXlsx: resAdminXlsx.status,
      csvPreview: textCsv.slice(0, 85),
    });
    console.log(
      'GET /api/admin/unidades/plantilla (B-11/H-06) -> UnauthCSV:',
      resUnauthCsv.status,
      'UnauthXLSX:',
      resUnauthXlsx.status,
      'Resident:',
      resResident.status,
      'AdminCSV:',
      resAdminCsv.status,
      'AdminXLSX:',
      resAdminXlsx.status
    );
  }

  // 2.3 POST /api/upload (H-05: Sin sesión, archivo inválido, y con sesión sin Supabase configurado)
  {
    const pngBuf = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .png()
      .toBuffer();

    // a) Sin sesión
    const fd1 = new FormData();
    fd1.append('file', new Blob([pngBuf], { type: 'image/png' }), 'evidencia.png');
    const rUnauth = await fetch(`${BASE_URL}/api/upload`, { method: 'POST', body: fd1 });

    // b) MIME inválido
    const fd2 = new FormData();
    fd2.append('file', new Blob([Buffer.from('hello')], { type: 'text/plain' }), 'mal.txt');
    const rInvalid = await fetch(`${BASE_URL}/api/upload`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
      body: fd2,
    });

    // c) Caso feliz con imagen válida pero sin Supabase Storage configurado (H-05)
    const fd3 = new FormData();
    fd3.append('file', new Blob([pngBuf], { type: 'image/png' }), 'evidencia.png');
    fd3.append('folder', 'tickets');
    const rHappy = await fetch(`${BASE_URL}/api/upload`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
      body: fd3,
    });
    const rHappyBody = await rHappy.json();

    report.apiEndpoints.push({
      endpoint: 'POST /api/upload',
      unauthStatus: rUnauth.status,
      invalidMimeStatus: rInvalid.status,
      validFileStatus_H05: rHappy.status,
      validFileBody_H05: rHappyBody,
    });
    console.log(
      'POST /api/upload -> Unauth:',
      rUnauth.status,
      'InvalidMIME:',
      rInvalid.status,
      'ValidFile (H-05):',
      rHappy.status,
      JSON.stringify(rHappyBody)
    );
  }

  // 2.4 POST /api/payments/upload-receipt
  let uploadedReceiptPath = '';
  {
    const receiptPng = await sharp({
      create: { width: 400, height: 300, channels: 3, background: { r: 240, g: 248, b: 255 } },
    })
      .jpeg()
      .toBuffer();

    // a) Sin sesión -> 401
    const fdUnauth = new FormData();
    fdUnauth.append('file', new Blob([receiptPng], { type: 'image/jpeg' }), 'comp.jpg');
    const rUnauth = await fetch(`${BASE_URL}/api/payments/upload-receipt`, {
      method: 'POST',
      body: fdUnauth,
    });

    // b) Rol incorrecto (LOCAL_ADMIN sin unidad residente) -> 403
    const fdWrongRole = new FormData();
    fdWrongRole.append('file', new Blob([receiptPng], { type: 'image/jpeg' }), 'comp.jpg');
    const rWrongRole = await fetch(`${BASE_URL}/api/payments/upload-receipt`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenAdminA, IDS.clusterA) },
      body: fdWrongRole,
    });

    // c) Entrada inválida (archivo texto) -> 400
    const fdBad = new FormData();
    fdBad.append('file', new Blob([Buffer.from('not-an-image')], { type: 'text/plain' }), 'x.txt');
    const rBad = await fetch(`${BASE_URL}/api/payments/upload-receipt`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
      body: fdBad,
    });

    // d) Caso feliz (Residente A1, con GEMINI_API_KEY vacío -> activa fallback manual seguro y guarda en disco)
    const fdOk = new FormData();
    fdOk.append('file', new Blob([receiptPng], { type: 'image/jpeg' }), 'comp.jpg');
    const rOk = await fetch(`${BASE_URL}/api/payments/upload-receipt`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
      body: fdOk,
    });
    const rOkBody = await rOk.json();
    if (rOkBody.ok) {
      uploadedReceiptPath = rOkBody.receiptPath;
    }

    report.apiEndpoints.push({
      endpoint: 'POST /api/payments/upload-receipt',
      unauthStatus: rUnauth.status,
      wrongRoleStatus: rWrongRole.status,
      invalidFileStatus: rBad.status,
      happyStatus: rOk.status,
      happyBody: rOkBody,
    });
    console.log(
      'POST /api/payments/upload-receipt -> Unauth:',
      rUnauth.status,
      'WrongRole(Admin):',
      rWrongRole.status,
      'InvalidFile:',
      rBad.status,
      'HappyPath:',
      rOk.status,
      JSON.stringify(rOkBody)
    );
  }

  // 2.5 POST /api/payments/confirm-receipt (Caso feliz, input inválido, sin sesión, rol incorrecto, cross-cluster y duplicado concurrente)
  let createdProofId = '';
  {
    // a) Sin sesión -> 401
    const rUnauth = await fetch(`${BASE_URL}/api/payments/confirm-receipt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    // b) Rol incorrecto (Guardia) -> 403
    const rWrongRole = await fetch(`${BASE_URL}/api/payments/confirm-receipt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookieHeader(tokenGuardA, IDS.clusterA),
      },
      body: JSON.stringify({}),
    });

    // c) Input inválido (monto negativo) -> 400
    const rInvalid = await fetch(`${BASE_URL}/api/payments/confirm-receipt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookieHeader(tokenResidentA1, IDS.clusterA),
      },
      body: JSON.stringify({
        receiptPath: uploadedReceiptPath,
        tracking_key: 'SPEI123456',
        amount: -100,
        date: '2026-11-20',
        bank: 'BBVA',
        chargeId: IDS.invoiceA1_Pending,
      }),
    });

    // d) Ataque Cross-Cluster: Residente A1 intenta pagar una factura de Cluster B (IDS.invoiceB2_Overdue) -> 404 CHARGE_NOT_PAYABLE
    const rCrossCluster = await fetch(`${BASE_URL}/api/payments/confirm-receipt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookieHeader(tokenResidentA1, IDS.clusterA),
      },
      body: JSON.stringify({
        receiptPath: uploadedReceiptPath,
        tracking_key: 'SPEI-CROSS-999',
        amount: 950,
        date: '2026-11-20',
        bank: 'BBVA',
        chargeId: IDS.invoiceB2_Overdue,
      }),
    });

    // e) Caso feliz + Prueba de Concurrencia (2 peticiones simultáneas con la misma tracking_key 'SPEI-VAL-0001')
    const payloadConfirm = {
      receiptPath: uploadedReceiptPath,
      tracking_key: 'SPEI-VAL-0001',
      amount: 850,
      date: '2026-11-20',
      bank: 'Inbursa',
      chargeId: IDS.invoiceA1_Pending,
    };

    const [c1, c2] = await Promise.all([
      fetch(`${BASE_URL}/api/payments/confirm-receipt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader(tokenResidentA1, IDS.clusterA),
        },
        body: JSON.stringify(payloadConfirm),
      }),
      fetch(`${BASE_URL}/api/payments/confirm-receipt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader(tokenResidentA1, IDS.clusterA),
        },
        body: JSON.stringify(payloadConfirm),
      }),
    ]);
    const b1 = await c1.json();
    const b2 = await c2.json();
    createdProofId = b1.ok ? b1.paymentId : b2.paymentId;

    report.apiEndpoints.push({
      endpoint: 'POST /api/payments/confirm-receipt',
      unauthStatus: rUnauth.status,
      wrongRoleStatus: rWrongRole.status,
      invalidInputStatus: rInvalid.status,
      crossClusterStatus: rCrossCluster.status,
      concurrencyStatuses: [c1.status, c2.status],
      concurrencyBodies: [b1, b2],
    });
    console.log(
      'POST /api/payments/confirm-receipt -> Unauth:',
      rUnauth.status,
      'WrongRole:',
      rWrongRole.status,
      'Invalid:',
      rInvalid.status,
      'CrossCluster:',
      rCrossCluster.status,
      'Concurrency [c1, c2]:',
      [c1.status, c2.status],
      JSON.stringify([b1, b2])
    );
  }

  // 2.6 GET /api/payments/receipt-view/[...path] (Sin sesión, Residente B1 cross-unit, Admin B cross-cluster, Residente A1 dueño)
  {
    const viewUrl = `${BASE_URL}/api/payments/receipt-view/${uploadedReceiptPath}`;
    const rUnauth = await fetch(viewUrl);
    const rOtherResident = await fetch(viewUrl, {
      headers: { cookie: cookieHeader(tokenResidentB1, IDS.clusterB) },
    });
    const rOtherClusterAdmin = await fetch(viewUrl, {
      headers: { cookie: cookieHeader(tokenAdminB, IDS.clusterB) },
    });
    const rOwner = await fetch(viewUrl, {
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
    });

    report.apiEndpoints.push({
      endpoint: 'GET /api/payments/receipt-view/[...path]',
      unauthStatus: rUnauth.status,
      crossUnitResidentB1Status: rOtherResident.status,
      crossClusterAdminBStatus: rOtherClusterAdmin.status,
      ownerResidentA1Status: rOwner.status,
      contentType: rOwner.headers.get('content-type'),
    });
    console.log(
      'GET /api/payments/receipt-view -> Unauth:',
      rUnauth.status,
      'CrossUnit(ResB1):',
      rOtherResident.status,
      'CrossCluster(AdminB):',
      rOtherClusterAdmin.status,
      'Owner(ResA1):',
      rOwner.status
    );
  }

  // 2.7 POST /api/admin/payments/review-proof (Sin sesión, Residente, Admin B cross-cluster, Input inválido, y Doble Aprobación Concurrente por Admin A)
  {
    const rUnauth = await fetch(`${BASE_URL}/api/admin/payments/review-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proofId: createdProofId, action: 'APPROVE' }),
    });

    const rResident = await fetch(`${BASE_URL}/api/admin/payments/review-proof`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookieHeader(tokenResidentA1, IDS.clusterA),
      },
      body: JSON.stringify({ proofId: createdProofId, action: 'APPROVE' }),
    });

    const rCrossClusterAdminB = await fetch(`${BASE_URL}/api/admin/payments/review-proof`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookieHeader(tokenAdminB, IDS.clusterB),
      },
      body: JSON.stringify({ proofId: createdProofId, action: 'APPROVE' }),
    });

    const rInvalidRejectWithoutReason = await fetch(`${BASE_URL}/api/admin/payments/review-proof`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookieHeader(tokenAdminA, IDS.clusterA),
      },
      body: JSON.stringify({ proofId: createdProofId, action: 'REJECT', rejectionReason: '' }),
    });

    // Concurrencia: dos aprobaciones simultáneas del mismo proofId por Admin A
    const [a1, a2] = await Promise.all([
      fetch(`${BASE_URL}/api/admin/payments/review-proof`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader(tokenAdminA, IDS.clusterA),
        },
        body: JSON.stringify({ proofId: createdProofId, action: 'APPROVE' }),
      }),
      fetch(`${BASE_URL}/api/admin/payments/review-proof`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: cookieHeader(tokenAdminA, IDS.clusterA),
        },
        body: JSON.stringify({ proofId: createdProofId, action: 'APPROVE' }),
      }),
    ]);
    const ab1 = await a1.json();
    const ab2 = await a2.json();

    report.apiEndpoints.push({
      endpoint: 'POST /api/admin/payments/review-proof',
      unauthStatus: rUnauth.status,
      residentRoleStatus: rResident.status,
      crossClusterAdminBStatus: rCrossClusterAdminB.status,
      invalidRejectStatus: rInvalidRejectWithoutReason.status,
      concurrentApprovalsStatuses: [a1.status, a2.status],
      concurrentApprovalsBodies: [ab1, ab2],
    });
    console.log(
      'POST /api/admin/payments/review-proof -> Unauth:',
      rUnauth.status,
      'ResidentRole:',
      rResident.status,
      'CrossCluster(AdminB):',
      rCrossClusterAdminB.status,
      'InvalidReject:',
      rInvalidRejectWithoutReason.status,
      'ConcurrentApprovals [a1,a2]:',
      [a1.status, a2.status],
      JSON.stringify([ab1, ab2])
    );
  }

  // 2.8 POST /api/admin/unidades/importar (Sin sesión, Residente, Archivo vacío, Caso feliz Excel)
  {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        Manzana: 'Mz 18',
        Lote: 'Lt 01',
        Casa_Unidad: 'Casa 04',
        Nombre_Titular: 'Laura Méndez Importada',
        Email: 'laura.mendez@senderos18.com',
        Telefono: '5511223344',
        Saldo_Inicial: 0,
        Cuota_Mantenimiento: 850,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Padrón');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const fdUnauth = new FormData();
    fdUnauth.append('file', new Blob([xlsxBuf]), 'padron.xlsx');
    const rUnauth = await fetch(`${BASE_URL}/api/admin/unidades/importar`, {
      method: 'POST',
      body: fdUnauth,
    });

    const fdRes = new FormData();
    fdRes.append('file', new Blob([xlsxBuf]), 'padron.xlsx');
    const rRes = await fetch(`${BASE_URL}/api/admin/unidades/importar`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
      body: fdRes,
    });

    const rInvalid = await fetch(`${BASE_URL}/api/admin/unidades/importar`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenAdminA, IDS.clusterA) },
      body: new FormData(),
    });

    const fdHappy = new FormData();
    fdHappy.append('file', new Blob([xlsxBuf]), 'padron.xlsx');
    const rHappy = await fetch(`${BASE_URL}/api/admin/unidades/importar`, {
      method: 'POST',
      headers: { cookie: cookieHeader(tokenAdminA, IDS.clusterA) },
      body: fdHappy,
    });
    const rHappyBody = await rHappy.json();

    report.apiEndpoints.push({
      endpoint: 'POST /api/admin/unidades/importar',
      unauthStatus: rUnauth.status,
      residentRoleStatus: rRes.status,
      invalidEmptyStatus: rInvalid.status,
      happyStatus: rHappy.status,
      happyBody: rHappyBody,
    });
    console.log(
      'POST /api/admin/unidades/importar -> Unauth:',
      rUnauth.status,
      'ResidentRole:',
      rRes.status,
      'Invalid:',
      rInvalid.status,
      'HappyPath:',
      rHappy.status,
      JSON.stringify(rHappyBody)
    );
  }

  // =========================================================================
  // 3. REGRESIÓN B-08 / H-07: /recibos/[folio] SIN SESIÓN NI HASH (?h=) vs CON HASH VÁLIDO vs OTRO RESIDENTE
  // =========================================================================
  console.log('\n--- [3] Verificando B-08 / H-07: /recibos/REC-S18-2026-000001 sin sesión, con hash ?h=, y otro residente ---');
  {
    const rUnauth = await fetch(`${BASE_URL}/recibos/REC-S18-2026-000001`);
    const htmlUnauth = await rUnauth.text();
    const leaksPayerNameUnauth = htmlUnauth.includes('Juan Carlos Pérez (A1)');
    const showsProtectedGenericPage = htmlUnauth.includes('Comprobante Protegido');

    const rInvalidHash = await fetch(`${BASE_URL}/recibos/REC-S18-2026-000001?h=invalidhash123`);
    const htmlInvalidHash = await rInvalidHash.text();
    const leaksPayerNameInvalidHash = htmlInvalidHash.includes('Juan Carlos Pérez (A1)');

    const [recRow] = await db
      .select({ verificationHash: schema.paymentReceipts.verificationHash })
      .from(schema.paymentReceipts)
      .where(eq(schema.paymentReceipts.receiptFolio, 'REC-S18-2026-000001'))
      .limit(1);
    const validHash = recRow?.verificationHash || '';

    const rValidHash = await fetch(
      `${BASE_URL}/recibos/REC-S18-2026-000001?h=${encodeURIComponent(validHash)}`
    );
    const htmlValidHash = await rValidHash.text();
    const showsReceiptWithValidHash = htmlValidHash.includes('Juan Carlos Pérez (A1)');

    const rOtherRes = await fetch(`${BASE_URL}/recibos/REC-S18-2026-000001`, {
      headers: { cookie: cookieHeader(tokenResidentB1, IDS.clusterB) },
    });
    const htmlOtherRes = await rOtherRes.text();
    const blockedForOtherResident = htmlOtherRes.includes('Acceso No Autorizado');

    const rOwnerRes = await fetch(`${BASE_URL}/recibos/REC-S18-2026-000001`, {
      headers: { cookie: cookieHeader(tokenResidentA1, IDS.clusterA) },
    });
    const htmlOwnerRes = await rOwnerRes.text();
    const allowedForOwnerResident = htmlOwnerRes.includes('Juan Carlos Pérez (A1)');

    report.h07_ReceiptExposure = {
      unauthenticatedStatus: rUnauth.status,
      leaksPayerNameWithoutSessionOrHash: leaksPayerNameUnauth,
      showsProtectedGenericPageWithoutHash: showsProtectedGenericPage,
      leaksPayerNameWithInvalidHash: leaksPayerNameInvalidHash,
      showsReceiptWithValidVerificationHash: showsReceiptWithValidHash,
      authenticatedOtherResidentBlocked: blockedForOtherResident,
      authenticatedOwnerResidentAllowed: allowedForOwnerResident,
    };
    console.log('Resultado B-08/H-07 (/recibos/REC-S18-2026-000001):', JSON.stringify(report.h07_ReceiptExposure));
  }

  // =========================================================================
  // 4. PRUEBA DE SERVER ACTIONS, MATRIZ DE ROLES Y FUGAS MULTI-TENANT (H-03, H-11, etc.)
  // =========================================================================
  console.log('\n--- [4] Probando Server Actions, Matriz de Roles y Aislamiento Multi-Tenant ---');
  const amenitiesActions = await import('../../src/modules/amenities/actions');
  const financeActions = await import('../../src/modules/finance/actions');
  const residentsActions = await import('../../src/modules/residents/actions');
  const ticketsActions = await import('../../src/modules/tickets/actions');
  const parcelsActions = await import('../../src/modules/access-control/parcels');
  const qrActions = await import('../../src/modules/access-control/qr');
  const tenancyActions = await import('../../src/modules/tenancy/actions');
  const tenancyAdminActions = await import('../../src/modules/tenancy/admin-actions');
  const notificationsActions = await import('../../src/modules/notifications/actions');
  const committeeActions = await import('../../src/modules/admin/committee-actions');
  const lifecycleActions = await import('../../src/modules/admin/user-lifecycle-actions');

  // 4.1 Confirmación reproducible de H-03: reviewBooking invocado SIN SESIÓN y por RESIDENT_A1 sobre una reserva de Cluster B (IDS.bookingB1_Pending)
  {
    const beforeRow = await db
      .select({ status: schema.amenityBookings.status })
      .from(schema.amenityBookings)
      .where(eq(schema.amenityBookings.id, IDS.bookingB1_Pending));

    // Un residente de Cluster A (o incluso sin sesión) aprueba una reserva de Cluster B:
    const attackRes = await runWithRoleContext('RESIDENT_A1', () =>
      amenitiesActions.reviewBooking(IDS.bookingB1_Pending, 'APPROVE')
    );

    const afterRow = await db
      .select({ status: schema.amenityBookings.status })
      .from(schema.amenityBookings)
      .where(eq(schema.amenityBookings.id, IDS.bookingB1_Pending));

    // Restaurar a PENDING_APPROVAL tras documentar la evidencia
    await db
      .update(schema.amenityBookings)
      .set({ status: 'PENDING_APPROVAL' })
      .where(eq(schema.amenityBookings.id, IDS.bookingB1_Pending));

    report.h03_ReviewBookingExploit = {
      actor: 'RESIDENT_A1 (Cluster A)',
      targetBookingId: IDS.bookingB1_Pending,
      targetCluster: 'Cluster B',
      statusBefore: beforeRow[0]?.status,
      actionReturn: attackRes,
      statusAfterInDB: afterRow[0]?.status,
      vulnerabilityConfirmed: afterRow[0]?.status === 'CONFIRMED',
    };
    console.log('Resultado H-03 (reviewBooking sin auth/RBAC/clúster):', JSON.stringify(report.h03_ReviewBookingExploit));
  }

  // 4.2 Confirmación reproducible de H-11: TENANT_ADMIN_B consulta getAdministratorsAndClustersData() y ve administradores de Tenant A
  {
    const tenantBResult = await runWithRoleContext('TENANT_ADMIN_B', () =>
      tenancyAdminActions.getAdministratorsAndClustersData()
    );
    const leakedAdminsFromTenantA =
      tenantBResult.value?.administrators.filter((a: any) =>
        ['admin@sadasi.com', 'admin@senderos18.com', 'admin.b@senderos18.com'].includes(a.email)
      ) ?? [];

    report.h11_CrossTenantAdminList = {
      actor: 'TENANT_ADMIN_B (Tenant B)',
      totalAdminsReturned: tenantBResult.value?.administrators.length ?? 0,
      leakedAdminsFromTenantA: leakedAdminsFromTenantA.map((a: any) => ({
        email: a.email,
        role: a.role,
      })),
      vulnerabilityConfirmed: leakedAdminsFromTenantA.length > 0,
    };
    console.log('Resultado H-11 (getAdministratorsAndClustersData fuga cross-tenant):', JSON.stringify(report.h11_CrossTenantAdminList));
  }

  // 4.3 Prueba adicional de fuga multi-tenant en syncAdminClusterMembershipsAction (TENANT_ADMIN_B intenta modificar membresías de userAdminA de Tenant A)
  {
    // Inspeccionar si syncAdminClusterMembershipsAction valida que el userId y clusterIds pertenezcan al tenant del actor
    const crossTenantSync = await runWithRoleContext('TENANT_ADMIN_B', () =>
      tenancyAdminActions.syncAdminClusterMembershipsAction(IDS.userAdminA, [IDS.clusterA], 'LOCAL_ADMIN')
    );
    report.multiTenantIsolation.push({
      test: 'TENANT_ADMIN_B llama syncAdminClusterMembershipsAction sobre userAdminA (Tenant A)',
      result: crossTenantSync,
    });
    console.log('Cross-Tenant syncAdminClusterMembershipsAction:', JSON.stringify(crossTenantSync));
  }

  // 4.4 Prueba de Aislamiento Multi-Tenant (Cluster A -> Cluster B) en cada módulo
  const isolationTests = [
    {
      name: 'LOCAL_ADMIN_A intenta cobrar manualmente unidad de Cluster B (recordManualPayment)',
      run: () =>
        runWithRoleContext('LOCAL_ADMIN_A', () =>
          financeActions.recordManualPayment({
            unitId: IDS.unitB2_Delinquent,
            clusterId: IDS.clusterB,
            concept: 'Intento Cross-Cluster',
            amount: '950.00',
            paymentMethod: 'EFECTIVO',
            reason: 'Prueba de aislamiento cross-cluster',
            adminId: IDS.userAdminA,
          })
        ),
    },
    {
      name: 'LOCAL_ADMIN_A intenta ver detalle de unidad de Cluster B (getUnitDetail)',
      run: () =>
        runWithRoleContext('LOCAL_ADMIN_A', () => residentsActions.getUnitDetail(IDS.unitB1)),
    },
    {
      name: 'LOCAL_ADMIN_A intenta editar residente de Cluster B (updateResidentAndUnit)',
      run: () =>
        runWithRoleContext('LOCAL_ADMIN_A', () =>
          residentsActions.updateResidentAndUnit({
            unitId: IDS.unitB1,
            firstName: 'Hackeado',
            lastName: 'ClusterB',
            phone: '5500000000',
            email: 'hack@b.com',
            currentBalance: '0.00',
            solvencyStatus: 'SOLVENT',
          })
        ),
    },
    {
      name: 'LOCAL_ADMIN_A intenta actualizar ticket de Cluster B (updateTicketStatus)',
      run: () =>
        runWithRoleContext('LOCAL_ADMIN_A', () =>
          ticketsActions.updateTicketStatus({
            ticketId: IDS.ticketB1,
            newStatus: 'RESOLVED',
            technicianNotes: 'Intento cross-cluster',
            updatedBy: IDS.userAdminA,
          })
        ),
    },
    {
      name: 'SECURITY_GUARD_A intenta entregar paquete de Cluster B (deliverParcelWithPin)',
      run: () =>
        runWithRoleContext('SECURITY_GUARD_A', () =>
          parcelsActions.deliverParcelWithPin({
            parcelId: IDS.parcelB1,
            inputPin: '5678',
            guardId: IDS.userGuardA,
          })
        ),
    },
    {
      name: 'RESIDENT_A1 intenta revocar pase o leer paquetes de Unidad B1 (getResidentParcels)',
      run: () =>
        runWithRoleContext('RESIDENT_A1', () => parcelsActions.getResidentParcels(IDS.unitB1)),
    },
    {
      name: 'LOCAL_ADMIN_A intenta resetear contraseña de usuario en Cluster B (resetSubordinatePasswordAction)',
      run: () =>
        runWithRoleContext('LOCAL_ADMIN_A', () =>
          lifecycleActions.resetSubordinatePasswordAction(IDS.userResidentB1, IDS.clusterB)
        ),
    },
    {
      name: 'LOCAL_ADMIN_A intenta cambiar comité de residente en Cluster B (updateResidentCommitteeStatusAction)',
      run: () =>
        runWithRoleContext('LOCAL_ADMIN_A', () =>
          committeeActions.updateResidentCommitteeStatusAction(IDS.userResidentB1, IDS.clusterB, {
            committeeRole: 'PRESIDENTE',
            canHostEvents: true,
          })
        ),
    },
    {
      name: 'LOCAL_ADMIN_A intenta revertir pago de factura de Cluster B (revertInvoicePaymentAction)',
      run: () =>
        runWithRoleContext('LOCAL_ADMIN_A', () =>
          residentsActions.revertInvoicePaymentAction({
            unitId: IDS.unitB1,
            invoiceId: IDS.invoiceB1_Pending,
          })
        ),
    },
  ];

  for (const t of isolationTests) {
    const res = await t.run();
    report.multiTenantIsolation.push({ name: t.name, result: res });
    console.log(`[Isolation] ${t.name} ->`, JSON.stringify(res).slice(0, 220));
  }

  // Verificar si revertInvoicePaymentAction modificó invoiceB1_Pending de Cluster B!
  const [invB1AfterRevertAttempt] = await db
    .select({ status: schema.maintenanceInvoices.status })
    .from(schema.maintenanceInvoices)
    .where(eq(schema.maintenanceInvoices.id, IDS.invoiceB1_Pending));
  console.log(
    '⚠️ Estatus de invoiceB1_Pending (Cluster B) tras revertInvoicePaymentAction por LOCAL_ADMIN_A:',
    invB1AfterRevertAttempt?.status
  );
  report.revertInvoiceCrossClusterLeak = {
    invoiceId: IDS.invoiceB1_Pending,
    statusAfterAttackByAdminA: invB1AfterRevertAttempt?.status,
    leaked: invB1AfterRevertAttempt?.status === 'OVERDUE',
  };

  // Verificar inmutabilidad del trigger SQL en financial_audit_logs
  let auditImmutableTriggerWorks = false;
  try {
    await pool.query(`DELETE FROM financial_audit_logs;`);
  } catch (triggerErr: any) {
    auditImmutableTriggerWorks = String(triggerErr.message).includes('immutable');
    console.log('✅ Trigger financial_audit_logs_immutable verificado:', triggerErr.message);
  }
  report.financialFlows.auditImmutableTriggerWorks = auditImmutableTriggerWorks;

  // =========================================================================
  // 5. MATRIZ ROL × ACCIÓN (UNAUTH, RESIDENT_A1, SECURITY_GUARD_A, CLUBHOUSE_STAFF_A, LOCAL_ADMIN_A, TENANT_ADMIN_A, SUPERUSER)
  // =========================================================================
  console.log('\n--- [5] Ejecutando Matriz Completa Rol × Acción ---');
  const matrixRoles: TestRoleKey[] = [
    'UNAUTH',
    'RESIDENT_A1',
    'SECURITY_GUARD_A',
    'CLUBHOUSE_STAFF_A',
    'LOCAL_ADMIN_A',
    'TENANT_ADMIN_A',
    'SUPERUSER',
  ];

  const matrixActions: Array<{
    actionName: string;
    expectedRoles: TestRoleKey[];
    invoke: (role: TestRoleKey) => Promise<any>;
  }> = [
    {
      actionName: 'getPlatformOverviewMetrics (tenancy/actions)',
      expectedRoles: ['SUPERUSER'],
      invoke: (r) => runWithRoleContext(r, () => tenancyActions.getPlatformOverviewMetrics()),
    },
    {
      actionName: 'getPlatformStructure (tenancy/actions)',
      expectedRoles: ['TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) => runWithRoleContext(r, () => tenancyActions.getPlatformStructure()),
    },
    {
      actionName: 'getAdministratorsAndClustersData (tenancy/admin-actions)',
      expectedRoles: ['TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) =>
        runWithRoleContext(r, () => tenancyAdminActions.getAdministratorsAndClustersData()),
    },
    {
      actionName: 'getClusterUnitsWithResidents (residents/actions)',
      expectedRoles: ['CLUBHOUSE_STAFF_A', 'LOCAL_ADMIN_A', 'TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) =>
        runWithRoleContext(r, () => residentsActions.getClusterUnitsWithResidents(IDS.clusterA)),
    },
    {
      actionName: 'recordManualPayment (finance/actions)',
      expectedRoles: ['CLUBHOUSE_STAFF_A', 'LOCAL_ADMIN_A', 'TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) =>
        runWithRoleContext(r, () =>
          financeActions.recordManualPayment({
            unitId: IDS.unitA1,
            clusterId: IDS.clusterA,
            concept: `Prueba Matriz ${r}`,
            amount: '10.00',
            paymentMethod: 'EFECTIVO',
            reason: 'Prueba de matriz RBAC por rol',
            adminId: r === 'UNAUTH' ? IDS.userAdminA : ROLES[r].userId,
          })
        ),
    },
    {
      actionName: 'generateResidentDynamicQR (access-control/qr)',
      expectedRoles: ['RESIDENT_A1'],
      invoke: (r) =>
        runWithRoleContext(r, () =>
          qrActions.generateResidentDynamicQR(
            IDS.unitA1,
            r === 'UNAUTH' ? IDS.userResidentA1 : ROLES[r].userId
          )
        ),
    },
    {
      actionName: 'createVisitorPass (access-control/qr)',
      expectedRoles: ['RESIDENT_A1'],
      invoke: (r) =>
        runWithRoleContext(r, () =>
          qrActions.createVisitorPass({
            visitorName: 'Visitante Matriz',
            accessType: 'PEDESTRIAN',
            validityType: 'TODAY',
          })
        ),
    },
    {
      actionName: 'searchVisitorPasses (access-control/qr)',
      expectedRoles: ['SECURITY_GUARD_A', 'LOCAL_ADMIN_A', 'TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) => runWithRoleContext(r, () => qrActions.searchVisitorPasses('Casa')),
    },
    {
      actionName: 'getGuardParcels (access-control/parcels)',
      expectedRoles: ['SECURITY_GUARD_A', 'LOCAL_ADMIN_A', 'TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) => runWithRoleContext(r, () => parcelsActions.getGuardParcels()),
    },
    {
      actionName: 'getResidentParcels (access-control/parcels)',
      expectedRoles: ['RESIDENT_A1'],
      invoke: (r) => runWithRoleContext(r, () => parcelsActions.getResidentParcels(IDS.unitA1)),
    },
    {
      actionName: 'requestBooking (amenities/actions)',
      expectedRoles: ['RESIDENT_A1'],
      invoke: (r) =>
        runWithRoleContext(r, () =>
          amenitiesActions.requestBooking({
            amenityId: IDS.amenityGrillA,
            bookingDate: `2026-12-1${matrixRoles.indexOf(r) + 1}`,
            startTime: '10:00',
            endTime: '14:00',
            notes: 'Prueba matriz',
          })
        ),
    },
    {
      actionName: 'reviewBooking (amenities/actions) [H-03]',
      expectedRoles: ['LOCAL_ADMIN_A', 'TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) =>
        runWithRoleContext(r, () =>
          amenitiesActions.reviewBooking(IDS.bookingA1_Pending, 'APPROVE')
        ),
    },
    {
      actionName: 'createSupportTicket (tickets/actions)',
      expectedRoles: ['RESIDENT_A1'],
      invoke: (r) =>
        runWithRoleContext(r, () =>
          ticketsActions.createSupportTicket({
            category: 'COMMUNITY_MAINTENANCE',
            title: 'Ticket de prueba matriz',
            description: 'Descripción suficientemente larga para pasar validación.',
            priority: 'LOW',
          })
        ),
    },
    {
      actionName: 'getCommunityTickets (tickets/actions)',
      expectedRoles: ['LOCAL_ADMIN_A', 'TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) =>
        runWithRoleContext(r, () => ticketsActions.getCommunityTickets(IDS.clusterA, false)),
    },
    {
      actionName: 'getWarrantyTickets (tickets/actions)',
      expectedRoles: ['TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) =>
        runWithRoleContext(r, () => ticketsActions.getWarrantyTickets(IDS.tenantA)),
    },
    {
      actionName: 'sendAnnouncementAction CLUSTER_BROADCAST (notifications/actions)',
      expectedRoles: ['LOCAL_ADMIN_A', 'TENANT_ADMIN_A', 'SUPERUSER'],
      invoke: (r) =>
        runWithRoleContext(r, () =>
          notificationsActions.sendAnnouncementAction({
            scopeLevel: 'CLUSTER_BROADCAST',
            targetClusterId: IDS.clusterA,
            category: 'AVISO',
            title: 'Aviso Matriz',
            message: 'Mensaje de prueba de matriz de roles.',
          })
        ),
    },
  ];

  report.roleMatrix = [];
  for (const act of matrixActions) {
    const outcomes: Record<string, string> = {};
    for (const role of matrixRoles) {
      const res = await act.invoke(role);
      const val = res.value as any;
      const isAllowed =
        res.status === 'OK' &&
        !(val && typeof val === 'object' && ('ok' in val ? val.ok === false : 'success' in val ? val.success === false : false));
      outcomes[role] = isAllowed ? 'PERMITIDO' : `DENEGADO (${res.status === 'OK' ? (val?.error || val?.message || 'false') : res.redirectUrl || res.error})`;
    }
    report.roleMatrix.push({
      action: act.actionName,
      expectedRoles: act.expectedRoles,
      outcomes,
    });
    console.log(`[Matrix] ${act.actionName}:`, JSON.stringify(outcomes));
  }

  // =========================================================================
  // 6. FLUJOS END-TO-END (1 al 6)
  // =========================================================================
  console.log('\n--- [6] Ejecutando los 6 Flujos End-to-End ---');
  const authActions = await import('../../src/modules/auth/actions');
  const changePwdActions = await import('../../src/modules/auth/change-password-action');

  // Flujo E2E 1: Alta/Reseteo de Residente y Primer Login (Cambio obligatorio de contraseña)
  {
    const resetRes = await runWithRoleContext('LOCAL_ADMIN_A', () =>
      lifecycleActions.resetSubordinatePasswordAction(IDS.userResidentA3_New, IDS.clusterA)
    );
    const changeRes = await runWithRoleContext('RESIDENT_A3_FIRST_LOGIN', () =>
      changePwdActions.updateRequiredPasswordAction('NuevaClave2026!')
    );
    const [uAfter] = await db
      .select({ mustChangePassword: schema.users.mustChangePassword })
      .from(schema.users)
      .where(eq(schema.users.id, IDS.userResidentA3_New));

    report.e2eFlows = report.e2eFlows || {};
    report.e2eFlows.flow1_ResidentOnboardingAndFirstLogin = {
      resetByAdmin: resetRes,
      changeRequiredPasswordByResident: changeRes,
      mustChangePasswordInDBAfter: uAfter?.mustChangePassword,
    };
    console.log('E2E 1 (Onboarding & Primer Login):', JSON.stringify(report.e2eFlows.flow1_ResidentOnboardingAndFirstLogin));
  }

  // Flujo E2E 3: Reservación de Amenidad (Elegibilidad -> Solicitud -> Aprobación -> Check-in con Escáner QR)
  {
    const elig = await runWithRoleContext('LOCAL_ADMIN_A', () =>
      amenitiesActions.checkUnitAmenityEligibilityAction(IDS.unitA1, IDS.amenityClubA, '2026-12-12')
    );
    const reqBk = await runWithRoleContext('RESIDENT_A1', () =>
      amenitiesActions.requestBooking({
        amenityId: IDS.amenityClubA,
        bookingDate: '2026-12-12',
        startTime: '10:00',
        endTime: '22:00',
        notes: 'Evento Familiar E2E',
      })
    );
    const bookingId = reqBk.value?.bookingId || IDS.bookingA1_Pending;
    const appBk = await runWithRoleContext('LOCAL_ADMIN_A', () =>
      amenitiesActions.approveBooking(bookingId)
    );
    report.e2eFlows.flow3_AmenityBookingAndApproval = {
      eligibility: elig.value,
      requestBooking: reqBk.value,
      approveBooking: appBk.value,
    };
    console.log('E2E 3 (Reserva de Amenidad y Aprobación):', JSON.stringify(report.e2eFlows.flow3_AmenityBookingAndApproval));
  }

  // Flujo E2E 4: Pase de Visita QR y Validación en Caseta + Carnet QR de Residente Solvente vs Moroso
  {
    const passRes = await runWithRoleContext('RESIDENT_A1', () =>
      qrActions.createVisitorPass({
        visitorName: 'Carlos Visitante E2E',
        accessType: 'VEHICLE',
        vehiclePlates: 'ABC-123-D',
        validityType: 'TODAY',
      })
    );
    const token = passRes.value?.token || '';
    const verifyPassInClusterA = await runWithRoleContext('SECURITY_GUARD_A', () =>
      qrActions.verifyVisitorPass(token, IDS.clusterA)
    );
    const verifyPassInClusterB = await runWithRoleContext('SECURITY_GUARD_A', () =>
      qrActions.verifyVisitorPass(token, IDS.clusterB)
    );

    // Carnet QR de Residente Solvente (A1) vs Moroso (A2)
    const qrSolventToken = await runWithRoleContext('RESIDENT_A1', () =>
      qrActions.generateResidentDynamicQR(IDS.unitA1, IDS.userResidentA1)
    );
    const qrDelinquentToken = await runWithRoleContext('RESIDENT_A2_DELINQUENT', () =>
      qrActions.generateResidentDynamicQR(IDS.unitA2_Delinquent, IDS.userResidentA2)
    );
    const verifySolvent = await runWithRoleContext('SECURITY_GUARD_A', () =>
      qrActions.verifyAccessQR(qrSolventToken.value!, IDS.clusterA)
    );
    const verifyDelinquent = await runWithRoleContext('SECURITY_GUARD_A', () =>
      qrActions.verifyAccessQR(qrDelinquentToken.value!, IDS.clusterA)
    );

    report.e2eFlows.flow4_VisitorPassAndAccessQR = {
      createdPassUrl: passRes.value?.passUrl,
      verifyPassClusterA: verifyPassInClusterA.value,
      verifyPassClusterB_CrossCluster: verifyPassInClusterB.value,
      verifyResidentSolventA1: verifySolvent.value,
      verifyResidentDelinquentA2: verifyDelinquent.value,
    };
    console.log('E2E 4 (Pase de Visita y Carnet QR):', JSON.stringify(report.e2eFlows.flow4_VisitorPassAndAccessQR));
  }

  // Flujo E2E 5: Paquetería (Registro en Caseta -> Consulta por Residente -> Entrega con PIN incorrecto -> Entrega con PIN correcto)
  {
    const regParcel = await runWithRoleContext('SECURITY_GUARD_A', () =>
      parcelsActions.registerIncomingParcel({
        clusterId: IDS.clusterA,
        unitId: IDS.unitA1,
        courierCompany: 'Mercado Libre',
        trackingReference: 'MELI-998877',
        guardId: IDS.userGuardA,
      })
    );
    const parcelId = regParcel.value?.id!;
    const pin = regParcel.value?.pickupPin!;
    const wrongPinAttempt = await runWithRoleContext('SECURITY_GUARD_A', () =>
      parcelsActions.deliverParcelWithPin({
        parcelId,
        inputPin: '0000',
        guardId: IDS.userGuardA,
      })
    );
    const rightPinAttempt = await runWithRoleContext('SECURITY_GUARD_A', () =>
      parcelsActions.deliverParcelWithPin({
        parcelId,
        inputPin: pin,
        guardId: IDS.userGuardA,
      })
    );
    report.e2eFlows.flow5_ParcelManagement = {
      registered: regParcel.value,
      wrongPinAttempt,
      rightPinAttempt,
    };
    console.log('E2E 5 (Paquetería con PIN):', JSON.stringify(report.e2eFlows.flow5_ParcelManagement));
  }

  // Flujo E2E 6: Ticket de Incidencia (Creación -> Actualización por Admin a RESOLVED -> Confirmación y Calificación 5 estrellas por Residente)
  {
    const createTk = await runWithRoleContext('RESIDENT_A1', () =>
      ticketsActions.createSupportTicket({
        category: 'COMMUNITY_MAINTENANCE',
        reportCategory: 'COMMON_AREAS',
        title: 'Portón peatonal desajustado',
        description: 'El brazo hidráulico del portón peatonal no cierra completamente.',
        priority: 'HIGH',
      })
    );
    const tkId = createTk.value && 'ticketId' in createTk.value ? createTk.value.ticketId! : IDS.ticketA1;
    const resolveTk = await runWithRoleContext('LOCAL_ADMIN_A', () =>
      ticketsActions.updateTicketStatus({
        ticketId: tkId,
        newStatus: 'RESOLVED',
        technicianNotes: 'Se ajustó válvula del brazo hidráulico.',
        updatedBy: IDS.userAdminA,
      })
    );
    const confirmTk = await runWithRoleContext('RESIDENT_A1', () =>
      ticketsActions.confirmTicketResolution({
        ticketId: tkId,
        residentId: IDS.userResidentA1,
        rating: 5,
        feedback: 'Excelente atención, quedó funcionando perfecto.',
      })
    );
    report.e2eFlows.flow6_SupportTicketLifecycle = {
      created: createTk.value,
      resolvedByAdmin: resolveTk.value,
      confirmedByResident: confirmTk.value,
    };
    console.log('E2E 6 (Ciclo de Vida de Ticket):', JSON.stringify(report.e2eFlows.flow6_SupportTicketLifecycle));
  }

  // =========================================================================
  // 7. VERIFICACIÓN H-08: ARREGLOS EN MEMORIA CON CLÚSTER VACÍO En BD (Cluster C)
  // =========================================================================
  console.log('\n--- [7] Verificando H-08: Comportamiento de arreglos en memoria con clúster sin unidades en BD ---');
  {
    // Cluster C (en Tenant B) tiene 0 unidades y 0 reservas en PostgreSQL:
    const [dbUnitsInC] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.units)
      .where(eq(schema.units.clusterId, IDS.clusterC_TenantB));
    const [dbBookingsInC] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.amenityBookings)
      .innerJoin(schema.amenities, eq(schema.amenities.id, schema.amenityBookings.amenityId))
      .where(eq(schema.amenities.clusterId, IDS.clusterC_TenantB));

    const unitsReturnedByAction = await runWithRoleContext('TENANT_ADMIN_B', () =>
      residentsActions.getClusterUnitsWithResidents(IDS.clusterC_TenantB)
    );
    const bookingsReturnedByAction = await runWithRoleContext('TENANT_ADMIN_B', () =>
      amenitiesActions.getAllClusterBookings(IDS.clusterC_TenantB, false)
    );

    report.h08_InMemoryFallbackBehavior = {
      realUnitsInDB_ClusterC: dbUnitsInC.count,
      unitsReturnedByAction_ClusterC: unitsReturnedByAction.value?.length ?? 0,
      sampleSyntheticUnitId: unitsReturnedByAction.value?.[0]?.unitId,
      realBookingsInDB_ClusterC: dbBookingsInC.count,
      bookingsReturnedByAction_ClusterC: bookingsReturnedByAction.value?.length ?? 0,
      leakedMockBookingsFromClusterAIntoClusterC:
        bookingsReturnedByAction.value?.map((b: any) => ({
          id: b.id,
          unitNumber: b.unitNumber,
          residentName: b.residentName,
        })) ?? [],
    };
    console.log('Resultado H-08 (Arreglos en memoria con BD vacía en Cluster C):', JSON.stringify(report.h08_InMemoryFallbackBehavior));
  }

  // =========================================================================
  // 8. SUITE EXPLÍCITA DE REGRESIÓN (B-01, B-02, B-04, B-10, B-08, B-11, B-06, B-09)
  // =========================================================================
  console.log('\n--- [8] Suite de Pruebas de Regresión de Seguridad ---');

  // 8.1 Prueba de regresión de cookie firmada con secreto antiguo (middleware limpia cookies y redirige a /login sin 500 ni bucle)
  const oldSecretToken = await new SignJWT({
    tenant_id: IDS.tenantA,
    cluster_id: IDS.clusterA,
    unit_id: IDS.unitA1,
    role: 'RESIDENT_OWNER',
    email: 'residente1@senderos18.com',
    display_name: 'Juan Carlos Pérez (A1)',
    feature_flags: defaultFlags,
    must_change_password: false,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(IDS.userResidentA1)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(new TextEncoder().encode('legacy-rotated-secret-key-no-longer-valid'));

  const resOldCookieProtected = await fetch(`${BASE_URL}/residente`, {
    headers: {
      cookie: `qoreliving_session=${oldSecretToken}; qore_session=${oldSecretToken}; qore_active_cluster_id=${IDS.clusterA}`,
    },
    redirect: 'manual',
  });
  const setCookieProtected = resOldCookieProtected.headers.get('set-cookie') || '';
  const redirectsToLoginOnOldCookie =
    resOldCookieProtected.status === 307 &&
    (resOldCookieProtected.headers.get('location') || '').includes('/login');
  const clearsCookiesOnProtected =
    setCookieProtected.includes('qoreliving_session=;') ||
    setCookieProtected.includes('Max-Age=0') ||
    setCookieProtected.includes('Expires=Thu, 01 Jan 1970');

  const resOldCookieOnLogin = await fetch(`${BASE_URL}/login`, {
    headers: {
      cookie: `qoreliving_session=${oldSecretToken}; qore_session=${oldSecretToken}`,
    },
    redirect: 'manual',
  });
  const setCookieOnLogin = resOldCookieOnLogin.headers.get('set-cookie') || '';
  const noRedirectLoopOnLogin = resOldCookieOnLogin.status === 200;
  const clearsCookiesOnLogin =
    setCookieOnLogin.includes('qoreliving_session=;') ||
    setCookieOnLogin.includes('Max-Age=0') ||
    setCookieOnLogin.includes('Expires=Thu, 01 Jan 1970');

  report.oldSecretCookieRegression = {
    protectedRouteStatus: resOldCookieProtected.status,
    protectedRouteLocation: resOldCookieProtected.headers.get('location'),
    clearsCookiesOnProtected,
    loginRouteStatus: resOldCookieOnLogin.status,
    noRedirectLoopOnLogin,
    clearsCookiesOnLogin,
  };
  console.log('Resultado Regresión Cookie con Secreto Antiguo:', JSON.stringify(report.oldSecretCookieRegression));

  // 8.2 Pruebas Anti-Sobrerrestricción (Flujos legítimos multi-rol)
  const switchClusterActions = await import('../../src/shared/lib/cluster-actions');
  const dashboardActions = await import('../../src/modules/admin/dashboard-actions');

  // a) TENANT_ADMIN_A operando sobre todos los clústers de su propio tenant (Cluster A y Cluster B)
  const tenantAdminSwitchToClusterB = await runWithRoleContext('TENANT_ADMIN_A', () =>
    switchClusterActions.switchActiveClusterAction(IDS.clusterB)
  );
  const tenantAdminViewUnitInClusterA = await runWithRoleContext('TENANT_ADMIN_A', () =>
    residentsActions.getUnitDetail(IDS.unitA1)
  );
  const tenantAdminToggleFlagInClusterB = await runWithRoleContext('TENANT_ADMIN_A', () =>
    tenancyActions.toggleClusterFeatureFlag({
      clusterId: IDS.clusterB,
      flagKey: 'has_amenities',
      enabled: true,
    })
  );
  const tenantAdminAdminsList = await runWithRoleContext('TENANT_ADMIN_A', () =>
    tenancyAdminActions.getAdministratorsAndClustersData()
  );

  // b) LOCAL_ADMIN_A operando en su clúster asignado (Cluster A): dashboard, unidad, pago y reversión legítima
  const localAdminDashboardA = await runWithRoleContext('LOCAL_ADMIN_A', () =>
    dashboardActions.getLocalAdminDashboardData(IDS.clusterA)
  );
  const localAdminUnitDetailA = await runWithRoleContext('LOCAL_ADMIN_A', () =>
    residentsActions.getUnitDetail(IDS.unitA1)
  );

  // c) SUPERUSER con acceso global (Cluster A, Cluster B y Cluster C de Tenant B)
  const superuserUnitInClusterB = await runWithRoleContext('SUPERUSER', () =>
    residentsActions.getUnitDetail(IDS.unitB1)
  );
  const superuserSwitchToClusterC = await runWithRoleContext('SUPERUSER', () =>
    switchClusterActions.switchActiveClusterAction(IDS.clusterC_TenantB)
  );
  const superuserAllTenants = await runWithRoleContext('SUPERUSER', () =>
    tenancyActions.getPlatformTenants()
  );

  // d) Residente en su propia unidad (A1) y Caseta validando QR en Cluster A
  const residentOwnTickets = await runWithRoleContext('RESIDENT_A1', () =>
    ticketsActions.getResidentTickets(IDS.unitA1)
  );
  const residentOwnPasses = await runWithRoleContext('RESIDENT_A1', () =>
    qrActions.getResidentVisitorPasses(IDS.unitA1)
  );
  const residentQr = await runWithRoleContext('RESIDENT_A1', () =>
    qrActions.generateResidentDynamicQR(IDS.unitA1, IDS.userResidentA1)
  );
  const guardVerifyQr = await runWithRoleContext('SECURITY_GUARD_A', () =>
    qrActions.verifyAccessQR(residentQr.value!, IDS.clusterA)
  );

  console.log('Detalle de flujo legítimo Residente/Guardia:', {
    residentOwnTicketsStatus: residentOwnTickets.status,
    residentOwnPassesStatus: residentOwnPasses.status,
    guardVerifyQrStatus: guardVerifyQr.status,
    guardVerifyQrIsValid: guardVerifyQr.value?.isValid,
    guardVerifyQrReason: guardVerifyQr.value?.reason,
    guardVerifyQrIsSolvent: guardVerifyQr.value?.isSolvent,
    guardVerifyQrBalance: guardVerifyQr.value?.currentBalance,
  });

  const antiOverRestriction = {
    tenantAdminCanSwitchToClusterBInSameTenant:
      tenantAdminSwitchToClusterB.status === 'OK' &&
      tenantAdminSwitchToClusterB.value?.clusterId === IDS.clusterB,
    tenantAdminCanViewUnitInOwnClusterA:
      tenantAdminViewUnitInClusterA.status === 'OK' &&
      tenantAdminViewUnitInClusterA.value?.unitId === IDS.unitA1,
    tenantAdminCanToggleFlagInClusterBOfOwnTenant:
      tenantAdminToggleFlagInClusterB.status === 'OK' &&
      tenantAdminToggleFlagInClusterB.value?.id === IDS.clusterB,
    tenantAdminSeesBothClustersOfTenantA:
      tenantAdminAdminsList.status === 'OK' &&
      (tenantAdminAdminsList.value?.clusters.length ?? 0) >= 2,
    localAdminCanLoadOwnClusterDashboardAndUnit:
      localAdminDashboardA.status === 'OK' &&
      localAdminDashboardA.value?.clusterId === IDS.clusterA &&
      localAdminUnitDetailA.status === 'OK' &&
      localAdminUnitDetailA.value?.unitId === IDS.unitA1,
    superuserHasGlobalAccessAcrossClustersAndTenants:
      superuserUnitInClusterB.status === 'OK' &&
      superuserUnitInClusterB.value?.unitId === IDS.unitB1 &&
      superuserSwitchToClusterC.status === 'OK' &&
      superuserAllTenants.status === 'OK' &&
      (superuserAllTenants.value?.length ?? 0) >= 2,
    residentAndGuardLegitimateFlowsWork:
      residentOwnTickets.status === 'OK' &&
      residentOwnPasses.status === 'OK' &&
      guardVerifyQr.status === 'OK' &&
      guardVerifyQr.value?.isValid === true,
  };
  report.antiOverRestriction = antiOverRestriction;
  console.log('Resultados Anti-Sobrerrestricción:', JSON.stringify(antiOverRestriction, null, 2));

  for (const [key, passed] of Object.entries(antiOverRestriction)) {
    assert.strictEqual(passed, true, `FALLO EN PRUEBA ANTI-SOBRERRESTRICCIÓN: ${key}`);
  }
  const regressions = {
    B01_revertInvoicePaymentCrossClusterBlocked:
      report.revertInvoiceCrossClusterLeak?.leaked === false &&
      report.revertInvoiceCrossClusterLeak?.statusAfterAttackByAdminA === 'PAID',
    B02_reviewBookingByResidentAndCrossClusterBlocked:
      report.h03_ReviewBookingExploit?.vulnerabilityConfirmed === false &&
      report.h03_ReviewBookingExploit?.statusAfterInDB === 'PENDING_APPROVAL',
    B04_syncAdminClusterMembershipsCrossTenantBlocked:
      report.multiTenantIsolation?.[0]?.result?.status === 'ERROR',
    B10_getAdministratorsAndClustersDataCrossTenantIsolated:
      report.h11_CrossTenantAdminList?.vulnerabilityConfirmed === false &&
      report.h11_CrossTenantAdminList?.leakedAdminsFromTenantA?.length === 0,
    B08_publicReceiptPiiProtectedWithoutSessionOrValidHash:
      report.h07_ReceiptExposure?.leaksPayerNameWithoutSessionOrHash === false &&
      report.h07_ReceiptExposure?.leaksPayerNameWithInvalidHash === false &&
      report.h07_ReceiptExposure?.showsReceiptWithValidVerificationHash === true &&
      report.h07_ReceiptExposure?.authenticatedOtherResidentBlocked === true &&
      report.h07_ReceiptExposure?.authenticatedOwnerResidentAllowed === true,
    B11_plantillaRequiresAdminSession:
      report.apiEndpoints?.find((e: any) => e.endpoint === 'GET /api/admin/unidades/plantilla')?.unauthStatusCsv === 401 &&
      report.apiEndpoints?.find((e: any) => e.endpoint === 'GET /api/admin/unidades/plantilla')?.residentRoleStatus === 403 &&
      report.apiEndpoints?.find((e: any) => e.endpoint === 'GET /api/admin/unidades/plantilla')?.adminStatusCsv === 200,
    B06_importarRequiresAdminSessionWhenFallbackDevAuthFalse:
      report.apiEndpoints?.find((e: any) => e.endpoint === 'POST /api/admin/unidades/importar')?.unauthStatus === 401,
    B09_inMemorySyntheticUnitsAndBookingsDisabledByDefault:
      report.h08_InMemoryFallbackBehavior?.unitsReturnedByAction_ClusterC === 0 &&
      report.h08_InMemoryFallbackBehavior?.bookingsReturnedByAction_ClusterC === 0,
    OldSecretCookieCleanedAndRedirectedWithoutLoop:
      redirectsToLoginOnOldCookie &&
      clearsCookiesOnProtected &&
      noRedirectLoopOnLogin &&
      clearsCookiesOnLogin,
  };
  report.regressions = regressions;
  console.log('Resultados de Regresión:', JSON.stringify(regressions, null, 2));

  for (const [key, passed] of Object.entries(regressions)) {
    assert.strictEqual(passed, true, `FALLO EN PRUEBA DE REGRESIÓN: ${key}`);
  }
  console.log('🎉 TODAS LAS PRUEBAS DE REGRESIÓN (B-01, B-02, B-04, B-10, B-08, B-11, B-06, B-09) PASARON EXITOSAMENTE.');

  fs.writeFileSync(
    path.resolve(__dirname, 'backend-results.json'),
    JSON.stringify(report, null, 2),
    'utf-8'
  );
  await pool.end();
  console.log('\n✅ Resultados guardados en validation/backend-results.json');
}

if (require.main === module) {
  main().catch((err) => {
    console.error('❌ Error en suite de validación backend:', err);
    process.exit(1);
  });
}
