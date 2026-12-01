/**
 * Pengingat berkala (offline). Jadwal disimpan sebagai data, bukan kode UI,
 * agar mudah ditambah — mis. tanggal 1 & 15 "Cek kuesioner BL", dan seterusnya.
 */

export interface JadwalNotifikasi {
  id: string;
  /** Tanggal dalam bulan saat pengingat muncul (1–31). */
  hari: number[];
  judul: string;
  deskripsi: string;
}

export const JADWAL_NOTIFIKASI: JadwalNotifikasi[] = [
  {
    id: 'kuesioner-bl',
    hari: [1, 15],
    judul: 'Cek kuesioner BL',
    deskripsi: 'Turun periksa kuesioner BL. Pastikan isian terbaru sudah diisi dan tersinkron.',
  },
];

const KEY_DIBACA = 'spkrt-notifikasi-dibaca';
const KEY_TAMPIL = 'spkrt-notifikasi-tampil';

function amanBaca(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function amanTulis(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // penyimpanan penuh/di-block — abaikan
  }
}

/** Kunci tanggal lokal "YYYY-MM-DD". */
export function kunciTanggal(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

type PetaDibaca = Record<string, string>;

function bacaDibaca(): PetaDibaca {
  const raw = amanBaca(KEY_DIBACA);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as PetaDibaca)
      : {};
  } catch {
    return {};
  }
}

function tulisDibaca(peta: PetaDibaca): void {
  amanTulis(KEY_DIBACA, JSON.stringify(peta));
}

/** Jadwal yang jatuh pada bulan/tanggal `date`. */
export function jadwalPada(date: Date = new Date()): JadwalNotifikasi[] {
  const tanggal = date.getDate();
  return JADWAL_NOTIFIKASI.filter((item) => item.hari.includes(tanggal));
}

/** Jadwal hari ini yang belum ditandai dibaca. */
export function belumDibaca(date: Date = new Date()): JadwalNotifikasi[] {
  const peta = bacaDibaca();
  const kunci = kunciTanggal(date);
  return jadwalPada(date).filter((item) => peta[item.id] !== kunci);
}

export function tandaiDibaca(id: string, date: Date = new Date()): void {
  const peta = bacaDibaca();
  peta[id] = kunciTanggal(date);
  tulisDibaca(peta);
}

export function tandaiSemuaDibaca(date: Date = new Date()): void {
  const peta = bacaDibaca();
  const kunci = kunciTanggal(date);
  for (const item of jadwalPada(date)) peta[item.id] = kunci;
  tulisDibaca(peta);
}

/** Tanggal pengingat berikutnya (hari ini atau setelahnya) untuk ditampilkan. */
export function jadwalBerikutnya(date: Date = new Date()): { jadwal: JadwalNotifikasi; tanggal: Date } | null {
  const semuaHari = [...new Set(JADWAL_NOTIFIKASI.flatMap((item) => item.hari))].sort((a, b) => a - b);
  if (!semuaHari.length) return null;

  const bulanIni = semuaHari.filter((hari) => hari >= date.getDate());
  let targetBulan = date.getMonth();
  let targetTahun = date.getFullYear();
  if (!bulanIni.length) {
    targetBulan += 1;
    if (targetBulan > 11) {
      targetBulan = 0;
      targetTahun += 1;
    }
  }
  const tanggal = bulanIni[0] ?? semuaHari[0];
  const jadwal =
    JADWAL_NOTIFIKASI.find((item) => item.hari.includes(tanggal)) ?? JADWAL_NOTIFIKASI[0];
  return { jadwal, tanggal: new Date(targetTahun, targetBulan, tanggal) };
}

export function dukungNotifikasiBrowser(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** Minta izin notifikasi browser. Nilai default: 'default'. */
export async function mintaIzinNotifikasi(): Promise<NotificationPermission | 'tidak-didukung'> {
  if (!dukungNotifikasiBrowser()) return 'tidak-didukung';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

/**
 * Tampilkan notifikasi browser untuk jadwal hari ini (sekali per hari per jadwal).
 * Dipanggil saat aplikasi dibuka; izin harus sudah 'granted'.
 */
export function tampilkanPengingatHarian(): void {
  if (!dukungNotifikasiBrowser() || Notification.permission !== 'granted') return;
  const tanggal = new Date();
  const kunci = kunciTanggal(tanggal);
  const petaTampil = amanBaca(KEY_TAMPIL);
  let sudahTampil: PetaDibaca = {};
  if (petaTampil) {
    try {
      const parsed: unknown = JSON.parse(petaTampil);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) sudahTampil = parsed as PetaDibaca;
    } catch {
      sudahTampil = {};
    }
  }

  for (const item of jadwalPada(tanggal)) {
    if (sudahTampil[item.id] === kunci) continue;
    try {
      new Notification(item.judul, {
        body: item.deskripsi,
        icon: '/logo.webp',
        tag: `spkrt-${item.id}`,
      });
    } catch {
      return;
    }
    sudahTampil[item.id] = kunci;
  }
  amanTulis(KEY_TAMPIL, JSON.stringify(sudahTampil));
}
