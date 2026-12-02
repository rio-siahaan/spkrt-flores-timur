import { describe, expect, it, vi } from 'vitest';
import { petunjukSupabase, ujiKoneksiSupabase } from '../lib/supabaseDiagnosa';

// Supabase dipalsukan: test tidak boleh mengirim permintaan ke server nyata.
vi.mock('../lib/supabase', () => ({
  supabase: null,
  supabaseConfigured: false,
  requireSupabase: () => {
    throw new Error('Supabase dinonaktifkan pada test.');
  },
  withTimeout: async <T,>(thenable: PromiseLike<T>) => thenable,
}));

describe('diagnostik Supabase', () => {
  it('RLS, tabel hilang, JWT, dan jaringan punya petunjuk perbaikan', () => {
    expect(petunjukSupabase('42501', 'new row violates row-level security')).toMatch(/RLS/);
    expect(petunjukSupabase('42P01', 'relation "public.konversi" does not exist')).toMatch(
      /schema\.sql/,
    );
    expect(petunjukSupabase('PGRST204', 'Could not find the column')).toMatch(/schema\.sql/);
    expect(petunjukSupabase('PGRST301', 'JWT expired')).toMatch(/VITE_SUPABASE_ANON_KEY/);
    expect(petunjukSupabase(null, 'TypeError: Failed to fetch')).toMatch(/jaringan/i);
  });

  it('kode tanpa petunjuk menghasilkan null', () => {
    expect(petunjukSupabase('00000', 'pesan biasa')).toBeNull();
  });

  it('ujiKoneksi tanpa konfigurasi menjelaskan env yang harus diisi', async () => {
    const hasil = await ujiKoneksiSupabase();
    expect(hasil.status).toBe('belum');
    expect(hasil.pesan).toMatch(/belum dikonfigurasi/i);
    expect(hasil.petunjuk).toMatch(/VITE_SUPABASE_URL/);
  });
});
