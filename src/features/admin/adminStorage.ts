import { requireSupabase } from '../../lib/supabase';

export function versiPublikasi(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  );
}

/** Susun pesan error Supabase (Storage/PostgREST) agar jelas di toast. */
function supabaseError(
  konteks: string,
  error: { message?: string; code?: string; statusCode?: string | number; details?: string },
): Error {
  const bagian = [
    error.message,
    error.code ? `kode: ${error.code}` : '',
    error.statusCode ? `status: ${error.statusCode}` : '',
  ].filter(Boolean);
  return new Error(`${konteks} — ${bagian.join(' · ') || 'tanpa keterangan'}`);
}

export async function publishJson(path: string, data: unknown): Promise<void> {
  const client = requireSupabase();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const { error } = await client.storage.from('data').upload(path, blob, {
    upsert: true,
    contentType: 'application/json',
    cacheControl: '31536000',
  });
  if (error) throw supabaseError(`Gagal mengunggah ${path} ke bucket "data"`, error);
}

export async function setMeta(key: string, value: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('app_meta')
    .upsert({ key, value }, { onConflict: 'key' });
  if (error) throw supabaseError(`Gagal menyimpan ${key} di app_meta`, error);
}

export async function readMetaRow(
  key: string,
): Promise<{ value: string; updated_at: string } | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('app_meta')
    .select('value,updated_at')
    .eq('key', key)
    .maybeSingle();
  if (error) {
    console.warn('[spkrt] gagal membaca app_meta:', error.message, error.code ?? '');
    return null;
  }
  return data as { value: string; updated_at: string } | null;
}

/** Simpan hanya `keep` versi terakhir di folder Storage. */
export async function keepLatestVersions(
  folder: string,
  prefix: string,
  keep = 3,
): Promise<string[]> {
  const client = requireSupabase();
  const { data, error } = await client.storage.from('data').list(folder, {
    limit: 100,
    sortBy: { column: 'name', order: 'asc' },
  });
  if (error || !data) {
    console.warn('[spkrt] gagal daftar versi:', error?.message ?? 'tidak ada data');
    return [];
  }
  const files = data
    .map((item) => item.name)
    .filter((name) => name.startsWith(prefix) && name.endsWith('.json'))
    .sort();
  const hapus = files.slice(0, Math.max(0, files.length - keep));
  if (hapus.length) {
    await client.storage.from('data').remove(hapus.map((name) => `${folder}/${name}`));
  }
  return files.slice(-keep);
}
