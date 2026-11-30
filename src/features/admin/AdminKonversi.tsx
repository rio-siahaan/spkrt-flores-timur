import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildAnggotaIndex } from '../../lib/anggota';
import { formatAngka, formatTanggal, parseAngka } from '../../lib/format';
import { wilayahLabel } from '../../lib/convert';
import { requireSupabase } from '../../lib/supabase';
import type { Komoditas } from '../../lib/master/types';
import type { Konversi, KonversiStatus } from '../../lib/types';
import { useToast } from '../../components/Toast';
import { ProposalStatusBadge, Spinner } from '../../components/StatusBadge';
import { EmptyState } from '../../components/EmptyState';
import { cn } from '../../lib/utils';
import { CommodityPicker } from '../konversi/CommodityPicker';
import { AdminField, AdminNotice, AdminSection } from './AdminShared';

async function fetchAllKonversi(): Promise<Konversi[]> {
  const client = requireSupabase();
  const all: Konversi[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await client
      .from('konversi')
      .select('*')
      .order('dibuat_pada', { ascending: false })
      .range(from, from + 999);
    if (error) throw error;
    const rows = (data ?? []) as Konversi[];
    all.push(...rows);
    if (rows.length < 1000) break;
    from += 1000;
  }
  return all;
}

function dupKey(item: {
  kode_komoditas: string;
  satuan_asal: string;
  satuan_tujuan: string;
  kecamatan: string | null;
  desa: string | null;
}): string {
  return [
    item.kode_komoditas,
    item.satuan_asal.trim().toLowerCase(),
    item.satuan_tujuan.trim().toLowerCase(),
    item.kecamatan ?? '',
    item.desa ?? '',
  ].join('|');
}

function TambahKonversiForm({
  onSaved,
  onCancel,
}: {
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { anggota } = useApp();
  const { showToast } = useToast();
  const index = useMemo(() => buildAnggotaIndex(anggota), [anggota]);
  const [komoditas, setKomoditas] = useState<Komoditas | null>(null);
  const [tingkat, setTingkat] = useState<'komoditas' | 'kualitas'>('komoditas');
  const [qualityKode, setQualityKode] = useState('');
  const [asal, setAsal] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [nilai, setNilai] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [desa, setDesa] = useState('');
  const [catatan, setCatatan] = useState('');
  const [pengusul, setPengusul] = useState('Admin');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quality =
    komoditas?.q.find((item) => item[0] === qualityKode) ?? komoditas?.q[0] ?? null;
  const desaList = kecamatan ? (index.desaByKecamatan[kecamatan] ?? []) : [];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const nilaiNumber = parseAngka(nilai);
    if (!komoditas) return setError('Pilih komoditas.');
    if (!asal.trim() || !tujuan.trim()) return setError('Satuan asal dan tujuan wajib diisi.');
    if (nilaiNumber === null || nilaiNumber <= 0) return setError('Nilai harus lebih dari 0.');
    if (pengusul.trim().length < 2) return setError('Nama pengusul wajib diisi.');

    setSaving(true);
    try {
      const client = requireSupabase();
      const { error: insertError } = await client.from('konversi').insert({
        kode_komoditas: komoditas.k,
        kode_kualitas:
          tingkat === 'kualitas' && quality ? `${komoditas.k}${quality[0]}` : null,
        nama_komoditas: komoditas.n,
        nama_kualitas: tingkat === 'kualitas' && quality ? quality[1] : null,
        satuan_asal: asal.trim(),
        satuan_tujuan: tujuan.trim(),
        nilai: nilaiNumber,
        kecamatan: kecamatan || null,
        desa: desa || null,
        catatan: catatan.trim() || null,
        pengusul: pengusul.trim(),
        status: 'disetujui',
        alasan_tolak: null,
      });
      if (insertError) throw insertError;
      showToast('Konversi ditambahkan.', 'success');
      setAsal('');
      setTujuan('');
      setNilai('');
      setCatatan('');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah konversi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card space-y-2 border-brand-300 p-3 dark:border-brand-700" onSubmit={(event) => void submit(event)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">Tambah konversi langsung</h3>
        <button type="button" className="btn-ghost min-h-0 p-1.5" onClick={onCancel} aria-label="Tutup">
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Langsung berstatus disetujui.
      </p>

      <CommodityPicker value={komoditas} onChange={setKomoditas} />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTingkat('komoditas')}
          className={cn(
            'rounded-lg border px-2 py-1.5 text-[11px] font-semibold',
            tingkat === 'komoditas'
              ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-900/30 dark:text-brand-200'
              : 'border-slate-200 dark:border-slate-700',
          )}
        >
          Seluruh komoditas
        </button>
        <button
          type="button"
          onClick={() => setTingkat('kualitas')}
          className={cn(
            'rounded-lg border px-2 py-1.5 text-[11px] font-semibold',
            tingkat === 'kualitas'
              ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-900/30 dark:text-brand-200'
              : 'border-slate-200 dark:border-slate-700',
          )}
        >
          Kualitas tertentu
        </button>
      </div>

      {tingkat === 'kualitas' && komoditas && (
        <select
          className="input"
          value={quality?.[0] ?? ''}
          onChange={(event) => setQualityKode(event.target.value)}
        >
          {komoditas.q.map((item) => (
            <option key={item[0]} value={item[0]}>
              {item[0]} — {item[1]}
            </option>
          ))}
        </select>
      )}

      <div className="grid grid-cols-2 gap-2">
        <AdminField label="Satuan asal">
          <input className="input" value={asal} onChange={(event) => setAsal(event.target.value)} placeholder="kg" maxLength={30} />
        </AdminField>
        <AdminField label="Satuan tujuan">
          <input className="input" value={tujuan} onChange={(event) => setTujuan(event.target.value)} placeholder="mug" maxLength={30} />
        </AdminField>
      </div>

      <AdminField label="Nilai" hint={`1 ${asal || 'satuan asal'} = … ${tujuan || 'satuan tujuan'}`}>
        <input className="input" inputMode="decimal" value={nilai} onChange={(event) => setNilai(event.target.value)} placeholder="4" />
      </AdminField>

      <div className="grid grid-cols-2 gap-2">
        <AdminField label="Kecamatan (opsional)">
          <select
            className="input"
            value={kecamatan}
            onChange={(event) => {
              setKecamatan(event.target.value);
              setDesa('');
            }}
          >
            <option value="">Semua wilayah</option>
            {index.kecamatan.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </AdminField>
        <AdminField label="Desa (opsional)">
          <select className="input" value={desa} onChange={(event) => setDesa(event.target.value)} disabled={!kecamatan}>
            <option value="">Semua desa</option>
            {desaList.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </AdminField>
      </div>

      <AdminField label="Catatan (opsional)">
        <textarea className="input min-h-[60px]" value={catatan} onChange={(event) => setCatatan(event.target.value)} maxLength={300} />
      </AdminField>
      <AdminField label="Pengusul">
        <input className="input" value={pengusul} onChange={(event) => setPengusul(event.target.value)} maxLength={80} />
      </AdminField>

      {error && <AdminNotice tone="error">{error}</AdminNotice>}
      <button type="submit" className="btn-primary w-full text-xs" disabled={saving}>
        {saving ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {saving ? 'Menyimpan…' : 'Simpan konversi'}
      </button>
    </form>
  );
}

function EditKonversiForm({
  item,
  onClose,
  onSaved,
}: {
  item: Konversi;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { anggota } = useApp();
  const { showToast } = useToast();
  const index = useMemo(() => buildAnggotaIndex(anggota), [anggota]);
  const [asal, setAsal] = useState(item.satuan_asal);
  const [tujuan, setTujuan] = useState(item.satuan_tujuan);
  const [nilai, setNilai] = useState(String(item.nilai).replace('.', ','));
  const [kecamatan, setKecamatan] = useState(item.kecamatan ?? '');
  const [desa, setDesa] = useState(item.desa ?? '');
  const [catatan, setCatatan] = useState(item.catatan ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const desaList = kecamatan ? (index.desaByKecamatan[kecamatan] ?? []) : [];

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const nilaiNumber = parseAngka(nilai);
    if (!asal.trim() || !tujuan.trim()) return setError('Satuan asal dan tujuan wajib diisi.');
    if (nilaiNumber === null || nilaiNumber <= 0) return setError('Nilai harus lebih dari 0.');
    setSaving(true);
    try {
      const client = requireSupabase();
      const { error: updateError } = await client
        .from('konversi')
        .update({
          satuan_asal: asal.trim(),
          satuan_tujuan: tujuan.trim(),
          nilai: nilaiNumber,
          kecamatan: kecamatan || null,
          desa: desa || null,
          catatan: catatan.trim() || null,
        })
        .eq('id', item.id);
      if (updateError) throw updateError;
      showToast('Konversi diperbarui.', 'success');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui konversi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 sm:items-center">
      <form
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-xl dark:bg-slate-900"
        onSubmit={(event) => void save(event)}
      >
        <div className="mb-2 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Edit konversi</h3>
            <p className="text-[11px] text-slate-500">
              {item.nama_komoditas}
              {item.nama_kualitas ? ` — ${item.nama_kualitas}` : ''}
            </p>
          </div>
          <button type="button" className="btn-ghost min-h-0 p-1.5" onClick={onClose} aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <AdminField label="Satuan asal">
              <input className="input" value={asal} onChange={(event) => setAsal(event.target.value)} maxLength={30} />
            </AdminField>
            <AdminField label="Satuan tujuan">
              <input className="input" value={tujuan} onChange={(event) => setTujuan(event.target.value)} maxLength={30} />
            </AdminField>
          </div>
          <AdminField label="Nilai">
            <input className="input" inputMode="decimal" value={nilai} onChange={(event) => setNilai(event.target.value)} />
          </AdminField>
          <div className="grid grid-cols-2 gap-2">
            <AdminField label="Kecamatan">
              <input
                className="input"
                list="admin-kecamatan"
                value={kecamatan}
                onChange={(event) => {
                  setKecamatan(event.target.value);
                  setDesa('');
                }}
                placeholder="Semua wilayah"
              />
            </AdminField>
            <AdminField label="Desa">
              <input
                className="input"
                list="admin-desa"
                value={desa}
                onChange={(event) => setDesa(event.target.value)}
                placeholder="Semua desa"
              />
            </AdminField>
          </div>
          <datalist id="admin-kecamatan">
            {index.kecamatan.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <datalist id="admin-desa">
            {desaList.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <AdminField label="Catatan">
            <textarea className="input min-h-[60px]" value={catatan} onChange={(event) => setCatatan(event.target.value)} maxLength={300} />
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

export function AdminKonversi() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Konversi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'semua' | KonversiStatus>('menunggu');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Konversi | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchAllKonversi());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat konversi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const key = dupKey(item);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return new Set(
      [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key),
    );
  }, [items]);

  const counts = useMemo(
    () => ({
      semua: items.length,
      menunggu: items.filter((item) => item.status === 'menunggu').length,
      disetujui: items.filter((item) => item.status === 'disetujui').length,
      ditolak: items.filter((item) => item.status === 'ditolak').length,
    }),
    [items],
  );

  const filtered = useMemo(() => {
    const norm = query.trim().toUpperCase();
    return items.filter((item) => {
      if (filter !== 'semua' && item.status !== filter) return false;
      if (!norm) return true;
      return [item.nama_komoditas, item.nama_kualitas ?? '', item.pengusul, item.kecamatan ?? '', item.desa ?? '']
        .join(' ')
        .toUpperCase()
        .includes(norm);
    });
  }, [items, filter, query]);

  const updateStatus = async (item: Konversi, status: KonversiStatus, alasan: string | null) => {
    try {
      const client = requireSupabase();
      const { error: updateError } = await client
        .from('konversi')
        .update({ status, alasan_tolak: alasan })
        .eq('id', item.id);
      if (updateError) throw updateError;
      showToast(
        status === 'disetujui' ? 'Konversi disetujui.' : 'Konversi ditolak.',
        'success',
      );
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status.', 'error');
    }
  };

  const handleReject = (item: Konversi) => {
    const alasan = window.prompt('Alasan penolakan (boleh dikosongkan):', item.alasan_tolak ?? '');
    if (alasan === null) return;
    void updateStatus(item, 'ditolak', alasan.trim() || null);
  };

  const handleDelete = async (item: Konversi) => {
    if (!window.confirm(`Hapus konversi ${item.nama_komoditas} (${item.satuan_asal} → ${item.satuan_tujuan})?`)) {
      return;
    }
    try {
      const client = requireSupabase();
      const { error: deleteError } = await client.from('konversi').delete().eq('id', item.id);
      if (deleteError) throw deleteError;
      showToast('Konversi dihapus.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus konversi.', 'error');
    }
  };

  const tabList: { key: 'semua' | KonversiStatus; label: string }[] = [
    { key: 'menunggu', label: `Menunggu ${counts.menunggu}` },
    { key: 'disetujui', label: `Disetujui ${counts.disetujui}` },
    { key: 'ditolak', label: `Ditolak ${counts.ditolak}` },
    { key: 'semua', label: `Semua ${counts.semua}` },
  ];

  return (
    <div className="space-y-3">
      <AdminSection
        title="Kelola Konversi"
        description="Setujui, tolak, edit, atau hapus usulan konversi petugas."
        actions={
          <div className="flex gap-1">
            <button
              type="button"
              className="btn-secondary min-h-0 px-2 py-1.5 text-[11px]"
              onClick={() => void load()}
              disabled={loading}
            >
              {loading ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              className="btn-primary min-h-0 px-2 py-1.5 text-[11px]"
              onClick={() => setAdding((value) => !value)}
            >
              <Plus className="h-3.5 w-3.5" /> Tambah
            </button>
          </div>
        }
      >
        {adding && (
          <div className="mb-2">
            <TambahKonversiForm onSaved={() => void load()} onCancel={() => setAdding(false)} />
          </div>
        )}

        <div className="mb-2 flex gap-1 overflow-x-auto">
          {tabList.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                filter === tab.key
                  ? 'bg-brand-700 text-white dark:bg-brand-500 dark:text-slate-950'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          className="input mb-2"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter komoditas, wilayah, atau pengusul…"
        />

        {error && <AdminNotice tone="error">{error}</AdminNotice>}
        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState title="Tidak ada konversi" description="Tidak ada data pada filter ini." />
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map((item) => {
              const isDuplicate = duplicateKeys.has(dupKey(item));
              return (
                <div key={item.id} className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-700">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-snug">{item.nama_komoditas}</p>
                      {item.nama_kualitas && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.nama_kualitas}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <ProposalStatusBadge status={item.status} />
                      {isDuplicate && (
                        <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          Duplikat
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mono mt-1.5 rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-bold dark:bg-slate-800">
                    1 {item.satuan_asal} = {formatAngka(Number(item.nilai))} {item.satuan_tujuan}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                    {wilayahLabel(item.kecamatan, item.desa)} · {item.pengusul} ·{' '}
                    {formatTanggal(item.dibuat_pada)}
                  </p>
                  {item.catatan && (
                    <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                      {item.catatan}
                    </p>
                  )}
                  {item.alasan_tolak && (
                    <p className="mt-1 rounded-lg bg-red-50 px-2 py-1.5 text-[10px] text-red-700 dark:bg-red-900/30 dark:text-red-200">
                      Alasan: {item.alasan_tolak}
                    </p>
                  )}

                  <div className="mt-2 grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      className="btn-secondary min-h-0 px-1 py-1.5 text-[10px]"
                      onClick={() => void updateStatus(item, 'disetujui', null)}
                      disabled={item.status === 'disetujui'}
                    >
                      <Check className="h-3 w-3" /> Setuju
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-0 px-1 py-1.5 text-[10px]"
                      onClick={() => handleReject(item)}
                      disabled={item.status === 'ditolak'}
                    >
                      <X className="h-3 w-3" /> Tolak
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-0 px-1 py-1.5 text-[10px]"
                      onClick={() => setEditing(item)}
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-0 px-1 py-1.5 text-[10px] text-red-600 dark:text-red-300"
                      onClick={() => void handleDelete(item)}
                    >
                      <Trash2 className="h-3 w-3" /> Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminSection>

      {editing && (
        <EditKonversiForm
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
