// 語音文字：決定「要唸什麼」與「對應哪個錄音檔」。不 import 任何值，讓 node 腳本也能直接載入。

/** 說話者前綴（점원: / 김민수 씨: / Mina: ），題目裡用來標示是誰在說話；冒號後一定有空白，時間 9:30 不受影響 */
export const SPEAKER_PREFIX = /^[A-Za-z가-힣][A-Za-z가-힣 ]{0,20}:\s+/

/** 顯示文字 → 朗讀文字：去掉說話者前綴、題目第二行的中文提示、填空底線 */
export function speechText(s: string): string {
  return s
    .replace(SPEAKER_PREFIX, '')
    .replace(/\n.*$/s, '') // 換行後的中文提示
    .replace(/_{2,}/g, '...') // 填空底線
    .replace(/\s+/g, ' ')
    .trim()
}

export type Voice = 'ko-KR-SunHiNeural' | 'ko-KR-InJoonNeural'
/** 旁白、例句、「你」的台詞：女聲；店員、朋友等對話角色：男聲 */
export const NARRATOR: Voice = 'ko-KR-SunHiNeural'
export const CHARACTER: Voice = 'ko-KR-InJoonNeural'

/** 錄音檔名：由文字決定，內容改了檔名就會變 */
export function audioFileName(text: string): string {
  let h = 0x811c9dc5
  for (const ch of new TextEncoder().encode(text)) { h ^= ch; h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(16).padStart(8, '0') + '.mp3'
}
