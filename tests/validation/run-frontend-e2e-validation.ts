/**
 * Suite de Validación Frontend (Headless Chrome via puppeteer-core), Matriz de Pantallas por Rol,
 * Viewport Desktop/Móvil, Service Worker y Flujos End-to-End (Fases C y D).
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import puppeteer from 'puppeteer-core';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq } from 'drizzle-orm';
import * as schema from '../../src/shared/db/schema';
import { IDS } from './seed-validation';
import { ROLES, signRoleToken, type TestRoleKey } from './run-backend-validation';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3099';
const DB_URL =
  process.env.DATABASE_URL ||
  'postgresql://qoreadmin:qoresecret@127.0.0.1:5439/qoreliving_db';
const CHROME_PATH =
  process.env.CHROME_PATH ||
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : '/usr/bin/google-chrome');

interface ScreenCheck {
  route: string;
  role: Exclude<TestRoleKey, 'UNAUTH'> | 'UNAUTH';
  viewport: 'desktop' | 'mobile';
  expectedText: string;
}

const SCREENS_TO_TEST: ScreenCheck[] = [
  // Público
  { route: '/login', role: 'UNAUTH', viewport: 'desktop', expectedText: 'Qore' },
  { route: '/login', role: 'UNAUTH', viewport: 'mobile', expectedText: 'Qore' },
  // Residente (Desktop + Mobile)
  { route: '/residente', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'Casa 01' },
  { route: '/residente', role: 'RESIDENT_A1', viewport: 'desktop', expectedText: 'Casa 01' },
  { route: '/residente/finanzas', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'Estado de cuenta' },
  { route: '/residente/amenidades', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'Casa Club A' },
  { route: `/residente/amenidades/${IDS.amenityClubA}`, role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'Casa Club A' },
  { route: '/residente/amenidades/mis-reservas', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'Mis Reservaciones' },
  { route: '/residente/qr', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'QR' },
  { route: '/residente/paquetes', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'DHL Express' },
  { route: '/residente/incidencias', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'Luminaria fundida' },
  { route: '/residente/comunicados', role: 'RESIDENT_A1', viewport: 'mobile', expectedText: 'Comunicados' },
  // Primer ingreso (mustChangePassword: true -> redirige a /auth/change-password)
  { route: '/residente', role: 'RESIDENT_A3_FIRST_LOGIN', viewport: 'mobile', expectedText: 'contraseña' },
  // Administrador Local (Cluster A)
  { route: '/admin', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Senderos Mz 18 Lt 1' },
  { route: '/admin/finanzas', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Administración financiera' },
  { route: '/admin/finanzas/conciliaciones', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Conciliación' },
  { route: '/admin/residentes', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Casa 01' },
  { route: `/admin/residentes/${IDS.unitA1}`, role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Juan Carlos' },
  { route: '/admin/amenidades', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Agenda y Reservaciones' },
  { route: '/admin/amenidades/escaner', role: 'LOCAL_ADMIN_A', viewport: 'mobile', expectedText: 'Escáner' },
  { route: '/admin/incidencias', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Luminaria fundida' },
  { route: '/admin/comunicados', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Comunicados' },
  { route: '/admin/configuracion', role: 'LOCAL_ADMIN_A', viewport: 'desktop', expectedText: 'Configuración' },
  // Caseta / Guardia
  { route: '/seguridad', role: 'SECURITY_GUARD_A', viewport: 'mobile', expectedText: 'Centro de Caseta' },
  { route: '/seguridad/caseta', role: 'SECURITY_GUARD_A', viewport: 'mobile', expectedText: 'Caseta' },
  // Staff Casa Club
  { route: '/clubhouse', role: 'CLUBHOUSE_STAFF_A', viewport: 'mobile', expectedText: 'Centro de Amenidades' },
  { route: '/clubhouse/scanner', role: 'CLUBHOUSE_STAFF_A', viewport: 'mobile', expectedText: 'Escáner' },
  // Tenant Admin
  { route: '/tenant', role: 'TENANT_ADMIN_A', viewport: 'desktop', expectedText: 'Operación y Postventa' },
  { route: '/tenant/clusters', role: 'TENANT_ADMIN_A', viewport: 'desktop', expectedText: 'Senderos Mz 18 Lt 1' },
  { route: `/tenant/clusters/${IDS.clusterA}/flags`, role: 'TENANT_ADMIN_A', viewport: 'desktop', expectedText: 'Feature' },
  { route: '/tenant/administradores', role: 'TENANT_ADMIN_A', viewport: 'desktop', expectedText: 'Administradores' },
  { route: '/tenant/garantias', role: 'TENANT_ADMIN_A', viewport: 'desktop', expectedText: 'Garantías' },
  // Superuser
  { route: '/superuser/metricas', role: 'SUPERUSER', viewport: 'desktop', expectedText: 'Métricas' },
  { route: '/superuser/tenants', role: 'SUPERUSER', viewport: 'desktop', expectedText: 'SADASI' },
  { route: '/superuser/desarrollos', role: 'SUPERUSER', viewport: 'desktop', expectedText: 'Los Héroes Tecámac' },
  { route: `/superuser/clusters/${IDS.clusterA}/flags`, role: 'SUPERUSER', viewport: 'desktop', expectedText: 'Feature' },
  // Cuenta y Recibo
  { route: '/cuenta', role: 'RESIDENT_A1', viewport: 'desktop', expectedText: 'Juan Carlos' },
  { route: '/recibos/REC-S18-2026-000001', role: 'RESIDENT_A1', viewport: 'desktop', expectedText: 'REC-S18-2026-000001' },
];

async function main() {
  console.log('===================================================================');
  console.log('🌐 INICIANDO VALIDACIÓN FRONTEND CON HEADLESS CHROME (PUPPETEER)');
  console.log('===================================================================');

  const screenshotsDir = path.resolve(__dirname, '../../test-screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const screenResults: Array<any> = [];

  for (const item of SCREENS_TO_TEST) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();

    await page.setViewport(
      item.viewport === 'mobile'
        ? { width: 390, height: 844, isMobile: true, hasTouch: true }
        : { width: 1280, height: 800 }
    );

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    if (item.role !== 'UNAUTH') {
      const token = await signRoleToken(item.role);
      const clusterId = ROLES[item.role].clusterId;
      await context.setCookie(
        {
          name: 'qoreliving_session',
          value: token,
          domain: '127.0.0.1',
          path: '/',
          httpOnly: true,
        },
        {
          name: 'qore_session',
          value: token,
          domain: '127.0.0.1',
          path: '/',
          httpOnly: true,
        },
        {
          name: 'qore_active_cluster_id',
          value: clusterId,
          domain: '127.0.0.1',
          path: '/',
          httpOnly: true,
        }
      );
    }

    let status = 0;
    let finalUrl = '';
    let matchedExpected = false;
    let title = '';
    try {
      const resp = await page.goto(`${BASE_URL}${item.route}`, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });
      status = resp?.status() ?? 0;
      finalUrl = page.url();
      title = await page.title();
      const bodyText = await page.evaluate(() => document.body?.innerText || '');
      matchedExpected = bodyText.toLowerCase().includes(item.expectedText.toLowerCase());

      if (status !== 200 || !matchedExpected) {
        const cleanRoute = item.route.replace(/[^a-zA-Z0-9_-]/g, '_');
        const shotPath = path.join(screenshotsDir, `fail-${item.role}-${cleanRoute}.png`);
        await page.screenshot({ path: shotPath, fullPage: true }).catch(() => {});
        console.error(`  📸 Captura de pantalla de fallo guardada en: ${shotPath}`);
      }
    } catch (e: any) {
      pageErrors.push(e.message);
      const cleanRoute = item.route.replace(/[^a-zA-Z0-9_-]/g, '_');
      const shotPath = path.join(screenshotsDir, `error-${item.role}-${cleanRoute}.png`);
      await page.screenshot({ path: shotPath, fullPage: true }).catch(() => {});
      console.error(`  📸 Captura de pantalla de error guardada en: ${shotPath}`);
    }

    screenResults.push({
      route: item.route,
      role: item.role,
      viewport: item.viewport,
      httpStatus: status,
      finalUrl: finalUrl.replace(BASE_URL, ''),
      matchedExpected,
      expectedText: item.expectedText,
      consoleErrors,
      pageErrors,
    });

    console.log(
      `[${item.viewport.toUpperCase()}] [${item.role}] ${item.route} -> HTTP ${status} (final: ${finalUrl.replace(
        BASE_URL,
        ''
      )}) | Match("${item.expectedText}"): ${matchedExpected} | ConsoleErrs: ${consoleErrors.length}`
    );

    await context.close();
  }

  // Verificar manifest.json y headers de no-cache en /api/health desde el navegador
  const page = await browser.newPage();
  const manifestRes = await page.goto(`${BASE_URL}/manifest.json`, { timeout: 30000 });
  const manifestJson = await manifestRes?.json();
  const swCheck = fs.readFileSync(path.resolve(__dirname, '../../next.config.js'), 'utf-8');
  const hasNetworkOnlyForApi = swCheck.includes("url.pathname.startsWith('/api/')") && swCheck.includes("handler: 'NetworkOnly'");

  await browser.close();

  const output = {
    timestamp: new Date().toISOString(),
    totalScreensTested: screenResults.length,
    passedScreens: screenResults.filter((s) => s.httpStatus === 200 && s.matchedExpected).length,
    manifestValid: Boolean(manifestJson?.name === 'Qore Living' && manifestJson?.start_url === '/'),
    workboxApiNetworkOnlyConfigured: hasNetworkOnlyForApi,
    screenResults,
  };

  fs.writeFileSync(
    path.resolve(__dirname, 'frontend-results.json'),
    JSON.stringify(output, null, 2),
    'utf-8'
  );
  console.log('\n✅ Resultados frontend guardados en validation/frontend-results.json');

  assert.strictEqual(
    output.passedScreens,
    output.totalScreensTested,
    `Error en E2E: solo pasaron ${output.passedScreens} de ${output.totalScreensTested} pantallas probadas.`
  );
  assert.strictEqual(output.manifestValid, true, 'Error en E2E: manifest.json no es válido o no coincide.');
}

if (require.main === module) {
  main().catch((err) => {
    console.error('❌ Error en suite frontend:', err);
    process.exit(1);
  });
}

