import { AlertCircle, CheckCircle2, CloudOff, Clock, Loader2, XCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import type { MatchStatus } from '../lib/match/config';
import type { MyProposal } from '../lib/types';

export function MatchStatusBadge({ status }: { status: MatchStatus }) {
  if (status === 'cocok') {
    return (
      <span className="chip bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5" /> Cocok
      </span>
    );
  }
  if (status === 'perlu-dicek') {
    return (
      <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
        <AlertCircle className="h-3.5 w-3.5" /> Perlu dicek
      </span>
    );
  }
  return (
    <span className="chip bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200">
      <XCircle className="h-3.5 w-3.5" /> Tidak cocok
    </span>
  );
}

export function ProposalStatusBadge({
  status,
  pending,
}: {
  status: MyProposal['status'];
  pending?: boolean;
}) {
  if (pending) {
    return (
      <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
        <CloudOff className="h-3.5 w-3.5" /> Belum terkirim
      </span>
    );
  }
  if (status === 'disetujui') {
    return (
      <span className="chip bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5" /> Disetujui
      </span>
    );
  }
  if (status === 'ditolak') {
    return (
      <span className="chip bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200">
        <XCircle className="h-3.5 w-3.5" /> Ditolak
      </span>
    );
  }
  if (status === 'gagal') {
    return (
      <span className="chip bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200">
        <XCircle className="h-3.5 w-3.5" /> Gagal terkirim
      </span>
    );
  }
  return (
    <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
      <Clock className="h-3.5 w-3.5" /> Menunggu
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin', className)} aria-hidden />;
}
