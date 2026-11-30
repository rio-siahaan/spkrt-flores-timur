/**
 * Bangun seed master dari Excel di folder `data/`.
 *
 * Jalankan: npm run seed
 * Keluaran: public/seed/master.json (dipakai saat aplikasi pertama kali dibuka offline)
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { parseMasterWorkbook, reportSummary, versiDariWaktu } from '../src/lib/master/parseMasterExcel';

const ROOT = process.cwd();
const INPUT = resolve(ROOT, 'data/Buku_5_Master_Komoditas_Kualitas_SPKRT_2027.xlsx');
const OUTPUT = resolve(ROOT, 'public/seed/master.json');

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main(): Promise<void> {
  if (!existsSync(INPUT)) {
    console.error(`\n[seed] File Excel tidak ditemukan:\n  ${INPUT}\n`);
    console.error(
      'Salin file master ke folder data/ dengan nama "Buku_5_Master_Komoditas_Kualitas_SPKRT_2027.xlsx".',
    );
    process.exitCode = 1;
    return;
  }

  const started = Date.now();
  const buffer = readFileSync(INPUT);
  const sha256 = createHash('sha256').update(buffer).digest('hex');

  console.log(`[seed] Membaca ${INPUT} (${formatBytes(buffer.byteLength)})…`);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const version = process.env.SEED_VERSION?.trim() || versiDariWaktu();
  const { master, report } = parseMasterWorkbook(workbook, { version });

  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, JSON.stringify(master), 'utf8');

  const outputSize = readFileSync(OUTPUT).byteLength;

  console.log(`[seed] ${reportSummary(report)}`);
  console.log(`[seed] Versi      : ${master.versi}`);
  console.log(`[seed] Sumber     : SHA-256 ${sha256}`);
  console.log(`[seed] Keluaran   : ${OUTPUT} (${formatBytes(outputSize)})`);
  console.log(`[seed] Peringatan : ${report.warnings.length}`);
  console.log(`[seed] Error      : ${report.errors.length}`);

  if (report.duplicates.length) {
    console.log('[seed] Kode lengkap duplikat (baris pertama dipertahankan):');
    for (const item of report.duplicates) {
      console.log(`  - ${item.code} → baris ${item.rows.join(', ')} (${item.names.join(' / ')})`);
    }
  }

  if (report.commodityNameConflicts.length) {
    console.log('[seed] Kode komoditas dengan lebih dari satu nama (nama pertama dipertahankan):');
    for (const item of report.commodityNameConflicts) {
      console.log(`  - ${item.code} → ${item.names.join(' / ')}`);
    }
  }

  if (report.warnings.length) {
    console.log('[seed] 5 peringatan pertama:');
    for (const issue of report.warnings.slice(0, 5)) {
      console.log(`  - ${issue.row ? `baris ${issue.row}: ` : ''}${issue.message}`);
    }
  }

  if (report.errors.length) {
    console.error('[seed] 5 error pertama:');
    for (const issue of report.errors.slice(0, 5)) {
      console.error(`  - ${issue.row ? `baris ${issue.row}: ` : ''}${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  const expected = { kelompok: 12, subkelompok: 46, kelas: 131 };
  const mismatch = Object.entries(expected).filter(
    ([key, value]) => report.counts[key as keyof typeof expected] !== value,
  );
  if (mismatch.length) {
    console.warn(
      `[seed] Perhatian: jumlah tidak sesuai acuan (${mismatch
        .map(([key, value]) => `${key} seharusnya ${value}`)
        .join(', ')}).`,
    );
  }

  console.log(`[seed] Selesai dalam ${((Date.now() - started) / 1000).toFixed(1)} detik.`);
}

main().catch((error) => {
  console.error('[seed] Gagal:', error);
  process.exitCode = 1;
});
