<script setup lang="ts">
import { computed, ref } from 'vue'
import { save, today } from '../game/store'
import { dueItems, SRS_INTERVALS } from '../game/rules'
import type { Question } from '../data/types'
import { findItem } from '../data/units'
import { SPEAKER_PREFIX } from '../game/speech'
import { reviewRound } from '../game/quiz'
import type { QuizMode } from '../game/types'

const emit = defineEmits<{ quiz: [mode: QuizMode, qs: Question[], ctx: {}] }>()
const filter = ref('全部')
const items = computed(() => Object.values(save.review).filter(i => i.box > 0))
const graduated = computed(() => Object.values(save.review).filter(i => i.box === 0).length)
const due = computed(() => dueItems(Object.values(save.review), today(), save.settings.reviewLimit))
const reasons = computed(() => ['全部', ...new Set(items.value.map(i => i.reason ?? '其他'))])
const shown = computed(() => items.value.filter(i => filter.value === '全部' || (i.reason ?? '其他') === filter.value).sort((a, b) => a.due.localeCompare(b.due)))

function label(id: string) {
  const f = findItem(id)
  if (!f) return { ko: id, zh: '' }
  const where = `第${f.unit.chapter}章-${f.unit.no}`
  if (f.vocab) return { ko: f.vocab.ko, zh: `${f.vocab.zh}・${where}` }
  if (f.grammar) return { ko: f.grammar.pattern, zh: `${f.grammar.zh}・${where}` }
  const q = f.question!
  if (q.type === 'order') return { ko: q.answerOrder![0].join(' '), zh: `${q.prompt}・${where}` }
  return { ko: q.prompt.replace(SPEAKER_PREFIX, '').replace(/\n.*$/s, ''), zh: `句子・${where}` }
}
const startDue = () => emit('quiz', 'review', reviewRound(findItem, due.value.map(i => i.id)), {})
const startAll = () => emit('quiz', 'review', reviewRound(findItem, shown.value.map(i => i.id)), {})
</script>

<template>
  <h2>📝 待加強（錯題本）</h2>
  <p class="muted">答錯的單字和句子會放進這裡。依 {{ SRS_INTERVALS.join('、') }} 天間隔複習，第 5 格再答對就「領回」畢業。</p>
  <div class="stats">
    <div><b>{{ due.length }}</b><small>今天到期</small></div>
    <div><b>{{ items.length }}</b><small>待領回</small></div>
    <div><b>{{ graduated }}</b><small>已畢業</small></div>
  </div>
  <button class="primary big" :disabled="!due.length" @click="startDue">{{ due.length ? `複習今天的 ${due.length} 題` : '今天沒有到期的錯題 🎉' }}</button>
  <div class="chips"><button v-for="r in reasons" :key="r" :class="{ on: filter === r }" @click="filter = r">{{ r }}</button></div>
  <ul class="review-list">
    <li v-for="i in shown" :key="i.id">
      <div><span class="en">{{ label(i.id).ko }}</span><small>{{ label(i.id).zh }}</small></div>
      <div class="meta"><span class="box">第{{ i.box }}格</span><small>{{ i.due <= today() ? '今天' : i.due.slice(5) }}・{{ i.reason }}</small></div>
    </li>
  </ul>
  <button v-if="shown.length" class="ghost" @click="startAll">自主加練這 {{ shown.length }} 題（不受每日上限）</button>
</template>
