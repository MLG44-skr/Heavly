// Heavly service worker: powłoka apki działa offline. Zapytania do API (inny origin) nie są cache'owane.
const V = 'heavly-v2'
const SHELL = new Request(self.registration.scope)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const target = new URL(e.notification.data?.url ?? './', self.registration.scope).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const c = cs.find((x) => x.url.startsWith(self.registration.scope))
      return c ? c.focus().then(() => c.navigate(target)) : self.clients.openWindow(target)
    }),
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
