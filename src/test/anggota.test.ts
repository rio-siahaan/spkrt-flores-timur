import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseAnggotaWorkbook } from '../lib/anggota';

const HEADER = [
  'Kecamatan',
  'Desa',
  'SLS/RT',
  'Nama Pengawas',
  'HP Pengawas',
  'Nama Petugas',
  'HP Petugas',
];

async function workbookAnggota(baris: (string | null)[][]): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Anggota');
  sheet.addRow(HEADER);
  for (const row of baris) sheet.addRow(row);
  return workbook;
}

describe('parser anggota', () => {
  it('HP kosong disimpan sebagai null, bukan error', async () => {
    const workbook = await workbookAnggota([
      ['Adonara Barat', 'Waiwadan', '001/001', 'Yohanes', null, 'Maria', '081234567890'],
      ['Adonara Barat', 'Waiwadan', '001/002', 'Petrus', '081298765432', null, null],
    ]);
    const result = parseAnggotaWorkbook(workbook);

    expect(result.report.errors).toEqual([]);
    expect(result.rows).toHaveLength(2);

    // HP pengawas kosong → null; HP petugas terisi → ternormalisasi 62…
    expect(result.rows[0][4]).toBeNull();
    expect(result.rows[0][6]).toBe('6281234567890');

    // Nama petugas kosong tetap string kosong; HP petugas kosong → null
    expect(result.rows[1][5]).toBe('');
    expect(result.rows[1][6]).toBeNull();

    // Hanya peringatan, penerbitan tetap diperbolehkan
    expect(result.report.warnings.some((text) => text.includes('Yohanes'))).toBe(true);
    expect(result.report.warnings.some((text) => text.includes('Maria'))).toBe(false);
  });

  it('nomor HP tidak valid masuk invalidPhones dan tidak memblokir', async () => {
    const workbook = await workbookAnggota([
      ['Adonara Barat', 'Waiwadan', '001/001', 'Yohanes', 'bukan-nomor', 'Maria', ''],
    ]);
    const result = parseAnggotaWorkbook(workbook);

    expect(result.report.errors).toEqual([]);
    expect(result.report.invalidPhones).toHaveLength(1);
    expect(result.report.invalidPhones[0].nama).toBe('Yohanes');
    expect(result.rows[0][6]).toBeNull();
  });
});
