import { useEffect, useState } from 'react'
import LibraryScreen from './components/LibraryScreen'
import ImportScreen from './components/ImportScreen'
import SongDetailScreen from './components/SongDetailScreen'
import PlayerScreen from './components/PlayerScreen'
import PerformanceScoreEditorScreen from './components/PerformanceScoreEditorScreen'
import styles from './App.module.css'

type Route =
  | { screen: 'library' }
  | { screen: 'import'; songId?: string }
  | { screen: 'detail'; songId: string }
  | { screen: 'arrange'; songId: string }
  | { screen: 'player'; songId: string }

export default function App() {
  const [route, setRoute] = useState<Route>({ screen: 'library' })

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 })
  }, [route])

  if (route.screen === 'player') {
    return (
      <PlayerScreen
        songId={route.songId}
        onBack={() => setRoute({ screen: 'detail', songId: route.songId })}
      />
    )
  }

  return (
    <div className={styles.app}>
      <a className={styles.skipLink} href="#main-content">跳到主要内容</a>
      {route.screen === 'library' ? (
        <LibraryScreen
          onCreate={() => setRoute({ screen: 'import' })}
          onOpen={(songId) => setRoute({ screen: 'detail', songId })}
          onEdit={(songId) => setRoute({ screen: 'import', songId })}
        />
      ) : null}
      {route.screen === 'import' ? (
        <ImportScreen
          songId={route.songId}
          onCancel={() => route.songId
            ? setRoute({ screen: 'detail', songId: route.songId })
            : setRoute({ screen: 'library' })}
          onSaved={(songId) => setRoute({ screen: 'detail', songId })}
        />
      ) : null}
      {route.screen === 'detail' ? (
        <SongDetailScreen
          songId={route.songId}
          onBack={() => setRoute({ screen: 'library' })}
          onEdit={() => setRoute({ screen: 'import', songId: route.songId })}
          onArrange={() => setRoute({ screen: 'arrange', songId: route.songId })}
          onPlay={() => setRoute({ screen: 'player', songId: route.songId })}
        />
      ) : null}
      {route.screen === 'arrange' ? (
        <PerformanceScoreEditorScreen
          songId={route.songId}
          onBack={() => setRoute({ screen: 'detail', songId: route.songId })}
          onPlay={() => setRoute({ screen: 'player', songId: route.songId })}
        />
      ) : null}
    </div>
  )
}
