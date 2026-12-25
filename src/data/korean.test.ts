// 韓文書寫檢查：要朗讀的句子必須是韓文（不能混進中文、日文假名、西文符號），空白與標點正常
import { describe, it, expect } from 'vitest'
import { ALL_UNITS } from './units'
import { speechText } from '../game/speech'

const texts: { where: string; s: string }[] = []
for (const u of ALL_UNITS) {
  u.vocab.forEach(v => { texts.push({ where: `${u.id} ${v.id}`, s: v.ko }); if (v.say) texts.push({ where: `${u.id} ${v.id} say`, s: v.say }) })
  u.grammar.forEach(g => g.examples.forEach(e => texts.push({ where: `${u.id} ${g.id}`, s: e.say ?? e.ko })))
  u.dialogue.forEach((d, i) => texts.push({ where: `${u.id} 對話${i + 1}`, s: d.say ?? d.ko }))
  u.questions.forEach(q => {
    if (q.say) texts.push({ where: q.id, s: q.say })
    if (q.answerOrder) q.answerOrder.forEach(a => texts.push({ where: q.id, s: a.join(' ') }))
  })
}

describe('韓文書寫', () => {
  it('每句都含韓文字母', () => {
    expect(texts.filter(({ s }) => !/[가-힣]/.test(speechText(s)))).toEqual([])
  })
  it('朗讀文字不含漢字、日文假名、西文倒問號', () => {
    expect(texts.filter(({ s }) => /[\u4e00-\u9fff\u3040-\u30ff¿¡]/.test(speechText(s)))).toEqual([])
  })
  it('沒有連續空白、標點前不留空白', () => {
    expect(texts.filter(({ s }) => / {2,}| [.,?!]/.test(s))).toEqual([])
  })
  it('朗讀文字不含阿拉伯數字（數字要寫成韓文，TTS 才會用對漢字音／固有語）', () => {
    expect(texts.filter(({ s }) => /\d/.test(speechText(s)))).toEqual([])
  })
  it('拼字干擾項都是完整韓文音節', () => {
    const bad = ALL_UNITS.flatMap(u => u.vocab).filter(v => v.confuse.some(c => /[ㄱ-ㅎㅏ-ㅣ]/.test(c) || !/[가-힣]/.test(c)))
    expect(bad.map(v => v.id)).toEqual([])
  })
})
