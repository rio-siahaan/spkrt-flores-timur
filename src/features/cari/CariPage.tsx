import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ChevronRight,
  ClipboardCopy,
  FolderOpen,
  Layers,
  Package,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatKodeLengkap } from '../../lib/master/code';
import type { KodeNama, Komoditas } from '../../lib/master/types';
import { normalize } from '../../lib/match/normalize';
import { cn } from '../../lib/utils';
import { EmptyState } from '../../components/EmptyState';
import { useCopy } from '../../lib/useCopy';

type Level = 'kel' | 'sub' | 'kls' | 'kom';
const ORDER: Level[] = ['kel', 'sub', 'kls', 'kom'];

function FilterBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        className="input pl-9"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
      />
    </div>
  );
}

function KodeChip({ code }: { code: string }) {
  return (
    <span className="mono inline-flex shrink-0 items-center rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">
      {code}
    </span>
  );
}

function ListCard({
  code,
  name,
  meta,
  onClick,
}: {
  code: string;
  name: string;
  meta?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card card-hover flex w-full items-center gap-3 px-3 py-3 text-left"
    >
      <KodeChip code={code} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-snug">{name}</span>
        {meta && (
          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{meta}</span>
        )}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
    </button>
  );
}

function Breadcrumb({
  trail,
  onNavigate,
}: {
  trail: { label: string; level: Level | null }[];
  onNavigate: (level: Level | null) => void;
}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs">
      {trail.map((item, index) => {
        const last = index === trail.length - 1;
        return (
          <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
            {index > 0 && <ChevronRight className="h-3 w-3 text-slate-300 dark:text-slate-600" />}
            {last ? (
              <span className="font-semibold text-slate-800 dark:text-slate-100">{item.label}</span>
            ) : (
              <button
                type="button"
                className="rounded px-0.5 py-0.5 text-slate-500 underline-offset-2 active:underline dark:text-slate-400"
                onClick={() => onNavigate(item.level)}
              >
                {item.label}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}

function QualityCard({
  kuaKode,
  kuaNama,
  kode10,
  commodityName,
  salinLengkap,
}: {
  kuaKode: string;
  kuaNama: string;
  kode10: string;
  commodityName: string;
  salinLengkap: boolean;
}) {
  const { copy, copiedKey } = useCopy();
  const copied = copiedKey === kode10;
  const primary = salinLengkap ? kode10 : kuaKode;
  const secondary = salinLengkap ? kuaKode : kode10;

  const handlePrimary = () => {
    void copy(primary, kode10);
  };
  const handleSecondary = (event: React.MouseEvent) => {
    event.stopPropagation();
    void copy(secondary, `${kode10}-alt`);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handlePrimary}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handlePrimary();
        }
      }}
      className={cn(
        'card card-hover relative flex w-full cursor-pointer items-start gap-3 px-3 py-3 text-left',
        copied && 'ring-2 ring-emerald-500',
      )}
      aria-label={`Salin kode ${primary} untuk ${kuaNama}`}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
        {copied ? (
          <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">✓</span>
        ) : (
          <span className="mono text-sm font-bold text-slate-700 dark:text-slate-200">{kuaKode}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="break-words text-sm font-bold leading-snug">{kuaNama}</div>
        <div className="mono mt-0.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
          {formatKodeLengkap(kode10)}
        </div>
        <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
          {commodityName}
        </div>
      </div>
      <button
        type="button"
        onClick={handleSecondary}
        className="btn-ghost min-h-touch min-w-touch shrink-0 rounded-lg p-2"
        aria-label={salinLengkap ? 'Salin kode kualitas 3 digit' : 'Salin kode lengkap 10 digit'}
        title={salinLengkap ? 'Salin kode kualitas' : 'Salin kode lengkap'}
      >
        <ClipboardCopy className="h-4 w-4" />
      </button>
    </div>
  );
}

function QualityList({
  commodity,
  fullKode,
  salinLengkap,
}: {
  commodity: Komoditas;
  fullKode: string;
  salinLengkap: boolean;
}) {
  const [filter, setFilter] = useState('');
  const parentRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => {
    const norm = normalize(filter);
    const list = commodity.q
      .map((pair) => ({
        kuaKode: pair[0],
        kuaNama: pair[1],
        kode10: `${fullKode}${pair[0]}`,
      }))
      .sort((a, b) => a.kuaKode.localeCompare(b.kuaKode));
    if (!norm) return list;
    return list.filter(
      (pair) => normalize(pair.kuaNama).includes(norm) || pair.kuaKode.includes(filter.trim()),
    );
  }, [commodity.q, fullKode, filter]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 92,
    overscan: 6,
  });

  return (
    <div className="space-y-2">
      <FilterBox
        value={filter}
        onChange={setFilter}
        placeholder={`Cari kualitas ${commodity.n}…`}
      />
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          {items.length} kualitas · ketuk kartu untuk menyalin
        </span>
        <span className="mono">{fullKode}</span>
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Kualitas tidak ditemukan"
          description="Coba kata kunci lain atau kembali ke tingkat komoditas."
        />
      ) : (
        <div
          ref={parentRef}
          className="h-[calc(100dvh-280px)] min-h-[320px] overflow-y-auto overscroll-contain"
        >
          <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((virtualItem) => {
              const item = items[virtualItem.index];
              return (
                <div
                  key={item.kode10}
                  className="absolute left-0 top-0 w-full pb-2"
                  style={{ transform: `translateY(${virtualItem.start}px)` }}
                >
                  <QualityCard
                    kuaKode={item.kuaKode}
                    kuaNama={item.kuaNama}
                    kode10={item.kode10}
                    commodityName={commodity.n}
                    salinLengkap={salinLengkap}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CariPage() {
  const { master, settings } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState('');

  const kel = searchParams.get('kel') ?? '';
  const sub = searchParams.get('sub') ?? '';
  const kls = searchParams.get('kls') ?? '';
  const kom = searchParams.get('kom') ?? '';

  const data = useMemo(() => {
    if (!master) return null;
    const kelompok = master.kelompok.find((item) => item.k === kel) ?? null;
    const subList = kelompok
      ? master.subkelompok.filter((item) => item.k.startsWith(kelompok.k))
      : [];
    const subkelompok = subList.find((item) => item.k === sub) ?? null;
    const kelasList = subkelompok
      ? master.kelas.filter((item) => item.k.startsWith(subkelompok.k))
      : [];
    const kelas = kelasList.find((item) => item.k === kls) ?? null;
    const komoditasList = kelas
      ? master.komoditas.filter((item) => item.k.startsWith(kelas.k))
      : [];
    const komoditas = komoditasList.find((item) => item.k === kom) ?? null;
    return { kelompok, subList, subkelompok, kelasList, kelas, komoditasList, komoditas };
  }, [master, kel, sub, kls, kom]);

  const go = (level: Level | null, value?: string) => {
    const next = new URLSearchParams(searchParams);
    const index = level ? ORDER.indexOf(level) : -1;
    const start = index < 0 ? 0 : index + 1;
    for (let i = start; i < ORDER.length; i++) next.delete(ORDER[i]);
    if (level && value) next.set(level, value);
    setSearchParams(next);
    setFilter('');
  };

  if (!master) {
    return (
      <EmptyState
        icon={Package}
        title="Data master belum tersedia"
        description="Hubungkan internet sekali agar data master terunduh. Setelah itu aplikasi bisa dipakai offline."
      />
    );
  }

  const trail: { label: string; level: Level | null }[] = [{ label: 'Semua', level: null }];
  if (data?.kelompok) trail.push({ label: data.kelompok.n, level: 'kel' });
  if (data?.subkelompok) trail.push({ label: data.subkelompok.n, level: 'sub' });
  if (data?.kelas) trail.push({ label: data.kelas.n, level: 'kls' });
  if (data?.komoditas) trail.push({ label: data.komoditas.n, level: 'kom' });

  const renderLevel = (
    title: string,
    subtitle: string,
    list: KodeNama[],
    onSelect: (code: string) => void,
    metaFor: (item: KodeNama) => string,
    icon: typeof FolderOpen,
  ) => {
    const norm = normalize(filter);
    const filtered = norm
      ? list.filter((item) => normalize(item.n).includes(norm) || item.k.includes(filter.trim()))
      : list;
    const Icon = icon;
    return (
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <div className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight">{title}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>
        <FilterBox value={filter} onChange={setFilter} placeholder="Filter nama atau kode…" />
        <div className="flex flex-col gap-2">
          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Tidak ada hasil"
              description="Coba kata kunci lain."
            />
          ) : (
            filtered.map((item) => (
              <ListCard
                key={item.k}
                code={item.k}
                name={item.n}
                meta={metaFor(item)}
                onClick={() => onSelect(item.k)}
              />
            ))
          )}
        </div>
      </div>
    );
  };

  let content: React.ReactNode;

  if (!data?.kelompok) {
    content = renderLevel(
      'Pilih Kelompok',
      `${master.kelompok.length} kelompok komoditas`,
      master.kelompok,
      (code) => go('kel', code),
      (item) => {
        const count = master.subkelompok.filter((s) => s.k.startsWith(item.k)).length;
        return `${count} subkelompok`;
      },
      FolderOpen,
    );
  } else if (!data.subkelompok) {
    content = renderLevel(
      'Pilih Subkelompok',
      data.kelompok.n,
      data.subList,
      (code) => go('sub', code),
      (item) => {
        const count = master.kelas.filter((k) => k.k.startsWith(item.k)).length;
        return `${count} kelas`;
      },
      Layers,
    );
  } else if (!data.kelas) {
    content = renderLevel(
      'Pilih Kelas',
      data.subkelompok.n,
      data.kelasList,
      (code) => go('kls', code),
      (item) => {
        const count = master.komoditas.filter((k) => k.k.startsWith(item.k)).length;
        return `${count} komoditas`;
      },
      Package,
    );
  } else if (!data.komoditas) {
    const norm = normalize(filter);
    const filtered = norm
      ? data.komoditasList.filter(
          (item) => normalize(item.n).includes(norm) || item.k.includes(filter.trim()),
        )
      : data.komoditasList;
    content = (
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <div className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Package className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight">Pilih Komoditas</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{data.kelas.n}</p>
          </div>
        </div>
        <FilterBox value={filter} onChange={setFilter} placeholder="Filter nama atau kode…" />
        <div className="flex flex-col gap-2">
          {filtered.map((item) => (
            <ListCard
              key={item.k}
              code={item.k}
              name={item.n}
              meta={`${item.q.length} kualitas`}
              onClick={() => go('kom', item.k)}
            />
          ))}
        </div>
      </div>
    );
  } else {
    content = (
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <div className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight">{data.komoditas.n}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih kualitas. Kartu diketuk = salin{' '}
              {settings.salin === 'lengkap' ? 'kode lengkap 10 digit' : 'kode kualitas 3 digit'}.
            </p>
          </div>
        </div>
        <QualityList
          commodity={data.komoditas}
          fullKode={data.komoditas.k}
          salinLengkap={settings.salin === 'lengkap'}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb trail={trail} onNavigate={(level) => go(level)} />
      {content}
    </div>
  );
}
