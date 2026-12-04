import { downloadBlob } from './clipboard';

interface ExportRow {
  no: number;
  input: string;
  status: string;
  namaKomoditas: string;
  jalurKomoditas: string;
  namaKualitas: string;
  kodeKualitas: string;
  kodeLengkap: string;
  rekomendasi: string;
}

async function loadExcelJs(): Promise<any> {
  const mod: any = await import('exceljs/dist/exceljs.min.js');
  return mod?.default ?? mod;
}

function setTextCell(row: any, index: number, value: string): void {
  const cell = row.getCell(index);
  cell.value = value;
  cell.numFmt = '@';
}

function styleHeader(row: any): void {
  row.font = { bold: true };
  row.eachCell((cell: any) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDF8EC' } };
    cell.alignment = { vertical: 'middle', wrapText: true };
  });
}

export async function exportPencocokanXlsx(rows: ExportRow[], filename: string): Promise<void> {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SPKRT 2027 Flores Timur';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Hasil');
  sheet.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Input', key: 'input', width: 28 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Nama Komoditas', key: 'komoditas', width: 34 },
    { header: 'Jalur Komoditas', key: 'jalur', width: 40 },
    { header: 'Nama Kualitas', key: 'kualitas', width: 28 },
    { header: 'Kode Kualitas', key: 'kodeKualitas', width: 14 },
    { header: 'Kode Lengkap', key: 'kodeLengkap', width: 18 },
    { header: 'Rekomendasi Lain', key: 'rekomendasi', width: 50 },
  ];
  styleHeader(sheet.getRow(1));

  rows.forEach((item, index) => {
    const row = sheet.addRow({
      no: item.no,
      input: item.input,
      status: item.status,
      komoditas: item.namaKomoditas,
      jalur: item.jalurKomoditas,
      kualitas: item.namaKualitas,
      kodeKualitas: item.kodeKualitas,
      kodeLengkap: item.kodeLengkap,
      rekomendasi: item.rekomendasi,
    });
    // Kode ditulis sebagai teks agar nol di depan tidak hilang.
    setTextCell(row, 7, item.kodeKualitas);
    setTextCell(row, 8, item.kodeLengkap);
    row.alignment = { vertical: 'top', wrapText: true };
    if (index % 2 === 1) {
      row.eachCell((cell: any) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      });
    }
  });

  sheet.getRow(1).height = 32;
  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename,
  );
}

export async function downloadTemplateMaster(): Promise<void> {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Lengkap');
  const headers = [
    'Kode Kelompok',
    'Kode Subkelompok',
    'Kode Kelas',
    'Kode Komoditas',
    'Nama Komoditas',
    'Kode Kualitas',
    'Nama Kualitas',
    'Level',
  ];
  sheet.addRow(headers);
  styleHeader(sheet.getRow(1));
  const contoh: string[][] = [
    ['01', '1', '1', '1', 'BERAS', '1', '77', 'KOMODITAS'],
    ['01', '1', '1', '1', 'BERAS', '2', '99', 'KOMODITAS'],
    ['01', '1', '1', '1', 'BERAS', '6', '118 SUPER', 'KOMODITAS'],
  ];
  for (const row of contoh) {
    const added = sheet.addRow(row);
    for (let i = 1; i <= 4; i++) setTextCell(added, i, row[i - 1]);
    setTextCell(added, 6, row[5]);
  }
  sheet.columns = headers.map((_header, index) => ({
    width: [14, 16, 10, 16, 32, 14, 28, 16][index],
  }));

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    'template-master-spkrt.xlsx',
  );
}

export async function downloadTemplateAnggota(): Promise<void> {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Anggota');
  // Tanpa kolom SLS/RT — pengelompokan sekarang per desa.
  const headers = [
    'Kecamatan',
    'Desa',
    'Nama Pengawas',
    'HP Pengawas',
    'Nama Petugas',
    'HP Petugas',
  ];
  sheet.addRow(headers);
  styleHeader(sheet.getRow(1));
  const contoh: string[][] = [
    ['Adonara Barat', 'Waiwadan', 'Yohanes Beda', '081234567890', 'Maria L. Kewa', '081298765432'],
    ['Adonara Barat', 'Waiwadan', 'Yohanes Beda', '081234567890', 'Petrus Sina', '081212345678'],
  ];
  for (const row of contoh) {
    const added = sheet.addRow(row);
    // Semua kolom berteks agar nomor HP (diawali 0) tidak berubah angka.
    for (let i = 1; i <= headers.length; i++) setTextCell(added, i, row[i - 1]);
  }
  sheet.columns = headers.map((_header, index) => ({
    width: [22, 24, 26, 18, 26, 18][index],
  }));

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    'template-anggota-spkrt.xlsx',
  );
}
