# SPKRT 2027 · Kabupaten Flores Timur (PWA)

Aplikasi web progresif (PWA) untuk petugas SPKRT 2027 Kabupaten Flores Timur:
mencari kode komoditas/kualitas, mencocokkan nama barang secara massal,
mengusulkan konversi satuan, dan melihat data anggota (pengawas/petugas).

Dirancang **offline-first** untuk Android kelas bawah: semua data inti dibaca
dari IndexedDB, antarmuka berbahasa Indonesia, dan layout mobile-first 360 px.

---

## Ringkasan fitur

| Fitur | Keterangan |
|---|---|
| **Cari Kode** | Kotak cari global sampai tingkat kualitas (menampilkan jalur kelompok → subkelompok → kelas → komoditas), atau telusuri hierarki dengan panah kembali. Ketuk kartu untuk menyalin kode lengkap 10 digit (bawaan) atau kode kualitas 3 digit. |
| **Cocokkan Massal** | Tempel hingga 300 nama, pisahkan dengan baris baru/koma/titik koma/titik. Hasil berstatus **Cocok**, **Perlu dicek**, atau **Tidak cocok**, lengkap dengan rekomendasi dan jalur komoditas. Bisa disalin ke Excel atau diunduh sebagai `.xlsx`. |
| **Konversi** | Kalkulator satuan standar + kartu konversi yang disetujui admin. Petugas dapat mengusulkan konversi baru; usulan disimpan di outbox saat offline. |
| **Anggota** | Daftar pengawas & petugas **dikelompokkan per desa** (bisa difilter kecamatan/desa), lengkap dengan tombol WhatsApp. |
| **Pengaturan** | Tema terang/gelap/sistem, preferensi salin kode, info versi data, sinkronisasi manual, pasang PWA, dan hapus cache. |
| **Admin** | Halaman `/admin` (login Supabase) untuk mempublikasikan master, data anggota, konversi, dan satuan standar. |

Data master hasil audit file `Buku 5`:

- 12 kelompok
- 46 subkelompok
- 131 kelas
- 3.213 komoditas
- 40.998 baris kualitas
- 2 kode lengkap duplikat dipertahankan baris pertama (`0622005002`, `1191031001`)
- 1 kode komoditas dengan dua nama (`1191031`) memakai nama pertama

---

## Teknologi

- React 18.3 + TypeScript (strict) + Vite 5
- Tailwind CSS 3 (dark mode berbasis class)
- IndexedDB lewat `idb`
- Pencocokan teks: Fuse.js di Web Worker
- Excel: ExcelJS (dimuat dinamis, di-precache agar ekspor tetap jalan offline)
- Backend: Supabase (Auth, Postgres + RLS, Storage)
- PWA: `vite-plugin-pwa` (Workbox `generateSW`)
- Hosting: Vercel

---

## Menjalankan secara lokal

Prasyarat: **Node.js 20+** dan npm.

```bash
npm install
copy .env.example .env.local   # Windows
# cp .env.example .env.local   # macOS/Linux
npm run dev
```

Buka `http://localhost:5173`. Tanpa Supabase, aplikasi tetap berjalan memakai
seed master dan data lokal; fitur usulan/anggota akan memakai keadaan kosong.

### Variabel lingkungan

Isi `.env.local` (jangan commit):

```dotenv
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
VITE_GEMINI_API_KEY=AIza...        # opsional, untuk fitur Foto kuesioner
```

`anon key` memang publik dan aman dipakai di browser **selama RLS Supabase
dikonfigurasi** (lihat bagian berikut).

`VITE_GEMINI_API_KEY` diambil dari [Google AI Studio → API
Keys](https://aistudio.google.com/api-keys). Tanpa kunci ini, fitur **Foto
kuesioner** nonaktif dan aplikasi berjalan normal seperti biasa. Kunci ikut
terbundel ke paket JS (seperti `anon key`) — jangan pakai kunci berbayar yang
dilindungi anggaran ketat, dan gunakan kuota sesuai batasan di bawah.

---

## Perintah npm

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan Vite. |
| `npm run build` | Type-check (`tsc --noEmit`) lalu build produksi + service worker. |
| `npm run preview` | Menyajikan hasil build untuk uji offline lokal. |
| `npm run test` | Menjalankan seluruh unit test Vitest. |
| `npm run lint` | ESLint. |
| `npm run seed` | Membaca Excel master di `data/` dan menulis `public/seed/master.json`. |
| `npm run icons` | Membuat ulang ikon PWA dari `public/favicon.svg` (butuh Sharp). |

### Membangun ulang seed master

1. Letakkan file Excel di:
   `data/Buku_5_Master_Komoditas_Kualitas_SPKRT_2027.xlsx`
2. Jalankan:

```bash
npm run seed
```

Skrip memakai parser yang sama dengan halaman Admin, menampilkan laporan
jumlah/peringatan/duplikat, lalu menulis `public/seed/master.json` (±1 MB).
Seed ini ikut di-precache service worker sehingga aplikasi bisa dibuka
pertama kali tanpa internet.

Jika jumlah kelompok/subkelompok/kelas tidak sesuai acuan, skrip memberi
peringatan. Error validasi membuat proses keluar dengan kode 1.

---

## Konfigurasi Supabase

### 1. Jalankan skema

1. Buat proyek di [supabase.com](https://supabase.com).
2. Buka **SQL Editor → New query**.
3. Tempel seluruh isi [`supabase/schema.sql`](./supabase/schema.sql), lalu **Run**.
4. Periksa **Storage** — bucket publik `data` sudah dibuat oleh skrip.

Skema membuat:

- `admin_users`, `app_meta`, `konversi`, `satuan_standar`
- fungsi `is_admin()`, `bump_version()`, `status_usulan(ids)`
- RLS: publik hanya bisa membaca data yang disetujui; petugas hanya bisa
  menambah usulan berstatus `menunggu`
- bucket Storage `data` (baca publik, tulis & daftar file hanya admin)
- satuan standar awal (massa, volume, panjang, luas, jumlah)

### 2. Buat akun admin

1. **Authentication → Users → Add user** (email + kata sandi).
2. Salin UUID pengguna.
3. Jalankan di SQL Editor:

```sql
insert into public.admin_users (user_id)
values ('<uuid-akun-admin>');
```

4. **Authentication → Providers → Email** → matikan **Enable sign ups** agar
   tidak ada pendaftaran publik.
   **Jangan** mematikan **Enable sign in with email** (Email logins) — kalau
   dimatikan, halaman Masuk Admin gagal dengan `email_provider_disabled`
   ("Email logins are disabled"). Perbaikannya: aktifkan lagi toggle tersebut
   di halaman yang sama.

### 3. Publikasikan data

Masuk ke `/admin`, lalu:

1. **Master** — unggah Excel master, periksa laporan, klik publikasikan.
2. **Anggota** — unggah Excel anggota (template tersedia di halaman), publikasikan.
3. **Konversi** — setujui/tolak usulan petugas.
4. **Satuan** — tambah/ubah satuan standar.

Setiap publikasi menulis JSON ke Storage dan menaikkan versi di `app_meta`.
Aplikasi petugas akan mengunduh hanya bagian yang berubah saat online.

### Format Excel anggota

Sheet bernama `Anggota` (atau sheet pertama dengan header cocok), kolom:

| Kecamatan | Desa | Nama Pengawas | HP Pengawas | Nama Petugas | HP Petugas |
|---|---|---|---|---|---|

Kolom **SLS/RT sudah dihapus** — data dikelompokkan per desa. File lama yang
masih memuat kolom SLS/RT tetap bisa diunggah (kolomnya diabaikan).
Nomor HP boleh `08…`, `8…`, atau `62…`; akan dinormalisasi ke format `62…`.
Unduh template langsung dari halaman Admin → Anggota.

> Jika belum ada data anggota, aplikasi menampilkan keadaan kosong:
> “Data anggota belum diunduh. Hubungkan internet sekali untuk mengunduh.”

---

## Foto kuesioner → teks (Gemini)

Di halaman **Cocokkan**, tombol **Foto kuesioner** membaca tulisan pada foto
formulir lewat Gemini API lalu menyisipkannya ke kolom teks — pengawas tetap
**memeriksa/mengedit dulu** sebelum menekan **Cocokkan**.

### Cara mengaktifkan

1. Buat kunci di [Google AI Studio → API
   Keys](https://aistudio.google.com/api-keys) (Free tier sudah cukup).
2. Isi `VITE_GEMINI_API_KEY` di `.env.local` (lokal) dan **Vercel →
   Environment Variables** (produksi), lalu build/deploy ulang.
3. Tanpa kunci, tombol menampilkan “Fitur foto belum dikonfigurasi”.

### Batasan penggunaan

| Batasan | Nilai | Keterangan |
|---|---|---|
| Foto per kirim | **3 foto** | Dipilih sekaligus, dikirim dalam satu permintaan |
| Ukuran per foto | **≤ 20 MB** | Aplikasi otomatis mengecilkan ke maks. 1600 px sisi terpanjang (JPEG) |
| Kuota perangkat | **20 foto/hari, 100 foto/bulan** | Disimpan di `localStorage`; sisa jatah ditampilkan di UI; reset otomatis hari/bulan berganti |
| Model | `gemini-3.5-flash-lite` | Termurah & tersedia di Free tier |
| Batas waktu | **45 detik** per kirim | Tanpa percobaan ulang otomatis |
| Kuota sisi Google | RPM/TPM/RPD per proyek | Reset tengah malam Pacific; kelebihan → `429` → aplikasi menyarankan mencoba lagi nanti |
| Biaya | Free tier: gratis. Berbayar: ± **$0,30/1 jt token gambar** | ± Rp 3–4 per foto (turunan 1600 px ≈ 560–1.100 token) |
| Offline | Fitur nonaktif dengan pesan “Butuh internet” | PWA & fitur lain tetap jalan |
| Privasi | Foto dikirim ke server Google **saat tombol ditekan** | Tidak disimpan di aplikasi maupun Supabase; hasil teks hanya masuk ke kolom Cocokkan |

Pesan galat (kunci salah, 429, timeout, offline, foto buram) ditampilkan
berbahasa Indonesia di bawah tombol. Log peristiwa ada di konsol dengan
prefiks `[SPKRT]`.

---

## Alur data & offline

1. **Pertama dibuka:** master dimuat dari `public/seed/master.json` ke IndexedDB.
2. **Online:** `syncAll()` membandingkan versi `app_meta` dengan versi lokal,
   mengunduh hanya master/anggota/konversi/satuan yang berubah, lalu menulis
   semuanya dalam **satu transaksi**.
3. **Offline:** semua halaman membaca IndexedDB. Pencocokan berjalan di Web
   Worker lokal. Ekspor Excel tetap tersedia karena chunk ExcelJS di-precache.
4. **Usulan konversi:** disimpan dulu di outbox IndexedDB. Saat online, outbox
   dikirim satu per satu; kegagalan jaringan menghentikan antrean dan dicoba
   lagi nanti. Kesalahan validasi ditandai gagal beserta pesannya.
5. **Pembaruan aplikasi:** service worker memakai mode `prompt`; banner
   “Versi baru tersedia” muncul dan pengguna dapat memuat ulang.

Halaman `/admin` **tidak** di-precache dan membutuhkan internet.

---

## Deploy ke Vercel

1. Hubungkan repositori ke Vercel (atau jalankan `vercel`).
2. Framework preset: **Vite**.
3. Build command: `npm run build`; output: `dist`.
4. Tambahkan environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_GEMINI_API_KEY` (opsional — untuk fitur Foto kuesioner)
5. Deploy. `vercel.json` sudah mengatur:
   - rewrite SPA (semua rute ke `index.html`)
   - `Cache-Control` untuk `sw.js`, `manifest.webmanifest`, `assets/`, dan `seed/`

Setelah deploy, buka aplikasi sekali saat online, lalu uji **mode pesawat**:
Cari Kode, Cocokkan Massal, Konversi, dan Anggota harus tetap terbuka.

---

## Struktur proyek

```
data/                       Excel master sumber (tidak wajib di-deploy)
public/
  favicon.svg
  icons/                    Ikon PWA (hasil npm run icons)
  seed/master.json          Seed master (hasil npm run seed)
scripts/
  build-seed.ts             Parser Excel → seed JSON
  generate-icons.mjs        Generator ikon Sharp
src/
  components/               Layout, toast, badge, empty state
  context/AppContext.tsx    State aplikasi, seed, sync, tema, install prompt
  features/
    cari/                   Pencarian hierarkis
    cocokkan/               Pencocokan massal + ekspor
    konversi/               Kalkulator, kartu, usulan
    anggota/                Direktori anggota + WhatsApp
    pengaturan/             Pengaturan & info data
    admin/                  Halaman admin (chunk terpisah)
  lib/
    db.ts                   Skema IndexedDB + transaksi
    sync.ts                 Sinkronisasi berbasis versi
    outbox.ts               Antrean usulan offline
    master/                 Tipe, padding kode, parser Excel
    match/                  Normalisasi, engine Fuse, worker
    gemini/                 Foto kuesioner → teks (config, kuota, bacaFoto)
supabase/schema.sql         Skema database + RLS + storage
vercel.json                 Konfigurasi deploy
```

---

## Keamanan & privasi

- **Bucket `data` bersifat publik.** Data anggota berisi nama dan nomor HP
  pengawas/petugas. Jangan pernah mengunggah NIK, alamat rumah, atau data
  pribadi lain ke bucket ini.
- `anon key` hanya boleh dipakai bersama RLS yang benar. Jangan memakai
  `service_role key` di aplikasi klien.
- Petugas anonim hanya dapat:
  - membaca master/anggota/konversi yang sudah disetujui,
  - menambah usulan konversi berstatus `menunggu`.
- Admin harus login dan terdaftar di `admin_users`.
- **Foto kuesioner dikirim ke server Gemini/Google** saat tombol ditekan
  (bukan penyimpanan lokal). Jangan foto yang memuat data pribadi di luar
  isi kuesioner. Kunci `VITE_GEMINI_API_KEY` ikut terbundel di paket JS —
  perlakukan seperti kunci yang boleh diketahui publik dan pantau pemakaiannya.
- Jangan commit `.env.local` atau file Excel yang berisi data pribadi.

---

## Ikon & branding

Logo aplikasi ada di `public/logo.webp` (emas di atas hitam). Semua ikon
diturunkan dari file itu: jalankan `npm run icons` untuk menghasilkan ulang
`icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png`,
`favicon-32.png`, dan `public/favicon.svg`.

Palet tema mengikuti logo: emas `#E7A008` (tombol utama, aksen), hitam
`#0A0A0A` (mode gelap, ikon), dan putih (mode terang). Ubah skala warna di
`tailwind.config.js` (`brand`) bila perlu.

---

## Lisensi & kontak

Dibuat untuk kebutuhan SPKRT 2027 Kabupaten Flores Timur. Untuk perubahan data
master, gunakan file Excel resmi dan proses publikasi lewat halaman Admin.
