// 列出所有要朗讀的西班牙文句子 → 輸出 JSON（給 gen-audio.py 錄音）
// 執行：node scripts/list-speech.ts
import { CHAPTERS } from '../src/data/units.ts'
import { GREETING_LINES, CHEERS, RETRY_LINE } from '../src/data/lines.ts'
import { speechText, audioFileName, NARRATOR, CHARACTER, type Voice } from '../src/game/speech.ts'

export function speechItems() {
  const out = new Map<string, { text: string; voice: Voice; file: string }>()
  const add = (raw: string, voice: Voice) => {
    const text = speechText(raw)
    if (!text || out.has(text)) return
    out.set(text, { text, voice, file: audioFileName(text) })
  }
  GREETING_LINES.forEach(l => add(l.ko, NARRATOR))
  ;[...CHEERS, RETRY_LINE].forEach(l => add(l.ko, NARRATOR))
  for (const u of CHAPTERS.flatMap(c => c.units)) {
    // 對話角色（店員、朋友等）先加，讓他們的台詞用男聲；「你」的台詞用女聲
    u.dialogue.forEach(d => add(d.say ?? d.ko, d.speaker === '你' ? NARRATOR : CHARACTER))
    u.questions.forEach(q => q.say && add(q.say, q.type === 'reply' ? CHARACTER : NARRATOR))
    u.vocab.forEach(v => add(v.say ?? v.ko, NARRATOR))
    u.grammar.forEach(g => g.examples.forEach(e => add(e.say ?? e.ko, NARRATOR)))
  }
  return [...out.values()]
}

if (import.meta.url === `file://${process.argv[1]}`) process.stdout.write(JSON.stringify(speechItems(), null, 1))
