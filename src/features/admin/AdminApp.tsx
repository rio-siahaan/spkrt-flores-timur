import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase, supabaseConfigured } from '../../lib/supabase';
import { cn } from '../../lib/utils';
import { Spinner } from '../../components/StatusBadge';
import { AdminLogin } from './AdminLogin';
import { AdminMaster } from './AdminMaster';
import { AdminAnggota } from './AdminAnggota';
import { AdminKonversi } from './AdminKonversi';
import { AdminSatuan } from './AdminSatuan';

type Tab = 'master' | 'anggota' | 'konversi' | 'satuan';

const TABS: { key: Tab; label: string }[] = [
  { key: 'master', label: 'Master' },
  { key: 'anggota', label: 'Anggota' },
  { key: 'konversi', label: 'Konversi' },
  { key: 'satuan', label: 'Satuan' },
];

export default function AdminApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const tab: Tab = TABS.some((item) => item.key === rawTab) ? (rawTab as Tab) : 'master';

  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      alive = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session) {
      setIsAdmin(false);
      setChecking(false);
      return;
    }
    let alive = true;
    setChecking(true);
    setCheckError(null);
    supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setCheckError(error.message);
          setIsAdmin(false);
        } else {
          setIsAdmin(Boolean(data));
        }
        setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, [session]);

  const signOut = async () => {
    await supabase?.auth.signOut();
    setSession(null);
  };

  if (!supabaseConfigured) return <AdminLogin />;
  if (!authReady) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-2xl px-3 py-6">
        <Link to="/" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke aplikasi
        </Link>
        <AdminLogin />
      </div>
    );
  }

  if (checking) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2">
        <Spinner />
        <p className="text-xs text-slate-500">Memeriksa hak akses admin…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 px-3 py-6">
        <div className="card space-y-2 p-4">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
            <ShieldAlert className="h-5 w-5" />
            <h1 className="text-base font-bold">Bukan akun admin</h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Akun <span className="mono">{session.user.email}</span> tidak terdaftar di tabel{' '}
            <span className="mono">admin_users</span>.
          </p>
          {checkError && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:bg-red-900/30 dark:text-red-200">
              {checkError}
            </p>
          )}
          <button type="button" className="btn-secondary" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="flex items-center gap-2 px-3 py-2.5">
          <Link to="/" className="btn-ghost min-h-touch min-w-touch rounded-full p-2" aria-label="Kembali">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-bold leading-tight">Admin SPKRT</h1>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {session.user.email}
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost min-h-touch min-w-touch rounded-full p-2"
            onClick={() => void signOut()}
            aria-label="Keluar"
            title="Keluar"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
        <div className="flex gap-1 overflow-x-auto px-2 pb-2">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold',
                tab === item.key
                  ? 'bg-brand-700 text-white dark:bg-brand-500 dark:text-slate-950'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="space-y-3 px-3 pb-10 pt-3">
        {tab === 'master' && <AdminMaster />}
        {tab === 'anggota' && <AdminAnggota />}
        {tab === 'konversi' && <AdminKonversi />}
        {tab === 'satuan' && <AdminSatuan />}
      </main>
    </div>
  );
}
