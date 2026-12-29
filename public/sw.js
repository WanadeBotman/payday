// Payday's offline copy. Pages load from the network when there is one and fall back to
// the saved copy when there isn't; built files have unique names, so they are kept as is.
const CACHE = 'payday-v4'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/favicon.svg', '/manifest.webmanifest'])))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))))
  self.clients.claim()
})

// Each release names its script and styles afresh, so the copies of older releases are
// dropped once a new page arrives. Fonts and icons don't change, so they stay. Pages load
// as their own scripts, which the main script names, so those are kept along with it.
const NAME = /[\w.-]+\.(?:js|css)/g

async function prune(html) {
  const live = new Set((html.match(/\/assets\/[^"'\s)]+/g) || []).map((p) => p.slice(8)))
  for (const name of [...live]) {
    if (!name.endsWith('.js')) continue
    const res = await fetch('/assets/' + name).catch(() => null)
    if (res && res.ok) for (const n of (await res.text()).match(NAME) || []) live.add(n)
  }
  const c = await caches.open(CACHE)
  const reqs = await c.keys()
  await Promise.all(
    reqs
      .filter((r) => {
        const p = new URL(r.url).pathname
        return p.startsWith('/assets/') && /\.(js|css)$/.test(p) && !live.has(p.slice(8))
      })
      .map((r) => c.delete(r)),
  )
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('/', copy))
          res
            .clone()
            .text()
            .then(prune)
            .catch(() => {})
          return res
        })
        .catch(() => caches.match('/')),
    )
    return
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})
