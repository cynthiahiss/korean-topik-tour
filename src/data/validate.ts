// 內容檢查（單元資料格式與出題最低需求）。測試與 scripts/check-unit.ts 共用；不 import 任何值，node 可直接載入
import type { Unit } from './types'

/** 每單元至少要有的題數（進階難度出題需要） */
export const MIN = { vocab: 12, grammar: 3, fill: 4, order: 4, reply: 3, listenSentence: 4, dialogue: 4 }

export function validateUnit(u: Unit): string[] {
  const err: string[] = []
  const e = (m: string) => err.push(`${u.id}: ${m}`)
  if (u.vocab.length < MIN.vocab) e(`單字只有 ${u.vocab.length} 個（至少 ${MIN.vocab}）`)
  if (u.grammar.length < MIN.grammar) e(`句型只有 ${u.grammar.length} 個`)
  if (u.dialogue.length < MIN.dialogue) e(`對話只有 ${u.dialogue.length} 句`)
  for (const t of ['fill', 'order', 'reply', 'listenSentence'] as const) {
    const n = u.questions.filter(q => q.type === t).length
    if (n < MIN[t]) e(`${t} 題只有 ${n} 題（至少 ${MIN[t]}）`)
  }
  const ids = new Set<string>()
  for (const v of u.vocab) {
    if (ids.has(v.id)) e(`重複 id ${v.id}`)
    ids.add(v.id)
    const conf = v.confuse ?? []
    if (conf.length < 3) e(`${v.id} 錯誤拼法少於 3 個`)
    if (conf.includes(v.ko)) e(`${v.id} 錯誤拼法包含正解`)
    if (new Set(conf).size !== conf.length) e(`${v.id} 錯誤拼法重複`)
    if (u.vocab.some(o => o !== v && o.ko === v.ko)) e(`單字重複 ${v.ko}`)
    if (u.vocab.some(o => o !== v && o.zh === v.zh)) e(`中文意思重複 ${v.zh}（選項會撞）`)
  }
  for (const g of u.grammar) {
    if (ids.has(g.id)) e(`重複 id ${g.id}`)
    ids.add(g.id)
    if (g.examples.length < 3) e(`${g.id} 例句少於 3 句`)
    if (!g.mistakes.length) e(`${g.id} 沒有常見錯誤`)
  }
  const qids = new Set<string>()
  for (const q of u.questions) {
    if (qids.has(q.id)) e(`重複題目 id ${q.id}`)
    qids.add(q.id)
    if (q.grammarId && !u.grammar.some(g => g.id === q.grammarId)) e(`${q.id} grammarId ${q.grammarId} 不存在`)
    const refOk = q.itemRef === q.id || u.vocab.some(v => v.id === q.itemRef) || u.grammar.some(g => g.id === q.itemRef)
    if (!refOk) e(`${q.id} itemRef ${q.itemRef} 不存在`)
    if (!q.explain) e(`${q.id} 沒有解析`)
    if (q.type === 'order') {
      if (!q.tokens?.length || !q.answerOrder?.length) { e(`${q.id} 缺 tokens/answerOrder`); continue }
      for (const a of q.answerOrder) {
        const pool = [...q.tokens]
        for (const t of a) {
          const i = pool.indexOf(t)
          if (i < 0) { e(`${q.id} 正解詞塊「${t}」不在 tokens`); break }
          pool.splice(i, 1)
        }
        if (q.tokens.length - a.length > 2) e(`${q.id} 干擾詞超過 2 個`)
      }
    } else {
      if (!q.options?.length || !q.answer) { e(`${q.id} 缺 options/answer`); continue }
      if (!q.options.includes(q.answer)) e(`${q.id} 正解不在選項中`)
      if (new Set(q.options).size !== q.options.length) e(`${q.id} 選項重複`)
      if (q.options.length < 3) e(`${q.id} 選項少於 3 個`)
    }
    if ((q.type === 'listenSentence' || q.type === 'reply') && !q.say) e(`${q.id} 聽力／回應題缺 say`)
    const kindOk = { fill: ['grammar', 'vocab'], order: ['sentence'], reply: ['sentence'], listenSentence: ['listening'] } as Record<string, string[]>
    if (kindOk[q.type] && !kindOk[q.type].includes(q.kind)) e(`${q.id} kind ${q.kind} 與題型 ${q.type} 不符`)
  }
  for (const q of u.quickCheck) if (!u.questions.includes(q) || !q.options) e(`quickCheck ${q.id} 必須是本單元的選擇題`)
  if (u.quickCheck.length !== 2) e('quickCheck 需要 2 題')
  if (!u.dialogue.some(d => d.speaker === '你')) e('對話裡要有「你」的台詞')
  return err
}
