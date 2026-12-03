/**
 * Prompt untuk membaca foto kuesioner SPKRT menjadi teks.
 *
 * Kuncinya: minta salin apa adanya (bukan menerjemahkan/menafsirkan) agar
 * hasilnya bisa langsung masuk pipeline Cocokkan yang membandingkan nama
 * terhadap data master — mengarang nama akan menghasilkan "Tidak cocok".
 */

export const PROMPT_BACA_KUESIONER = [
  'Foto ini adalah kuesioner survei SPKRT (Sensus Potensi Komoditas dan Rumah Tangga) berbahasa Indonesia.',
  'Tugas Anda: salin SEMUA teks yang terbaca jelas pada foto, terutama daftar nama komoditas,',
  'nama kualitas/sorting, dan satuan yang tertulis pada formulir.',
  '',
  'Aturan:',
  '1. Salin kata persis seperti tertulis — jangan menerjemahkan, memperbaiki ejaan, atau mengarang.',
  '2. Tulis SATU item per baris, contoh: "beras 118 super" atau "gula pasir kg".',
  '3. Bila ada kolom nomor/kode, abaikan angkanya; yang dibutuhkan hanya nama.',
  '4. Bagian yang buram atau tidak terbaca: lewati, jangan ditebak.',
  '5. Bila teks tidak terbaca sama sekali, balas hanya: TIDAK_ADA',
  '6. Jangan tambahkan penjelasan, nomor baris, atau format Markdown — hanya teks item mentah.',
].join('\n');
