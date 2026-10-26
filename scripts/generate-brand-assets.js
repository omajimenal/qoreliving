const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function generate() {
  console.log('🎨 Generando assets corporativos de Qore Living con la "Q" oficial...');

  const sourceIconPath = path.resolve(__dirname, '../../Assets/Visual/qoreliving-icon-removebg-preview.png');
  const sourceHorizontalPath = path.resolve(__dirname, '../../Assets/Visual/qoreliving-horizontal.png-removebg-preview.png');
  const sourceStackedPath = path.resolve(__dirname, '../../Assets/Visual/qoreliving-stacked-removebg-preview.png');

  if (!fs.existsSync(sourceIconPath)) {
    throw new Error(`No se encontró el asset fuente: ${sourceIconPath}`);
  }

  // 1. Obtener la "Q" recortada con fondo transparente
  const trimmedQBuffer = await sharp(sourceIconPath).trim().toBuffer();
  const qMeta = await sharp(trimmedQBuffer).metadata();
  console.log(`✅ Isotipo Q recortado: ${qMeta.width}x${qMeta.height} px (ratio: ${(qMeta.width / qMeta.height).toFixed(2)})`);

  // Crear versión en blanco puro de la "Q" para lienzos oscuros (#00875a)
  // Obtenemos los canales del Q verde y sustituimos R, G, B por 255 manteniendo el canal alfa intacto
  const { data: qData, info: qInfo } = await sharp(trimmedQBuffer).raw().toBuffer({ resolveWithObject: true });
  const whiteQData = Buffer.from(qData);
  for (let i = 0; i < whiteQData.length; i += qInfo.channels) {
    whiteQData[i] = 255;     // R
    whiteQData[i + 1] = 255; // G
    whiteQData[i + 2] = 255; // B
    // whiteQData[i + 3] es el Alpha original
  }
  const whiteQBuffer = await sharp(whiteQData, {
    raw: {
      width: qInfo.width,
      height: qInfo.height,
      channels: qInfo.channels,
    },
  }).png().toBuffer();
  console.log('✅ Versión blanca de la Q generada exitosamente.');

  // 2. Generar public/images/logo/
  const logoDir = path.resolve(__dirname, '../public/images/logo');
  if (!fs.existsSync(logoDir)) fs.mkdirSync(logoDir, { recursive: true });

  // 2a. qore-icon.png (alta resolución transparente)
  const qoreIconHighRes = await sharp(trimmedQBuffer)
    .resize(256, Math.round(256 * (qMeta.height / qMeta.width)), { fit: 'contain' })
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(logoDir, 'qore-icon.png'), qoreIconHighRes);
  console.log('✅ public/images/logo/qore-icon.png actualizado (transparente)');

  // 2b. qore-living-horizontal.png
  const trimmedHorizontalBuffer = await sharp(sourceHorizontalPath).trim().toBuffer();
  const hMeta = await sharp(trimmedHorizontalBuffer).metadata();
  const horizontal2x = await sharp(trimmedHorizontalBuffer)
    .resize(hMeta.width * 2, hMeta.height * 2, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(logoDir, 'qore-living-horizontal.png'), horizontal2x);
  console.log('✅ public/images/logo/qore-living-horizontal.png actualizado (transparente)');

  // 2c. qore-living-vertical.png
  const trimmedStackedBuffer = await sharp(sourceStackedPath).trim().toBuffer();
  const sMeta = await sharp(trimmedStackedBuffer).metadata();
  const stacked2x = await sharp(trimmedStackedBuffer)
    .resize(sMeta.width * 2, sMeta.height * 2, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(logoDir, 'qore-living-vertical.png'), stacked2x);
  console.log('✅ public/images/logo/qore-living-vertical.png actualizado (transparente)');

  // 3. Generar iconos PWA Transparentes (icon-192, icon-512, icon.png)
  const iconsDir = path.resolve(__dirname, '../public/icons');
  if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir, { recursive: true });

  // Función auxiliar para centrar imagen en lienzo transparente
  async function makeTransparentIcon(size, targetInnerSize) {
    const resizedQ = await sharp(trimmedQBuffer)
      .resize(targetInnerSize, targetInnerSize, { fit: 'contain' })
      .toBuffer();

    const resizedMeta = await sharp(resizedQ).metadata();
    const left = Math.round((size - resizedMeta.width) / 2);
    const top = Math.round((size - resizedMeta.height) / 2);

    return sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: resizedQ, left, top }])
      .png()
      .toBuffer();
  }

  // Función auxiliar para icono con fondo sólido verde esmeralda (#00875a) con la Q blanca
  async function makeEmeraldIcon(size, targetInnerSize) {
    const resizedWhiteQ = await sharp(whiteQBuffer)
      .resize(targetInnerSize, targetInnerSize, { fit: 'contain' })
      .toBuffer();

    const resizedMeta = await sharp(resizedWhiteQ).metadata();
    const left = Math.round((size - resizedMeta.width) / 2);
    const top = Math.round((size - resizedMeta.height) / 2);

    return sharp({
      create: {
        width: size,
        height: size,
        channels: 3,
        background: '#00875a',
      },
    })
      .composite([{ input: resizedWhiteQ, left, top }])
      .removeAlpha()
      .png()
      .toBuffer();
  }

  // 3a. icon-192.png (192x192 transparente)
  const icon192 = await makeTransparentIcon(192, 160);
  fs.writeFileSync(path.resolve(__dirname, '../public/icon-192.png'), icon192);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/icon-192.png'), icon192);
  console.log('✅ icon-192.png generado (192x192 transparente con la Q)');

  // 3b. icon-512.png & icon.png (512x512 transparente)
  const icon512 = await makeTransparentIcon(512, 420);
  fs.writeFileSync(path.resolve(__dirname, '../public/icon-512.png'), icon512);
  fs.writeFileSync(path.resolve(__dirname, '../public/icon.png'), icon512);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/icon-512.png'), icon512);
  console.log('✅ icon-512.png e icon.png generados (512x512 transparente con la Q)');

  // 3c. apple-touch-icon.png (180x180 sobre fondo verde corporativo #00875a para evitar fondo blanco/negro en iOS)
  const appleTouchIcon = await makeEmeraldIcon(180, 116);
  fs.writeFileSync(path.resolve(__dirname, '../public/apple-touch-icon.png'), appleTouchIcon);
  fs.writeFileSync(path.resolve(__dirname, '../public/apple-touch-icon-precomposed.png'), appleTouchIcon);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/apple-touch-icon.png'), appleTouchIcon);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/apple-touch-icon-precomposed.png'), appleTouchIcon);
  console.log('✅ apple-touch-icon.png y apple-touch-icon-precomposed.png generados (180x180 sólido #00875a con Q blanca centrada)');

  // 3d. icon-maskable.png (512x512 sobre fondo verde corporativo #00875a dentro de zona segura del 80%)
  const iconMaskable = await makeEmeraldIcon(512, 330);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/icon-maskable.png'), iconMaskable);
  console.log('✅ icon-maskable.png generado (512x512 sólido #00875a con Q blanca dentro de zona segura)');

  // 3e. Favicons (32x32 y 16x16 transparentes)
  const favicon32 = await makeTransparentIcon(32, 28);
  const favicon16 = await makeTransparentIcon(16, 14);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/favicon-32x32.png'), favicon32);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/favicon-16x16.png'), favicon16);
  fs.writeFileSync(path.resolve(__dirname, '../public/favicon.ico'), favicon32);
  fs.writeFileSync(path.resolve(__dirname, '../src/app/favicon.ico'), favicon32);
  console.log('✅ favicon.ico (public/ y src/app/) y favicons 32/16 generados con fondo transparente');

  // 3f. SVG Wrappers limpios (sin rectángulos blancos)
  const svg192 = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">
  <image href="/icons/icon-192.png" width="192" height="192"/>
</svg>
`;
  const svg512 = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <image href="/icons/icon-512.png" width="512" height="512"/>
</svg>
`;
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/icon-192.svg'), svg192);
  fs.writeFileSync(path.resolve(__dirname, '../public/icons/icon-512.svg'), svg512);
  console.log('✅ icon-192.svg e icon-512.svg actualizados');

  console.log('🎉 Todos los assets corporativos con la Q oficial han sido generados exitosamente.');
}

generate().catch((err) => {
  console.error('❌ Error generando assets:', err);
  process.exit(1);
});
