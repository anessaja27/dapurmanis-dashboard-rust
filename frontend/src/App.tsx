import type { ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AuthProvider, homePathFor, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminLayout } from './components/AdminLayout';
import { BrandLogo } from './components/BrandLogo';
import { Spinner } from './components/StateBlocks';
import Login from './pages/Login';
import Ringkasan from './pages/Ringkasan';
import Katalog from './pages/Katalog';
import Produk from './pages/Produk';
import Dapur from './pages/Dapur';
import VoucherPage from './pages/Voucher';
import Analitik from './pages/Analitik';
import Join from './pages/Join';
import { Forbidden, NotFound } from './pages/StatusPages';
import type { Capability } from './lib/types';

function FullPageLoader() {
  return (
    <div className="splash-screen" role="status">
      <BrandLogo className="brand-logo-lg" />
      <Spinner size={24} />
      <p>Memuat Dapur Manis...</p>
    </div>
  );
}

function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageLoader />;
  if (!user) {
    return (
      <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
    );
  }
  return <Outlet />;
}

function RequireCap({ caps, children }: { caps: Capability[]; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(...caps)) return <Forbidden />;
  return <>{children}</>;
}

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={homePathFor(user)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route element={<AdminLayout />}>
                <Route path="/" element={<HomeRedirect />} />
                <Route
                  path="/ringkasan"
                  element={
                    <RequireCap caps={['view_all']}>
                      <Ringkasan />
                    </RequireCap>
                  }
                />
                <Route
                  path="/katalog"
                  element={
                    <RequireCap caps={['view_all', 'update_stok']}>
                      <Katalog />
                    </RequireCap>
                  }
                />
                <Route
                  path="/produk"
                  element={
                    <RequireCap caps={['manage_produk']}>
                      <Produk />
                    </RequireCap>
                  }
                />
                <Route
                  path="/dapur"
                  element={
                    <RequireCap caps={['view_all', 'view_antrean']}>
                      <Dapur />
                    </RequireCap>
                  }
                />
                <Route
                  path="/voucher"
                  element={
                    <RequireCap caps={['view_all']}>
                      <VoucherPage />
                    </RequireCap>
                  }
                />
                <Route
                  path="/analitik"
                  element={
                    <RequireCap caps={['view_all']}>
                      <Analitik />
                    </RequireCap>
                  }
                />
                <Route
                  path="/join"
                  element={
                    <RequireCap caps={['view_all']}>
                      <Join />
                    </RequireCap>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
