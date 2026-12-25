<script setup lang="ts">
import { computed } from 'vue'
import { save } from '../game/store'
import { tierOf, type Tier } from '../game/rules'
import { CHAPTERS } from '../data/units'
import { speak } from '../game/tts'

const TIER: Record<Tier, string> = { unseen: '未遇見', learning: '學習中', bronze: '銅', silver: '銀', gold: '金' }
const groups = computed(() => CHAPTERS.flatMap(ch => ch.units.map(u => {
  const seen = !!save.units[u.id]?.lessonDone
  return {
    key: u.id, title: `第 ${ch.no} 章－${u.no}　${u.title}`,
    cards: u.vocab.map(v => {
      let t = tierOf(save.mastery[v.id], save.review[v.id])
      if (t === 'unseen' && seen) t = 'learning'
      return { v, t }
    }),
  }
})))
const all = computed(() => groups.value.flatMap(g => g.cards))
const got = computed(() => all.value.filter(c => ['bronze', 'silver', 'gold'].includes(c.t)).length)
</script>

<template>
  <h2>📒 單字卡收藏</h2>
  <p class="muted">答對越多次，卡片會從銅 → 銀 → 金。目前收集 {{ got }}/{{ all.length }}</p>
  <template v-for="g in groups" :key="g.key">
    <h4>{{ g.title }}</h4>
    <div class="collection">
      <button v-for="c in g.cards" :key="c.v.id" class="vcard" :class="c.t" :disabled="c.t === 'unseen'" @click="speak(c.v.say ?? c.v.ko)">
        <template v-if="c.t !== 'unseen'">
          <span class="en">{{ c.v.ko }}</span>
          <small>{{ c.v.zh }}</small>
        </template>
        <span v-else class="en">？</span>
        <i>{{ TIER[c.t] }}</i>
      </button>
    </div>
  </template>
</template>
