import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Copy,
  Database,
  Download,
  HardDrive,
  Info,
  MapPin,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { buildAnggotaIndex } from '../../lib/anggota';
import { formatTanggal, formatWaktuRelatif } from '../../lib/format';
import { useToast } from '../../components/Toast';
import { Spinner } from '../../components/StatusBadge';
import { cn } from '../../lib/utils';
import type { Tema } from '../../lib/types';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index > 1 ? 1 : 0)} ${units[index]}`;
}

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Palette;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-3">
      <div className="mb-2 flex items-start gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700 dark:text-brand-300" />
        <div className="min-w-0">
          <h2 className="text-sm font-bold leading-tight">{title}</h2>
          {description && (
            <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

const TEMA_OPTIONS: { value: Tema; label: string; icon: typeof Sun }[] = [
  { value: 'terang', label: 'Terang', icon: Sun },
  { value: 'gelap', label: 'Gelap', icon: Moon },
  { value: 'sistem', label: 'Ikuti sistem', icon: Monitor },
];

export default function PengaturanPage() {
  const {
    master,
    anggota,
    konversi,
    satuan,
    settings,
    meta,
    online,
    syncing,
    installPrompt,
    saveSettings,
    syncNow,
    clearAndRedownload,
    promptInstall,
  } = useApp();
  const { showToast } = useToast();
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const [clearing, setClearing] = useState(false);

  const anggotaIndex = useMemo(() => buildAnggotaIndex(anggota), [anggota]);
  const desaList = settings.kecamatan
    ? (anggotaIndex.desaByKecamatan[settings.kecamatan] ?? [])
    : [];

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true);
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    let alive = true;
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((estimate) => {
          if (alive) setQuota({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 });
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [meta.lastSync]);

  const handleClear = async () => {
    const ok = window.confirm(
      'Hapus cache data (master, anggota, konversi, satuan) lalu unduh ulang? Usulan yang belum terkirim tetap disimpan.',
    );
    if (!ok) return;
    setClearing(true);
    try {
      await clearAndRedownload();
      showToast('Cache dihapus dan data diunduh ulang.', 'success');
    } catch {
      showToast('Gagal menghapus cache.', 'error');
    } finally {
      setClearing(false);
    }
  };

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) showToast('Aplikasi dipasang.', 'success');
  };

  const versiMaster = meta.master_versi || master?.versi || '—';

  return (
    <div className="space-y-3">
      <h1 className="text-base font-bold">Pengaturan</h1>

      <Section icon={Palette} title="Tampilan" description="Pilih tema aplikasi.">
        <div className="grid grid-cols-3 gap-1.5">
          {TEMA_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = settings.tema === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => void saveSettings({ tema: option.value })}
                className={cn(
                  'flex min-h-touch flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-semibold',
                  active
                    ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-900/30 dark:text-brand-200'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300',
                )}
              >
                <Icon className="h-4 w-4" />
                {option.label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section
        icon={MapPin}
        title="Wilayah saya"
        description="Dipakai untuk memprioritaskan kartu konversi wilayah Anda."
      >
        {anggota.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Data anggota belum tersedia. Hubungkan internet sekali agar daftar kecamatan dan desa
            terunduh.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="wilayah-kecamatan">
                Kecamatan
              </label>
              <select
                id="wilayah-kecamatan"
                className="input"
                value={settings.kecamatan}
                onChange={(event) =>
                  void saveSettings({ kecamatan: event.target.value, desa: '' })
                }
              >
                <option value="">Semua wilayah</option>
                {anggotaIndex.kecamatan.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="wilayah-desa">
                Desa
              </label>
              <select
                id="wilayah-desa"
                className="input"
                value={settings.desa}
                onChange={(event) => void saveSettings({ desa: event.target.value })}
                disabled={!settings.kecamatan}
              >
                <option value="">Semua desa</option>
                {desaList.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </Section>

      <Section
        icon={Copy}
        title="Yang disalin saat kartu diketuk"
        description="Tombol kecil di kartu selalu menyalin versi satunya."
      >
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => void saveSettings({ salin: 'kualitas' })}
            className={cn(
              'rounded-xl border px-2 py-2 text-left text-xs',
              settings.salin === 'kualitas'
                ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-900/30 dark:text-brand-200'
                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300',
            )}
          >
            <span className="block font-bold">Kode kualitas</span>
            <span className="block text-[10px]">3 digit</span>
          </button>
          <button
            type="button"
            onClick={() => void saveSettings({ salin: 'lengkap' })}
            className={cn(
              'rounded-xl border px-2 py-2 text-left text-xs',
              settings.salin === 'lengkap'
                ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-900/30 dark:text-brand-200'
                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300',
            )}
          >
            <span className="block font-bold">Kode lengkap</span>
            <span className="block text-[10px]">10 digit (default)</span>
          </button>
        </div>
      </Section>

      <Section
        icon={Database}
        title="Data & sinkronisasi"
        description="Aplikasi selalu membaca data dari perangkat. Jaringan hanya untuk pembaruan."
      >
        <dl className="space-y-1.5 text-xs">
          {[
            ['Master', versiMaster, master ? `${master.komoditas.length} komoditas` : 'belum ada'],
            [
              'Anggota',
              meta.anggota_versi || (anggota.length ? 'lokal' : '—'),
              `${anggota.length} baris anggota`,
            ],
            [
              'Konversi',
              meta.konversi_versi || (konversi.length ? 'lokal' : '—'),
              `${konversi.length} disetujui`,
            ],
            [
              'Satuan standar',
              meta.satuan_versi || (satuan.length ? 'lokal' : '—'),
              `${satuan.length} satuan`,
            ],
          ].map(([label, versi, count]) => (
            <div key={label} className="flex items-center justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="min-w-0 text-right">
                <span className="mono block truncate text-[11px] font-semibold">{versi}</span>
                <span className="block text-[10px] text-slate-400">{count}</span>
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
          <RefreshCw className="h-3 w-3" />
          Terakhir sinkron: {formatWaktuRelatif(meta.lastSync)}
          {meta.lastSync ? ` (${formatTanggal(meta.lastSync)})` : ''}
        </p>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn-primary text-xs"
            onClick={() => void syncNow(true)}
            disabled={syncing || !online}
          >
            {syncing ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
            {online ? 'Perbarui data' : 'Offline'}
          </button>
          <button
            type="button"
            className="btn-secondary text-xs"
            onClick={() => void handleClear()}
            disabled={clearing || syncing}
          >
            {clearing ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
            Hapus cache
          </button>
        </div>
        <p className="mt-1 text-[10px] text-slate-400">
          Hapus cache lalu unduh ulang master, anggota, konversi, dan satuan. Usulan tertunda tidak
          dihapus.
        </p>
      </Section>

      <Section icon={HardDrive} title="Penyimpanan perangkat">
        {quota ? (
          <div className="space-y-1">
            <p className="text-xs">
              Terpakai <span className="font-bold">{formatBytes(quota.usage)}</span> dari kuota{' '}
              <span className="font-bold">{formatBytes(quota.quota)}</span>.
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-brand-600"
                style={{
                  width: `${quota.quota ? Math.min(100, Math.round((quota.usage / quota.quota) * 100)) : 0}%`,
                }}
              />
            </div>
            <p className="text-[10px] text-slate-400">
              Data disimpan di IndexedDB agar bisa dipakai offline.
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Informasi kuota penyimpanan tidak tersedia di browser ini.
          </p>
        )}
      </Section>

      <Section icon={Smartphone} title="Pasang aplikasi">
        {isStandalone ? (
          <p className="text-xs text-emerald-700 dark:text-emerald-300">
            Aplikasi sudah terpasang dan dibuka sebagai aplikasi.
          </p>
        ) : installPrompt ? (
          <button type="button" className="btn-primary w-full text-xs" onClick={() => void handleInstall()}>
            <Download className="h-4 w-4" /> Pasang aplikasi
          </button>
        ) : isIos ? (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Di iPhone/iPad: buka tombol <span className="font-bold">Bagikan</span> di Safari, lalu
            pilih <span className="font-bold">Tambah ke Layar Utama</span>.
          </p>
        ) : (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Buka menu browser (⋮) lalu pilih <span className="font-bold">Pasang aplikasi</span> atau{' '}
            <span className="font-bold">Tambah ke Layar Utama</span>.
          </p>
        )}
      </Section>

      <Section icon={Info} title="Tentang aplikasi">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          SPKRT 2027 · Kabupaten Flores Timur — versi <span className="mono">1.0.0</span>
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Pencarian kode komoditas, pencocokan massal, konversi satuan lokal, dan data anggota.
          Fitur Cari dan Cocokkan bekerja offline setelah data master tersedia.
        </p>
        <div className="mt-2 flex flex-col items-start gap-1.5">
          <Link
            to="/apa-yang-baru"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300"
          >
            Apa yang Baru <ChevronRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300"
          >
            Masuk halaman Admin <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Section>

      <p className="pb-2 text-center text-[10px] text-slate-400">
        Aplikasi tidak menyimpan NIK atau alamat rumah. Hanya nama dan nomor telepon anggota.
      </p>
    </div>
  );
}
