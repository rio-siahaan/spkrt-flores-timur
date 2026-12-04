import { useMemo, useState } from 'react';
import {
  MapPin,
  MessageCircle,
  Search,
  UserCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildAnggotaIndex } from '../../lib/anggota';
import { normalize } from '../../lib/match/normalize';
import { whatsappDeepLink, whatsappUrl } from '../../lib/phone';
import type { AnggotaRow } from '../../lib/types';
import { EmptyState } from '../../components/EmptyState';
import { cn } from '../../lib/utils';

function validWa(nomor: string): boolean {
  return /^62\d{9,13}$/.test(nomor);
}

function WaLink({ nomor, nama, online }: { nomor: string | null; nama: string; online: boolean }) {
  if (!nomor) return null;
  if (!validWa(nomor)) {
    return (
      <span className="rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
        Nomor tidak valid
      </span>
    );
  }
  const href = online ? whatsappUrl(nomor) : whatsappDeepLink(nomor);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white active:bg-emerald-700"
      aria-label={`WhatsApp ${nama}`}
    >
      <MessageCircle className="h-3.5 w-3.5" /> WA
    </a>
  );
}

function PersonBlock({
  role,
  nama,
  nomor,
  online,
  icon: Icon,
}: {
  role: string;
  nama: string;
  nomor: string | null;
  online: boolean;
  icon: typeof UserCheck;
}) {
  return (
    <div className="min-w-0 flex-1 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
        <Icon className="h-3 w-3" /> {role}
      </p>
      <p className="mt-0.5 break-words text-xs font-semibold leading-snug">
        {nama || <span className="text-slate-400">Belum ada nama</span>}
      </p>
      {nomor ? (
        <div className="mt-1.5">
          <WaLink nomor={nomor} nama={nama || role} online={online} />
        </div>
      ) : (
        <p className="mt-1 text-[10px] text-slate-400">Nomor HP belum tersedia</p>
      )}
    </div>
  );
}

/** Satu baris data: blok Pengawas + Petugas berdampingan. */
function BarisAnggota({ row, online }: { row: AnggotaRow; online: boolean }) {
  const [, , , namaPengawas, hpPengawas, namaPetugas, hpPetugas] = row;
  return (
    <div className="flex gap-2">
      <PersonBlock
        role="Pengawas"
        nama={namaPengawas}
        nomor={hpPengawas}
        online={online}
        icon={UserCheck}
      />
      <PersonBlock
        role="Petugas"
        nama={namaPetugas}
        nomor={hpPetugas}
        online={online}
        icon={UserRound}
      />
    </div>
  );
}

/** Kartu satu desa: judul desa/kecamatan lalu daftar baris pengawas-petugas. */
function DesaCard({
  namaDesa,
  kecamatan,
  rows,
  online,
}: {
  namaDesa: string;
  kecamatan: string;
  rows: AnggotaRow[];
  online: boolean;
}) {
  return (
    <div className="card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-sm font-bold">
            <MapPin className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-300" />
            <span className="min-w-0 break-words">{namaDesa}</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Kec. {kecamatan}</p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {rows.length} baris
        </span>
      </div>
      <ul className="mt-2 divide-y divide-slate-100 first:mt-0 dark:divide-slate-800">
        {rows.map((row, index) => (
          <li key={index} className="py-2 first:pt-0 last:pb-0">
            <BarisAnggota row={row} online={online} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AnggotaPage() {
  const { anggota, settings, online } = useApp();
  const index = useMemo(() => buildAnggotaIndex(anggota), [anggota]);

  const [kecamatan, setKecamatan] = useState(
    index.kecamatan.includes(settings.kecamatan) ? settings.kecamatan : '',
  );
  const [desa, setDesa] = useState(settings.desa);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'desa' | 'pengawas'>('desa');

  const kecamatanAktif = index.kecamatan.includes(kecamatan) ? kecamatan : '';
  const desaList = kecamatanAktif ? (index.desaByKecamatan[kecamatanAktif] ?? []) : [];
  const desaAktif = desaList.includes(desa) ? desa : '';

  const filtered = useMemo(() => {
    const norm = normalize(query);
    return anggota.filter((row) => {
      const [kec, des, , nap, , npt] = row;
      if (kecamatanAktif && kec !== kecamatanAktif) return false;
      if (desaAktif && des !== desaAktif) return false;
      if (!norm) return true;
      return [kec, des, nap, npt].some((value) => normalize(value).includes(norm));
    });
  }, [anggota, kecamatanAktif, desaAktif, query]);

  // Pengelompokan utama: satu kartu per desa (kode SLS/RT tidak dipakai lagi).
  const desaGroups = useMemo(() => {
    const map = new Map<string, { kec: string; des: string; rows: AnggotaRow[] }>();
    for (const row of filtered) {
      const key = `${row[0]}||${row[1]}`;
      const existing = map.get(key);
      if (existing) existing.rows.push(row);
      else map.set(key, { kec: row[0], des: row[1], rows: [row] });
    }
    return [...map.values()].sort(
      (a, b) => a.kec.localeCompare(b.kec, 'id') || a.des.localeCompare(b.des, 'id'),
    );
  }, [filtered]);

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { nama: string; nomor: string | null; rows: AnggotaRow[] }
    >();
    for (const row of filtered) {
      const nama = row[3] || '(tanpa pengawas)';
      const key = `${nama}||${row[4]}`;
      const existing = map.get(key);
      if (existing) existing.rows.push(row);
      else map.set(key, { nama, nomor: row[4], rows: [row] });
    }
    return [...map.values()].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [filtered]);

  if (anggota.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Data anggota belum diunduh"
        description="Hubungkan internet sekali agar data pengawas dan petugas terunduh. Setelah itu bisa dibuka offline."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <Users className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-bold leading-tight">Anggota</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {index.totalDesa} desa · {index.kecamatan.length} kecamatan
          </p>
        </div>
      </div>

      <div className="card space-y-2 p-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="filter-kecamatan">
              Kecamatan
            </label>
            <select
              id="filter-kecamatan"
              className="input"
              value={kecamatanAktif}
              onChange={(event) => {
                setKecamatan(event.target.value);
                setDesa('');
              }}
            >
              <option value="">Semua kecamatan</option>
              {index.kecamatan.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="filter-desa">
              Desa
            </label>
            <select
              id="filter-desa"
              className="input"
              value={desaAktif}
              onChange={(event) => setDesa(event.target.value)}
              disabled={!kecamatanAktif}
            >
              <option value="">{kecamatanAktif ? 'Semua desa' : 'Pilih kecamatan dulu'}</option>
              {desaList.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9 pr-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari nama pengawas, petugas, atau desa…"
            aria-label="Cari anggota"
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

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setView('desa')}
            className={cn(
              'min-h-[36px] rounded-lg text-xs font-semibold',
              view === 'desa'
                ? 'bg-white text-brand-800 shadow-sm dark:bg-slate-900 dark:text-brand-200'
                : 'text-slate-500 dark:text-slate-400',
            )}
          >
            Per desa
          </button>
          <button
            type="button"
            onClick={() => setView('pengawas')}
            className={cn(
              'min-h-[36px] rounded-lg text-xs font-semibold',
              view === 'pengawas'
                ? 'bg-white text-brand-800 shadow-sm dark:bg-slate-900 dark:text-brand-200'
                : 'text-slate-500 dark:text-slate-400',
            )}
          >
            Kelompokkan per pengawas
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {filtered.length} baris anggota
        {query && ' cocok dengan pencarian'}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Tidak ada anggota yang cocok"
          description="Ubah filter kecamatan/desa atau kata kunci pencarian."
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setKecamatan('');
              setDesa('');
              setQuery('');
            }}
          >
            Reset filter
          </button>
        </EmptyState>
      ) : view === 'desa' ? (
        <div className="flex flex-col gap-2">
          {desaGroups.map((group) => (
            <DesaCard
              key={`${group.kec}||${group.des}`}
              namaDesa={group.des}
              kecamatan={group.kec}
              rows={group.rows}
              online={online}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {groups.map((group) => (
            <div key={`${group.nama}-${group.nomor}`} className="card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-sm font-bold">
                    <UserCheck className="h-4 w-4 text-brand-700 dark:text-brand-300" />
                    {group.nama}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {new Set(group.rows.map((row) => `${row[0]}||${row[1]}`)).size} desa
                  </p>
                </div>
                <WaLink nomor={group.nomor} nama={group.nama} online={online} />
              </div>
              <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                {group.rows.map((row, index) => (
                  <li key={index} className="py-1.5 text-[11px]">
                    <span className="font-bold">{row[1]}</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {' '}
                      · {row[0]}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <UserRound className="h-3 w-3" />
                      <span className="min-w-0 flex-1 truncate">{row[5]}</span>
                      <WaLink nomor={row[6]} nama={row[5]} online={online} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <p className="pb-2 text-center text-[11px] text-slate-400">
        WhatsApp memakai nomor format 62… dan hanya berisi nama serta nomor telepon.
      </p>
    </div>
  );
}
