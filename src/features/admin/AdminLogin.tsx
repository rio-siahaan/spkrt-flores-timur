import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { supabase, supabaseConfigured } from '../../lib/supabase';

export function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!supabaseConfigured || !supabase) {
    return (
      <div className="card space-y-2 p-4">
        <h1 className="text-base font-bold">Admin belum dikonfigurasi</h1>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Isi <span className="mono">VITE_SUPABASE_URL</span> dan{' '}
          <span className="mono">VITE_SUPABASE_ANON_KEY</span> pada file{' '}
          <span className="mono">.env</span>, lalu jalankan ulang build.
        </p>
      </div>
    );
  }

  const client = supabase;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const { error: authError } = await client.auth.signInWithPassword({ email, password });
    if (authError) setError('Email atau kata sandi salah.');
    setLoading(false);
  };

  return (
    <div className="mx-auto max-w-sm">
      <div className="card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight">Masuk Admin</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              SPKRT 2027 · Flores Timur
            </p>
          </div>
        </div>

        <form className="space-y-2" onSubmit={(event) => void handleSubmit(event)}>
          <label className="block text-xs">
            <span className="label">Email</span>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="block text-xs">
            <span className="label">Kata sandi</span>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-900/30 dark:text-red-200">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Memeriksa…' : 'Masuk'}
          </button>
        </form>

        <p className="text-[10px] leading-relaxed text-slate-400">
          Pendaftaran publik dimatikan. Akun admin dibuat manual oleh pemilik proyek.
        </p>
      </div>
    </div>
  );
}
