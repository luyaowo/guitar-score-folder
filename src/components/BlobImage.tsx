import { useBlobUrl } from '../hooks/useBlobUrl'

interface BlobImageProps {
  blob?: Blob
  alt: string
  className?: string
  loading?: 'eager' | 'lazy'
}

export default function BlobImage({ blob, alt, className, loading = 'lazy' }: BlobImageProps) {
  const url = useBlobUrl(blob)
  if (!url) return <div className={className} aria-hidden="true" />
  return <img className={className} src={url} alt={alt} loading={loading} />
}
