import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  JADWAL_NOTIFIKASI,
  belumDibaca,
  jadwalBerikutnya,
  jadwalPada,
  kunciTanggal,
  tandaiDibaca,
  tandaiSemuaDibaca,
} from '../lib/notifikasi';

/** Lingkungan test ini tidak menyediakan localStorage — sediakan tiruan sederhana. */
function stubLocalStorage(): void {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  });
}

describe('notifikasi', () => {
  beforeEach(() => {
    stubLocalStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('jadwal BL aktif pada tanggal 1 dan 15 saja', () => {
    const bl = JADWAL_NOTIFIKASI.find((item) => item.id === 'kuesioner-bl');
    expect(bl).toBeDefined();
    expect(bl?.hari).toEqual([1, 15]);

    expect(jadwalPada(new Date(2027, 0, 1))).toHaveLength(1);
    expect(jadwalPada(new Date(2027, 0, 15))).toHaveLength(1);
    expect(jadwalPada(new Date(2027, 0, 2))).toHaveLength(0);
    expect(jadwalPada(new Date(2027, 0, 31))).toHaveLength(0);
  });

  it('unread hari ini hilang setelah ditandai dibaca', () => {
    const tanggal = new Date(2027, 5, 1);
    expect(belumDibaca(tanggal)).toHaveLength(1);

    tandaiDibaca('kuesioner-bl', tanggal);
    expect(belumDibaca(tanggal)).toHaveLength(0);

    // Tanggal lain (mis. 15) tetap dianggap baru
    expect(belumDibaca(new Date(2027, 5, 15))).toHaveLength(1);
  });

  it('tandaiSemuaDibaca menandai seluruh jadwal hari itu', () => {
    const tanggal = new Date(2027, 11, 15);
    expect(belumDibaca(tanggal).length).toBeGreaterThan(0);
    tandaiSemuaDibaca(tanggal);
    expect(belumDibaca(tanggal)).toHaveLength(0);
  });

  it('kunciTanggal berformat YYYY-MM-DD lokal', () => {
    expect(kunciTanggal(new Date(2027, 0, 5))).toBe('2027-01-05');
    expect(kunciTanggal(new Date(2027, 11, 31))).toBe('2027-12-31');
  });

  it('jadwalBerikutnya menghasilkan tanggal pada 1 atau 15', () => {
    const hasil = jadwalBerikutnya(new Date(2027, 0, 2));
    expect(hasil).not.toBeNull();
    expect([1, 15]).toContain(hasil!.tanggal.getDate());
    expect(hasil!.tanggal.getDate()).toBeGreaterThanOrEqual(2);

    // Setelah tanggal 15 → loncat ke bulan berikutnya tanggal 1
    const akhir = jadwalBerikutnya(new Date(2027, 0, 20));
    expect(akhir!.tanggal.getMonth()).toBe(1);
    expect(akhir!.tanggal.getDate()).toBe(1);
  });
});
