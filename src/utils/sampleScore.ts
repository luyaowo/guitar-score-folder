import { db } from '../db'
import { importScoreFiles } from './fileImport'
import type { PageMime, PerformanceScoreRecord, ScorePageRecord, SongRecord } from '../types'

interface TabMeasure {
  chord: string
  /** Six strings from high E (index 0) to low E (index 5), 4 beats per measure. */
  beats: Array<Array<string | null>>
  lyric: string
}

const PAGE_WIDTH = 1240
const PAGE_HEIGHT = 1754

async function canvasToBlob(canvas: HTMLCanvasElement): Promise<{ blob: Blob; mimeType: PageMime }> {
  const tryType = (type: PageMime, quality?: number) => new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality)
  })
  const webp = await tryType('image/webp', 0.94)
  if (webp && webp.type === 'image/webp') return { blob: webp, mimeType: 'image/webp' }
  const png = await tryType('image/png')
  if (!png) throw new Error('无法生成示范谱图片')
  return { blob: png, mimeType: 'image/png' }
}

function drawTabSystem(
  ctx: CanvasRenderingContext2D,
  yTop: number,
  sectionLabel: string,
  measures: TabMeasure[],
  options?: { repeatStart?: boolean; repeatEnd?: boolean; note?: string },
) {
  const left = 92
  const right = PAGE_WIDTH - 92
  const totalWidth = right - left
  const lineGap = 24
  const tabHeight = lineGap * 5

  // Section heading
  ctx.fillStyle = '#1b365d'
  ctx.font = '600 28px "QieJi Paper", "Songti SC", "PingFang SC", serif'
  ctx.textAlign = 'left'
  ctx.fillText(sectionLabel, left, yTop)

  if (options?.note) {
    ctx.fillStyle = '#64715f'
    ctx.font = '400 22px "QieJi Paper", "Songti SC", "PingFang SC", serif'
    ctx.textAlign = 'right'
    ctx.fillText(options.note, right, yTop)
  }

  const chordY = yTop + 56
  const staffTop = yTop + 82
  const measureWidth = totalWidth / measures.length

  // Draw 6 horizontal TAB strings
  ctx.strokeStyle = '#6f6c64'
  ctx.lineWidth = 1.6
  for (let s = 0; s < 6; s += 1) {
    const y = staffTop + s * lineGap
    ctx.beginPath()
    ctx.moveTo(left, y)
    ctx.lineTo(right, y)
    ctx.stroke()
  }

  // Draw TAB clef text at start
  ctx.fillStyle = '#181817'
  ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('T', left + 18, staffTop + lineGap * 1.15)
  ctx.fillText('A', left + 18, staffTop + lineGap * 2.85)
  ctx.fillText('B', left + 18, staffTop + lineGap * 4.55)

  // Draw outer & inner barlines
  ctx.strokeStyle = '#181817'
  for (let i = 0; i <= measures.length; i += 1) {
    const x = left + i * measureWidth
    ctx.lineWidth = i === 0 || i === measures.length ? 3 : 1.8
    ctx.beginPath()
    ctx.moveTo(x, staffTop)
    ctx.lineTo(x, staffTop + tabHeight)
    ctx.stroke()
  }

  // Repeat dots if requested
  if (options?.repeatStart) {
    ctx.fillStyle = '#1b365d'
    ctx.fillRect(left + 6, staffTop, 2.5, tabHeight)
    ctx.beginPath()
    ctx.arc(left + 38, staffTop + lineGap * 1.5, 4.5, 0, Math.PI * 2)
    ctx.arc(left + 38, staffTop + lineGap * 3.5, 4.5, 0, Math.PI * 2)
    ctx.fill()
  }
  if (options?.repeatEnd) {
    ctx.fillStyle = '#1b365d'
    ctx.fillRect(right - 8.5, staffTop, 2.5, tabHeight)
    ctx.beginPath()
    ctx.arc(right - 18, staffTop + lineGap * 1.5, 4.5, 0, Math.PI * 2)
    ctx.arc(right - 18, staffTop + lineGap * 3.5, 4.5, 0, Math.PI * 2)
    ctx.fill()
  }

  // Draw chords, fret numbers, and lyrics per measure
  measures.forEach((measure, mIdx) => {
    const mLeft = left + mIdx * measureWidth
    const innerPadLeft = mIdx === 0 ? 52 : 24
    const innerWidth = measureWidth - innerPadLeft - 24

    // Chord name
    ctx.fillStyle = '#1b365d'
    ctx.font = '700 30px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(measure.chord, mLeft + innerPadLeft - 6, chordY)

    // Beats
    const beatCount = measure.beats.length
    const beatStep = innerWidth / Math.max(1, beatCount)
    measure.beats.forEach((strings, bIdx) => {
      const x = mLeft + innerPadLeft + beatStep * (bIdx + 0.5)
      strings.forEach((fret, stringIndex) => {
        if (fret === null) return
        const y = staffTop + stringIndex * lineGap
        ctx.fillStyle = '#faf9f5'
        ctx.fillRect(x - 14, y - 12, 28, 24)
        ctx.fillStyle = '#181817'
        ctx.font = '600 22px -apple-system, BlinkMacSystemFont, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(fret, x, y + 8)
      })
    })

    // Lyric underneath
    if (measure.lyric) {
      ctx.fillStyle = '#181817'
      ctx.font = '400 28px "QieJi Paper", "Songti SC", "PingFang SC", serif'
      ctx.textAlign = 'center'
      ctx.fillText(measure.lyric, mLeft + measureWidth / 2, staffTop + tabHeight + 52)
    }
  })
}

function createPaperCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = PAGE_WIDTH
  canvas.height = PAGE_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建示范谱画布')

  ctx.fillStyle = '#faf9f5'
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT)

  // Subtle paper border
  ctx.strokeStyle = '#e2e4d8'
  ctx.lineWidth = 2
  ctx.strokeRect(36, 36, PAGE_WIDTH - 72, PAGE_HEIGHT - 72)

  return [canvas, ctx]
}

const C_ARP = [
  [null, null, null, null, '3', null],
  [null, null, '0', null, null, null],
  [null, '1', null, null, null, null],
  [null, null, '0', null, null, null],
]
const F_ARP = [
  [null, null, null, '3', null, null],
  [null, null, '2', null, null, null],
  [null, '1', null, null, null, null],
  [null, null, '2', null, null, null],
]
const G_ARP = [
  [null, null, null, null, null, '3'],
  [null, null, '0', null, null, null],
  [null, '0', null, null, null, null],
  ['3', null, null, null, null, null],
]
const AM_ARP = [
  [null, null, null, null, '0', null],
  [null, null, '2', null, null, null],
  [null, '1', null, null, null, null],
  [null, null, '2', null, null, null],
]

async function renderPageOne(): Promise<{ blob: Blob; mimeType: PageMime }> {
  const [canvas, ctx] = createPaperCanvas()

  // Header
  ctx.fillStyle = '#181817'
  ctx.font = '500 54px "QieJi Paper", "Songti SC", "PingFang SC", serif'
  ctx.textAlign = 'center'
  ctx.fillText('小星星（弹唱示范谱）', PAGE_WIDTH / 2, 136)

  ctx.fillStyle = '#64715f'
  ctx.font = '400 24px "QieJi Paper", "Songti SC", "PingFang SC", serif'
  ctx.fillText('传统民谣（公共领域） · 仅作吉他谱夹功能体验', PAGE_WIDTH / 2, 182)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#4f4d47'
  ctx.fillText('1 = C   4/4 拍   Capo 2 品', 92, 248)
  ctx.textAlign = 'right'
  ctx.fillText('常用分解：T 3 2 3 · 第 1 / 2 页', PAGE_WIDTH - 92, 248)

  ctx.strokeStyle = '#e2e4d8'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(92, 272)
  ctx.lineTo(PAGE_WIDTH - 92, 272)
  ctx.stroke()

  // Upper half: Verse A
  drawTabSystem(ctx, 350, '主歌 A · 开场与第一段', [
    { chord: 'C', beats: C_ARP, lyric: '一 闪 一 闪' },
    { chord: 'F', beats: F_ARP, lyric: '亮 晶 晶' },
    { chord: 'C', beats: C_ARP, lyric: '满 天 都 是' },
    { chord: 'G', beats: G_ARP, lyric: '小 星 星' },
  ])

  drawTabSystem(ctx, 640, '主歌 A · 续段', [
    { chord: 'Am', beats: AM_ARP, lyric: '微 风 吹 过' },
    { chord: 'F', beats: F_ARP, lyric: '晚 空 轻' },
    { chord: 'G', beats: G_ARP, lyric: '拨 响 琴 弦' },
    { chord: 'C', beats: C_ARP, lyric: '慢慢 听' },
  ])

  // Dashed divider showing natural crop boundary
  ctx.save()
  ctx.strokeStyle = '#a5ad9d'
  ctx.setLineDash([8, 8])
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(92, 920)
  ctx.lineTo(PAGE_WIDTH - 92, 920)
  ctx.stroke()
  ctx.restore()

  // Lower half: Chorus B (Repeated section)
  drawTabSystem(
    ctx,
    1000,
    '|: 副歌 B · 反复段',
    [
      { chord: 'C', beats: C_ARP, lyric: '挂 在 天 上' },
      { chord: 'F', beats: F_ARP, lyric: '放 光 明' },
      { chord: 'C', beats: C_ARP, lyric: '好 像 许 多' },
      { chord: 'G', beats: G_ARP, lyric: '小 眼 睛' },
    ],
    { repeatStart: true, note: '第 2 页间奏后跳回此处再弹一遍' },
  )

  drawTabSystem(
    ctx,
    1300,
    '副歌 B · 收束 :|',
    [
      { chord: 'C', beats: C_ARP, lyric: '一 闪 一 闪' },
      { chord: 'F', beats: F_ARP, lyric: '亮 晶 晶' },
      { chord: 'G', beats: G_ARP, lyric: '满 天 都 是' },
      { chord: 'C', beats: C_ARP, lyric: '小 星 星' },
    ],
    { repeatEnd: true },
  )

  ctx.fillStyle = '#64715f'
  ctx.font = '400 22px "QieJi Paper", "Songti SC", "PingFang SC", serif'
  ctx.textAlign = 'center'
  ctx.fillText('— 1 —', PAGE_WIDTH / 2, PAGE_HEIGHT - 68)

  return canvasToBlob(canvas)
}

async function renderPageTwo(): Promise<{ blob: Blob; mimeType: PageMime }> {
  const [canvas, ctx] = createPaperCanvas()

  ctx.fillStyle = '#4f4d47'
  ctx.font = '400 24px "QieJi Paper", "Songti SC", "PingFang SC", serif'
  ctx.textAlign = 'left'
  ctx.fillText('小星星（弹唱示范谱）', 92, 118)
  ctx.textAlign = 'right'
  ctx.fillText('第 2 / 2 页', PAGE_WIDTH - 92, 118)

  ctx.strokeStyle = '#e2e4d8'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(92, 142)
  ctx.lineTo(PAGE_WIDTH - 92, 142)
  ctx.stroke()

  // Upper half: Interlude
  drawTabSystem(
    ctx,
    240,
    '间奏 · 第一遍结束后弹奏',
    [
      { chord: 'C', beats: C_ARP, lyric: '（器乐过渡）' },
      { chord: 'Am', beats: AM_ARP, lyric: '' },
      { chord: 'F', beats: F_ARP, lyric: '' },
      { chord: 'G', beats: G_ARP, lyric: '→ 跳回第 1 页副歌 B' },
    ],
    { note: '单向连续谱已自动接续第 1 页副歌 B' },
  )

  drawTabSystem(ctx, 540, '间奏 · 轻扫过渡', [
    { chord: 'C', beats: C_ARP, lyric: '' },
    { chord: 'G', beats: G_ARP, lyric: '' },
    { chord: 'Am', beats: AM_ARP, lyric: '' },
    { chord: 'G', beats: G_ARP, lyric: '准备进第二遍' },
  ])

  // Dashed divider
  ctx.save()
  ctx.strokeStyle = '#a5ad9d'
  ctx.setLineDash([8, 8])
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(92, 850)
  ctx.lineTo(PAGE_WIDTH - 92, 850)
  ctx.stroke()
  ctx.restore()

  // Lower half: Outro
  drawTabSystem(
    ctx,
    950,
    '尾奏 · 第二遍副歌结束后接此处',
    [
      { chord: 'F', beats: F_ARP, lyric: '晚 安 小 星 星' },
      { chord: 'G', beats: G_ARP, lyric: '渐 慢 收 尾' },
      { chord: 'Am', beats: AM_ARP, lyric: '' },
      { chord: 'C', beats: [['0', '1', '0', '2', '3', null], [null, null, null, null, null, null], [null, null, null, null, null, null], [null, null, null, null, null, null]], lyric: '琶音终止 ||' },
    ],
    { note: '演奏结束' },
  )

  ctx.fillStyle = '#64715f'
  ctx.font = '400 22px "QieJi Paper", "Songti SC", "PingFang SC", serif'
  ctx.textAlign = 'center'
  ctx.fillText('提示：演奏页点右侧/底部或按方向键 → / 空格前进半屏，也可以随时点右下角开启自动滚动', PAGE_WIDTH / 2, 1380)
  ctx.fillText('— 2 —', PAGE_WIDTH / 2, PAGE_HEIGHT - 68)

  return canvasToBlob(canvas)
}

const TWINKLE_ID = 'sample-twinkle-twinkle'
const TWINKLE_FIRST_PAGE = '小星星示范谱-第1页.webp'
const KE_BU_KE_YI_ID = 'sample-ke-bu-ke-yi'

async function keepExistingSample(id: string, legacyFirstPage?: string): Promise<boolean> {
  return db.transaction('rw', db.installedSamples, db.songs, db.pages, async () => {
    if (await db.installedSamples.get(id)) return true
    let song = await db.songs.get(id)
    if (!song && legacyFirstPage) {
      // Older releases assigned a random song ID to the built-in Twinkle Twinkle.
      const page = await db.pages.filter((item) => item.fileName === legacyFirstPage).first()
      if (page) song = await db.songs.get(page.songId)
    }
    if (!song) return false
    if (song.paperInk === undefined) await db.songs.update(song.id, { paperInk: true })
    await db.installedSamples.add({ id })
    return true
  })
}

async function saveSample(song: SongRecord, pages: ScorePageRecord[], score: PerformanceScoreRecord) {
  await db.transaction('rw', db.installedSamples, db.songs, db.pages, db.performanceScores, async () => {
    if (await db.installedSamples.get(song.id)) return
    await db.songs.add(song)
    await db.pages.bulkAdd(pages)
    await db.performanceScores.add(score)
    await db.installedSamples.add({ id: song.id })
  })
}

async function installTwinkle() {
  const songId = TWINKLE_ID
  const page1Id = `${songId}-p1`
  const page2Id = `${songId}-p2`
  const now = Date.now()

  const [img1, img2] = await Promise.all([renderPageOne(), renderPageTwo()])

  const song: SongRecord = {
    id: songId,
    title: '小星星（弹唱示范谱）',
    artist: '传统民谣 · 内置示范',
    createdAt: now,
    updatedAt: now,
    countdownSec: 3,
    lastPositionRatio: 0,
    selectedChordIds: ['C', 'F', 'G', 'Am'],
    capo: 2,
    keySignature: 'C',
    practicing: true,
    paperInk: true,
  }

  const pages: ScorePageRecord[] = [
    {
      id: page1Id,
      songId,
      order: 0,
      fileName: TWINKLE_FIRST_PAGE,
      mimeType: img1.mimeType,
      blob: img1.blob,
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      durationSec: 60,
    },
    {
      id: page2Id,
      songId,
      order: 1,
      fileName: '小星星示范谱-第2页.webp',
      mimeType: img2.mimeType,
      blob: img2.blob,
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      durationSec: 60,
    },
  ]

  const performanceScore: PerformanceScoreRecord = {
    songId,
    updatedAt: now,
    totalDurationSec: 120,
    items: [
      {
        id: `${songId}-s1`,
        pageId: page1Id,
        label: '主歌与副歌（第一遍）',
        rect: { x: 0, y: 0.02, width: 1, height: 0.94 },
      },
      {
        id: `${songId}-s2`,
        pageId: page2Id,
        label: '过渡间奏',
        rect: { x: 0, y: 0.04, width: 1, height: 0.44 },
      },
      {
        id: `${songId}-s3`,
        pageId: page1Id,
        label: '副歌反复（第二遍）',
        rect: { x: 0, y: 0.52, width: 1, height: 0.44 },
      },
      {
        id: `${songId}-s4`,
        pageId: page2Id,
        label: '收束尾奏',
        rect: { x: 0, y: 0.49, width: 1, height: 0.45 },
      },
    ],
  }

  await saveSample(song, pages, performanceScore)
}

async function installKeBuKeYi() {
  const songId = KE_BU_KE_YI_ID
  const files = await Promise.all([1, 2, 3, 4].map(async (number) => {
    const response = await fetch(`${import.meta.env.BASE_URL}samples/ke-bu-ke-yi/${number}.jpg`)
    if (!response.ok) throw new Error(`第 ${number} 页载入失败`)
    return new File([await response.blob()], `可不可以-第${number}页.jpg`, { type: 'image/jpeg' })
  }))

  // 使用原图导入流程，只读取尺寸，保留完整谱页、署名和水印。
  const imported = await importScoreFiles(files, () => {})
  const pages = imported.map((page, order) => ({ ...page, order, songId, durationSec: 60 }))
  const now = Date.now()
  await saveSample({
    id: songId,
    title: '可不可以',
    artist: '张紫豪 · 优咔音乐 · 青树编配',
    keySignature: 'C',
    capo: 1,
    selectedChordIds: ['G', 'Em', 'Am', 'C', 'E', 'C7'],
    createdAt: now,
    updatedAt: now,
    countdownSec: 3,
    lastPositionRatio: 0,
    practicing: true,
    paperInk: true,
  }, pages, {
    songId,
    updatedAt: now,
    totalDurationSec: pages.reduce((sum, page) => sum + page.durationSec, 0),
    items: pages.map((page) => ({
      id: `${songId}-s${page.order + 1}`,
      pageId: page.id,
      label: `第 ${page.order + 1} 页`,
      rect: { x: 0, y: 0, width: 1, height: 1 },
    })),
  })
}

let sampleSetup: Promise<void> | undefined

export function ensureBuiltInSamples() {
  sampleSetup ??= (async () => {
    if (!await keepExistingSample(TWINKLE_ID, TWINKLE_FIRST_PAGE)) await installTwinkle()
    if (!await keepExistingSample(KE_BU_KE_YI_ID)) await installKeBuKeYi()
  })().finally(() => {
    sampleSetup = undefined
  })
  return sampleSetup
}
