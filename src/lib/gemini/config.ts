/**
 * Konfigurasi fitur "Foto kuesioner → teks" (Gemini API).
 *
 * Kunci API diisi lewat env `VITE_GEMINI_API_KEY` (file `.env.local` untuk
 * pengembangan, Environment Variables di Vercel untuk produksi) — konsisten
 * dengan pola `VITE_SUPABASE_*` yang sudah dipakai aplikasi ini.
 */

const kunci = import.meta.env.VITE_GEMINI_API_KEY?.trim();

/** Apakah kunci Gemini sudah tersedia di lingkungan ini. */
export const geminiConfigured = Boolean(kunci);

/** Kunci API Gemini (kosong bila belum dikonfigurasi). */
export function geminiApiKey(): string {
  return kunci ?? '';
}

/**
 * Model baca gambar. `gemini-3.5-flash-lite` adalah model termurah yang
 * tersedia di Free tier dan mendukung input gambar (docs resmi Google:
 * input $0,30/1 jt token gambar, output $2,50/1 jt token).
 * Catatan: `gemini-2.5-flash` sudah deprecated dan otomatis diarahkan ke
 * model ini, jadi pakai ID-nya langsung agar tidak tergantung alias lama.
 */
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

/** Batas foto per satu kali kirim (dipilih pada perencanaan). */
export const BATAS_FOTO_PER_KIRIM = 3;

/** Batas ukuran foto dari sisi Gemini untuk inline image (20 MB). */
export const BATAS_UKURAN_FOTO = 20 * 1024 * 1024;

/** Batas pemakaian per perangkat (localStorage). */
export const BATAS_FOTO_HARI = 20;
export const BATAS_FOTO_BULAN = 100;

/** Batas waktu satu permintaan baca foto (detik). */
export const TIMEOUT_DETIK = 45;

/** Sisi terpanjang foto setelah diturunkan resolusinya (hemat kuota & biaya). */
export const SISI_MAKS_FOTO = 1600;

/** Kualitas JPEG hasil turunan foto (0–1). */
export const KUALITAS_FOTO = 0.85;

/** URL endpoint generateContent. */
export function geminiEndpoint(apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey,
  )}`;
}
