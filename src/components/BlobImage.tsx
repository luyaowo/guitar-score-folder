import { useScoreImageUrl } from '../utils/paperInk'

interface BlobImageProps {
  blob?: Blob
  alt: string
  className?: string
  loading?: 'eager' | 'lazy'
  paperInk?: boolean
}

export default function BlobImage({ blob, alt, className, loading = 'lazy', paperInk = false }: BlobImageProps) {
  const url = useScoreImageUrl(blob, paperInk)
  if (!url) return <div className={className} aria-hidden="true" />
  return <img className={className} src={url} alt={alt} loading={loading} />
}
