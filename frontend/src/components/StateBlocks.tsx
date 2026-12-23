import { AlertTriangle, Inbox, LoaderCircle, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';

export function Spinner({ size = 18 }: { size?: number }) {
  return <LoaderCircle size={size} className="spin" aria-hidden="true" />;
}

export function LoadingBlock({ label = 'Memuat data...' }: { label?: string }) {
  return (
    <div className="state-block" role="status">
      <Spinner size={28} />
      <p>{label}</p>
    </div>
  );
}

export function ErrorBlock({
  message,
  onRetry,
  title = 'Gagal memuat data',
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div className="state-block state-error" role="alert">
      <span className="state-icon">
        <AlertTriangle size={26} />
      </span>
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" />
          Coba Lagi
        </button>
      )}
    </div>
  );
}

export function EmptyBlock({
  message = 'Belum ada data untuk ditampilkan.',
  children,
}: {
  message?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-block">
      <span className="state-icon">
        <Inbox size={24} />
      </span>
      <p>{message}</p>
      {children}
    </div>
  );
}
