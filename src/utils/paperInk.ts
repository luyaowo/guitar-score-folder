import { useEffect, useState } from 'react'

// Paper-Ink LUT: maps luminance [BLACK_POINT..WHITE_POINT] into Qieji ink (#181817) -> warm paper (#faf9f5).
// Light-gray watermarks & scanned gray backgrounds (>= WHITE_POINT) melt smoothly into warm paper,
// while dark notes, lyrics, and 1px TAB lines stay crisp and unbroken.
const BLACK_POINT = 38
const WHITE_POINT = 186
const GAMMA = 0.9
const MAX_DIMENSION = 2200

const LUT_R = new Uint8Array(256)
const LUT_G = new Uint8Array(256)
const LUT_B = new Uint8Array(256)

for (let l = 0; l < 256; l += 1) {
  let t: number
  if (l <= BLACK_POINT) t = 0
  else if (l >= WHITE_POINT) t = 1
  else t = Math.pow((l - BLACK_POINT) / (WHITE_POINT - BLACK_POINT), GAMMA)
  LUT_R[l] = Math.round(24 + t * (250 - 24))
  LUT_G[l] = Math.round(24 + t * (249 - 24))
  LUT_B[l] = Math.round(23 + t * (245 - 23))
}

const processedCache = new WeakMap<Blob, Promise<Blob>>()

async function loadImageSource(blob: Blob): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  // Always decode via HTMLImageElement so browser EXIF orientation (from-image)
  // matches how <img> renders the original photo on iOS/macOS Safari & Chrome.
  const url = URL.createObjectURL(blob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('图片解码失败'))
      element.src = url
    })
    if (typeof img.decode === 'function') {
      await img.decode().catch(() => undefined)
    }
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      close: () => URL.revokeObjectURL(url),
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

async function renderPaperInkBlob(blob: Blob): Promise<Blob> {
  const source = await loadImageSource(blob)
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(source.width, source.height))
    const width = Math.max(1, Math.round(source.width * scale))
    const height = Math.max(1, Math.round(source.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return blob

    // Fill warm paper first so transparent PNGs blend naturally
    ctx.fillStyle = '#faf9f5'
    ctx.fillRect(0, 0, width, height)
    source.draw(ctx, width, height)

    const imageData = ctx.getImageData(0, 0, width, height)
    const data = imageData.data
    for (let i = 0; i < data.length; i += 4) {
      const luma = (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) >> 8
      data[i] = LUT_R[luma]
      data[i + 1] = LUT_G[luma]
      data[i + 2] = LUT_B[luma]
      data[i + 3] = 255
    }
    ctx.putImageData(imageData, 0, 0)

    const webp = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.92))
    if (webp && webp.type === 'image/webp') return webp
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    return png ?? blob
  } finally {
    source.close()
  }
}

export function getPaperInkBlob(blob: Blob): Promise<Blob> {
  let cached = processedCache.get(blob)
  if (!cached) {
    cached = renderPaperInkBlob(blob).catch(() => blob)
    processedCache.set(blob, cached)
  }
  return cached
}

export function useScoreImageUrl(blob?: Blob, paperInk = false): string | undefined {
  const [image, setImage] = useState<{ source: Blob; paperInk: boolean; url: string }>()

  useEffect(() => {
    if (!blob) {
      setImage(undefined)
      return
    }

    let cancelled = false
    let url: string | undefined
    const show = (result: Blob) => {
      if (cancelled) return
      url = URL.createObjectURL(result)
      setImage({ source: blob, paperInk, url })
    }

    if (paperInk) {
      setImage(undefined)
      void getPaperInkBlob(blob).then(show)
    } else {
      show(blob)
    }

    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [blob, paperInk])

  // Wait for the current image and mode; an earlier render may still hold the original.
  return image && image.source === blob && image.paperInk === paperInk ? image.url : undefined
}
