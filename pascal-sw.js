/**
 * GitHub Pages / CDN 偶发 502/503/504 时给同源 GET 请求做短重试。
 * 只处理本插件子路径，不缓存、不改写响应；5 次仍失败则把最后一次响应交回页面。
 */
const BASE_PATH = '/plugin-coolma-wujie-vue3-pascal/'
const RETRY_STATUSES = new Set([502, 503, 504])
const MAX_ATTEMPTS = 5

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
    await wait(120 * (attempt + 1))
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