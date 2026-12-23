import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError } from '../lib/api';
import type { Capability, User } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  /** true bila user memiliki salah satu capability yang diminta (atau semua bila tidak ada argumen). */
  can: (...caps: Capability[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Cek sesi yang masih aktif saat aplikasi dimuat / di-refresh.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get<{ user: User }>('/auth/me');
        if (!cancelled) setUser(res.user);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sesi kedaluwarsa / dihapus di server (401 dari endpoint mana pun) -> kembali ke login.
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('dm:unauthorized', onUnauthorized);
    return () => window.removeEventListener('dm:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.post<{ user: User }>('/auth/login', { username, password });
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post<{ message: string }>('/auth/logout');
    } catch (err) {
      // Sesi mungkin sudah tidak aktif di server; tetap bersihkan state lokal.
      if (!(err instanceof ApiError)) throw err;
    }
    setUser(null);
  }, []);

  const can = useCallback(
    (...caps: Capability[]) => {
      if (caps.length === 0) return Boolean(user);
      if (!user) return false;
      return caps.some((cap) => user.capabilities.includes(cap));
    },
    [user],
  );

  const value = useMemo(
    () => ({ user, loading, login, logout, can }),
    [user, loading, login, logout, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}

/** Halaman awal sesuai role: baker -> /dapur, role lain -> /ringkasan. */
export function homePathFor(user: User | null): string {
  if (!user) return '/login';
  return user.capabilities.includes('view_all') ? '/ringkasan' : '/dapur';
}
