// 檢查單元檔：node scripts/check-unit.ts src/data/unit2-1.ts
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { validateUnit } from '../src/data/validate.ts'

let bad = 0
for (const f of process.argv.slice(2)) {
  const mod = await import(pathToFileURL(resolve(f)).href)
  for (const [name, u] of Object.entries(mod) as [string, any][]) {
    if (!u || typeof u !== 'object' || !('vocab' in u)) continue
    const errs = validateUnit(u)
    const count = (t: string) => u.questions.filter((q: any) => q.type === t).length
    console.log(`${name}（${u.id}）單字 ${u.vocab.length}・句型 ${u.grammar.length}・填空 ${count('fill')}・重組 ${count('order')}・回應 ${count('reply')}・聽句 ${count('listenSentence')}`)
    errs.forEach(e => console.log('  ✗', e))
    bad += errs.length
  }
}
console.log(bad ? `共 ${bad} 個問題` : '✓ 全部通過')
process.exit(bad ? 1 : 0)
