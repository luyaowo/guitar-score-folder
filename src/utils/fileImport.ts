import type { PageMime, ScorePageRecord } from '../types'

const MAX_FILE_BYTES = 50 * 1024 * 1024
const MAX_PAGES = 20
const IMAGE_TYPES = new Set<PageMime>(['image/jpeg', 'image/png', 'image/webp'])

type ImportedPage = Omit<ScorePageRecord, 'songId' | 'order' | 'durationSec'>

function canvasToBlob(canvas: HTMLCanvasElement, type: PageMime, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('无法生成谱页图片'))
    }, type, quality)
  })
}

async function getImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(blob)
  const dimensions = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return dimensions
}

async function importImage(file: File): Promise<ImportedPage> {
  const mimeType = file.type as PageMime
  const dimensions = await getImageDimensions(file)
  return {
    id: crypto.randomUUID(),
    fileName: file.name,
    mimeType,
    blob: file,
    ...dimensions,
  }
}

async function importPdf(file: File): Promise<ImportedPage[]> {
  const [pdfjs, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default

  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() })
  const pdfDocument = await loadingTask.promise
  if (pdfDocument.numPages > MAX_PAGES) {
    throw new Error(`这份 PDF 有 ${pdfDocument.numPages} 页，第一版最多导入 ${MAX_PAGES} 页`)
  }

  const pages: ImportedPage[] = []
  for (let index = 1; index <= pdfDocument.numPages; index += 1) {
    const page = await pdfDocument.getPage(index)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('当前设备无法解析 PDF 页面')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, canvasContext: context, viewport }).promise
    const blob = await canvasToBlob(canvas, 'image/webp', 0.94)
    pages.push({
      id: crypto.randomUUID(),
      fileName: `${file.name} · ${index}`,
      mimeType: 'image/webp',
      blob,
      width: canvas.width,
      height: canvas.height,
    })
    page.cleanup()
  }
  await loadingTask.destroy()
  return pages
}

export async function importScoreFiles(
  files: File[],
  onProgress: (message: string) => void,
): Promise<ImportedPage[]> {
  if (files.length === 0) return []
  const totalBytes = files.reduce((total, file) => total + file.size, 0)
  if (totalBytes > MAX_FILE_BYTES) {
    throw new Error('单次导入不能超过 50 MB，请分开导入')
  }

  const output: ImportedPage[] = []
  for (const [fileIndex, file] of files.entries()) {
    onProgress(`正在整理 ${fileIndex + 1} / ${files.length}：${file.name}`)
    if (IMAGE_TYPES.has(file.type as PageMime)) {
      output.push(await importImage(file))
    } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      output.push(...await importPdf(file))
    } else {
      throw new Error(`暂不支持 ${file.name}，请选择 JPG、PNG、WebP 或 PDF`)
    }
    if (output.length > MAX_PAGES) {
      throw new Error(`一首歌最多保留 ${MAX_PAGES} 页`)
    }
  }
  return output
}

export async function rotatePageClockwise(page: ScorePageRecord): Promise<ScorePageRecord> {
  const bitmap = await createImageBitmap(page.blob)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.height
  canvas.height = bitmap.width
  const context = canvas.getContext('2d')
  if (!context) throw new Error('当前设备无法旋转图片')
  context.translate(canvas.width, 0)
  context.rotate(Math.PI / 2)
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  const blob = await canvasToBlob(canvas, page.mimeType, page.mimeType === 'image/jpeg' ? 0.94 : undefined)
  return {
    ...page,
    blob,
    width: canvas.width,
    height: canvas.height,
  }
}
