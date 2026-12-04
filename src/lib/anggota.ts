import type { AnggotaRow, Settings } from './types';
import { normalizePhone } from './phone';

export { normalizePhone, whatsappDeepLink, whatsappUrl } from './phone';

// ===== Parser Excel anggota =====

export interface AnggotaParseReport {
  counts: {
    kecamatan: number;
    desa: number;
    /** Jumlah baris data (pengawas/petugas) yang valid. */
    baris: number;
    pengawas: number;
    petugas: number;
  };
  warnings: string[];
  errors: string[];
  invalidPhones: { row: number; nama: string; nomor: string; alasan: string }[];
}

export interface AnggotaParseResult {
  rows: AnggotaRow[];
  report: AnggotaParseReport;
}

const HEADER_ALIASES = {
  kecamatan: ['Kecamatan', 'Kec.'],
  desa: ['Desa', 'Kelurahan', 'Desa/Kelurahan', 'Nama Desa'],
  // Kolom SLS/RT sudah dihapus dari template; tetap dikenali agar file lama
  // masih bisa diunggah (nilainya disimpan tapi tidak ditampilkan lagi).
  sls: ['SLS/RT', 'SLS', 'RT', 'SLS / RT'],
  // PPL = pengawas, PML = petugas (format data BPS/Dinas Flores Timur).
  namaPengawas: ['Nama Pengawas', 'Pengawas', 'Nama PPL', 'PPL'],
  hpPengawas: [
    'HP Pengawas',
    'No HP Pengawas',
    'Nomor HP Pengawas',
    'Telepon Pengawas',
    'Nomor Telepon PPL',
    'No Telepon PPL',
    'Telepon PPL',
    'HP PPL',
  ],
  namaPetugas: ['Nama Petugas', 'Petugas', 'Nama PML', 'PML'],
  hpPetugas: [
    'HP Petugas',
    'No HP Petugas',
    'Nomor HP Petugas',
    'Telepon Petugas',
    'Nomor Telepon PML',
    'No Telepon PML',
    'Telepon PML',
    'HP PML',
  ],
};

function cocokAlias(columns: Map<string, number>, aliases: string[]): boolean {
  return aliases.some((alias) => columns.has(normHeader(alias)));
}

function cellToString(cell: any): string {
  if (!cell) return '';
  const value = cell.value;
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part: any) => String(part.text ?? '')).join('');
    }
    if (value instanceof Date) return value.toISOString();
    if (typeof value.text === 'string') return value.text;
    if (value.result !== undefined && value.result !== null) return String(value.result);
    return '';
  }
  return String(value);
}

function normHeader(v: string): string {
  return v.toUpperCase().replace(/\s+/g, ' ').trim();
}

export function parseAnggotaWorkbook(workbook: any): AnggotaParseResult {
  const sheets: any[] = [];
  const sheetAnggota = typeof workbook.getWorksheet === 'function' ? workbook.getWorksheet('Anggota') : null;
  if (sheetAnggota) sheets.push(sheetAnggota);
  for (const ws of workbook.worksheets ?? []) if (ws !== sheetAnggota) sheets.push(ws);

  let worksheet: any = null;
  let headerRow = -1;
  let columns = new Map<string, number>();

  for (const ws of sheets) {
    const maxScan = Math.min(ws.rowCount ?? 0, 30);
    for (let r = 1; r <= maxScan; r++) {
      const row = ws.getRow(r);
      const map = new Map<string, number>();
      for (let c = 1; c <= Math.min(ws.columnCount ?? 0, 20); c++) {
        const text = normHeader(cellToString(row.getCell(c)));
        if (text) map.set(text, c);
      }
      if (
        cocokAlias(map, HEADER_ALIASES.kecamatan) &&
        cocokAlias(map, HEADER_ALIASES.desa)
      ) {
        worksheet = ws;
        headerRow = r;
        columns = map;
        break;
      }
    }
    if (worksheet) break;
  }

  if (!worksheet) {
    throw new Error(
      'Sheet anggota tidak ditemukan. Pastikan ada sheet "Anggota" dengan kolom Kecamatan dan Desa.',
    );
  }

  const col = (aliases: string[]): number | null => {
    for (const a of aliases) {
      const found = columns.get(normHeader(a));
      if (found) return found;
    }
    return null;
  };

  const cKec = col(HEADER_ALIASES.kecamatan);
  const cDesa = col(HEADER_ALIASES.desa);
  const cSls = col(HEADER_ALIASES.sls);
  const cNamPeng = col(HEADER_ALIASES.namaPengawas);
  const cHpPeng = col(HEADER_ALIASES.hpPengawas);
  const cNamPet = col(HEADER_ALIASES.namaPetugas);
  const cHpPet = col(HEADER_ALIASES.hpPetugas);

  const missing: string[] = [];
  if (!cKec) missing.push('Kecamatan');
  if (!cDesa) missing.push('Desa');
  if (!cNamPeng) missing.push('Nama Pengawas');
  if (!cNamPet) missing.push('Nama Petugas');
  if (missing.length) {
    throw new Error(`Kolom wajib tidak ditemukan: ${missing.join(', ')}.`);
  }

  const rows: AnggotaRow[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  const invalidPhones: AnggotaParseReport['invalidPhones'] = [];
  const kecamatan = new Set<string>();
  const desa = new Set<string>();
  const pengawas = new Set<string>();
  const petugas = new Set<string>();

  const get = (row: any, column: number | null) => (column ? cellToString(row.getCell(column)).trim() : '');

  for (let r = headerRow + 1; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const kec = get(row, cKec);
    const des = get(row, cDesa);
    // Kolom SLS/RT opsional (file lama); file baru tanpa kolom itu → kosong.
    const s = get(row, cSls);
    const nap = get(row, cNamPeng);
    const hpp = get(row, cHpPeng);
    const npt = get(row, cNamPet);
    const hpt = get(row, cHpPet);

    if (!kec && !des && !nap && !npt) continue;

    // Lewati baris header yang terulang (beberapa file mengulang header di baris 2).
    if (HEADER_ALIASES.kecamatan.some((alias) => normHeader(kec) === normHeader(alias))) {
      continue;
    }

    if (!kec || !des) {
      errors.push(`Baris ${r}: Kecamatan dan desa wajib diisi.`);
      continue;
    }

    let hpPeng: string | null = null;
    if (hpp) {
      const norm = normalizePhone(hpp);
      hpPeng = norm.value || null;
      if (!norm.ok) {
        invalidPhones.push({ row: r, nama: nap || '(tanpa nama)', nomor: hpp, alasan: norm.reason ?? 'Tidak valid.' });
      }
    } else if (nap) {
      warnings.push(`Baris ${r}: pengawas "${nap}" tidak memiliki nomor HP (boleh dikosongkan).`);
    }

    let hpPet: string | null = null;
    if (hpt) {
      const norm = normalizePhone(hpt);
      hpPet = norm.value || null;
      if (!norm.ok) {
        invalidPhones.push({ row: r, nama: npt || '(tanpa nama)', nomor: hpt, alasan: norm.reason ?? 'Tidak valid.' });
      }
    } else if (npt) {
      warnings.push(`Baris ${r}: petugas "${npt}" tidak memiliki nomor HP (boleh dikosongkan).`);
    }

    rows.push([kec, des, s, nap, hpPeng, npt, hpPet]);
    kecamatan.add(kec);
    desa.add(`${kec}||${des}`);
    if (nap) pengawas.add(nap);
    if (npt) petugas.add(npt);
  }

  if (rows.length === 0) {
    errors.push('Tidak ada baris data anggota yang valid.');
  }

  return {
    rows,
    report: {
      counts: {
        kecamatan: kecamatan.size,
        desa: desa.size,
        baris: rows.length,
        pengawas: pengawas.size,
        petugas: petugas.size,
      },
      warnings,
      errors,
      invalidPhones,
    },
  };
}

export async function parseAnggotaArrayBuffer(
  buffer: ArrayBuffer,
  loadExcelJs: () => Promise<any>,
): Promise<AnggotaParseResult> {
  const mod = await loadExcelJs();
  const ExcelJS = mod?.default ?? mod;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return parseAnggotaWorkbook(workbook);
}

export interface AnggotaIndex {
  kecamatan: string[];
  desaByKecamatan: Record<string, string[]>;
  /** Jumlah desa unik (kecamatan + desa). */
  totalDesa: number;
}

export function buildAnggotaIndex(rows: AnggotaRow[]): AnggotaIndex {
  const kecSet = new Set<string>();
  const desaMap = new Map<string, Set<string>>();
  const desaAll = new Set<string>();

  for (const [kec, des] of rows) {
    kecSet.add(kec);
    if (!desaMap.has(kec)) desaMap.set(kec, new Set());
    desaMap.get(kec)!.add(des);
    desaAll.add(`${kec}||${des}`);
  }

  const desaByKecamatan: Record<string, string[]> = {};
  for (const [kec, set] of desaMap) desaByKecamatan[kec] = [...set].sort((a, b) => a.localeCompare(b, 'id'));

  return {
    kecamatan: [...kecSet].sort((a, b) => a.localeCompare(b, 'id')),
    desaByKecamatan,
    totalDesa: desaAll.size,
  };
}

export const DEFAULT_SETTINGS: Settings = {
  tema: 'sistem',
  kecamatan: '',
  desa: '',
  salin: 'lengkap',
  namaPengusul: '',
};
