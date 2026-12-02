import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowLeft,
  ChevronRight,
  ClipboardCopy,
  FolderOpen,
  Layers,
  Package,
  Search,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatKodeLengkap } from '../../lib/master/code';
import type { KodeNama, Komoditas, MasterJSON } from '../../lib/master/types';
import { normalize } from '../../lib/match/normalize';
import { cn } from '../../lib/utils';
import { EmptyState } from '../../components/EmptyState';
import { useCopy } from '../../lib/useCopy';
import { useTinggiDaftar } from '../../lib/useTinggiDaftar';
import { whatsNewBelumDibaca } from '../../lib/whatsnew';

type Level = 'kel' | 'sub' | 'kls' | 'kom';
const ORDER: Level[] = ['kel', 'sub', 'kls', 'kom'];

/** 0 = kelompok, 1 = subkelompok, 2 = kelas, 3 = komoditas, 4 = kualitas */
type SearchLevel = 0 | 1 | 2 | 3 | 4;

const LEVEL_LABEL = ['Kelompok', 'Subkelompok', 'Kelas', 'Komoditas', 'Kualitas'] as const;
const LEVEL_ICON = [FolderOpen, Layers, Package, Sparkles, Sparkles] as const;

const MAX_HASIL = 300;

interface SearchEntry {
  level: SearchLevel;
  /** Kode tingkat (kelompok 2, sub 3, kelas 4, komoditas 7, kualitas 3 digit). */
  kode: string;
  /** Kode lengkap 10 digit (hanya untuk kualitas). */
  kode10: string;
  nama: string;
  norm: string;
  /** Jalur induk: Makanan › Sereal › Beras */
  jalur: string;
}

/**
 * Indeks pencarian seluruh tingkat (kelompok sampai kualitas).
 * Dibangun sekali per versi master, sebaiknya saat browser idle.
 */
function buildSearchIndex(master: MasterJSON): SearchEntry[] {
  const subsByKelompok = new Map<string, KodeNama[]>();
  for (const sub of master.subkelompok) {
    const key = sub.k.slice(0, 2);
    const list = subsByKelompok.get(key);
    if (list) list.push(sub);
    else subsByKelompok.set(key, [sub]);
  }

  const kelasBySub = new Map<string, KodeNama[]>();
  for (const kls of master.kelas) {
    const key = kls.k.slice(0, 3);
    const list = kelasBySub.get(key);
    if (list) list.push(kls);
    else kelasBySub.set(key, [kls]);
  }

  const komByKelas = new Map<string, Komoditas[]>();
  for (const kom of master.komoditas) {
    const key = kom.k.slice(0, 4);
    const list = komByKelas.get(key);
    if (list) list.push(kom);
    else komByKelas.set(key, [kom]);
  }

  const entries: SearchEntry[] = [];
  for (const kelompok of master.kelompok) {
    entries.push({
      level: 0,
      kode: kelompok.k,
      kode10: '',
      nama: kelompok.n,
      norm: normalize(kelompok.n),
      jalur: '',
    });

    for (const sub of subsByKelompok.get(kelompok.k) ?? []) {
      const jalurSub = `${kelompok.n} › ${sub.n}`;
      entries.push({
        level: 1,
        kode: sub.k,
        kode10: '',
        nama: sub.n,
        norm: normalize(sub.n),
        jalur: kelompok.n,
      });

      for (const kls of kelasBySub.get(sub.k) ?? []) {
        const jalurKelas = `${jalurSub} › ${kls.n}`;
        entries.push({
          level: 2,
          kode: kls.k,
          kode10: '',
          nama: kls.n,
          norm: normalize(kls.n),
          jalur: jalurSub,
        });

        for (const kom of komByKelas.get(kls.k) ?? []) {
          const jalurKom = `${jalurKelas} › ${kom.n}`;
          entries.push({
            level: 3,
            kode: kom.k,
            kode10: '',
            nama: kom.n,
            norm: normalize(kom.n),
            jalur: jalurKelas,
          });

          for (const [kuaKode, kuaNama] of kom.q) {
            entries.push({
              level: 4,
              kode: kuaKode,
              kode10: `${kom.k}${kuaKode}`,
              nama: kuaNama,
              norm: normalize(kuaNama),
              jalur: jalurKom,
            });
          }
        }
      }
    }
  }

  return entries;
}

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

/** Baris ringkasan jumlah data di tampilan depan. */
function StatRow({
  komoditas,
  kualitas,
  anggota,
}: {
  komoditas: number;
  kualitas: number;
  anggota: number;
}) {
  const items = [
    { icon: Package, label: 'Komoditas', value: komoditas },
    { icon: Sparkles, label: 'Kualitas', value: kualitas },
    { icon: Users, label: 'Anggota', value: anggota },
  ];
  return (
    <div className="grid grid-cols-3 gap-2" aria-label="Ringkasan jumlah data">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.label} className="card flex flex-col items-center gap-0.5 px-2 py-2.5">
            <Icon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span className="text-base font-extrabold leading-none">
              {item.value.toLocaleString('id-ID')}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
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
  const { favorit, toggleFavorit } = useApp();
  const disimpan = favorit.some((item) => item.kode10 === kode10);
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
  const handleFavorit = (event: React.MouseEvent) => {
    event.stopPropagation();
    void toggleFavorit({ kode10, kuaKode, kuaNama, komoditas: commodityName });
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handlePrimary}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handlePrimary();
        }
      }}
      className={cn(
        'card card-hover relative w-full cursor-pointer px-3 py-3 text-left',
        copied && 'ring-2 ring-emerald-500',
      )}
      aria-label={`Salin kode ${primary} untuk ${kuaNama}`}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="break-words text-sm font-bold leading-snug">{kuaNama}</div>
          <div className="mt-0.5 break-words text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            {commodityName}
          </div>
        </div>
        <button
          type="button"
          onClick={handleSecondary}
          className="btn-ghost min-h-touch min-w-touch shrink-0 rounded-lg p-2"
          aria-label={salinLengkap ? 'Salin kode kualitas 3 digit' : 'Salin kode lengkap 10 digit'}
          title={salinLengkap ? 'Salin kode kualitas 3 digit' : 'Salin kode lengkap 10 digit'}
        >
          <ClipboardCopy className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleFavorit}
          className="btn-ghost min-h-touch min-w-touch shrink-0 rounded-lg p-2"
          aria-label={disimpan ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          aria-pressed={disimpan}
          title={disimpan ? 'Hapus dari favorit' : 'Simpan ke favorit'}
        >
          <Star
            className={cn(
              'h-4 w-4',
              disimpan
                ? 'fill-brand-500 text-brand-600 dark:fill-brand-400 dark:text-brand-400'
                : 'text-slate-400',
            )}
          />
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-brand-50 px-2.5 py-1.5 dark:bg-brand-900/25">
        <span className="mono select-all text-[15px] font-extrabold leading-tight tracking-tight text-brand-900 dark:text-brand-100">
          {formatKodeLengkap(kode10)}
        </span>
        <span
          className="flex shrink-0 flex-col items-center rounded-md bg-white px-1.5 py-0.5 text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300"
          title="Kode kualitas 3 digit"
        >
          <span className="text-[8px] font-semibold uppercase leading-none tracking-wide">
            3 digit
          </span>
          <span className="mono text-[11px] font-bold leading-tight">{kuaKode}</span>
        </span>
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-semibold">
        <span className={copied ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
          {copied
            ? '✓ Tersalin'
            : salinLengkap
              ? 'Ketuk untuk salin kode 10 digit'
              : 'Ketuk untuk salin kode 3 digit'}
        </span>
        <span className="mono shrink-0 text-slate-400">{kode10}</span>
      </div>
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
  const tinggiMaks = useTinggiDaftar(parentRef);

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
    estimateSize: () => 132,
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
        <span>{items.length} kualitas · ketuk kartu untuk menyalin</span>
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
          className="overflow-y-auto"
          // Tinggi maksimal agar baris terakhir tidak jatuh di balik
          // navigasi bawah; sisanya digulir halaman (tanpa overscroll-contain
          // agar guliran menular ke halaman dan tidak "nyangkut").
          style={tinggiMaks ? { maxHeight: tinggiMaks } : undefined}
        >
          <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((virtualItem) => {
              const item = items[virtualItem.index];
              return (
                <div
                  key={item.kode10}
                  data-index={virtualItem.index}
                  ref={virtualizer.measureElement}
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

function SearchLevelRow({ entry, onOpen }: { entry: SearchEntry; onOpen: () => void }) {
  const Icon = LEVEL_ICON[entry.level];
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card card-hover flex w-full items-center gap-3 px-3 py-2.5 text-left"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        {/* Nama & jalur ditampilkan PENUH (tanpa elipsis) agar tidak salah baca kode. */}
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="min-w-0 break-words text-sm font-semibold leading-snug">{entry.nama}</span>
          <span className="chip shrink-0 bg-slate-100 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            {LEVEL_LABEL[entry.level]}
          </span>
        </span>
        <span className="mt-0.5 block break-words text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {entry.jalur || LEVEL_LABEL[entry.level]}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
    </button>
  );
}

function SearchResults({
  hits,
  salinLengkap,
  onOpen,
}: {
  hits: SearchEntry[];
  salinLengkap: boolean;
  onOpen: (entry: SearchEntry) => void;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const tinggiMaks = useTinggiDaftar(parentRef);
  const virtualizer = useVirtualizer({
    count: hits.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) => (hits[index]?.level === 4 ? 132 : 68),
    overscan: 6,
  });

  if (hits.length === 0) {
    return (
      <EmptyState
        icon={Search}
        title="Tidak ada hasil"
        description="Coba kata kunci lain, atau cari memakai kode."
      />
    );
  }

  return (
    <div
      ref={parentRef}
      className="overflow-y-auto"
      // Tinggi maksimal agar hasil terakhir tidak jatuh di balik navigasi
      // bawah; sisa guliran diteruskan ke halaman.
      style={tinggiMaks ? { maxHeight: tinggiMaks } : undefined}
    >
      <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const entry = hits[virtualItem.index];
          return (
            <div
              key={`${entry.level}-${entry.kode}-${entry.kode10}`}
              data-index={virtualItem.index}
              ref={virtualizer.measureElement}
              className="absolute left-0 top-0 w-full pb-2"
              style={{ transform: `translateY(${virtualItem.start}px)` }}
            >
              {entry.level === 4 ? (
                <QualityCard
                  kuaKode={entry.kode}
                  kuaNama={entry.nama}
                  kode10={entry.kode10}
                  commodityName={entry.jalur}
                  salinLengkap={salinLengkap}
                />
              ) : (
                <SearchLevelRow entry={entry} onOpen={() => onOpen(entry)} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function CariPage() {
  const { master, settings, anggota } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState('');
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchIndex, setSearchIndex] = useState<SearchEntry[] | null>(null);

  // Ringkasan jumlah data untuk tampilan depan (akar).
  const jumlah = useMemo(() => {
    if (!master) return { komoditas: 0, kualitas: 0, anggota: 0 };
    let kualitas = 0;
    for (const kom of master.komoditas) kualitas += kom.q.length;
    return { komoditas: master.komoditas.length, kualitas, anggota: anggota.length };
  }, [master, anggota]);

  // Pembaruan "Apa yang Baru" yang belum dibaca (dihitung ulang tiap render).
  const whatsNewBaru = whatsNewBelumDibaca();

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

  // Bangun indeks pencarian saat browser idle agar layar awal tidak tersendat.
  useEffect(() => {
    if (!master) {
      setSearchIndex(null);
      return;
    }

    let cancelled = false;
    const build = () => {
      if (!cancelled) setSearchIndex(buildSearchIndex(master));
    };

    type IdleWindow = Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const idleWindow = window as IdleWindow;

    if (typeof idleWindow.requestIdleCallback === 'function') {
      const id = idleWindow.requestIdleCallback(build, { timeout: 2000 });
      return () => {
        cancelled = true;
        idleWindow.cancelIdleCallback?.(id);
      };
    }

    const timer = window.setTimeout(build, 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [master]);

  const query = globalQuery.trim();
  const searching = query.length > 0;

  // Gulir ke atas setiap berpindah tingkat (kelompok → subkelompok → kelas →
  // komoditas) atau masuk/keluar pencarian, agar daftar baru terbuka dari atas
  // dan tidak langsung berada di bawah navigasi bawah.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [kel, sub, kls, kom, searching]);
  const normQuery = normalize(query);
  const kodeQuery = query.replace(/[^\d]/g, '');

  const hits = useMemo<SearchEntry[]>(() => {
    if (!searching || !searchIndex) return [];
    const starts: SearchEntry[] = [];
    const contains: SearchEntry[] = [];
    const seen = new Set<string>();

    for (const entry of searchIndex) {
      const kode = entry.level === 4 ? entry.kode10 : entry.kode;
      const cocokNama = normQuery.length > 0 && entry.norm.includes(normQuery);
      const cocokKode = kodeQuery.length >= 2 && kode.includes(kodeQuery);
      if (!cocokNama && !cocokKode) continue;

      const key = `${entry.level}:${entry.kode}:${entry.kode10}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const diAwal =
        (normQuery.length > 0 && entry.norm.startsWith(normQuery)) ||
        (kodeQuery.length >= 2 && kode.startsWith(kodeQuery));
      (diAwal ? starts : contains).push(entry);
      if (starts.length + contains.length >= MAX_HASIL) break;
    }

    return [...starts, ...contains].slice(0, MAX_HASIL);
  }, [searchIndex, searching, normQuery, kodeQuery]);

  const go = (level: Level | null, value?: string) => {
    const next = new URLSearchParams(searchParams);
    const index = level ? ORDER.indexOf(level) : -1;
    const start = index < 0 ? 0 : index + 1;
    for (let i = start; i < ORDER.length; i++) next.delete(ORDER[i]);
    if (level && value) next.set(level, value);
    setSearchParams(next);
    setFilter('');
  };

  const openEntry = (entry: SearchEntry) => {
    // Setel SELURUH tingkat induk dari kode, bukan hanya tingkat hasil.
    // Dulu hanya parameter tingkat hasil yang disetel (mis. ?kom=…) sehingga
    // kel/sub/kls kosong → tampilan jatuh kembali ke halaman utama.
    const kode = entry.level === 4 ? entry.kode10 : entry.kode;
    const next = new URLSearchParams(searchParams);
    next.delete('kel');
    next.delete('sub');
    next.delete('kls');
    next.delete('kom');
    if (kode.length >= 2) next.set('kel', kode.slice(0, 2));
    if (kode.length >= 3) next.set('sub', kode.slice(0, 3));
    if (kode.length >= 4) next.set('kls', kode.slice(0, 4));
    if (kode.length >= 7) next.set('kom', kode.slice(0, 7));
    setSearchParams(next);
    setFilter('');
    setGlobalQuery('');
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

  const currentLevel: Level | null = data?.komoditas
    ? 'kom'
    : data?.kelas
      ? 'kls'
      : data?.subkelompok
        ? 'sub'
        : data?.kelompok
          ? 'kel'
          : null;

  const goBack = () => {
    if (currentLevel === 'kom') go('kls');
    else if (currentLevel === 'kls') go('sub');
    else if (currentLevel === 'sub') go('kel');
    else if (currentLevel === 'kel') go(null);
  };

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
      <FilterBox
        value={globalQuery}
        onChange={setGlobalQuery}
        placeholder="Cari komoditas, kualitas, atau kode…"
      />

      {/* Ringkasan jumlah komoditas/kualitas/anggota — hanya di tampilan depan. */}
      {!searching && !currentLevel && (
        <StatRow komoditas={jumlah.komoditas} kualitas={jumlah.kualitas} anggota={jumlah.anggota} />
      )}

      {/* Pengumuman "Apa yang Baru" — hanya tampil bila ada yang belum dibaca. */}
      {!searching && !currentLevel && whatsNewBaru.length > 0 && (
        <Link
          to="/apa-yang-baru"
          className="card card-hover flex items-start gap-2.5 p-3"
          aria-label={`Apa yang Baru, ${whatsNewBaru.length} pembaruan belum dibaca`}
        >
          <span className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-bold leading-snug">Apa yang Baru</span>
              <span className="chip bg-brand-100 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200">
                {whatsNewBaru.length} baru
              </span>
            </span>
            <span className="mt-0.5 block break-words text-xs leading-snug text-slate-500 dark:text-slate-400">
              {whatsNewBaru[0].judul}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </Link>
      )}

      {searching ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate font-semibold text-slate-600 dark:text-slate-300">
              {searchIndex ? `${hits.length} hasil` : 'Menyiapkan indeks…'} untuk “{query}”
            </span>
            <button
              type="button"
              className="btn-ghost min-h-0 shrink-0 px-2 py-1 text-xs"
              onClick={() => setGlobalQuery('')}
            >
              Tutup
            </button>
          </div>
          {hits.length >= MAX_HASIL && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Menampilkan {MAX_HASIL} hasil pertama. Persempit kata kunci agar lebih cepat.
            </p>
          )}
          {searchIndex ? (
            <SearchResults
              hits={hits}
              salinLengkap={settings.salin === 'lengkap'}
              onOpen={openEntry}
            />
          ) : (
            <p className="card p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Menyiapkan indeks pencarian, coba lagi sebentar…
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            {currentLevel && (
              <button
                type="button"
                onClick={goBack}
                className="btn-ghost min-h-touch min-w-touch shrink-0 rounded-lg p-2"
                aria-label="Kembali satu tingkat"
                title="Kembali satu tingkat"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <Breadcrumb trail={trail} onNavigate={(level) => go(level)} />
            </div>
          </div>
          {content}
        </>
      )}
    </div>
  );
}
