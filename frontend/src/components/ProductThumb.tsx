import { useState } from 'react';
import { CakeSlice } from 'lucide-react';
import { imageUrl } from '../lib/format';

export function ProductThumb({
  src,
  alt,
  size = 48,
}: {
  src: string | null | undefined;
  alt: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const url = imageUrl(src);

  if (!url || failed) {
    return (
      <span
        className="product-thumb product-thumb-fallback"
        style={{ width: size, height: size }}
        aria-label={`Gambar ${alt} tidak tersedia`}
      >
        <CakeSlice size={Math.max(16, Math.round(size * 0.42))} strokeWidth={1.7} aria-hidden="true" />
      </span>
    );
  }

  return (
    <img
      className="product-thumb"
      src={url}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
