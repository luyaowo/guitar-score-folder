import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, FileImage, FileText, GripVertical, LoaderCircle, Music2, RotateCw, Trash2, Upload } from 'lucide-react'
import { getSongBundle, saveSongBundle } from '../db'
import type { AudioTrackRecord, ScorePageRecord, SongRecord } from '../types'
import { importScoreFiles, rotatePageClockwise } from '../utils/fileImport'
import { CAPO_FRETS, formatDuration, GUITAR_KEYS, titleFromFileName } from '../utils/format'
import BlobImage from './BlobImage'
import styles from './ImportScreen.module.css'

interface ImportScreenProps {
  songId?: string
  onCancel: () => void
  onSaved: (songId: string) => void
}

const DEFAULT_DURATION_SECONDS = 240
const MAX_AUDIO_BYTES = 100 * 1024 * 1024

async function readAudioDuration(file: File): Promise<number> {
  const url = URL.createObjectURL(file)
  try {
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.src = url
    return await new Promise<number>((resolve, reject) => {
      audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : 0)
      audio.onerror = () => reject(new Error('无法读取这个音频，请换用 MP3、M4A 或 WAV'))
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function ImportScreen({ songId, onCancel, onSaved }: ImportScreenProps) {
  const workingSongId = useRef(songId ?? crypto.randomUUID()).current
  const fileInputRef = useRef<HTMLInputElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)
  const dragIndexRef = useRef<number | null>(null)
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [capo, setCapo] = useState(0)
  const [keySignature, setKeySignature] = useState('')
  const [practicing, setPracticing] = useState(false)
  const [pages, setPages] = useState<ScorePageRecord[]>([])
  const [audioTrack, setAudioTrack] = useState<AudioTrackRecord>()
  const [existingSong, setExistingSong] = useState<SongRecord>()
  const [loading, setLoading] = useState(Boolean(songId))
  const [processingMessage, setProcessingMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!songId) return
    let active = true
    void getSongBundle(songId).then((bundle) => {
      if (!active) return
      if (!bundle) {
        setError('没有找到这首谱子')
        setLoading(false)
        return
      }
      setExistingSong(bundle.song)
      setTitle(bundle.song.title)
      setArtist(bundle.song.artist)
      setCapo(bundle.song.capo ?? 0)
      setKeySignature(bundle.song.keySignature ?? '')
      setPracticing(Boolean(bundle.song.practicing))
      setPages(bundle.pages)
      setAudioTrack(bundle.audio)
      setLoading(false)
    })
    return () => { active = false }
  }, [songId])

  const handleFiles = async (selectedFiles: FileList | null) => {
    if (!selectedFiles?.length) return
    setError('')
    try {
      const files = Array.from(selectedFiles)
      const imported = await importScoreFiles(files, setProcessingMessage)
      if (pages.length + imported.length > 20) {
        throw new Error('一首歌最多保留 20 页，请删掉多余页面再继续')
      }
      const durationSec = Math.max(30, Math.round(DEFAULT_DURATION_SECONDS / Math.max(1, pages.length + imported.length)))
      setPages((current) => [
        ...current,
        ...imported.map((page, index) => ({
          ...page,
          songId: workingSongId,
          order: current.length + index,
          durationSec,
        })),
      ])
      if (!title) setTitle(titleFromFileName(files[0].name))
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : '导入失败，请换一份文件重试')
    } finally {
      setProcessingMessage('')
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleAudioFile = async (file?: File) => {
    if (!file) return
    setError('')
    if (!file.type.startsWith('audio/')) {
      setError('请选择 MP3、M4A 或 WAV 音频')
      return
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setError('音频不能超过 100 MB')
      return
    }
    setProcessingMessage('正在读取参考音频')
    try {
      const durationSec = await readAudioDuration(file)
      setAudioTrack({
        songId: workingSongId,
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        blob: file,
        durationSec,
      })
    } catch (audioError) {
      setError(audioError instanceof Error ? audioError.message : '音频读取失败')
    } finally {
      setProcessingMessage('')
      if (audioInputRef.current) audioInputRef.current.value = ''
    }
  }

  const movePage = (from: number, to: number) => {
    if (to < 0 || to >= pages.length || from === to) return
    setPages((current) => {
      const copy = [...current]
      const [moved] = copy.splice(from, 1)
      copy.splice(to, 0, moved)
      return copy.map((page, order) => ({ ...page, order }))
    })
  }

  const handleRotate = async (index: number) => {
    setProcessingMessage(`正在旋转第 ${index + 1} 页`)
    setError('')
    try {
      const rotated = await rotatePageClockwise(pages[index])
      setPages((current) => current.map((page, pageIndex) => pageIndex === index ? rotated : page))
    } catch (rotateError) {
      setError(rotateError instanceof Error ? rotateError.message : '旋转失败')
    } finally {
      setProcessingMessage('')
    }
  }

  const handleSave = async () => {
    if (!title.trim()) {
      setError('先给这首谱子起一个名字')
      return
    }
    if (pages.length === 0) {
      setError('至少导入一页谱子')
      return
    }
    setSaving(true)
    setError('')
    const now = Date.now()
    const song: SongRecord = {
      id: workingSongId,
      title: title.trim(),
      artist: artist.trim(),
      createdAt: existingSong?.createdAt ?? now,
      updatedAt: now,
      countdownSec: existingSong?.countdownSec ?? 5,
      lastPositionRatio: existingSong?.lastPositionRatio ?? 0,
      selectedChordIds: existingSong?.selectedChordIds ?? [],
      capo: capo > 0 ? capo : undefined,
      keySignature: keySignature || undefined,
      practicing: practicing || undefined,
    }
    try {
      await saveSongBundle({
        song,
        pages: pages.map((page, order) => ({ ...page, songId: song.id, order })),
        audio: audioTrack ? { ...audioTrack, songId: song.id } : undefined,
      })
      onSaved(song.id)
    } catch {
      setError('保存失败。请检查设备剩余空间后重试。')
      setSaving(false)
    }
  }

  return (
    <main id="main-content" className={styles.page}>
      <header className={styles.topBar}>
        <button type="button" className={styles.backButton} onClick={onCancel}>
          <ArrowLeft size={19} aria-hidden="true" />返回
        </button>
        <div><span>{songId ? '编辑谱子' : '导入旧谱'}</span><small>所有文件只保存在这台设备</small></div>
        <button type="button" className={styles.saveButton} onClick={() => void handleSave()} disabled={saving || Boolean(processingMessage)}>
          {saving ? '正在保存…' : '保存谱子'}
        </button>
      </header>

      <div className={styles.content}>
        <section className={styles.intro}>
          <p className={styles.eyebrow}>本地谱夹</p>
          <h1>{songId ? '重新整理这首谱' : '导入一份旧谱'}</h1>
          <p>把图片或 PDF 放进来，剩下的信息可以慢慢补。</p>
        </section>

        <div className={`${styles.entryLayout} ${pages.length > 0 ? styles.entryLayoutFilled : ''}`}>
          <section className={styles.importSection} aria-labelledby="pages-title">
            <div className={styles.sectionHeading}>
              <div><h2 id="pages-title">{pages.length > 0 ? '谱页' : '先选择谱子'}</h2><p>{pages.length > 0 ? '拖动或使用箭头调整演奏顺序' : '支持图片谱和多页 PDF'}</p></div>
              <span>{pages.length} / 20 页</span>
            </div>

            <input
              ref={fileInputRef}
              className={styles.fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
              multiple
              onChange={(event) => void handleFiles(event.target.files)}
            />

            {pages.length === 0 && !loading ? (
              <button className={styles.dropZone} type="button" onClick={() => fileInputRef.current?.click()}>
                <span className={styles.uploadMark}><Upload size={24} aria-hidden="true" /></span>
                <strong>选择图片或 PDF</strong>
                <span>JPG、PNG、WebP 或 PDF，单次不超过 50 MB</span>
                <span className={styles.fileTypes}><FileImage size={16} />图片谱 <FileText size={16} />多页 PDF</span>
              </button>
            ) : null}

            {loading ? <p className={styles.status}><LoaderCircle size={17} className={styles.spinner} />正在读取谱子…</p> : null}
            {processingMessage ? <p className={styles.status}><LoaderCircle size={17} className={styles.spinner} />{processingMessage}</p> : null}
            {error ? <p className={styles.error} role="alert">{error}</p> : null}

            {pages.length > 0 ? (
              <div className={styles.pageList}>
                {pages.map((page, index) => (
                  <article
                    key={page.id}
                    className={styles.pageRow}
                    draggable
                    onDragStart={() => { dragIndexRef.current = index }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => {
                      if (dragIndexRef.current !== null) movePage(dragIndexRef.current, index)
                      dragIndexRef.current = null
                    }}
                  >
                    <GripVertical className={styles.grip} size={20} aria-hidden="true" />
                    <div className={styles.previewFrame}><BlobImage blob={page.blob} alt={`第 ${index + 1} 页预览`} className={styles.preview} /></div>
                    <div className={styles.pageCopy}>
                      <strong>第 {index + 1} 页</strong>
                      <span>{page.fileName}</span>
                      <small>{page.width} × {page.height}</small>
                    </div>
                    <div className={styles.pageActions}>
                      <button type="button" onClick={() => movePage(index, index - 1)} disabled={index === 0} aria-label={`第 ${index + 1} 页上移`}><ArrowUp size={17} /></button>
                      <button type="button" onClick={() => movePage(index, index + 1)} disabled={index === pages.length - 1} aria-label={`第 ${index + 1} 页下移`}><ArrowDown size={17} /></button>
                      <button type="button" onClick={() => void handleRotate(index)} aria-label={`旋转第 ${index + 1} 页`}><RotateCw size={17} /></button>
                      <button type="button" onClick={() => setPages((current) => current.filter((_, pageIndex) => pageIndex !== index))} aria-label={`删除第 ${index + 1} 页`}><Trash2 size={17} /></button>
                    </div>
                  </article>
                ))}
                <button className={styles.addMoreButton} type="button" onClick={() => fileInputRef.current?.click()} disabled={pages.length >= 20 || Boolean(processingMessage)}>
                  <Upload size={18} aria-hidden="true" />继续添加谱页
                </button>
              </div>
            ) : null}
          </section>

          <aside className={styles.metadataPanel} aria-label="谱子补充信息">
            <section className={styles.details} aria-labelledby="details-title">
              <h2 id="details-title">谱子信息</h2>
              <label>
                <span>歌名</span>
                <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="例如：斑马，斑马" maxLength={80} />
              </label>
              <label>
                <span>歌手 <small>选填</small></span>
                <input value={artist} onChange={(event) => setArtist(event.target.value)} placeholder="例如：宋冬野" maxLength={80} />
              </label>
              <div className={styles.guitarMetaRow}>
                <label>
                  <span>变调夹 <small>选填</small></span>
                  <select value={capo} onChange={(event) => setCapo(Number(event.target.value))}>
                    {CAPO_FRETS.map((fret) => (
                      <option key={fret} value={fret}>{fret === 0 ? '不夹变调夹' : `Capo ${fret}（${fret} 品）`}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>调式 <small>选填</small></span>
                  <select value={keySignature} onChange={(event) => setKeySignature(event.target.value)}>
                    <option value="">未标注</option>
                    {GUITAR_KEYS.map((key) => (
                      <option key={key} value={key}>{key} 调</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className={styles.practiceToggle}>
                <input type="checkbox" checked={practicing} onChange={(event) => setPracticing(event.target.checked)} />
                <span>加入「正在练」，在谱库置顶筛选</span>
              </label>
            </section>

            <section className={styles.audioSection} aria-labelledby="audio-title">
              <div>
                <h2 id="audio-title">参考歌曲 <small>选填</small></h2>
                <p>用于自动滚动和对齐演唱顺序</p>
              </div>
              <input
                ref={audioInputRef}
                className={styles.fileInput}
                type="file"
                accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,.mp3,.m4a,.wav"
                onChange={(event) => void handleAudioFile(event.target.files?.[0])}
              />
              {audioTrack ? (
                <div className={styles.audioFile}>
                  <span><Music2 size={20} aria-hidden="true" /></span>
                  <div><strong>{audioTrack.fileName}</strong><small>{formatDuration(audioTrack.durationSec)}</small></div>
                  <button type="button" onClick={() => setAudioTrack(undefined)} aria-label="删除参考音频"><Trash2 size={18} /></button>
                </div>
              ) : (
                <button className={styles.audioButton} type="button" onClick={() => audioInputRef.current?.click()}>
                  <Music2 size={18} aria-hidden="true" />添加音频
                </button>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}
