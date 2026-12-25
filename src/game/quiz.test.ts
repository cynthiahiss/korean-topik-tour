import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { CHAPTERS, ALL_UNITS, findItem } from '../data/units'
import { validateUnit } from '../data/validate'
import { practiceRound, testRound, liveRound, reviewRound, vocabQuestion, checkOrder, isHard, html } from './quiz'
import { speechItems } from '../../scripts/list-speech'

// 固定亂數，讓測試可重現
function seeded(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 2 ** 32; return seed / 2 ** 32 } }
const RUNS = 30

describe('內容資料', () => {
  it('3 章、每章 4 單元', () => {
    expect(CHAPTERS.length).toBe(3)
    CHAPTERS.forEach(c => expect(c.units.length).toBe(4))
  })
  it.each(ALL_UNITS.map(u => [u.id, u] as const))('%s 通過格式檢查', (_, u) => {
    expect(validateUnit(u)).toEqual([])
  })
  it('所有學習項目 id 全域不重複（錯題本要能找回所屬單元）', () => {
    const ids = ALL_UNITS.flatMap(u => [...u.vocab.map(v => v.id), ...u.grammar.map(g => g.id), ...u.questions.map(q => q.id)])
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i)
    expect(dup).toEqual([])
  })
  it('單元章節編號與所在章節一致', () => {
    CHAPTERS.forEach(c => c.units.forEach((u, i) => { expect(u.chapter).toBe(c.no); expect(u.no).toBe(i + 1) }))
  })
})

describe('出題', () => {
  const check = (qs: ReturnType<typeof practiceRound>) => {
    for (const q of qs) {
      if (q.type === 'order') {
        expect(q.answerOrder!.some(a => checkOrder(q, a))).toBe(true)
      } else {
        expect(q.options).toContain(q.answer)
        expect(new Set(q.options).size).toBe(q.options!.length)
        expect(q.options!.length).toBeGreaterThanOrEqual(3)
      }
    }
  }
  it.each(ALL_UNITS.map(u => [u.id, u] as const))('%s 練習 10 題、測驗 10 題（聽力≥2、句子≥2）', (_, u) => {
    for (let s = 0; s < RUNS; s++) {
      const p = practiceRound(u, seeded(s))
      expect(p.length).toBe(10)
      check(p)
      const t = testRound(u, seeded(s + 100))
      expect(t.length).toBe(10)
      check(t)
      expect(t.filter(q => q.kind === 'listening').length).toBeGreaterThanOrEqual(2)
      expect(t.filter(q => q.type === 'order' || q.type === 'reply').length).toBeGreaterThanOrEqual(2)
      expect(new Set(t.map(q => q.id)).size).toBe(10)
      if (isHard(u)) expect(t.filter(q => q.type === 'meaning').length).toBe(0)
    }
  })
  it.each(CHAPTERS.map(c => [c.id, c] as const))('%s Boss 任務 20 題、聽力≥5', (_, c) => {
    for (let s = 0; s < RUNS; s++) {
      const qs = liveRound(c.units, seeded(s))
      expect(qs.length).toBe(20)
      check(qs)
      expect(qs.filter(q => q.kind === 'listening').length).toBeGreaterThanOrEqual(5)
    }
  })
  it('拼字題的選項是同一個字的錯誤拼法', () => {
    for (const u of ALL_UNITS) for (const v of u.vocab) {
      const q = vocabQuestion(v, u.vocab, 'spelling', seeded(1))
      expect(q.options!.filter(o => o === v.ko).length).toBe(1)
      expect(q.options!.every(o => o === v.ko || v.confuse.includes(o))).toBe(true)
    }
  })
  it('錯題複習可依項目 id 找回題目', () => {
    const ids = ALL_UNITS.flatMap(u => [u.vocab[0].id, u.questions.find(q => q.type === 'order')!.itemRef, u.questions.find(q => q.type === 'fill')!.itemRef])
    const qs = reviewRound(findItem, ids, seeded(3))
    expect(qs.length).toBe(ids.length)
  })
  it('html() 會跳脫並可隱藏中文提示', () => {
    expect(html('a<b>\n（中文）', true)).toBe('a&lt;b&gt;')
    expect(html('x\n（中文）')).toBe('x<br>（中文）')
  })
})

describe('語音', () => {
  it('每一句要朗讀的韓文都有預錄音檔', () => {
    const items = speechItems()
    expect(items.length).toBeGreaterThan(300)
    const manifestPath = new URL('../../public/audio/manifest.json', import.meta.url)
    expect(existsSync(manifestPath)).toBe(true)
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, string>
    const missing = items.filter(i => manifest[i.text] !== i.file || !existsSync(new URL(`../../public/audio/${i.file}`, import.meta.url)))
    expect(missing.map(m => m.text)).toEqual([])
  })
})
