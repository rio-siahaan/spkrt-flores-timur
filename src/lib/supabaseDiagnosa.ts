/**
 * Diagnostik koneksi Supabase untuk pengiriman usulan konversi.
 *
 * Usulan yang gagal sering tidak muncul di log Supabase/Vercel karena
 * permintaannya tidak pernah meninggalkan browser (konfigurasi env kurang,
 * IndexedDB terblokir) atau ditolak sebelum dicatat. Modul ini menerjemahkan
 * kode error Supabase ke petunjuk perbaikan berbahasa Indonesia.
 */
import { supabase, supabaseConfigured } from './supabase';
import { errorMessage } from './errorMessage';

export function petunjukSupabase(
  kode: string | null | undefined,
  pesan: string,
): string | null {
  const code = (kode ?? '').trim();
  const teks = pesan.toLowerCase();

  if (code === '42501' || teks.includes('row-level security')) {
    return 'Tabel menolak baris baru (RLS). Jalankan ulang isi supabase/schema.sql di SQL Editor Supabase, lalu pastikan policy "konversi_usul" ada.';
  }
  if (code === '42P01' || teks.includes('does not exist')) {
    return 'Tabel/kolom tidak ditemukan. Skema Supabase belum dibuat — jalankan supabase/schema.sql.';
  }
  if (code === 'PGRST204' || (teks.includes('column') && teks.includes('schema cache'))) {
    return 'Kolom tidak cocok dengan tabel. Jalankan ulang supabase/schema.sql agar skema terbaru terbaca PostgREST.';
  }
  if (code === 'PGRST301' || teks.includes('jwt')) {
    return 'Kunci API tidak valid atau kedaluwarsa. Periksa VITE_SUPABASE_ANON_KEY lalu build ulang aplikasi.';
  }
  if (code.startsWith('23')) {
    return 'Data melanggar aturan tabel (check constraint). Periksa isi usulan — kode komoditas 7 digit, satuan maks 30 karakter, nilai > 0.';
  }
  if (/fetch|network|load failed|failed to fetch/i.test(teks)) {
    return 'Permintaan gagal di browser (jaringan/CORS). Periksa VITE_SUPABASE_URL dan koneksi internet, lalu coba lagi.';
  }
  return null;
}

export type StatusUji = 'belum' | 'sukses' | 'gagal';

export interface HasilUji {
  status: StatusUji;
  pesan: string;
  petunjuk?: string;
  kode?: string;
}

/**
 * Uji koneksi ringan: hitung baris tabel konversi tanpa mengambil datanya.
 * Tidak menulis apa pun, jadi aman dijalankan berkali-kali.
 */
export async function ujiKoneksiSupabase(): Promise<HasilUji> {
  if (!supabaseConfigured || !supabase) {
    return {
      status: 'belum',
      pesan: 'Supabase belum dikonfigurasi.',
      petunjuk:
        'Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env (atau environment Vercel), lalu build ulang aplikasi.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'gagal',
      pesan: 'Perangkat sedang offline.',
      petunjuk: 'Hubungkan internet lalu tekan tombol ini lagi.',
    };
  }

  try {
    const { error } = await supabase
      .from('konversi')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return {
        status: 'gagal',
        pesan: error.message,
        kode: error.code ?? undefined,
        petunjuk: petunjukSupabase(error.code, error.message) ?? 'Lihat detail error di bawah.',
      };
    }

    return {
      status: 'sukses',
      pesan: 'Koneksi berhasil. Tabel konversi terbaca dari Supabase.',
    };
  } catch (err) {
    const pesan = errorMessage(err, 'Gagal menghubungi Supabase.');
    return {
      status: 'gagal',
      pesan,
      petunjuk: petunjukSupabase(undefined, pesan) ?? 'Coba lagi beberapa saat lagi.',
    };
  }
}
