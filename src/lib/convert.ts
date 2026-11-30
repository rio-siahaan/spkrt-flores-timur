import type { Konversi, SatuanStandar, Settings } from './types';

export function convertStandard(
  amount: number,
  from: SatuanStandar,
  to: SatuanStandar,
): number {
  return (amount * from.faktor) / to.faktor;
}

export function reverseNilai(nilai: number): number {
  return nilai > 0 ? 1 / nilai : 0;
}

export function wilayahLabel(kecamatan: string | null, desa: string | null): string {
  if (desa && kecamatan) return `Desa ${desa}, Kec. ${kecamatan}`;
  if (desa) return `Desa ${desa}`;
  if (kecamatan) return `Kec. ${kecamatan}`;
  return 'Semua wilayah';
}

export function wilayahScore(item: Konversi, settings: Settings): number {
  const { kecamatan, desa } = settings;
  if (!kecamatan) return item.kecamatan || item.desa ? 0 : 1;
  if (item.desa && desa && item.desa === desa && item.kecamatan === kecamatan) return 3;
  if (!item.desa && item.kecamatan === kecamatan) return 2;
  if (!item.kecamatan && !item.desa) return 1;
  return 0;
}

/** Wilayah saya lebih dulu, lalu tingkat kualitas, lalu nama. */
export function sortKonversi(items: Konversi[], settings: Settings): Konversi[] {
  return [...items].sort((a, b) => {
    const wilayah = wilayahScore(b, settings) - wilayahScore(a, settings);
    if (wilayah !== 0) return wilayah;
    const tingkatA = a.kode_kualitas ? 0 : 1;
    const tingkatB = b.kode_kualitas ? 0 : 1;
    if (tingkatA !== tingkatB) return tingkatA - tingkatB;
    return (a.nama_kualitas ?? a.nama_komoditas).localeCompare(
      b.nama_kualitas ?? b.nama_komoditas,
      'id',
    );
  });
}

export function konversiUntukKomoditas(items: Konversi[], kodeKomoditas: string): Konversi[] {
  return items.filter((item) => item.kode_komoditas === kodeKomoditas);
}

export interface ConversionDuplicateInput {
  kode_komoditas: string;
  satuan_asal: string;
  satuan_tujuan: string;
  kecamatan: string | null;
  desa: string | null;
}

export function findDuplicateKonversi(
  items: Konversi[],
  input: ConversionDuplicateInput,
): Konversi | undefined {
  const norm = (v: string) => v.trim().toLowerCase();
  return items.find(
    (item) =>
      item.kode_komoditas === input.kode_komoditas &&
      norm(item.satuan_asal) === norm(input.satuan_asal) &&
      norm(item.satuan_tujuan) === norm(input.satuan_tujuan) &&
      (item.kecamatan ?? '') === (input.kecamatan ?? '') &&
      (item.desa ?? '') === (input.desa ?? ''),
  );
}
