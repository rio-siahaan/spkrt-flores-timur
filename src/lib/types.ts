export type KonversiStatus = 'menunggu' | 'disetujui' | 'ditolak';
export type Tema = 'terang' | 'gelap' | 'sistem';
export type PilihanSalin = 'kualitas' | 'lengkap';

export interface Konversi {
  id: string;
  kode_komoditas: string;
  kode_kualitas: string | null;
  nama_komoditas: string;
  nama_kualitas: string | null;
  satuan_asal: string;
  satuan_tujuan: string;
  nilai: number;
  kecamatan: string | null;
  desa: string | null;
  catatan: string | null;
  pengusul: string;
  status: KonversiStatus;
  alasan_tolak: string | null;
  dibuat_pada: string;
  diperbarui_pada: string;
}

export interface SatuanStandar {
  kategori: string;
  satuan: string;
  faktor: number;
  urutan: number;
}

/** [Kecamatan, Desa, SLS/RT, Nama Pengawas, HP Pengawas, Nama Petugas, HP Petugas]
 *  HP pengawas/petugas boleh `null` (belum diisi, bisa ditambahkan kemudian).
 *  Slot SLS/RT (indeks 2) sudah tidak dipakai tampilan — selalu diisi string
 *  (kosong untuk file baru); disimpan agar data lama tetap terbaca. */
export type AnggotaRow = [string, string, string, string, string | null, string, string | null];

export interface Settings {
  tema: Tema;
  kecamatan: string;
  desa: string;
  salin: PilihanSalin;
  namaPengusul: string;
}

export interface LocalMeta {
  master_versi: string;
  anggota_versi: string;
  konversi_versi: string;
  satuan_versi: string;
  lastSync: number | null;
}

export interface OutboxItem {
  id: string;
  payload: Omit<Konversi, 'id' | 'status' | 'alasan_tolak' | 'dibuat_pada' | 'diperbarui_pada'>;
  createdAt: number;
}

export interface MyProposal extends Omit<Konversi, 'status'> {
  status: KonversiStatus | 'gagal';
  /** true bila masih di outbox (belum terkirim). */
  pending?: boolean;
  /** pesan kegagalan validasi saat pengiriman. */
  error?: string;
}

export interface AnggotaSummary {
  kecamatan: string[];
  desaByKecamatan: Record<string, string[]>;
  totalDesa: number;
}

/** Kualitas yang disimpan pengguna sebagai favorit (tersimpan lokal di IndexedDB). */
export interface FavoritItem {
  /** Kode lengkap 10 digit — kunci unik favorit. */
  kode10: string;
  kuaKode: string;
  kuaNama: string;
  /** Nama komoditas atau jalur untuk konteks tampilan. */
  komoditas: string;
  /** Waktu disimpan (epoch ms). */
  ditambahkan: number;
}
