import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { MainLayout } from './components/Layout';
import { Spinner } from './components/StatusBadge';
import { useApp } from './context/AppContext';
import CariPage from './features/cari/CariPage';
import CocokkanPage from './features/cocokkan/CocokkanPage';
import KonversiPage from './features/konversi/KonversiPage';
import UsulanSayaPage from './features/konversi/UsulanSayaPage';
import AnggotaPage from './features/anggota/AnggotaPage';
import PengaturanPage from './features/pengaturan/PengaturanPage';
import FavoritPage from './features/favorit/FavoritPage';
import NotifikasiPage from './features/notifikasi/NotifikasiPage';
import WhatsNewPage from './features/whatsnew/WhatsNewPage';

const AdminApp = lazy(() => import('./features/admin/AdminApp'));

function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <img
        src="/logo.webp"
        alt="Logo SPKRT"
        width={64}
        height={64}
        className="h-16 w-16 rounded-2xl object-cover shadow-lg"
      />
      <div>
        <p className="text-sm font-bold">SPKRT 2027 · Flores Timur</p>
        <p className="mt-0.5 flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <Spinner className="h-3.5 w-3.5" /> Menyiapkan data…
        </p>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="card space-y-3 p-6 text-center">
      <h1 className="text-lg font-bold">Halaman tidak ditemukan</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Tautan yang Anda buka tidak tersedia.
      </p>
      <Link to="/" className="btn-primary">
        Kembali ke Cari Kode
      </Link>
    </div>
  );
}

export default function App() {
  const { ready } = useApp();

  if (!ready) return <LoadingScreen />;

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<CariPage />} />
          <Route path="/cocokkan" element={<CocokkanPage />} />
          <Route path="/konversi" element={<KonversiPage />} />
          <Route path="/konversi/usulan-saya" element={<UsulanSayaPage />} />
          <Route path="/anggota" element={<AnggotaPage />} />
          <Route path="/pengaturan" element={<PengaturanPage />} />
          <Route path="/favorit" element={<FavoritPage />} />
          <Route path="/notifikasi" element={<NotifikasiPage />} />
          <Route path="/apa-yang-baru" element={<WhatsNewPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/admin/*" element={<AdminApp />} />
      </Routes>
    </Suspense>
  );
}
