// 玩家資料：只存在這台裝置的 localStorage（含 schemaVersion），可匯出／匯入備份
import { reactive, watch } from 'vue'
import {
  type CheckinState, type ReviewItem, type Mastery, type Grade,
  emptyCheckin, gameDay, addXp, recordMastery, srsWrong, srsCorrect, XP, NOTES,
} from './rules'

const KEY = 'ko-topik-save'
export const SCHEMA_VERSION = 1

export interface UnitProgress { lessonDone: boolean; practiceDone: number; bestTest: number; passed: boolean }
export interface DailyTasks { day: string; review: boolean; learn: boolean; listen: number; claimed: boolean }
export interface LiveProgress { best: number; grade: Grade; passed: boolean; plays: number }
/** showZh：題目與例句顯示中文；slowSpeech：發音預設慢速；autoplay：題目自動播放 */
export interface Settings { showZh: boolean; showIpa: boolean; slowSpeech: boolean; autoplay: boolean; reviewLimit: number }

export interface Save {
  schemaVersion: number
  level: number
  xp: number
  notes: number // 花瓣（貨幣）
  checkin: CheckinState
  units: Record<string, UnitProgress>
  lives: Record<string, LiveProgress>
  review: Record<string, ReviewItem>
  mastery: Record<string, Mastery>
  tasks: DailyTasks
  settings: Settings
  stats: { answered: number; correct: number }
}

export const freshSave = (): Save => ({
  schemaVersion: SCHEMA_VERSION, level: 1, xp: 0, notes: 0,
  checkin: emptyCheckin(), units: {}, lives: {}, review: {}, mastery: {},
  tasks: { day: '', review: false, learn: false, listen: 0, claimed: false },
  settings: { showZh: true, showIpa: true, slowSpeech: false, autoplay: true, reviewLimit: 30 },
  stats: { answered: 0, correct: 0 },
})

function migrate(raw: any): Save {
  const base = freshSave()
  if (!raw || typeof raw !== 'object') return base
  return { ...base, ...raw, settings: { ...base.settings, ...raw.settings }, tasks: { ...base.tasks, ...raw.tasks }, schemaVersion: SCHEMA_VERSION }
}

function load(): Save {
  try { return migrate(JSON.parse(localStorage.getItem(KEY) || 'null')) } catch { return freshSave() }
}

export const save = reactive<Save>(load())
watch(save, v => localStorage.setItem(KEY, JSON.stringify(v)), { deep: true })

export const today = () => gameDay(new Date())

export function ensureTasks() {
  const d = today()
  if (save.tasks.day !== d) save.tasks = { day: d, review: false, learn: false, listen: 0, claimed: false }
}

/** 唯讀取得進度（畫面用，不會建立新資料） */
export const peekUnit = (id: string): UnitProgress => save.units[id] ?? { lessonDone: false, practiceDone: 0, bestTest: 0, passed: false }
export const peekLive = (id: string): LiveProgress => save.lives[id] ?? { best: 0, grade: null, passed: false, plays: 0 }

export function live(id: string): LiveProgress {
  if (!save.lives[id]) save.lives[id] = { best: 0, grade: null, passed: false, plays: 0 }
  return save.lives[id]
}
export const passedLives = () => new Set(Object.entries(save.lives).filter(([, l]) => l.passed).map(([k]) => k))

export function unit(id: string): UnitProgress {
  if (!save.units[id]) save.units[id] = { lessonDone: false, practiceDone: 0, bestTest: 0, passed: false }
  return save.units[id]
}

/** 加 XP，回傳升了幾級 */
export function gainXp(n: number) {
  const r = addXp(save.level, save.xp, n)
  save.level = r.level; save.xp = r.xp; save.notes += r.notes
  return r.levelsGained
}

export function recordAnswer(itemRef: string, correct: boolean, opts: { inReview: boolean; reason?: string }) {
  const t = today()
  save.stats.answered++
  if (correct) save.stats.correct++
  save.mastery[itemRef] = recordMastery(save.mastery[itemRef], correct)
  const cur = save.review[itemRef]
  if (!correct) save.review[itemRef] = srsWrong(cur, itemRef, t, opts.reason)
  else if (cur && opts.inReview && cur.due <= t) save.review[itemRef] = srsCorrect(cur, t)
}

export function taskComplete(k: 'review' | 'learn') {
  ensureTasks()
  if (!save.tasks[k]) { save.tasks[k] = true; gainXp(XP.task) }
}
export function addListen(n: number) {
  ensureTasks()
  const before = save.tasks.listen
  save.tasks.listen += n
  if (before < 5 && save.tasks.listen >= 5) gainXp(XP.task)
}
export function allTasksDone(reviewDue: number) {
  return (save.tasks.review || reviewDue === 0) && save.tasks.learn && save.tasks.listen >= 5
}
export function claimTasks() {
  save.tasks.claimed = true; save.notes += NOTES.allTasks
}

export function exportSave() { return JSON.stringify(save, null, 2) }
export function importSave(json: string) { Object.assign(save, migrate(JSON.parse(json))) }
export function resetSave() { Object.assign(save, freshSave()) }
/** 用伺服器上的進度整份取代 */
export function replaceSave(data: unknown) { Object.assign(save, migrate(data)) }
