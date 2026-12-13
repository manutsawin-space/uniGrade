// The cache contains public app files only. API requests always go to the network.
const CACHE = 'unigrade-shell-2026-12-13-pwa70';
const CORE = [
  './', './index.html', './app.js?v=pwa-studio-45', './unigrade-pwa.css?v=50',
  './redesign.css?v=3', './studio.css?v=3', './buu-import.css?v=2', './gemini-coach.css?v=2',
  './liquid-glass.css?v=11', './liquid-glass.js?v=2',
  './pin.css?v=3', './mobile-layout.css?v=2', './workspace.css?v=4',
  './buu-import.js?v=2', './buu-sync.js?v=2', './buu-calendar.js', './calendar-export.js?v=2',
  './vendor/firebase-11.6.1.js', './ai-context.js', './grade-share.js', './assets/nual-head.webp', './assets/nual-head-waiting.webp', './ai-history.js?v=2',
  './manifest.webmanifest?v=6', './icon-192.png?v=5', './icon-512.png?v=5',
  './icon-maskable-512.png?v=5', './apple-touch-icon.png?v=5', './favicon-32.png?v=5',
  './assets/nual-login-wave.webp', './assets/login-shore.svg',
  './assets/login-shore-desk.svg', './assets/login-google.svg', './assets/nual-gpa-book.webp',
  './assets/nual-grade-a.webp', './assets/nual-grade-b-plus.webp',
  './assets/nual-grade-b.webp', './assets/nual-grade-c-plus.webp', './assets/nual-grade-c.webp',
  './assets/nual-grade-d-plus.webp', './assets/nual-grade-d.webp', './assets/nual-grade-f.webp'
];
const publicFiles = new Set(CORE.map(file => new URL(file, self.registration.scope).href));
const firebaseBundle = new URL('./vendor/firebase-11.6.1.js', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('unigrade-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  const shell = request.mode === 'navigate' && url.origin === self.location.origin &&
    [new URL('./', self.registration.scope).pathname, new URL('./index.html', self.registration.scope).pathname].includes(url.pathname);
  const firebaseRetry = `${url.origin}${url.pathname}` === firebaseBundle && url.searchParams.has('retry');
  if (request.method !== 'GET' || (!shell && !publicFiles.has(request.url) && !firebaseRetry)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.url === firebaseBundle) {
      const sdk = await cache.match(firebaseBundle);
      if (sdk) return sdk;
    }
    try {
      const response = await fetch(request);
      if (response.ok && (publicFiles.has(request.url) || firebaseRetry)) await cache.put(firebaseRetry ? firebaseBundle : request, response.clone());
      return response;
    } catch (error) {
      const stored = await cache.match(shell ? new URL('./index.html', self.registration.scope).href : firebaseRetry ? firebaseBundle : request);
      if (stored) return stored;
      throw error;
    }
  })());
});
