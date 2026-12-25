// 文字工具與出題
import type { Question, Unit, Vocab } from '../data/types'

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

/** 顯示用：跳脫 HTML、換行轉 <br>；hideZh=true 時去掉題目第二行的中文提示 */
export function html(s: string, hideZh = false): string {
  const t = hideZh ? s.replace(/\n（[^）]*）$/, '') : s
  return esc(t).replace(/\n/g, '<br>')
}

export type Rng = () => number
export function shuffle<T>(arr: T[], rng: Rng = Math.random): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const pick = <T,>(arr: T[], n: number, rng: Rng) => shuffle(arr, rng).slice(0, n)
/** 干擾選項：同詞性優先 */
const distractors = (v: Vocab, pool: Vocab[], n: number, rng: Rng) => {
  const cand = pool.filter(x => x.id !== v.id && x.ko !== v.ko && x.zh !== v.zh)
  return [...shuffle(cand.filter(x => x.pos === v.pos), rng), ...shuffle(cand.filter(x => x.pos !== v.pos), rng)].slice(0, n)
}

export type VType = 'meaning' | 'reverse' | 'spelling' | 'listen'

export function vocabQuestion(v: Vocab, pool: Vocab[], type: VType, rng: Rng = Math.random): Question {
  const others = distractors(v, pool, 3, rng)
  const id = `${v.id}:${type}`
  const say = v.say ?? v.ko
  const ipa = v.rom ? `（${v.rom}）` : ''
  switch (type) {
    case 'meaning':
      return { id, type, kind: 'vocab', itemRef: v.id, prompt: v.ko, say, options: shuffle([v.zh, ...others.map(o => o.zh)], rng), answer: v.zh,
        explain: `${v.ko}${ipa}＝${v.zh}` }
    case 'reverse':
      return { id, type, kind: 'vocab', itemRef: v.id, prompt: v.zh, options: shuffle([v.ko, ...others.map(o => o.ko)], rng), answer: v.ko,
        explain: `「${v.zh}」是 ${v.ko}${ipa}` }
    case 'spelling':
      // 看中文、聽發音，從常見錯誤拼法中選出正確拼字
      return { id, type, kind: 'vocab', itemRef: v.id, prompt: v.zh, say, options: shuffle([v.ko, ...pick(v.confuse, 3, rng)], rng), answer: v.ko,
        explain: `正確拼法是 ${v.ko}${ipa}（${v.zh}）` }
    case 'listen':
      return { id, type, kind: 'listening', itemRef: v.id, prompt: v.ko, say, options: shuffle([v.ko, ...others.map(o => o.ko)], rng), answer: v.ko,
        explain: `聽到的是 ${v.ko}${ipa}＝${v.zh}` }
  }
}

const VTYPES: VType[] = ['meaning', 'reverse', 'spelling', 'listen']

export function shuffleOptions(q: Question, rng: Rng = Math.random): Question {
  return q.options ? { ...q, options: shuffle(q.options, rng) } : { ...q, tokens: shuffle(q.tokens ?? [], rng) }
}

/** 第 3 章起提高難度：少考「看韓文選中文」，多考拼字、句子重組與聽句子 */
export const isHard = (u: Unit) => u.chapter >= 3

const byType = (u: Unit, ...t: Question['type'][]) => u.questions.filter(q => t.includes(q.type))

/** 單元練習：單字 5、文法／句子 3、聽力 2（進階：單字 3、填空／句子 5、聽句子 2） */
export function practiceRound(u: Unit, rng: Rng = Math.random): Question[] {
  if (isHard(u)) {
    const vs = pick(u.vocab, 3, rng).map((v, i) => vocabQuestion(v, u.vocab, (['reverse', 'spelling', 'spelling'] as VType[])[i], rng))
    const gram = pick(byType(u, 'fill', 'order', 'reply'), 5, rng)
    const listen = pick(byType(u, 'listenSentence'), 2, rng)
    return shuffle([...vs, ...gram, ...listen], rng).map(q => shuffleOptions(q, rng))
  }
  const types = shuffle<VType>(['meaning', 'reverse', 'spelling', 'meaning', 'reverse'], rng)
  const vs = pick(u.vocab, 5, rng).map((v, i) => vocabQuestion(v, u.vocab, types[i], rng))
  const gram = pick(byType(u, 'fill', 'order', 'reply'), 3, rng)
  const listen = [vocabQuestion(pick(u.vocab, 1, rng)[0], u.vocab, 'listen', rng), ...pick(byType(u, 'listenSentence'), 1, rng)]
  return shuffle([...vs, ...gram, ...listen], rng).map(q => shuffleOptions(q, rng))
}

/** 單元測驗：10 題，至少 2 題聽力、2 題句子（進階：單字 2、填空 2、句子 3、聽句子 3） */
export function testRound(u: Unit, rng: Rng = Math.random): Question[] {
  if (isHard(u)) {
    const vs = pick(u.vocab, 2, rng).map((v, i) => vocabQuestion(v, u.vocab, (['reverse', 'spelling'] as VType[])[i], rng))
    const fill = pick(byType(u, 'fill'), 2, rng)
    const sentence = [...pick(byType(u, 'order'), 2, rng), ...pick(byType(u, 'reply'), 1, rng)]
    const listen = pick(byType(u, 'listenSentence'), 3, rng)
    return shuffle([...vs, ...fill, ...sentence, ...listen], rng).map(q => shuffleOptions(q, rng))
  }
  const vs = pick(u.vocab, 3, rng).map((v, i) => vocabQuestion(v, u.vocab, (['meaning', 'reverse', 'spelling'] as VType[])[i], rng))
  const fill = pick(byType(u, 'fill'), 2, rng)
  const sentence = [...pick(byType(u, 'order'), 1, rng), ...pick(byType(u, 'reply'), 1, rng)]
  const listen = [...pick(byType(u, 'listenSentence'), 2, rng), vocabQuestion(pick(u.vocab, 1, rng)[0], u.vocab, 'listen', rng)]
  return shuffle([...vs, ...fill, ...sentence, ...listen], rng).map(q => shuffleOptions(q, rng))
}

/** 章節 Boss 任務：20 題，每個單元各 5 題，聽力至少 5 題 */
export function liveRound(units: Unit[], rng: Rng = Math.random): Question[] {
  const all: Question[] = []
  units.forEach((u, i) => {
    if (isHard(u)) {
      // 進階：每單元 單字 1、填空 1、聽句子 1、重組 1、回應 1；第一個單元的單字改聽力，湊滿 5 題聽力
      const v = pick(u.vocab, 1, rng)[0]
      all.push(vocabQuestion(v, u.vocab, i === 0 ? 'listen' : (['spelling', 'reverse'] as VType[])[i % 2], rng))
      all.push(...pick(byType(u, 'fill'), 1, rng))
      all.push(...pick(byType(u, 'listenSentence'), 1, rng))
      all.push(...pick(byType(u, 'order'), 1, rng))
      all.push(...pick(byType(u, 'reply'), 1, rng))
      return
    }
    const [v1, v2] = pick(u.vocab, 2, rng)
    all.push(vocabQuestion(v1, u.vocab, (['meaning', 'spelling', 'reverse', 'meaning'] as VType[])[i % 4], rng))
    all.push(vocabQuestion(v2, u.vocab, i === 0 ? 'listen' : (['reverse', 'meaning', 'spelling'] as VType[])[i % 3], rng))
    all.push(...pick(byType(u, 'fill'), 1, rng))
    all.push(...pick(byType(u, 'listenSentence'), 1, rng))
    all.push(...pick(byType(u, 'order', 'reply'), 1, rng))
  })
  return shuffle(all, rng).map(q => shuffleOptions(q, rng))
}

/** 錯題複習：依學習項目出題，盡量換題型。find 回傳該項目所在單元 */
export function reviewRound(find: (id: string) => { unit: Unit } | null, itemIds: string[], rng: Rng = Math.random): Question[] {
  const out: Question[] = []
  for (const id of itemIds) {
    const u = find(id)?.unit
    if (!u) continue
    const v = u.vocab.find(x => x.id === id)
    if (v) { out.push(vocabQuestion(v, u.vocab, VTYPES[Math.floor(rng() * VTYPES.length)], rng)); continue }
    const cands = u.questions.filter(q => q.itemRef === id)
    if (cands.length) out.push(shuffleOptions(pick(cands, 1, rng)[0], rng))
  }
  return out
}

/** 句子重組：可有多組正解 */
export function checkOrder(q: Question, chosen: string[]) {
  return (q.answerOrder ?? []).some(a => a.length === chosen.length && a.every((t, i) => t === chosen[i]))
}
