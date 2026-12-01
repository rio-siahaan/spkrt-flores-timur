import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { errorMessage } from '../../lib/errorMessage';
import { getMeta, putAnggota, putMeta } from '../../lib/db';
import { downloadTemplateAnggota } from '../../lib/exportExcel';
import { parseAnggotaArrayBuffer, type AnggotaParseResult } from '../../lib/anggota';
import { formatTanggal } from '../../lib/format';
import { useToast } from '../../components/Toast';
import { Spinner } from '../../components/StatusBadge';
import { AdminNotice, AdminSection, AdminStat } from './AdminShared';
import { keepLatestVersions, publishJson, readMetaRow, setMeta, versiPublikasi } from './adminStorage';

export function AdminAnggota() {
  const { anggota, refreshLocal } = useApp();
  const { showToast } = useToast();
  const [result, setResult] = useState<AnggotaParseResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remote, setRemote] = useState<{ value: string; updated_at: string } | null>(null);

  useEffect(() => {
    readMetaRow('anggota_versi').then(setRemote).catch(() => setRemote(null));
  }, []);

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
      const parsed = await parseAnggotaArrayBuffer(buffer, () =>
        import('exceljs/dist/exceljs.min.js'),
      );
      setResult(parsed);
      showToast('File anggota berhasil dibaca.', 'success');
    } catch (err) {
      setError(errorMessage(err, 'Gagal membaca file Excel.'));
    } finally {
      setParsing(false);
    }
  };

  const handlePublish = async () => {
    if (!result) return;
    if (result.report.errors.length) {
      const contoh = result.report.errors.slice(0, 3).join(' · ');
      showToast(
        `${result.report.errors.length} baris belum valid — perbaiki dulu. ${contoh}`,
        'error',
      );
      return;
    }
    setPublishing(true);
    try {
      const versi = versiPublikasi();
      await publishJson(`data/anggota/anggota-${versi}.json`, result.rows);
      await setMeta('anggota_versi', versi);
      await keepLatestVersions('data/anggota', 'anggota-', 3);

      await putAnggota(result.rows);
      const meta = await getMeta();
      await putMeta({ ...meta, anggota_versi: versi });
      await refreshLocal();

      setRemote({ value: versi, updated_at: new Date().toISOString() });
      showToast('Data anggota baru diterbitkan.', 'success');
    } catch (err) {
      showToast(errorMessage(err, 'Gagal menerbitkan anggota.'), 'error');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-3">
      <AdminSection
        title="Data Anggota"
        description="Sheet Anggota: Kecamatan, Desa, SLS/RT, Nama & HP Pengawas, Nama & HP Petugas."
        actions={
          <button
            type="button"
            className="btn-secondary min-h-0 px-2 py-1.5 text-[11px]"
            onClick={() => void downloadTemplateAnggota()}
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
              Lokal: {anggota.length} baris SLS/RT
            </p>
          </div>

          <label className="btn-secondary w-full cursor-pointer text-xs">
            {parsing ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
            {parsing ? 'Membaca file…' : 'Pilih file Excel anggota'}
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
        <AdminSection title="Pratinjau & validasi">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            <AdminStat label="Kecamatan" value={result.report.counts.kecamatan} />
            <AdminStat label="Desa" value={result.report.counts.desa} />
            <AdminStat label="SLS/RT" value={result.report.counts.sls} />
            <AdminStat label="Pengawas" value={result.report.counts.pengawas} />
            <AdminStat label="Petugas" value={result.report.counts.petugas} />
          </div>

          {result.report.errors.length > 0 && (
            <div className="mt-2">
              <AdminNotice tone="error">
                <p className="font-bold">{result.report.errors.length} error — terbit dinonaktifkan.</p>
                <ul className="mt-1 list-inside list-disc space-y-0.5">
                  {result.report.errors.slice(0, 8).map((message, index) => (
                    <li key={index}>{message}</li>
                  ))}
                </ul>
              </AdminNotice>
            </div>
          )}

          {result.report.invalidPhones.length > 0 && (
            <div className="mt-2">
              <AdminNotice tone="warning">
                <p className="font-bold">
                  {result.report.invalidPhones.length} nomor HP tidak valid (tetap diterbitkan tanpa
                  tombol WhatsApp).
                </p>
                <ul className="mt-1 list-inside list-disc space-y-0.5">
                  {result.report.invalidPhones.slice(0, 6).map((item, index) => (
                    <li key={index}>
                      Baris {item.row}: {item.nama} — {item.nomor} ({item.alasan})
                    </li>
                  ))}
                </ul>
              </AdminNotice>
            </div>
          )}

          {result.report.warnings.length > 0 && (
            <div className="mt-2">
              <AdminNotice tone="warning">
                {result.report.warnings.length} peringatan. Contoh: {result.report.warnings[0]}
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
            {publishing ? 'Menerbitkan…' : `Terbitkan ${result.rows.length} baris`}
          </button>
          <p className="mt-1 text-[10px] text-slate-400">
            Menyimpan 3 versi terakhir. Nomor HP boleh dikosongkan (tersimpan kosong/null) dan bisa
            diisi kemudian dengan mengunggah file terbaru. Data berisi nama serta nomor telepon pada
            bucket publik.
          </p>
        </AdminSection>
      )}
    </div>
  );
}
