import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  clearDataCache,
  deleteFavorit,
  ensureSeedMaster,
  getAnggota,
  getFavorit,
  getKonversi,
  getMaster,
  getMeta,
  getSatuan,
  getSettings,
  putFavorit,
  putMeta,
  putSettings,
} from '../lib/db';
import { flushOutbox, refreshProposalStatuses } from '../lib/outbox';
import { syncAll } from '../lib/sync';
import { applyTheme } from '../lib/theme';
import { tampilkanPengingatHarian } from '../lib/notifikasi';
import { supabaseConfigured } from '../lib/supabase';
import type { MasterJSON } from '../lib/master/types';
import type {
  AnggotaRow,
  FavoritItem,
  Konversi,
  LocalMeta,
  SatuanStandar,
  Settings,
} from '../lib/types';
import { DEFAULT_SETTINGS } from '../lib/anggota';
import { useToast } from '../components/Toast';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppState {
  ready: boolean;
  master: MasterJSON | null;
  anggota: AnggotaRow[];
  konversi: Konversi[];
  satuan: SatuanStandar[];
  settings: Settings;
  meta: LocalMeta;
  favorit: FavoritItem[];
}

interface AppContextValue extends AppState {
  online: boolean;
  syncing: boolean;
  installPrompt: BeforeInstallPromptEvent | null;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  refreshLocal: () => Promise<void>;
  syncNow: (manual?: boolean) => Promise<void>;
  clearAndRedownload: () => Promise<void>;
  promptInstall: () => Promise<boolean>;
  /** Simpan/hapus favorit; mengembalikan status baru (true = tersimpan). */
  toggleFavorit: (item: Omit<FavoritItem, 'ditambahkan'>) => Promise<boolean>;
}

const INITIAL_META: LocalMeta = {
  master_versi: '',
  anggota_versi: '',
  konversi_versi: '',
  satuan_versi: '',
  lastSync: null,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  const [state, setState] = useState<AppState>({
    ready: false,
    master: null,
    anggota: [],
    konversi: [],
    satuan: [],
    settings: DEFAULT_SETTINGS,
    meta: INITIAL_META,
    favorit: [],
  });
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [syncing, setSyncing] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const syncingRef = useRef(false);
  const toastRef = useRef(showToast);
  toastRef.current = showToast;

  const refreshLocal = useCallback(async () => {
    const [master, anggota, konversi, satuan, settings, meta, favorit] = await Promise.all([
      getMaster(),
      getAnggota(),
      getKonversi(),
      getSatuan(),
      getSettings(),
      getMeta(),
      getFavorit(),
    ]);
    setState({
      ready: true,
      master: master ?? null,
      anggota,
      konversi,
      satuan,
      settings,
      meta,
      favorit,
    });
    applyTheme(settings.tema);
  }, []);

  const toggleFavorit = useCallback(async (item: Omit<FavoritItem, 'ditambahkan'>) => {
    const daftar = await getFavorit();
    const ada = daftar.some((entry) => entry.kode10 === item.kode10);
    if (ada) {
      await deleteFavorit(item.kode10);
    } else {
      await putFavorit({ ...item, ditambahkan: Date.now() });
    }
    const favorit = await getFavorit();
    setState((prev) => ({ ...prev, favorit }));
    return !ada;
  }, []);

  const syncNow = useCallback(
    async (manual = false) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      setSyncing(true);
      try {
        const result = await syncAll({ force: manual });
        if (supabaseConfigured && navigator.onLine) {
          const flush = await flushOutbox();
          if (Object.keys(flush.failed).length) {
            toastRef.current('Sebagian usulan gagal dikirim. Lihat "Usulan saya".', 'error');
          }
          await refreshProposalStatuses();
        }
        await refreshLocal();
        if (manual) {
          if (result.ok) {
            toastRef.current(
              result.updated.length ? 'Data diperbarui.' : 'Data sudah terbaru.',
              'success',
            );
          } else if (!result.skipped) {
            toastRef.current('Gagal memperbarui data. Periksa koneksi lalu coba lagi.', 'error');
          } else {
            toastRef.current(result.message ?? 'Sinkronisasi dilewati.', 'info');
          }
        }
      } catch {
        if (manual) toastRef.current('Gagal memperbarui data.', 'error');
      } finally {
        syncingRef.current = false;
        setSyncing(false);
      }
    },
    [refreshLocal],
  );

  const saveSettings = useCallback(async (patch: Partial<Settings>) => {
    const current = await getSettings();
    const next = { ...current, ...patch };
    await putSettings(next);
    applyTheme(next.tema);
    setState((prev) => ({ ...prev, settings: next }));
  }, []);

  const clearAndRedownload = useCallback(async () => {
    await clearDataCache();
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.includes('spkrt-data-json')).map((key) => caches.delete(key)),
      );
    }
    const seeded = await ensureSeedMaster();
    if (seeded) {
      const meta = await getMeta();
      await putMeta({ ...meta, master_versi: seeded.versi });
    }
    await refreshLocal();
    await syncNow(true);
  }, [refreshLocal, syncNow]);

  const promptInstall = useCallback(async () => {
    if (!installPrompt) return false;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    return choice.outcome === 'accepted';
  }, [installPrompt]);

  // Muat data awal + seed master.
  useEffect(() => {
    let alive = true;
    (async () => {
      const settings = await getSettings();
      applyTheme(settings.tema);

      let master = await getMaster();
      if (!master) master = await ensureSeedMaster();
      if (master) {
        const meta = await getMeta();
        if (!meta.master_versi) await putMeta({ ...meta, master_versi: master.versi });
      }

      if (!alive) return;
      await refreshLocal();

      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        navigator.storage.persist().catch(() => undefined);
      }
      // Pengingat jadwal (mis. tanggal 1 & 15) sebagai notifikasi browser bila diizinkan.
      try {
        tampilkanPengingatHarian();
      } catch {
        // abaikan — notifikasi hanya pelengkap
      }
      if (navigator.onLine) void syncNow(false);
    })();

    return () => {
      alive = false;
    };
  }, [refreshLocal, syncNow]);

  // Status koneksi + sinkron saat kembali online/foreground.
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      void syncNow(false);
    };
    const handleOffline = () => setOnline(false);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void syncNow(false);
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [syncNow]);

  // Tangkap prompt pemasangan PWA.
  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Ikuti perubahan tema sistem bila pengaturan = sistem.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (state.settings.tema === 'sistem') applyTheme('sistem');
    };
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [state.settings.tema]);

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      online,
      syncing,
      installPrompt,
      saveSettings,
      refreshLocal,
      syncNow,
      clearAndRedownload,
      promptInstall,
      toggleFavorit,
    }),
    [
      state,
      online,
      syncing,
      installPrompt,
      saveSettings,
      refreshLocal,
      syncNow,
      clearAndRedownload,
      promptInstall,
      toggleFavorit,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp harus dipakai di dalam AppProvider.');
  return context;
}
