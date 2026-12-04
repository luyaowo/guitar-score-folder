import type { CropRect } from '../types'
import { useScoreImageUrl } from '../utils/paperInk'
import styles from './CroppedBlobImage.module.css'

interface CroppedBlobImageProps {
  blob?: Blob
  sourceWidth: number
  sourceHeight: number
  rect: CropRect
  alt: string
  className?: string
  loading?: 'eager' | 'lazy'
  paperInk?: boolean
}

export default function CroppedBlobImage({
  blob,
  sourceWidth,
  sourceHeight,
  rect,
  alt,
  className = '',
  loading = 'lazy',
  paperInk = false,
}: CroppedBlobImageProps) {
  const url = useScoreImageUrl(blob, paperInk)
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
