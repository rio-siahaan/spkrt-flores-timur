import { useMemo, useState } from 'react';
import { ArrowLeftRight, Calculator, MapPin, StickyNote } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Komoditas } from '../../lib/master/types';
import type { Konversi } from '../../lib/types';
import {
  konversiUntukKomoditas,
  reverseNilai,
  sortKonversi,
  wilayahLabel,
} from '../../lib/convert';
import { formatAngka, parseAngka } from '../../lib/format';
import { EmptyState } from '../../components/EmptyState';
import { CommodityPicker } from './CommodityPicker';

function Kartu({
  item,
  wilayahSaya,
}: {
  item: Konversi;
  wilayahSaya: boolean;
}) {
  const [balik, setBalik] = useState(false);
  const [jumlah, setJumlah] = useState('1');
  const nilai = Number(item.nilai);
  const hasilNilai = balik ? reverseNilai(nilai) : nilai;
  const asal = balik ? item.satuan_tujuan : item.satuan_asal;
  const tujuan = balik ? item.satuan_asal : item.satuan_tujuan;
  const amount = parseAngka(jumlah);
  const hasil = amount === null ? null : amount * hasilNilai;

  return (
    <div className="card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold leading-snug">{item.nama_komoditas}</p>
          {item.nama_kualitas && (
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {item.nama_kualitas}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="chip bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {item.kode_kualitas ? 'Kualitas tertentu' : 'Seluruh komoditas'}
            </span>
            {wilayahSaya && (
              <span className="chip bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                Wilayah saya
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-touch min-w-touch shrink-0 rounded-xl p-2"
          onClick={() => setBalik((value) => !value)}
          aria-label="Balik arah konversi"
          title="Balik arah"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 rounded-xl bg-brand-50 px-3 py-2.5 text-center dark:bg-brand-900/30">
        <p className="mono text-lg font-bold text-brand-800 dark:text-brand-200">
          1 {asal} = {formatAngka(hasilNilai)} {tujuan}
        </p>
      </div>

      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <MapPin className="h-3.5 w-3.5 shrink-0" />
        {wilayahLabel(item.kecamatan, item.desa)}
      </div>
      {item.catatan && (
        <div className="mt-1 flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{item.catatan}</span>
        </div>
      )}

      <div className="mt-3 rounded-xl border border-slate-200 p-2.5 dark:border-slate-700">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <Calculator className="h-3.5 w-3.5" /> Kalkulator mini
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <input
            className="input min-h-touch w-24 px-2 py-1.5 text-right"
            inputMode="decimal"
            value={jumlah}
            onChange={(event) => setJumlah(event.target.value)}
            aria-label={`Jumlah dalam ${asal}`}
          />
          <span className="text-xs font-semibold">{asal}</span>
          <span className="text-slate-400">=</span>
          <span className="min-w-0 flex-1 text-right">
            <span className="mono text-base font-bold text-brand-700 dark:text-brand-300">
              {hasil === null ? '—' : formatAngka(hasil)}
            </span>{' '}
            <span className="text-xs font-semibold">{tujuan}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function KartuKonversi({
  onPropose,
}: {
  onPropose: () => void;
}) {
  const { master, konversi, settings } = useApp();
  const [komoditas, setKomoditas] = useState<Komoditas | null>(null);

  const cards = useMemo(() => {
    if (!komoditas) return [];
    return sortKonversi(konversiUntukKomoditas(konversi, komoditas.k), settings);
  }, [komoditas, konversi, settings]);

  return (
    <div className="space-y-3">
      <CommodityPicker value={komoditas} onChange={setKomoditas} label="Cari komoditas" />

      {!komoditas ? (
        <EmptyState
          icon={Calculator}
          title="Pilih komoditas"
          description="Kartu konversi satuan lokal akan muncul setelah komoditas dipilih."
        />
      ) : cards.length === 0 ? (
        <EmptyState
          icon={Calculator}
          title="Belum ada konversi disetujui"
          description={`Belum ada konversi untuk ${komoditas.n}. Anda bisa mengusulkan konversi baru.`}
        >
          <button type="button" className="btn-primary" onClick={onPropose}>
            Usulkan konversi
          </button>
        </EmptyState>
      ) : (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {cards.length} kartu konversi untuk {komoditas.n}. Wilayah Anda didahulukan.
          </p>
          <div className="flex flex-col gap-2">
            {cards.map((item) => (
              <Kartu
                key={item.id}
                item={item}
                wilayahSaya={
                  Boolean(settings.kecamatan) &&
                  ((Boolean(item.desa) &&
                    item.desa === settings.desa &&
                    item.kecamatan === settings.kecamatan) ||
                    (!item.desa && item.kecamatan === settings.kecamatan))
                }
              />
            ))}
          </div>
        </>
      )}
      {master && (
        <p className="text-center text-[11px] text-slate-400">
          Data konversi berasal dari usulan petugas yang telah disetujui admin.
        </p>
      )}
    </div>
  );
}
