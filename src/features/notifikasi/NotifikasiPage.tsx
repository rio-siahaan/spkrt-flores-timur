import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, CalendarClock, Check, ChevronLeft } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import {
  JADWAL_NOTIFIKASI,
  belumDibaca,
  dukungNotifikasiBrowser,
  jadwalBerikutnya,
  jadwalPada,
  mintaIzinNotifikasi,
  tandaiDibaca,
  tandaiSemuaDibaca,
} from '../../lib/notifikasi';
import { formatTanggal } from '../../lib/format';

function daftarTanggal(hari: number[]): string {
  return hari.map((value) => `tanggal ${value}`).join(' & ');
}

export default function NotifikasiPage() {
  const { showToast } = useToast();
  const [, setVersi] = useState(0);
  const [izin, setIzin] = useState<NotificationPermission | 'tidak-didukung'>(() =>
    dukungNotifikasiBrowser() ? Notification.permission : 'tidak-didukung',
  );

  const hariIni = jadwalPada();
  const unread = belumDibaca();
  const berikutnya = jadwalBerikutnya();

  const muatUlang = () => setVersi((value) => value + 1);

  const handleTandai = (id: string) => {
    tandaiDibaca(id);
    muatUlang();
    showToast('Notifikasi ditandai sudah dibaca.', 'success');
  };

  const handleTandaiSemua = () => {
    tandaiSemuaDibaca();
    muatUlang();
    showToast('Semua notifikasi hari ini ditandai sudah dibaca.', 'success');
  };

  const handleIzin = async () => {
    const hasil = await mintaIzinNotifikasi();
    setIzin(hasil);
    if (hasil === 'granted') {
      showToast('Notifikasi browser diaktifkan.', 'success');
    } else if (hasil === 'denied') {
      showToast('Izin notifikasi ditolak. Anda tetap bisa melihat daftar di sini.', 'info');
    }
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
          <h1 className="text-base font-bold leading-tight">Notifikasi</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {unread.length > 0
              ? `${unread.length} pengingat belum dibaca hari ini`
              : 'Tidak ada pengingat baru hari ini'}
          </p>
        </div>
        {unread.length > 1 && (
          <button
            type="button"
            className="btn-secondary min-h-touch shrink-0 rounded-full px-3 text-xs"
            onClick={handleTandaiSemua}
          >
            <Check className="h-4 w-4" /> Tandai semua
          </button>
        )}
      </div>

      {berikutnya && (
        <div className="card flex items-start gap-3 p-3">
          <div className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-snug">Pengingat berikutnya</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {berikutnya.jadwal.judul} · {formatTanggal(berikutnya.tanggal)} (
              {daftarTanggal(berikutnya.jadwal.hari)})
            </p>
          </div>
        </div>
      )}

      {JADWAL_NOTIFIKASI.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Belum ada jadwal notifikasi"
          description="Jadwal pengingat akan muncul di sini."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {JADWAL_NOTIFIKASI.map((item) => {
            const aktifHariIni = hariIni.some((entry) => entry.id === item.id);
            const sudahDibaca = !unread.some((entry) => entry.id === item.id);
            return (
              <div key={item.id} className="card p-3">
                <div className="flex items-start gap-2.5">
                  <div
                    className={
                      aktifHariIni && !sudahDibaca
                        ? 'rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                        : 'rounded-xl bg-slate-100 p-2 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                    }
                  >
                    {aktifHariIni && !sudahDibaca ? (
                      <BellRing className="h-5 w-5" />
                    ) : (
                      <Bell className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-bold leading-snug">{item.judul}</p>
                      {aktifHariIni && (
                        <span
                          className={
                            sudahDibaca
                              ? 'chip bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                              : 'chip bg-brand-100 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200'
                          }
                        >
                          {sudahDibaca ? 'Sudah dibaca' : 'Hari ini'}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {item.deskripsi}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                      Otomatis {daftarTanggal(item.hari)} setiap bulan
                    </p>

                    {aktifHariIni && !sudahDibaca && (
                      <button
                        type="button"
                        className="btn-primary mt-2 min-h-touch w-full text-xs"
                        onClick={() => handleTandai(item.id)}
                      >
                        <Check className="h-4 w-4" /> Tandai sudah dibaca
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="card p-3">
        <p className="text-sm font-bold">Notifikasi browser</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {izin === 'granted'
            ? 'Aktif. Saat aplikasi dibuka pada tanggal 1 atau 15, pengingat otomatis muncul sebagai notifikasi browser.'
            : izin === 'denied'
              ? 'Izin ditolak oleh browser. Daftar pengingat tetap bisa dilihat di halaman ini.'
              : izin === 'tidak-didukung'
                ? 'Browser ini tidak mendukung notifikasi. Daftar pengingat tetap bisa dilihat di halaman ini.'
                : 'Aktifkan agar pengingat tanggal 1 & 15 muncul sebagai notifikasi saat aplikasi terbuka.'}
        </p>
        {izin === 'default' && (
          <button
            type="button"
            className="btn-secondary mt-2 min-h-touch w-full"
            onClick={() => void handleIzin()}
          >
            <BellRing className="h-4 w-4" /> Aktifkan notifikasi browser
          </button>
        )}
      </div>
    </div>
  );
}
