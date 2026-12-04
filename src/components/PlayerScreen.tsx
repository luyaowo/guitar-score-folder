import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { ArrowLeft, ChevronDown, ChevronUp, Guitar, Pause, Play, RotateCcw, X } from 'lucide-react'
import { CHORD_MAP } from '../chords'
import { getPerformanceScore, getSongBundle, updateSong } from '../db'
import type { CropRect, PerformanceScoreRecord, ScorePageRecord, SongBundle } from '../types'
import { formatCapo, formatDuration, formatKeySignature } from '../utils/format'
import { useBlobUrl } from '../hooks/useBlobUrl'
import BlobImage from './BlobImage'
import ChordDiagram from './ChordDiagram'
import CroppedBlobImage from './CroppedBlobImage'
import styles from './PlayerScreen.module.css'

interface PlayerScreenProps {
  songId: string
  onBack: () => void
}

interface WakeLockSentinelLike {
  release: () => Promise<void>
  released: boolean
}

type WakeLockNavigator = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>
  }
}

interface PlayableItem {
  id: string
  label: string
  page: ScorePageRecord
  rect?: CropRect
  durationSec: number
}

const STEP_VIEWPORT_RATIO = 0.6

export default function PlayerScreen({ songId, onBack }: PlayerScreenProps) {
  const [bundle, setBundle] = useState<SongBundle>()
  const [performanceScore, setPerformanceScore] = useState<PerformanceScoreRecord>()
  const [error, setError] = useState('')
  const [wakeLockWarning, setWakeLockWarning] = useState('')
  const [playing, setPlaying] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [activePage, setActivePage] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [chordsOpen, setChordsOpen] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<Array<HTMLElement | null>>([])
  const animationRef = useRef<number | undefined>(undefined)
  const elapsedRef = useRef(0)
  const startTimeRef = useRef(0)
  const lastUiUpdateRef = useRef(0)
  const activePageRef = useRef(0)
  const hideControlsTimerRef = useRef<number | undefined>(undefined)
  const countdownTimerRef = useRef<number | undefined>(undefined)
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const stepTargetRef = useRef<{ top: number; at: number } | null>(null)
  const audioUrl = useBlobUrl(bundle?.audio?.blob)

  useEffect(() => {
    let active = true
    void Promise.all([getSongBundle(songId), getPerformanceScore(songId)]).then(([result, score]) => {
      if (!active) return
      if (!result || result.pages.length === 0) {
        setError('这首谱子没有可演奏的页面')
        return
      }
      const pageMap = new Map(result.pages.map((page) => [page.id, page]))
      const validScoreItems = score?.items.filter((item) => pageMap.has(item.pageId)) ?? []
      const total = validScoreItems.length > 0
        ? score?.totalDurationSec ?? 0
        : result.pages.reduce((sum, page) => sum + page.durationSec, 0)
      const startElapsed = Math.max(0, Math.min(total, result.song.lastPositionRatio * total))
      elapsedRef.current = startElapsed
      setElapsed(startElapsed)
      setBundle(result)
      setPerformanceScore(validScoreItems.length > 0 ? { ...score!, items: validScoreItems } : undefined)
    })
    return () => { active = false }
  }, [songId])

  const playableItems = useMemo<PlayableItem[]>(() => {
    if (!bundle) return []
    if (!performanceScore || performanceScore.items.length === 0) {
      const sourceTotal = bundle.pages.reduce((sum, page) => sum + page.durationSec, 0) || 1
      const targetTotal = bundle.audio?.durationSec ?? sourceTotal
      return bundle.pages.map((page, index) => ({
        id: page.id,
        label: `第 ${index + 1} 页`,
        page,
        durationSec: targetTotal * page.durationSec / sourceTotal,
      }))
    }
    const pageMap = new Map(bundle.pages.map((page) => [page.id, page]))
    const expanded = performanceScore.items.flatMap((item) => {
      const page = pageMap.get(item.pageId)
      if (!page) return []
      const weight = (page.height * Math.max(0.01, item.rect.height)) / (page.width * Math.max(0.01, item.rect.width))
      return [{ item, page, weight }]
    })
    const totalWeight = expanded.reduce((sum, entry) => sum + entry.weight, 0) || 1
    return expanded.map(({ item, page, weight }) => ({
      id: item.id,
      label: item.label,
      page,
      rect: item.rect,
      durationSec: item.startSec !== undefined && item.endSec !== undefined
        ? Math.max(0.1, item.endSec - item.startSec)
        : performanceScore.totalDurationSec * weight / totalWeight,
    }))
  }, [bundle, performanceScore])

  const totalDuration = useMemo(
    () => playableItems.reduce((total, item) => total + item.durationSec, 0),
    [playableItems],
  )

  const selectedChords = useMemo(() => (
    bundle?.song.selectedChordIds
      .map((id) => CHORD_MAP.get(id))
      .filter((chord) => chord !== undefined) ?? []
  ), [bundle?.song.selectedChordIds])

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current
    wakeLockRef.current = null
    if (sentinel && !sentinel.released) await sentinel.release().catch(() => undefined)
  }, [])

  const requestWakeLock = useCallback(async () => {
    if (wakeLockRef.current && !wakeLockRef.current.released) return
    const wakeNavigator = navigator as WakeLockNavigator
    if (!wakeNavigator.wakeLock) {
      setWakeLockWarning('当前环境不能保持屏幕常亮，请暂时关闭 iPad 自动锁定')
      return
    }
    try {
      wakeLockRef.current = await wakeNavigator.wakeLock.request('screen')
      setWakeLockWarning('')
    } catch {
      setWakeLockWarning('屏幕常亮被系统拒绝，请检查低电量模式或自动锁定设置')
    }
  }, [])

  useEffect(() => {
    if (!bundle) return
    void requestWakeLock()
  }, [bundle, requestWakeLock])

  const showControls = useCallback(() => {
    setControlsVisible(true)
    window.clearTimeout(hideControlsTimerRef.current)
    if (playing && countdown === null && !chordsOpen) {
      hideControlsTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3000)
    }
  }, [chordsOpen, countdown, playing])

  useEffect(() => {
    showControls()
    return () => window.clearTimeout(hideControlsTimerRef.current)
  }, [showControls])

  const scrollForElapsed = useCallback((seconds: number) => {
    if (!bundle || !stageRef.current || playableItems.length === 0) return
    let cumulative = 0
    let pageIndex = playableItems.length - 1
    let localProgress = 1
    for (let index = 0; index < playableItems.length; index += 1) {
      const pageDuration = playableItems[index].durationSec
      if (seconds <= cumulative + pageDuration) {
        pageIndex = index
        localProgress = Math.max(0, Math.min(1, (seconds - cumulative) / pageDuration))
        break
      }
      cumulative += pageDuration
    }

    if (activePageRef.current !== pageIndex) {
      activePageRef.current = pageIndex
      setActivePage(pageIndex)
    }

    const stage = stageRef.current
    const page = pageRefs.current[pageIndex]
    if (!page) return
    const startTop = Math.max(0, page.offsetTop - 20)
    const nextPage = pageRefs.current[pageIndex + 1]
    const endTop = nextPage
      ? Math.max(startTop, nextPage.offsetTop - 20)
      : Math.max(startTop, stage.scrollHeight - stage.clientHeight)
    stage.scrollTop = startTop + (endTop - startTop) * localProgress
  }, [bundle, playableItems])

  const syncPositionFromScroll = useCallback((targetScrollTop?: number) => {
    const stage = stageRef.current
    if (!stage || playableItems.length === 0) return
    const maxScrollTop = Math.max(0, stage.scrollHeight - stage.clientHeight)
    const currentTop = Math.max(0, Math.min(maxScrollTop, targetScrollTop ?? stage.scrollTop))

    let cumulative = 0
    let pageIndex = playableItems.length - 1
    let matchedElapsed = totalDuration

    for (let index = 0; index < playableItems.length; index += 1) {
      const page = pageRefs.current[index]
      if (!page) {
        cumulative += playableItems[index].durationSec
        continue
      }
      const startTop = Math.max(0, page.offsetTop - 20)
      const nextPage = pageRefs.current[index + 1]
      const endTop = nextPage
        ? Math.max(startTop, nextPage.offsetTop - 20)
        : Math.max(startTop, maxScrollTop)

      if (currentTop <= endTop || index === playableItems.length - 1) {
        pageIndex = index
        const span = Math.max(1, endTop - startTop)
        const localProgress = maxScrollTop <= 0 ? 1 : Math.max(0, Math.min(1, (currentTop - startTop) / span))
        matchedElapsed = Math.max(0, Math.min(totalDuration, cumulative + playableItems[index].durationSec * localProgress))
        break
      }
      cumulative += playableItems[index].durationSec
    }

    elapsedRef.current = matchedElapsed
    setElapsed(matchedElapsed)
    setCompleted(maxScrollTop > 0 && currentTop >= maxScrollTop - 2)
    if (activePageRef.current !== pageIndex) {
      activePageRef.current = pageIndex
      setActivePage(pageIndex)
    }
  }, [playableItems, totalDuration])

  useEffect(() => {
    if (!bundle) return
    const frame = window.requestAnimationFrame(() => scrollForElapsed(elapsedRef.current))
    return () => window.cancelAnimationFrame(frame)
  }, [bundle, scrollForElapsed])

  useEffect(() => {
    if (!playing || !bundle) return
    const audio = audioRef.current
    if (audio) {
      audio.currentTime = Math.min(audio.duration || totalDuration, elapsedRef.current)
      void audio.play().catch(() => {
        setPlaying(false)
        setControlsVisible(true)
        setWakeLockWarning('参考歌曲未能自动播放，请再点一次播放')
      })
    }
    startTimeRef.current = performance.now() - elapsedRef.current * 1000
    const tick = (now: number) => {
      const nextElapsed = Math.min(totalDuration, audio ? audio.currentTime : (now - startTimeRef.current) / 1000)
      elapsedRef.current = nextElapsed
      scrollForElapsed(nextElapsed)

      if (now - lastUiUpdateRef.current > 120 || nextElapsed >= totalDuration) {
        lastUiUpdateRef.current = now
        setElapsed(nextElapsed)
      }

      if (nextElapsed >= totalDuration) {
        audio?.pause()
        setPlaying(false)
        setCompleted(true)
        setControlsVisible(true)
        return
      }
      animationRef.current = window.requestAnimationFrame(tick)
    }
    animationRef.current = window.requestAnimationFrame(tick)
    return () => {
      if (animationRef.current !== undefined) window.cancelAnimationFrame(animationRef.current)
    }
  }, [bundle, playing, scrollForElapsed, totalDuration])

  const savePosition = useCallback(async () => {
    if (!bundle || totalDuration <= 0) return
    const ratio = Math.max(0, Math.min(1, elapsedRef.current / totalDuration))
    const nextSong = { ...bundle.song, lastPositionRatio: ratio, updatedAt: Date.now() }
    setBundle({ ...bundle, song: nextSong })
    await updateSong(nextSong).catch(() => undefined)
  }, [bundle, totalDuration])

  const pausePlayback = useCallback(() => {
    if (!playing) return
    audioRef.current?.pause()
    setPlaying(false)
    setControlsVisible(true)
    window.clearTimeout(hideControlsTimerRef.current)
    void savePosition()
  }, [playing, savePosition])

  const cancelCountdown = useCallback(() => {
    window.clearInterval(countdownTimerRef.current)
    setCountdown(null)
  }, [])

  const stepStage = useCallback((direction: 1 | -1) => {
    const stage = stageRef.current
    if (!stage) return
    if (countdown !== null) cancelCountdown()
    if (playing) pausePlayback()
    void requestWakeLock()

    const maxScrollTop = Math.max(0, stage.scrollHeight - stage.clientHeight)
    const stepDistance = Math.max(180, Math.round(stage.clientHeight * STEP_VIEWPORT_RATIO))
    const now = performance.now()
    const baseTop = stepTargetRef.current && now - stepTargetRef.current.at < 420
      ? stepTargetRef.current.top
      : stage.scrollTop
    const nextTop = Math.max(0, Math.min(maxScrollTop, baseTop + direction * stepDistance))
    stepTargetRef.current = { top: nextTop, at: now }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.scrollTo({ top: nextTop, behavior: reduceMotion ? 'auto' : 'smooth' })
    syncPositionFromScroll(nextTop)
  }, [cancelCountdown, countdown, pausePlayback, playing, requestWakeLock, syncPositionFromScroll])

  const restart = useCallback(() => {
    audioRef.current?.pause()
    if (audioRef.current) audioRef.current.currentTime = 0
    stepTargetRef.current = null
    setPlaying(false)
    setCompleted(false)
    elapsedRef.current = 0
    setElapsed(0)
    activePageRef.current = 0
    setActivePage(0)
    scrollForElapsed(0)
    setControlsVisible(true)
  }, [scrollForElapsed])

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        pausePlayback()
        void releaseWakeLock()
      } else if (bundle) {
        void requestWakeLock()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [bundle, pausePlayback, releaseWakeLock, requestWakeLock])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        if (chordsOpen) setChordsOpen(false)
        else if (countdown !== null) cancelCountdown()
        else if (playing) pausePlayback()
        return
      }
      if (chordsOpen) return

      const target = event.target as HTMLElement | null
      const onInteractive = Boolean(target?.closest('button, input, select, textarea, a'))

      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === 'ArrowDown') {
        event.preventDefault()
        stepStage(1)
        return
      }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp' || event.key === 'ArrowUp') {
        event.preventDefault()
        stepStage(-1)
        return
      }
      if ((event.key === ' ' || event.code === 'Space') && !onInteractive) {
        event.preventDefault()
        stepStage(1)
        return
      }
      if (event.key === 'Home') {
        event.preventDefault()
        restart()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [cancelCountdown, chordsOpen, countdown, pausePlayback, playing, restart, stepStage])

  useEffect(() => () => {
    if (animationRef.current !== undefined) window.cancelAnimationFrame(animationRef.current)
    window.clearInterval(countdownTimerRef.current)
    window.clearTimeout(hideControlsTimerRef.current)
    void releaseWakeLock()
  }, [releaseWakeLock])

  const startPlayback = () => {
    if (!bundle || countdown !== null) return
    stepTargetRef.current = null
    if (completed || elapsedRef.current >= totalDuration) {
      elapsedRef.current = 0
      setElapsed(0)
      setCompleted(false)
      scrollForElapsed(0)
    }
    void requestWakeLock()
    const audio = audioRef.current
    if (audio) {
      audio.currentTime = elapsedRef.current
      audio.muted = true
      void audio.play().then(() => {
        audio.pause()
        audio.muted = false
      }).catch(() => { audio.muted = false })
    }
    let remaining = bundle.song.countdownSec
    setCountdown(remaining)
    setControlsVisible(true)
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        window.clearInterval(countdownTimerRef.current)
        setCountdown(null)
        setPlaying(true)
      } else {
        setCountdown(remaining)
      }
    }, 1000)
  }

  const handleStageClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (countdown !== null) {
      cancelCountdown()
      return
    }
    if (playing) {
      pausePlayback()
      return
    }
    const bounds = event.currentTarget.getBoundingClientRect()
    const xRatio = (event.clientX - bounds.left) / Math.max(1, bounds.width)
    const yRatio = (event.clientY - bounds.top) / Math.max(1, bounds.height)
    if (xRatio <= 0.24) {
      stepStage(-1)
    } else if (xRatio >= 0.76 || yRatio >= 0.72) {
      stepStage(1)
    } else {
      setControlsVisible((visible) => !visible)
    }
  }

  const handleManualScroll = () => {
    if (playing) return
    syncPositionFromScroll()
  }

  const handleBack = async () => {
    audioRef.current?.pause()
    setPlaying(false)
    window.clearInterval(countdownTimerRef.current)
    if (!playing) syncPositionFromScroll()
    await releaseWakeLock()
    await savePosition()
    onBack()
  }

  if (error) {
    return <main className={styles.errorPage}><p>{error}</p><button type="button" onClick={onBack}>返回</button></main>
  }
  if (!bundle) return <main className={styles.errorPage}><p>正在铺开谱子…</p></main>

  const progress = totalDuration > 0 ? elapsed / totalDuration : 0
  const guitarMeta = [formatCapo(bundle.song.capo), formatKeySignature(bundle.song.keySignature)].filter(Boolean).join(' · ')
  const statusMeta = performanceScore ? `连续谱 · ${Math.round(progress * 100)}%` : `第 ${activePage + 1} / ${playableItems.length} 页`

  return (
    <main className={styles.player} onPointerMove={showControls}>
      {audioUrl ? <audio ref={audioRef} src={audioUrl} preload="metadata" /> : null}
      <div
        ref={stageRef}
        className={styles.stage}
        onClick={handleStageClick}
        onScroll={handleManualScroll}
        onTouchMove={pausePlayback}
        onWheel={pausePlayback}
        aria-label={playing ? '点按暂停自动滚动' : '点右侧或底部前进半屏，点左侧回退半屏，点中间显隐控制栏'}
      >
        <div className={styles.scoreStack}>
          {playableItems.map((item, index) => (
            <article
              key={item.id}
              ref={(element) => { pageRefs.current[index] = element }}
              className={performanceScore ? styles.scoreSlice : styles.scorePage}
              aria-label={performanceScore ? `${item.label}，连续谱第 ${index + 1} 段` : `第 ${index + 1} 页，共 ${playableItems.length} 页`}
            >
              {performanceScore && item.rect ? (
                <CroppedBlobImage
                  blob={item.page.blob}
                  sourceWidth={item.page.width}
                  sourceHeight={item.page.height}
                  rect={item.rect}
                  alt={`${bundle.song.title} ${item.label}`}
                  className={styles.scoreCrop}
                  loading={index < 3 ? 'eager' : 'lazy'}
                  paperInk={Boolean(bundle.song.paperInk)}
                />
              ) : (
                <>
                  <div className={styles.pageNumber}>{index + 1}</div>
                  <BlobImage blob={item.page.blob} alt={`${bundle.song.title} 第 ${index + 1} 页`} className={styles.scoreImage} loading={index < 2 ? 'eager' : 'lazy'} paperInk={Boolean(bundle.song.paperInk)} />
                </>
              )}
            </article>
          ))}
          <div className={styles.endMark}><span>演奏结束</span><strong>{bundle.song.title}</strong></div>
        </div>
      </div>

      <header className={`${styles.playerHeader} ${controlsVisible ? styles.controlsShown : styles.controlsHidden}`} onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={() => void handleBack()} aria-label="返回演奏准备"><ArrowLeft size={21} /></button>
        <div>
          <strong>{bundle.song.title}</strong>
          <span>{guitarMeta ? `${guitarMeta} · ${statusMeta}` : statusMeta}</span>
        </div>
        <button type="button" onClick={() => setChordsOpen(true)} disabled={selectedChords.length === 0} aria-label="打开本曲和弦卡"><Guitar size={21} /></button>
      </header>

      {wakeLockWarning ? <div className={styles.wakeWarning}>{wakeLockWarning}</div> : null}

      {countdown !== null ? (
        <button className={styles.countdown} type="button" onClick={cancelCountdown} aria-label="取消倒数">
          <span>把手放回琴上</span><strong>{countdown}</strong><small>点一下取消</small>
        </button>
      ) : null}

      <div className={`${styles.controls} ${controlsVisible ? styles.controlsShown : styles.controlsHidden}`} onClick={(event) => event.stopPropagation()}>
        <div className={styles.progressTrack}><span style={{ transform: `scaleX(${progress})` }} /></div>
        <button type="button" onClick={restart} aria-label="回到开头"><RotateCcw size={20} /></button>
        <button type="button" onClick={() => stepStage(-1)} aria-label="回退半屏（左键 / PageUp）"><ChevronUp size={22} /></button>
        <div className={styles.time}><span>{formatDuration(elapsed)}</span><i>/</i><span>{formatDuration(totalDuration)}</span></div>
        <button type="button" onClick={() => stepStage(1)} aria-label="前进半屏（右键 / PageDown / 空格）"><ChevronDown size={22} /></button>
        <button
          type="button"
          className={styles.mainControl}
          onClick={playing ? pausePlayback : startPlayback}
          aria-label={playing ? '暂停自动滚动' : completed ? '重新自动滚动' : '开始自动滚动'}
        >
          {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
      </div>

      <section className={`${styles.chordDrawer} ${chordsOpen ? styles.drawerOpen : ''}`} aria-hidden={!chordsOpen}>
        <div className={styles.drawerHeader}>
          <div><span>本曲和弦</span><strong>{bundle.song.title}</strong></div>
          <button type="button" onClick={() => setChordsOpen(false)} aria-label="关闭和弦卡"><X size={21} /></button>
        </div>
        <p>这里展示常用指法，不代表和弦只有这一种按法。</p>
        <div className={styles.drawerGrid}>
          {selectedChords.map((chord) => <ChordDiagram key={chord.id} chord={chord} compact />)}
        </div>
      </section>
      {chordsOpen ? <button className={styles.drawerScrim} type="button" onClick={() => setChordsOpen(false)} aria-label="关闭和弦卡" /> : null}
    </main>
  )
}
