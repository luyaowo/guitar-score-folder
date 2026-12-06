import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bookmark, Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteSong, getSongBundle, listSongs, updateSong } from '../db'
import type { SongSummary } from '../types'
import { formatCapo, formatDuration, formatKeySignature } from '../utils/format'
import { installKeBuKeYi, installSampleSong, KE_BU_KE_YI_ID } from '../utils/sampleScore'
import BlobImage from './BlobImage'
import styles from './LibraryScreen.module.css'

interface LibraryScreenProps {
  onCreate: () => void
  onOpen: (songId: string) => void
  onEdit: (songId: string) => void
}

type LibraryFilter = 'all' | 'practicing'

function SongRow({ song, onOpen, onEdit, onTogglePracticing, onDelete }: {
  song: SongSummary
  onOpen: () => void
  onEdit: () => void
  onTogglePracticing: () => void
  onDelete: () => void
}) {
  const metaLine = [formatCapo(song.capo), formatKeySignature(song.keySignature), formatDuration(song.totalDurationSec)].filter(Boolean).join(' · ')
  return (
    <article className={styles.songRow}>
      <button className={styles.songMain} type="button" onClick={onOpen}>
        <div className={styles.thumbnailFrame}>
          <BlobImage blob={song.thumbnail} alt={`${song.title} 首页面`} className={styles.thumbnail} paperInk={Boolean(song.paperInk)} />
          {song.practicing ? <span className={styles.practicingBadge}>正在练</span> : null}
          <span className={styles.pageBadge}>{song.pageCount} 页</span>
        </div>
        <div className={styles.songCopy}>
          <h2>{song.title}</h2>
          {song.artist ? <p className={styles.songSub}>{song.artist}</p> : null}
          <p className={styles.songMeta}>{metaLine}</p>
        </div>
      </button>
      <div className={styles.rowActions}>
        <button
          type="button"
          className={song.practicing ? styles.actionActive : ''}
          onClick={onTogglePracticing}
          aria-label={song.practicing ? `将 ${song.title} 移出正在练` : `将 ${song.title} 加入正在练`}
          aria-pressed={Boolean(song.practicing)}
        >
          <Bookmark size={16} fill={song.practicing ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={onEdit} aria-label={`编辑 ${song.title}`}><Pencil size={16} /></button>
        <button type="button" onClick={onDelete} aria-label={`删除 ${song.title}`}><Trash2 size={16} /></button>
      </div>
    </article>
  )
}

export default function LibraryScreen({ onCreate, onOpen, onEdit }: LibraryScreenProps) {
  const [songs, setSongs] = useState<SongSummary[]>([])
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [loading, setLoading] = useState(true)
  const [installingSample, setInstallingSample] = useState(false)

  const [sampleError, setSampleError] = useState('')
  const hasKeBuKeYi = songs.some((song) => song.id === KE_BU_KE_YI_ID)

  const loadSongs = useCallback(async () => {
    setLoading(true)
    setSongs(await listSongs())
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadSongs()
  }, [loadSongs])

  const practicingCount = useMemo(
    () => songs.filter((song) => song.practicing).length,
    [songs],
  )

  const visibleSongs = useMemo(
    () => filter === 'practicing' ? songs.filter((song) => song.practicing) : songs,
    [filter, songs],
  )

  const handleTogglePracticing = async (song: SongSummary) => {
    const bundle = await getSongBundle(song.id)
    if (!bundle) return
    const nextPracticing = !bundle.song.practicing || undefined
    await updateSong({ ...bundle.song, practicing: nextPracticing })
    setSongs((current) => current.map((item) => item.id === song.id ? { ...item, practicing: nextPracticing } : item))
  }

  const handleDelete = async (song: SongSummary) => {
    if (!window.confirm(`删除《${song.title}》？原始图片和 PDF 不会受影响。`)) return
    await deleteSong(song.id)
    await loadSongs()
  }

  const handleInstallSample = async () => {
    if (installingSample) return
    setInstallingSample(true)
    setSampleError('')
    try {
      if (songs.length === 0) await installSampleSong()
      await installKeBuKeYi()
    } catch {
      setSampleError('示范谱未能完整载入，请检查网络和设备存储空间后重试。')
    } finally {
      setInstallingSample(false)
      await loadSongs()
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <div className={styles.topInner}>
          <div className={styles.topLeft}>
            <h1>吉他谱夹</h1>
            {!loading && songs.length > 0 ? (
              <nav className={styles.filterTabs} aria-label="筛选谱库">
                <button
                  type="button"
                  className={filter === 'all' ? styles.tabActive : ''}
                  onClick={() => setFilter('all')}
                  aria-pressed={filter === 'all'}
                >
                  全部 <span>{songs.length}</span>
                </button>
                <button
                  type="button"
                  className={filter === 'practicing' ? styles.tabActive : ''}
                  onClick={() => setFilter('practicing')}
                  aria-pressed={filter === 'practicing'}
                >
                  正在练 <span>{practicingCount}</span>
                </button>
              </nav>
            ) : null}
          </div>
          <button className={styles.primaryButton} type="button" onClick={onCreate}>
            <Plus size={17} aria-hidden="true" />导入乐谱
          </button>
        </div>
      </header>

      <main id="main-content" className={styles.main}>
        {loading ? <p className={styles.status}>正在打开谱夹…</p> : null}

        {!loading && songs.length === 0 ? (
          <section className={styles.emptyState} aria-labelledby="empty-title">
            <div className={styles.emptyPaper} aria-hidden="true">
              <span>𝄞</span>
              <i /><i /><i /><i /><i />
            </div>
            <div className={styles.emptyCopy}>
              <h2 id="empty-title">放进第一首谱</h2>
              <p>导入图片或 PDF，仅存于当前设备。</p>
              <div className={styles.emptyActions}>
                <button className={styles.primaryButton} type="button" onClick={onCreate}>
                  选择图片或 PDF
                </button>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={() => void handleInstallSample()}
                  disabled={installingSample}
                >
                  {installingSample ? '正在载入…' : '载入示范谱'}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {!loading && songs.length > 0 ? (
          visibleSongs.length === 0 ? (
            <div className={styles.filterEmpty}>
              <p>还没有标记「正在练」的谱子。</p>
              <button type="button" onClick={() => setFilter('all')}>查看全部</button>
            </div>
          ) : (
            <div className={styles.songList}>
              {visibleSongs.map((song) => (
                <SongRow
                  key={song.id}
                  song={song}
                  onOpen={() => onOpen(song.id)}
                  onEdit={() => onEdit(song.id)}
                  onTogglePracticing={() => void handleTogglePracticing(song)}
                  onDelete={() => void handleDelete(song)}
                />
              ))}
            </div>
          )
        ) : null}

        {!loading && songs.length > 0 && !hasKeBuKeYi ? (
          <button
            className={styles.sampleLink}
            type="button"
            onClick={() => void handleInstallSample()}
            disabled={installingSample}
          >
            {installingSample ? '正在载入…' : '载入示范谱《可不可以》'}
          </button>
        ) : null}
        {sampleError ? <p role="alert" className={styles.status}>{sampleError}</p> : null}

        <footer className={styles.footer}>仅存于当前设备 · 不上传云端</footer>
      </main>
    </div>
  )
}
