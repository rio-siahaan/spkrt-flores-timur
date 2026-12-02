import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { MasterJSON } from './master/types';
import type {
  AnggotaRow,
  FavoritItem,
  Konversi,
  LocalMeta,
  MyProposal,
  OutboxItem,
  SatuanStandar,
  Settings,
} from './types';
import { DEFAULT_SETTINGS } from './anggota';

const DB_NAME = 'spkrt-pwa';
const DB_VERSION = 2;

interface SpkrtDB extends DBSchema {
  meta: { key: string; value: LocalMeta };
  master: { key: string; value: MasterJSON };
  anggota: { key: string; value: AnggotaRow[] };
  konversi: { key: string; value: Konversi };
  satuan: { key: string; value: SatuanStandar[] };
  outbox: { key: string; value: OutboxItem };
  myProposals: { key: string; value: MyProposal };
  settings: { key: string; value: Settings };
  favorit: { key: string; value: FavoritItem };
}

let dbPromise: Promise<IDBPDatabase<SpkrtDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<SpkrtDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SpkrtDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('master')) db.createObjectStore('master');
        if (!db.objectStoreNames.contains('anggota')) db.createObjectStore('anggota');
        if (!db.objectStoreNames.contains('konversi')) db.createObjectStore('konversi');
        if (!db.objectStoreNames.contains('satuan')) db.createObjectStore('satuan');
        if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox');
        if (!db.objectStoreNames.contains('myProposals')) db.createObjectStore('myProposals');
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
        if (!db.objectStoreNames.contains('favorit')) db.createObjectStore('favorit');
      },
    });
  }
  return dbPromise;
}

export const DEFAULT_META: LocalMeta = {
  master_versi: '',
  anggota_versi: '',
  konversi_versi: '',
  satuan_versi: '',
  lastSync: null,
};

export async function getMeta(): Promise<LocalMeta> {
  const db = await getDB();
  return (await db.get('meta', 'app')) ?? { ...DEFAULT_META };
}

export async function putMeta(meta: LocalMeta): Promise<void> {
  const db = await getDB();
  await db.put('meta', meta, 'app');
}

export async function getSettings(): Promise<Settings> {
  const db = await getDB();
  const stored = await db.get('settings', 'app');
  return { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
}

export async function putSettings(settings: Settings): Promise<void> {
  const db = await getDB();
  await db.put('settings', settings, 'app');
}

export async function getFavorit(): Promise<FavoritItem[]> {
  const db = await getDB();
  const all = await db.getAll('favorit');
  return all.sort((a, b) => b.ditambahkan - a.ditambahkan);
}

export async function putFavorit(item: FavoritItem): Promise<void> {
  const db = await getDB();
  await db.put('favorit', item, item.kode10);
}

export async function deleteFavorit(kode10: string): Promise<void> {
  const db = await getDB();
  await db.delete('favorit', kode10);
}

export async function getMaster(): Promise<MasterJSON | undefined> {
  const db = await getDB();
  return db.get('master', 'current');
}

export async function putMaster(master: MasterJSON): Promise<void> {
  const db = await getDB();
  await db.put('master', master, 'current');
}

export async function getAnggota(): Promise<AnggotaRow[]> {
  const db = await getDB();
  return (await db.get('anggota', 'current')) ?? [];
}

export async function putAnggota(rows: AnggotaRow[]): Promise<void> {
  const db = await getDB();
  await db.put('anggota', rows, 'current');
}

export async function getKonversi(): Promise<Konversi[]> {
  const db = await getDB();
  return db.getAll('konversi');
}

export async function putKonversiList(items: Konversi[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('konversi', 'readwrite');
  const store = tx.objectStore('konversi');
  store.clear();
  // Store tanpa keyPath → kunci (id) harus diberikan secara eksplisit.
  for (const item of items) store.put(item, item.id);
  await tx.done;
}

export async function upsertKonversi(item: Konversi): Promise<void> {
  const db = await getDB();
  await db.put('konversi', item, item.id);
}

export async function deleteKonversiLokal(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('konversi', id);
}

export async function getSatuan(): Promise<SatuanStandar[]> {
  const db = await getDB();
  return (await db.get('satuan', 'current')) ?? [];
}

export async function putSatuanList(items: SatuanStandar[]): Promise<void> {
  const db = await getDB();
  await db.put('satuan', items, 'current');
}

export async function getOutbox(): Promise<OutboxItem[]> {
  const db = await getDB();
  return db.getAll('outbox');
}

export async function putOutbox(item: OutboxItem): Promise<void> {
  const db = await getDB();
  // Store outbox dibuat tanpa keyPath (kunci out-line) dan tanpa generator,
  // sehingga kunci WAJIB dikirim sebagai argumen ketiga.
  await db.put('outbox', item, item.id);
}

export async function deleteOutbox(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('outbox', id);
}

export async function getMyProposals(): Promise<MyProposal[]> {
  const db = await getDB();
  return db.getAll('myProposals');
}

export async function putMyProposal(item: MyProposal): Promise<void> {
  const db = await getDB();
  await db.put('myProposals', item, item.id);
}

export async function deleteMyProposal(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('myProposals', id);
}

export interface SyncBundle {
  master?: MasterJSON;
  anggota?: AnggotaRow[];
  konversi?: Konversi[];
  satuan?: SatuanStandar[];
  meta?: LocalMeta;
}

/** Tulis semua hasil sinkronisasi dalam satu transaksi. */
export async function applySync(bundle: SyncBundle): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['master', 'anggota', 'konversi', 'satuan', 'meta'], 'readwrite');
  if (bundle.master) tx.objectStore('master').put(bundle.master, 'current');
  if (bundle.anggota) tx.objectStore('anggota').put(bundle.anggota, 'current');
  if (bundle.satuan) tx.objectStore('satuan').put(bundle.satuan, 'current');
  if (bundle.konversi) {
    const store = tx.objectStore('konversi');
    store.clear();
    // Kunci eksplisit: store tanpa keyPath.
    for (const item of bundle.konversi) store.put(item, item.id);
  }
  if (bundle.meta) tx.objectStore('meta').put(bundle.meta, 'app');
  await tx.done;
}

/** Hapus data yang dapat diunduh ulang; outbox, usulan saya, dan pengaturan dipertahankan. */
export async function clearDataCache(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['master', 'anggota', 'konversi', 'satuan', 'meta'], 'readwrite');
  tx.objectStore('master').clear();
  tx.objectStore('anggota').clear();
  tx.objectStore('konversi').clear();
  tx.objectStore('satuan').clear();
  tx.objectStore('meta').clear();
  await tx.done;
}

/** Muat seed master bawaan bila IndexedDB belum punya master. */
export async function ensureSeedMaster(): Promise<MasterJSON | undefined> {
  const existing = await getMaster();
  if (existing) return existing;
  try {
    const res = await fetch('/seed/master.json', { cache: 'no-cache' });
    if (!res.ok) return undefined;
    const json = (await res.json()) as MasterJSON;
    if (!json || !Array.isArray(json.komoditas)) return undefined;
    await putMaster(json);
    return json;
  } catch {
    return undefined;
  }
}
