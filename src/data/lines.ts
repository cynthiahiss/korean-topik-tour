// 首頁問候與答題鼓勵（ko：畫面與朗讀；zh：中文）
export interface Line { ko: string; zh: string }

export function greeting(hour: number): Line {
  if (hour >= 18 || hour < 4) return { ko: '좋은 저녁이에요! 오늘도 같이 공부해요.', zh: '晚上好！今天也一起學習吧。' }
  if (hour < 12) return { ko: '좋은 아침이에요! 잘 잤어요?', zh: '早安！睡得好嗎？' }
  return { ko: '안녕하세요! 공부할 시간이에요.', zh: '你好！學習時間到囉。' }
}

export const GREETING_LINES: Line[] = [greeting(21), greeting(8), greeting(15)]

/** 答題時的鼓勵 */
export const CHEERS: Line[] = [
  { ko: '잘했어요!', zh: '做得好！' },
  { ko: '최고예요!', zh: '最棒了！' },
  { ko: '완벽해요!', zh: '完美！' },
  { ko: '정말 잘하네요!', zh: '真的很厲害耶！' },
]
export const RETRY_LINE: Line = { ko: '괜찮아요. 다시 해 봐요.', zh: '沒關係，再試一次。' }
