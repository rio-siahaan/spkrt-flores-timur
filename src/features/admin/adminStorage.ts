import { requireSupabase } from '../../lib/supabase';

export function versiPublikasi(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  );
}

export async function publishJson(path: string, data: unknown): Promise<void> {
  const client = requireSupabase();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const { error } = await client.storage.from('data').upload(path, blob, {
    upsert: true,
    contentType: 'application/json',
    cacheControl: '31536000',
  });
  if (error) throw error;
}

export async function setMeta(key: string, value: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('app_meta')
    .upsert({ key, value }, { onConflict: 'key' });
  if (error) throw error;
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
  if (error) return null;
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
  if (error || !data) return [];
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
