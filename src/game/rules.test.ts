import { describe, it, expect } from 'vitest'
import {
  gameDay, addDays, checkIn, emptyCheckin, canUseMakeup, useMakeup, addXp, xpToNext,
  answerXp, isPass, srsWrong, srsCorrect, dueItems, tierOf, recordMastery,
} from './rules'

describe('換日 04:00（台灣時間）', () => {
  it('台灣 03:59 仍算前一天，04:00 換日', () => {
    expect(gameDay(new Date('2026-12-15T19:59:00Z'))).toBe('2026-12-15') // 台灣 12/16 03:59
    expect(gameDay(new Date('2026-12-15T20:00:00Z'))).toBe('2026-12-16') // 台灣 12/16 04:00
  })
})

describe('簽到 AC-02 / AC-03', () => {
  it('連續 7 天依表發放並在第 7 天給寶箱與補簽卡', () => {
    let s = emptyCheckin(); const got: number[] = []
    let d = '2026-12-01'; let last
    for (let i = 0; i < 7; i++) { last = checkIn(s, d); s = last.state; got.push(last.notes); d = addDays(d, 1) }
    expect(got).toEqual([10, 10, 15, 15, 20, 20, 50])
    expect(last!.chest).toBe(true)
    expect(s.makeupCards).toBe(1)
    expect(checkIn(s, d).cycleDay).toBe(1) // 第 8 天新一輪
  })
  it('中斷後連續天數歸零、累計保留', () => {
    let s = checkIn(emptyCheckin(), '2026-12-01').state
    s = checkIn(s, '2026-12-02').state
    s = checkIn(s, '2026-12-05').state
    expect(s.streak).toBe(1); expect(s.total).toBe(3)
  })
  it('同一天不能重複簽到', () => {
    const s = checkIn(emptyCheckin(), '2026-12-01').state
    expect(() => checkIn(s, '2026-12-01')).toThrow()
  })
  it('補簽卡只能補前一天、上限 2 張', () => {
    let s = { ...checkIn(emptyCheckin(), '2026-12-01').state, makeupCards: 2 }
    expect(canUseMakeup(s, '2026-12-03')).toBe(true)
    expect(canUseMakeup(s, '2026-12-04')).toBe(false)
    s = useMakeup(s, '2026-12-03')
    expect(s.lastDay).toBe('2026-12-02'); expect(s.makeupCards).toBe(1)
    expect(checkIn(s, '2026-12-03').state.streak).toBe(3)
    // 已 2 張時第 7 天不再加
    let t = { ...emptyCheckin(), makeupCards: 2 }; let d = '2026-12-01'
    for (let i = 0; i < 7; i++) { t = checkIn(t, d).state; d = addDays(d, 1) }
    expect(t.makeupCards).toBe(2)
  })
})

describe('等級與 XP AC-11', () => {
  it('升級門檻 100 + 20×(Lv−1)', () => {
    expect(xpToNext(1)).toBe(100); expect(xpToNext(10)).toBe(280)
    expect(addXp(1, 90, 140)).toEqual({ level: 3, xp: 10, levelsGained: 2, notes: 40 })
  })
  it('連擊加成', () => {
    expect(answerXp({ correct: true, combo: 0, kind: 'vocab' })).toBe(5)
    expect(answerXp({ correct: true, combo: 10, kind: 'vocab' })).toBe(6)
    expect(answerXp({ correct: true, combo: 20, kind: 'vocab' })).toBe(7) // 5×1.3=6.5
    expect(answerXp({ correct: true, combo: 0, kind: 'vocab', review: true })).toBe(8)
    expect(answerXp({ correct: false, combo: 0, kind: 'vocab' })).toBe(1)
  })
})

describe('測驗過關 AC-05', () => {
  it('正確率 ≥ 70%', () => { expect(isPass(7, 10)).toBe(true); expect(isPass(6, 10)).toBe(false) })
})

describe('錯題 SRS AC-07 / AC-08', () => {
  it('答錯進第 1 格，答對依 1/2/4/7/14 天前進，第 5 格答對畢業', () => {
    let it = srsWrong(undefined, 'v1', '2026-12-01')
    expect(it).toMatchObject({ box: 1, due: '2026-12-02' })
    const dues: string[] = []
    let day = it.due
    for (let i = 0; i < 4; i++) { it = srsCorrect(it, day); dues.push(it.due); day = it.due }
    expect(dues).toEqual(['2026-12-04', '2026-12-08', '2026-12-15', '2026-12-29'])
    expect(it.box).toBe(5)
    it = srsCorrect(it, day)
    expect(it.box).toBe(0)
    expect(srsWrong(it, 'v1', day).box).toBe(1)
  })
  it('每日上限，超出順延並優先最舊', () => {
    const items = Array.from({ length: 5 }, (_, i) => ({ id: 'x' + i, box: 1, due: addDays('2026-12-01', -i), lapses: 1 }))
    const d = dueItems(items, '2026-12-01', 3)
    expect(d.map(x => x.id)).toEqual(['x4', 'x3', 'x2'])
  })
})

describe('熟練度 AC-12', () => {
  it('銅銀金', () => {
    let m = recordMastery(undefined, true)
    expect(tierOf(m)).toBe('learning')
    m = recordMastery(m, true); expect(tierOf(m)).toBe('bronze')
    for (let i = 0; i < 3; i++) m = recordMastery(m, true)
    expect(tierOf(m)).toBe('silver')
    for (let i = 0; i < 3; i++) m = recordMastery(m, true)
    expect(tierOf(m)).toBe('gold')
  })
})

import { nextHeat, liveGrade, LIVE, rankOf, unitUnlocked } from './rules'

describe('Boss 任務 熱度 FR-BL-02／AC-09', () => {
  it('答對 +5、連擊 3 以上再 +2、答錯 −8，限制在 0～100', () => {
    expect(nextHeat(40, true, 1)).toBe(45)
    expect(nextHeat(40, true, 3)).toBe(47)
    expect(nextHeat(40, false, 0)).toBe(32)
    expect(nextHeat(5, false, 0)).toBe(0)
    expect(nextHeat(98, true, 5)).toBe(100)
    expect(nextHeat(40, false, 0, -10)).toBe(30) // 第 2 章答錯扣得更多
  })
  it('20 題答對 16 題（錯的分散）可以過關，答對 12 題不行', () => {
    const run = (pattern: boolean[]) => { let h = LIVE.start, c = 0; for (const ok of pattern) { c = ok ? c + 1 : 0; h = nextHeat(h, ok, c) } return h }
    const p16 = Array.from({ length: 20 }, (_, i) => i % 5 !== 4)
    expect(run(p16)).toBeGreaterThanOrEqual(80)
    const p12 = Array.from({ length: 20 }, (_, i) => i % 5 < 3)
    expect(run(p12)).toBeLessThan(80)
  })
  it('評等', () => {
    expect(liveGrade(100)).toBe('S'); expect(liveGrade(92)).toBe('A'); expect(liveGrade(86)).toBe('B')
    expect(liveGrade(80)).toBe('C'); expect(liveGrade(79)).toBe(null)
  })
})

describe('升等與解鎖 AC-10', () => {
  it('要同時達到等級與通過 Live', () => {
    expect(rankOf(9, new Set())).toBe(0)
    expect(rankOf(4, new Set(['c1']))).toBe(0)
    expect(rankOf(5, new Set(['c1']))).toBe(1)
    expect(rankOf(30, new Set(['c1']))).toBe(1)
  })
  it('前一單元通過才解鎖下一單元', () => {
    const passed = [true, false]
    expect(unitUnlocked(0, i => passed[i])).toBe(true)
    expect(unitUnlocked(1, i => passed[i])).toBe(true)
    expect(unitUnlocked(2, i => passed[i])).toBe(false)
  })
})

describe('Boss 任務評價（進階）', () => {
  it('第 2 章起 S 評價要正確率 90%，不夠就是 A', () => {
    expect(liveGrade(100, 0.85, 0.9)).toBe('A')
    expect(liveGrade(100, 0.9, 0.9)).toBe('S')
    expect(liveGrade(100, 0.85)).toBe('S') // 第 1 章不看正確率
    expect(liveGrade(79, 1, 0.9)).toBe(null)
  })
})
