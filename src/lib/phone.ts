/** Normalisasi nomor HP Indonesia dan tautan WhatsApp. */
export function normalizePhone(input: string): { ok: boolean; value: string; reason?: string } {
  const raw = (input ?? '').trim();
  if (!raw) return { ok: false, value: '', reason: 'Nomor kosong.' };

  let digits = raw.replace(/\D/g, '');
  if (!digits) return { ok: false, value: '', reason: 'Nomor tidak mengandung angka.' };

  if (digits.startsWith('62')) {
    // sudah format internasional
  } else if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  } else {
    return { ok: false, value: digits, reason: 'Nomor harus diawali 0, 8, atau 62.' };
  }

  const setelah62 = digits.slice(2);
  if (setelah62.length < 9) {
    return {
      ok: false,
      value: digits,
      reason: 'Nomor terlalu pendek (kurang dari 9 digit setelah kode 62).',
    };
  }
  if (setelah62.length > 13) {
    return { ok: false, value: digits, reason: 'Nomor terlalu panjang (lebih dari 13 digit setelah 62).' };
  }

  return { ok: true, value: digits };
}

export function whatsappUrl(nomor62: string): string {
  return `https://wa.me/${nomor62}`;
}

export function whatsappDeepLink(nomor62: string): string {
  return `whatsapp://send?phone=${nomor62}`;
}
