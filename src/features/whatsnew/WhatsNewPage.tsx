import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, PartyPopper, Sparkles } from 'lucide-react';
import {
  DAFTAR_WHATS_NEW,
  formatTanggalRilis,
  tandaiSemuaWhatsNewDibaca,
  whatsNewBelumDibaca,
} from '../../lib/whatsnew';
import { useToast } from '../../components/Toast';
import { cn } from '../../lib/utils';

export default function WhatsNewPage() {
  const { showToast } = useToast();
  const [, setVersi] = useState(0);
  const belumDibaca = whatsNewBelumDibaca();
  const belumIds = new Set(belumDibaca.map((item) => item.id));

  const handleTandaiSemua = () => {
    tandaiSemuaWhatsNewDibaca();
    setVersi((value) => value + 1);
    showToast('Semua pembaruan ditandai sudah dibaca.', 'success');
  };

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
          <h1 className="text-base font-bold leading-tight">Apa yang Baru</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {belumIds.size > 0
              ? `${belumIds.size} pembaruan belum dibaca`
              : 'Semua pembaruan sudah dibaca'}
          </p>
        </div>
        {belumIds.size > 0 && (
          <button
            type="button"
            className="btn-secondary min-h-touch shrink-0 rounded-full px-3 text-xs"
            onClick={handleTandaiSemua}
          >
            <Check className="h-4 w-4" /> Tandai semua
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {DAFTAR_WHATS_NEW.map((item) => {
          const baru = belumIds.has(item.id);
          return (
            <article key={item.id} className="card p-3">
              <div className="flex items-start gap-2.5">
                <div
                  className={cn(
                    'rounded-xl p-2',
                    baru
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                      : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500',
                  )}
                >
                  {baru ? (
                    <Sparkles className="h-5 w-5" />
                  ) : (
                    <PartyPopper className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm font-bold leading-snug">{item.judul}</h2>
                    {baru && (
                      <span className="chip bg-brand-100 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200">
                        Baru
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                    {formatTanggalRilis(item.tanggal)}
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {item.poin.map((poin) => (
                      <li
                        key={poin}
                        className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                        <span className="min-w-0 break-words">{poin}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
