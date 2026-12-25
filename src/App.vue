<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import { save, today, ensureTasks } from './game/store'
import { hasCheckedIn, dueItems } from './game/rules'
import type { Question } from './data/types'
import type { QuizMode, QuizResult } from './game/types'
import CheckIn from './components/CheckIn.vue'
import Home from './components/Home.vue'
import Lesson from './components/Lesson.vue'
import Quiz from './components/Quiz.vue'
import Result from './components/Result.vue'
import ReviewBook from './components/ReviewBook.vue'
import Collection from './components/Collection.vue'
import Me from './components/Me.vue'

export interface QuizCtx { unitId?: string; chapterId?: string }

type View = 'home' | 'lesson' | 'quiz' | 'result' | 'review' | 'collection' | 'me'
const view = ref<View>('home')
const quiz = ref<{ mode: QuizMode; questions: Question[]; ctx: QuizCtx; key: number } | null>(null)
const lessonUnit = ref('')
const result = ref<QuizResult | null>(null)
const showCheckin = ref(false)
// 免登入：進度只存在這台裝置，開啟時就判斷今天簽到過沒有
ensureTasks()
showCheckin.value = !hasCheckedIn(save.checkin, today())
// 切換頁面（下方分頁、進出課程與測驗）一律從最上面開始
watch(view, () => nextTick(() => window.scrollTo({ top: 0, behavior: 'instant' })))

const reviewDue = computed(() => dueItems(Object.values(save.review), today(), save.settings.reviewLimit).length)

function startQuiz(mode: QuizMode, questions: Question[], ctx: QuizCtx = {}) {
  quiz.value = { mode, questions, ctx, key: Date.now() }
  view.value = 'quiz'
  scrollTo(0, 0)
}
function startLesson(unitId: string) { lessonUnit.value = unitId; view.value = 'lesson'; scrollTo(0, 0) }
function finishQuiz(r: QuizResult) { result.value = r; view.value = 'result'; scrollTo(0, 0) }
const tabs: { id: View; label: string; icon: string }[] = [
  { id: 'home', label: '首頁', icon: '🏠' },
  { id: 'review', label: '錯題本', icon: '📝' },
  { id: 'collection', label: '單字卡', icon: '📒' },
  { id: 'me', label: '我的', icon: '⚙️' },
]
</script>

<template>
  <main class="screen">
    <Home v-if="view === 'home'" :review-due="reviewDue" @lesson="startLesson" @quiz="startQuiz" />
    <Lesson v-else-if="view === 'lesson'" :unit-id="lessonUnit" @done="view = 'home'" @back="view = 'home'" />
    <Quiz v-else-if="view === 'quiz' && quiz" :key="quiz.key" :mode="quiz.mode" :questions="quiz.questions" :unit-id="quiz.ctx.unitId" :chapter-id="quiz.ctx.chapterId" @finish="finishQuiz" @quit="view = 'home'" />
    <Result v-else-if="view === 'result' && result" :result="result" @home="view = 'home'" @retry="startQuiz" />
    <ReviewBook v-else-if="view === 'review'" @quiz="startQuiz" />
    <Collection v-else-if="view === 'collection'" />
    <Me v-else-if="view === 'me'" />
  </main>
  <nav v-if="!['quiz', 'lesson'].includes(view)" class="tabbar">
    <button v-for="t in tabs" :key="t.id" :class="{ on: view === t.id || (t.id === 'home' && view === 'result') }" @click="view = t.id">
      <span class="ico">{{ t.icon }}</span>{{ t.label }}
      <i v-if="t.id === 'review' && reviewDue" class="badge">{{ reviewDue }}</i>
    </button>
  </nav>
  <CheckIn v-if="showCheckin" @close="showCheckin = false" />
</template>
