/**
 * Shim de reloj congelado determinista para Suites de Pruebas y Servidor CI.
 * Vive estrictamente en tests/helpers/freeze-clock.cjs.
 * NUNCA se importa en src/ ni se empaqueta en el bundle de producción.
 * Se carga exclusivamente mediante NODE_OPTIONS="--require ./tests/helpers/freeze-clock.cjs"
 *
 * Instante fijo documentado por defecto:
 * Sábado 21 de noviembre de 2026, 12:00 hora CDMX (UTC-6)
 * ISO: 2026-11-21T12:00:00-06:00
 * Epoch ms: 1795284000000 (2026-11-21T18:00:00.000Z)
 */
const DEFAULT_FROZEN_ISO = '2026-11-21T12:00:00-06:00';
const envIso = process.env.TEST_FROZEN_TIME || DEFAULT_FROZEN_ISO;

const RealDate = global.Date;
let frozenMs = RealDate.parse(envIso);
if (Number.isNaN(frozenMs)) {
  frozenMs = 1795284000000;
}

function MockDate(...args) {
  if (!(this instanceof MockDate)) {
    return new MockDate().toString();
  }
  if (args.length === 0) {
    return new RealDate(frozenMs);
  }
  return new RealDate(...args);
}

MockDate.prototype = RealDate.prototype;
Object.setPrototypeOf(MockDate, RealDate);

MockDate.now = function () {
  return frozenMs;
};
MockDate.parse = RealDate.parse;
MockDate.UTC = RealDate.UTC;

global.__setTestFrozenTime = function (isoOrMs) {
  if (typeof isoOrMs === 'number') {
    frozenMs = isoOrMs;
  } else {
    frozenMs = RealDate.parse(isoOrMs);
  }
};
global.__getTestFrozenTime = function () {
  return frozenMs;
};

global.Date = MockDate;
