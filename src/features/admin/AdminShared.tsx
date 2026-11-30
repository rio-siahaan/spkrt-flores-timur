import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export function AdminSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card p-3">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold leading-tight">{title}</h2>
          {description && (
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function AdminNotice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning' | 'error' | 'success';
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-xl px-3 py-2 text-xs leading-relaxed',
        tone === 'info' && 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
        tone === 'warning' && 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200',
        tone === 'error' && 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-200',
        tone === 'success' &&
          'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200',
      )}
    >
      {children}
    </div>
  );
}

export function AdminStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mono text-sm font-bold">{value}</p>
    </div>
  );
}

export function AdminField({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block text-xs">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-[10px] text-slate-400">{hint}</span>}
    </label>
  );
}
