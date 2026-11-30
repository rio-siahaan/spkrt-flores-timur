import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, CloudUpload, RefreshCw, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { flushOutbox, loadMyProposals, refreshProposalStatuses } from '../../lib/outbox';
import { wilayahLabel } from '../../lib/convert';
import { formatAngka, formatTanggal } from '../../lib/format';
import type { MyProposal } from '../../lib/types';
import { EmptyState } from '../../components/EmptyState';
import { ProposalStatusBadge, Spinner } from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';

export default function UsulanSayaPage() {
  const { online } = useApp();
  const { showToast } = useToast();
  const [items, setItems] = useState<MyProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (refresh: boolean) => {
    if (refresh && navigator.onLine) {
      try {
        await refreshProposalStatuses();
      } catch {
        // abaikan; tampilkan status terakhir
      }
    }
    setItems(await loadMyProposals());
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      await load(true);
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [load]);

  const counts = useMemo(() => {
    return {
      pending: items.filter((item) => item.pending).length,
      menunggu: items.filter((item) => !item.pending && item.status === 'menunggu').length,
      disetujui: items.filter((item) => item.status === 'disetujui').length,
      ditolak: items.filter((item) => item.status === 'ditolak' || item.status === 'gagal').length,
    };
  }, [items]);

  const handleRefresh = async () => {
    setBusy(true);
    try {
      if (online) {
        const result = await flushOutbox();
        if (Object.keys(result.failed).length) {
          showToast('Sebagian usulan gagal dikirim. Lihat pesan di kartu.', 'error');
        }
        await refreshProposalStatuses();
      }
      await load(false);
      showToast(online ? 'Status diperbarui.' : 'Masih offline. Menampilkan status terakhir.', online ? 'success' : 'info');
    } catch {
      showToast('Gagal memperbarui status.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Link
          to="/konversi"
          className="btn-ghost min-h-touch min-w-touch rounded-full p-2"
          aria-label="Kembali ke Konversi"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-bold leading-tight">Usulan Saya</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {counts.pending} belum terkirim · {counts.menunggu} menunggu · {counts.disetujui} disetujui
            · {counts.ditolak} ditolak
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-touch min-w-touch rounded-full p-2"
          onClick={() => void handleRefresh()}
          disabled={busy}
          aria-label="Perbarui status"
          title="Perbarui status"
        >
          {busy ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
        </button>
      </div>

      {counts.pending > 0 && (
        <button
          type="button"
          className="btn-primary w-full"
          onClick={() => void handleRefresh()}
          disabled={busy || !online}
        >
          {busy ? <Spinner className="h-4 w-4" /> : <CloudUpload className="h-4 w-4" />}
          {online ? 'Kirim usulan tertunda' : 'Menunggu koneksi internet'}
        </button>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Send}
          title="Belum ada usulan"
          description="Usulan konversi yang Anda buat akan muncul di sini beserta statusnya."
        >
          <Link to="/konversi?tab=usul" className="btn-primary">
            Buat usulan
          </Link>
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <div key={item.id} className="card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-snug">{item.nama_komoditas}</p>
                  {item.nama_kualitas && (
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {item.nama_kualitas}
                    </p>
                  )}
                </div>
                <ProposalStatusBadge status={item.status} pending={item.pending} />
              </div>

              <p className="mono mt-2 rounded-lg bg-slate-100 px-2.5 py-2 text-sm font-bold dark:bg-slate-800">
                1 {item.satuan_asal} = {formatAngka(Number(item.nilai))} {item.satuan_tujuan}
              </p>

              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {wilayahLabel(item.kecamatan, item.desa)}
              </p>
              {item.catatan && (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{item.catatan}</p>
              )}
              {item.status === 'ditolak' && item.alasan_tolak && (
                <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-2 text-[11px] text-red-700 dark:bg-red-900/30 dark:text-red-200">
                  Alasan ditolak: {item.alasan_tolak}
                </p>
              )}
              {item.error && (
                <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-2 text-[11px] text-red-700 dark:bg-red-900/30 dark:text-red-200">
                  Gagal terkirim: {item.error}
                </p>
              )}
              {item.pending && (
                <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
                  Tersimpan di perangkat. Akan dikirim otomatis saat online.
                </p>
              )}

              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-slate-800">
                <span>{item.pengusul}</span>
                <span>{formatTanggal(item.dibuat_pada)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
