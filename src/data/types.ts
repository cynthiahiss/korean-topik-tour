// 學習內容的型別（韓文 TOPIK I 初級・生活會話）
import type { SkillKind } from '../game/rules'

/**
 * 單字／片語
 * - ko：韓文（可為片語，如 안녕하세요）
 * - rom：羅馬拼音（選填，Revised Romanization，例如 annyeonghaseyo）
 * - say：朗讀用文字（選填，預設 ko）
 * - confuse：拼字題用的「常見錯誤拼法」（照發音寫、收尾音錯、ㅐ/ㅔ、ㅗ/ㅓ、平音/激音/緊音混淆等），至少 3 個，且不可等於正確拼法
 */
export interface Vocab { id: string; ko: string; zh: string; pos: string; rom?: string; say?: string; confuse: string[] }

export interface Example { ko: string; zh: string; say?: string }
export interface GrammarPoint {
  id: string; pattern: string; zh: string; nuance: string
  breakdown: { part: string; zh: string }[]
  examples: Example[]
  mistakes: string[]
}

/** meaning 看韓文選中文／reverse 看中文選韓文／spelling 選出正確拼字／listen 聽單字
 *  fill 句子填空／order 句子重組／listenSentence 聽句子選意思／reply 選出適當回應 */
export type QType = 'meaning' | 'reverse' | 'spelling' | 'listen' | 'fill' | 'order' | 'listenSentence' | 'reply'

export interface Question {
  id: string
  type: QType
  kind: SkillKind
  itemRef: string // 錯題本／熟練度追蹤的學習項目
  prompt: string // 題目
  say?: string // 要播放的韓文語音（reply 題可帶「점원: 」說話者前綴，朗讀時會去掉）
  options?: string[]
  answer?: string // 選擇題正解（options 之一）
  tokens?: string[] // 句子重組詞塊（可含 1～2 個干擾詞）
  answerOrder?: string[][] // 正確詞塊順序（可有多組正解）
  explain: string
  grammarId?: string
}

export interface DialogueLine { speaker: string; ko: string; zh: string; say?: string }

export interface Unit {
  id: string; chapter: number; no: number; title: string; titleEn: string; scene: string
  vocab: Vocab[]; grammar: GrammarPoint[]
  dialogue: DialogueLine[] // speaker 為「你」代表玩家
  quickCheck: Question[]
  questions: Question[]
}
