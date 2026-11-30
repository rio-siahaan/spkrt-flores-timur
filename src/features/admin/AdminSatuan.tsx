import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { putSatuanList } from '../../lib/db';
import { formatAngka, parseAngka } from '../../lib/format';
import { requireSupabase } from '../../lib/supabase';
import type { SatuanStandar } from '../../lib/types';
import { useToast } from '../../components/Toast';
import { Spinner } from '../../components/StatusBadge';
import { AdminField, AdminNotice, AdminSection } from './AdminShared';

export function AdminSatuan() {
  const { showToast } = useToast();
  const [items, setItems] = useState<SatuanStandar[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kategori, setKategori] = useState('');
  const [satuan, setSatuan] = useState('');
  const [faktor, setFaktor] = useState('');
  const [urutan, setUrutan] = useState('0');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<SatuanStandar | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = requireSupabase();
      const { data, error: fetchError } = await client
        .from('satuan_standar')
        .select('kategori,satuan,faktor,urutan')
        .order('kategori')
        .order('urutan');
      if (fetchError) throw fetchError;
      const rows = ((data ?? []) as SatuanStandar[]).map((item) => ({
        ...item,
        faktor: Number(item.faktor),
        urutan: Number(item.urutan),
      }));
      setItems(rows);
      await putSatuanList(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat satuan standar.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const kategoriList = useMemo(
    () => [...new Set(items.map((item) => item.kategori))].sort((a, b) => a.localeCompare(b, 'id')),
    [items],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, SatuanStandar[]>();
    for (const item of items) {
      if (!map.has(item.kategori)) map.set(item.kategori, []);
      map.get(item.kategori)!.push(item);
    }
    return [...map.entries()]
      .map(([key, rows]) => [
        key,
        [...rows].sort((a, b) => a.urutan - b.urutan || a.satuan.localeCompare(b.satuan, 'id')),
      ] as const)
      .filter(([key]) => key)
      .sort((a, b) => a[0].localeCompare(b[0], 'id'));
  }, [items]);

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const faktorNumber = parseAngka(faktor);
    if (!kategori.trim() || !satuan.trim()) {
      setError('Kategori dan satuan wajib diisi.');
      return;
    }
    if (faktorNumber === null || faktorNumber <= 0) {
      setError('Faktor harus berupa angka lebih dari 0.');
      return;
    }
    setSaving(true);
    try {
      const client = requireSupabase();
      const { error: upsertError } = await client.from('satuan_standar').upsert(
        {
          kategori: kategori.trim(),
          satuan: satuan.trim(),
          faktor: faktorNumber,
          urutan: Number(urutan) || 0,
        },
        { onConflict: 'kategori,satuan' },
      );
      if (upsertError) throw upsertError;
      showToast('Satuan disimpan.', 'success');
      setSatuan('');
      setFaktor('');
      setUrutan('0');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan satuan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: SatuanStandar) => {
    if (!window.confirm(`Hapus satuan ${item.kategori} / ${item.satuan}?`)) return;
    try {
      const client = requireSupabase();
      const { error: deleteError } = await client
        .from('satuan_standar')
        .delete()
        .eq('kategori', item.kategori)
        .eq('satuan', item.satuan);
      if (deleteError) throw deleteError;
      showToast('Satuan dihapus.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus satuan.', 'error');
    }
  };

  return (
    <div className="space-y-3">
      <AdminSection
        title="Satuan Standar"
        description="Dipakai kalkulator standar. Faktor = nilai 1 satuan dalam satuan dasar kategori."
        actions={
          <button
            type="button"
            className="btn-secondary min-h-0 px-2 py-1.5 text-[11px]"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
          </button>
        }
      >
        <form className="space-y-2" onSubmit={(event) => void handleAdd(event)}>
          <div className="grid grid-cols-2 gap-2">
            <AdminField label="Kategori" hint="mis. massa, volume, panjang">
              <input
                className="input"
                list="kategori-satuan"
                value={kategori}
                onChange={(event) => setKategori(event.target.value)}
                placeholder="massa"
                maxLength={30}
              />
            </AdminField>
            <AdminField label="Satuan">
              <input
                className="input"
                value={satuan}
                onChange={(event) => setSatuan(event.target.value)}
                placeholder="kg"
                maxLength={30}
              />
            </AdminField>
          </div>
          <datalist id="kategori-satuan">
            {kategoriList.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <div className="grid grid-cols-2 gap-2">
            <AdminField label="Faktor" hint="1 satuan = … satuan dasar">
              <input
                className="input"
                inputMode="decimal"
                value={faktor}
                onChange={(event) => setFaktor(event.target.value)}
                placeholder="1"
              />
            </AdminField>
            <AdminField label="Urutan">
              <input
                className="input"
                inputMode="numeric"
                value={urutan}
                onChange={(event) => setUrutan(event.target.value)}
              />
            </AdminField>
          </div>
          {error && <AdminNotice tone="error">{error}</AdminNotice>}
          <button type="submit" className="btn-primary w-full text-xs" disabled={saving}>
            {saving ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving ? 'Menyimpan…' : 'Tambah / perbarui satuan'}
          </button>
        </form>

        <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[10px] leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          Contoh: kategori massa dengan kg = 1 dan gram = 0,001. Maka 2 kg = 2 × 1 ÷ 0,001 = 2.000
          gram.
        </p>
      </AdminSection>

      <AdminSection title="Daftar satuan" description={`${items.length} satuan`}>
        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : grouped.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada satuan.</p>
        ) : (
          <div className="space-y-2">
            {grouped.map(([name, rows]) => (
              <div key={name} className="rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="rounded-t-xl bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-300">
                  {name}
                </p>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((item) => (
                    <li key={`${item.kategori}-${item.satuan}`} className="flex items-center gap-2 px-2.5 py-1.5">
                      <span className="min-w-0 flex-1 text-xs font-semibold">{item.satuan}</span>
                      <span className="mono text-[10px] text-slate-500 dark:text-slate-400">
                        {formatAngka(item.faktor)} · #{item.urutan}
                      </span>
                      <button
                        type="button"
                        className="btn-ghost min-h-0 p-1.5"
                        onClick={() => setEditing(item)}
                        aria-label={`Edit ${item.satuan}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost min-h-0 p-1.5 text-red-600 dark:text-red-300"
                        onClick={() => void handleDelete(item)}
                        aria-label={`Hapus ${item.satuan}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </AdminSection>

      {editing && (
        <EditSatuanForm
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function EditSatuanForm({
  item,
  onClose,
  onSaved,
}: {
  item: SatuanStandar;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [faktor, setFaktor] = useState(String(item.faktor).replace('.', ','));
  const [urutan, setUrutan] = useState(String(item.urutan));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const faktorNumber = parseAngka(faktor);
    if (faktorNumber === null || faktorNumber <= 0) {
      setError('Faktor harus berupa angka lebih dari 0.');
      return;
    }
    setSaving(true);
    try {
      const client = requireSupabase();
      const { error: updateError } = await client
        .from('satuan_standar')
        .update({ faktor: faktorNumber, urutan: Number(urutan) || 0 })
        .eq('kategori', item.kategori)
        .eq('satuan', item.satuan);
      if (updateError) throw updateError;
      showToast('Satuan diperbarui.', 'success');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui satuan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 sm:items-center">
      <form
        className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl dark:bg-slate-900"
        onSubmit={(event) => void save(event)}
      >
        <div className="mb-2 flex items-start justify-between">
          <div>
            <h3 className="text-sm font-bold">Edit satuan</h3>
            <p className="text-[11px] text-slate-500">
              {item.kategori} / {item.satuan}
            </p>
          </div>
          <button type="button" className="btn-ghost min-h-0 p-1.5" onClick={onClose} aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2">
          <AdminField label="Faktor">
            <input className="input" inputMode="decimal" value={faktor} onChange={(event) => setFaktor(event.target.value)} />
          </AdminField>
          <AdminField label="Urutan">
            <input className="input" inputMode="numeric" value={urutan} onChange={(event) => setUrutan(event.target.value)} />
          </AdminField>
          {error && <AdminNotice tone="error">{error}</AdminNotice>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary text-xs" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn-primary text-xs" disabled={saving}>
              {saving ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              Simpan
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
