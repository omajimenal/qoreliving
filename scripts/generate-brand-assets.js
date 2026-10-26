const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function main() {
  const root = path.resolve(__dirname, '..');
  const logoDir = path.join(root, 'public', 'images', 'logo');
  const iconsDir = path.join(root, 'public', 'icons');
  const publicDir = path.join(root, 'public');
  const appDir = path.join(root, 'src', 'app');

  // Ensure directories exist
  fs.mkdirSync(iconsDir, { recursive: true });

  const rawIconPath = path.join(logoDir, 'qore-icon.png');
  const rawHorizontalPath = path.join(logoDir, 'qore-living-horizontal.png');
  const rawVerticalPath = path.join(logoDir, 'qore-living-vertical.png');

  // 1. Trim source isotype (the green house)
  console.log('Trimming master isotype...');
  const trimmedHouseBuffer = await sharp(rawIconPath).trim().toBuffer();
  const trimmedMeta = await sharp(trimmedHouseBuffer).metadata();
  console.log(`Master isotype graphic bounds: ${trimmedMeta.width}x${trimmedMeta.height}`);

  // Helper to composite centered on solid white canvas
  async function generateSolidIcon(size, targetHeight) {
    const targetWidth = Math.round(targetHeight * (trimmedMeta.width / trimmedMeta.height));
    const houseResized = await sharp(trimmedHouseBuffer)
      .resize(targetWidth, targetHeight, { kernel: sharp.kernel.lanczos3 })
      .toBuffer();

    return sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
    .composite([{ input: houseResized, gravity: 'centre' }])
    .png({ quality: 100, compressionLevel: 9 })
    .toBuffer();
  }

  // 2. Generate Apple Touch Icon (180x180)
  // Target height 110px: ensures generous ~35px safe margin, safely inside iOS squircle corner mask
  console.log('Generating apple-touch-icon.png (180x180)...');
  const appleTouchBuffer = await generateSolidIcon(180, 110);
  fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), appleTouchBuffer);
  fs.writeFileSync(path.join(iconsDir, 'apple-touch-icon.png'), appleTouchBuffer);

  // 3. Generate icon-192.png (192x192)
  console.log('Generating icon-192.png (192x192)...');
  const icon192Buffer = await generateSolidIcon(192, 118);
  fs.writeFileSync(path.join(publicDir, 'icon-192.png'), icon192Buffer);
  fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), icon192Buffer);

  // 4. Generate icon-512.png (512x512)
  console.log('Generating icon-512.png (512x512)...');
  const icon512Buffer = await generateSolidIcon(512, 314);
  fs.writeFileSync(path.join(publicDir, 'icon-512.png'), icon512Buffer);
  fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), icon512Buffer);
  fs.writeFileSync(path.join(publicDir, 'icon.png'), icon512Buffer);

  // 5. Generate icon-maskable.png (512x512)
  // Target height 280px: ensures it stays well inside the 80% (409px) circular safe zone of Android adaptive icons
  console.log('Generating icon-maskable.png (512x512)...');
  const iconMaskableBuffer = await generateSolidIcon(512, 280);
  fs.writeFileSync(path.join(iconsDir, 'icon-maskable.png'), iconMaskableBuffer);

  // 6. Generate Favicons (32x32, 16x16)
  console.log('Generating favicons...');
  const favicon32Buffer = await generateSolidIcon(32, 22);
  const favicon16Buffer = await generateSolidIcon(16, 12);
  fs.writeFileSync(path.join(iconsDir, 'favicon-32x32.png'), favicon32Buffer);
  fs.writeFileSync(path.join(iconsDir, 'favicon-16x16.png'), favicon16Buffer);
  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), favicon32Buffer);
  fs.writeFileSync(path.join(appDir, 'favicon.ico'), favicon32Buffer);

  // 7. Update public/images/logo/qore-icon.png
  // High-res retina 2x centered with 6px buffer so it never clips and has zero excess asymmetric padding
  console.log('Updating qore-icon.png with centered retina graphic...');
  const retinaHouseW = trimmedMeta.width * 2; // 170
  const retinaHouseH = trimmedMeta.height * 2; // 162
  const retinaHouse = await sharp(trimmedHouseBuffer)
    .resize(retinaHouseW, retinaHouseH, { kernel: sharp.kernel.lanczos3 })
    .toBuffer();

  const cleanQoreIcon = await sharp({
    create: {
      width: retinaHouseW + 12,
      height: retinaHouseH + 12,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    }
  })
  .composite([{ input: retinaHouse, gravity: 'centre' }])
  .png({ quality: 100 })
  .toBuffer();

  fs.writeFileSync(rawIconPath, cleanQoreIcon);

  // 8. Update public/images/logo/qore-living-horizontal.png
  // Trim 44px top / 53px bottom padding and scale 2x for sharp print & retina rendering
  console.log('Updating qore-living-horizontal.png with trimmed 2x resolution...');
  const trimmedHorizontalBuffer = await sharp(rawHorizontalPath).trim().toBuffer();
  const horizMeta = await sharp(trimmedHorizontalBuffer).metadata();
  console.log(`Horizontal logo trimmed graphic bounds: ${horizMeta.width}x${horizMeta.height}`);

  const retinaHorizontal = await sharp(trimmedHorizontalBuffer)
    .resize(horizMeta.width * 2, horizMeta.height * 2, { kernel: sharp.kernel.lanczos3 })
    .png({ quality: 100 })
    .toBuffer();

  fs.writeFileSync(rawHorizontalPath, retinaHorizontal);

  // 9. Update public/images/logo/qore-living-vertical.png
  console.log('Updating qore-living-vertical.png with trimmed 2x resolution...');
  const trimmedVerticalBuffer = await sharp(rawVerticalPath).trim().toBuffer();
  const vertMeta = await sharp(trimmedVerticalBuffer).metadata();
  console.log(`Vertical logo trimmed graphic bounds: ${vertMeta.width}x${vertMeta.height}`);

  const retinaVertical = await sharp(trimmedVerticalBuffer)
    .resize(vertMeta.width * 2, vertMeta.height * 2, { kernel: sharp.kernel.lanczos3 })
    .png({ quality: 100 })
    .toBuffer();

  fs.writeFileSync(rawVerticalPath, retinaVertical);

  // 10. Also update SVG icons in public/icons/icon-192.svg and icon-512.svg with official #00875a
  console.log('Updating SVG icons with official palette and centered graphic...');
  const svg192 = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">
  <rect width="192" height="192" fill="#FFFFFF"/>
  <image href="/icons/icon-192.png" width="192" height="192"/>
</svg>
`;
  const svg512 = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#FFFFFF"/>
  <image href="/icons/icon-512.png" width="512" height="512"/>
</svg>
`;
  fs.writeFileSync(path.join(iconsDir, 'icon-192.svg'), svg192);
  fs.writeFileSync(path.join(iconsDir, 'icon-512.svg'), svg512);

  console.log('All brand and PWA assets successfully generated!');
}

main().catch((err) => {
  console.error('Error generating brand assets:', err);
  process.exit(1);
});
