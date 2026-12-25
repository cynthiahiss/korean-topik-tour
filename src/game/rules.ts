// 遊戲規則：純函式，不依賴畫面（規格書 FR 章節）

// ---------- 換日（FR-DAY-01：台灣時間 04:00 換日） ----------
export const TZ_OFFSET_H = 8
export const ROLLOVER_H = 4

export function gameDay(now: Date): string {
  const t = now.getTime() + (TZ_OFFSET_H - ROLLOVER_H) * 3600_000
  return new Date(t).toISOString().slice(0, 10)
}

export function addDays(day: string, n: number): string {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400_000)
}

// ---------- 簽到（7.2） ----------
export const CHECKIN_REWARDS = [10, 10, 15, 15, 20, 20, 50]
export const MAX_MAKEUP_CARDS = 2

export interface CheckinState {
  lastDay: string | null
  streak: number
  total: number
  makeupCards: number
  history: string[]
}

export const emptyCheckin = (): CheckinState => ({ lastDay: null, streak: 0, total: 0, makeupCards: 0, history: [] })

export interface CheckinResult {
  state: CheckinState
  notes: number
  cycleDay: number
  chest: boolean
  gotMakeupCard: boolean
}

export function hasCheckedIn(s: CheckinState, today: string) {
  return s.lastDay === today
}

export function checkIn(s: CheckinState, today: string): CheckinResult {
  if (s.lastDay === today) throw new Error('今天已簽到')
  const continued = s.lastDay !== null && dayDiff(s.lastDay, today) === 1
  const streak = continued ? s.streak + 1 : 1
  const cycleDay = ((streak - 1) % 7) + 1
  const notes = CHECKIN_REWARDS[cycleDay - 1]
  const gotMakeupCard = cycleDay === 7 && s.makeupCards < MAX_MAKEUP_CARDS
  return {
    state: {
      lastDay: today,
      streak,
      total: s.total + 1,
      makeupCards: s.makeupCards + (gotMakeupCard ? 1 : 0),
      history: [...s.history, today],
    },
    notes,
    cycleDay,
    chest: cycleDay === 7,
    gotMakeupCard,
  }
}

/** 補簽卡只能補「前一天」：上次簽到是前天、今天尚未簽到時才可用 */
export function canUseMakeup(s: CheckinState, today: string) {
  return s.makeupCards > 0 && s.lastDay !== null && dayDiff(s.lastDay, today) === 2
}

export function useMakeup(s: CheckinState, today: string): CheckinState {
  if (!canUseMakeup(s, today)) throw new Error('不能使用補簽卡')
  const yesterday = addDays(today, -1)
  return { ...s, lastDay: yesterday, streak: s.streak + 1, total: s.total + 1, makeupCards: s.makeupCards - 1, history: [...s.history, yesterday] }
}

// ---------- 等級（10.1） ----------
export const MAX_LEVEL = 30
export const xpToNext = (level: number) => 100 + 20 * (level - 1)

export function addXp(level: number, xp: number, gain: number) {
  let lv = level, cur = xp + gain, gained = 0
  while (lv < MAX_LEVEL && cur >= xpToNext(lv)) { cur -= xpToNext(lv); lv++; gained++ }
  return { level: lv, xp: cur, levelsGained: gained, notes: gained * 20 }
}

// ---------- 經驗值（9.1） ----------
export function comboMultiplier(combo: number) {
  if (combo >= 20) return 1.3
  if (combo >= 10) return 1.2
  if (combo >= 5) return 1.1
  return 1
}

export type SkillKind = 'vocab' | 'grammar' | 'listening' | 'sentence'

export function answerXp(opts: { correct: boolean; combo: number; kind: SkillKind; review?: boolean; masteredReplay?: boolean }) {
  if (!opts.correct) return 1
  let xp = opts.review ? 8 : 5
  xp = Math.round(xp * comboMultiplier(opts.combo))
  if (opts.masteredReplay) xp = Math.max(1, Math.floor(xp / 2))
  return xp
}

export const XP = { lesson: 20, testPass: 50, task: 20 }
export const NOTES = { allTasks: 30, firstTestPass: 20 }

// ---------- 測驗（7.5） ----------
export const TEST_PASS_RATE = 0.7
export const isPass = (correct: number, total: number, rate = TEST_PASS_RATE) => total > 0 && correct / total >= rate

// ---------- 錯題 SRS（7.7） ----------
export const SRS_INTERVALS = [1, 2, 4, 7, 14]
export const GRADUATE_RECHECK_DAYS = 30

export interface ReviewItem {
  id: string
  box: number // 1..5；0 = 已畢業
  due: string
  reason?: string
  lapses: number
}

export function srsWrong(item: ReviewItem | undefined, id: string, today: string, reason?: string): ReviewItem {
  return { id, box: 1, due: addDays(today, SRS_INTERVALS[0]), reason: reason ?? item?.reason, lapses: (item?.lapses ?? 0) + 1 }
}

export function srsCorrect(item: ReviewItem, today: string): ReviewItem {
  if (item.box === 0 || item.box >= 5) return { ...item, box: 0, due: addDays(today, GRADUATE_RECHECK_DAYS) }
  return { ...item, box: item.box + 1, due: addDays(today, SRS_INTERVALS[item.box]) }
}

export function dueItems(items: ReviewItem[], today: string, limit = 30) {
  return items.filter(i => i.due <= today).sort((a, b) => a.due.localeCompare(b.due)).slice(0, limit)
}

// ---------- 熟練度（7.8） ----------
export type Tier = 'unseen' | 'learning' | 'bronze' | 'silver' | 'gold'
export interface Mastery { correct: number; recent: boolean[] }

export function recordMastery(m: Mastery | undefined, correct: boolean): Mastery {
  const prev = m ?? { correct: 0, recent: [] }
  return { correct: prev.correct + (correct ? 1 : 0), recent: [...prev.recent, correct].slice(-5) }
}

export function tierOf(m: Mastery | undefined, review?: ReviewItem): Tier {
  if (!m) return 'unseen'
  const lastN = (n: number) => m.recent.length >= n && m.recent.slice(-n).every(Boolean)
  if ((review && review.box === 0) || (m.correct >= 8 && lastN(5))) return 'gold'
  if ((review && review.box >= 3) || (m.correct >= 5 && lastN(3))) return 'silver'
  if (m.correct >= 2) return 'bronze'
  return 'learning'
}

// ---------- 章節 Boss 任務（對話順利度，沿用 Live 熱度規則） ----------
export const LIVE = { start: 40, correct: 5, comboBonus: 2, comboAt: 3, wrong: -8, pass: 80, encoreNotes: 30 }

/** 回傳作答後的熱度（0～100）。combo 為「這題答對後」的連擊數 */
export function nextHeat(heat: number, correct: boolean, combo: number, wrong = LIVE.wrong) {
  const d = correct ? LIVE.correct + (combo >= LIVE.comboAt ? LIVE.comboBonus : 0) : wrong
  return Math.max(0, Math.min(100, heat + d))
}

export type Grade = 'S' | 'A' | 'B' | 'C' | null
/** accuracy：本場正確率（0～1）；sAccuracy：S 評價需要的最低正確率（第 2 章起 0.9） */
export function liveGrade(heat: number, accuracy = 1, sAccuracy = 0): Grade {
  if (heat >= 95 && accuracy >= sAccuracy) return 'S'
  if (heat >= 95) return 'A'
  if (heat >= 90) return 'A'
  if (heat >= 85) return 'B'
  if (heat >= LIVE.pass) return 'C'
  return null
}
export const LIVE_XP: Record<Exclude<Grade, null>, number> = { S: 150, A: 130, B: 110, C: 100 }
export const LIVE_NOTES = { firstPass: 50, sBonus: 30 }

// ---------- 學習階級 ----------
export const RANKS = [
  { name: '韓語新手', level: 0, live: null },
  { name: '自我介紹達人', level: 5, live: 'c1' },
  { name: '首爾購物通', level: 10, live: 'c2' },
  { name: '日常會話王', level: 15, live: 'c3' },
] as const

/** 等級與指定 Live 都達成才升階（只刷經驗值升不上去） */
export function rankOf(level: number, passedLives: Set<string>) {
  let r = 0
  for (let i = 1; i < RANKS.length; i++) {
    const k = RANKS[i]
    if (level >= k.level && k.live && passedLives.has(k.live)) r = i
    else break
  }
  return r
}

/** 解鎖：第一個單元一開始就開；之後要前一個單元測驗通過 */
export function unitUnlocked(index: number, passed: (i: number) => boolean) {
  return index === 0 || passed(index - 1)
}
