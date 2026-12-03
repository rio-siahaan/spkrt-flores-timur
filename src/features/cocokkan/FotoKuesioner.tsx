import { useRef, useState } from 'react';
import { Camera, ShieldCheck } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { Spinner } from '../../components/StatusBadge';
import { errorMessage } from '../../lib/errorMessage';
import { BATAS_FOTO_PER_KIRIM, geminiConfigured } from '../../lib/gemini/config';
import { bacaTeksDariFoto } from '../../lib/gemini/bacaFoto';
import { catatPemakaian, muatKuota, sisaKuota } from '../../lib/gemini/quota';

interface Props {
  /** Dipanggil dengan teks hasil bacaan foto — biarkan pengawas memeriksa
   *  dan mengeditnya di textarea sebelum menekan "Cocokkan". */
  onHasil: (teks: string) => void;
}

/**
 * Tombol "Foto kuesioner": pilih maksimal 3 foto, kirim ke Gemini, lalu
 * sisipkan teks hasil bacaan ke textarea Cocokkan. Kuota harian/bulanan
 * disimpan di perangkat dan ditampilkan sebagai sisa jatah.
 */
export function FotoKuesioner({ onHasil }: Props) {
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [sibuk, setSibuk] = useState(false);
  const [langkah, setLangkah] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Penanda render ulang agar sisa kuota (dibaca ulang dari localStorage tiap
  // render) langsung ter-update setelah pemakaian tercatat.
  const [, setSegarkan] = useState(0);

  const sisa = sisaKuota();
  const habis = sisa.habisHari || sisa.habisBulan;
  const tombolNonaktif = !geminiConfigured || sibuk || habis;

  const handlePilih = () => {
    if (tombolNonaktif) return;
    fileRef.current?.click();
  };

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    // Bersihkan agar memilih file yang sama dua kali tetap memicu onChange.
    event.target.value = '';
    if (!files.length) return;
    if (files.length > BATAS_FOTO_PER_KIRIM) {
      setError(`Maksimal ${BATAS_FOTO_PER_KIRIM} foto per kirim. Pilih ${BATAS_FOTO_PER_KIRIM} foto atau kurangi.`);
      return;
    }

    const cek = muatKuota(files.length);
    if (!cek.ya) {
      setError(cek.pesan);
      setSegarkan((n) => n + 1);
      return;
    }

    setSibuk(true);
    setError(null);
    setLangkah('Membuka foto…');
    try {
      const hasil = await bacaTeksDariFoto(files, { onLangkah: setLangkah });
      if (!hasil.ok) {
        setError(hasil.pesan);
        return;
      }
      onHasil(hasil.teks);
      catatPemakaian(files.length);
      setSegarkan((n) => n + 1);
      showToast('Teks dari foto masuk ke kolom — periksa dulu sebelum dicocokkan.', 'success');
    } catch (err) {
      setError(errorMessage(err, 'Gagal membaca foto.'));
    } finally {
      setSibuk(false);
      setLangkah('');
    }
  };

  return (
    <div className="space-y-1.5 rounded-xl border border-dashed border-slate-300 p-2.5 dark:border-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-secondary text-xs"
          onClick={handlePilih}
          disabled={tombolNonaktif}
          aria-label="Baca teks dari foto kuesioner"
        >
          {sibuk ? <Spinner className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
          {sibuk ? 'Membaca…' : 'Foto kuesioner'}
        </button>
        <span className="min-w-0 flex-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {geminiConfigured ? (
            <>
              Sisa bacaan: <span className="font-semibold">{sisa.sisaHari}</span> hari ini ·{' '}
              <span className="font-semibold">{sisa.sisaBulan}</span> bulan ini
            </>
          ) : (
            'Fitur foto belum dikonfigurasi (VITE_GEMINI_API_KEY).'
          )}
        </span>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => void handleChange(event)}
        aria-hidden="true"
        tabIndex={-1}
      />

      {sibuk && langkah && (
        <p className="text-[11px] font-medium text-brand-700 dark:text-brand-300">{langkah}</p>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] leading-snug text-red-700 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </p>
      )}

      {!error && !sibuk && (
        <p className="flex items-start gap-1 text-[10px] leading-snug text-slate-400 dark:text-slate-500">
          <ShieldCheck className="mt-px h-3 w-3 shrink-0" />
          Maksimal {BATAS_FOTO_PER_KIRIM} foto per kirim. Foto dikirim ke Gemini saat tombol ditekan dan tidak
          disimpan di aplikasi; hasilnya periksa dulu sebelum dicocokkan.
        </p>
      )}
    </div>
  );
}
