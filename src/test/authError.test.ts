import { describe, expect, it } from 'vitest';
import { pesanAuthError } from '../lib/authError';

describe('pesanAuthError (masuk admin)', () => {
  it('login email dinonaktifkan → petunjuk mengaktifkan Email provider', () => {
    const pesan = pesanAuthError({
      code: 'email_provider_disabled',
      message: 'Email logins are disabled',
    });
    expect(pesan).toMatch(/Authentication → Providers → Email/);
    expect(pesan).toMatch(/Enable sign in with email/);
  });

  it('kredensial salah tetap memakai pesan generik yang aman', () => {
    expect(pesanAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe(
      'Email atau kata sandi salah.',
    );
  });

  it('email belum dikonfirmasi & akun tidak ada punya petunjuk', () => {
    expect(pesanAuthError({ code: 'email_not_confirmed', message: 'Email not confirmed' })).toMatch(
      /Confirm email/,
    );
    expect(pesanAuthError({ code: 'user_not_found', message: 'User not found' })).toMatch(/Add user/);
  });

  it('kode tak dikenal tetap menampilkan pesan asli beserta kodenya', () => {
    const pesan = pesanAuthError({ code: 'ada_kode_baru', message: 'Terjadi kesalahan' });
    expect(pesan).toBe('Terjadi kesalahan (kode: ada_kode_baru)');
    expect(pesanAuthError(null)).toMatch(/Gagal masuk/);
  });
});
