/**
 * Foto kuesioner → teks lewat Gemini API (generateContent, inline image).
 *
 * Alur: turunkan resolusi foto (canvas JPEG) → kirim dalam SATU permintaan
 * (maksimal BATAS_FOTO_PER_KIRIM gambar) → gabungkan teks hasil baca.
 * Error jaringan/kuota diterjemahkan ke bahasa Indonesia; fungsi ini tidak
 * pernah melempar untuk kegagalan API (kembalikan { ok: false, pesan }).
 */

import {
  BATAS_UKURAN_FOTO,
  KUALITAS_FOTO,
  SISI_MAKS_FOTO,
  TIMEOUT_DETIK,
  geminiEndpoint,
  geminiApiKey,
} from './config';
import { PROMPT_BACA_KUESIONER } from './prompt';

export type HasilBaca =
  | { ok: true; teks: string }
  | { ok: false; pesan: string };

export interface OpsiBacaFoto {
  /** Dipanggil tiap langkah untuk indikator progres di UI. */
  onLangkah?: (pesan: string) => void;
  /** Menimpa kunci API (dipakai pengujian). */
  apiKey?: string;
  /** Menimpa batas waktu (dipakai pengujian). */
  timeoutMs?: number;
}

/** Gabungkan base64 dari ArrayBuffer tanpa membanjiri call stack. */
function bufferKeBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

async function fileKeBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  // jsdom/peramban lama tanpa Blob.arrayBuffer → FileReader
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca berkas foto.'));
    reader.readAsArrayBuffer(file);
  });
}

/** Perkirakan mime; foto tanpa tipe dianggap JPEG. */
function mimeFoto(file: File): string {
  if (file.type && file.type.startsWith('image/')) return file.type;
  return 'image/jpeg';
}

/**
 * Siapkan satu foto: turunkan resolusi ke maksimum SISI_MAKS_FOTO sisi
 * terpanjang lalu ekstrak base64. Bila foto tidak bisa dibuka peramban
 * (mis. HEIC), kirim berkas asli selama masih di bawah batas 20 MB.
 */
export async function siapkanFoto(file: File): Promise<{ mime: string; data: string }> {
  if (file.size > BATAS_UKURAN_FOTO) {
    throw new Error('Foto terlalu besar (maksimal 20 MB). Kompres atau foto ulang.');
  }

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const skala = Math.min(1, SISI_MAKS_FOTO / Math.max(bitmap.width, bitmap.height));
      const lebar = Math.max(1, Math.round(bitmap.width * skala));
      const tinggi = Math.max(1, Math.round(bitmap.height * skala));
      const canvas = document.createElement('canvas');
      canvas.width = lebar;
      canvas.height = tinggi;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, lebar, tinggi);
        bitmap.close?.();
        const dataUrl = canvas.toDataURL('image/jpeg', KUALITAS_FOTO);
        const data = dataUrl.slice(dataUrl.indexOf(',') + 1);
        if (data) return { mime: 'image/jpeg', data };
      }
      bitmap.close?.();
    } catch {
      // lanjut ke pengiriman berkas asli di bawah
    }
  }

  const buffer = await fileKeBuffer(file);
  return { mime: mimeFoto(file), data: bufferKeBase64(buffer) };
}

/**
 * Terjemahkan status HTTP + badan respons Gemini ke pesan Indonesia.
 * Dipisah dari pemanggilan fetch agar mudah diuji.
 */
export function pesanErrorGemini(status: number, badan: string): string {
  const teks = badan.toLowerCase();
  if (
    status === 400 &&
    (teks.includes('api_key_invalid') || teks.includes('api key not valid') || teks.includes('api_key'))
  ) {
    return 'Kunci API Gemini tidak valid. Periksa VITE_GEMINI_API_KEY.';
  }
  if (status === 401 || status === 403) {
    return 'Kunci API Gemini ditolak (tidak valid atau tidak berwenang). Periksa VITE_GEMINI_API_KEY.';
  }
  if (status === 429) {
    return 'Kuota Gemini dari Google habis atau terlalu sering dipakai. Coba lagi beberapa menit lagi.';
  }
  if (status >= 500) {
    return 'Layanan Gemini sedang bermasalah. Coba lagi beberapa menit lagi.';
  }
  if (status === 404) {
    return 'Model Gemini tidak ditemukan. Periksa pengaturan model di aplikasi.';
  }
  return `Gagal membaca foto (HTTP ${status}). Coba lagi.`;
}

/** Ambil teks dari respons generateContent; null bila kosong/diblokir. */
export function ekstrakTeksRespons(data: unknown): { teks: string | null; pesan: string | null } {
  if (!data || typeof data !== 'object') return { teks: null, pesan: 'Respons Gemini tidak terbaca.' };
  const obj = data as {
    error?: { message?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: Array<{
      finishReason?: string;
      content?: { parts?: Array<{ text?: unknown }> };
    }>;
  };
  if (obj.error?.message) return { teks: null, pesan: `Gagal membaca foto: ${obj.error.message}` };
  if (obj.promptFeedback?.blockReason) {
    return { teks: null, pesan: 'Foto ditolak filter keamanan Gemini. Coba foto lain.' };
  }
  const kandidat = obj.candidates?.[0];
  if (kandidat && (kandidat.finishReason === 'SAFETY' || kandidat.finishReason === 'PROHIBITED_CONTENT')) {
    return { teks: null, pesan: 'Foto ditolak filter keamanan Gemini. Coba foto lain.' };
  }
  const parts = kandidat?.content?.parts ?? [];
  const gabung = parts
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('\n')
    .trim();
  if (!gabung) return { teks: null, pesan: 'Tidak ada teks terbaca. Coba foto lebih dekat, lurus, dan terang.' };
  if (gabung === 'TIDAK_ADA') {
    return { teks: null, pesan: 'Tidak ada teks terbaca. Coba foto lebih dekat, lurus, dan terang.' };
  }
  return { teks: gabung, pesan: null };
}

function deteksiOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Baca teks dari maksimal BATAS_FOTO_PER_KIRIM foto kuesioner.
 * Tidak pernah melempar untuk kegagalan API/jaringan — selalu kembalikan
 * { ok: false, pesan } berbahasa Indonesia.
 */
export async function bacaTeksDariFoto(files: File[], opsi: OpsiBacaFoto = {}): Promise<HasilBaca> {
  const { onLangkah } = opsi;

  if (!files.length) return { ok: false, pesan: 'Tidak ada foto dipilih.' };
  const apiKey = (opsi.apiKey ?? geminiApiKey()).trim();
  if (!apiKey) {
    return {
      ok: false,
      pesan: 'Fitur foto belum dikonfigurasi. Isi VITE_GEMINI_API_KEY di .env lalu build ulang.',
    };
  }
  if (deteksiOffline()) {
    return { ok: false, pesan: 'Tidak ada koneksi internet. Fitur foto butuh jaringan.' };
  }

  // 1. Siapkan gambar (turunkan resolusi dulu agar hemat kuota & biaya)
  const bagian: Array<{ inline_data: { mime_type: string; data: string } }> = [];
  for (let i = 0; i < files.length; i += 1) {
    onLangkah?.(`Menyiapkan foto ${i + 1}/${files.length}…`);
    try {
      const siap = await siapkanFoto(files[i]);
      bagian.push({ inline_data: { mime_type: siap.mime, data: siap.data } });
    } catch (err) {
      return {
        ok: false,
        pesan: err instanceof Error && err.message ? err.message : 'Gagal memproses foto.',
      };
    }
  }

  // 2. Kirim dalam satu permintaan (lebih hemat RPM daripada per foto)
  onLangkah?.(`Membaca ${files.length} foto dengan Gemini…`);
  const controller = new AbortController();
  const timeoutMs = opsi.timeoutMs ?? TIMEOUT_DETIK * 1000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const respons = await fetch(geminiEndpoint(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: PROMPT_BACA_KUESIONER }, ...bagian],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 4096,
        },
      }),
    });

    const badan = await respons.text();
    if (!respons.ok) {
      console.warn('[SPKRT] Gemini menolak permintaan', { status: respons.status });
      return { ok: false, pesan: pesanErrorGemini(respons.status, badan) };
    }

    let data: unknown;
    try {
      data = JSON.parse(badan);
    } catch {
      return { ok: false, pesan: 'Respons Gemini tidak terbaca. Coba lagi.' };
    }

    const hasil = ekstrakTeksRespons(data);
    if (hasil.pesan) return { ok: false, pesan: hasil.pesan };
    onLangkah?.('Selesai.');
    return { ok: true, teks: hasil.teks ?? '' };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        pesan: `Waktu baca foto habis (${TIMEOUT_DETIK} detik). Coba lagi atau foto yang lebih jelas.`,
      };
    }
    if (deteksiOffline()) {
      return { ok: false, pesan: 'Koneksi internet terputus saat membaca foto. Coba lagi.' };
    }
    console.warn('[SPKRT] Gemini gagal dihubungi', err);
    return { ok: false, pesan: 'Tidak dapat menghubungi Gemini. Periksa koneksi internet lalu coba lagi.' };
  } finally {
    clearTimeout(timer);
  }
}
