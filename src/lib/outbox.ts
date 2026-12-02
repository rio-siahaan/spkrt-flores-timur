import { deleteOutbox, getMyProposals, getOutbox, putMyProposal, putOutbox } from './db';
import { supabase } from './supabase';
import { petunjukSupabase } from './supabaseDiagnosa';
import { errorMessage } from './errorMessage';
import type { Konversi, MyProposal, OutboxItem } from './types';

export type NewProposal = Omit<
  Konversi,
  'id' | 'status' | 'alasan_tolak' | 'dibuat_pada' | 'diperbarui_pada'
>;

export interface FlushResult {
  sent: string[];
  failed: Record<string, string>;
  stopped: boolean;
  message?: string;
}

function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const message = error instanceof Error ? error.message : String((error as any)?.message ?? error);
  return /fetch|network|load failed|timeout|offline/i.test(message);
}

function toMyProposal(item: OutboxItem, overrides: Partial<MyProposal>): MyProposal {
  return {
    id: item.id,
    ...item.payload,
    status: 'menunggu',
    alasan_tolak: null,
    dibuat_pada: new Date(item.createdAt).toISOString(),
    diperbarui_pada: new Date().toISOString(),
    ...overrides,
  };
}

/** Simpan usulan ke outbox lalu coba kirim. */
export async function enqueueProposal(
  input: NewProposal,
): Promise<{ id: string; queued: boolean; error?: string }> {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const item: OutboxItem = { id, payload: input, createdAt: Date.now() };
  try {
    await putOutbox(item);
  } catch (err) {
    // Kegagalan lokal (IndexedDB terblokir/penuh) TIDAK muncul di log
    // Supabase/Vercel — karena memang tidak ada permintaan jaringan.
    const detail = errorMessage(err, 'Penyimpanan perangkat (IndexedDB) tidak dapat diakses.');
    console.error('[SPKRT] Gagal menyimpan usulan ke outbox lokal', { id, detail });
    return { id, queued: false, error: detail };
  }

  if (!supabase) {
    return { id, queued: true };
  }

  const result = await flushOutbox();
  return {
    id,
    queued: !result.sent.includes(id),
    error: result.failed[id],
  };
}

/** Kirim outbox satu per satu. Berhenti saat jaringan bermasalah. */
export async function flushOutbox(): Promise<FlushResult> {
  const sent: string[] = [];
  const failed: Record<string, string> = {};
  if (!supabase) return { sent, failed, stopped: true, message: 'Supabase belum dikonfigurasi.' };

  const items = await getOutbox();
  for (const item of items) {
    const { error } = await supabase.from('konversi').insert({
      id: item.id,
      ...item.payload,
      status: 'menunggu',
      alasan_tolak: null,
    });

    if (!error || error.code === '23505') {
      await deleteOutbox(item.id);
      await putMyProposal(toMyProposal(item, { pending: false }));
      sent.push(item.id);
      continue;
    }

    const message = error.message || 'Gagal mengirim usulan.';
    const petunjuk = petunjukSupabase(error.code, message);
    const detail = petunjuk ? `${message} ${petunjuk}` : message;
    console.error('[SPKRT] Gagal mengirim usulan ke Supabase', {
      id: item.id,
      code: error.code,
      message,
      petunjuk,
    });

    if (isNetworkError(error)) {
      // Masih bisa dicoba lagi nanti: biarkan tetap di outbox.
      return { sent, failed, stopped: true, message: detail };
    }

    // Kesalahan validasi/izin: jangan coba lagi terus-menerus.
    await deleteOutbox(item.id);
    await putMyProposal(
      toMyProposal(item, { status: 'gagal', pending: false, error: detail }),
    );
    failed[item.id] = detail;
  }

  return { sent, failed, stopped: false };
}

/** Perbarui status usulan yang sudah terkirim lewat RPC. */
export async function refreshProposalStatuses(): Promise<void> {
  if (!supabase) return;
  const proposals = await getMyProposals();
  const ids = proposals.filter((item) => item.status !== 'gagal').map((item) => item.id);
  if (!ids.length) return;

  const { data, error } = await supabase.rpc('status_usulan', { ids });
  if (error || !data) return;

  const byId = new Map<string, { status: string; alasan_tolak: string | null }>();
  for (const row of data as { id: string; status: string; alasan_tolak: string | null }[]) {
    byId.set(row.id, { status: row.status, alasan_tolak: row.alasan_tolak });
  }

  await Promise.all(
    proposals.map(async (proposal) => {
      const remote = byId.get(proposal.id);
      if (!remote) return;
      if (remote.status === proposal.status && remote.alasan_tolak === proposal.alasan_tolak) return;
      await putMyProposal({
        ...proposal,
        status: remote.status as MyProposal['status'],
        alasan_tolak: remote.alasan_tolak,
        diperbarui_pada: new Date().toISOString(),
      });
    }),
  );
}

/** Gabungan usulan tersimpan + yang masih di outbox, terbaru lebih dulu. */
export async function loadMyProposals(): Promise<MyProposal[]> {
  const [outbox, saved] = await Promise.all([getOutbox(), getMyProposals()]);
  const pending = outbox.map((item) => toMyProposal(item, { pending: true }));
  return [...saved, ...pending].sort(
    (a, b) => new Date(b.dibuat_pada).getTime() - new Date(a.dibuat_pada).getTime(),
  );
}
