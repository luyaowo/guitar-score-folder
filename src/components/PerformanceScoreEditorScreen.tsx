import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, Crop, Layers3, Maximize2, Play, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { deletePerformanceScore, getPerformanceScore, getSongBundle, savePerformanceScore } from '../db'
import type { CropRect, PerformanceScoreItem, PerformanceScoreRecord, ScorePageRecord, SongBundle } from '../types'
import { formatDuration } from '../utils/format'
import BlobImage from './BlobImage'
import CroppedBlobImage from './CroppedBlobImage'
import styles from './PerformanceScoreEditorScreen.module.css'

interface PerformanceScoreEditorScreenProps {
  songId: string
  onBack: () => void
  onPlay: () => void
}

type CropMode = 'band' | 'free'

const FULL_PAGE: CropRect = { x: 0, y: 0, width: 1, height: 1 }
const MIN_SELECTION = 0.025

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

function createId() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function isFullPage(rect: CropRect) {
  return rect.x <= 0.005 && rect.y <= 0.005 && rect.width >= 0.995 && rect.height >= 0.995
}

export default function PerformanceScoreEditorScreen({ songId, onBack, onPlay }: PerformanceScoreEditorScreenProps) {
  const [bundle, setBundle] = useState<SongBundle>()
  const [items, setItems] = useState<PerformanceScoreItem[]>([])
  const [activePageId, setActivePageId] = useState('')
  const [selection, setSelection] = useState<CropRect>(FULL_PAGE)
  const [cropMode, setCropMode] = useState<CropMode>('band')
  const [editingItemId, setEditingItemId] = useState<string>()
  const [hasSavedScore, setHasSavedScore] = useState(false)
  const [totalDurationSec, setTotalDurationSec] = useState(240)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const dragStartRef = useRef<{ x: number; y: number } | undefined>(undefined)

  useEffect(() => {
    let active = true
    void Promise.all([getSongBundle(songId), getPerformanceScore(songId)]).then(([nextBundle, score]) => {
      if (!active) return
      if (!nextBundle || nextBundle.pages.length === 0) {
        setError('这首谱子没有可以整理的页面')
        return
      }
      setBundle(nextBundle)
      setActivePageId(nextBundle.pages[0].id)
      setItems(score?.items ?? [])
      setHasSavedScore(Boolean(score && score.items.length > 0))
      setTotalDurationSec(score?.totalDurationSec ?? nextBundle.audio?.durationSec ?? nextBundle.pages.reduce((sum, page) => sum + page.durationSec, 0))
    })
    return () => { active = false }
  }, [songId])

  const pageMap = useMemo(() => new Map(bundle?.pages.map((page) => [page.id, page]) ?? []), [bundle?.pages])
  const activePage = pageMap.get(activePageId) ?? bundle?.pages[0]
  const activePageIndex = bundle && activePage ? bundle.pages.findIndex((page) => page.id === activePage.id) : 0

  const pointFromEvent = (event: ReactPointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    return {
      x: clamp((event.clientX - bounds.left) / bounds.width),
      y: clamp((event.clientY - bounds.top) / bounds.height),
    }
  }

  const startSelection = (event: ReactPointerEvent<HTMLDivElement>) => {
    const point = pointFromEvent(event)
    dragStartRef.current = point
    event.currentTarget.setPointerCapture(event.pointerId)
    if (cropMode === 'band') {
      setSelection({ x: 0, y: point.y, width: 1, height: MIN_SELECTION })
    } else {
      setSelection({ x: point.x, y: point.y, width: MIN_SELECTION, height: MIN_SELECTION })
    }
  }

  const moveSelection = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return
    const start = dragStartRef.current
    const point = pointFromEvent(event)
    const y = Math.min(start.y, point.y)
    const height = Math.max(MIN_SELECTION, Math.abs(point.y - start.y))
    if (cropMode === 'band') {
      setSelection({ x: 0, y, width: 1, height })
    } else {
      const x = Math.min(start.x, point.x)
      setSelection({
        x,
        y,
        width: Math.max(MIN_SELECTION, Math.abs(point.x - start.x)),
        height,
      })
    }
  }

  const endSelection = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return
    dragStartRef.current = undefined
    event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const choosePage = (page: ScorePageRecord) => {
    setActivePageId(page.id)
    setSelection(FULL_PAGE)
    setEditingItemId(undefined)
    setSaved(false)
  }

  const commitSelection = () => {
    if (!activePage) return
    if (editingItemId) {
      setItems((current) => current.map((item) => item.id === editingItemId
        ? { ...item, pageId: activePage.id, rect: selection }
        : item))
      setEditingItemId(undefined)
    } else {
      const pageNum = activePageIndex + 1
      const label = isFullPage(selection) ? `第 ${pageNum} 页` : `第 ${pageNum} 页 · 片段`
      setItems((current) => [...current, {
        id: createId(),
        pageId: activePage.id,
        label,
        rect: selection,
      }])
    }
    setSaved(false)
  }

  const fillAllPagesInOrder = () => {
    if (!bundle || bundle.pages.length === 0) return
    if (items.length > 0 && !window.confirm('按原谱页序重置当前演奏顺序？')) return
    setItems(bundle.pages.map((page, index) => ({
      id: createId(),
      pageId: page.id,
      label: `第 ${index + 1} 页`,
      rect: { ...FULL_PAGE },
    })))
    setEditingItemId(undefined)
    setSaved(false)
    setError('')
  }

  const editItem = (item: PerformanceScoreItem) => {
    setEditingItemId(item.id)
    setActivePageId(item.pageId)
    setSelection(item.rect)
    setCropMode(item.rect.x > 0.005 || item.rect.width < 0.995 ? 'free' : 'band')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const moveItem = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= items.length) return
    setItems((current) => {
      const next = [...current]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
    setSaved(false)
  }

  const duplicateItem = (index: number) => {
    setItems((current) => {
      const next = [...current]
      const source = current[index]
      next.splice(index + 1, 0, { ...source, id: createId(), label: `${source.label} · 反复` })
      return next
    })
    setSaved(false)
  }

  const removeItem = (itemId: string) => {
    setItems((current) => current.filter((item) => item.id !== itemId))
    if (editingItemId === itemId) setEditingItemId(undefined)
    setSaved(false)
  }

  const save = async (): Promise<boolean> => {
    if (!bundle || items.length === 0) {
      setError('请先把至少一个片段加入时间线')
      return false
    }
    const validItems = items.filter((item) => pageMap.has(item.pageId))
    if (validItems.length === 0) {
      setError('时间线中的原谱页已经不存在，请重新选择片段')
      return false
    }
    setSaving(true)
    setError('')
    try {
      const score: PerformanceScoreRecord = {
        songId,
        updatedAt: Date.now(),
        totalDurationSec,
        items: validItems,
      }
      await savePerformanceScore(score)
      setItems(validItems)
      setHasSavedScore(true)
      setSaved(true)
      window.setTimeout(() => setSaved(false), 1800)
      return true
    } catch {
      setError('连续谱保存失败，请检查设备剩余空间后重试')
      return false
    } finally {
      setSaving(false)
    }
  }

  const saveAndPlay = async () => {
    if (await save()) onPlay()
  }

  const clearRoute = async () => {
    if (!window.confirm('清除这份连续谱路线，恢复按原谱顺序演奏？原谱页面不会被删除。')) return
    setSaving(true)
    setError('')
    try {
      await deletePerformanceScore(songId)
      setItems([])
      setHasSavedScore(false)
      setEditingItemId(undefined)
      setSaved(false)
    } catch {
      setError('恢复原谱失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  if (error && !bundle) {
    return <main className={styles.statePage}><p>{error}</p><button type="button" onClick={onBack}>返回</button></main>
  }
  if (!bundle || !activePage) return <main className={styles.statePage}><p>正在展开原谱…</p></main>

  const selectionIsFullPage = isFullPage(selection)

  return (
    <main id="main-content" className={styles.page}>
      <header className={styles.topBar}>
        <button type="button" className={styles.backButton} onClick={onBack}><ArrowLeft size={19} />演奏准备</button>
        <div className={styles.topTitle}><span>{bundle.song.title}</span><small>单向连续谱</small></div>
        <button type="button" className={styles.saveTopButton} onClick={() => void save()} disabled={saving}>
          {saved ? <Check size={17} /> : <Save size={17} />}{saved ? '已保存' : '保存'}
        </button>
      </header>

      <div className={styles.editorContext}>
        <h1>展开单向演奏路线</h1>
        <p>一键按原页铺开再复制反复页，或上下横切局部段落；演奏时只往前走，不再往回翻。原谱不会被修改。</p>
      </div>

      <div className={styles.workspace}>
        <section className={styles.sourcePanel} aria-labelledby="source-title">
          <div className={styles.panelHeading}>
            <div>
              <p>原谱 · 第 {activePageIndex + 1} 页</p>
              <h2 id="source-title">{cropMode === 'band' ? '上下横切或整页加入' : '自由框选片段'}</h2>
            </div>
            <div className={styles.cropModeToggle} role="group" aria-label="选择方式">
              <button
                type="button"
                className={cropMode === 'band' ? styles.cropModeActive : ''}
                onClick={() => {
                  setCropMode('band')
                  setSelection((current) => ({ ...current, x: 0, width: 1 }))
                }}
              >
                上下横切
              </button>
              <button
                type="button"
                className={cropMode === 'free' ? styles.cropModeActive : ''}
                onClick={() => setCropMode('free')}
              >
                自由框选
              </button>
            </div>
          </div>

          <div className={styles.pageTabs} aria-label="原谱页面">
            {bundle.pages.map((page, index) => (
              <button
                key={page.id}
                type="button"
                className={page.id === activePage.id ? styles.pageTabActive : styles.pageTab}
                onClick={() => choosePage(page)}
              >
                <BlobImage blob={page.blob} alt="" className={styles.pageTabImage} />
                <span>{index + 1}</span>
              </button>
            ))}
          </div>

          <div className={styles.selectionDesk}>
            <div
              className={`${styles.sourcePaper} ${cropMode === 'band' ? styles.sourcePaperBand : ''}`}
              style={{ aspectRatio: `${activePage.width} / ${activePage.height}` }}
              onPointerDown={startSelection}
              onPointerMove={moveSelection}
              onPointerUp={endSelection}
              onPointerCancel={endSelection}
            >
              <BlobImage blob={activePage.blob} alt={`${bundle.song.title} 原谱`} className={styles.sourceImage} loading="eager" />
              <div
                className={styles.selectionBox}
                style={{
                  left: `${selection.x * 100}%`,
                  top: `${selection.y * 100}%`,
                  width: `${selection.width * 100}%`,
                  height: `${selection.height * 100}%`,
                }}
              >
                <span>{editingItemId ? '正在调整' : selectionIsFullPage ? '整页' : '选中段落'}</span>
              </div>
            </div>
          </div>

          <div className={styles.selectionActions}>
            <p>
              <Crop size={16} aria-hidden="true" />
              {cropMode === 'band'
                ? '在谱面上上下滑动切出局部段落，需要整页时直接加入。'
                : '在谱面上拖动框选区域，需要整页时点右侧恢复整页。'}
            </p>
            <div className={styles.selectionButtons}>
              {!selectionIsFullPage ? (
                <button type="button" className={styles.secondaryActionButton} onClick={() => setSelection(FULL_PAGE)}>
                  <Maximize2 size={16} />选整页
                </button>
              ) : null}
              {editingItemId ? (
                <button type="button" className={styles.secondaryActionButton} onClick={() => { setEditingItemId(undefined); setSelection(FULL_PAGE) }}>
                  取消调整
                </button>
              ) : null}
              <button type="button" className={styles.addButton} onClick={commitSelection}>
                {editingItemId ? <Check size={17} /> : <Plus size={17} />}
                {editingItemId ? '更新片段' : selectionIsFullPage ? `加入第 ${activePageIndex + 1} 页` : '加入这段'}
              </button>
            </div>
          </div>
        </section>

        <aside className={styles.timelinePanel} aria-labelledby="timeline-title">
          <div className={styles.panelHeading}>
            <div><p>连续谱</p><h2 id="timeline-title">演奏顺序</h2></div>
            <div className={styles.timelineMeta}>
              <span>{items.length} 段</span>
              {items.length > 0 ? (
                <button type="button" className={styles.resetRouteButton} onClick={fillAllPagesInOrder}>
                  按原页重置
                </button>
              ) : null}
            </div>
          </div>

          {items.length === 0 ? (
            <div className={styles.emptyTimeline}>
              <strong>10 秒展开单向路线</strong>
              <p>先按原谱页序全部铺开，再点击上方页码把反复页追加到后面即可。</p>
              <button type="button" className={styles.quickFillButton} onClick={fillAllPagesInOrder}>
                <Layers3 size={18} aria-hidden="true" />按原页序铺开全部 {bundle.pages.length} 页
              </button>
            </div>
          ) : (
            <ol className={styles.timelineList}>
              {items.map((item, index) => {
                const page = pageMap.get(item.pageId)
                if (!page) return null
                return (
                  <li key={item.id} className={editingItemId === item.id ? styles.timelineItemEditing : ''}>
                    <button type="button" className={styles.clipPreview} onClick={() => editItem(item)} aria-label={`调整${item.label}`}>
                      <CroppedBlobImage blob={page.blob} sourceWidth={page.width} sourceHeight={page.height} rect={item.rect} alt="" />
                    </button>
                    <div className={styles.clipDetails}>
                      <span>
                        {String(index + 1).padStart(2, '0')} · 原谱第 {page.order + 1} 页
                        {item.startSec !== undefined && item.endSec !== undefined
                          ? ` · ${formatDuration(item.startSec)}–${formatDuration(item.endSec)}`
                          : ''}
                      </span>
                      <input
                        value={item.label}
                        onChange={(event) => {
                          const label = event.target.value
                          setItems((current) => current.map((currentItem) => currentItem.id === item.id ? { ...currentItem, label } : currentItem))
                          setSaved(false)
                        }}
                        aria-label={`第 ${index + 1} 个片段名称`}
                      />
                    </div>
                    <div className={styles.clipActions}>
                      <button type="button" onClick={() => moveItem(index, -1)} disabled={index === 0} aria-label="向前移动"><ArrowUp size={16} /></button>
                      <button type="button" onClick={() => moveItem(index, 1)} disabled={index === items.length - 1} aria-label="向后移动"><ArrowDown size={16} /></button>
                      <button type="button" onClick={() => duplicateItem(index)} aria-label="复制为下一段"><Copy size={16} /></button>
                      <button type="button" onClick={() => removeItem(item.id)} aria-label="删除片段"><Trash2 size={16} /></button>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}

          <div className={styles.durationCard}>
            <div><span>自动滚动预计时长</span><strong>{formatDuration(totalDurationSec)}</strong></div>
            <input
              type="range"
              min="60"
              max="1800"
              step="30"
              value={totalDurationSec}
              onChange={(event) => { setTotalDurationSec(Number(event.target.value)); setSaved(false) }}
              aria-label="连续谱预计演奏时长"
              disabled={Boolean(bundle.audio)}
            />
            <small>{bundle.audio ? '已按参考音频时长对齐；演奏时也可随时改用半屏步进' : '仅在开启自动滚动时生效，手动步进和脚踏板不受影响'}</small>
          </div>

          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <button type="button" className={styles.previewButton} onClick={() => void saveAndPlay()} disabled={saving || items.length === 0}>
            <Play size={19} fill="currentColor" />保存并进入演奏
          </button>
          {hasSavedScore ? (
            <button type="button" className={styles.clearRouteButton} onClick={() => void clearRoute()} disabled={saving}>
              <RotateCcw size={16} aria-hidden="true" />清除路线，恢复按原谱演奏
            </button>
          ) : null}
        </aside>
      </div>
    </main>
  )
}
