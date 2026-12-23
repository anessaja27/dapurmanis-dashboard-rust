import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { findNavItem } from '../lib/nav';

/** Header dinamis per panel (judul + subjudul diambil dari definisi menu berdasarkan route aktif). */
export function PageHeader({
  actions,
  title,
  subtitle,
}: {
  actions?: ReactNode;
  title?: string;
  subtitle?: string;
}) {
  const location = useLocation();
  const item = findNavItem(location.pathname);
  const finalTitle = title ?? item?.title ?? 'Dashboard';
  const finalSubtitle = subtitle ?? item?.subtitle ?? '';

  useEffect(() => {
    document.title = `${item?.label ?? finalTitle} · Dapur Manis`;
  }, [item?.label, finalTitle]);

  return (
    <header className="page-head">
      <div className="page-head-text">
        <h1>{finalTitle}</h1>
        {finalSubtitle && <p>{finalSubtitle}</p>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}
