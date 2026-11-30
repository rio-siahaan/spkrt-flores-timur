import {
  applySync,
  getAnggota,
  getKonversi,
  getMaster,
  getMeta,
  getSatuan,
  type SyncBundle,
} from './db';
import type { MasterJSON } from './master/types';
import { supabase, withTimeout } from './supabase';
import type { AnggotaRow, Konversi, LocalMeta, SatuanStandar } from './types';

const TIMEOUT = 8000;

export interface SyncResult {
  ok: boolean;
  skipped?: boolean;
  updated: string[];
  message?: string;
}

function storageUrl(path: string): string | null {
  if (!supabase) return null;
  const { data } = supabase.storage.from('data').getPublicUrl(path);
  return data.publicUrl;
}

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Gagal mengunduh ${url} (HTTP ${response.status}).`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchApprovedKonversi(): Promise<Konversi[]> {
  if (!supabase) return [];
  const pageSize = 1000;
  const all: Konversi[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await withTimeout(
      supabase
        .from('konversi')
        .select('*')
        .eq('status', 'disetujui')
        .order('dibuat_pada')
        .range(from, from + pageSize - 1),
      TIMEOUT,
      'Unduh konversi',
    );
    if (error) throw error;
    const rows = (data ?? []) as Konversi[];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

async function fetchSatuanStandar(): Promise<SatuanStandar[]> {
  if (!supabase) return [];
  const { data, error } = await withTimeout(
    supabase.from('satuan_standar').select('kategori,satuan,faktor,urutan').order('kategori').order('urutan'),
    TIMEOUT,
    'Unduh satuan standar',
  );
  if (error) throw error;
  return ((data ?? []) as SatuanStandar[]).map((item) => ({
    ...item,
    faktor: Number(item.faktor),
  }));
}

/**
 * Sinkronisasi latar: ambil penunjuk versi, unduh hanya yang berubah,
 * lalu tulis semuanya dalam satu transaksi.
 */
export async function syncAll(options: { force?: boolean } = {}): Promise<SyncResult> {
  if (!supabase) {
    return {
      ok: false,
      skipped: true,
      updated: [],
      message: 'Supabase belum dikonfigurasi.',
    };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, updated: [], message: 'Sedang offline.' };
  }

  try {
    const metaResult = await withTimeout(
      supabase.from('app_meta').select('key,value'),
      TIMEOUT,
      'Unduh penunjuk versi',
    );
    if (metaResult.error) throw metaResult.error;

    const remote: Record<string, string> = {};
    for (const row of metaResult.data ?? []) {
      remote[row.key as string] = String(row.value);
    }

    const local = await getMeta();
    const localMaster = await getMaster();
    const localAnggota = await getAnggota();

    const bundle: SyncBundle = {};
    const updated: string[] = [];
    const nextMeta: LocalMeta = { ...local };

    const needMaster =
      Boolean(remote.master_versi) &&
      (remote.master_versi !== local.master_versi || !localMaster);
    if (needMaster) {
      const url = storageUrl(`data/master/master-${remote.master_versi}.json`);
      if (!url) throw new Error('URL master tidak tersedia.');
      const master = await fetchJson<MasterJSON>(url);
      if (!master || !Array.isArray(master.komoditas) || master.komoditas.length === 0) {
        throw new Error('File master dari server tidak valid.');
      }
      bundle.master = master;
      nextMeta.master_versi = remote.master_versi;
      updated.push('master');
    }

    const needAnggota =
      Boolean(remote.anggota_versi) &&
      (remote.anggota_versi !== local.anggota_versi || localAnggota.length === 0);
    if (needAnggota) {
      const url = storageUrl(`data/anggota/anggota-${remote.anggota_versi}.json`);
      if (!url) throw new Error('URL anggota tidak tersedia.');
      const rows = await fetchJson<AnggotaRow[]>(url);
      if (!Array.isArray(rows)) throw new Error('File anggota dari server tidak valid.');
      bundle.anggota = rows;
      nextMeta.anggota_versi = remote.anggota_versi;
      updated.push('anggota');
    }

    const needKonversi =
      options.force || (Boolean(remote.konversi_versi) && remote.konversi_versi !== local.konversi_versi);
    if (needKonversi) {
      bundle.konversi = await fetchApprovedKonversi();
      nextMeta.konversi_versi = remote.konversi_versi || nextMeta.konversi_versi;
      updated.push('konversi');
    }

    const needSatuan =
      options.force || (Boolean(remote.satuan_versi) && remote.satuan_versi !== local.satuan_versi);
    if (needSatuan) {
      bundle.satuan = await fetchSatuanStandar();
      nextMeta.satuan_versi = remote.satuan_versi || nextMeta.satuan_versi;
      updated.push('satuan');
    }

    nextMeta.lastSync = Date.now();
    bundle.meta = nextMeta;
    await applySync(bundle);

    return { ok: true, updated };
  } catch (error) {
    return {
      ok: false,
      updated: [],
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Versi data lokal untuk ditampilkan di Pengaturan. */
export async function readLocalVersions(): Promise<{
  meta: LocalMeta;
  masterCount: number;
  anggotaCount: number;
  konversiCount: number;
  satuanCount: number;
}> {
  const [meta, master, anggota, konversi, satuan] = await Promise.all([
    getMeta(),
    getMaster(),
    getAnggota(),
    getKonversi(),
    getSatuan(),
  ]);
  return {
    meta,
    masterCount: master?.komoditas.length ?? 0,
    anggotaCount: anggota.length,
    konversiCount: konversi.length,
    satuanCount: satuan.length,
  };
}
