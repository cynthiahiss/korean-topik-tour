<script setup lang="ts">
import { computed, ref } from 'vue'
import { save, peekUnit as unit, peekLive as live, today, allTasksDone, claimTasks, passedLives } from '../game/store'
import { xpToNext, dueItems, rankOf, RANKS } from '../game/rules'
import { CHAPTERS, findItem, type Chapter } from '../data/units'
import type { Unit, Question } from '../data/types'
import type { QuizMode } from '../game/types'
import { practiceRound, testRound, reviewRound, liveRound } from '../game/quiz'
import { isUnitUnlocked, liveStatus, nextStep } from '../game/progress'
import { speak } from '../game/tts'
import { greeting } from '../data/lines'
import { hero, uploadHero } from '../game/hero'

const props = defineProps<{ reviewDue: number }>()
const emit = defineEmits<{ lesson: [unitId: string]; quiz: [mode: QuizMode, qs: Question[], ctx: { unitId?: string; chapterId?: string }] }>()
const cheer = computed(() => greeting(new Date().getHours()))
const tasksDone = computed(() => allTasksDone(props.reviewDue))
const rank = computed(() => RANKS[rankOf(save.level, passedLives())].name)
const step = computed(() => nextStep())
const fileInput = ref<HTMLInputElement | null>(null)

const practice = (u: Unit) => emit('quiz', 'practice', practiceRound(u), { unitId: u.id })
const test = (u: Unit) => emit('quiz', 'test', testRound(u), { unitId: u.id })
const startLive = (c: Chapter) => emit('quiz', 'live', liveRound(c.units), { chapterId: c.id })

// 「開始今天的練習」：先清錯題，再照 教學 → 練習 → 測驗 → 下一單元 → Boss 任務
function startToday() {
  if (props.reviewDue) {
    const ids = dueItems(Object.values(save.review), today(), save.settings.reviewLimit).map(i => i.id)
    return emit('quiz', 'review', reviewRound(findItem, ids), {})
  }
  const s = step.value
  if (s.kind === 'lesson') return emit('lesson', s.unit.id)
  if (s.kind === 'test') return test(s.unit)
  if (s.kind === 'live') return startLive(s.chapter)
  practice(s.unit)
}
const nextLabel = computed(() => props.reviewDue ? `先複習 ${props.reviewDue} 個錯題` : step.value.label)
async function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (f) await uploadHero(f)
  input.value = ''
}
</script>

<template>
  <header class="hud">
    <div class="lv">Lv{{ save.level }} <small>{{ rank }}</small></div>
    <div class="bar"><i :style="{ width: (save.xp / xpToNext(save.level)) * 100 + '%' }"></i><span>{{ save.xp }}/{{ xpToNext(save.level) }} XP</span></div>
    <div class="pill">🌸{{ save.notes }}</div>
    <div class="pill">🔥{{ save.checkin.streak }}</div>
  </header>

  <section class="hero">
    <img :src="hero.src" alt="首頁圖片" :style="{ objectPosition: `center ${hero.position}` }" />
    <button class="hero-edit" :disabled="hero.busy" @click="fileInput?.click()">{{ hero.busy ? '上傳中…' : '📷 換圖' }}</button>
    <input ref="fileInput" type="file" accept="image/*" hidden @change="onPick" />
    <div class="hero-greet" @click="speak(cheer.ko)">
      <div class="en">{{ cheer.ko }} 🔊</div>
      <div class="zh">{{ cheer.zh }}</div>
    </div>
  </section>
  <p v-if="hero.message" class="muted small">{{ hero.message }}</p>

  <button class="primary big" @click="startToday">▶ {{ nextLabel }}</button>

  <section class="card-box">
    <h3>今日任務</h3>
    <ul class="tasks">
      <li :class="{ ok: save.tasks.review || !reviewDue }">清錯題 <small>{{ reviewDue ? `剩 ${reviewDue} 題` : '完成' }}</small></li>
      <li :class="{ ok: save.tasks.learn }">學新東西 <small>教學或練習 1 回合</small></li>
      <li :class="{ ok: save.tasks.listen >= 5 }">用耳朵學 <small>聽力 {{ Math.min(save.tasks.listen, 5) }}/5</small></li>
    </ul>
    <button v-if="tasksDone && !save.tasks.claimed" class="primary" @click="claimTasks">領取 🌸30 花瓣</button>
    <p v-else-if="save.tasks.claimed" class="muted">今天的任務都完成了，辛苦了！</p>
  </section>

  <section v-for="ch in CHAPTERS" :key="ch.id" class="card-box">
    <h3>第 {{ ch.no }} 章　{{ ch.title }} <span class="en-sub">{{ ch.titleEn }}</span></h3>
    <template v-for="(u, i) in ch.units" :key="u.id">
      <div v-if="isUnitUnlocked(ch, i)" class="unit on">
        <div><b>{{ u.no }}. {{ u.title }}</b><br><small class="en-sub">{{ u.titleEn }}</small></div>
        <div class="steps">
          <button :class="{ done: unit(u.id).lessonDone }" @click="emit('lesson', u.id)">教學</button>
          <button :class="{ done: unit(u.id).practiceDone > 0 }" :disabled="!unit(u.id).lessonDone" @click="practice(u)">練習</button>
          <button :class="{ done: unit(u.id).passed }" :disabled="!unit(u.id).lessonDone" @click="test(u)">測驗<span v-if="unit(u.id).bestTest"> {{ unit(u.id).bestTest }}%</span></button>
        </div>
      </div>
      <div v-else class="unit locked">
        <div><b>{{ u.no }}. {{ u.title }}</b><br><small>{{ i === 0 ? '通過上一章 Boss 任務後解鎖' : '通過上一單元測驗後解鎖' }}</small></div><span>🔒</span>
      </div>
    </template>
    <div class="unit boss" :class="{ locked: !liveStatus(ch).ok }">
      <div><b>🎯 Boss 任務：{{ ch.live.title }}</b><br>
        <small v-if="live(ch.id).passed">已完成・最佳 {{ live(ch.id).grade }} 評價（順利度 {{ live(ch.id).best }}%）</small>
        <small v-else-if="!liveStatus(ch).ok">🔒 {{ (liveStatus(ch) as any).reason }}</small>
        <small v-else>20 題・對話順利度 80% 以上過關<template v-if="ch.live.sAccuracy">・答錯扣得更多，S 評價要答對 {{ Math.round(ch.live.sAccuracy * 100) }}%</template></small>
      </div>
      <button v-if="liveStatus(ch).ok" class="live-btn" @click="startLive(ch)">{{ live(ch.id).passed ? '再挑戰' : '出發！' }}</button>
    </div>
  </section>
  <p class="muted small">韓文 TOPIK I 初級・生活會話</p>
</template>
