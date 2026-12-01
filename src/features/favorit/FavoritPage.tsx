import { Link } from 'react-router-dom';
import { ChevronLeft, ClipboardCopy, Star } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EmptyState } from '../../components/EmptyState';
import { formatKodeLengkap } from '../../lib/master/code';
import { useCopy } from '../../lib/useCopy';
import { cn } from '../../lib/utils';
import { formatTanggal } from '../../lib/format';

export default function FavoritPage() {
  const { favorit, toggleFavorit } = useApp();
  const { copy, copiedKey } = useCopy();

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Link
          to="/"
          className="btn-ghost min-h-touch min-w-touch rounded-full p-2"
          aria-label="Kembali ke Cari"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-bold leading-tight">Favorit Saya</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {favorit.length} kualitas tersimpan di perangkat ini
          </p>
        </div>
      </div>

      {favorit.length === 0 ? (
        <EmptyState
          icon={Star}
          title="Belum ada favorit"
          description="Ketuk ikon bintang pada kartu kualitas untuk menyimpannya agar mudah ditemukan lagi."
        >
          <Link to="/" className="btn-primary">
            Cari kualitas
          </Link>
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-2">
          {favorit.map((item) => {
            const tersalin = copiedKey === item.kode10;
            return (
              <div key={item.kode10} className="card p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-snug">{item.kuaNama}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {item.komoditas}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleFavorit(item)}
                    className="btn-ghost min-h-touch min-w-touch shrink-0 rounded-lg p-2"
                    aria-label="Hapus dari favorit"
                    title="Hapus dari favorit"
                  >
                    <Star className="h-4 w-4 fill-brand-500 text-brand-600 dark:fill-brand-400 dark:text-brand-400" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void copy(item.kode10)}
                  className={cn(
                    'mt-2 flex w-full items-center justify-between gap-2 rounded-xl bg-brand-50 px-2.5 py-2 text-left dark:bg-brand-900/25',
                    tersalin && 'ring-2 ring-emerald-500',
                  )}
                  aria-label={`Salin kode ${item.kode10}`}
                >
                  <span className="mono select-all text-[15px] font-extrabold leading-tight text-brand-900 dark:text-brand-100">
                    {formatKodeLengkap(item.kode10)}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    {tersalin ? 'Tersalin' : 'Salin'}
                  </span>
                </button>

                <p className="mt-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                  Disimpan {formatTanggal(item.ditambahkan)}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
