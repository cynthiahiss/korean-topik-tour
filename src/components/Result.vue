<script setup lang="ts">
import { computed } from 'vue'
import type { QuizResult, QuizMode } from '../game/types'
import type { Question } from '../data/types'
import { unitById, chapterById, findItem } from '../data/units'
import { save } from '../game/store'
import { LIVE } from '../game/rules'
import { html, testRound, practiceRound, reviewRound, liveRound } from '../game/quiz'

const props = defineProps<{ result: QuizResult }>()
const emit = defineEmits<{ home: []; retry: [mode: QuizMode, qs: Question[], ctx: { unitId?: string; chapterId?: string }] }>()
const r = props.result
const pct = Math.round((r.correct / r.total) * 100)
const u = r.unitId ? unitById(r.unitId) : undefined
const ch = r.chapterId ? chapterById(r.chapterId) : undefined
const line = computed(() => {
  if (r.mode === 'live') return r.passed ? { ko: '정말 잘했어요!', zh: '你表現得太棒了！', ico: '🏆' } : r.stopped ? { ko: '다음에는 꼭 할 수 있어요.', zh: '下次一定沒問題。', ico: '🧭' } : { ko: '아까워요! 조금만 더!', zh: '好可惜，只差一點！', ico: '😮' }
  if (r.mode === 'test') return r.passed ? { ko: '합격! 다음 단원으로 가요.', zh: '過關了！前往下一單元吧。', ico: '🎉' } : { ko: '괜찮아요. 다시 연습해요.', zh: '沒關係，再練習一次吧。', ico: '💪' }
  return pct >= 80 ? { ko: '수고했어요!', zh: '表現很好！', ico: '👍' } : { ko: '내일 다시 복습해요.', zh: '錯的地方明天會再出現喔。', ico: '📌' }
})
// 順利度歸零中斷時，要花花瓣才能馬上重來
const encoreCost = r.mode === 'live' && r.stopped ? LIVE.encoreNotes : 0
const canRetry = computed(() => save.notes >= encoreCost)
function retry() {
  if (r.mode === 'live' && ch) {
    save.notes -= encoreCost
    return emit('retry', 'live', liveRound(ch.units), { chapterId: ch.id })
  }
  if (r.mode === 'test' && u) emit('retry', 'test', testRound(u), { unitId: u.id })
  else if (r.mode === 'review') emit('retry', 'review', reviewRound(findItem, r.wrong.map(w => w.q.itemRef)), {})
  else if (u) emit('retry', 'practice', practiceRound(u), { unitId: u.id })
}
const retryLabel = computed(() => r.mode === 'live' ? (r.passed ? '再挑戰一次' : encoreCost ? `馬上重來（🌸${encoreCost}）` : '再挑戰一次') : r.mode === 'test' && !r.passed ? '再考一次' : '再來一回合')
</script>

<template>
  <section class="result">
    <div class="result-ico">{{ line.ico }}</div>
    <div class="bubble"><div class="en">{{ line.ko }}</div><small>{{ line.zh }}</small></div>
    <template v-if="r.mode === 'live'">
      <h2>{{ r.passed ? '🎯 Boss 任務完成！' : r.stopped ? '對話中斷…' : 'Boss 任務未過關' }}</h2>
      <div v-if="r.grade" class="grade">{{ r.grade }}</div>
      <p class="muted">最後對話順利度 {{ r.heat }}%（80% 以上過關）</p>
      <p v-if="r.grade === 'A' && (r.heat ?? 0) >= 95 && ch?.live.sAccuracy" class="muted">順利度滿分，但正確率 {{ pct }}% 未達 {{ Math.round(ch.live.sAccuracy * 100) }}%，所以是 A；再挑戰一次拿 S 吧！</p>
      <p v-if="r.firstPass" class="reward">第 {{ ch?.no }} 章完成！</p>
    </template>
    <h2 v-else-if="r.mode === 'test'">{{ r.passed ? '🎉 單元測驗通過' : '還差一點' }}</h2>
    <h2 v-else>{{ r.mode === 'review' ? '錯題複習完成' : '練習結束' }}</h2>
    <div class="stats">
      <div><b>{{ pct }}%</b><small>正確率 {{ r.correct }}/{{ r.total }}<template v-if="r.stopped">（中途停止）</template></small></div>
      <div><b>+{{ r.xp }}</b><small>XP</small></div>
      <div><b>{{ r.maxCombo }}</b><small>最高連擊</small></div>
    </div>
    <p v-if="r.mode === 'test'" class="muted">過關門檻：70%</p>
    <p v-if="r.mode === 'test' && r.firstPass" class="reward">🔓 解鎖下一個單元！</p>
    <p v-if="r.notes" class="reward">🌸 +{{ r.notes }} 花瓣</p>
    <p v-if="r.levelsGained" class="reward">⬆️ 升到 Lv{{ save.level }}！</p>
    <p v-if="r.newReview" class="muted">有 {{ r.newReview }} 個項目進了錯題本，明天會再出現。</p>

    <div v-if="r.wrong.length" class="card-box">
      <h3>{{ r.mode === 'test' || r.mode === 'live' ? '解析' : '這回合答錯的' }}</h3>
      <ul class="wrong-list">
        <li v-for="(w, i) in r.wrong" :key="i">
          <div class="en" v-html="html(w.q.prompt)"></div>
          <div>正解：<span class="en">{{ w.q.answer ?? w.q.answerOrder![0].join(' ') }}</span></div>
          <div class="muted">你的答案：{{ w.chosen }}</div>
          <small>{{ w.q.explain }}</small>
        </li>
      </ul>
    </div>
    <div class="row">
      <button class="ghost" :disabled="!canRetry" @click="retry">{{ retryLabel }}</button>
      <button class="primary" @click="emit('home')">回首頁</button>
    </div>
  </section>
</template>
