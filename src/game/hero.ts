// 首頁圖片：可隨時上傳更換，只存在這台裝置（localStorage）
import { reactive } from 'vue'

export type HeroPos = 'top' | 'center' | 'bottom'
export const DEFAULT_HERO = 'hero-default.svg'
const KEY = 'ko-topik-hero'
const MAX_EDGE = 1600

interface Cached { updatedAt: string | null; position: HeroPos; dataUrl: string | null }
function loadCache(): Cached {
  try { return { updatedAt: null, position: 'center', dataUrl: null, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { updatedAt: null, position: 'center', dataUrl: null } }
}
const cache = loadCache()
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* 空間不足就只放記憶體 */ }
}

export const hero = reactive({
  src: cache.dataUrl ?? DEFAULT_HERO,
  position: cache.position as HeroPos,
  custom: !!cache.dataUrl,
  busy: false,
  message: '',
})

function apply(c: Cached) {
  Object.assign(cache, c)
  store()
  hero.src = c.dataUrl ?? DEFAULT_HERO
  hero.position = c.position
  hero.custom = !!c.dataUrl
}

/** 縮圖：長邊最多 1600px、轉 JPEG，避免手機原圖太大 */
export async function resizeImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * scale)
    c.height = Math.round(img.naturalHeight * scale)
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  } finally { URL.revokeObjectURL(url) }
}

export async function uploadHero(file: File) {
  hero.message = ''
  if (!file.type.startsWith('image/')) { hero.message = '請選擇圖片檔'; return false }
  hero.busy = true
  try {
    const dataUrl = await resizeImage(file)
    apply({ updatedAt: new Date().toISOString(), position: hero.position, dataUrl })
    hero.message = '已更換首頁圖片'
    return true
  } catch (e) {
    hero.message = `更換失敗：${(e as Error).message}（圖片可能太大，換一張試試）`
    return false
  } finally { hero.busy = false }
}

export async function setHeroPosition(position: HeroPos) {
  apply({ ...cache, position })
}

export async function resetHero() {
  hero.message = ''
  apply({ updatedAt: null, position: 'center', dataUrl: null })
  hero.message = '已恢復預設圖片'
}

