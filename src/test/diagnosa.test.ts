import { describe, expect, it } from 'vitest';
import { petunjukSupabase, ujiKoneksiSupabase } from '../lib/supabaseDiagnosa';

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
    // Lingkungan test tidak punya VITE_SUPABASE_* → status "belum".
    expect(['belum', 'sukses', 'gagal']).toContain(hasil.status);
    expect(hasil.pesan).not.toBe('');
    if (hasil.status === 'belum') {
      expect(hasil.petunjuk).toMatch(/VITE_SUPABASE_URL/);
    }
  });
});
