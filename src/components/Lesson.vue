<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import { unitById } from '../data/units'
import { save, unit, gainXp, taskComplete } from '../game/store'
import { XP } from '../game/rules'
import { html } from '../game/quiz'
import { speak } from '../game/tts'

const props = defineProps<{ unitId: string }>()
const emit = defineEmits<{ done: []; back: [] }>()
const U = unitById(props.unitId)!
const step = ref(0) // 0 單字、1..n 句型、n+1 對話、n+2 小檢查
const total = U.grammar.length + 3
// 換頁（下一步／上一步）時回到最上面，從標題開始看
watch(step, () => nextTick(() => window.scrollTo({ top: 0, behavior: 'instant' })))
const zh = computed(() => save.settings.showZh)
const answers = ref<Record<string, string>>({})
const checkOk = computed(() => U.quickCheck.every(q => answers.value[q.id] === q.answer))
const sp = (t: string) => speak(t, save.settings.slowSpeech)

function finish() {
  const u = unit(U.id)
  if (!u.lessonDone) { u.lessonDone = true; gainXp(XP.lesson) }
  taskComplete('learn')
  emit('done')
}
</script>

<template>
  <header class="topbar">
    <button class="ghost" @click="emit('back')">✕</button>
    <div class="progress"><i :style="{ width: ((step + 1) / total) * 100 + '%' }"></i></div>
    <span>{{ step + 1 }}/{{ total }}</span>
  </header>

  <section v-if="step === 0" class="lesson">
    <p class="scene">📍 {{ U.scene }}</p>
    <h2>{{ U.title }} <span class="en-sub">{{ U.titleEn }}</span></h2>
    <p class="muted">先認識這課的單字，點一下可以聽發音。</p>
    <ul class="vocab-list">
      <li v-for="v in U.vocab" :key="v.id" @click="sp(v.say ?? v.ko)">
        <span class="en big-en">{{ v.ko }}<small v-if="save.settings.showIpa && v.rom" class="ipa">{{ v.rom }}</small></span><span>{{ v.zh }}</span><small>{{ v.pos }}</small>
      </li>
    </ul>
  </section>

  <section v-else-if="step <= U.grammar.length" class="lesson" v-for="g in [U.grammar[step - 1]]" :key="g.id">
    <div class="teacher">📘 句型時間</div>
    <h2 class="pattern">{{ g.pattern }}</h2>
    <p class="mean">{{ g.zh }}</p>
    <h4>語感</h4><p>{{ g.nuance }}</p>
    <h4>拆解</h4>
    <ul class="breakdown"><li v-for="b in g.breakdown" :key="b.part"><b>{{ b.part }}</b>{{ b.zh }}</li></ul>
    <h4>例句</h4>
    <ul class="examples">
      <li v-for="e in g.examples" :key="e.ko">
        <div class="en big-en">{{ e.ko }}</div><div v-if="zh" class="zh">{{ e.zh }}</div>
        <div class="play"><button @click="speak(e.say ?? e.ko)">🔊</button><button @click="speak(e.say ?? e.ko, true)">🐢</button></div>
      </li>
    </ul>
    <h4>常見錯誤</h4>
    <ul class="mistakes"><li v-for="m in g.mistakes" :key="m">{{ m }}</li></ul>
  </section>

  <section v-else-if="step === U.grammar.length + 1" class="lesson">
    <h2>情境對話</h2>
    <p class="scene">📍 {{ U.scene }}</p>
    <ul class="dialogue">
      <li v-for="(d, i) in U.dialogue" :key="i" :class="{ 'dlg-me': d.speaker === '你' }" @click="sp(d.say ?? d.ko)">
        <b>{{ d.speaker }}</b>
        <div class="en">{{ d.ko }}</div><div v-if="zh" class="zh">{{ d.zh }}</div>
      </li>
    </ul>
    <p class="muted">點每一句可以聽發音，試著跟著唸一次。</p>
  </section>

  <section v-else class="lesson">
    <h2>小檢查</h2>
    <div v-for="q in U.quickCheck" :key="q.id" class="qc">
      <div class="en big-en" v-html="html(q.prompt, !zh)"></div>
      <div class="opts row">
        <button v-for="o in q.options" :key="o" :class="{ right: answers[q.id] === o && o === q.answer, wrong: answers[q.id] === o && o !== q.answer }" @click="answers[q.id] = o">{{ o }}</button>
      </div>
      <p v-if="answers[q.id] && answers[q.id] !== q.answer" class="hint">再想想：{{ q.explain }}</p>
    </div>
  </section>

  <footer class="bottom">
    <button v-if="step > 0" class="ghost" @click="step--">上一步</button>
    <button v-if="step < total - 1" class="primary" @click="step++">下一步</button>
    <button v-else class="primary" :disabled="!checkOk" @click="finish">完成教學 +{{ XP.lesson }} XP</button>
  </footer>
</template>
