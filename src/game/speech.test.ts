import { describe, it, expect } from 'vitest'
import { speechText, audioFileName } from './speech'

describe('朗讀文字', () => {
  it('去掉說話者前綴（韓文名字、職稱、含空白）', () => {
    expect(speechText('점원: 뭐 드릴까요?')).toBe('뭐 드릴까요?')
    expect(speechText('김민수 씨: 안녕하세요.')).toBe('안녕하세요.')
    expect(speechText('Mina: 네, 좋아요.')).toBe('네, 좋아요.')
  })
  it('一般句子不受影響（時間的冒號不被截斷）', () => {
    expect(speechText('지금 9:30이에요.')).toBe('지금 9:30이에요.')
    expect(speechText('안녕하세요! 반갑습니다.')).toBe('안녕하세요! 반갑습니다.')
  })
  it('去掉中文提示行與填空底線', () => {
    expect(speechText('저는 ______ 사람이에요.\n（我是台灣人。）')).toBe('저는 ... 사람이에요.')
  })
  it('檔名由文字決定且穩定', () => {
    expect(audioFileName('안녕하세요')).toBe(audioFileName('안녕하세요'))
    expect(audioFileName('안녕하세요')).not.toBe(audioFileName('안녕하세요.'))
    expect(audioFileName('안녕하세요')).toMatch(/^[0-9a-f]{8}\.mp3$/)
  })
})
