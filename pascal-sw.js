/**
 * GitHub Pages / CDN 偶发 502/503/504 时给同源 GET 请求做短重试。
 * 只处理本插件子路径，不缓存、不改写响应；重试仍失败则把最后一次响应交回页面。
 * Pages 的 503 常连续成簇（2–4 秒），所以退避总时长约 9 秒。
 */
const BASE_PATH = '/plugin-coolma-wujie-vue3-pascal/'
const RETRY_STATUSES = new Set([502, 503, 504])
const RETRY_DELAYS = [150, 300, 600, 1200, 2400, 4000]
const MAX_ATTEMPTS = RETRY_DELAYS.length + 1

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchWithRetry(request) {
  let lastError = null
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = attempt === 0 ? await fetch(request) : await fetch(request, { cache: 'no-store' })
      if (!RETRY_STATUSES.has(response.status) || attempt === MAX_ATTEMPTS - 1) {
        return response
      }
      lastError = response
    } catch (error) {
      lastError = error
      if (attempt === MAX_ATTEMPTS - 1) throw error
    }
    await wait(RETRY_DELAYS[attempt] ?? 4000)
  }
  if (lastError instanceof Response) return lastError
  return Response.error()
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith(BASE_PATH)) return
  event.respondWith(fetchWithRetry(request))
})