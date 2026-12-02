import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

// Supabase dipalsukan: test tidak boleh mengirim apa pun ke server nyata.
vi.mock('../lib/supabase', () => ({
  supabase: null,
  supabaseConfigured: false,
  requireSupabase: () => {
    throw new Error('Supabase dinonaktifkan pada test.');
  },
  withTimeout: async <T,>(thenable: PromiseLike<T>) => thenable,
}));

import {
  deleteOutbox,
  getFavorit,
  getKonversi,
  getMyProposals,
  getOutbox,
  putFavorit,
  putKonversiList,
  putMyProposal,
  putOutbox,
  upsertKonversi,
} from '../lib/db';
import { enqueueProposal } from '../lib/outbox';

/**
 * Store IndexedDB (outbox, myProposals, konversi) dibuat TANPA keyPath —
 * kunci out-of-line tanpa generator. Semua put() karena itu wajib mengirim
 * kunci eksplisit. Dahulu tanpa kunci → "The object store uses out-of-line
 * keys and has no key generator and the key parameter was not provided",
 * sehingga usulan konversi gagal disimpan (dan tidak ada log Supabase/Vercel).
 */
describe('penyimpanan lokal (IndexedDB)', () => {
  it('putOutbox menyimpan usulan yang masuk ke outbox', async () => {
    const id = 'outbox-test-1';
    await putOutbox({
      id,
      createdAt: Date.now(),
      payload: {
        kode_komoditas: '0111001',
        kode_kualitas: null,
        nama_komoditas: 'Beras',
        nama_kualitas: null,
        satuan_asal: 'kg',
        satuan_tujuan: 'gantang',
        nilai: 4,
        kecamatan: null,
        desa: null,
        catatan: null,
        pengusul: 'Petugas',
      },
    });

    const items = await getOutbox();
    expect(items.some((item) => item.id === id)).toBe(true);
    await deleteOutbox(id);
    expect((await getOutbox()).some((item) => item.id === id)).toBe(false);
  });

  it('enqueueProposal menaruh usulan di outbox (tanpa Supabase)', async () => {
    const result = await enqueueProposal({
      kode_komoditas: '0111002',
      kode_kualitas: null,
      nama_komoditas: 'Jagung',
      nama_kualitas: null,
      satuan_asal: 'kg',
      satuan_tujuan: 'gantang',
      nilai: 2,
      kecamatan: 'Tidor',
      desa: null,
      catatan: null,
      pengusul: 'Petugas',
    });

    expect(result.error).toBeUndefined();
    expect(result.queued).toBe(true);
    const items = await getOutbox();
    expect(items.some((item) => item.id === result.id)).toBe(true);
    await deleteOutbox(result.id);
  });

  it('putMyProposal menyimpan dan memperbarui usulan (tanpa duplikat)', async () => {
    const id = 'my-proposal-1';
    await putMyProposal({
      id,
      kode_komoditas: '0111001',
      kode_kualitas: null,
      nama_komoditas: 'Beras',
      nama_kualitas: null,
      satuan_asal: 'kg',
      satuan_tujuan: 'gantang',
      nilai: 4,
      kecamatan: null,
      desa: null,
      catatan: null,
      pengusul: 'Petugas',
      status: 'menunggu',
      alasan_tolak: null,
      dibuat_pada: new Date().toISOString(),
      diperbarui_pada: new Date().toISOString(),
      pending: false,
    });
    await putMyProposal({
      id,
      kode_komoditas: '0111001',
      kode_kualitas: null,
      nama_komoditas: 'Beras',
      nama_kualitas: null,
      satuan_asal: 'kg',
      satuan_tujuan: 'gantang',
      nilai: 4,
      kecamatan: null,
      desa: null,
      catatan: null,
      pengusul: 'Petugas',
      status: 'disetujui',
      alasan_tolak: null,
      dibuat_pada: new Date().toISOString(),
      diperbarui_pada: new Date().toISOString(),
      pending: false,
    });

    const semua = await getMyProposals();
    const baris = semua.filter((item) => item.id === id);
    expect(baris).toHaveLength(1);
    expect(baris[0].status).toBe('disetujui');
  });

  it('konversi lokal bisa ditulis, diperbarui, dan dibersihkan', async () => {
    const konversi = {
      id: 'konv-test-1',
      kode_komoditas: '0111001',
      kode_kualitas: null,
      nama_komoditas: 'Beras',
      nama_kualitas: null,
      satuan_asal: 'kg',
      satuan_tujuan: 'gantang',
      nilai: 4,
      kecamatan: null,
      desa: null,
      catatan: null,
      pengusul: 'Petugas',
      status: 'disetujui' as const,
      alasan_tolak: null,
      dibuat_pada: new Date().toISOString(),
      diperbarui_pada: new Date().toISOString(),
    };

    await putKonversiList([konversi]);
    expect(await getKonversi()).toHaveLength(1);

    await upsertKonversi({ ...konversi, nilai: 5 });
    const [pertama] = await getKonversi();
    expect(pertama.nilai).toBe(5);

    await putKonversiList([]);
    expect(await getKonversi()).toHaveLength(0);
  });

  it('favorit tetap tersimpan dengan kunci kode10', async () => {
    const kode10 = '0111001006';
    await putFavorit({
      kode10,
      kuaKode: '006',
      kuaNama: 'Beras 118 super',
      komoditas: 'Beras',
      ditambahkan: Date.now(),
    });
    expect((await getFavorit()).some((item) => item.kode10 === kode10)).toBe(true);
  });
});
