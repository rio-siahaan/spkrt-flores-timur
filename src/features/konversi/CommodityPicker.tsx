import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Komoditas } from '../../lib/master/types';
import { normalize } from '../../lib/match/normalize';

export function CommodityPicker({
  value,
  onChange,
  label = 'Komoditas',
}: {
  value: Komoditas | null;
  onChange: (value: Komoditas | null) => void;
  label?: string;
}) {
  const { master } = useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const results = useMemo(() => {
    if (!master) return [];
    const norm = normalize(query);
    const base = norm
      ? master.komoditas.filter(
          (item) => normalize(item.n).includes(norm) || item.k.includes(query.trim()),
        )
      : master.komoditas;
    return base.slice(0, 30);
  }, [master, query]);

  if (value && !open) {
    return (
      <div>
        <span className="label">{label}</span>
        <div className="card flex items-center gap-2 p-3">
          <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">{value.n}</p>
            <p className="mono text-[11px] text-slate-500 dark:text-slate-400">
              {value.k} · {value.q.length} kualitas
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary min-h-0 px-3 py-1.5 text-xs"
            onClick={() => {
              setOpen(true);
              setQuery('');
            }}
          >
            Ganti
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <span className="label">{label}</span>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          className="input pl-9 pr-9"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Cari nama atau kode komoditas…"
          aria-label={`Cari ${label.toLowerCase()}`}
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400"
            onClick={() => setQuery('')}
            aria-label="Hapus pencarian"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && (
        <div className="mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-slate-500">
              Komoditas tidak ditemukan.
            </p>
          ) : (
            results.map((item) => (
              <button
                key={item.k}
                type="button"
                className="flex w-full items-center gap-2 border-b border-slate-100 px-3 py-2.5 text-left last:border-0 active:bg-slate-50 dark:border-slate-800 dark:active:bg-slate-800"
                onClick={() => {
                  onChange(item);
                  setOpen(false);
                  setQuery('');
                }}
              >
                <span className="mono shrink-0 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">
                  {item.k}
                </span>
                <span className="min-w-0 flex-1 text-xs font-semibold leading-snug">
                  {item.n}
                </span>
                <span className="shrink-0 text-[10px] text-slate-400">{item.q.length}</span>
              </button>
            ))
          )}
        </div>
      )}
      {!open && value && (
        <p className="mt-1 text-xs text-slate-500">Dipilih: {value.n}</p>
      )}
    </div>
  );
}
