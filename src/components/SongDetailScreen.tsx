import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Bookmark, Check, ChevronDown, ChevronUp, Clock3, Edit3, Gauge, Guitar, Minus, Music2, Play, Plus, Save, SlidersHorizontal, X } from 'lucide-react'
import { CHORDS, CHORD_MAP } from '../chords'
import { deletePerformanceScore, getPerformanceScore, getSongBundle, savePerformanceScore, updatePages, updateSong } from '../db'
import type { PerformanceScoreRecord, ScorePageRecord, SongBundle } from '../types'
import { CAPO_FRETS, formatCapo, formatDuration, formatKeySignature, GUITAR_KEYS } from '../utils/format'
import BlobImage from './BlobImage'
import ChordDiagram from './ChordDiagram'
import PaperSelect from './PaperSelect'
import styles from './SongDetailScreen.module.css'

interface SongDetailScreenProps {
  songId: string
  onBack: () => void
  onEdit: () => void
  onArrange: () => void
  onPlay: () => void
}

export default function SongDetailScreen({ songId, onBack, onEdit, onArrange, onPlay }: SongDetailScreenProps) {
  const [bundle, setBundle] = useState<SongBundle>()
  const [performanceScore, setPerformanceScore] = useState<PerformanceScoreRecord>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showAllChords, setShowAllChords] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    let active = true
    void Promise.all([getSongBundle(songId), getPerformanceScore(songId)]).then(([result, score]) => {
      if (!active) return
      if (!result) setError('没有找到这首谱子')
      else {
        setBundle(result)
        setPerformanceScore(score)
      }
    })
    return () => { active = false }
  }, [songId])

  const totalDuration = useMemo(
    () => bundle?.audio?.durationSec ?? performanceScore?.totalDurationSec ?? bundle?.pages.reduce((total, page) => total + page.durationSec, 0) ?? 0,
    [bundle?.audio?.durationSec, bundle?.pages, performanceScore?.totalDurationSec],
  )

  const setTotalMinutes = (minutes: number) => {
    if (!bundle) return
    if (bundle.audio) return
    const totalSeconds = Math.max(60, Math.min(1800, Math.round(minutes * 60)))
    if (performanceScore) {
      setPerformanceScore({ ...performanceScore, totalDurationSec: totalSeconds })
      setSaved(false)
      return
    }
    const base = Math.floor(totalSeconds / bundle.pages.length)
    const remainder = totalSeconds - base * bundle.pages.length
    setBundle({
      ...bundle,
      pages: bundle.pages.map((page, index) => ({ ...page, durationSec: base + (index < remainder ? 1 : 0) })),
    })
    setSaved(false)
  }

  const adjustPage = (pageId: string, delta: number) => {
    if (!bundle) return
    setBundle({
      ...bundle,
      pages: bundle.pages.map((page) => page.id === pageId
        ? { ...page, durationSec: Math.max(15, Math.min(1800, page.durationSec + delta)) }
        : page),
    })
    setSaved(false)
  }

  const toggleChord = (chordId: string) => {
    if (!bundle) return
    const selected = new Set(bundle.song.selectedChordIds)
    if (selected.has(chordId)) selected.delete(chordId)
    else selected.add(chordId)
    setBundle({ ...bundle, song: { ...bundle.song, selectedChordIds: Array.from(selected) } })
    setSaved(false)
  }

  const togglePracticing = async () => {
    if (!bundle) return
    const nextSong = {
      ...bundle.song,
      practicing: !bundle.song.practicing || undefined,
      updatedAt: Date.now(),
    }
    setBundle({ ...bundle, song: nextSong })
    await updateSong(nextSong).catch(() => undefined)
  }

  const togglePaperInk = async () => {
    if (!bundle) return
    const nextSong = {
      ...bundle.song,
      paperInk: !bundle.song.paperInk || undefined,
      updatedAt: Date.now(),
    }
    setBundle({ ...bundle, song: nextSong })
    await updateSong(nextSong).catch(() => undefined)
  }

  const saveChanges = async (): Promise<boolean> => {
    if (!bundle) return false
    setSaving(true)
    setError('')
    try {
      const nextSong = { ...bundle.song, updatedAt: Date.now() }
      await Promise.all([
        updateSong(nextSong),
        updatePages(bundle.pages),
        performanceScore ? savePerformanceScore({ ...performanceScore, updatedAt: Date.now() }) : Promise.resolve(),
      ])
      setBundle({ ...bundle, song: nextSong })
      setSaved(true)
      window.setTimeout(() => setSaved(false), 1800)
      return true
    } catch {
      setError('保存失败，请检查设备剩余空间后重试')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handlePlay = async () => {
    if (await saveChanges()) onPlay()
  }

  const handleResetRoute = async () => {
    if (!performanceScore) return
    if (!window.confirm('清除这份连续谱路线，恢复按原谱顺序演奏？原谱页面不会被删除。')) return
    setSaving(true)
    setError('')
    try {
      await deletePerformanceScore(songId)
      setPerformanceScore(undefined)
    } catch {
      setError('恢复原谱失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  if (error && !bundle) {
    return <main className={styles.notFound}><p>{error}</p><button type="button" onClick={onBack}>返回谱库</button></main>
  }

  if (!bundle) {
    return <main className={styles.notFound}><p>正在打开谱子…</p></main>
  }

  const selectedChords = bundle.song.selectedChordIds
    .map((id) => CHORD_MAP.get(id))
    .filter((chord) => chord !== undefined)

  return (
    <main id="main-content" className={styles.page}>
      <header className={styles.topBar}>
        <button type="button" className={styles.backButton} onClick={onBack}><ArrowLeft size={19} />谱库</button>
        <div className={styles.topTitle}><span>演奏准备</span></div>
        <button type="button" className={styles.editButton} onClick={onEdit}><Edit3 size={17} />整理谱页</button>
      </header>

      <div className={styles.layout}>
        <aside className={styles.previewColumn}>
          <div className={styles.previewPaper}>
            <BlobImage blob={bundle.pages[0]?.blob} alt={`${bundle.song.title} 首页面`} className={styles.previewImage} loading="eager" paperInk={Boolean(bundle.song.paperInk)} />
            <span>{bundle.pages.length} 页</span>
          </div>
        </aside>

        <div className={styles.mainColumn}>
          <section className={styles.songHeader}>
            <div className={styles.titleRow}>
              <h1>{bundle.song.title}</h1>
              <button
                type="button"
                className={`${styles.practiceButton} ${bundle.song.practicing ? styles.practiceButtonActive : ''}`}
                onClick={() => void togglePracticing()}
                aria-pressed={Boolean(bundle.song.practicing)}
              >
                <Bookmark size={15} fill={bundle.song.practicing ? 'currentColor' : 'none'} aria-hidden="true" />
                {bundle.song.practicing ? '正在练' : '加入正在练'}
              </button>
            </div>
            {bundle.song.artist ? <p>{bundle.song.artist}</p> : null}
            <div className={styles.songFacts}>
              {bundle.song.capo ? <span className={styles.guitarTag}>{formatCapo(bundle.song.capo)}</span> : null}
              {bundle.song.keySignature ? <span className={styles.guitarTag}>{formatKeySignature(bundle.song.keySignature)}</span> : null}
              <span><Clock3 size={15} />{formatDuration(totalDuration)}</span>
              <span>{performanceScore ? `${performanceScore.items.length} 段连续谱` : `${bundle.pages.length} 页原谱`}</span>
              {bundle.audio ? <span><Music2 size={15} />已添参考音频</span> : null}
            </div>
            <div className={styles.heroActions}>
              <button type="button" className={styles.playButton} onClick={() => void handlePlay()} disabled={saving}>
                <Play size={18} fill="currentColor" />开始演奏
              </button>
              <button type="button" className={styles.settingsButton} onClick={() => setSettingsOpen(true)}>
                <SlidersHorizontal size={17} />演奏设置
              </button>
            </div>
          </section>

          <section className={`${styles.settingSection} ${styles.linearScoreSection}`} aria-labelledby="linear-score-title">
            <div className={styles.sectionTitle}>
              <h2 id="linear-score-title">单向连续谱</h2>
            </div>
            <div className={styles.linearScoreCard}>
              <div>
                <strong>{performanceScore ? `已排好 ${performanceScore.items.length} 段` : '按原谱顺序'}</strong>
                <p>{performanceScore
                  ? '反复已展开，演奏时只往前步进。'
                  : '有跨页反复时，可展开成只往前走的谱。'}</p>
              </div>
              <div className={styles.linearScoreActions}>
                <button type="button" onClick={onArrange}>{performanceScore ? '编辑路线' : '展开路线'}</button>
                {performanceScore ? (
                  <button type="button" className={styles.resetRouteButton} onClick={() => void handleResetRoute()} disabled={saving}>
                    恢复原谱
                  </button>
                ) : null}
              </div>
            </div>
          </section>

          <section className={styles.paperInkSection} aria-labelledby="paper-ink-title">
            <div className={styles.paperInkRow}>
              <div>
                <h2 id="paper-ink-title">纸墨精印</h2>
                <p>暖纸底色 · 淡化浅灰水印 · 加深墨线，不修改原图。</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(bundle.song.paperInk)}
                className={`${styles.switchControl} ${bundle.song.paperInk ? styles.switchControlOn : ''}`}
                onClick={() => void togglePaperInk()}
                aria-label="切换纸墨精印"
              >
                <span className={styles.switchThumb} />
              </button>
            </div>
          </section>

          {settingsOpen ? (
            <>
              <button className={styles.settingsScrim} type="button" onClick={() => setSettingsOpen(false)} aria-label="关闭演奏设置" />
              <aside className={styles.settingsDrawer} role="dialog" aria-modal="true" aria-labelledby="settings-title">
                <header className={styles.drawerHeader}>
                  <div><p>这首歌</p><h2 id="settings-title">演奏设置</h2></div>
                  <button type="button" onClick={() => setSettingsOpen(false)} aria-label="关闭演奏设置"><X size={20} /></button>
                </header>

          <section className={styles.settingSection} aria-labelledby="guitar-meta-title">
            <div className={styles.sectionTitle}>
              <span className={styles.sectionIcon}><Music2 size={20} /></span>
              <div><p className={styles.eyebrow}>吉他标注</p><h2 id="guitar-meta-title">变调夹与调式</h2></div>
            </div>
            <div className={styles.metaSelectGrid}>
              <div className={styles.metaSelectField}>
                <span>变调夹</span>
                <PaperSelect
                  variant="outlined"
                  ariaLabel="选择变调夹品位"
                  value={String(bundle.song.capo ?? 0)}
                  onChange={(next) => {
                    const value = Number(next)
                    setBundle({ ...bundle, song: { ...bundle.song, capo: value > 0 ? value : undefined } })
                    setSaved(false)
                  }}
                  options={CAPO_FRETS.map((fret) => ({
                    value: String(fret),
                    label: fret === 0 ? '不夹变调夹' : `Capo ${fret}（${fret} 品）`,
                  }))}
                />
              </div>
              <div className={styles.metaSelectField}>
                <span>调式</span>
                <PaperSelect
                  variant="outlined"
                  ariaLabel="选择调式"
                  value={bundle.song.keySignature ?? ''}
                  onChange={(value) => {
                    setBundle({ ...bundle, song: { ...bundle.song, keySignature: value || undefined } })
                    setSaved(false)
                  }}
                  options={[
                    { value: '', label: '未标注' },
                    ...GUITAR_KEYS.map((key) => ({ value: key, label: `${key} 调` })),
                  ]}
                />
              </div>
            </div>
          </section>

          <section className={styles.settingSection} aria-labelledby="speed-title">
            <div className={styles.sectionTitle}>
              <span className={styles.sectionIcon}><Gauge size={20} /></span>
              <div><p className={styles.eyebrow}>滚动速度</p><h2 id="speed-title">这首歌大约弹多久？</h2></div>
            </div>
            {bundle.audio ? (
              <div className={styles.audioSyncNote}>
                <Music2 size={22} aria-hidden="true" />
                <div><strong>{formatDuration(totalDuration)} · 跟随参考歌曲</strong><p>演奏时由音频时间推动谱面，不再手动估算滚动速度。</p></div>
              </div>
            ) : (
              <>
                <div className={styles.totalTime}>
                  <button type="button" onClick={() => setTotalMinutes(totalDuration / 60 - 0.5)} aria-label="总时长减少半分钟"><Minus size={20} /></button>
                  <div><strong>{formatDuration(totalDuration)}</strong><span>整首预计时长</span></div>
                  <button type="button" onClick={() => setTotalMinutes(totalDuration / 60 + 0.5)} aria-label="总时长增加半分钟"><Plus size={20} /></button>
                </div>
                <input
                  className={styles.timeRange}
                  type="range"
                  min="1"
                  max="30"
                  step="0.5"
                  value={Math.max(1, Math.min(30, totalDuration / 60))}
                  onChange={(event) => setTotalMinutes(Number(event.target.value))}
                  aria-label="整首预计时长，单位分钟"
                />
                <div className={styles.rangeLabels}><span>1 分钟</span><span>30 分钟</span></div>
              </>
            )}

            {performanceScore ? (
              <div className={styles.linearTimingNote}>
                <span>{performanceScore.items.length}</span>
                <p><strong>{bundle.audio ? '连续谱已对齐音频' : '连续谱自动分配速度'}</strong>{bundle.audio ? '每个片段使用实际演唱时间点推进。' : '每个片段会按照实际高度获得相应的滚动时间。'}</p>
              </div>
            ) : <div className={styles.pageTimingList}>
              {bundle.pages.map((page, index) => (
                <div key={page.id} className={styles.pageTimingRow}>
                  <div className={styles.miniThumb}><BlobImage blob={page.blob} alt="" className={styles.miniThumbImage} paperInk={Boolean(bundle.song.paperInk)} /></div>
                  <div><strong>第 {index + 1} 页</strong><span>需要停留多久</span></div>
                  <div className={styles.stepper}>
                    <button type="button" onClick={() => adjustPage(page.id, -15)} aria-label={`第 ${index + 1} 页减少 15 秒`}><Minus size={16} /></button>
                    <output>{formatDuration(page.durationSec)}</output>
                    <button type="button" onClick={() => adjustPage(page.id, 15)} aria-label={`第 ${index + 1} 页增加 15 秒`}><Plus size={16} /></button>
                  </div>
                </div>
              ))}
            </div>}
          </section>

          <section className={styles.settingSection} aria-labelledby="countdown-title">
            <div className={styles.sectionTitle}>
              <span className={styles.sectionIcon}><Clock3 size={20} /></span>
              <div><p className={styles.eyebrow}>开始前</p><h2 id="countdown-title">留几秒把手放回琴上？</h2></div>
            </div>
            <div className={styles.countdownChoices}>
              {[3, 5, 8, 10].map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  className={bundle.song.countdownSec === seconds ? styles.choiceSelected : ''}
                  onClick={() => {
                    setBundle({ ...bundle, song: { ...bundle.song, countdownSec: seconds } })
                    setSaved(false)
                  }}
                >
                  {seconds} 秒{bundle.song.countdownSec === seconds ? <Check size={15} /> : null}
                </button>
              ))}
            </div>
          </section>

          <section className={styles.settingSection} aria-labelledby="chord-title">
            <div className={styles.sectionTitle}>
              <span className={styles.sectionIcon}><Guitar size={20} /></span>
              <div><p className={styles.eyebrow}>和弦备忘</p><h2 id="chord-title">选出这首歌会用到的和弦</h2></div>
            </div>
            <div className={styles.chordChoices}>
              {CHORDS.map((chord) => {
                const isSelected = bundle.song.selectedChordIds.includes(chord.id)
                return (
                  <button key={chord.id} type="button" className={isSelected ? styles.chordSelected : ''} onClick={() => toggleChord(chord.id)}>
                    {chord.name}{isSelected ? <Check size={14} /> : null}
                  </button>
                )
              })}
            </div>

            {selectedChords.length > 0 ? (
              <div className={styles.selectedChordSection}>
                <button className={styles.chordDisclosure} type="button" onClick={() => setShowAllChords((current) => !current)}>
                  {showAllChords ? '收起和弦图' : `查看 ${selectedChords.length} 个和弦图`}
                  {showAllChords ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                </button>
                {showAllChords ? (
                  <div className={styles.chordGrid}>
                    {selectedChords.map((chord) => <ChordDiagram key={chord.id} chord={chord} />)}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className={styles.chordHint}>点选本曲常用和弦，演奏时可随时查阅指法。</p>
            )}
          </section>

          {error ? <p className={styles.error} role="alert">{error}</p> : null}

          <footer className={styles.actionBar}>
            <button type="button" className={styles.saveButton} onClick={() => void saveChanges()} disabled={saving}>
              {saved ? <Check size={18} /> : <Save size={18} />}{saved ? '已保存' : saving ? '正在保存…' : '保存设置'}
            </button>
            <button type="button" className={styles.doneButton} onClick={() => void saveChanges().then((ok) => { if (ok) setSettingsOpen(false) })} disabled={saving}>
              完成
            </button>
          </footer>
              </aside>
            </>
          ) : null}
        </div>
      </div>
    </main>
  )
}
