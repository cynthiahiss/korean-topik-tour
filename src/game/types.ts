import type { Question } from '../data/types'

export type QuizMode = 'practice' | 'test' | 'review' | 'live'

export interface QuizResult {
  mode: QuizMode
  total: number
  correct: number
  xp: number
  notes: number
  maxCombo: number
  levelsGained: number
  passed?: boolean
  firstPass?: boolean
  wrong: { q: Question; chosen: string }[]
  newReview: number
  unitId?: string
  chapterId?: string
  heat?: number
  grade?: 'S' | 'A' | 'B' | 'C' | null
  stopped?: boolean // Boss 任務順利度歸零中斷
}
