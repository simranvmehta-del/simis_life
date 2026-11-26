import { useObjectUrl } from '../lib/hooks';

/** Renders a stored Blob (or fallback URL / gradient) as an image. */
export function BlobImg({
  blob,
  fallback,
  alt = '',
  fit = 'cover',
  className = '',
  placeholder,
}: {
  blob?: Blob;
  fallback?: string;
  alt?: string;
  fit?: 'cover' | 'contain';
  className?: string;
  placeholder?: React.ReactNode;
}) {
  const url = useObjectUrl(blob);
  const src = url ?? fallback;
  if (!src) return <div className={`img-placeholder ${className}`}>{placeholder}</div>;
  return <img src={src} alt={alt} className={className} style={{ objectFit: fit }} draggable={false} />;
}
