import {
  kodeKelas,
  kodeKomoditas,
  kodeLengkap,
  kodeSubkelompok,
  padKode,
} from './code';
import type {
  DuplicateInfo,
  KodeNama,
  Komoditas,
  MasterJSON,
  MasterParseResult,
  ParseIssue,
  ParseReport,
  KualitasPair,
} from './types';

type AnyWorkbook = any;

const HEADER_KELOMPOK = 'KODE KELOMPOK';

function normalizeHeader(value: string): string {
  return value.toUpperCase().replace(/\s+/g, ' ').trim();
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
    if (typeof value.formula === 'string') return '';
    return String(value);
  }
  return String(value);
}

function findSheetAndHeader(workbook: AnyWorkbook): {
  worksheet: any;
  headerRow: number;
  columns: Map<string, number>;
} {
  const worksheets: any[] = [];
  const lengkap = typeof workbook.getWorksheet === 'function' ? workbook.getWorksheet('Lengkap') : null;
  if (lengkap) worksheets.push(lengkap);
  for (const ws of workbook.worksheets ?? []) {
    if (ws !== lengkap) worksheets.push(ws);
  }

  for (const ws of worksheets) {
    const maxScan = Math.min(ws.rowCount ?? 0, 40);
    const maxCols = Math.min(ws.columnCount ?? 0, 30);
    for (let r = 1; r <= maxScan; r++) {
      const row = ws.getRow(r);
      const columns = new Map<string, number>();
      for (let c = 1; c <= maxCols; c++) {
        const text = normalizeHeader(cellToString(row.getCell(c)));
        if (text) columns.set(text, c);
      }
      if (columns.has(HEADER_KELOMPOK)) {
        return { worksheet: ws, headerRow: r, columns };
      }
    }
  }

  throw new Error(
    'Sheet master tidak ditemukan. Pastikan ada sheet bernama "Lengkap" dengan header "Kode Kelompok".',
  );
}

function findColumn(columns: Map<string, number>, aliases: string[]): number | null {
  for (const alias of aliases) {
    const found = columns.get(normalizeHeader(alias));
    if (found) return found;
  }
  return null;
}

function versiDariWaktu(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}`
  );
}

function pushUniqueIssue(target: ParseIssue[], issue: ParseIssue, limit = 200): void {
  if (target.length < limit) target.push(issue);
}

/**
 * Parse worksheet master yang sudah dimuat. Dipakai browser, skrip Node, dan test.
 */
export function parseMasterWorkbook(
  workbook: AnyWorkbook,
  options: { version?: string } = {},
): MasterParseResult {
  const { worksheet, headerRow, columns } = findSheetAndHeader(workbook);

  const colKel = findColumn(columns, ['Kode Kelompok']);
  const colSub = findColumn(columns, ['Kode Subkelompok', 'Kode Sub Kelompok']);
  const colKls = findColumn(columns, ['Kode Kelas']);
  const colKom = findColumn(columns, ['Kode Komoditas']);
  const colNama = findColumn(columns, ['Nama Komoditas']);
  const colKua = findColumn(columns, ['Kode Kualitas']);
  const colNku = findColumn(columns, ['Nama Kualitas']);
  const colLevel = findColumn(columns, ['Level']);

  if (!colKel || !colNama || !colLevel) {
    throw new Error(
      'Header wajib tidak lengkap. Diperlukan kolom: Kode Kelompok, Nama Komoditas, dan Level.',
    );
  }

  const warnings: ParseIssue[] = [];
  const errors: ParseIssue[] = [];
  const duplicateRows = new Map<string, { rows: number[]; names: string[] }>();
  const commodityNameMap = new Map<string, { name: string; rows: number[]; names: Set<string> }>();

  const kelompokMap = new Map<string, KodeNama>();
  const subMap = new Map<string, KodeNama>();
  const kelasMap = new Map<string, KodeNama>();
  const komMap = new Map<string, Komoditas>();
  let kualitasCount = 0;

  const get = (row: any, col: number | null): string => (col ? cellToString(row.getCell(col)).trim() : '');

  for (let r = headerRow + 1; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const level = get(row, colLevel).toUpperCase();
    const kel = get(row, colKel);
    const sub = get(row, colSub);
    const kls = get(row, colKls);
    const kom = get(row, colKom);
    const nama = get(row, colNama);
    const kua = get(row, colKua);
    const nku = get(row, colNku);

    const allEmpty = !kel && !sub && !kls && !kom && !nama && !kua && !nku && !level;
    if (allEmpty) continue;

    // Baris penomoran (1)…(8) pada file asli.
    if (/^\(\d+\)$/.test(level) || (!level && /^\(\d+\)$/.test(kel))) continue;

    if (level === 'KELOMPOK') {
      if (!kel) {
        pushUniqueIssue(errors, { row: r, message: 'Kode kelompok kosong pada baris KELOMPOK.' });
        continue;
      }
      if (kel.length > 2) {
        pushUniqueIssue(errors, {
          row: r,
          code: kel,
          message: `Kode kelompok "${kel}" lebih dari 2 digit.`,
        });
        continue;
      }
      const k = padKode(kel, 2);
      const n = nama || nku || kua;
      const existing = kelompokMap.get(k);
      if (existing && existing.n !== n) {
        pushUniqueIssue(warnings, {
          row: r,
          code: k,
          message: `Kelompok ${k} muncul lagi dengan nama berbeda ("${n}"). Nama pertama dipertahankan.`,
        });
      } else if (!existing) {
        kelompokMap.set(k, { k, n });
      }
      continue;
    }

    if (level === 'SUBKELOMPOK') {
      if (!kel || !sub) {
        pushUniqueIssue(errors, { row: r, message: 'Kode kelompok/subkelompok kosong.' });
        continue;
      }
      if (sub.length > 1 || kel.length > 2) {
        pushUniqueIssue(errors, {
          row: r,
          code: `${kel}${sub}`,
          message: 'Kode subkelompok melebihi aturan 2-1 digit.',
        });
        continue;
      }
      const k = kodeSubkelompok(kel, sub);
      const n = nama || nku || kua;
      const existing = subMap.get(k);
      if (existing && existing.n !== n) {
        pushUniqueIssue(warnings, {
          row: r,
          code: k,
          message: `Subkelompok ${k} muncul lagi dengan nama berbeda ("${n}"). Nama pertama dipertahankan.`,
        });
      } else if (!existing) {
        subMap.set(k, { k, n });
      }
      continue;
    }

    if (level === 'KELAS') {
      if (!kel || !sub || !kls) {
        pushUniqueIssue(errors, { row: r, message: 'Kode kelompok/subkelompok/kelas kosong.' });
        continue;
      }
      if (kls.length > 1 || sub.length > 1 || kel.length > 2) {
        pushUniqueIssue(errors, {
          row: r,
          code: `${kel}${sub}${kls}`,
          message: 'Kode kelas melebihi aturan 2-1-1 digit.',
        });
        continue;
      }
      const k = kodeKelas(kel, sub, kls);
      const n = nama || nku || kua;
      const existing = kelasMap.get(k);
      if (existing && existing.n !== n) {
        pushUniqueIssue(warnings, {
          row: r,
          code: k,
          message: `Kelas ${k} muncul lagi dengan nama berbeda ("${n}"). Nama pertama dipertahankan.`,
        });
      } else if (!existing) {
        kelasMap.set(k, { k, n });
      }
      continue;
    }

    if (level === 'KOMODITAS') {
      const codeParts = [kel, sub, kls, kom, kua];
      if (codeParts.some((part) => part === '')) {
        pushUniqueIssue(errors, {
          row: r,
          code: [kel, sub, kls, kom, kua].join('|'),
          message: 'Kode komoditas/kualitas kosong pada baris KOMODITAS.',
        });
        continue;
      }
      const invalidPart = codeParts.find((part) => !/^\d+$/.test(part));
      if (invalidPart !== undefined) {
        pushUniqueIssue(errors, {
          row: r,
          code: codeParts.join('|'),
          message: `Kode mengandung karakter bukan angka: "${invalidPart}".`,
        });
        continue;
      }
      if (kel.length > 2 || sub.length > 1 || kls.length > 1 || kom.length > 3 || kua.length > 3) {
        pushUniqueIssue(errors, {
          row: r,
          code: codeParts.join('|'),
          message: `Panjang kode melebihi aturan 2-1-1-3-3 (kel ${kel.length}, sub ${sub.length}, kls ${kls.length}, kom ${kom.length}, kua ${kua.length}).`,
        });
        continue;
      }
      if (!nama) {
        pushUniqueIssue(warnings, {
          row: r,
          code: codeParts.join('|'),
          message: 'Nama komoditas kosong.',
        });
      }
      if (!nku) {
        pushUniqueIssue(warnings, {
          row: r,
          code: codeParts.join('|'),
          message: 'Nama kualitas kosong.',
        });
      }

      const k7 = kodeKomoditas(kel, sub, kls, kom);
      const k3 = padKode(kua, 3);
      const full = kodeLengkap(kel, sub, kls, kom, kua);
      const name = nama || '(tanpa nama)';

      const existingName = commodityNameMap.get(k7);
      if (!existingName) {
        commodityNameMap.set(k7, { name, rows: [r], names: new Set([name]) });
      } else {
        existingName.rows.push(r);
        existingName.names.add(name);
        if (name !== existingName.name) {
          // nama pertama dipertahankan
        }
      }

      // Hitung baris kualitas pada sumber, termasuk baris duplikat yang dilewati.
      kualitasCount += 1;

      const duplicate = duplicateRows.get(full);
      if (duplicate) {
        duplicate.rows.push(r);
        duplicate.names.push(nku);
        pushUniqueIssue(warnings, {
          row: r,
          code: full,
          message: `Kode lengkap ${full} duplikat. Baris pertama dipertahankan; baris ini dilewati.`,
        });
        continue;
      }
      duplicateRows.set(full, { rows: [r], names: [nku] });

      let commodity = komMap.get(k7);
      if (!commodity) {
        commodity = { k: k7, n: name, q: [] };
        komMap.set(k7, commodity);
      }
      const pair: KualitasPair = [k3, nku];
      commodity.q.push(pair);
      continue;
    }

    if (level) {
      pushUniqueIssue(warnings, {
        row: r,
        code: [kel, sub, kls, kom, kua].join('|'),
        message: `Level "${level}" tidak dikenal; baris diabaikan.`,
      });
    }
  }

  const duplicates: DuplicateInfo[] = [];
  for (const [code, info] of duplicateRows) {
    if (info.rows.length > 1) {
      duplicates.push({ code, rows: info.rows, names: info.names });
    }
  }

  const commodityNameConflicts: DuplicateInfo[] = [];
  for (const [code, info] of commodityNameMap) {
    if (info.names.size > 1) {
      commodityNameConflicts.push({ code, rows: info.rows, names: [...info.names] });
      pushUniqueIssue(warnings, {
        code,
        message: `Kode komoditas ${code} memiliki lebih dari satu nama (${[...info.names].join(
          ' / ',
        )}). Nama pertama "${info.name}" dipertahankan.`,
      });
    }
  }

  const kelompok = [...kelompokMap.values()].sort((a, b) => a.k.localeCompare(b.k));
  const subkelompok = [...subMap.values()].sort((a, b) => a.k.localeCompare(b.k));
  const kelas = [...kelasMap.values()].sort((a, b) => a.k.localeCompare(b.k));
  const komoditas = [...komMap.values()].sort((a, b) => a.k.localeCompare(b.k));
  for (const item of komoditas) {
    item.q.sort((a, b) => a[0].localeCompare(b[0]));
  }

  const report: ParseReport = {
    counts: {
      kelompok: kelompok.length,
      subkelompok: subkelompok.length,
      kelas: kelas.length,
      komoditas: komoditas.length,
      kualitas: kualitasCount,
    },
    warnings,
    errors,
    duplicates,
    commodityNameConflicts,
  };

  const master: MasterJSON = {
    versi: options.version ?? versiDariWaktu(),
    kelompok,
    subkelompok,
    kelas,
    komoditas,
  };

  return { master, report };
}

export type ExcelJsLoader = () => Promise<any>;

/**
 * Parse ArrayBuffer Excel. Loader exceljs disuntikkan agar browser bisa memakai
 * build UMD (dimuat dinamis) dan Node memakai paket exceljs biasa.
 */
export async function parseMasterArrayBuffer(
  buffer: ArrayBuffer,
  loadExcelJs: ExcelJsLoader,
  options: { version?: string } = {},
): Promise<MasterParseResult> {
  const mod = await loadExcelJs();
  const ExcelJS = mod?.default ?? mod;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return parseMasterWorkbook(workbook, options);
}

export function reportSummary(report: ParseReport): string {
  const { counts } = report;
  return (
    `${counts.kelompok} kelompok · ${counts.subkelompok} subkelompok · ` +
    `${counts.kelas} kelas · ${counts.komoditas} komoditas · ${counts.kualitas} kualitas`
  );
}

export { versiDariWaktu };
