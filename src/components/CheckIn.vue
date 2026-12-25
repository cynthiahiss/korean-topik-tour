<script setup lang="ts">
import { computed, ref } from 'vue'
import { save, today } from '../game/store'
import { checkIn, canUseMakeup, useMakeup, CHECKIN_REWARDS, type CheckinResult } from '../game/rules'
import { hero } from '../game/hero'

const emit = defineEmits<{ close: [] }>()
const res = ref<CheckinResult | null>(null)
const h = new Date().getHours()
const greet = h >= 18 || h < 4 ? '좋은 저녁이에요!' : h < 12 ? '좋은 아침이에요!' : '안녕하세요!'
const makeupOk = computed(() => canUseMakeup(save.checkin, today()))
// 預覽：今天簽到後會是第幾天
const nextCycle = computed(() => {
  const s = save.checkin
  const cont = s.lastDay && (Date.parse(today()) - Date.parse(s.lastDay)) / 864e5 === 1
  return (((cont ? s.streak : 0)) % 7) + 1
})

function doMakeup() { save.checkin = useMakeup(save.checkin, today()) }
function doCheckin() {
  const r = checkIn(save.checkin, today())
  save.checkin = r.state
  save.notes += r.notes
  res.value = r
}
</script>

<template>
  <div class="modal">
    <div class="sheet checkin">
      <img class="checkin-img" :src="hero.src" :style="{ objectPosition: `center ${hero.position}` }" />
      <template v-if="!res">
        <h2>今日簽到</h2>
        <p>{{ greet }} 오늘도 한국어 조금 공부해요!<br><small class="muted">今天也來學一點韓文吧。</small></p>
        <ol class="week">
          <li v-for="(n, i) in CHECKIN_REWARDS" :key="i" :class="{ done: i < nextCycle - 1, now: i === nextCycle - 1 }">
            <small>第{{ i + 1 }}天</small><b>{{ i === 6 ? '🎁' : '🌸' }}{{ n }}</b>
          </li>
        </ol>
        <p v-if="makeupOk" class="hint">昨天忘了簽到？你有 {{ save.checkin.makeupCards }} 張補簽卡。
          <button class="ghost" @click="doMakeup">使用補簽卡</button></p>
        <button class="primary big" @click="doCheckin">簽到</button>
      </template>
      <template v-else>
        <h2>簽到成功！</h2>
        <p class="reward">🌸 +{{ res.notes }} 花瓣</p>
        <p>連續 {{ res.state.streak }} 天・累計 {{ res.state.total }} 天</p>
        <p v-if="res.chest" class="reward">🎁 第 7 天禮物！<span v-if="res.gotMakeupCard">獲得補簽卡 ×1</span></p>
        <button class="primary big" @click="emit('close')">開始今天的練習</button>
      </template>
    </div>
  </div>
</template>
