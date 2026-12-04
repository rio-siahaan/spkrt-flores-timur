import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildAnggotaIndex, parseAnggotaWorkbook } from '../lib/anggota';
import type { AnggotaRow } from '../lib/types';

/** Format baru: tanpa kolom SLS/RT (pengelompokan per desa). */
const HEADER_BARU = ['Kecamatan', 'Desa', 'Nama Pengawas', 'HP Pengawas', 'Nama Petugas', 'HP Petugas'];

/** Format lama (sebelum penghapusan SLS/RT) — tetap harus terbaca. */
const HEADER_LAMA = ['Kecamatan', 'Desa', 'SLS/RT', 'Nama Pengawas', 'HP Pengawas', 'Nama Petugas', 'HP Petugas'];

async function workbookAnggota(
  baris: (string | null)[][],
  header: string[] = HEADER_BARU,
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Anggota');
  sheet.addRow(header);
  for (const row of baris) sheet.addRow(row);
  return workbook;
}

describe('parser anggota', () => {
  it('format baru tanpa SLS/RT terbaca; HP kosong disimpan sebagai null', async () => {
    const workbook = await workbookAnggota([
      ['Adonara Barat', 'Waiwadan', 'Yohanes', null, 'Maria', '081234567890'],
      ['Adonara Barat', 'Waiwadan', 'Petrus', '081298765432', null, null],
    ]);
    const result = parseAnggotaWorkbook(workbook);

    expect(result.report.errors).toEqual([]);
    expect(result.rows).toHaveLength(2);
    expect(result.report.counts.baris).toBe(2);

    // Bentuk baris tetap 7 slot; HP pengawas (slot 4) kosong → null;
    // HP petugas (slot 6) terisi → ternormalisasi 62…
    expect(result.rows[0][3]).toBe('Yohanes');
    expect(result.rows[0][4]).toBeNull();
    expect(result.rows[0][6]).toBe('6281234567890');

    // Nama petugas kosong tetap string kosong; HP petugas kosong → null
    expect(result.rows[1][5]).toBe('');
    expect(result.rows[1][6]).toBeNull();

    // Hanya peringatan, penerbitan tetap diperbolehkan
    expect(result.report.warnings.some((text) => text.includes('Yohanes'))).toBe(true);
    expect(result.report.warnings.some((text) => text.includes('Maria'))).toBe(false);
  });

  it('file lama yang masih memuat kolom SLS/RT tetap terbaca', async () => {
    const workbook = await workbookAnggota(
      [['Adonara Barat', 'Waiwadan', '001/001', 'Yohanes', '081298765432', 'Maria', '']],
      HEADER_LAMA,
    );
    const result = parseAnggotaWorkbook(workbook);

    expect(result.report.errors).toEqual([]);
    expect(result.rows).toHaveLength(1);
    // Nilai SLS lama tersimpan di slot lama tapi tidak lagi dihitung/ditampilkan.
    expect(result.rows[0][2]).toBe('001/001');
    expect(result.report.counts.baris).toBe(1);
    expect(result.rows[0][6]).toBeNull();
  });

  it('format file BPS (NAMA DESA, NAMA PPL/PML, Nomor Telepon) terbaca, header terulang dilewati', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('PML');
    const header = [
      'KECAMATAN ',
      'KODE DESA',
      'NAMA DESA',
      'NAMA PPL',
      'EMAIL SOBAT PPL',
      'NOMOR TELEPON PPL',
      'NAMA PML',
      'EMAIL PML',
      'NOMOR TELEPON PML',
    ];
    sheet.addRow(header);
    sheet.addRow(header); // baris 2 mengulang header — tidak boleh jadi data
    sheet.addRow([
      'TITEHENA',
      '004',
      'KONGA',
      'KRISTOFORUS',
      'kris@gmail.com',
      '6282247151636',
      'Flavianus',
      'flav@gmail.com',
      '62085239577756',
    ]);
    sheet.addRow(['ADONARA', '006', 'NISA NULAN', 'YOSEFINA', null, null, 'Romanus', null, null]);

    const result = parseAnggotaWorkbook(workbook);

    expect(result.report.errors).toEqual([]);
    expect(result.rows).toHaveLength(2);
    expect(result.report.counts.baris).toBe(2);

    // PPL → pengawas, PML → petugas; email tidak ikut tersimpan.
    expect(result.rows[0][0]).toBe('TITEHENA');
    expect(result.rows[0][1]).toBe('KONGA');
    expect(result.rows[0][3]).toBe('KRISTOFORUS');
    expect(result.rows[0][4]).toBe('6282247151636');
    expect(result.rows[0][5]).toBe('Flavianus');
    expect(result.rows[0][6]).toBe('62085239577756');
    expect(result.report.counts.pengawas).toBe(2);
    expect(result.report.counts.petugas).toBe(2);

    // Baris tanpa nomor HP → null + peringatan, bukan error.
    expect(result.rows[1][4]).toBeNull();
    expect(result.rows[1][6]).toBeNull();
    expect(result.report.warnings.some((text) => text.includes('YOSEFINA'))).toBe(true);
  });

  it('sheet tanpa header Kecamatan/Desa ditolak dengan pesan jelas', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Anggota');
    sheet.addRow(['Nama Pengawas', 'Nama Petugas']);
    sheet.addRow(['Yohanes', 'Maria']);
    expect(() => parseAnggotaWorkbook(workbook)).toThrow(/Kecamatan dan Desa/);
  });

  it('header ada tapi kolom wajib hilang → daftar kolom yang kurang', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Anggota');
    sheet.addRow(['Kecamatan', 'Desa', 'Nama Pengawas']);
    sheet.addRow(['Adonara Barat', 'Waiwadan', 'Yohanes']);
    expect(() => parseAnggotaWorkbook(workbook)).toThrow(/Nama Petugas/);
  });

  it('baris tanpa kecamatan/desa masuk errors dan tidak diterbitkan', async () => {
    const workbook = await workbookAnggota([
      ['', '', 'Yohanes', null, 'Maria', null],
      ['Adonara Barat', 'Waiwadan', 'Petrus', null, 'Maria', null],
    ]);
    const result = parseAnggotaWorkbook(workbook);

    expect(result.report.errors.some((text) => text.includes('Kecamatan dan desa wajib'))).toBe(true);
    expect(result.rows).toHaveLength(1);
  });

  it('nomor HP tidak valid masuk invalidPhones dan tidak memblokir', async () => {
    const workbook = await workbookAnggota([
      ['Adonara Barat', 'Waiwadan', 'Yohanes', 'bukan-nomor', 'Maria', ''],
    ]);
    const result = parseAnggotaWorkbook(workbook);

    expect(result.report.errors).toEqual([]);
    expect(result.report.invalidPhones).toHaveLength(1);
    expect(result.report.invalidPhones[0].nama).toBe('Yohanes');
    expect(result.rows[0][6]).toBeNull();
  });
});

describe('indeks anggota', () => {
  const rows: AnggotaRow[] = [
    ['Adonara Barat', 'Waiwadan', '', 'Yohanes', null, 'Maria', null],
    ['Adonara Barat', 'Waiwadan', '', 'Petrus', null, 'Maria', null],
    ['Adonara Barat', 'Sarae', '', 'Yohanes', null, 'Andi', null],
    ['Klungkung', 'Batursari', '', 'Dewi', null, 'Rudi', null],
  ];

  it('menghitung desa unik dan mengelompokkan per kecamatan', () => {
    const index = buildAnggotaIndex(rows);
    expect(index.totalDesa).toBe(3);
    expect(index.kecamatan).toEqual(['Adonara Barat', 'Klungkung']);
    expect(index.desaByKecamatan['Adonara Barat']).toEqual(['Sarae', 'Waiwadan']);
  });
});
