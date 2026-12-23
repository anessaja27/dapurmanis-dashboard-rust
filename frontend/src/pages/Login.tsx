import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChefHat,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  LineChart,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { homePathFor, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { STOREFRONT_URL, errorMessage } from '../lib/api';
import { ALL_NAV_ITEMS } from '../lib/nav';
import type { User as UserType } from '../lib/types';
import { BrandLogo } from '../components/BrandLogo';
import { Spinner } from '../components/StateBlocks';

const ROLE_HINTS = [
  { username: 'admin_dapur', label: 'Admin', desc: 'Akses penuh semua panel' },
  { username: 'kasir_dapur', label: 'Kasir', desc: 'Lihat katalog, pesanan & laporan' },
  { username: 'baker_dapur', label: 'Baker', desc: 'Stok katalog & antrean dapur' },
];

function resolveLanding(user: UserType, from: unknown): string {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('/login')) {
    const item = ALL_NAV_ITEMS.find(
      (nav) => from === nav.to || from.startsWith(`${nav.to}/`),
    );
    if (item && item.caps.some((cap) => user.capabilities.includes(cap))) {
      return from;
    }
  }
  return homePathFor(user);
}

export default function Login() {
  const { user, loading, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Login · Dapur Manis';
  }, []);

  if (loading) {
    return (
      <div className="splash-screen" role="status">
        <BrandLogo className="brand-logo-lg" />
        <Spinner size={24} />
        <p>Memeriksa sesi Anda...</p>
      </div>
    );
  }

  if (user) {
    return <Navigate to={resolveLanding(user, from)} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setError('Username role wajib diisi.');
      return;
    }
    if (!password) {
      setError('Password wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const logged = await login(trimmedUser, password);
      toast.success(`Selamat datang, ${logged.role_name}!`);
      navigate(resolveLanding(logged, from), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-brand" aria-label="Tentang Dapur Manis">
        <div className="login-brand-glow login-brand-glow-a" aria-hidden="true" />
        <div className="login-brand-glow login-brand-glow-b" aria-hidden="true" />

        <div className="login-brand-top">
          <BrandLogo />
          <div>
            <strong>Dapur Manis</strong>
            <span>Admin Dashboard</span>
          </div>
        </div>

        <div className="login-brand-copy">
          <span className="login-eyebrow">Ruang kerja tim toko</span>
          <h1>
            Racikan manis,
            <br />
            laporan yang rapi.
          </h1>
          <p>
            Kelola katalog, antrean dapur, promo, dan analitik penjualan Dapur Manis dalam satu
            dashboard yang terhubung langsung ke database MySQL toko.
          </p>
          <ul className="login-features">
            <li>
              <span className="login-feature-icon" aria-hidden="true">
                <Layers size={18} />
              </span>
              <div>
                <strong>Katalog &amp; stok real-time</strong>
                <span>Atur harga modal, harga jual, dan persediaan tiap porsi.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-icon" aria-hidden="true">
                <ChefHat size={18} />
              </span>
              <div>
                <strong>Antrean dapur terpadu</strong>
                <span>Pantau pesanan aktif dan perbarui status produksi harian.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-icon" aria-hidden="true">
                <LineChart size={18} />
              </span>
              <div>
                <strong>Analitik &amp; laporan penjualan</strong>
                <span>Omzet per kategori, metode pembayaran, hingga evaluasi voucher.</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="login-brand-foot">
          <a href={STOREFRONT_URL} target="_blank" rel="noreferrer">
            <ExternalLink size={15} aria-hidden="true" />
            Kunjungi Web Storefront Dapur Manis
          </a>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <span className="login-card-eyebrow">Portal Internal</span>
          <h2>Masuk ke Dashboard</h2>
          <p className="login-card-sub">
            Gunakan akun role MySQL yang diberikan administrator toko.
          </p>

          <div className="login-hints" aria-label="Pilihan akun role">
            {ROLE_HINTS.map((hint) => (
              <button
                type="button"
                key={hint.username}
                className={`role-chip${username === hint.username ? ' is-selected' : ''}`}
                onClick={() => {
                  setUsername(hint.username);
                  setError(null);
                }}
                title={hint.desc}
              >
                <strong>{hint.label}</strong>
                <span>{hint.username}</span>
              </button>
            ))}
          </div>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span className="field-label">Username role</span>
              <div className="input-icon-wrap">
                <User size={17} aria-hidden="true" />
                <input
                  type="text"
                  name="username"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="contoh: admin_dapur"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={submitting}
                  autoFocus
                />
              </div>
            </label>

            <label className="field">
              <span className="field-label">Password</span>
              <div className="input-icon-wrap">
                <Lock size={17} aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Masukkan password akun MySQL"
                  autoComplete="current-password"
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="input-icon-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            {error && (
              <div className="form-alert" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner size={18} />
                  Memverifikasi akses MySQL...
                </>
              ) : (
                'Masuk ke Dashboard'
              )}
            </button>
          </form>

          <div className="login-note">
            <ShieldCheck size={17} aria-hidden="true" />
            <p>
              Autentikasi diverifikasi langsung oleh MySQL. Menu dan aksi yang tampil menyesuaikan
              hak akses role Anda.
            </p>
          </div>
        </div>

        <p className="login-copyright">
          © {new Date().getFullYear()} Dapur Manis · Sistem Informasi Penjualan Kue
        </p>
      </section>
    </div>
  );
}
