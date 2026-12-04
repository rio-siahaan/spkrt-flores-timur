/**
 * "Apa yang Baru" — daftar pembaruan fitur aplikasi.
 * Disimpan sebagai data (bukan kode UI) agar mudah ditambahkan tiap rilis.
 * Status "sudah dibaca" disimpan di localStorage perangkat.
 */

export interface WhatsNewItem {
  id: string;
  /** Tanggal rilis (YYYY-MM-DD). */
  tanggal: string;
  judul: string;
  /** Poin perubahan, ditampilkan sebagai daftar butir. */
  poin: string[];
}

/** Urut terbaru dulu. */
export const DAFTAR_WHATS_NEW: WhatsNewItem[] = [
  {
    id: 'anggota-per-desa',
    tanggal: '2026-12-04',
    judul: 'Anggota dikelompokkan per desa',
    poin: [
      'Daftar Anggota kini menampilkan satu kartu per desa — kode SLS/RT tidak lagi dipakai.',
      'Template Excel anggota tanpa kolom SLS/RT (file lama yang masih memuatnya tetap bisa diunggah).',
      'Tetap ada tampilan "Kelompokkan per pengawas" sebagai pilihan kedua.',
    ],
  },
  {
    id: 'foto-kuesioner',
    tanggal: '2026-12-02',
    judul: 'Foto kuesioner jadi teks',
    poin: [
      'Di Cocokkan, tombol "Foto kuesioner" membaca tulisan pada foto formulir lalu menaruhnya di kolom teks — periksa dulu sebelum dicocokkan.',
      'Maksimal 3 foto per kirim; hasil otomatis diturunkan resolusinya agar cepat dan hemat.',
      'Batas penggunaan: 20 foto/hari dan 100 foto/bulan per perangkat, sisa jatahnya terlihat di layar.',
      'Foto dikirim ke Gemini hanya saat tombol ditekan dan tidak disimpan di aplikasi.',
    ],
  },
  {
    id: 'pencarian-akurat',
    tanggal: '2026-12-02',
    judul: 'Pencarian akurat & tampilan nama penuh',
    poin: [
      'Klik hasil pencarian "beras" kini langsung membuka halaman komoditasnya — tidak lagi kembali ke halaman utama.',
      'Nama kelompok, subkelompok, kelas, komoditas, dan jalurnya ditampilkan penuh tanpa tanda "…" agar tidak salah membaca kode.',
      'Fitur Cocokkan kini bisa menyimpan hasil ke Favorit.',
      'Halaman "Apa yang Baru" ini ditambahkan.',
    ],
  },
  {
    id: 'favorit-notifikasi',
    tanggal: '2026-11-20',
    judul: 'Favorit & Notifikasi',
    poin: [
      'Simpan kualitas favorit lewat ikon bintang; buka lewat ikon bintang di atas.',
      'Pengingat berkala tanggal 1 & 15 pada halaman Notifikasi, lengkap dengan notifikasi browser.',
      'Jumlah komoditas, kualitas, dan anggota ditampilkan di halaman depan.',
    ],
  },
  {
    id: 'pencocokan-lengkap',
    tanggal: '2026-11-10',
    judul: 'Cocokkan & Ekspor Excel',
    poin: [
      'Hasil pencocokan menampilkan jalur komoditas agar mudah diverifikasi.',
      'Salin kode otomatis 10 digit lengkap, dengan pilihan 3 digit di Pengaturan.',
      'Ekspor Excel kini memuat kolom Jalur Komoditas.',
    ],
  },
  {
    id: 'rilis-pertama',
    tanggal: '2026-11-01',
    judul: 'Rilis pertama SPKRT 2027',
    poin: [
      'Pencarian kode komoditas & kualitas secara offline.',
      'Konversi satuan dan usulan konversi baru.',
      'Data anggota, admin, dan mode gelap.',
    ],
  },
];

const KEY_BACA = 'spkrt-whatsnew-dibaca';

function bacaDibaca(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY_BACA);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function tulisDibaca(ids: string[]): void {
  try {
    window.localStorage.setItem(KEY_BACA, JSON.stringify(ids));
  } catch {
    // penyimpanan penuh/di-block — abaikan
  }
}

/** Pembaruan yang belum ditandai dibaca (terbaru dulu). */
export function whatsNewBelumDibaca(): WhatsNewItem[] {
  const sudah = new Set(bacaDibaca());
  return DAFTAR_WHATS_NEW.filter((item) => !sudah.has(item.id));
}

export function tandaiWhatsNewDibaca(id: string): void {
  const sudah = bacaDibaca();
  if (sudah.includes(id)) return;
  tulisDibaca([...sudah, id]);
}

export function tandaiSemuaWhatsNewDibaca(): void {
  tulisDibaca(DAFTAR_WHATS_NEW.map((item) => item.id));
}

/** Tanggal rilis terformat: "2 Desember 2026". */
export function formatTanggalRilis(iso: string): string {
  const bagian = iso.split('-');
  const tahun = Number(bagian[0]);
  const bulan = Number(bagian[1]);
  const hari = Number(bagian[2]);
  if (!tahun || !bulan || !hari) return iso;
  const namaBulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  return `${hari} ${namaBulan[bulan - 1]} ${tahun}`;
}
