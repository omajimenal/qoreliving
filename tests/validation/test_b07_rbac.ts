import { getRoleCapabilities, hasCapability } from '../../src/shared/lib/authorization';

function runB07Tests() {
  console.log('===============================================================');
  console.log('   SUITE DE PRUEBAS DE REGRESIÓN B-07: GOBERNANZA RBAC STAFF');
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

  // 1. Verificación de capacidades en authorization.ts
  console.log('--- 1. Capacidades de CLUBHOUSE_STAFF ---');
  const staffCaps = getRoleCapabilities('CLUBHOUSE_STAFF');
  assert('CLUBHOUSE_STAFF NO tiene capability "finance.manage"', !staffCaps.includes('finance.manage'), staffCaps);
  assert('hasCapability("CLUBHOUSE_STAFF", "finance.manage") devuelve false', !hasCapability('CLUBHOUSE_STAFF', 'finance.manage'));
  assert('CLUBHOUSE_STAFF conserva "access.scan"', staffCaps.includes('access.scan'));
  assert('CLUBHOUSE_STAFF conserva "amenities.manage"', staffCaps.includes('amenities.manage'));
  assert('CLUBHOUSE_STAFF conserva "amenities.book"', staffCaps.includes('amenities.book'));

  // 2. Roles autorizados para finanzas
  console.log('\n--- 2. Roles con Privilegios Financieros Auditados ---');
  assert('SUPERUSER tiene "finance.manage"', hasCapability('SUPERUSER', 'finance.manage'));
  assert('TENANT_ADMIN tiene "finance.manage"', hasCapability('TENANT_ADMIN', 'finance.manage'));
  assert('LOCAL_ADMIN tiene "finance.manage"', hasCapability('LOCAL_ADMIN', 'finance.manage'));
  assert('SECURITY_GUARD NO tiene "finance.manage"', !hasCapability('SECURITY_GUARD', 'finance.manage'));
  assert('RESIDENT_OWNER NO tiene "finance.manage"', !hasCapability('RESIDENT_OWNER', 'finance.manage'));
  assert('RESIDENT_TENANT NO tiene "finance.manage"', !hasCapability('RESIDENT_TENANT', 'finance.manage'));

  // 3. Enmascaramiento de datos financieros en escáner para Staff vs Administrador
  console.log('\n--- 3. Enmascaramiento de Cifras Financieras en Escáner ---');

  // Simulación de respuesta de validateAmenityAccess para Staff
  function mockValidateAccessForRole(role: string, isSolvent: boolean, realBalance: string) {
    const isStaff = !['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN'].includes(role);
    let message = '';
    if (!isSolvent) {
      message = isStaff
        ? 'Acceso denegado: vivienda con adeudo pendiente.'
        : `Vivienda con adeudo pendiente de $${Number(realBalance).toFixed(2)} MXN.`;
    } else {
      message = 'Acceso Autorizado';
    }
    return {
      isSolvent,
      currentBalance: isStaff ? undefined : realBalance,
      message,
    };
  }

  const staffScanResult = mockValidateAccessForRole('CLUBHOUSE_STAFF', false, '1700.00');
  assert('Staff: currentBalance queda indefinido (ausente)', staffScanResult.currentBalance === undefined, staffScanResult);
  assert('Staff: mensaje NO contiene cifras monetarias', staffScanResult.message === 'Acceso denegado: vivienda con adeudo pendiente.', staffScanResult);
  assert('Staff: mensaje no expone "$1700"', !staffScanResult.message.includes('1700'));

  const adminScanResult = mockValidateAccessForRole('LOCAL_ADMIN', false, '1700.00');
  assert('Admin: currentBalance expone el saldo real', adminScanResult.currentBalance === '1700.00', adminScanResult);
  assert('Admin: mensaje contiene el desglose para cobranza', adminScanResult.message.includes('$1700.00 MXN'), adminScanResult);

  console.log('\n===============================================================');
  console.log(`RESULTADO FINAL B-07: ${passed} pasaron, ${failed} fallaron.`);
  console.log('===============================================================');

  if (failed > 0) process.exit(1);
}

runB07Tests();
