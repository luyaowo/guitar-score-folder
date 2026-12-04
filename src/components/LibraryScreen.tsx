import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bookmark, BookOpen, Clock3, FilePlus2, LibraryBig, LockKeyhole, Music2, Pencil, Play, Trash2 } from 'lucide-react'
import { deleteSong, getSongBundle, listSongs, updateSong } from '../db'
import type { SongSummary } from '../types'
import { formatCapo, formatDuration, formatKeySignature, formatUpdatedAt } from '../utils/format'
import { installSampleSong } from '../utils/sampleScore'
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
  const guitarTags = [formatCapo(song.capo), formatKeySignature(song.keySignature)].filter(Boolean)
  return (
    <article className={styles.songRow}>
      <button className={styles.songMain} type="button" onClick={onOpen}>
        <div className={styles.thumbnailFrame}>
          <BlobImage blob={song.thumbnail} alt={`${song.title} 首页面`} className={styles.thumbnail} />
          {song.practicing ? <span className={styles.practicingBadge}>正在练</span> : null}
          <span className={styles.pageBadge}>{song.pageCount} 页</span>
        </div>
        <div className={styles.songCopy}>
          <h2>{song.title}</h2>
          <p>{song.artist || '未填写歌手'}</p>
          {guitarTags.length > 0 ? (
            <div className={styles.guitarTags}>
              {guitarTags.map((tag) => <span key={tag}>{tag}</span>)}
            </div>
          ) : null}
          <div className={styles.songMeta}>
            <span><Clock3 size={14} aria-hidden="true" />{formatDuration(song.totalDurationSec)}</span>
            <span>{formatUpdatedAt(song.updatedAt)}</span>
          </div>
        </div>
        <span className={styles.playAffordance}><Play size={19} fill="currentColor" aria-hidden="true" /></span>
      </button>
      <div className={styles.rowActions}>
        <button
          type="button"
          className={song.practicing ? styles.actionActive : ''}
          onClick={onTogglePracticing}
          aria-label={song.practicing ? `将 ${song.title} 移出正在练` : `将 ${song.title} 加入正在练`}
          aria-pressed={Boolean(song.practicing)}
        >
          <Bookmark size={17} fill={song.practicing ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={onEdit} aria-label={`编辑 ${song.title}`}><Pencil size={17} /></button>
        <button type="button" onClick={onDelete} aria-label={`删除 ${song.title}`}><Trash2 size={17} /></button>
      </div>
    </article>
  )
}

export default function LibraryScreen({ onCreate, onOpen, onEdit }: LibraryScreenProps) {
  const [songs, setSongs] = useState<SongSummary[]>([])
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [loading, setLoading] = useState(true)
  const [installingSample, setInstallingSample] = useState(false)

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
    try {
      await installSampleSong()
      await loadSongs()
    } finally {
      setInstallingSample(false)
    }
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.rail}>
        <div className={styles.brand}>
          <span className={styles.brandMark}><Music2 size={21} aria-hidden="true" /></span>
          <div><strong>吉他谱夹</strong><small>个人电子谱夹</small></div>
        </div>
        <nav aria-label="主要导航">
          <button className={styles.navCurrent} type="button"><LibraryBig size={19} />谱库</button>
          <button type="button" onClick={onCreate}><FilePlus2 size={19} />导入旧谱</button>
        </nav>
        <div className={styles.localNote}>
          <LockKeyhole size={17} aria-hidden="true" />
          <p><strong>只存在这台设备</strong><span>不上传，也不需要账号</span></p>
        </div>
      </aside>

      <main id="main-content" className={styles.main}>
        <header className={styles.header}>
          <div>
            <h1>我的谱库</h1>
            <p>{songs.length > 0 ? `${songs.length} 首乐谱，只保存在这台设备` : '把常弹的谱收在一起'}</p>
          </div>
          <button className={styles.primaryButton} type="button" onClick={onCreate}>
            <FilePlus2 size={19} aria-hidden="true" />导入乐谱
          </button>
        </header>

        {loading ? <p className={styles.status}>正在打开谱夹…</p> : null}

        {!loading && songs.length === 0 ? (
          <section className={styles.emptyState} aria-labelledby="empty-title">
            <div className={styles.emptyPaper} aria-hidden="true">
              <span>𝄞</span>
              <i /><i /><i /><i /><i />
            </div>
            <div className={styles.emptyCopy}>
              <h2 id="empty-title">放进第一首谱</h2>
              <p>选择已经保存的图片或 PDF，原文件不会被修改。手头暂时没谱，也可以先载入一首内置示范谱体验单向连续谱与半屏步进。</p>
              <div className={styles.emptyActions}>
                <button className={styles.primaryButton} type="button" onClick={onCreate}>
                  <FilePlus2 size={19} aria-hidden="true" />选择图片或 PDF
                </button>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={() => void handleInstallSample()}
                  disabled={installingSample}
                >
                  <BookOpen size={18} aria-hidden="true" />{installingSample ? '正在生成示范谱…' : '试试内置示范谱'}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {!loading && songs.length > 0 ? (
          <section className={styles.librarySection} aria-labelledby="library-title">
            <div className={styles.sectionHeading}>
              <h2 id="library-title">{filter === 'practicing' ? '正在练' : '全部乐谱'}</h2>
              <div className={styles.filterSegment} role="group" aria-label="筛选谱库">
                <button
                  type="button"
                  className={filter === 'all' ? styles.filterActive : ''}
                  onClick={() => setFilter('all')}
                  aria-pressed={filter === 'all'}
                >
                  全部 <span>{songs.length}</span>
                </button>
                <button
                  type="button"
                  className={filter === 'practicing' ? styles.filterActive : ''}
                  onClick={() => setFilter('practicing')}
                  aria-pressed={filter === 'practicing'}
                >
                  正在练 <span>{practicingCount}</span>
                </button>
              </div>
            </div>

            {visibleSongs.length === 0 ? (
              <div className={styles.filterEmpty}>
                <p>还没有标记「正在练」的谱子。点开任意一首歌或封面右上角书签即可加入。</p>
                <button type="button" onClick={() => setFilter('all')}>查看全部乐谱</button>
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
            )}
          </section>
        ) : null}
      </main>
    </div>
  )
}
