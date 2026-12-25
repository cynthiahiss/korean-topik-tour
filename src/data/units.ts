// 章節與單元目錄（新增單元時，scripts/list-speech.ts 直接讀這裡，不需另外維護清單）
import type { Unit, Question, Vocab, GrammarPoint } from './types.ts'
import { UNIT_1_1 } from './unit1-1.ts'
import { UNIT_1_2 } from './unit1-2.ts'
import { UNIT_1_3 } from './unit1-3.ts'
import { UNIT_1_4 } from './unit1-4.ts'
import { UNIT_2_1 } from './unit2-1.ts'
import { UNIT_2_2 } from './unit2-2.ts'
import { UNIT_2_3 } from './unit2-3.ts'
import { UNIT_2_4 } from './unit2-4.ts'
import { UNIT_3_1 } from './unit3-1.ts'
import { UNIT_3_2 } from './unit3-2.ts'
import { UNIT_3_3 } from './unit3-3.ts'
import { UNIT_3_4 } from './unit3-4.ts'

export interface Chapter {
  id: string // 也是 Boss 任務的 id，例如 c1
  no: number
  title: string
  titleEn: string
  units: Unit[]
  /** Boss 任務：wrong＝答錯扣多少順利度；sAccuracy＝S 評價需要的正確率 */
  live: { title: string; minLevel: number; scene: string; wrong?: number; sAccuracy?: number }
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'c1', no: 1, title: '基礎自我介紹', titleEn: '자기소개', units: [UNIT_1_1, UNIT_1_2, UNIT_1_3, UNIT_1_4],
    live: { title: '語學堂開學日交新朋友', minLevel: 3, scene: '打招呼、說名字國籍、介紹職業、交換電話，用韓文認識新同學' },
  },
  {
    id: 'c2', no: 2, title: '購物點餐', titleEn: '쇼핑과 주문', units: [UNIT_2_1, UNIT_2_2, UNIT_2_3, UNIT_2_4],
    live: { title: '首爾吃喝買一整天', minLevel: 6, scene: '咖啡廳點飲料、餐廳點菜結帳、市場問價錢、服飾店試穿' },
  },
  {
    id: 'c3', no: 3, title: '日常會話', titleEn: '일상 대화', units: [UNIT_3_1, UNIT_3_2, UNIT_3_3, UNIT_3_4],
    // 進階：答錯扣 10%（前兩章 8%），S 評價需要正確率 90% 以上
    live: { title: '和韓國朋友的首爾週末', minLevel: 9, scene: '聊作息、週末、天氣喜好，約時間地點、搭地鐵問路', wrong: -10, sAccuracy: 0.9 },
  },
]

export const ALL_UNITS: Unit[] = CHAPTERS.flatMap(c => c.units)
export const unitById = (id: string) => ALL_UNITS.find(u => u.id === id)
export const chapterById = (id: string) => CHAPTERS.find(c => c.id === id)

/** 學習項目（單字、句型、句子題）所屬單元 */
export function findItem(id: string): { unit: Unit; vocab?: Vocab; grammar?: GrammarPoint; question?: Question } | null {
  for (const unit of ALL_UNITS) {
    const vocab = unit.vocab.find(v => v.id === id)
    if (vocab) return { unit, vocab }
    const grammar = unit.grammar.find(g => g.id === id)
    if (grammar) return { unit, grammar }
    const question = unit.questions.find(q => q.itemRef === id)
    if (question) return { unit, question }
  }
  return null
}
