import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseMasterWorkbook } from '../lib/master/parseMasterExcel';

const EXCEL_PATH = resolve(
  process.cwd(),
  'data/Buku_5_Master_Komoditas_Kualitas_SPKRT_2027.xlsx',
);
const tersedia = existsSync(EXCEL_PATH);

describe('parser master (file asli)', () => {
  it.skipIf(!tersedia)(
    'menghasilkan 12/46/131/3213/40998 dan kode beras 118 super',
    async () => {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(EXCEL_PATH);
      const { master, report } = parseMasterWorkbook(workbook, { version: 'test' });

      expect(report.counts.kelompok).toBe(12);
      expect(report.counts.subkelompok).toBe(46);
      expect(report.counts.kelas).toBe(131);
      expect(report.counts.komoditas).toBe(3213);
      expect(report.counts.kualitas).toBe(40998);
      expect(report.errors).toHaveLength(0);
      expect(report.duplicates).toHaveLength(2);

      const beras = master.komoditas.find((item) => item.k === '0111001');
      expect(beras?.n).toBe('BERAS');
      const kualitas = beras?.q.find((pair) => pair[1] === '118 SUPER');
      expect(kualitas?.[0]).toBe('006');
      expect(`0111001${kualitas?.[0]}`).toBe('0111001006');
    },
    120_000,
  );
});
