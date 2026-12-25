<script setup lang="ts">
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import type { Question } from '../data/types'
import type { QuizMode, QuizResult } from '../game/types'
import { save, unit, live, gainXp, recordAnswer, taskComplete, addListen, today, peekUnit } from '../game/store'
import { answerXp, isPass, XP, NOTES, dueItems, LIVE, nextHeat, liveGrade, LIVE_XP, LIVE_NOTES } from '../game/rules'
import { html, checkOrder } from '../game/quiz'
import { speak } from '../game/tts'
import { chapterById } from '../data/units'
import { CHEERS, RETRY_LINE } from '../data/lines'

const props = defineProps<{ mode: QuizMode; questions: Question[]; unitId?: string; chapterId?: string }>()
const emit = defineEmits<{ finish: [r: QuizResult]; quit: [] }>()

const queue = ref<{ q: Question; retry: boolean }[]>(props.questions.map(q => ({ q, retry: false })))
const idx = ref(0)
const cur = computed(() => queue.value[idx.value])
const q = computed(() => cur.value?.q)
const picked = ref<string | null>(null)
const order = ref<number[]>([]) // 句子重組：已選詞塊的索引
const answered = ref(false)
const lastCorrect = ref(false)
const combo = ref(0)
const maxCombo = ref(0)
const correct = ref(0)
const xp = ref(0)
const wrong = ref<{ q: Question; chosen: string }[]>([])
const listenCount = ref(0)
const newReview = ref(0)
const hideZh = computed(() => !save.settings.showZh)
const isLive = props.mode === 'live'
const isTest = props.mode === 'test' || isLive // 不即時解析
const firstTotal = props.questions.length
const heat = ref<number>(LIVE.start)
const heatDelta = ref(0)
const chapter = props.chapterId ? chapterById(props.chapterId) : undefined
const masteredReplay = props.mode === 'practice' && !!props.unitId && peekUnit(props.unitId).passed

const isListen = computed(() => q.value && (q.value.type === 'listen' || q.value.type === 'listenSentence'))
const reaction = computed(() => {
  if (!answered.value || isTest) return null
  if (!lastCorrect.value) return RETRY_LINE
  if (combo.value >= 5) return { ko: `${combo.value}연속 정답! 대단해요!`, zh: `${combo.value} 連擊！好厲害！` }
  return CHEERS[combo.value % CHEERS.length]
})

const TYPE_LABEL: Record<string, string> = {
  meaning: '選出中文意思', reverse: '選出韓文', spelling: '選出正確拼字', listen: '聽音選字',
  fill: '句子填空', order: '排出句子', listenSentence: '聽句子選意思', reply: '選出適當的回應',
}
const REASON: Record<string, string> = {
  meaning: '單字', reverse: '單字', spelling: '拼字', listen: '聽力', listenSentence: '聽力', fill: '文法', order: '句型', reply: '會話',
}
/** 題目區顯示韓文的題型（字比較大、用韓文字型） */
const enPrompt = computed(() => q.value && ['meaning', 'fill', 'reply'].includes(q.value.type))

function play(slow = false) { if (q.value?.say) speak(q.value.say, slow || save.settings.slowSpeech) }
function onShow() {
  picked.value = null; order.value = []; answered.value = false
  if (q.value?.say && (isListen.value || q.value.type === 'reply' || save.settings.autoplay)) setTimeout(() => play(), 250)
}
onMounted(onShow)
watch(idx, onShow)
// 下一題時回到最上面（解析較長時畫面會被捲下去）
watch(idx, () => nextTick(() => window.scrollTo({ top: 0, behavior: 'instant' })))
// QA 用：網址帶 ?qa 時，把目前題目掛到 window 方便自動化測試
if (location.search.includes('qa')) watch(q, v => { (window as any).__q = v }, { immediate: true })

function submit(choice: string) {
  if (answered.value || !q.value) return
  const item = cur.value
  const qq = item.q
  const ok = qq.type === 'order' ? checkOrder(qq, order.value.map(i => qq.tokens![i])) : choice === qq.answer
  picked.value = choice
  answered.value = true
  lastCorrect.value = ok
  if (!item.retry) {
    // 只有第一次作答計分、進錯題本與熟練度
    if (ok) { correct.value++; combo.value++; maxCombo.value = Math.max(maxCombo.value, combo.value) } else combo.value = 0
    const hadReview = !!save.review[qq.itemRef]
    recordAnswer(qq.itemRef, ok, { inReview: props.mode === 'review', reason: REASON[qq.type] })
    if (!ok && !hadReview) newReview.value++
    xp.value += answerXp({ correct: ok, combo: combo.value, kind: qq.kind, review: props.mode === 'review', masteredReplay })
    if (qq.kind === 'listening') listenCount.value++
    if (!ok) wrong.value.push({ q: qq, chosen: choice })
    if (isLive) { const h = nextHeat(heat.value, ok, combo.value, chapter?.live.wrong); heatDelta.value = h - heat.value; heat.value = h }
    // 練習／複習時，答錯的題目在本回合結束前再出現一次
    if (!ok && !isTest) queue.value.push({ q: qq, retry: true })
  } else if (ok) combo.value++
  if (ok && !isTest && qq.say && !isListen.value && qq.type !== 'reply') play()
  if (isLive && heat.value <= 0) return setTimeout(() => finish(true), 700)
  if (isTest) setTimeout(next, isLive ? 650 : 450)
}

function submitOrder() {
  const qq = q.value!
  submit(order.value.map(i => qq.tokens![i]).join(' '))
}

function next() {
  if (idx.value < queue.value.length - 1) { idx.value++; return }
  finish()
}

let finished = false
function finish(stopped = false) {
  if (finished) return
  finished = true
  const levelBefore = save.level
  let bonusXp = 0, notes = 0, passed: boolean | undefined, firstPass = false, grade: QuizResult['grade']
  if (props.mode === 'practice' && props.unitId) { unit(props.unitId).practiceDone++; taskComplete('learn') }
  if (props.mode === 'test' && props.unitId) {
    const u = unit(props.unitId)
    const pct = Math.round((correct.value / firstTotal) * 100)
    passed = isPass(correct.value, firstTotal)
    u.bestTest = Math.max(u.bestTest, pct)
    if (passed && !u.passed) { firstPass = true; u.passed = true; bonusXp += XP.testPass; notes += NOTES.firstTestPass }
    taskComplete('learn')
  }
  if (isLive && props.chapterId) {
    const l = live(props.chapterId)
    l.plays++
    grade = stopped ? null : liveGrade(heat.value, correct.value / firstTotal, chapter?.live.sAccuracy)
    passed = !!grade
    l.best = Math.max(l.best, heat.value)
    if (grade) {
      bonusXp += LIVE_XP[grade]
      if (!l.passed) { firstPass = true; notes += LIVE_NOTES.firstPass + (grade === 'S' ? LIVE_NOTES.sBonus : 0) }
      const order = ['C', 'B', 'A', 'S']
      if (!l.grade || order.indexOf(grade) > order.indexOf(l.grade)) l.grade = grade
      l.passed = true
    }
    taskComplete('learn')
  }
  if (props.mode === 'review' && dueItems(Object.values(save.review), today()).length === 0) taskComplete('review')
  if (listenCount.value) addListen(listenCount.value)
  save.notes += notes
  gainXp(xp.value + bonusXp)
  emit('finish', {
    mode: props.mode, total: stopped ? idx.value + 1 : firstTotal, correct: correct.value, xp: xp.value + bonusXp, notes, maxCombo: maxCombo.value,
    levelsGained: save.level - levelBefore, passed, firstPass, wrong: wrong.value, newReview: newReview.value,
    unitId: props.unitId, chapterId: props.chapterId, heat: isLive ? heat.value : undefined, grade, stopped,
  })
}

const progress = computed(() => Math.min(idx.value + 1, queue.value.length) / queue.value.length)
const orderText = computed(() => order.value.map(i => q.value!.tokens![i]))
const modeTag = computed(() => ({
  test: '單元測驗（不提示，結束後統一解析）', review: '錯題複習', practice: '練習中',
  live: `🎯 Boss 任務：${chapter?.live.title ?? ''}・順利度 80% 以上過關`,
}[props.mode]))
</script>

<template>
  <header class="topbar">
    <button class="ghost" @click="emit('quit')">✕</button>
    <div v-if="isLive" class="heat" :class="{ hot: heat >= 80, cold: heat < 30 }">
      <i :style="{ width: heat + '%' }"></i><b class="goal"></b><span>💬 順利度 {{ heat }}%</span>
    </div>
    <div v-else class="progress"><i :style="{ width: progress * 100 + '%' }"></i></div>
    <span v-if="!isTest && combo >= 2" class="combo">🔥{{ combo }}</span>
    <span v-else>{{ idx + 1 }}/{{ queue.length }}</span>
  </header>
  <p class="mode-tag">{{ modeTag }}<span v-if="cur?.retry">・再挑戰一次</span></p>

  <section v-if="q" class="question">
    <p class="qtype">{{ TYPE_LABEL[q.type] }}</p>

    <div v-if="isListen" class="listen">
      <button class="speaker" @click="play()">🔊</button>
      <button class="ghost" @click="play(true)">🐢 慢速重播</button>
      <div v-if="answered && !isTest" class="en big-en reveal">{{ q.prompt }}</div>
    </div>
    <div v-else class="prompt" :class="{ 'is-en': enPrompt }">
      <span v-html="html(q.prompt, hideZh)"></span>
      <button v-if="q.say" class="mini" @click="play()">🔊</button>
    </div>

    <template v-if="q.type === 'order'">
      <div class="order-line"><button v-for="(i, k) in order" :key="k" class="token chosen" :disabled="answered" @click="order.splice(k, 1)">{{ q.tokens![i] }}</button><span v-if="!order.length" class="muted">點下面的詞塊組成句子</span></div>
      <div class="tokens"><button v-for="(t, i) in q.tokens" :key="i" class="token" :disabled="answered || order.includes(i)" @click="order.push(i)">{{ t }}</button></div>
      <button v-if="!answered" class="primary" :disabled="!order.length" @click="submitOrder">確定</button>
    </template>
    <div v-else class="opts">
      <button v-for="o in q.options" :key="o" :disabled="answered"
        :class="{ ko: /[A-Za-z]/.test(o) && !/[\u4e00-\u9fff]/.test(o), right: answered && (!isTest || isLive) && o === q.answer, wrong: answered && (!isTest || isLive) && o === picked && o !== q.answer, picked: answered && props.mode === 'test' && o === picked }"
        @click="submit(o)">{{ o }}</button>
    </div>

    <div v-if="isLive && answered" class="live-flash" :class="lastCorrect ? 'ok' : 'ng'">
      {{ lastCorrect ? '👍 一切順利！' : '😵 出了點狀況…' }} {{ heatDelta >= 0 ? '+' : '' }}{{ heatDelta }}%
    </div>

    <div v-if="answered && !isTest" class="feedback" :class="lastCorrect ? 'ok' : 'ng'">
      <div class="who"><span class="who-ico">{{ lastCorrect ? '🎉' : '💪' }}</span><div><b>{{ lastCorrect ? '答對了！' : '答錯了' }}</b><div v-if="reaction" class="en">{{ reaction.ko }}</div><small v-if="reaction">{{ reaction.zh }}</small></div></div>
      <p v-if="!lastCorrect && q.type === 'order'">正確：<span class="en">{{ q.answerOrder![0].join(' ') }}</span><br><small>你排的：{{ orderText.join(' ') }}</small></p>
      <p v-else-if="!lastCorrect">正確：<span class="en">{{ q.answer }}</span></p>
      <p class="explain">{{ q.explain }}</p>
      <button class="primary" @click="next">{{ idx < queue.length - 1 ? '下一題' : '看結果' }}</button>
    </div>
  </section>
</template>
