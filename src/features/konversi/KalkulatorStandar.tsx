import { useMemo, useState } from 'react';
import { ArrowLeftRight, Calculator } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { convertStandard } from '../../lib/convert';
import { formatAngka, parseAngka } from '../../lib/format';
import { EmptyState } from '../../components/EmptyState';

export function KalkulatorStandar() {
  const { satuan } = useApp();
  const [kategori, setKategori] = useState('');
  const [asal, setAsal] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [jumlah, setJumlah] = useState('1');

  const kategoriList = useMemo(() => {
    return [...new Set(satuan.map((item) => item.kategori))].sort((a, b) => a.localeCompare(b, 'id'));
  }, [satuan]);

  const kategoriAktif = kategoriList.includes(kategori) ? kategori : (kategoriList[0] ?? '');

  const units = useMemo(
    () =>
      satuan
        .filter((item) => item.kategori === kategoriAktif)
        .sort((a, b) => a.urutan - b.urutan || a.satuan.localeCompare(b.satuan, 'id')),
    [satuan, kategoriAktif],
  );

  const asalSatuan = units.find((item) => item.satuan === asal) ?? units[0];
  const tujuanSatuan =
    units.find((item) => item.satuan === tujuan && item.satuan !== asalSatuan?.satuan) ??
    units.find((item) => item.satuan !== asalSatuan?.satuan) ??
    units[0];

  const amount = parseAngka(jumlah);
  const hasil =
    amount !== null && asalSatuan && tujuanSatuan
      ? convertStandard(amount, asalSatuan, tujuanSatuan)
      : null;

  const tukar = () => {
    if (!asalSatuan || !tujuanSatuan) return;
    setAsal(tujuanSatuan.satuan);
    setTujuan(asalSatuan.satuan);
  };

  if (satuan.length === 0) {
    return (
      <EmptyState
        icon={Calculator}
        title="Satuan standar belum tersedia"
        description="Hubungkan internet sekali agar daftar satuan standar terunduh dari server."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="card space-y-3 p-3">
        <div>
          <span className="label">Kategori</span>
          <div className="flex flex-wrap gap-1.5">
            {kategoriList.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setKategori(item);
                  setAsal('');
                  setTujuan('');
                }}
                className={
                  item === kategoriAktif
                    ? 'rounded-full bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white dark:bg-brand-500 dark:text-slate-950'
                    : 'rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div>
            <label className="label" htmlFor="satuan-asal">
              Dari
            </label>
            <select
              id="satuan-asal"
              className="input"
              value={asalSatuan?.satuan ?? ''}
              onChange={(event) => setAsal(event.target.value)}
            >
              {units.map((item) => (
                <option key={item.satuan} value={item.satuan}>
                  {item.satuan}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn-secondary mb-0.5 min-h-touch min-w-touch rounded-xl p-2"
            onClick={tukar}
            aria-label="Tukar satuan"
            title="Tukar satuan"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
          <div>
            <label className="label" htmlFor="satuan-tujuan">
              Ke
            </label>
            <select
              id="satuan-tujuan"
              className="input"
              value={tujuanSatuan?.satuan ?? ''}
              onChange={(event) => setTujuan(event.target.value)}
            >
              {units.map((item) => (
                <option key={item.satuan} value={item.satuan}>
                  {item.satuan}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="jumlah-standar">
            Jumlah
          </label>
          <input
            id="jumlah-standar"
            className="input"
            inputMode="decimal"
            value={jumlah}
            onChange={(event) => setJumlah(event.target.value)}
          />
        </div>

        <div className="rounded-xl bg-brand-50 px-3 py-3 text-center dark:bg-brand-900/30">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">
            Hasil
          </p>
          <p className="mono mt-0.5 text-2xl font-bold text-brand-800 dark:text-brand-200">
            {hasil === null ? '—' : formatAngka(hasil)}{' '}
            <span className="text-sm">{tujuanSatuan?.satuan}</span>
          </p>
          {amount !== null && asalSatuan && tujuanSatuan && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {formatAngka(amount)} {asalSatuan.satuan} × {formatAngka(asalSatuan.faktor)} ÷{' '}
              {formatAngka(tujuanSatuan.faktor)} {tujuanSatuan.satuan}
            </p>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400">
        Faktor = nilai 1 satuan dalam satuan dasar kategori (mis. kg = 1, gram = 0,001).
      </p>
    </div>
  );
}
