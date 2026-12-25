// 離線快取
// - 頁面（HTML）與語音清單：網路優先，離線才用快取 → 更新版本後不會卡在舊頁面
// - 帶雜湊的資源（JS/CSS）、圖片、語音：快取優先
// - 安裝時預先下載全部語音，離線也能聽
// - 免登入版：進度與首頁圖片都存在 localStorage
const CACHE = 'ko-topik-v1'
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    await c.addAll(['./', './manifest.webmanifest', './audio/manifest.json', './hero-default.svg'])
    try {
      const m = await (await fetch('./audio/manifest.json')).json()
      await c.addAll([...new Set(Object.values(m))].map(f => './audio/' + f))
    } catch { /* 語音預載失敗不影響安裝 */ }
  })())
  self.skipWaiting()
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))))
  self.clients.claim()
})
self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return
  const isPage = req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')
  if (isPage || req.url.endsWith('/audio/manifest.json')) {
    const key = isPage ? './' : req.url
    e.respondWith(fetch(req).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put(key, copy)); return r
    }).catch(() => caches.match(key)))
    return
  }
  // 以網址為鍵比對（忽略 Range 標頭），回完整檔案
  e.respondWith(caches.match(req.url).then(hit => hit || fetch(req).then(r => {
    if (r.status === 200) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req.url, copy)) }
    return r
  })))
})
