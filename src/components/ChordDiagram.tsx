import type { ChordShape } from '../types'
import styles from './ChordDiagram.module.css'

interface ChordDiagramProps {
  chord: ChordShape
  compact?: boolean
}

export default function ChordDiagram({ chord, compact = false }: ChordDiagramProps) {
  const left = 27
  const top = 31
  const stringGap = 24
  const fretGap = 27
  const diagramWidth = stringGap * 5
  const diagramHeight = fretGap * 5
  const fretToY = (fret: number) => top + (fret - chord.baseFret + 0.5) * fretGap
  const stringToX = (stringIndex: number) => left + stringIndex * stringGap

  return (
    <div className={`${styles.card} ${compact ? styles.compact : ''}`}>
      <div className={styles.heading}>
        <strong>{chord.name}</strong>
        <span>{chord.voicing}</span>
      </div>
      <svg className={styles.diagram} viewBox="0 0 174 190" role="img" aria-label={`${chord.name} ${chord.voicing}指法图`}>
        {Array.from({ length: 6 }, (_, index) => (
          <line key={`string-${index}`} x1={stringToX(index)} y1={top} x2={stringToX(index)} y2={top + diagramHeight} className={styles.string} />
        ))}
        {Array.from({ length: 6 }, (_, index) => (
          <line
            key={`fret-${index}`}
            x1={left}
            y1={top + index * fretGap}
            x2={left + diagramWidth}
            y2={top + index * fretGap}
            className={index === 0 && chord.baseFret === 1 ? styles.nut : styles.fret}
          />
        ))}

        {chord.baseFret > 1 ? <text x="4" y={top + fretGap * 0.72} className={styles.fretLabel}>{chord.baseFret}fr</text> : null}

        {chord.frets.map((fret, index) => {
          if (fret === null) return <text key={`mark-${index}`} x={stringToX(index)} y="18" textAnchor="middle" className={styles.mark}>×</text>
          if (fret === 0) return <circle key={`mark-${index}`} cx={stringToX(index)} cy="14" r="5" className={styles.open} />
          return null
        })}

        {chord.barre ? (
          <line
            x1={stringToX(chord.barre.fromString)}
            y1={fretToY(chord.barre.fret)}
            x2={stringToX(chord.barre.toString)}
            y2={fretToY(chord.barre.fret)}
            className={styles.barre}
          />
        ) : null}

        {chord.frets.map((fret, index) => {
          if (fret === null || fret === 0) return null
          const barreFinger = chord.barre?.fret === fret && index >= chord.barre.fromString && index <= chord.barre.toString
          if (barreFinger) return null
          return (
            <g key={`finger-${index}`}>
              <circle cx={stringToX(index)} cy={fretToY(fret)} r="9.5" className={styles.dot} />
              <text x={stringToX(index)} y={fretToY(fret) + 3.4} textAnchor="middle" className={styles.finger}>{chord.fingers[index]}</text>
            </g>
          )
        })}

        {chord.barre ? (
          <text
            x={(stringToX(chord.barre.fromString) + stringToX(chord.barre.toString)) / 2}
            y={fretToY(chord.barre.fret) + 3.4}
            textAnchor="middle"
            className={styles.finger}
          >{chord.barre.finger}</text>
        ) : null}
      </svg>
      <p>{chord.kind}</p>
    </div>
  )
}
