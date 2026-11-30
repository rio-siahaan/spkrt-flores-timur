export const LEN = {
  kelompok: 2,
  subkelompok: 1,
  kelas: 1,
  komoditas: 3,
  kualitas: 3,
} as const;

export function padKode(value: string, length: number): string {
  return value.padStart(length, '0');
}

export function kodeSubkelompok(kelompok: string, subkelompok: string): string {
  return `${padKode(kelompok, LEN.kelompok)}${padKode(subkelompok, LEN.subkelompok)}`;
}

export function kodeKelas(kelompok: string, subkelompok: string, kelas: string): string {
  return `${kodeSubkelompok(kelompok, subkelompok)}${padKode(kelas, LEN.kelas)}`;
}

export function kodeKomoditas(
  kelompok: string,
  subkelompok: string,
  kelas: string,
  komoditas: string,
): string {
  return `${kodeKelas(kelompok, subkelompok, kelas)}${padKode(komoditas, LEN.komoditas)}`;
}

export function kodeLengkap(
  kelompok: string,
  subkelompok: string,
  kelas: string,
  komoditas: string,
  kualitas: string,
): string {
  return `${kodeKomoditas(kelompok, subkelompok, kelas, komoditas)}${padKode(kualitas, LEN.kualitas)}`;
}

/** Pisahkan kode 10 digit menjadi bagian-bagiannya. */
export function splitKodeLengkap(full: string): {
  kelompok: string;
  subkelompok: string;
  kelas: string;
  komoditas: string;
  kualitas: string;
} {
  const k = full.padStart(10, '0');
  return {
    kelompok: k.slice(0, 2),
    subkelompok: k.slice(2, 3),
    kelas: k.slice(3, 4),
    komoditas: k.slice(4, 7),
    kualitas: k.slice(7, 10),
  };
}

/** Tampilan berkelompok: 01 · 1 · 1 · 001 · 006 */
export function formatKodeLengkap(full: string): string {
  const k = full.padStart(10, '0');
  return `${k.slice(0, 2)} · ${k.slice(2, 3)} · ${k.slice(3, 4)} · ${k.slice(4, 7)} · ${k.slice(7, 10)}`;
}

/** Kode 7 digit komoditas dari kode lengkap. */
export function kodeKomoditasDariLengkap(full: string): string {
  return full.padStart(10, '0').slice(0, 7);
}
