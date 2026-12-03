/**
 * Kuota pemakaian fitur foto kuesioner per perangkat.
 *
 * Disimpan di localStorage (pola yang sama dengan "Apa yang Baru") sehingga
 * batas harian/bulanan tetap berlaku walau halaman dimuat ulang. Angka ini
 * melindungi kuota Google (RPM/RPD) dan bukan pengganti limit sisi server —
 * keduanya ditegakkan: kuota lokal sebelum mengirim, respons 429 Google
 * sesudahnya.
 */

import { BATAS_FOTO_BULAN, BATAS_FOTO_HARI } from './config';

const KEY = 'spkrt-gemini-quota';

export interface Kuota {
  /** Jumlah foto yang sudah terpakai hari ini. */
  hari: number;
  /** Jumlah foto yang sudah terpakai bulan ini. */
  bulan: number;
  /** Tanggal pencatatan terakhir (YYYY-MM-DD) — untuk deteksi pergantian hari. */
  tanggal: string;
  /** Bulan pencatatan terakhir (YYYY-MM) — untuk deteksi pergantian bulan. */
  bulanKey: string;
}

const KOSONG = (): Kuota => ({ hari: 0, bulan: 0, tanggal: '', bulanKey: '' });

function kunciHari(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function kunciBulan(d: Date): string {
  return kunciHari(d).slice(0, 7);
}

/** Baca kuota; otomatis direset bila hari/bulan sudah berganti. */
export function bacaKuota(sekarang: Date = new Date()): Kuota {
  const hariIni = kunciHari(sekarang);
  const bulanIni = kunciBulan(sekarang);
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...KOSONG(), tanggal: hariIni, bulanKey: bulanIni };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...KOSONG(), tanggal: hariIni, bulanKey: bulanIni };
    const obj = parsed as Partial<Kuota>;
    const hari = typeof obj.hari === 'number' && Number.isFinite(obj.hari) ? obj.hari : 0;
    const bulan = typeof obj.bulan === 'number' && Number.isFinite(obj.bulan) ? obj.bulan : 0;
    return {
      hari: obj.tanggal === hariIni ? hari : 0,
      bulan: obj.bulanKey === bulanIni ? bulan : 0,
      tanggal: hariIni,
      bulanKey: bulanIni,
    };
  } catch {
    return { ...KOSONG(), tanggal: hariIni, bulanKey: bulanIni };
  }
}

/** Catat pemakaian (dipanggil hanya setelah baca foto sukses). */
export function catatPemakaian(jumlah: number, sekarang: Date = new Date()): Kuota {
  const sebelum = bacaKuota(sekarang);
  const berikut: Kuota = {
    hari: sebelum.hari + jumlah,
    bulan: sebelum.bulan + jumlah,
    tanggal: sebelum.tanggal,
    bulanKey: sebelum.bulanKey,
  };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(berikut));
  } catch {
    // penyimpanan penuh/di-block — abaikan, kuota hanya jadi lebih longgar
  }
  return berikut;
}

export interface SisaKuota {
  sisaHari: number;
  sisaBulan: number;
  habisHari: boolean;
  habisBulan: boolean;
}

/** Sisa jatah foto hari ini dan bulan ini (tidak pernah negatif). */
export function sisaKuota(sekarang: Date = new Date()): SisaKuota {
  const kuota = bacaKuota(sekarang);
  const sisaHari = Math.max(0, BATAS_FOTO_HARI - kuota.hari);
  const sisaBulan = Math.max(0, BATAS_FOTO_BULAN - kuota.bulan);
  return { sisaHari, sisaBulan, habisHari: sisaHari === 0, habisBulan: sisaBulan === 0 };
}

/** Apakah pengiriman `jumlah` foto masih muat dalam kuota? */
export function muatKuota(jumlah: number, sekarang: Date = new Date()): { ya: boolean; pesan: string } {
  const sisa = sisaKuota(sekarang);
  if (sisa.habisHari) {
    return { ya: false, pesan: `Kuota harian habis (${BATAS_FOTO_HARI} foto hari ini). Coba lagi besok.` };
  }
  if (sisa.habisBulan) {
    return { ya: false, pesan: `Kuota bulanan habis (${BATAS_FOTO_BULAN} foto bulan ini). Coba lagi bulan depan.` };
  }
  if (jumlah > sisa.sisaHari) {
    return {
      ya: false,
      pesan: `Sisa kuota hari ini tinggal ${sisa.sisaHari} foto (pilih maksimal ${sisa.sisaHari}).`,
    };
  }
  if (jumlah > sisa.sisaBulan) {
    return {
      ya: false,
      pesan: `Sisa kuota bulan ini tinggal ${sisa.sisaBulan} foto (pilih maksimal ${sisa.sisaBulan}).`,
    };
  }
  return { ya: true, pesan: '' };
}
