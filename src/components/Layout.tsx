import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  ClipboardList,
  Search,
  Settings,
  Star,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cn } from '../lib/utils';
import { belumDibaca } from '../lib/notifikasi';
import { Spinner } from './StatusBadge';
import { UpdateBanner } from './UpdateBanner';

const TABS = [
  { to: '/', label: 'Cari', icon: Search, end: true },
  { to: '/cocokkan', label: 'Cocokkan', icon: ClipboardList, end: false },
  { to: '/konversi', label: 'Konversi', icon: ArrowLeftRight, end: false },
  { to: '/anggota', label: 'Anggota', icon: Users, end: false },
];

function BadgeJumlah({ jumlah }: { jumlah: number }) {
  if (jumlah <= 0) return null;
  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[9px] font-extrabold leading-none text-brand-950">
      {jumlah > 99 ? '99+' : jumlah}
    </span>
  );
}

function Header() {
  const { online, syncing, meta, favorit } = useApp();
  const unread = belumDibaca().length;
  return (
    <header className="safe-top sticky top-0 z-30 border-b border-brand-500/40 bg-white/95 backdrop-blur dark:border-brand-500/25 dark:bg-[#0a0a0a]/95">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <img
          src="/logo.webp"
          alt="Logo SPKRT"
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-sm"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold leading-tight sm:text-base">
            SPKRT 2027 · Flores Timur
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {syncing ? (
              <>
                <Spinner className="h-3 w-3" /> Menyinkronkan…
              </>
            ) : online ? (
              <>
                <Wifi className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {meta.lastSync ? 'Tersinkron' : 'Online'}
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                Offline
              </>
            )}
          </div>
        </div>
        <Link
          to="/favorit"
          className="btn-ghost relative min-h-touch min-w-touch rounded-full p-2"
          aria-label={`Favorit, ${favorit.length} tersimpan`}
          title="Favorit"
        >
          <Star className="h-5 w-5" />
          <BadgeJumlah jumlah={favorit.length} />
        </Link>
        <Link
          to="/notifikasi"
          className="btn-ghost relative min-h-touch min-w-touch rounded-full p-2"
          aria-label={`Notifikasi, ${unread} belum dibaca`}
          title="Notifikasi"
        >
          <Bell className="h-5 w-5" />
          <BadgeJumlah jumlah={unread} />
        </Link>
        <Link
          to="/pengaturan"
          className="btn-ghost min-h-touch min-w-touch rounded-full p-2"
          aria-label="Pengaturan"
          title="Pengaturan"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </div>
    </header>
  );
}

function BottomNav() {
  return (
    <nav
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-3xl -translate-x-1/2 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-[#262626] dark:bg-[#0a0a0a]/95"
      aria-label="Navigasi utama"
    >
      <div className="grid grid-cols-4">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors',
                  isActive
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-slate-500 active:text-slate-800 dark:text-slate-400 dark:active:text-slate-100',
                )
              }
            >
              <Icon className="h-5 w-5" />
              {tab.label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

export function MainLayout() {
  return (
    <div className="app-shell relative">
      <UpdateBanner />
      <Header />
      {/* safe-bottom = padding 5.5rem agar konten tidak tertutup tab bawah. */}
      <main className="safe-bottom px-3 pt-3">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
