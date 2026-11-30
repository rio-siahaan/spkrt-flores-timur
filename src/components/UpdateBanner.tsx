import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';

export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="safe-top sticky top-0 z-50 bg-brand-700 px-3 py-2 text-white">
      <div className="flex items-center gap-2">
        <RefreshCw className="h-4 w-4 shrink-0" />
        <p className="flex-1 text-xs font-medium">Versi baru tersedia.</p>
        <button
          type="button"
          className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-brand-800"
          onClick={() => void updateServiceWorker(true)}
        >
          Muat ulang
        </button>
        <button
          type="button"
          className="rounded-lg p-1.5"
          aria-label="Tutup pemberitahuan"
          onClick={() => setNeedRefresh(false)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
