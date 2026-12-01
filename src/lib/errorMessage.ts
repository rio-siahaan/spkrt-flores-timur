/**
 * Ambil pesan error dari objek apa pun: `Error`, `PostgrestError` Supabase
 * (objek biasa dengan field `message`), atau objek tanpa pesan.
 *
 * Supabase mengembalikan `{ message, details, hint, code }` yang BUKAN
 * instanceof Error, jadi `err instanceof Error` saja akan menelan pesannya.
 */
export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return fallback;
}
