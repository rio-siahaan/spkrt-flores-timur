import { AlertTriangle, ArrowLeftRight, Calculator, ChevronRight, Send } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { KartuKonversi } from './KartuKonversi';
import { KalkulatorStandar } from './KalkulatorStandar';
import { UsulKonversi } from './UsulKonversi';

type Tab = 'kartu' | 'kalkulator' | 'usul';

const TABS: { key: Tab; label: string; icon: typeof Calculator }[] = [
  { key: 'kartu', label: 'Kartu Konversi', icon: ArrowLeftRight },
  { key: 'kalkulator', label: 'Kalkulator', icon: Calculator },
  { key: 'usul', label: 'Usul Konversi', icon: Send },
];

export default function KonversiPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab: Tab = rawTab === 'kalkulator' || rawTab === 'usul' ? rawTab : 'kartu';

  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="space-y-3">
      <div
        className="flex items-start gap-2 rounded-xl bg-red-600 px-3 py-2.5 text-white shadow-sm"
        role="note"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="text-xs font-semibold leading-relaxed">
          ⚠ Konversi ini hanya <span className="underline">panduan</span> untuk wilayah yang tertera.{' '}
          <span className="underline">Konfirmasi ke responden</span> jika ada keterangan yang lebih
          jelas.
        </p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-bold">Konversi</h1>
        <Link
          to="/konversi/usulan-saya"
          className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand-700 dark:text-brand-300"
        >
          Usulan saya <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'flex min-h-touch items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px] font-semibold transition-colors',
                tab === item.key
                  ? 'bg-white text-brand-800 shadow-sm dark:bg-slate-900 dark:text-brand-200'
                  : 'text-slate-500 dark:text-slate-400',
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'kartu' && <KartuKonversi onPropose={() => setTab('usul')} />}
      {tab === 'kalkulator' && <KalkulatorStandar />}
      {tab === 'usul' && <UsulKonversi />}
    </div>
  );
}
