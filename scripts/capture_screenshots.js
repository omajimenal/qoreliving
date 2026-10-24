const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE_URL = 'https://qoreliving.vercel.app';
const OUT_DIR = '/tmp/qore_screens';

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

async function login(page, email, password = 'password123', isMobile = false) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2', timeout: 30000 });

  const emailSel = isMobile ? '#mobile-email' : '#desktop-email';
  const passSel = isMobile ? '#mobile-password' : '#desktop-password';

  await page.waitForSelector(emailSel, { timeout: 10000 });
  await page.click(emailSel);
  await page.$eval(emailSel, (el) => (el.value = ''));
  await page.type(emailSel, email, { delay: 25 });

  await page.click(passSel);
  await page.$eval(passSel, (el) => (el.value = ''));
  await page.type(passSel, password, { delay: 25 });

  await Promise.all([
    page.evaluate((isM) => {
      const sel = isM ? '#mobile-email' : '#desktop-email';
      const form = document.querySelector(sel)?.closest('form');
      if (form) form.requestSubmit();
    }, isMobile),
    page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 20000 }).catch(() => {}),
  ]);

  await new Promise((r) => setTimeout(r, 2000));
}

async function run() {
  console.log('Iniciando captura de pantallas con Chrome...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  try {
    // 1. VISTA 1: Consola Desarrollador (/tenant) - Desktop
    console.log('Capturando Vista 1: /tenant...');
    const page1 = await browser.newPage();
    await page1.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
    await login(page1, 'sadasi@qoreliving.com', 'password123', false);
    await page1.goto(`${BASE_URL}/tenant`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 1500));
    await page1.screenshot({ path: path.join(OUT_DIR, 'vista_1_tenant.png') });
    await page1.close();

    // 2. VISTA 2: PWA Móvil Caseta (/seguridad) - Mobile
    console.log('Capturando Vista 2: /seguridad...');
    const page2 = await browser.newPage();
    await page2.setViewport({ width: 420, height: 900, deviceScaleFactor: 2, isMobile: true });
    await login(page2, 'vigilancia@senderos18.com', 'password123', true);
    await page2.goto(`${BASE_URL}/seguridad`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 1500));
    await page2.screenshot({ path: path.join(OUT_DIR, 'vista_2_caseta.png') });
    await page2.close();

    // 3. VISTA 3: PWA Móvil Casa Club (/clubhouse) - Mobile
    console.log('Capturando Vista 3: /clubhouse...');
    const page3 = await browser.newPage();
    await page3.setViewport({ width: 420, height: 900, deviceScaleFactor: 2, isMobile: true });
    await login(page3, 'staff@senderos18.com', 'password123', true);
    await page3.goto(`${BASE_URL}/clubhouse`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 1500));
    await page3.screenshot({ path: path.join(OUT_DIR, 'vista_3_clubhouse.png') });
    await page3.close();

    // 4. VISTA 4: Centro de Comunicados (/admin/comunicados) - Desktop
    console.log('Capturando Vista 4: /admin/comunicados...');
    const page4 = await browser.newPage();
    await page4.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
    await login(page4, 'admin.senderos@qoreliving.com', 'password123', false);
    await page4.goto(`${BASE_URL}/admin/comunicados`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 1500));
    await page4.screenshot({ path: path.join(OUT_DIR, 'vista_4_comunicados.png') });
    await page4.close();

    console.log('¡Todas las capturas se generaron exitosamente en /tmp/qore_screens!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Error durante capturas:', err);
  process.exit(1);
});
