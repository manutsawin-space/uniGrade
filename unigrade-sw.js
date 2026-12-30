// The cache contains public app files only. API requests always go to the network.
const CACHE = 'unigrade-shell-2026-12-30-pwa179';
const CORE = [
  './access.css?v=8', './assistant.css?v=16', './assets/bluda.webp', './smart-input.js', './assistant-ui.js?v=8', './bluda-chat.js', './bluda-cards.js', './bluda-commands.js', './bluda-actions.js', './bluda-pages.js', './assistant-voice.js', './assistant-knowledge.js', './desktop-settings.js', './desktop-settings.css?v=7', './interaction.css?v=30', './pdf-report.css?v=1', './motion.css?v=7', './gpa-planner.js', './design-system.css?v=3', './burapha.css?v=50', './assets/bangsaen-aerial.webp', './assets/shore-mark.svg', './assets/profile-placeholder.svg',
  './assets/noto-sans-thai.woff2', './assets/plus-jakarta-sans.woff2',
  './', './index.html', './app.js?v=pwa-studio-114', './legacy-base.css?v=1', './legacy-features.css?v=1', './legacy-layout.css?v=1', './draft-recovery.js',
  './press-feedback.js?v=3', './liquid-glass.js?v=11', './zaki-dock.js?v=6', './mobile-tabs.js', './zaki-dock.css?v=5',
  './buu-import.js?v=2', './buu-sync.js?v=2', './buu-calendar.js', './calendar-export.js?v=3',
  './vendor/firebase-11.6.1.js', './ai-context.js', './grade-share.js', './ai-history.js?v=2',
  './manifest.webmanifest?v=12', './icon-192.png?v=7', './icon-512.png?v=7',
  './icon-maskable-512.png?v=7', './apple-touch-icon.png?v=7', './favicon-32.png?v=7',
  './assets/login-google.svg', './vendor/chart.umd.min.js'
];
const optionalGlass = ['./vendor/zaki-glass-nav.js?v=5.0.1-3', './vendor/zaki-glass-nav.css?v=5.0.1-3'];
const publicFiles = new Set([...CORE, ...optionalGlass].map(file => new URL(file, self.registration.scope).href));
const firebaseBundle = new URL('./vendor/firebase-11.6.1.js', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(CORE);
    // Warm the optional dock for installed/offline launches; failure must not
    // prevent the core shell from installing.
    await cache.addAll(optionalGlass).catch(() => {});
  }));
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

