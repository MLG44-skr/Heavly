// Heavly service worker: powłoka apki działa offline. Zapytania do API (inny origin) nie są cache'owane.
const V = 'heavly-v1'
const SHELL = new Request(self.registration.scope)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return
  if (r.mode === 'navigate') {
    // network-first: nowy deploy wchodzi od razu, offline wraca zapisana powłoka
    e.respondWith(
      fetch(r)
        .then((res) => { const c = res.clone(); caches.open(V).then((x) => x.put(SHELL, c)); return res })
        .catch(() => caches.match(SHELL)),
    )
    return
  }
  // zasoby (pliki z hashem w nazwie): z cache, a w tle odświeżane
  e.respondWith(
    caches.open(V).then(async (c) => {
      const hit = await c.match(r)
      const net = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res }).catch(() => hit)
      return hit || net
    }),
  )
})
