export interface SplitResult {
  items: string[];
  truncated: boolean;
}

/**
 * Pisahkan input massal berdasarkan baris baru, koma, titik koma, dan titik.
 * Titik TIDAK memisah bila diapit angka (desimal/versi, mis. 2.5).
 */
export function splitItems(text: string, maxItems = 300): SplitResult {
  const raw: string[] = [];
  let buffer = '';

  const flush = () => {
    const value = buffer.trim();
    if (value) raw.push(value);
    buffer = '';
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n' || ch === '\r' || ch === ',' || ch === ';') {
      flush();
      continue;
    }
    if (ch === '.') {
      const prev = text[i - 1] ?? '';
      const next = text[i + 1] ?? '';
      const decimal = /\d/.test(prev) && /\d/.test(next);
      if (!decimal) {
        flush();
        continue;
      }
    }
    buffer += ch;
  }
  flush();

  return {
    items: raw.slice(0, maxItems),
    truncated: raw.length > maxItems,
  };
}
