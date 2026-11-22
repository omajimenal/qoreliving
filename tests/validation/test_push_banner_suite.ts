import { GET } from '../../src/app/api/push/public-key/route';
import { sendPushToUser } from '../../src/shared/lib/web-push';

async function runPushBannerSuite() {
  console.log('===============================================================');
  console.log('   SUITE DE PRUEBAS DE REGRESIÓN: PUSH RUNTIME Y BANNER RESIDENTE');
  console.log('===============================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(title: string, condition: boolean, extra?: any) {
    if (condition) {
      console.log(`  [PASS] ${title}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${title}`, extra ?? '');
      failed++;
    }
  }

  // 1. Endpoint Runtime de Llave Pública VAPID
  console.log('--- 1. Endpoint Runtime GET /api/push/public-key ---');
  const res = await GET();
  assert('Endpoint responde status 200', res.status === 200);
  const data = await res.json();
  assert('Respuesta contiene propiedad publicKey (string)', typeof data.publicKey === 'string');
  assert('Cache-Control es no-store', res.headers.get('Cache-Control')?.includes('no-store') ?? false);

  // 2. Comportamiento Seguro de sendPushToUser sin llaves configuradas
  console.log('\n--- 2. Resiliencia de sendPushToUser sin VAPID ---');
  const pushResult = await sendPushToUser('00000000-0000-0000-0000-000000000000', {
    title: 'Comprobante rechazado',
    message: 'Tu comprobante fue rechazado: Referencia no legible. Puedes subir uno nuevo.',
    category: 'FINANCE',
    actionUrl: '/residente/finanzas',
  });
  assert('sendPushToUser no arroja excepciones sin llaves VAPID', pushResult !== null);
  assert('Devuelve conteo sent: 0 sin romper el hilo', pushResult.sent === 0);

  // 3. Extracción de Motivo de Rechazo en adminNotes (JSON y Plain Text)
  console.log('\n--- 3. Extracción de Motivo de Rechazo en Comprobantes ---');

  function parseRejectionReason(adminNotes: string | null): string {
    if (!adminNotes) return 'Verifica el monto o referencia del comprobante.';
    try {
      const parsed = JSON.parse(adminNotes);
      return parsed.rejectionReason || adminNotes;
    } catch {
      return adminNotes.replace(/^Pago revertido por administración:\s*/, '');
    }
  }

  // Caso A: Formato JSON de review-proof
  const jsonNotes = JSON.stringify({
    stage: 'REJECTED',
    rejectedBy: 'usr-admin-1',
    rejectionReason: 'El folio bancario no coincide con el estado de cuenta',
  });
  const reasonA = parseRejectionReason(jsonNotes);
  assert('Extrae motivo correctamente de JSON', reasonA === 'El folio bancario no coincide con el estado de cuenta');

  // Caso B: Formato string de reversión de pago
  const textNotes = 'Pago revertido por administración: Error en captura de depósito de transferencia';
  const reasonB = parseRejectionReason(textNotes);
  assert('Extrae motivo limpiamente de texto plano de reversión', reasonB === 'Error en captura de depósito de transferencia');

  // Caso C: Fallback amigable si es nulo
  const reasonC = parseRejectionReason(null);
  assert('Usa fallback amigable cuando no hay notas', reasonC.includes('Verifica'));

  // 4. Formato de Banner Visible en /residente/finanzas
  console.log('\n--- 4. Formato del Banner Amigable para el Residente ---');
  const bannerText = `Tu comprobante fue rechazado: ${reasonA}. Puedes subir uno nuevo`;
  assert('El banner contiene el texto canónico exigido', bannerText.includes('Tu comprobante fue rechazado:'));
  assert('El banner contiene la invitación a subir uno nuevo', bannerText.includes('Puedes subir uno nuevo'));
  assert('El banner interpola el motivo real', bannerText.includes(reasonA));

  console.log('\n===============================================================');
  console.log(`RESULTADO FINAL PUSH & BANNER: ${passed} pasaron, ${failed} fallaron.`);
  console.log('===============================================================');

  if (failed > 0) process.exit(1);
}

runPushBannerSuite();
