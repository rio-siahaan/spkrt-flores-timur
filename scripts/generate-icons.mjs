/**
 * Hasilkan ikon PWA + favicon dari public/logo.webp (emas di atas hitam).
 * Jalankan: npm run icons
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SUMBER = resolve(ROOT, 'public/logo.webp');
const TUJUAN = resolve(ROOT, 'public/icons');
const LATAR = '#0a0a0a';
const LATAR_RGB = { r: 10, g: 10, b: 10, alpha: 1 };

async function siapkanLogo(ukuran) {
  return sharp(readFileSync(SUMBER))
    .resize(ukuran, ukuran, { fit: 'contain', background: LATAR_RGB })
    .png()
    .toBuffer();
}

async function buatIkon(size, ukuranLogo) {
  const logo = await siapkanLogo(ukuranLogo);
  return sharp({ create: { width: size, height: size, channels: 3, background: LATAR } })
    .composite([{ input: logo, gravity: 'centre' }])
    .png({ compressionLevel: 9 });
}

async function main() {
  mkdirSync(TUJUAN, { recursive: true });

  const targets = [
    { file: 'icon-192.png', size: 192, logo: 192 },
    { file: 'icon-512.png', size: 512, logo: 512 },
    // Maskable: logo dibuat lebih kecil agar aman di dalam safe zone 80%.
    { file: 'maskable-512.png', size: 512, logo: 320 },
    { file: 'apple-touch-icon.png', size: 180, logo: 160 },
    { file: 'favicon-32.png', size: 32, logo: 32 },
  ];

  for (const target of targets) {
    const output = resolve(TUJUAN, target.file);
    await (await buatIkon(target.size, target.logo)).toFile(output);
    console.log(`[icons] ${target.file} (${target.size}×${target.size})`);
  }

  const favicon = await siapkanLogo(64);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="14" fill="${LATAR}"/>
  <image href="data:image/png;base64,${favicon.toString('base64')}" x="0" y="0" width="64" height="64"/>
</svg>`;
  writeFileSync(resolve(ROOT, 'public/favicon.svg'), svg);
  console.log('[icons] favicon.svg (64×64)');
}

main().catch((error) => {
  console.error('[icons] Gagal membuat ikon:', error);
  process.exitCode = 1;
});
