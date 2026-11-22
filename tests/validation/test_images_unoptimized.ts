import fs from 'node:fs';
import path from 'node:path';

function runImagesTest() {
  console.log('===============================================================');
  console.log('   SUITE DE PRUEBAS D: NEXT.CONFIG IMAGES UNOPTIMIZED Y ASSETS');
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

  // 1. Verificación de next.config.js
  console.log('--- 1. Configuración en next.config.js ---');
  const nextConfigPath = path.resolve(__dirname, '../../next.config.js');
  const configContent = fs.readFileSync(nextConfigPath, 'utf8');
  assert('next.config.js contiene bloque images', configContent.includes('images:'));
  assert('next.config.js contiene unoptimized: true', configContent.includes('unoptimized: true'));

  // 2. Existencia de todos los assets referenciados en <Image />
  console.log('\n--- 2. Existencia de Logos e Íconos Estáticos en public/ ---');
  const publicDir = path.resolve(__dirname, '../../public');
  const requiredAssets = [
    '/images/logo/qore-icon.png',
    '/images/logo/qore-living-horizontal.png',
    '/images/logo/qore-living-vertical.png',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/favicon.ico',
  ];

  for (const assetPath of requiredAssets) {
    const fullPath = path.join(publicDir, assetPath);
    const exists = fs.existsSync(fullPath);
    const stats = exists ? fs.statSync(fullPath) : null;
    assert(`Asset ${assetPath} existe y no está vacío (${stats?.size ?? 0} bytes)`, exists && (stats?.size ?? 0) > 0);
  }

  console.log('\n===============================================================');
  console.log(`RESULTADO FINAL IMAGES: ${passed} pasaron, ${failed} fallaron.`);
  console.log('===============================================================');

  if (failed > 0) process.exit(1);
}

runImagesTest();
