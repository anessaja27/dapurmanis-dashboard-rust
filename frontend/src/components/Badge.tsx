import type { ReactNode } from 'react';

export type BadgeTone = 'success' | 'amber' | 'blue' | 'danger' | 'neutral' | 'burgundy';

export function Badge({
  tone = 'neutral',
  children,
  dot = false,
  className = '',
}: {
  tone?: BadgeTone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={`badge badge-${tone} ${className}`.trim()}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, BadgeTone> = {
  Selesai: 'success',
  'Diproses Dapur': 'amber',
  'Siap Dikirim/Diambil': 'blue',
  'Menunggu Konfirmasi': 'neutral',
  Dibatalkan: 'danger',
};

export function statusTone(status: string): BadgeTone {
  return STATUS_TONE[status] ?? 'neutral';
}

export function StatusBadge({ status }: { status: string }) {
  const tone = statusTone(status);
  return (
    <Badge tone={tone} dot>
      {status}
    </Badge>
  );
}

export function PaymentBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const tone: BadgeTone = normalized === 'lunas' ? 'success' : normalized === 'gagal' ? 'danger' : 'amber';
  const label = normalized === 'lunas' ? 'Lunas' : normalized === 'gagal' ? 'Gagal' : 'Pending';
  return <Badge tone={tone}>{label}</Badge>;
}

export function OpsiBadge({ opsi }: { opsi: string }) {
  const isPickup = opsi.toLowerCase() === 'pickup';
  return <Badge tone={isPickup ? 'amber' : 'blue'}>{isPickup ? 'Pickup' : 'Delivery'}</Badge>;
}

export function PorsiPill({ kode }: { kode: string | null | undefined }) {
  const normalized = (kode ?? '').toLowerCase();
  const known = ['slice', 'half', 'whole', 'mini'].includes(normalized);
  return (
    <span className={`porsi-pill porsi-${known ? normalized : 'other'}`}>
      {kode ? kode.toUpperCase() : 'PORSI'}
    </span>
  );
}

const VOUCHER_TONE: Record<string, BadgeTone> = {
  'Aktif Berjalan': 'success',
  'Belum Mulai': 'blue',
  'Kuota Habis': 'amber',
  'Kedaluwarsa (Expired)': 'danger',
  'Nonaktif Manual': 'neutral',
};

export function VoucherStatusBadge({ status }: { status: string }) {
  const tone = VOUCHER_TONE[status] ?? 'neutral';
  return (
    <Badge tone={tone} dot>
      {status}
    </Badge>
  );
}

export function StokPill({ stok }: { stok: number }) {
  const tone: BadgeTone = stok <= 5 ? 'danger' : stok <= 15 ? 'amber' : 'success';
  const label = stok <= 5 ? 'Kritis' : stok <= 15 ? 'Menipis' : 'Aman';
  return (
    <Badge tone={tone}>
      {stok} · {label}
    </Badge>
  );
}
