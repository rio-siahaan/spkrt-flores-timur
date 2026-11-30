/** Semua konstanta algoritma pencocokan ada di sini. */
export const MATCH_CONFIG = {
  /** Skor minimum untuk status Cocok. */
  COCOK_MIN: 0.85,
  /** Skor minimum untuk status Perlu dicek. */
  CEK_MIN: 0.5,
  /** Selisih minimum dengan kandidat kedua agar dianggap Cocok. */
  MARGIN_MIN: 0.08,
  /** Ambang Fuse untuk pencarian global. */
  FUSE_GLOBAL_THRESHOLD: 0.45,
  /** Ambang Fuse untuk mendeteksi komoditas dari n-gram awal. */
  FUSE_COMMODITY_THRESHOLD: 0.28,
  /** Jumlah kata maksimum untuk deteksi komoditas. */
  COMMODITY_NGRAM_MAX: 4,
  /** Jumlah rekomendasi maksimum. */
  MAX_RECOMMENDATIONS: 8,
  /** Target minimum rekomendasi bila tersedia. */
  MIN_RECOMMENDATIONS: 5,
  /** Bobot token angka pada cakupan token. */
  NUMERIC_TOKEN_WEIGHT: 2.5,
} as const;

export type MatchStatus = 'cocok' | 'perlu-dicek' | 'tidak-cocok';
