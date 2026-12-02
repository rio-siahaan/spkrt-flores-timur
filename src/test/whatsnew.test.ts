import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DAFTAR_WHATS_NEW,
  formatTanggalRilis,
  tandaiSemuaWhatsNewDibaca,
  tandaiWhatsNewDibaca,
  whatsNewBelumDibaca,
} from '../lib/whatsnew';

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

describe('whatsnew (Apa yang Baru)', () => {
  beforeEach(() => {
    stubLocalStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('daftar rilis unik, berurutan terbaru dulu, dan punya poin', () => {
    expect(DAFTAR_WHATS_NEW.length).toBeGreaterThan(0);

    const ids = DAFTAR_WHATS_NEW.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);

    const tanggal = DAFTAR_WHATS_NEW.map((item) => item.tanggal);
    expect([...tanggal].sort().reverse()).toEqual(tanggal);

    for (const item of DAFTAR_WHATS_NEW) {
      expect(item.judul.trim()).not.toBe('');
      expect(item.poin.length).toBeGreaterThan(0);
      expect(item.tanggal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('semua pembaruan baru dibaca, lalu hilang setelah ditandai', () => {
    expect(whatsNewBelumDibaca()).toHaveLength(DAFTAR_WHATS_NEW.length);

    tandaiWhatsNewDibaca(DAFTAR_WHATS_NEW[0].id);
    const sisa = whatsNewBelumDibaca();
    expect(sisa).toHaveLength(DAFTAR_WHATS_NEW.length - 1);
    expect(sisa.map((item) => item.id)).not.toContain(DAFTAR_WHATS_NEW[0].id);

    tandaiSemuaWhatsNewDibaca();
    expect(whatsNewBelumDibaca()).toHaveLength(0);
  });

  it('formatTanggalRilis menampilkan tanggal Indonesia', () => {
    expect(formatTanggalRilis('2026-12-02')).toBe('2 Desember 2026');
    expect(formatTanggalRilis('2026-11-01')).toBe('1 November 2026');
    // input rusak dikembalikan apa adanya
    expect(formatTanggalRilis('bukan-tanggal')).toBe('bukan-tanggal');
  });
});
