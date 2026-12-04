import type { ChordShape } from './types'

export const CHORDS: ChordShape[] = [
  {
    id: 'C', name: 'C', kind: '大三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, 3, 2, 0, 1, 0], fingers: [null, 3, 2, null, 1, null],
  },
  {
    id: 'D', name: 'D', kind: '大三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, null, 0, 2, 3, 2], fingers: [null, null, null, 1, 3, 2],
  },
  {
    id: 'E', name: 'E', kind: '大三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [0, 2, 2, 1, 0, 0], fingers: [null, 2, 3, 1, null, null],
  },
  {
    id: 'F', name: 'F', kind: '大三和弦', voicing: '常用横按式', baseFret: 1,
    frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1],
    barre: { fret: 1, fromString: 0, toString: 5, finger: 1 },
  },
  {
    id: 'G', name: 'G', kind: '大三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, null, null, null, 3],
  },
  {
    id: 'A', name: 'A', kind: '大三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, 0, 2, 2, 2, 0], fingers: [null, null, 1, 2, 3, null],
  },
  {
    id: 'B', name: 'B', kind: '大三和弦', voicing: '常用横按式', baseFret: 2,
    frets: [null, 2, 4, 4, 4, 2], fingers: [null, 1, 2, 3, 4, 1],
    barre: { fret: 2, fromString: 1, toString: 5, finger: 1 },
  },
  {
    id: 'Am', name: 'Am', kind: '小三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, 0, 2, 2, 1, 0], fingers: [null, null, 2, 3, 1, null],
  },
  {
    id: 'Bm', name: 'Bm', kind: '小三和弦', voicing: '常用横按式', baseFret: 2,
    frets: [null, 2, 4, 4, 3, 2], fingers: [null, 1, 3, 4, 2, 1],
    barre: { fret: 2, fromString: 1, toString: 5, finger: 1 },
  },
  {
    id: 'Cm', name: 'Cm', kind: '小三和弦', voicing: '常用横按式', baseFret: 3,
    frets: [null, 3, 5, 5, 4, 3], fingers: [null, 1, 3, 4, 2, 1],
    barre: { fret: 3, fromString: 1, toString: 5, finger: 1 },
  },
  {
    id: 'Dm', name: 'Dm', kind: '小三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, null, 0, 2, 3, 1], fingers: [null, null, null, 2, 3, 1],
  },
  {
    id: 'Em', name: 'Em', kind: '小三和弦', voicing: '常用开放式', baseFret: 1,
    frets: [0, 2, 2, 0, 0, 0], fingers: [null, 2, 3, null, null, null],
  },
  {
    id: 'Fm', name: 'Fm', kind: '小三和弦', voicing: '常用横按式', baseFret: 1,
    frets: [1, 3, 3, 1, 1, 1], fingers: [1, 3, 4, 1, 1, 1],
    barre: { fret: 1, fromString: 0, toString: 5, finger: 1 },
  },
  {
    id: 'Gm', name: 'Gm', kind: '小三和弦', voicing: '常用横按式', baseFret: 3,
    frets: [3, 5, 5, 3, 3, 3], fingers: [1, 3, 4, 1, 1, 1],
    barre: { fret: 3, fromString: 0, toString: 5, finger: 1 },
  },
  {
    id: 'A7', name: 'A7', kind: '七和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, 0, 2, 0, 2, 0], fingers: [null, null, 1, null, 2, null],
  },
  {
    id: 'B7', name: 'B7', kind: '七和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, 2, 1, 2, 0, 2], fingers: [null, 2, 1, 3, null, 4],
  },
  {
    id: 'C7', name: 'C7', kind: '七和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, 3, 2, 3, 1, 0], fingers: [null, 3, 2, 4, 1, null],
  },
  {
    id: 'D7', name: 'D7', kind: '七和弦', voicing: '常用开放式', baseFret: 1,
    frets: [null, null, 0, 2, 1, 2], fingers: [null, null, null, 2, 1, 3],
  },
  {
    id: 'E7', name: 'E7', kind: '七和弦', voicing: '常用开放式', baseFret: 1,
    frets: [0, 2, 0, 1, 0, 0], fingers: [null, 2, null, 1, null, null],
  },
  {
    id: 'G7', name: 'G7', kind: '七和弦', voicing: '常用开放式', baseFret: 1,
    frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, null, null, null, 1],
  },
]

export const CHORD_MAP = new Map(CHORDS.map((chord) => [chord.id, chord]))
