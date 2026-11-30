const idNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 });
const idNumber2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatAngka(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (maxDecimals === 2) return idNumber2.format(value);
  if (maxDecimals === 4) return idNumber.format(value);
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: maxDecimals }).format(value);
}

/** Terima "0,25", "0.25", "1.000,5", atau "1000". */
export function parseAngka(input: string): number | null {
  const raw = (input ?? '').trim().replace(/\s/g, '');
  if (!raw) return null;
  const hasComma = raw.includes(',');
  const hasDot = raw.includes('.');
  let normalized = raw;
  if (hasComma && hasDot) {
    normalized = raw.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    normalized = raw.replace(',', '.');
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function formatTanggal(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const date = typeof value === 'number' ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatWaktuRelatif(timestamp: number | null): string {
  if (!timestamp) return 'Belum pernah';
  const diff = Date.now() - timestamp;
  if (diff < 60_000) return 'Baru saja';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} menit lalu`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} jam lalu`;
  return formatTanggal(timestamp);
}

export function statusLabel(status: 'cocok' | 'perlu-dicek' | 'tidak-cocok'): string {
  if (status === 'cocok') return 'Cocok';
  if (status === 'perlu-dicek') return 'Perlu dicek';
  return 'Tidak cocok';
}
