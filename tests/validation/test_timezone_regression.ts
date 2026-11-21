import { getClusterDateTime, getClusterTodayStr, getClusterTimeStr } from '../../src/shared/lib/timezone';

function simulateLegacyStatus(invoiceDueDate: string, serverUtcDate: Date): 'PENDING' | 'OVERDUE' {
  const legacyToday = serverUtcDate.toISOString().slice(0, 10);
  return invoiceDueDate < legacyToday ? 'OVERDUE' : 'PENDING';
}

function simulateFixedStatus(invoiceDueDate: string, serverUtcDate: Date): 'PENDING' | 'OVERDUE' {
  const fixedToday = getClusterTodayStr(serverUtcDate, 'America/Mexico_City');
  return invoiceDueDate < fixedToday ? 'OVERDUE' : 'PENDING';
}

function runTimezoneTests() {
  console.log('===============================================================');
  console.log('   SUITE DE PRUEBAS DE REGRESIÓN: ZONA HORARIA Y CORTE DE FECHAS');
  console.log('===============================================================\n');

  let passedCount = 0;
  let failedCount = 0;

  function assert(title: string, condition: boolean, extra?: any) {
    if (condition) {
      console.log(`  [PASS] ${title}`);
      passedCount++;
    } else {
      console.error(`  [FAIL] ${title}`, extra ?? '');
      failedCount++;
    }
  }

  // 1. Pruebas de hourCycle h23 en límites
  console.log('--- 1. Pruebas de hourCycle "h23" y Límites Horarios ---');

  // Medianoche exacta 00:00 (en CDMX = 06:00 UTC)
  const dtMidnight = getClusterDateTime(new Date('2026-11-21T06:00:00.000Z'));
  assert('00:00 local devuelve timeStr "00:00" (no 24:00)', dtMidnight.timeStr === '00:00', dtMidnight);
  assert('00:00 local devuelve fecha 2026-11-21', dtMidnight.dateStr === '2026-11-21', dtMidnight);

  // 00:01 local (en CDMX = 06:01 UTC)
  const dtMidnight1 = getClusterDateTime(new Date('2026-11-21T06:01:00.000Z'));
  assert('00:01 local devuelve timeStr "00:01"', dtMidnight1.timeStr === '00:01', dtMidnight1);
  assert('00:01 local devuelve fecha 2026-11-21', dtMidnight1.dateStr === '2026-11-21', dtMidnight1);

  // 18:00 local (en CDMX = 00:00 UTC del día siguiente)
  const dt18 = getClusterDateTime(new Date('2026-11-22T00:00:00.000Z'));
  assert('18:00 local devuelve timeStr "18:00"', dt18.timeStr === '18:00', dt18);
  assert('18:00 local mantiene la fecha del día local 2026-11-21 (no 2026-11-22)', dt18.dateStr === '2026-11-21', dt18);

  // 23:59 local (en CDMX = 05:59 UTC del día siguiente)
  const dt2359 = getClusterDateTime(new Date('2026-11-22T05:59:00.000Z'));
  assert('23:59 local devuelve timeStr "23:59"', dt2359.timeStr === '23:59', dt2359);
  assert('23:59 local mantiene fecha local 2026-11-21 (UTC es 2026-11-22)', dt2359.dateStr === '2026-11-21', dt2359);

  // 2. Pruebas de cambio de mes y de año
  console.log('\n--- 2. Pruebas de Cambio de Mes y Año ---');

  // Fin de mes: 30 de Noviembre a las 23:59 local (01 Dic 05:59 UTC)
  const dtEndMonth = getClusterDateTime(new Date('2026-12-01T05:59:00.000Z'));
  assert('Fin de mes: 30 Nov 23:59 local no se adelanta a Diciembre', dtEndMonth.dateStr === '2026-11-30', dtEndMonth);
  assert('Fin de mes: mes es 11', dtEndMonth.month === 11);

  // Fin de año: 31 de Diciembre a las 23:59 local (01 Ene 05:59 UTC)
  const dtEndYear = getClusterDateTime(new Date('2027-01-01T05:59:00.000Z'));
  assert('Fin de año: 31 Dic 23:59 local no se adelanta a 2027', dtEndYear.dateStr === '2026-12-31', dtEndYear);
  assert('Fin de año: año es 2026', dtEndYear.year === 2026);

  // 3. Regresión: Rechazo de comprobante a las 19:00 hora local el día de vencimiento
  console.log('\n--- 3. Regresión: Rechazo de Comprobante el Día de Vencimiento a las 19:00 ---');

  const invoiceDueDate = '2026-11-21';
  // En CDMX, 19:00 hrs del 2026-11-21 corresponde a 2026-11-22T01:00:00.000Z en el contenedor UTC
  const rejectionTimeUTC = new Date('2026-11-22T01:00:00.000Z');

  const legacyResult = simulateLegacyStatus(invoiceDueDate, rejectionTimeUTC);
  const fixedResult = simulateFixedStatus(invoiceDueDate, rejectionTimeUTC);

  console.log(`  Escenario: Cuota vence 2026-11-21. Comprobante rechazado a las 19:00 hrs CDMX.`);
  console.log(`  Hora en contenedor UTC: ${rejectionTimeUTC.toISOString()}`);
  console.log(`  Comportamiento previo (Legacy): status = '${legacyResult}' (FALLO: Vencida prematuramente)`);
  console.log(`  Comportamiento corregido (Rama fix/round3): status = '${fixedResult}' (CORRECTO: Permanece PENDING)`);

  assert('Comportamiento previo producía OVERDUE prematuro (demuestra fallo en main)', legacyResult === 'OVERDUE');
  assert('Comportamiento corregido mantiene PENDING a las 19:00 el día del vencimiento', fixedResult === 'PENDING');

  console.log('\n===============================================================');
  console.log(`RESULTADO FINAL: ${passedCount} pasaron, ${failedCount} fallaron.`);
  console.log('===============================================================');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTimezoneTests();
