import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { STOREFRONT_URL, errorMessage } from '../lib/api';
import { initialsFromUsername } from '../lib/format';
import { NAV_GROUPS, findNavItem } from '../lib/nav';
import { BrandLogo } from './BrandLogo';
import { Spinner } from './StateBlocks';

const COLLAPSE_KEY = 'dm_sidebar_collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AdminLayout() {
  const { user, can, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Tutup drawer mobile setiap pindah halaman.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => can(...item.caps)),
      })).filter((group) => group.items.length > 0),
    [can],
  );

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        // localStorage tidak tersedia (mode privat) -> abaikan.
      }
      return next;
    });
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.info('Anda telah keluar dari dashboard.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoggingOut(false);
    }
  };

  if (!user) return null;

  const current = findNavItem(location.pathname);
  const todayText = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const initials = initialsFromUsername(user.username);

  return (
    <div className={`app-shell${collapsed ? ' is-collapsed' : ''}`}>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar${mobileOpen ? ' is-open' : ''}`} aria-label="Navigasi utama">
        <div className="sidebar-brand">
          <BrandLogo />
          <span className="brand-text">
            <strong>Dapur Manis</strong>
            <span>Admin Dashboard</span>
          </span>
          <button
            type="button"
            className="icon-btn sidebar-close-mobile"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              <div className="nav-group-sep" aria-hidden="true" />
              <ul>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
                        title={collapsed ? item.label : undefined}
                      >
                        <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
                        <span className="nav-link-label">{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <a
            className="store-link"
            href={STOREFRONT_URL}
            target="_blank"
            rel="noreferrer"
            title="Buka Web Storefront"
          >
            <ExternalLink size={17} aria-hidden="true" />
            <span className="nav-link-label">Buka Web Storefront</span>
          </a>

          <div
            className="profile-card"
            title={collapsed ? `${user.role_name} · ${user.username}` : undefined}
          >
            <span className="avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="profile-meta">
              <strong>{user.role_name}</strong>
              <span>@{user.username}</span>
            </span>
          </div>

          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Logout"
          >
            {loggingOut ? <Spinner size={17} /> : <LogOut size={17} aria-hidden="true" />}
            <span className="nav-link-label">Logout</span>
          </button>
        </div>

        <button
          type="button"
          className="collapse-btn"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Perlebar sidebar' : 'Ciutkan sidebar'}
          title={collapsed ? 'Perlebar sidebar' : 'Ciutkan sidebar'}
        >
          {collapsed ? (
            <ChevronsRight size={17} aria-hidden="true" />
          ) : (
            <>
              <ChevronsLeft size={17} aria-hidden="true" />
              <span>Ciutkan Sidebar</span>
            </>
          )}
        </button>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn topbar-menu"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu navigasi"
          >
            <Menu size={21} />
          </button>
          <div className="topbar-crumb">
            <span className="crumb-root">Dashboard</span>
            <span className="crumb-sep" aria-hidden="true">
              /
            </span>
            <strong>{current?.label ?? 'Halaman'}</strong>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">{todayText}</span>
            <span className="topbar-user" title={`${user.role_name} · @${user.username}`}>
              <span className="avatar avatar-sm" aria-hidden="true">
                {initials}
              </span>
              <span className="topbar-username">{user.username}</span>
            </span>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
