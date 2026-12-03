import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bacaTeksDariFoto,
  ekstrakTeksRespons,
  pesanErrorGemini,
  siapkanFoto,
} from '../lib/gemini/bacaFoto';
import { BATAS_FOTO_BULAN, BATAS_FOTO_HARI } from '../lib/gemini/config';
import { bacaKuota, catatPemakaian, muatKuota, sisaKuota } from '../lib/gemini/quota';

const KEY_QUOTA = 'spkrt-gemini-quota';

/**
 * Lingkungan test ini tidak menyediakan localStorage — sediakan tiruan
 * sederhana (pola sama dengan whatsnew.test.ts).
 */
function stubLocalStorage(): void {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  });
}

function responsOk(teks: string): Response {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: teks }] } }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('kuota Gemini (localStorage)', () => {
  beforeEach(() => {
    stubLocalStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mulai dari nol lalu bertambah saat dicatat', () => {
    expect(bacaKuota(new Date('2026-12-02T10:00:00'))).toMatchObject({ hari: 0, bulan: 0 });
    catatPemakaian(2, new Date('2026-12-02T10:00:00'));
    catatPemakaian(1, new Date('2026-12-02T12:00:00'));
    expect(bacaKuota(new Date('2026-12-02T13:00:00'))).toMatchObject({ hari: 3, bulan: 3 });
  });

  it('reset harian saat hari berganti, bulanan tetap', () => {
    catatPemakaian(5, new Date('2026-12-01T23:00:00'));
    const besok = bacaKuota(new Date('2026-12-02T08:00:00'));
    expect(besok.hari).toBe(0);
    expect(besok.bulan).toBe(5);
  });

  it('reset bulanan saat bulan berganti', () => {
    catatPemakaian(7, new Date('2026-11-30T23:00:00'));
    const bulanBaru = bacaKuota(new Date('2026-12-01T00:01:00'));
    expect(bulanBaru.hari).toBe(0);
    expect(bulanBaru.bulan).toBe(0);
  });

  it('sisa kuota tidak pernah negatif dan muatKuota menolak melebihi batas', () => {
    catatPemakaian(BATAS_FOTO_HARI, new Date('2026-12-02T10:00:00'));
    const sisa = sisaKuota(new Date('2026-12-02T11:00:00'));
    expect(sisa.sisaHari).toBe(0);
    expect(sisa.habisHari).toBe(true);
    expect(sisa.sisaBulan).toBe(BATAS_FOTO_BULAN - BATAS_FOTO_HARI);

    const cek = muatKuota(1, new Date('2026-12-02T11:00:00'));
    expect(cek.ya).toBe(false);
    expect(cek.pesan).toMatch(/Kuota harian habis/);
  });

  it('muatKuota menolak jumlah foto melebihi sisa harian', () => {
    catatPemakaian(BATAS_FOTO_HARI - 1, new Date('2026-12-02T10:00:00'));
    const cek = muatKuota(3, new Date('2026-12-02T11:00:00'));
    expect(cek.ya).toBe(false);
    expect(cek.pesan).toMatch(/tinggal 1 foto/);
    expect(muatKuota(1, new Date('2026-12-02T11:00:00')).ya).toBe(true);
  });

  it('data rusak di localStorage dianggap nol, bukan error', () => {
    window.localStorage.setItem(KEY_QUOTA, 'bukan-json');
    expect(bacaKuota(new Date('2026-12-02T10:00:00'))).toMatchObject({ hari: 0, bulan: 0 });
  });});

describe('pesanErrorGemini', () => {
  it('kunci tidak valid → petunjuk memeriksa env', () => {
    expect(pesanErrorGemini(400, '{"error":{"code":400,"message":"API key not valid. Please pass a valid API key."}}')).toMatch(
      /VITE_GEMINI_API_KEY/,
    );
    expect(pesanErrorGemini(403, 'forbidden')).toMatch(/VITE_GEMINI_API_KEY/);
  });

  it('429 → kuota Google habis, 500 → layanan bermasalah', () => {
    expect(pesanErrorGemini(429, 'RESOURCE_EXHAUSTED')).toMatch(/Kuota Gemini dari Google habis/);
    expect(pesanErrorGemini(503, 'unavailable')).toMatch(/sedang bermasalah/);
  });
});

describe('ekstrakTeksRespons', () => {
  it('menggabungkan beberapa bagian teks', () => {
    const hasil = ekstrakTeksRespons({
      candidates: [{ content: { parts: [{ text: 'beras 118 super' }, { text: 'gula pasir' }] } }],
    });
    expect(hasil.teks).toBe('beras 118 super\ngula pasir');
    expect(hasil.pesan).toBeNull();
  });

  it('hasil kosong atau penanda TIDAK_ADA dianggap tidak ada teks', () => {
    expect(ekstrakTeksRespons({ candidates: [{ content: { parts: [] } }] }).pesan).toMatch(
      /Tidak ada teks terbaca/,
    );
    expect(
      ekstrakTeksRespons({ candidates: [{ content: { parts: [{ text: 'TIDAK_ADA' }] } }] }).pesan,
    ).toMatch(/Tidak ada teks terbaca/);
  });

  it('blokir keamanan dan error API punya pesan sendiri', () => {
    expect(ekstrakTeksRespons({ promptFeedback: { blockReason: 'SAFETY' } }).pesan).toMatch(/filter keamanan/);
    expect(ekstrakTeksRespons({ error: { message: 'quota' } }).pesan).toMatch(/quota/);
  });
});

describe('siapkanFoto', () => {
  it('mengubah foto menjadi base64 (peramban tanpa createImageBitmap)', async () => {
    const file = new File(['halo'], 'kuesioner.jpg', { type: 'image/jpeg' });
    const hasil = await siapkanFoto(file);
    expect(hasil.mime).toBe('image/jpeg');
    expect(hasil.data).toBe(btoa('halo'));
  });

  it('menolak foto melebihi 20 MB', async () => {
    const file = new File(['x'], 'besar.jpg', { type: 'image/jpeg' });
    Object.defineProperty(file, 'size', { value: 21 * 1024 * 1024 });
    await expect(siapkanFoto(file)).rejects.toThrow(/maksimal 20 MB/);
  });
});

describe('bacaTeksDariFoto', () => {
  const fetchTiruan = vi.fn();

  beforeEach(() => {
    fetchTiruan.mockReset();
    vi.stubGlobal('fetch', fetchTiruan);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('tanpa kunci API menjelaskan env yang harus diisi', async () => {
    const hasil = await bacaTeksDariFoto([new File(['x'], 'a.jpg')], { apiKey: '' });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.pesan).toMatch(/VITE_GEMINI_API_KEY/);
    expect(fetchTiruan).not.toHaveBeenCalled();
  });

  it('mengirim foto + prompt lalu mengembalikan teks', async () => {
    fetchTiruan.mockResolvedValue(responsOk('beras 118 super\ngula pasir'));
    const langkah: string[] = [];
    const hasil = await bacaTeksDariFoto([new File(['isi'], 'a.jpg', { type: 'image/jpeg' })], {
      apiKey: 'kunci-uji',
      onLangkah: (pesan) => langkah.push(pesan),
    });

    expect(hasil).toEqual({ ok: true, teks: 'beras 118 super\ngula pasir' });
    expect(langkah.some((p) => /Menyiapkan foto 1\/1/.test(p))).toBe(true);
    expect(langkah.some((p) => /Membaca 1 foto/.test(p))).toBe(true);

    const [url, init] = fetchTiruan.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('models/gemini-3.5-flash-lite:generateContent');
    expect(url).toContain('key=kunci-uji');
    const body = JSON.parse(String(init.body)) as {
      contents: Array<{ parts: Array<{ text?: string; inline_data?: { data: string } }> }>;
    };
    const parts = body.contents[0]?.parts ?? [];
    expect(parts[0]?.text).toMatch(/kuesioner/i);
    expect(parts.some((p) => p.inline_data?.data === btoa('isi'))).toBe(true);
  });

  it('respons 429 diterjemahkan ke pesan kuota', async () => {
    fetchTiruan.mockResolvedValue(new Response('{"error":{"code":429}}', { status: 429 }));
    const hasil = await bacaTeksDariFoto([new File(['x'], 'a.jpg')], { apiKey: 'kunci-uji' });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.pesan).toMatch(/Kuota Gemini dari Google habis/);
  });

  it('gagal jaringan tidak melempar dan memberi pesan ramah', async () => {
    fetchTiruan.mockRejectedValue(new TypeError('Failed to fetch'));
    const hasil = await bacaTeksDariFoto([new File(['x'], 'a.jpg')], { apiKey: 'kunci-uji' });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.pesan).toMatch(/menghubungi Gemini/);
  });
});
