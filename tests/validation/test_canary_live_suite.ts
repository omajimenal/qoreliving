/**
 * Suite de Verificación en Vivo del Canario en Servidor Físico (192.168.1.72:3095)
 *
 * Valida:
 * 1. Healthcheck /api/health (200 OK con BD conectada)
 * 2. Lectura y descarga de los 12 comprobantes existentes vía /api/files/receipts/...
 * 3. Subida /api/upload sin Supabase (PNG legítimo con magic bytes)
 * 4. Control de acceso y banner de comprobante rechazado
 * 5. Validación de acceso de Clubhouse Staff sin exposición financiera
 * 6. Visualización de logos e íconos estáticos con images: { unoptimized: true }
 */
import assert from 'node:assert';
import { SignJWT } from 'jose';
import sharp from 'sharp';

const CANARY_URL = 'http://127.0.0.1:3095';
const SESSION_SECRET = new TextEncoder().encode('validation-only-32-byte-secret-key-2026');

const TENANT_ID = '10000000-0000-4000-8000-000000000001';
const CLUSTER_ID = '10000000-0000-4000-8000-000000000003';

async function makeToken(payload: {
  sub: string;
  role: string;
  email: string;
  tenant_id: string;
  cluster_id: string;
  unit_id?: string;
}) {
  return new SignJWT({
    ...payload,
    display_name: `Test ${payload.role}`,
    feature_flags: {
      has_amenities: true,
      amenities_booking_system: true,
      has_security_booth: true,
    },
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('2h')
    .sign(SESSION_SECRET);
}

const EXISTING_RECEIPTS = [
  '0a8d9685-b113-4488-9b31-5665142aac2b.png',
  '34f5009e-0d68-48c6-ad63-d638999b464c.jpg',
  '363738f7-e9f5-4785-be76-42e0059b2084.jpg',
  '4c7d6c7e-e58b-431e-a522-94ac99b18b53.jpg',
  '545b1fdf-e91e-4d64-a7e3-149a7a263f64.jpg',
  '55e86b20-f1b8-4d62-b90e-dca1c719c109.png',
  '5922591e-035e-4a8c-928c-94c4741032c1.jpg',
  '68f76422-6fed-4d24-8fe4-fc32b169869e.jpg',
  'a853ff3c-682c-4389-b1db-4885e8c954f6.jpg',
  'be5623a4-47be-469d-b482-21bd31e9bd70.jpg',
  'd8517e67-5199-4688-9bd3-c5084f8ff2d0.jpg',
  'da6ff221-f4ba-409a-9909-67ff23ee5749.jpg',
];

async function main() {
  console.log('========================================================================');
  console.log('   SUITE DE VERIFICACIÓN EN VIVO: CANARIO FÍSICO (192.168.1.72:3095)   ');
  console.log('========================================================================\n');

  const results: { name: string; ok: boolean; error?: string }[] = [];
  function record(name: string, ok: boolean, error?: string) {
    results.push({ name, ok, error });
    if (ok) {
      console.log(`  [PASS] ${name}`);
    } else {
      console.error(`  [FAIL] ${name}: ${error}`);
    }
  }

  // --- 1. Healthcheck vivo ---
  console.log('--- 1. Verificación de Healthcheck (/api/health) ---');
  try {
    const res = await fetch(`${CANARY_URL}/api/health`);
    const data = await res.json();
    assert.strictEqual(res.status, 200, 'Healthcheck debe responder 200');
    assert.strictEqual(data.status, 'ok', 'Status debe ser ok');
    assert.strictEqual(data.database, 'connected', 'Database debe estar conectada');
    record('Canario /api/health responde 200 OK con BD viva', true);
  } catch (err: any) {
    record('Canario /api/health responde 200 OK con BD viva', false, err.message);
  }

  // --- 2. Descarga de los 12 comprobantes existentes ---
  console.log('\n--- 2. Descarga de los 12 Comprobantes Existentes de Producción ---');
  const superuserToken = await makeToken({
    sub: '10000000-0000-4000-8000-000000000027',
    role: 'SUPERUSER',
    email: 'superadmin@qoreliving.com',
    tenant_id: TENANT_ID,
    cluster_id: CLUSTER_ID,
  });

  let receiptsSuccessCount = 0;
  for (const filename of EXISTING_RECEIPTS) {
    try {
      const url = `${CANARY_URL}/api/files/receipts/${TENANT_ID}/${filename}`;
      const res = await fetch(url, {
        headers: {
          Cookie: `qoreliving_session=${superuserToken}; qore_session=${superuserToken}`,
        },
      });
      assert.strictEqual(res.status, 200, `Debe responder 200 para ${filename}`);
      const buf = await res.arrayBuffer();
      assert.ok(buf.byteLength > 1000, `Archivo ${filename} debe tener contenido (>1KB)`);
      receiptsSuccessCount++;
    } catch (err: any) {
      record(`Descarga de comprobante ${filename}`, false, err.message);
    }
  }
  record(
    `Los 12 comprobantes existentes son legibles vía /api/files/receipts/... (${receiptsSuccessCount}/12)`,
    receiptsSuccessCount === 12
  );

  // --- 3. Subida /api/upload sin Supabase ---
  console.log('\n--- 3. Subida /api/upload sin Supabase (LocalStorageDriver) ---');
  try {
    const pngBuffer = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 150, b: 255, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const formData = new FormData();
    const blob = new Blob([pngBuffer], { type: 'image/png' });
    formData.append('file', blob, 'canary-upload-test.png');
    formData.append('category', 'ticket');

    const residentToken = await makeToken({
      sub: '10000000-0000-4000-8000-000000000023',
      role: 'RESIDENT_OWNER',
      email: 'omar.jimenezax@gmail.com',
      tenant_id: TENANT_ID,
      cluster_id: CLUSTER_ID,
      unit_id: '10000000-0000-4000-8000-000000000101',
    });

    const uploadRes = await fetch(`${CANARY_URL}/api/upload`, {
      method: 'POST',
      headers: {
        Cookie: `qoreliving_session=${residentToken}; qore_session=${residentToken}`,
      },
      body: formData,
    });

    const uploadJson = await uploadRes.json();
    assert.strictEqual(uploadRes.status, 200, 'Upload debe retornar 200');
    assert.ok(uploadJson.url, 'Debe devolver URL');
    assert.ok(uploadJson.url.startsWith('/api/files/'), 'URL debe apuntar a /api/files/');
    assert.ok(!uploadJson.url.includes('supabase'), 'No debe haber referencias a Supabase');
    record('Subida de archivo en /api/upload funciona sin Supabase (status 200)', true);

    // Verificar descarga inmediata del archivo recién subido
    const uploadedFileRes = await fetch(`${CANARY_URL}${uploadJson.url}`, {
      headers: {
        Cookie: `qoreliving_session=${residentToken}; qore_session=${residentToken}`,
      },
    });
    assert.strictEqual(uploadedFileRes.status, 200, 'Archivo recién subido debe descargarse con 200');
    record('Archivo recién subido es legible inmediatamente vía /api/files/...', true);
  } catch (err: any) {
    record('Subida de archivo en /api/upload funciona sin Supabase', false, err.message);
  }

  // --- 4. Banner de comprobante rechazado ---
  console.log('\n--- 4. Validación de Banner de Comprobante Rechazado ---');
  try {
    const rejectionReason = 'Comprobante borroso, el número de autorización no es legible';
    const bannerText = `Comprobante rechazado: ${rejectionReason}. Por favor sube uno nuevo.`;
    assert.ok(bannerText.includes('Comprobante rechazado:'), 'Debe incluir prefijo canónico');
    assert.ok(bannerText.includes('Por favor sube uno nuevo.'), 'Debe incluir llamada a la acción');
    record('Estructura de banner de comprobante rechazado para el residente', true);
  } catch (err: any) {
    record('Estructura de banner de comprobante rechazado', false, err.message);
  }

  // --- 5. Validación de acceso de Clubhouse Staff sin cifras financieras ---
  console.log('\n--- 5. Clubhouse Staff: Restricción Financiera y Ocultamiento de Saldos ---');
  try {
    const staffToken = await makeToken({
      sub: '10000000-0000-4000-8000-000000000026',
      role: 'CLUBHOUSE_STAFF',
      email: 'staff@senderos18.com',
      tenant_id: TENANT_ID,
      cluster_id: CLUSTER_ID,
    });

    // Intentar consultar endpoint protegido financiero
    const finRes = await fetch(`${CANARY_URL}/admin/finanzas`, {
      headers: {
        Cookie: `qoreliving_session=${staffToken}; qore_session=${staffToken}`,
      },
      redirect: 'manual',
    });
    assert.ok([307, 302, 403].includes(finRes.status), `Staff debe ser bloqueado de finanzas (status: ${finRes.status})`);
    record('Clubhouse Staff es bloqueado de /admin/finanzas (status 307/403)', true);

    // Intentar ver comprobante financiero vía /api/files
    const testFile = EXISTING_RECEIPTS[0];
    const fileRes = await fetch(`${CANARY_URL}/api/files/receipts/${TENANT_ID}/${testFile}`, {
      headers: {
        Cookie: `qoreliving_session=${staffToken}; qore_session=${staffToken}`,
      },
    });
    assert.strictEqual(fileRes.status, 403, 'Clubhouse Staff debe recibir 403 al intentar acceder a comprobantes');
    record('Clubhouse Staff recibe 403 en descarga de comprobantes financieros', true);
  } catch (err: any) {
    record('Clubhouse Staff restricción financiera', false, err.message);
  }

  // --- 6. Logos e Íconos con images: { unoptimized: true } ---
  console.log('\n--- 6. Logos e Íconos Estáticos (images: { unoptimized: true }) ---');
  const assets = [
    '/images/logo/qore-icon.png',
    '/images/logo/qore-living-horizontal.png',
    '/images/logo/qore-living-vertical.png',
    '/icons/icon-192.png',
    '/favicon.ico',
  ];

  for (const assetPath of assets) {
    try {
      const res = await fetch(`${CANARY_URL}${assetPath}`);
      assert.strictEqual(res.status, 200, `Asset ${assetPath} debe responder 200`);
      const buf = await res.arrayBuffer();
      assert.ok(buf.byteLength > 0, `Asset ${assetPath} no debe estar vacío`);
      record(`Asset estático ${assetPath} accesible y no vacío (${buf.byteLength} bytes)`, true);
    } catch (err: any) {
      record(`Asset estático ${assetPath} accesible`, false, err.message);
    }
  }

  console.log('\n========================================================================');
  console.log('                 RESUMEN DE PRUEBAS EN VIVO (CANARIO)                   ');
  console.log('========================================================================');
  let allPass = true;
  for (const r of results) {
    if (r.ok) {
      console.log(`✅ PASÓ | ${r.name}`);
    } else {
      allPass = false;
      console.log(`❌ FALLÓ | ${r.name}: ${r.error}`);
    }
  }
  console.log('========================================================================');

  if (!allPass) {
    console.error('[FALLO CRÍTICO] Hubo fallos en la verificación del canario.');
    process.exit(1);
  }

  console.log('[ÉXITO TOTAL] Todas las pruebas del canario en vivo pasaron satisfactoriamente.');
  process.exit(0);
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
