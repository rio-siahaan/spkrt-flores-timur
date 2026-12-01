import type { AnggotaRow, Settings } from './types';
import { normalizePhone } from './phone';

export { normalizePhone, whatsappDeepLink, whatsappUrl } from './phone';

// ===== Parser Excel anggota =====

export interface AnggotaParseReport {
  counts: {
    kecamatan: number;
    desa: number;
    sls: number;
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
  desa: ['Desa', 'Kelurahan', 'Desa/Kelurahan'],
  sls: ['SLS/RT', 'SLS', 'RT', 'SLS / RT'],
  namaPengawas: ['Nama Pengawas', 'Pengawas'],
  hpPengawas: ['HP Pengawas', 'No HP Pengawas', 'Nomor HP Pengawas', 'Telepon Pengawas'],
  namaPetugas: ['Nama Petugas', 'Petugas'],
  hpPetugas: ['HP Petugas', 'No HP Petugas', 'Nomor HP Petugas', 'Telepon Petugas'],
};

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
      if (map.has('KECAMATAN') && map.has('DESA')) {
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
  if (!cSls) missing.push('SLS/RT');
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
  const sls = new Set<string>();
  const pengawas = new Set<string>();
  const petugas = new Set<string>();

  const get = (row: any, column: number | null) => (column ? cellToString(row.getCell(column)).trim() : '');

  for (let r = headerRow + 1; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const kec = get(row, cKec);
    const des = get(row, cDesa);
    const s = get(row, cSls);
    const nap = get(row, cNamPeng);
    const hpp = get(row, cHpPeng);
    const npt = get(row, cNamPet);
    const hpt = get(row, cHpPet);

    if (!kec && !des && !s && !nap && !npt) continue;

    if (!kec || !des || !s) {
      errors.push(`Baris ${r}: Kecamatan, Desa, dan SLS/RT wajib diisi.`);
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
    sls.add(`${kec}||${des}||${s}`);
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
        sls: sls.size,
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
  slsByKecamatanDesa: Record<string, string[]>;
  totalSl: number;
}

export function buildAnggotaIndex(rows: AnggotaRow[]): AnggotaIndex {
  const kecSet = new Set<string>();
  const desaMap = new Map<string, Set<string>>();
  const slsMap = new Map<string, Set<string>>();
  const slsAll = new Set<string>();

  for (const [kec, des, s] of rows) {
    kecSet.add(kec);
    if (!desaMap.has(kec)) desaMap.set(kec, new Set());
    desaMap.get(kec)!.add(des);
    const key = `${kec}||${des}`;
    if (!slsMap.has(key)) slsMap.set(key, new Set());
    slsMap.get(key)!.add(s);
    slsAll.add(key + '||' + s);
  }

  const desaByKecamatan: Record<string, string[]> = {};
  for (const [kec, set] of desaMap) desaByKecamatan[kec] = [...set].sort((a, b) => a.localeCompare(b, 'id'));

  const slsByKecamatanDesa: Record<string, string[]> = {};
  for (const [key, set] of slsMap) slsByKecamatanDesa[key] = [...set].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));

  return {
    kecamatan: [...kecSet].sort((a, b) => a.localeCompare(b, 'id')),
    desaByKecamatan,
    slsByKecamatanDesa,
    totalSl: slsAll.size,
  };
}

export const DEFAULT_SETTINGS: Settings = {
  tema: 'sistem',
  kecamatan: '',
  desa: '',
  salin: 'lengkap',
  namaPengusul: '',
};
