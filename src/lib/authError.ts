/**
 * Terjemahkan error autentikasi Supabase (GoTrue) pada halaman Masuk Admin
 * menjadi pesan berbahasa Indonesia yang bisa ditindaklanjuti.
 *
 * Tanpa ini, layar hanya menampilkan "Email atau kata sandi salah." sehingga
 * penyebab sebenarnya (mis. login email dinonaktifkan) tidak terlihat.
 */
export interface AuthErrorLike {
  /** Kode GoTrue, mis. `email_provider_disabled`. */
  code?: string;
  message?: string;
}

export function pesanAuthError(error: AuthErrorLike | null | undefined): string {
  const code = (error?.code ?? '').trim().toLowerCase();
  const pesan = (error?.message ?? '').trim();
  const pesanLow = pesan.toLowerCase();

  if (code === 'email_provider_disabled' || pesanLow.includes('email logins are disabled')) {
    return (
      'Login dengan email dinonaktifkan di Supabase. Aktifkan: Dashboard Supabase → ' +
      'Authentication → Providers → Email → aktifkan "Enable sign in with email" ' +
      '(Email provider), lalu coba lagi. "Enable sign ups" boleh tetap matikkan.'
    );
  }
  if (code === 'invalid_credentials' || pesanLow.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah.';
  }
  if (code === 'email_not_confirmed' || pesanLow.includes('email not confirmed')) {
    return (
      'Email admin belum dikonfirmasi. Buka Supabase → Authentication → Providers → Email, ' +
      'matikan "Confirm email", atau buka tautan konfirmasi yang dikirim ke email tersebut.'
    );
  }
  if (code === 'user_not_found' || pesanLow.includes('user not found')) {
    return (
      'Akun tidak ditemukan. Buat akun admin di Supabase → Authentication → Users → Add user ' +
      '(email + kata sandi, centang auto-confirm).'
    );
  }
  if (code === 'user_disabled') {
    return 'Akun admin dinonaktifkan. Aktifkan kembali di Supabase → Authentication → Users.';
  }
  if (
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit' ||
    pesanLow.includes('rate limit')
  ) {
    return 'Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.';
  }
  if (code === 'session_not_found' || code === 'session_expired') {
    return 'Sesi berakhir. Muat ulang halaman lalu masuk kembali.';
  }
  if (/fetch|network|load failed|failed to fetch/i.test(pesanLow)) {
    return 'Tidak dapat terhubung ke Supabase. Periksa koneksi internet lalu coba lagi.';
  }
  if (!pesan) return 'Gagal masuk. Coba lagi.';
  return code && code !== pesanLow ? `${pesan} (kode: ${code})` : pesan;
}
