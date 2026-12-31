// Caché: recursos con hash, primero el guardado; páginas, primero la red para no servir versiones viejas.
const NAME = 'bajamar-v1', LIMIT = 110
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bajamar-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return
  const save = async r => { if (r.ok) { const c = await caches.open(NAME); await c.put(e.request, r.clone()); const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - LIMIT))) await c.delete(k) } return r }
  if (u.pathname.includes('/assets/')) e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(save)))
  else e.respondWith(fetch(e.request).then(save).catch(async err => (await caches.match(e.request)) || Promise.reject(err)))
})
