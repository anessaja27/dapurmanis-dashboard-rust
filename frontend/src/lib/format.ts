const numberFmt = new Intl.NumberFormat('id-ID');
const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dateTimeFmt = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/** Rp 1.234.567 */
export function formatRupiah(value: number | string | null | undefined): string {
  const n = Math.round(toNumber(value));
  if (n < 0) return `-Rp ${numberFmt.format(Math.abs(n))}`;
  return `Rp ${numberFmt.format(n)}`;
}

export function formatCompactRupiah(value: number | string | null | undefined): string {
  const n = toNumber(value);
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `Rp ${(n / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000_000) return `Rp ${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `Rp ${(n / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return formatRupiah(n);
}

export function formatNumber(value: number | string | null | undefined, digits = 0): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: digits }).format(toNumber(value));
}

/** Parse "YYYY-MM-DD" sebagai tanggal lokal (tanpa pergeseran timezone). */
export function parseDateOnly(value?: string | null): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 20 Des 2026 */
export function formatDate(value?: string | null, fallback = '—'): string {
  const d = parseDateOnly(value);
  return d ? dateFmt.format(d) : fallback;
}

/** 20 Des 2026, 13.07 */
export function formatDateTime(value?: string | null, fallback = '—'): string {
  if (!value) return fallback;
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return fallback;
  return dateTimeFmt.format(d);
}

/** Tanggal hari ini (zona waktu lokal) dalam format YYYY-MM-DD */
export function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function initialsFromUsername(username: string): string {
  const letters = username.replace(/[^a-zA-Z]/g, '');
  return (letters.slice(0, 2) || 'DM').toUpperCase();
}

export function imageUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (/^(https?:|blob:|data:|\/)/.test(path)) return path;
  return `/${path}`;
}

export function classNames(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function truncate(text: string | null | undefined, max: number): string {
  const s = (text ?? '').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1).trimEnd()}…`;
}
