/**
 * Hasilkan ikon PWA dari public/favicon.svg.
 * Jalankan: npm run icons
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SUMBER = resolve(ROOT, 'public/favicon.svg');
const TUJUAN = resolve(ROOT, 'public/icons');

function svgMaskable() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0f766e"/>
  <g transform="translate(105 105) scale(0.59)">
    <path d="M256 74c-72 0-130 58-130 130 0 94 130 234 130 234s130-140 130-234c0-72-58-130-130-130Z" fill="#f0fdfa"/>
    <path d="M256 132c-48 0-86 38-86 86 0 62 86 154 86 154s86-92 86-154c0-48-38-86-86-86Z" fill="#0f766e"/>
    <path d="m216 220 28 28 54-58" fill="none" stroke="#f0fdfa" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

async function main() {
  mkdirSync(TUJUAN, { recursive: true });
  const favicon = readFileSync(SUMBER);

  const targets = [
    { file: 'icon-192.png', size: 192, svg: favicon },
    { file: 'icon-512.png', size: 512, svg: favicon },
    { file: 'maskable-512.png', size: 512, svg: Buffer.from(svgMaskable()) },
    { file: 'apple-touch-icon.png', size: 180, svg: favicon },
    { file: 'favicon-32.png', size: 32, svg: favicon },
  ];

  for (const target of targets) {
    const output = resolve(TUJUAN, target.file);
    await sharp(target.svg, { density: 384 })
      .resize(target.size, target.size)
      .png({ compressionLevel: 9 })
      .toFile(output);
    console.log(`[icons] ${target.file} (${target.size}×${target.size})`);
  }
}

main().catch((error) => {
  console.error('[icons] Gagal membuat ikon:', error);
  process.exitCode = 1;
});
