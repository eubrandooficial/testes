// LUX - deixa o app funcionando sem internet
const CACHE = 'lux-v7';
const FILES = ['./', 'index.html', 'app.js', 'affection.js', 'memory.js', 'search.js', 'brain.js', 'voice.js', 'face.js', 'body3d.js', 'study.js', 'sources.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('lux-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = url.origin === location.origin;
  // biblioteca da IA extra e imagens já vistas
  const keep = url.hostname === 'esm.run' || url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'upload.wikimedia.org';
  if (!own && !keep) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(e.request, { ignoreSearch: own });
    if (saved) {
      if (own) fetch(e.request).then(r => r.ok && cache.put(e.request, r)).catch(() => {});   // atualiza para a próxima
      return saved;
    }
    const res = await fetch(e.request);
    if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone()).catch(() => {});
    return res;
  }));
});
