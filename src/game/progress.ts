// 進度：解鎖判斷與「下一步該做什麼」
import { CHAPTERS, type Chapter } from '../data/units'
import type { Unit } from '../data/types'
import { save, peekUnit as unit, peekLive as live } from './store'
import { unitUnlocked } from './rules'

export function isUnitUnlocked(ch: Chapter, index: number) {
  if (ch.no > 1) {
    const prev = CHAPTERS.find(c => c.no === ch.no - 1)
    if (prev && !live(prev.id).passed) return false
  }
  return unitUnlocked(index, i => unit(ch.units[i].id).passed)
}

export type LiveLock = { ok: true } | { ok: false; reason: string }
export function liveStatus(ch: Chapter): LiveLock {
  const left = ch.units.filter(u => !unit(u.id).passed).length
  if (left) return { ok: false, reason: `還有 ${left} 個單元沒通過` }
  if (save.level < ch.live.minLevel) return { ok: false, reason: `Lv${ch.live.minLevel} 才能挑戰` }
  return { ok: true }
}

export type Step =
  | { kind: 'lesson' | 'practice' | 'test'; unit: Unit; label: string }
  | { kind: 'live'; chapter: Chapter; label: string }
  | { kind: 'grind'; unit: Unit; label: string }

/** 首頁大按鈕：照「教學 → 練習 → 測驗 → 下一單元 → Boss 任務」的順序找下一步（錯題由首頁另外先處理） */
export function nextStep(): Step {
  for (const ch of CHAPTERS) {
    for (let i = 0; i < ch.units.length; i++) {
      if (!isUnitUnlocked(ch, i)) break
      const u = ch.units[i], p = unit(u.id)
      if (p.passed) continue
      if (!p.lessonDone) return { kind: 'lesson', unit: u, label: `上新課：${u.title}` }
      if (!p.practiceDone) return { kind: 'practice', unit: u, label: `練習：${u.title}` }
      return { kind: 'test', unit: u, label: `挑戰單元測驗：${u.title}` }
    }
    if (!live(ch.id).passed) {
      const st = liveStatus(ch)
      if (st.ok) return { kind: 'live', chapter: ch, label: `Boss 任務：${ch.live.title}` }
      // 等級不夠：去練習已學的單元賺經驗值
      const u = ch.units[Math.floor(Math.random() * ch.units.length)]
      return { kind: 'grind', unit: u, label: `累積經驗值（${st.reason}）` }
    }
  }
  const all = CHAPTERS.flatMap(c => c.units)
  return { kind: 'grind', unit: all[Math.floor(Math.random() * all.length)], label: '再練一回合' }
}
