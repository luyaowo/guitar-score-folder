export type PageMime = 'image/jpeg' | 'image/png' | 'image/webp'

export interface SongRecord {
  id: string
  title: string
  artist: string
  createdAt: number
  updatedAt: number
  countdownSec: number
  lastPositionRatio: number
  selectedChordIds: string[]
  capo?: number
  keySignature?: string
  practicing?: boolean
  paperInk?: boolean
}

export interface ScorePageRecord {
  id: string
  songId: string
  order: number
  fileName: string
  mimeType: PageMime
  blob: Blob
  width: number
  height: number
  durationSec: number
}

export interface AudioTrackRecord {
  songId: string
  fileName: string
  mimeType: string
  blob: Blob
  durationSec: number
}

export interface SongBundle {
  song: SongRecord
  pages: ScorePageRecord[]
  audio?: AudioTrackRecord
}

export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

export interface PerformanceScoreItem {
  id: string
  pageId: string
  label: string
  rect: CropRect
  startSec?: number
  endSec?: number
}

export interface PerformanceScoreRecord {
  songId: string
  updatedAt: number
  totalDurationSec: number
  items: PerformanceScoreItem[]
}

export interface SongSummary extends SongRecord {
  pageCount: number
  totalDurationSec: number
  thumbnail?: Blob
}

export interface ChordShape {
  id: string
  name: string
  kind: '大三和弦' | '小三和弦' | '七和弦'
  voicing: '常用开放式' | '常用横按式'
  frets: Array<number | null>
  fingers: Array<number | null>
  baseFret: number
  barre?: {
    fret: number
    fromString: number
    toString: number
    finger: number
  }
}
