import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { errorMessage } from '../../lib/errorMessage';
import { getMeta, putMaster, putMeta } from '../../lib/db';
import { downloadTemplateMaster } from '../../lib/exportExcel';
import {
  parseMasterArrayBuffer,
  reportSummary,
} from '../../lib/master/parseMasterExcel';
import type { MasterParseResult } from '../../lib/master/types';
import { formatTanggal } from '../../lib/format';
import { useToast } from '../../components/Toast';
import { Spinner } from '../../components/StatusBadge';
import { AdminNotice, AdminSection, AdminStat } from './AdminShared';
import { keepLatestVersions, publishJson, readMetaRow, setMeta, versiPublikasi } from './adminStorage';

export function AdminMaster() {
  const { master, refreshLocal } = useApp();
  const { showToast } = useToast();
  const [result, setResult] = useState<MasterParseResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remote, setRemote] = useState<{ value: string; updated_at: string } | null>(null);

  useEffect(() => {
    readMetaRow('master_versi').then(setRemote).catch(() => setRemote(null));
  }, []);

  const diff = useMemo(() => {
    if (!result) return null;
    const prevKom = new Set((master?.komoditas ?? []).map((item) => item.k));
    const nextKom = new Set(result.master.komoditas.map((item) => item.k));
    const prevKualitas = (master?.komoditas ?? []).reduce((total, item) => total + item.q.length, 0);
    const baru = result.master.komoditas.filter((item) => !prevKom.has(item.k)).length;
    const hilang = (master?.komoditas ?? []).filter((item) => !nextKom.has(item.k)).length;
    return {
      deltaKomoditas: result.report.counts.komoditas - prevKom.size,
      deltaKualitas: result.report.counts.kualitas - prevKualitas,
      baru,
      hilang,
    };
  }, [result, master]);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFileName(file.name);
    setParsing(true);
    setResult(null);
    setError(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseMasterArrayBuffer(
        buffer,
        () => import('exceljs/dist/exceljs.min.js'),
        { version: versiPublikasi() },
      );
      setResult(parsed);
      showToast('File berhasil dibaca.', 'success');
    } catch (err) {
      setError(errorMessage(err, 'Gagal membaca file Excel.'));
    } finally {
      setParsing(false);
    }
  };

  const handlePublish = async () => {
    if (!result) return;
    if (result.report.errors.length) {
      showToast('Perbaiki error terlebih dahulu.', 'error');
      return;
    }
    setPublishing(true);
    try {
      const versi = result.master.versi;
      await publishJson(`data/master/master-${versi}.json`, result.master);
      await setMeta('master_versi', versi);
      await keepLatestVersions('data/master', 'master-', 3);

      await putMaster(result.master);
      const meta = await getMeta();
      await putMeta({ ...meta, master_versi: versi });
      await refreshLocal();

      setRemote({ value: versi, updated_at: new Date().toISOString() });
      showToast('Master baru diterbitkan.', 'success');
    } catch (err) {
      showToast(errorMessage(err, 'Gagal menerbitkan master.'), 'error');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-3">
      <AdminSection
        title="Master Komoditas & Kualitas"
        description="Unggah file Excel format sheet Lengkap, periksa validasi, lalu terbitkan."
        actions={
          <button
            type="button"
            className="btn-secondary min-h-0 px-2 py-1.5 text-[11px]"
            onClick={() => void downloadTemplateMaster()}
          >
            <Download className="h-3.5 w-3.5" /> Template
          </button>
        }
      >
        <div className="space-y-2">
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
            <p className="font-semibold">Versi terbit saat ini</p>
            <p className="mono text-[11px] text-slate-600 dark:text-slate-300">
              {remote?.value || '—'}
            </p>
            <p className="text-[10px] text-slate-400">
              {remote?.updated_at ? formatTanggal(remote.updated_at) : 'Belum ada data terbit'}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">
              Lokal: {master?.komoditas.length ?? 0} komoditas ·{' '}
              {(master?.komoditas ?? []).reduce((total, item) => total + item.q.length, 0)} kualitas
            </p>
          </div>

          <label className="btn-secondary w-full cursor-pointer text-xs">
            {parsing ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
            {parsing ? 'Membaca file…' : 'Pilih file Excel master'}
            <input
              type="file"
              accept=".xlsx,.xlsm"
              className="hidden"
              onChange={(event) => void handleFile(event)}
              disabled={parsing}
            />
          </label>
          {fileName && (
            <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <FileSpreadsheet className="h-3.5 w-3.5" /> {fileName}
            </p>
          )}
          {error && <AdminNotice tone="error">{error}</AdminNotice>}
        </div>
      </AdminSection>

      {result && (
        <AdminSection
          title="Pratinjau & validasi"
          description={reportSummary(result.report)}
        >
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            <AdminStat label="Kelompok" value={result.report.counts.kelompok} />
            <AdminStat label="Subkelompok" value={result.report.counts.subkelompok} />
            <AdminStat label="Kelas" value={result.report.counts.kelas} />
            <AdminStat label="Komoditas" value={result.report.counts.komoditas} />
            <AdminStat label="Kualitas" value={result.report.counts.kualitas} />
          </div>

          {diff && (
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
              <div className="rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
                <p className="text-[10px] text-slate-400">Komoditas vs versi lokal</p>
                <p className="font-bold">
                  {diff.deltaKomoditas >= 0 ? '+' : ''}
                  {diff.deltaKomoditas}
                  <span className="ml-1 text-[10px] font-normal text-slate-400">
                    (+{diff.baru} baru, −{diff.hilang} hilang)
                  </span>
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
                <p className="text-[10px] text-slate-400">Kualitas vs versi lokal</p>
                <p className="font-bold">
                  {diff.deltaKualitas >= 0 ? '+' : ''}
                  {diff.deltaKualitas}
                </p>
              </div>
            </div>
          )}

          {result.report.errors.length > 0 && (
            <div className="mt-2">
              <AdminNotice tone="error">
                <p className="font-bold">{result.report.errors.length} error — terbit dinonaktifkan.</p>
                <ul className="mt-1 list-inside list-disc space-y-0.5">
                  {result.report.errors.slice(0, 8).map((issue, index) => (
                    <li key={index}>
                      {issue.row ? `Baris ${issue.row}: ` : ''}
                      {issue.message}
                    </li>
                  ))}
                </ul>
                {result.report.errors.length > 8 && (
                  <p className="mt-1">… dan {result.report.errors.length - 8} error lainnya.</p>
                )}
              </AdminNotice>
            </div>
          )}

          {result.report.duplicates.length > 0 && (
            <div className="mt-2">
              <AdminNotice tone="warning">
                <p className="font-bold">
                  {result.report.duplicates.length} kode lengkap duplikat (baris pertama dipakai).
                </p>
                <ul className="mt-1 list-inside list-disc space-y-0.5">
                  {result.report.duplicates.slice(0, 5).map((item) => (
                    <li key={item.code} className="mono text-[10px]">
                      {item.code} — {item.names.join(' / ')}
                    </li>
                  ))}
                </ul>
              </AdminNotice>
            </div>
          )}

          {result.report.commodityNameConflicts.length > 0 && (
            <div className="mt-2">
              <AdminNotice tone="warning">
                {result.report.commodityNameConflicts.length} kode komoditas memiliki lebih dari
                satu nama; nama pertama dipertahankan.
              </AdminNotice>
            </div>
          )}

          {result.report.warnings.length > 0 && (
            <div className="mt-2">
              <AdminNotice tone="warning">
                <p className="font-bold">{result.report.warnings.length} peringatan.</p>
                <ul className="mt-1 list-inside list-disc space-y-0.5">
                  {result.report.warnings.slice(0, 6).map((issue, index) => (
                    <li key={index}>
                      {issue.row ? `Baris ${issue.row}: ` : ''}
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </AdminNotice>
            </div>
          )}

          <button
            type="button"
            className="btn-primary mt-2 w-full text-xs"
            onClick={() => void handlePublish()}
            disabled={publishing || result.report.errors.length > 0}
          >
            {publishing ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
            {publishing ? 'Menerbitkan…' : `Terbitkan versi ${result.master.versi}`}
          </button>
          <p className="mt-1 text-[10px] text-slate-400">
            Menyimpan 3 versi terakhir di Storage. Petugas menerima versi baru saat online.
          </p>
        </AdminSection>
      )}
    </div>
  );
}
