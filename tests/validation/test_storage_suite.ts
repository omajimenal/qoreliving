/**
 * Suite de Pruebas de Almacenamiento Desacoplado y Seguridad de Assets (Punto A, B-05)
 *
 * Valida:
 * 1. Control positivo de subida y descarga (residente dueño y admin de clúster)
 * 2. Control negativo de descarga (residente ajeno, otro clúster, clubhouse staff, security guard)
 * 3. Protección contra Path Traversal
 * 4. Validación de Magic Bytes (rechazo de ejecutables/scripts disfrazados de imágenes)
 * 5. Validación de Tamaño Máximo de archivo (> 5 MB)
 * 6. Compatibilidad y legibilidad de comprobantes históricos
 */

import { AsyncLocalStorage } from 'node:async_hooks';
(globalThis as any).AsyncLocalStorage = AsyncLocalStorage;

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { NextRequest } from 'next/server';
import { SignJWT } from 'jose';
import { getStorageDriver, LocalStorageDriver } from '../../src/shared/lib/storage';

const { RequestCookies } = require('../../node_modules/next/dist/compiled/@edge-runtime/cookies/index.js');
const { requestAsyncStorage } = require('../../node_modules/next/dist/client/components/request-async-storage.external.js');
const { staticGenerationAsyncStorage } = require('../../node_modules/next/dist/client/components/static-generation-async-storage.external.js');

const DB_URL = process.env.DATABASE_URL || 'postgresql://qoreadmin:qoresecret@127.0.0.1:5432/qoreliving_db';
const SESSION_SECRET = process.env.SESSION_SECRET || 'qoreliving_super_secure_session_secret_2026_key_32bytes';

// IDs consistentes con seed-validation
const IDS = {
  tenantA: '10000000-0000-4000-8000-000000000001',
  clusterA: '10000000-0000-4000-8000-000000000003',
  clusterB: '10000000-0000-4000-8000-000000000004',
  unitA1: '10000000-0000-4000-8000-000000000011',
  unitA2: '10000000-0000-4000-8000-000000000012',
  userAdminA: '10000000-0000-4000-8000-000000000023',
  userAdminB: '10000000-0000-4000-8000-000000000024',
  userStaffA: '10000000-0000-4000-8000-000000000026',
  userGuardA: '10000000-0000-4000-8000-000000000025',
  userResidentA1: '10000000-0000-4000-8000-000000000027',
  userResidentA2: '10000000-0000-4000-8000-000000000028',
};

async function signToken(user: { id: string; email: string; tenantId: string; clusterId: string; role: string; unitId?: string }) {
  const secret = new TextEncoder().encode(process.env.SESSION_SECRET?.trim() || SESSION_SECRET);
  return new SignJWT({
    tenant_id: user.tenantId,
    cluster_id: user.clusterId,
    role: user.role,
    email: user.email,
    display_name: `Test ${user.role}`,
    unit_id: user.unitId,
    feature_flags: { has_amenities: true, amenities_booking_system: true, has_security_booth: true },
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
      return fn();
    })
  );
}

async function main() {
  const { POST: handleUpload } = await import('../../src/app/api/upload/route');
  const { GET: handleFiles } = await import('../../src/app/api/files/[...path]/route');

  console.log('========================================================================');
  console.log('   SUITE DE VALIDACIÓN: ALMACENAMIENTO LOCAL Y SEGURIDAD /api/files (B-05)');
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
    const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Tokens de los actores de prueba
    const residentA1Token = await signToken({
      id: IDS.userResidentA1,
      email: 'residenteA1@test.com',
      tenantId: IDS.tenantA,
      clusterId: IDS.clusterA,
      unitId: IDS.unitA1,
      role: 'RESIDENT_OWNER',
    });

    const residentA2Token = await signToken({
      id: IDS.userResidentA2,
      email: 'residenteA2@test.com',
      tenantId: IDS.tenantA,
      clusterId: IDS.clusterA,
      unitId: IDS.unitA2,
      role: 'RESIDENT_OWNER',
    });

    const adminAToken = await signToken({
      id: IDS.userAdminA,
      email: 'adminA@test.com',
      tenantId: IDS.tenantA,
      clusterId: IDS.clusterA,
      role: 'LOCAL_ADMIN',
    });

    // Buscar o registrar administrador exclusivo de Clúster B
    let { rows: adminBRows } = await pool.query(`
      SELECT u.id, u.email FROM users u
      JOIN cluster_memberships cm ON cm.user_id = u.id
      WHERE cm.cluster_id = $1 AND cm.role = 'LOCAL_ADMIN' LIMIT 1
    `, [IDS.clusterB]);

    let userAdminBId: string;
    let userAdminBEmail: string;
    if (adminBRows.length > 0) {
      userAdminBId = adminBRows[0].id;
      userAdminBEmail = adminBRows[0].email;
    } else {
      const { rows: [newAdminB] } = await pool.query(`
        INSERT INTO users (email, password_hash, first_name, last_name)
        VALUES ('admin.storage.b@test.com', 'hash_test', 'Admin', 'ClusterB')
        RETURNING id, email
      `);
      await pool.query(`
        INSERT INTO cluster_memberships (user_id, cluster_id, role)
        VALUES ($1, $2, 'LOCAL_ADMIN')
      `, [newAdminB.id, IDS.clusterB]);
      userAdminBId = newAdminB.id;
      userAdminBEmail = newAdminB.email;
    }

    const adminBToken = await signToken({
      id: userAdminBId,
      email: userAdminBEmail,
      tenantId: IDS.tenantA,
      clusterId: IDS.clusterB,
      role: 'LOCAL_ADMIN',
    });

    const staffToken = await signToken({
      id: IDS.userStaffA,
      email: 'staff@test.com',
      tenantId: IDS.tenantA,
      clusterId: IDS.clusterA,
      role: 'CLUBHOUSE_STAFF',
    });

    const guardToken = await signToken({
      id: IDS.userGuardA,
      email: 'guard@test.com',
      tenantId: IDS.tenantA,
      clusterId: IDS.clusterA,
      role: 'SECURITY_GUARD',
    });

    // -------------------------------------------------------------------------
    // 1. SUBIDAS: Magic Bytes y Tamaño Excedido
    // -------------------------------------------------------------------------
    console.log('--- 1. Validación de Subida (/api/upload): Magic Bytes y Tamaño ---');

    // 1.1 Archivo con magic bytes falsos (pretende ser image/jpeg pero es texto <script>)
    const fakeJpegBytes = Buffer.from('<script>alert("xss")</script>');
    const fakeFormData = new FormData();
    fakeFormData.append('file', new File([fakeJpegBytes], 'fake.jpg', { type: 'image/jpeg' }));
    fakeFormData.append('folder', 'tickets');

    const fakeReq = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: fakeFormData,
      headers: { authorization: `Bearer ${residentA1Token}` },
    });

    const fakeRes = await runWithTokenContext(residentA1Token, IDS.clusterA, () => handleUpload(fakeReq));
    const fakeJson = await fakeRes.json();
    assert(
      'Rechazo de archivo con magic bytes falsos (status 400)',
      fakeRes.status === 400 && String(fakeJson.error).includes('magic bytes'),
      'status 400 con error de magic bytes',
      `status ${fakeRes.status}: ${fakeJson.error}`
    );

    // 1.2 Archivo con tamaño excedido (> 5 MB)
    const largeBuffer = Buffer.alloc(6 * 1024 * 1024, 0xff); // 6 MB
    largeBuffer[0] = 0xff; largeBuffer[1] = 0xd8; largeBuffer[2] = 0xff; // magic bytes JPEG válidos
    const largeFormData = new FormData();
    largeFormData.append('file', new File([largeBuffer], 'large.jpg', { type: 'image/jpeg' }));
    largeFormData.append('folder', 'receipts');

    const largeReq = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: largeFormData,
      headers: { authorization: `Bearer ${residentA1Token}` },
    });

    const largeRes = await runWithTokenContext(residentA1Token, IDS.clusterA, () => handleUpload(largeReq));
    const largeJson = await largeRes.json();
    assert(
      'Rechazo de archivo que excede 5 MB (status 400)',
      largeRes.status === 400 && String(largeJson.error).includes('tamaño máximo'),
      'status 400 con error de tamaño',
      `status ${largeRes.status}: ${largeJson.error}`
    );

    // 1.3 Subida legítima con magic bytes válidos (JPEG real 1x1 pixel)
    const validJpegBytes = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
      0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
      0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03, 0x03, 0x03, 0x03, 0x04,
      0x03, 0x03, 0x04, 0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07,
      0x07, 0x06, 0x08, 0x0c, 0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d,
      0x0e, 0x12, 0x10, 0x0d, 0x0e, 0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10,
      0x11, 0x13, 0x14, 0x15, 0x15, 0x15, 0x0c, 0x0f, 0x17, 0x18, 0x16, 0x14,
      0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
      0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x09, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00,
      0x3f, 0x00, 0x37, 0xff, 0xd9,
    ]);

    const validFormData = new FormData();
    validFormData.append('file', new File([validJpegBytes], 'comprobante_test.jpg', { type: 'image/jpeg' }));
    validFormData.append('folder', 'receipts');

    const validReq = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      body: validFormData,
      headers: { authorization: `Bearer ${residentA1Token}` },
    });

    const validRes = await runWithTokenContext(residentA1Token, IDS.clusterA, () => handleUpload(validReq));
    const validJson = await validRes.json();
    assert(
      'Subida legítima con magic bytes válidos y LocalStorage (status 200)',
      validRes.status === 200 && typeof validJson.url === 'string',
      'status 200 con url generada',
      `status ${validRes.status}: ${JSON.stringify(validJson)}`
    );

    const relativePath = validJson.relativePath; // p. ej: receipts/tenantId/uuid-comprobante_test.jpg
    const pathSegments = relativePath.split('/');

    // -------------------------------------------------------------------------
    // 2. SEGURIDAD: Path Traversal
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Protección Anti-Path-Traversal (/api/files) ---');

    const traversalSegments = ['receipts', '..', '..', 'etc', 'passwd'];
    const traversalReq = new NextRequest('http://localhost:3000/api/files/receipts/../../etc/passwd', {
      headers: { authorization: `Bearer ${residentA1Token}` },
    });

    const traversalRes = await runWithTokenContext(residentA1Token, IDS.clusterA, () =>
      handleFiles(traversalReq, { params: { path: traversalSegments } })
    );
    assert(
      'Rechazo de intento de Path Traversal (status 400)',
      traversalRes.status === 400,
      'status 400 Bad Request',
      `status ${traversalRes.status}`
    );

    // -------------------------------------------------------------------------
    // 3. CONTROLES DE DESCARGA: Positivos y Negativos
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Controles de Descarga y Autorización por Rol ---');

    // Limpieza previa idempotente
    await pool.query(`DELETE FROM payment_proofs WHERE invoice_id IN (SELECT id FROM maintenance_invoices WHERE concept = 'Cuota Test Storage')`);
    await pool.query(`DELETE FROM maintenance_invoices WHERE concept = 'Cuota Test Storage'`);

    // Vincular el archivo subido a una factura de unitA1 en BD para que las consultas de autorización funcionen
    const { rows: [invoiceRow] } = await pool.query(
      `INSERT INTO maintenance_invoices (unit_id, concept, amount, due_date, status)
       VALUES ($1, 'Cuota Test Storage', 500.00, '2026-11-20', 'PENDING')
       RETURNING id`,
      [IDS.unitA1]
    );

    const { rows: [proofRow] } = await pool.query(
      `INSERT INTO payment_proofs (invoice_id, uploaded_by, amount_reported, proof_file_url, status)
       VALUES ($1, $2, 500.00, $3, 'PENDING_REVIEW')
       RETURNING id`,
      [invoiceRow.id, IDS.userResidentA1, validJson.url]
    );

    const downloadReq = new NextRequest(`http://localhost:3000/api/files/${relativePath}`, {
      headers: { authorization: `Bearer ${residentA1Token}` },
    });

    // 3.1 Control Positivo 1: Residente dueño de la vivienda descarga su comprobante
    const resA1Res = await runWithTokenContext(residentA1Token, IDS.clusterA, () =>
      handleFiles(downloadReq, { params: { path: pathSegments } })
    );
    assert(
      'Control Positivo 1: Residente dueño descarga su archivo legítimo (status 200)',
      resA1Res.status === 200,
      'status 200 OK',
      `status ${resA1Res.status}`
    );

    // 3.2 Control Positivo 2: Administrador del clúster descarga comprobante de su clúster
    const adminARes = await runWithTokenContext(adminAToken, IDS.clusterA, () =>
      handleFiles(downloadReq, { params: { path: pathSegments } })
    );
    assert(
      'Control Positivo 2: Local Admin del clúster descarga comprobante de su clúster (status 200)',
      adminARes.status === 200,
      'status 200 OK',
      `status ${adminARes.status}`
    );

    // 3.3 Control Negativo 1: Residente ajeno (Unit A2) intenta descargar archivo de Unit A1
    const resA2Res = await runWithTokenContext(residentA2Token, IDS.clusterA, () =>
      handleFiles(downloadReq, { params: { path: pathSegments } })
    );
    assert(
      'Control Negativo 1: Residente ajeno rechazado (status 403)',
      resA2Res.status === 403,
      'status 403 Forbidden',
      `status ${resA2Res.status}`
    );

    // 3.4 Control Negativo 2: Administrador de otro clúster (Clúster B) intenta descargar comprobante de Clúster A
    const adminBRes = await runWithTokenContext(adminBToken, IDS.clusterB, () =>
      handleFiles(downloadReq, { params: { path: pathSegments } })
    );
    assert(
      'Control Negativo 2: Admin de clúster foráneo rechazado (status 403)',
      adminBRes.status === 403,
      'status 403 Forbidden',
      `status ${adminBRes.status}`
    );

    // 3.5 Control Negativo 3: Staff de casa club intenta descargar comprobante financiero privado
    const staffRes = await runWithTokenContext(staffToken, IDS.clusterA, () =>
      handleFiles(downloadReq, { params: { path: pathSegments } })
    );
    assert(
      'Control Negativo 3: Clubhouse Staff rechazado de comprobante financiero (status 403)',
      staffRes.status === 403,
      'status 403 Forbidden',
      `status ${staffRes.status}`
    );

    // 3.6 Control Negativo 4: Guardia de caseta intenta descargar comprobante financiero privado
    const guardRes = await runWithTokenContext(guardToken, IDS.clusterA, () =>
      handleFiles(downloadReq, { params: { path: pathSegments } })
    );
    assert(
      'Control Negativo 4: Security Guard rechazado de comprobante financiero (status 403)',
      guardRes.status === 403,
      'status 403 Forbidden',
      `status ${guardRes.status}`
    );

    // -------------------------------------------------------------------------
    // 4. LEGIBILIDAD DE COMPROBANTES HISTÓRICOS
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Compatibilidad de Rutas y Comprobantes Históricos ---');
    const driver = getStorageDriver();

    // Simular un archivo histórico existente
    const historicBuffer = Buffer.from('HISTORIC_PAYMENT_RECEIPT_VALID_CONTENT');
    const historicSave = await driver.save(historicBuffer, {
      folder: 'receipts',
      tenantId: IDS.tenantA,
      filename: 'comprobante_historico_12.jpg',
      mimeType: 'image/jpeg',
    });

    const { buffer: readBackBuffer } = await driver.read(historicSave.relativePath);
    const readBackContent = readBackBuffer.toString();
    assert(
      'Legibilidad de comprobante histórico vía StorageDriver local',
      readBackContent === 'HISTORIC_PAYMENT_RECEIPT_VALID_CONTENT',
      'Contenido idéntico recuperado del disco local',
      readBackContent
    );

    // Limpieza de datos temporales
    await pool.query('DELETE FROM payment_proofs WHERE id = $1', [proofRow.id]);
    await pool.query('DELETE FROM maintenance_invoices WHERE id = $1', [invoiceRow.id]);
  } finally {
    await pool.end();
  }

  console.log('\n========================================================================');
  console.log('                 RESUMEN DE PRUEBAS DE STORAGE (B-05)                   ');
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
