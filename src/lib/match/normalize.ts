import sinonim from './sinonim.json';

const SINONIM = sinonim as Record<string, string>;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Normalisasi teks: huruf besar, hapus diakritik, tanda baca → spasi,
 * `&` → DAN, sinonim, rapikan spasi.
 */
export function normalize(input: string): string {
  if (!input) return '';
  let text = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  text = text.replace(/&/g, ' DAN ');
  text = text.replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();

  for (const [from, to] of Object.entries(SINONIM)) {
    if (from === to) continue;
    text = text.replace(new RegExp(`\\b${escapeRegExp(from)}\\b`, 'g'), to);
  }

  return text.replace(/\s+/g, ' ').trim();
}

export function tokenize(normalized: string): string[] {
  return normalized.split(' ').filter(Boolean);
}
