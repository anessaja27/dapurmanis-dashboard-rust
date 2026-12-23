import { Link } from 'react-router-dom';
import { Compass, Home, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { homePathFor, useAuth } from '../context/AuthContext';

export function Forbidden() {
  const { user } = useAuth();
  return (
    <div className="page">
      <PageHeader
        title="Akses Ditolak"
        subtitle="Role Anda tidak memiliki hak akses untuk membuka panel ini."
      />
      <div className="card state-page">
        <span className="state-page-icon" aria-hidden="true">
          <ShieldAlert size={30} />
        </span>
        <h2>Halaman ini di luar hak akses role Anda</h2>
        <p>
          {user
            ? `Anda masuk sebagai ${user.role_name} (@${user.username}). Menu dan aksi di dashboard mengikuti grant MySQL untuk role tersebut.`
            : 'Silakan masuk terlebih dahulu dengan akun role yang sesuai.'}
        </p>
        <Link to={homePathFor(user)} className="btn btn-primary">
          <Home size={16} aria-hidden="true" />
          Kembali ke Halaman Utama
        </Link>
      </div>
    </div>
  );
}

export function NotFound() {
  const { user } = useAuth();
  return (
    <div className="page">
      <PageHeader
        title="Halaman Tidak Ditemukan"
        subtitle="Alamat yang Anda buka tidak tersedia di dashboard Dapur Manis."
      />
      <div className="card state-page">
        <span className="state-page-icon" aria-hidden="true">
          <Compass size={30} />
        </span>
        <h2>404 — Halaman tidak ditemukan</h2>
        <p>Periksa kembali tautan yang Anda buka, atau kembali ke halaman utama dashboard.</p>
        <Link to={user ? homePathFor(user) : '/login'} className="btn btn-primary">
          <Home size={16} aria-hidden="true" />
          {user ? 'Kembali ke Dashboard' : 'Ke Halaman Login'}
        </Link>
      </div>
    </div>
  );
}
