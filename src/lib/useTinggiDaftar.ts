import { useLayoutEffect, useState, type RefObject } from 'react';

/** Tinggi tab bawah (min-h-[58px]) + ruang aman untuk safe-area ponsel. */
const NAV_BAWAH = 92;

/** Tinggi minimum agar daftar tetap terpakai pada layar sangat pendek. */
const TINGGI_MINIMUM = 200;

/**
 * Tinggi maksimum untuk daftar yang menggulir sendiri (mis. hasil pencarian
 * dan daftar kualitas) sehingga bagian bawahnya SELALU berhenti di atas
 * navigasi bawah yang `fixed` — berapa pun tinggi layar maupun panjang konten
 * di atasnya. Sebelumnya tinggi dihitung dari angka tetap (`100dvh - 300px`)
 * sehingga di sebagian layar baris terakhir jatuh di balik tab bawah.
 *
 * Posisi diukur terhadap dokumen (`rect.top + scrollY`) sehingga tidak
 * berubah saat halaman digulir — daftar tidak akan berkedip/berubah tinggi.
 * Hanya `maxHeight` yang diatur, jadi daftar pendek tetap mengikuti isinya.
 */
export function useTinggiDaftar(ref: RefObject<HTMLElement | null>): number | undefined {
  const [tinggi, setTinggi] = useState<number | undefined>(undefined);

  // Tanpa daftar dependensi: dihitung ulang tiap render agar perubahan konten
  // di atas daftar ikut memperbarui tinggi. Nilai identik tidak men-trigger
  // render ulang (dijaga oleh bentuk pembaruan fungsional).
  useLayoutEffect(() => {
    const hitung = () => {
      const el = ref.current;
      if (!el) {
        setTinggi((prev) => (prev === undefined ? prev : undefined));
        return;
      }
      const posisiDokumen = el.getBoundingClientRect().top + window.scrollY;
      const berikut = Math.max(
        TINGGI_MINIMUM,
        Math.round(window.innerHeight - posisiDokumen - NAV_BAWAH),
      );
      setTinggi((prev) => (prev === berikut ? prev : berikut));
    };

    hitung();
    window.addEventListener('resize', hitung);
    window.addEventListener('orientationchange', hitung);
    return () => {
      window.removeEventListener('resize', hitung);
      window.removeEventListener('orientationchange', hitung);
    };
  });

  return tinggi;
}
