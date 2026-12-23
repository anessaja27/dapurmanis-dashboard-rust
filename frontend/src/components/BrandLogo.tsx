type BrandLogoProps = {
  className?: string;
};

/**
 * Logo cupcake Dapur Manis dari dashboard lama.
 * Bersifat dekoratif karena selalu tampil berdampingan dengan nama brand.
 */
export function BrandLogo({ className = '' }: BrandLogoProps) {
  return (
    <img
      src="/brand/logo-dapurmanis.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`brand-logo${className ? ` ${className}` : ''}`}
    />
  );
}
