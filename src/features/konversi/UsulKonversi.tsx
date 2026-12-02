import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, PlugZap, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { buildAnggotaIndex } from '../../lib/anggota';
import { findDuplicateKonversi, wilayahLabel } from '../../lib/convert';
import { formatAngka, parseAngka } from '../../lib/format';
import { enqueueProposal } from '../../lib/outbox';
import { errorMessage } from '../../lib/errorMessage';
import { supabaseConfigured } from '../../lib/supabase';
import { ujiKoneksiSupabase, type HasilUji } from '../../lib/supabaseDiagnosa';
import type { Komoditas } from '../../lib/master/types';
import { useToast } from '../../components/Toast';
import { CommodityPicker } from './CommodityPicker';

export function UsulKonversi() {
  const { master, anggota, konversi, settings, saveSettings, online } = useApp();
  const { showToast } = useToast();

  const [komoditas, setKomoditas] = useState<Komoditas | null>(null);
  const [tingkat, setTingkat] = useState<'komoditas' | 'kualitas'>('komoditas');
  const [qualityKode, setQualityKode] = useState('');
  const [satuanAsal, setSatuanAsal] = useState('');
  const [satuanTujuan, setSatuanTujuan] = useState('');
  const [nilai, setNilai] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [desa, setDesa] = useState('');
  const [catatan, setCatatan] = useState('');
  const [pengusul, setPengusul] = useState(settings.namaPengusul);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uji, setUji] = useState<HasilUji | null>(null);
  const [menguji, setMenguji] = useState(false);

  const handleUjiKoneksi = async () => {
    setMenguji(true);
    try {
      setUji(await ujiKoneksiSupabase());
    } finally {
      setMenguji(false);
    }
  };

  useEffect(() => {
    if (!pengusul && settings.namaPengusul) setPengusul(settings.namaPengusul);
  }, [settings.namaPengusul, pengusul]);

  const anggotaIndex = useMemo(() => buildAnggotaIndex(anggota), [anggota]);
  const desaList = kecamatan ? (anggotaIndex.desaByKecamatan[kecamatan] ?? []) : [];

  const quality =
    komoditas?.q.find((item) => item[0] === qualityKode) ?? komoditas?.q[0] ?? null;

  const nilaiNumber = parseAngka(nilai);

  const duplicate = useMemo(() => {
    if (!komoditas || !satuanAsal.trim() || !satuanTujuan.trim() || nilaiNumber === null) {
      return undefined;
    }
    return findDuplicateKonversi(konversi, {
      kode_komoditas: komoditas.k,
      satuan_asal: satuanAsal,
      satuan_tujuan: satuanTujuan,
      kecamatan: kecamatan || null,
      desa: desa || null,
    });
  }, [komoditas, satuanAsal, satuanTujuan, nilaiNumber, kecamatan, desa, konversi]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!komoditas) {
      setError('Pilih komoditas terlebih dahulu.');
      return;
    }
    if (tingkat === 'kualitas' && !quality) {
      setError('Pilih kualitas yang diusulkan.');
      return;
    }
    if (!satuanAsal.trim() || !satuanTujuan.trim()) {
      setError('Satuan asal dan satuan tujuan wajib diisi.');
      return;
    }
    if (satuanAsal.trim().length > 30 || satuanTujuan.trim().length > 30) {
      setError('Nama satuan maksimal 30 karakter.');
      return;
    }
    if (nilaiNumber === null || nilaiNumber <= 0) {
      setError('Nilai konversi harus berupa angka lebih dari 0.');
      return;
    }
    if (pengusul.trim().length < 2 || pengusul.trim().length > 80) {
      setError('Nama pengusul wajib diisi (2–80 karakter).');
      return;
    }
    if (catatan.length > 300) {
      setError('Catatan maksimal 300 karakter.');
      return;
    }

    setSaving(true);
    try {
      await saveSettings({ namaPengusul: pengusul.trim() });
      const result = await enqueueProposal({
        kode_komoditas: komoditas.k,
        kode_kualitas: tingkat === 'kualitas' && quality ? `${komoditas.k}${quality[0]}` : null,
        nama_komoditas: komoditas.n,
        nama_kualitas: tingkat === 'kualitas' && quality ? quality[1] : null,
        satuan_asal: satuanAsal.trim(),
        satuan_tujuan: satuanTujuan.trim(),
        nilai: nilaiNumber,
        kecamatan: kecamatan || null,
        desa: desa || null,
        catatan: catatan.trim() || null,
        pengusul: pengusul.trim(),
      });

      if (result.error) {
        showToast(`Usulan gagal dikirim: ${result.error}`, 'error');
      } else if (result.queued) {
        showToast(
          supabaseConfigured
            ? 'Usulan tersimpan. Akan dikirim saat online.'
            : 'Usulan tersimpan di perangkat, tetapi Supabase belum dikonfigurasi — tidak akan terkirim sampai VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY diisi lalu build ulang.',
          supabaseConfigured ? 'success' : 'info',
        );
      } else {
        showToast('Usulan terkirim dan menunggu persetujuan admin.', 'success');
      }
      setNilai('');
      setCatatan('');
    } catch (err) {
      // Kegagalan lokal (IndexedDB dsb.) tidak tercatat di Supabase/Vercel —
      // tampilkan penyebab sebenarnya, jangan pesan generik.
      const detail = errorMessage(err, 'Usulan gagal disimpan di perangkat. Coba lagi.');
      console.error('[SPKRT] Gagal menyimpan usulan', err);
      setError(detail);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
      <div className="card space-y-3 p-3">
        <CommodityPicker value={komoditas} onChange={setKomoditas} />

        <div>
          <span className="label">Tingkat usulan</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTingkat('komoditas')}
              className={
                tingkat === 'komoditas'
                  ? 'rounded-xl border border-brand-500 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800 dark:border-brand-400 dark:bg-brand-900/30 dark:text-brand-200'
                  : 'rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }
            >
              Seluruh komoditas
            </button>
            <button
              type="button"
              onClick={() => setTingkat('kualitas')}
              className={
                tingkat === 'kualitas'
                  ? 'rounded-xl border border-brand-500 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800 dark:border-brand-400 dark:bg-brand-900/30 dark:text-brand-200'
                  : 'rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }
            >
              Kualitas tertentu
            </button>
          </div>
        </div>

        {tingkat === 'kualitas' && komoditas && (
          <div>
            <label className="label" htmlFor="pilih-kualitas">
              Kualitas
            </label>
            <select
              id="pilih-kualitas"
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
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="satuan-asal-usul">
              Satuan asal
            </label>
            <input
              id="satuan-asal-usul"
              className="input"
              value={satuanAsal}
              onChange={(event) => setSatuanAsal(event.target.value)}
              placeholder="mis. kg"
              maxLength={30}
            />
          </div>
          <div>
            <label className="label" htmlFor="satuan-tujuan-usul">
              Satuan tujuan
            </label>
            <input
              id="satuan-tujuan-usul"
              className="input"
              value={satuanTujuan}
              onChange={(event) => setSatuanTujuan(event.target.value)}
              placeholder="mis. mug"
              maxLength={30}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="nilai-usul">
            Nilai
          </label>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs text-slate-500">
              1 {satuanAsal.trim() || 'satuan asal'} =
            </span>
            <input
              id="nilai-usul"
              className="input"
              inputMode="decimal"
              value={nilai}
              onChange={(event) => setNilai(event.target.value)}
              placeholder="mis. 4"
            />
            <span className="shrink-0 text-xs text-slate-500">
              {satuanTujuan.trim() || 'satuan tujuan'}
            </span>
          </div>
          {nilaiNumber !== null && nilaiNumber > 0 && satuanAsal && satuanTujuan && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Bolak-balik: 1 {satuanTujuan} = {formatAngka(1 / nilaiNumber)} {satuanAsal}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="kecamatan-usul">
              Kecamatan (opsional)
            </label>
            <select
              id="kecamatan-usul"
              className="input"
              value={kecamatan}
              onChange={(event) => {
                setKecamatan(event.target.value);
                setDesa('');
              }}
            >
              <option value="">Semua wilayah</option>
              {anggotaIndex.kecamatan.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="desa-usul">
              Desa (opsional)
            </label>
            <select
              id="desa-usul"
              className="input"
              value={desa}
              onChange={(event) => setDesa(event.target.value)}
              disabled={!kecamatan}
            >
              <option value="">Semua desa</option>
              {desaList.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {wilayahLabel(kecamatan || null, desa || null)}
        </p>

        <div>
          <label className="label" htmlFor="catatan-usul">
            Catatan (opsional)
          </label>
          <textarea
            id="catatan-usul"
            className="input min-h-[70px] resize-y"
            value={catatan}
            onChange={(event) => setCatatan(event.target.value)}
            maxLength={300}
            placeholder="mis. mug yang dipakai ukuran sedang"
          />
          <p className="mt-0.5 text-right text-[11px] text-slate-400">{catatan.length}/300</p>
        </div>

        <div>
          <label className="label" htmlFor="pengusul">
            Nama pengusul
          </label>
          <input
            id="pengusul"
            className="input"
            value={pengusul}
            onChange={(event) => setPengusul(event.target.value)}
            maxLength={80}
            placeholder="Nama Anda"
          />
        </div>

        {duplicate && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Kombinasi serupa sudah ada: 1 {duplicate.satuan_asal} ={' '}
              {formatAngka(Number(duplicate.nilai))} {duplicate.satuan_tujuan} (
              {wilayahLabel(duplicate.kecamatan, duplicate.desa)}). Anda tetap bisa mengusulkan.
            </span>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-900/30 dark:text-red-200">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary w-full" disabled={saving}>
          <Send className="h-4 w-4" />
          {saving ? 'Menyimpan…' : 'Kirim usulan'}
        </button>
      </div>

      {/* Diagnostik: membantu mencari tahu kenapa usulan gagal padahal
          tidak ada log di Supabase/Vercel. */}
      <div className="card space-y-2 p-3">
        <div className="flex items-center gap-2">
          <PlugZap className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          <p className="text-sm font-bold">Diagnostik pengiriman</p>
        </div>
        <ul className="space-y-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          <li>
            Supabase:{' '}
            {supabaseConfigured ? (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                terkonfigurasi
              </span>
            ) : (
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                belum dikonfigurasi (VITE_SUPABASE_URL &amp; VITE_SUPABASE_ANON_KEY)
              </span>
            )}
          </li>
          <li>
            Jaringan:{' '}
            <span
              className={
                online
                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                  : 'font-semibold text-amber-700 dark:text-amber-300'
              }
            >
              {online ? 'online' : 'offline'}
            </span>
            {' · '}
            Penyimpanan lokal: <span className="font-semibold">IndexedDB</span>
          </li>
        </ul>

        <button
          type="button"
          className="btn-secondary w-full text-xs"
          onClick={() => void handleUjiKoneksi()}
          disabled={menguji}
        >
          <PlugZap className="h-4 w-4" />
          {menguji ? 'Menguji…' : 'Uji koneksi ke Supabase'}
        </button>

        {uji && (
          <div
            className={
              uji.status === 'sukses'
                ? 'rounded-xl bg-emerald-50 px-3 py-2 text-[11px] leading-relaxed text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200'
                : 'rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:bg-amber-900/30 dark:text-amber-200'
            }
          >
            <p className="font-semibold">{uji.pesan}</p>
            {uji.kode && (
              <p className="mono mt-0.5 text-[10px] opacity-80">Kode: {uji.kode}</p>
            )}
            {uji.petunjuk && <p className="mt-1">{uji.petunjuk}</p>}
          </div>
        )}
      </div>

      <p className="text-center text-xs text-slate-500 dark:text-slate-400">
        Pantau status usulan di{' '}
        <Link to="/konversi/usulan-saya" className="link">
          Usulan saya
        </Link>
        .
      </p>

      {master && (
        <p className="pb-2 text-center text-[11px] text-slate-400">
          Usulan akan diperiksa admin sebelum tampil untuk semua petugas.
        </p>
      )}
    </form>
  );
}
