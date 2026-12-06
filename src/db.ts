import Dexie, { type Table } from 'dexie'
import type { AudioTrackRecord, PerformanceScoreRecord, ScorePageRecord, SongBundle, SongRecord, SongSummary } from './types'

class GuitarScoreDatabase extends Dexie {
  songs!: Table<SongRecord, string>
  pages!: Table<ScorePageRecord, string>
  audioTracks!: Table<AudioTrackRecord, string>
  performanceScores!: Table<PerformanceScoreRecord, string>
  installedSamples!: Table<{ id: string }, string>

  constructor() {
    super('guitar-score-folder-v1')
    this.version(1).stores({
      songs: 'id, updatedAt',
      pages: 'id, songId, [songId+order]',
    })
    this.version(2).stores({
      songs: 'id, updatedAt',
      pages: 'id, songId, [songId+order]',
      performanceScores: 'songId, updatedAt',
    })
    this.version(3).stores({
      songs: 'id, updatedAt',
      pages: 'id, songId, [songId+order]',
      audioTracks: 'songId',
      performanceScores: 'songId, updatedAt',
    })
    this.version(4).stores({ installedSamples: 'id' })
  }
}

export const db = new GuitarScoreDatabase()

export async function listSongs(): Promise<SongSummary[]> {
  const songs = await db.songs.orderBy('updatedAt').reverse().toArray()
  return Promise.all(
    songs.map(async (song) => {
      const pages = await db.pages.where('songId').equals(song.id).sortBy('order')
      return {
        ...song,
        pageCount: pages.length,
        totalDurationSec: pages.reduce((total, page) => total + page.durationSec, 0),
        thumbnail: pages[0]?.blob,
      }
    }),
  )
}

export async function getSongBundle(songId: string): Promise<SongBundle | undefined> {
  const song = await db.songs.get(songId)
  if (!song) return undefined
  const pages = await db.pages.where('songId').equals(songId).sortBy('order')
  const audio = await db.audioTracks.get(songId)
  return { song, pages, audio }
}

export async function saveSongBundle(bundle: SongBundle): Promise<void> {
  await db.transaction('rw', db.songs, db.pages, db.audioTracks, async () => {
    await db.songs.put(bundle.song)
    await db.pages.where('songId').equals(bundle.song.id).delete()
    await db.pages.bulkPut(
      bundle.pages.map((page, order) => ({
        ...page,
        songId: bundle.song.id,
        order,
      })),
    )
    if (bundle.audio) await db.audioTracks.put({ ...bundle.audio, songId: bundle.song.id })
    else await db.audioTracks.delete(bundle.song.id)
  })
}

export async function updateSong(song: SongRecord): Promise<void> {
  await db.songs.put(song)
}

export async function updatePages(pages: ScorePageRecord[]): Promise<void> {
  await db.pages.bulkPut(pages)
}

export async function getPerformanceScore(songId: string): Promise<PerformanceScoreRecord | undefined> {
  return db.performanceScores.get(songId)
}

export async function savePerformanceScore(score: PerformanceScoreRecord): Promise<void> {
  await db.performanceScores.put(score)
}

export async function deletePerformanceScore(songId: string): Promise<void> {
  await db.performanceScores.delete(songId)
}

export async function deleteSong(songId: string): Promise<void> {
  await db.transaction('rw', db.songs, db.pages, db.audioTracks, db.performanceScores, async () => {
    await db.pages.where('songId').equals(songId).delete()
    await db.audioTracks.delete(songId)
    await db.performanceScores.delete(songId)
    await db.songs.delete(songId)
  })
}
