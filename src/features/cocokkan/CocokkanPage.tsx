import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Download,
  Eraser,
  FileSpreadsheet,
  Search,
  Sparkles,
  Star,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { splitItems } from '../../lib/match/split';
import { useMatcher } from '../../lib/match/useMatcher';
import type { MatchCandidate, MatchResult } from '../../lib/match/engine';
import type { MatchStatus } from '../../lib/match/config';
import { formatKodeLengkap } from '../../lib/master/code';
import { buildJalurKomoditas } from '../../lib/master/path';
import { statusLabel } from '../../lib/format';
import { exportPencocokanXlsx } from '../../lib/exportExcel';
import { copyText } from '../../lib/clipboard';
import { useCopy } from '../../lib/useCopy';
import { useToast } from '../../components/Toast';
import { EmptyState } from '../../components/EmptyState';
import { MatchStatusBadge, Spinner } from '../../components/StatusBadge';
import { cn } from '../../lib/utils';
import { FotoKuesioner } from './FotoKuesioner';

const CONTOH = 'beras 118 super, gula pasir. minyak goreng\nkaos zara; seng 2.5 kg';

function RecommendationRow({
  candidate,
  jalur,
  selected,
  onSelect,
}: {
  candidate: MatchCandidate;
  jalur: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const { favorit, toggleFavorit } = useApp();
  const { showToast } = useToast();
  const disimpan = favorit.some((item) => item.kode10 === candidate.full);

  const handleFavorit = () => {
    void toggleFavorit({
      kode10: candidate.full,
      kuaKode: candidate.kuaKode,
      kuaNama: candidate.kuaNama,
      komoditas: candidate.komNama,
    }).then((ditambahkan) => {
      showToast(ditambahkan ? 'Disimpan ke favorit.' : 'Dihapus dari favorit.', 'success');
    });
  };

  return (
    <div
      className={cn(
        'flex items-stretch gap-1 rounded-xl border transition-colors',
        selected
          ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/30'
          : 'border-slate-200 bg-white active:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:active:bg-slate-800',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="min-w-0 flex-1 px-3 py-2 text-left"
      >
        <span className="block text-xs font-bold leading-snug text-slate-800 dark:text-slate-100">
          {candidate.kuaNama}
        </span>
        <span className="block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {candidate.komNama}
        </span>
        {jalur && (
          <span className="mt-0.5 block break-words text-[10px] leading-snug text-slate-400 dark:text-slate-500">
            {jalur}
          </span>
        )}
      </button>
      <span className="flex shrink-0 flex-col items-end justify-center gap-0.5 px-1 py-1">
        <span className="mono block text-sm font-bold">{candidate.kuaKode}</span>
        <span className="mono block text-[10px] text-brand-700 dark:text-brand-300">
          {formatKodeLengkap(candidate.full)}
        </span>
      </span>
      <button
        type="button"
        onClick={handleFavorit}
        className="btn-ghost shrink-0 self-center rounded-lg p-2"
        aria-label={disimpan ? 'Hapus dari favorit' : 'Simpan ke favorit'}
        aria-pressed={disimpan}
        title={disimpan ? 'Hapus dari favorit' : 'Simpan ke favorit'}
      >
        <Star
          className={cn(
            'h-4 w-4',
            disimpan
              ? 'fill-brand-500 text-brand-600 dark:fill-brand-400 dark:text-brand-400'
              : 'text-slate-400',
          )}
        />
      </button>
    </div>
  );
}

function ResultCard({
  index,
  result,
  selected,
  salinLengkap,
  jalurMap,
  onSelect,
}: {
  index: number;
  result: MatchResult;
  selected: MatchCandidate | null;
  salinLengkap: boolean;
  jalurMap: Map<string, string>;
  onSelect: (candidate: MatchCandidate) => void;
}) {
  const { copy, copiedKey } = useCopy();
  const { favorit, toggleFavorit } = useApp();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const primary = selected ? (salinLengkap ? selected.full : selected.kuaKode) : '';
  const copied = copiedKey === selected?.full;
  const jalur = selected ? (jalurMap.get(selected.komKode) ?? '') : '';
  const disimpan = selected ? favorit.some((item) => item.kode10 === selected.full) : false;

  const handleCopy = () => {
    if (selected) void copy(primary, selected.full);
  };

  const handleFavorit = () => {
    if (!selected) return;
    void toggleFavorit({
      kode10: selected.full,
      kuaKode: selected.kuaKode,
      kuaNama: selected.kuaNama,
      komoditas: selected.komNama,
    }).then((ditambahkan) => {
      showToast(ditambahkan ? 'Disimpan ke favorit.' : 'Dihapus dari favorit.', 'success');
    });
  };

  const lainnya = result.recommendations.filter((item) => item.full !== selected?.full);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-start gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
        <span className="mono mt-0.5 shrink-0 text-xs font-bold text-slate-400">
          {String(index + 1).padStart(2, '0')}
        </span>
        <p className="min-w-0 flex-1 break-words text-sm font-semibold leading-snug">
          {result.input}
        </p>
        <MatchStatusBadge status={result.status} />
      </div>

      <div className="px-3 py-2.5">
        {selected ? (
          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-start gap-3 rounded-xl p-1 text-left active:bg-slate-50 dark:active:bg-slate-800"
            aria-label={`Salin kode ${primary}`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold leading-snug">{selected.kuaNama}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {selected.komNama}
                  </div>
                  {jalur && (
                    <div className="mt-0.5 break-words text-[10px] leading-snug text-slate-400 dark:text-slate-500">
                      {jalur}
                    </div>
                  )}
                </div>
                <span className="mono shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-sm font-bold dark:bg-slate-800">
                  {selected.kuaKode}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-brand-50 px-2 py-1 dark:bg-brand-900/25">
                <span className="mono select-all text-sm font-extrabold tracking-tight text-brand-900 dark:text-brand-100">
                  {formatKodeLengkap(selected.full)}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  <ClipboardCopy className="h-3 w-3" />
                  {copied ? 'Tersalin' : 'Salin'}
                </span>
              </div>
            </div>
          </button>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">Tidak ada rekomendasi.</p>
        )}

        {selected && (
          <button
            type="button"
            onClick={handleFavorit}
            className="btn-ghost mt-1 flex min-h-touch w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
            aria-pressed={disimpan}
            aria-label={disimpan ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          >
            <Star
              className={cn(
                'h-4 w-4',
                disimpan
                  ? 'fill-brand-500 text-brand-600 dark:fill-brand-400 dark:text-brand-400'
                  : 'text-slate-400',
              )}
            />
            {disimpan ? 'Tersimpan di favorit' : 'Simpan ke favorit'}
          </button>
        )}

        {result.alasan && !selected && (
          <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">{result.alasan}</p>
        )}

        {result.recommendations.length > 0 && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-xs font-semibold text-brand-700 active:bg-brand-50 dark:text-brand-300 dark:active:bg-brand-900/20"
              aria-expanded={open}
            >
              <span>
                {open ? 'Tutup rekomendasi' : `Lihat ${result.recommendations.length} rekomendasi`}
              </span>
              {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {open && (
              <div className="mt-1 flex flex-col gap-1.5">
                {result.recommendations.map((candidate) => (
                  <RecommendationRow
                    key={candidate.full}
                    candidate={candidate}
                    jalur={jalurMap.get(candidate.komKode) ?? ''}
                    selected={candidate.full === selected?.full}
                    onSelect={() => {
                      onSelect(candidate);
                      setOpen(false);
                    }}
                  />
                ))}
                {lainnya.length === 0 && (
                  <p className="px-1 text-[11px] text-slate-500">Hanya ini rekomendasi yang tersedia.</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CocokkanPage() {
  const { master, settings } = useApp();
  const { match, building, error: workerError } = useMatcher(master?.versi);
  const { showToast } = useToast();

  const [input, setInput] = useState('');
  const [results, setResults] = useState<MatchResult[]>([]);
  const [matching, setMatching] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'semua' | MatchStatus>('semua');
  const [overrides, setOverrides] = useState<Record<number, MatchCandidate>>({});

  const parsed = useMemo(() => splitItems(input), [input]);

  const jalurMap = useMemo(() => buildJalurKomoditas(master), [master]);

  const counts = useMemo(() => {
    const base = { cocok: 0, 'perlu-dicek': 0, 'tidak-cocok': 0 };
    for (const result of results) base[result.status] += 1;
    return base;
  }, [results]);

  const filtered = useMemo(
    () =>
      results
        .map((result, index) => ({ result, index }))
        .filter(({ result }) => filter === 'semua' || result.status === filter),
    [results, filter],
  );

  const selectedFor = (index: number, result: MatchResult): MatchCandidate | null =>
    overrides[index] ?? result.best;

  const handleMatch = async () => {
    const { items, truncated } = splitItems(input);
    if (!items.length) {
      showToast('Tempel atau ketik minimal satu item.', 'error');
      return;
    }
    if (truncated) showToast('Dibatasi 300 item per proses.', 'info');

    setMatching(true);
    setError(null);
    setResults([]);
    setOverrides({});
    setProgress({ done: 0, total: items.length });
    try {
      const matched = await match(items, (done, total) => setProgress({ done, total }));
      setResults(matched);
      showToast(`${matched.length} item selesai dicocokkan.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pencocokan gagal.');
    } finally {
      setMatching(false);
    }
  };

  const handleExport = async () => {
    if (!results.length) return;
    const rows = results.map((result, index) => {
      const selected = selectedFor(index, result);
      const other = result.recommendations
        .filter((candidate) => candidate.full !== selected?.full)
        .slice(0, 7)
        .map((candidate) => `${candidate.komNama} — ${candidate.kuaNama} (${candidate.kuaKode})`)
        .join('; ');
      return {
        no: index + 1,
        input: result.input,
        status: statusLabel(result.status),
        namaKomoditas: selected?.komNama ?? '',
        jalurKomoditas: selected ? (jalurMap.get(selected.komKode) ?? '') : '',
        namaKualitas: selected?.kuaNama ?? '',
        kodeKualitas: selected?.kuaKode ?? '',
        kodeLengkap: selected?.full ?? '',
        rekomendasi: other,
      };
    });
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    const filename = `pencocokan-spkrt-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
      now.getDate(),
    )}-${pad(now.getHours())}${pad(now.getMinutes())}.xlsx`;
    try {
      await exportPencocokanXlsx(rows, filename);
      showToast('File Excel dibuat.', 'success');
    } catch {
      showToast('Gagal membuat file Excel.', 'error');
    }
  };

  const handleCopyTsv = async () => {
    if (!results.length) return;
    const header = [
      'No',
      'Input',
      'Status',
      'Nama Komoditas',
      'Jalur Komoditas',
      'Nama Kualitas',
      'Kode Kualitas',
      'Kode Lengkap',
    ];
    const lines = [header.join('\t')];
    results.forEach((result, index) => {
      const selected = selectedFor(index, result);
      lines.push(
        [
          index + 1,
          result.input,
          statusLabel(result.status),
          selected?.komNama ?? '',
          selected ? (jalurMap.get(selected.komKode) ?? '') : '',
          selected?.kuaNama ?? '',
          selected?.kuaKode ?? '',
          selected?.full ?? '',
        ].join('\t'),
      );
    });
    const ok = await copyText(lines.join('\n'));
    showToast(ok ? 'Hasil disalin (siap tempel ke Excel).' : 'Gagal menyalin hasil.', ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="rounded-xl bg-brand-50 p-2 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <Wand2 className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-bold leading-tight">Cocokkan Massal</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tempel banyak nama, pisahkan dengan baris baru, koma, titik koma, atau titik.
          </p>
        </div>
      </div>

      <div className="card space-y-2 p-3">
        <FotoKuesioner
          onHasil={(teks) =>
            setInput((sebelumnya) => (sebelumnya.trim() ? `${sebelumnya.replace(/\s+$/, '')}\n${teks}` : teks))
          }
        />
        <textarea
          className="input min-h-[120px] resize-y"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={`Contoh:\n${CONTOH}`}
          aria-label="Daftar item yang akan dicocokkan"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {parsed.items.length} item terdeteksi
            {parsed.truncated && ' (dibatasi 300)'}
          </span>
          {input && (
            <button
              type="button"
              className="btn-ghost min-h-0 px-2 py-1 text-xs"
              onClick={() => {
                setInput('');
                setResults([]);
                setOverrides({});
              }}
            >
              <Eraser className="h-3.5 w-3.5" /> Bersihkan
            </button>
          )}
        </div>
        <button
          type="button"
          className="btn-primary w-full"
          onClick={() => void handleMatch()}
          disabled={matching || parsed.items.length === 0}
        >
          {matching ? <Spinner className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          {matching ? 'Mencocokkan…' : 'Cocokkan'}
        </button>
        {matching && (
          <div className="space-y-1">
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-brand-600 transition-[width]"
                style={{
                  width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
              {building
                ? 'Menyiapkan indeks pencarian…Tetap di halaman ini…'
                : `${progress.done} dari ${progress.total} item`}
            </p>
          </div>
        )}
        {(error || workerError) && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-900/30 dark:text-red-200">
            {error || workerError}
          </p>
        )}
      </div>

      {results.length > 0 && (
        <>
          <div className="card flex flex-wrap items-center gap-2 p-2.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Ringkasan
            </span>
            {(
              [
                ['semua', `Semua ${results.length}`],
                ['cocok', `Cocok ${counts.cocok}`],
                ['perlu-dicek', `Perlu dicek ${counts['perlu-dicek']}`],
                ['tidak-cocok', `Tidak cocok ${counts['tidak-cocok']}`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  filter === key
                    ? 'bg-brand-700 text-white dark:bg-brand-500 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary text-xs" onClick={() => void handleExport()}>
              <FileSpreadsheet className="h-4 w-4" /> Ekspor Excel
            </button>
            <button type="button" className="btn-secondary text-xs" onClick={() => void handleCopyTsv()}>
              <ClipboardCopy className="h-4 w-4" /> Salin hasil
            </button>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="Tidak ada item pada filter ini"
              description="Pilih filter lain untuk melihat hasil."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {filtered.map(({ result, index }) => (
                <ResultCard
                  key={`${index}-${result.input}`}
                  index={index}
                  result={result}
                  selected={selectedFor(index, result)}
                  salinLengkap={settings.salin === 'lengkap'}
                  jalurMap={jalurMap}
                  onSelect={(candidate) =>
                    setOverrides((current) => ({ ...current, [index]: candidate }))
                  }
                />
              ))}
            </div>
          )}
          <p className="pb-2 text-center text-[11px] text-slate-400">
            <Download className="mr-1 inline h-3 w-3" />
            Ekspor Excel bekerja offline setelah data master tersedia.
          </p>
        </>
      )}
    </div>
  );
}
