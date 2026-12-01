import type { MasterJSON } from './types';

/** Pemisah tampilan jalur hierarki: Makanan › Sereal › Beras */
export const JALUR_SEP = ' › ';

/**
 * Bangun peta kode komoditas 7 digit → jalur "Kelompok › Subkelompok › Kelas".
 * Dipakai fitur Cocokkan agar tidak perlu mengubah payload Web Worker.
 */
export function buildJalurKomoditas(master: MasterJSON | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!master) return map;

  const kelompok = new Map(master.kelompok.map((item) => [item.k, item.n]));
  const subkelompok = new Map(master.subkelompok.map((item) => [item.k, item.n]));
  const kelas = new Map(master.kelas.map((item) => [item.k, item.n]));

  for (const kom of master.komoditas) {
    const parts = [
      kelompok.get(kom.k.slice(0, 2)),
      subkelompok.get(kom.k.slice(0, 3)),
      kelas.get(kom.k.slice(0, 4)),
    ].filter((part): part is string => Boolean(part));
    map.set(kom.k, parts.join(JALUR_SEP));
  }

  return map;
}
