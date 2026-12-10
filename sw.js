// PESTINHA - Service Worker para execucao offline
const CACHE = 'pestinha-v2-clean';
const FILES = [
  './',
  'index.html',
  'app.js',
  'affection.js',
  'cat.js',
  'memory.js',
  'commonsense.js',
  'search.js',
  'sources.js',
  'study.js',
  'voice.js',
  'face.js',
  'body3d.js',
  'brain.js',
  'manifest.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request)));
});