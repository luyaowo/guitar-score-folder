import { useBlobUrl } from '../hooks/useBlobUrl'
import type { CropRect } from '../types'
import styles from './CroppedBlobImage.module.css'

interface CroppedBlobImageProps {
  blob?: Blob
  sourceWidth: number
  sourceHeight: number
  rect: CropRect
  alt: string
  className?: string
  loading?: 'eager' | 'lazy'
}

export default function CroppedBlobImage({
  blob,
  sourceWidth,
  sourceHeight,
  rect,
  alt,
  className = '',
  loading = 'lazy',
}: CroppedBlobImageProps) {
  const url = useBlobUrl(blob)
  const safeWidth = Math.max(0.01, rect.width)
  const safeHeight = Math.max(0.01, rect.height)
  const ratio = (sourceWidth * safeWidth) / (sourceHeight * safeHeight)

  return (
    <div className={`${styles.crop} ${className}`} style={{ aspectRatio: `${ratio}` }}>
      {url ? (
        <img
          src={url}
          alt={alt}
          loading={loading}
          style={{
            width: `${100 / safeWidth}%`,
            left: `${-(rect.x / safeWidth) * 100}%`,
            top: `${-(rect.y / safeHeight) * 100}%`,
          }}
        />
      ) : null}
    </div>
  )
}
