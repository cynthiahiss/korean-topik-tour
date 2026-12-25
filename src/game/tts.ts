// 發音：優先播放預錄的神經語音（public/audio），沒有錄音才退回手機內建韓文語音
import { speechText, audioFileName } from './speech'

const AUDIO_DIR = 'audio/'
let available: Set<string> | null = null
fetch(AUDIO_DIR + 'manifest.json').then(r => r.json()).then((m: Record<string, string>) => { available = new Set(Object.values(m)) }).catch(() => { available = new Set() })

// 共用同一個 audio 元素：iOS 上只要使用者點過一次發音，之後自動播放（例如聽力題）也能出聲
const player = typeof Audio !== 'undefined' ? new Audio() : null
if (player) player.preload = 'auto'

let voice: SpeechSynthesisVoice | null = null
function pickVoice() {
  if (!('speechSynthesis' in window)) return null
  const vs = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith('ko'))
  voice = vs.find(v => /Yuna|SunHi|Google|Sora/.test(v.name)) ?? vs[0] ?? null
  return voice
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice()
  speechSynthesis.onvoiceschanged = pickVoice
}

/** 有預錄語音或手機韓文語音其中一種就算可以發音 */
export const ttsAvailable = () => (available?.size ?? 0) > 0 || ('speechSynthesis' in window && !!(voice ?? pickVoice()))

function fallback(text: string, slow: boolean) {
  if (!('speechSynthesis' in window)) return false
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ko-KR'
  if (voice) u.voice = voice
  u.rate = slow ? 0.7 : 1
  speechSynthesis.speak(u)
  return true
}

/** raw 可以帶「Agent: 」前綴或中文提示，會先轉成朗讀文字 */
export function speak(raw: string, slow = false) {
  const text = speechText(raw)
  const file = audioFileName(text)
  if (player && available?.has(file)) {
    if ('speechSynthesis' in window) speechSynthesis.cancel()
    player.pause()
    player.src = AUDIO_DIR + file
    player.playbackRate = slow ? 0.75 : 1
    ;(player as any).preservesPitch = true
    // AbortError＝使用者很快又點了別句，屬正常中斷，不要改用機器語音蓋過去
    player.play().catch((e: DOMException) => { if (e.name !== 'AbortError') fallback(text, slow) })
    return true
  }
  return fallback(text, slow)
}
