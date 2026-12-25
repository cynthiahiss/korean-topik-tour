<script setup lang="ts">
import { computed } from 'vue'
import { save, exportSave, importSave, resetSave } from '../game/store'
import { ttsAvailable } from '../game/tts'
import { hero, uploadHero, resetHero, setHeroPosition, type HeroPos } from '../game/hero'

const acc = computed(() => save.stats.answered ? Math.round((save.stats.correct / save.stats.answered) * 100) : 0)
const tts = ttsAvailable()
const POS: { id: HeroPos; label: string }[] = [{ id: 'top', label: '靠上' }, { id: 'center', label: '置中' }, { id: 'bottom', label: '靠下' }]

async function onHero(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (f) await uploadHero(f)
  input.value = ''
}
function doResetHero() { if (confirm('恢復成預設的首頁圖片？')) resetHero() }

function doExport() {
  const blob = new Blob([exportSave()], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `korean-topik-tour-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
}
function doImport(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f || !confirm('匯入會覆蓋目前的進度，確定嗎？')) return
  f.text().then(t => { try { importSave(t); alert('已匯入') } catch { alert('檔案格式不正確') } })
}
function doReset() { if (confirm('確定要清除所有進度？') && confirm('真的確定嗎？這個動作無法復原。')) resetSave() }
</script>

<template>
  <h2>我的</h2>
  <div class="stats">
    <div><b>{{ save.checkin.total }}</b><small>累計簽到</small></div>
    <div><b>{{ save.stats.answered }}</b><small>總題數</small></div>
    <div><b>{{ acc }}%</b><small>總正確率</small></div>
  </div>
  <p class="muted">補簽卡 {{ save.checkin.makeupCards }}/2・連續 {{ save.checkin.streak }} 天・花瓣 🌸{{ save.notes }}</p>

  <section class="card-box settings">
    <h3>首頁圖片</h3>
    <div class="hero-preview"><img :src="hero.src" :style="{ objectPosition: `center ${hero.position}` }" alt="目前的首頁圖片" /></div>
    <p class="muted">{{ hero.custom ? '目前是你上傳的圖片。' : '目前是預設圖片。' }}圖片只存在這台裝置。</p>
    <div class="row">
      <label class="primary file">{{ hero.busy ? '上傳中…' : hero.custom ? '更換圖片' : '上傳圖片' }}<input type="file" accept="image/*" :disabled="hero.busy" @change="onHero" /></label>
      <button v-if="hero.custom" class="ghost" @click="doResetHero">恢復預設</button>
    </div>
    <div v-if="hero.custom" class="chips"><span class="muted">對齊：</span><button v-for="p in POS" :key="p.id" :class="{ on: hero.position === p.id }" @click="setHeroPosition(p.id)">{{ p.label }}</button></div>
    <p v-if="hero.message" class="muted">{{ hero.message }}</p>
  </section>

  <section class="card-box settings">
    <h3>設定</h3>
    <label><input type="checkbox" v-model="save.settings.showZh" /> 顯示中文翻譯（關掉可練韓文理解）</label>
    <label><input type="checkbox" v-model="save.settings.showIpa" /> 單字顯示羅馬拼音</label>
    <label><input type="checkbox" v-model="save.settings.autoplay" /> 題目自動播放發音</label>
    <label><input type="checkbox" v-model="save.settings.slowSpeech" /> 發音預設慢速</label>
    <label>每日複習上限 <select v-model.number="save.settings.reviewLimit"><option v-for="n in [10, 20, 30, 50, 100]" :key="n" :value="n">{{ n }}</option></select></label>
    <p v-if="!tts" class="hint">這台裝置找不到韓文語音，聽力題可能無法播放。</p>
  </section>

  <section class="card-box settings">
    <h3>資料備份</h3>
    <p class="muted">進度只存在這台裝置的瀏覽器裡（清除瀏覽器資料會不見）。換手機或怕遺失時，先「匯出備份」，到新裝置再「匯入備份」。</p>
    <div class="row"><button class="ghost" @click="doExport">匯出備份</button><label class="ghost file">匯入備份<input type="file" accept="application/json" @change="doImport" /></label></div>
    <button class="danger" @click="doReset">清除所有進度</button>
  </section>
  <p class="muted small">韓文 TOPIK I 初級・生活會話</p>
</template>
