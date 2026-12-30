// Keeps the app's own files on the phone so it opens without internet. No personal data passes through here.
const V = 'fitness-8063bd9647', FILES = ["./","manifest.webmanifest","css/app.css","css/skin.css","vendor/supabase.js","js/config.js","js/cloud.js","js/photos.js","js/account.js","models/body.bin","js/avatar.js","js/body.js","js/calc.js","js/daily.js","js/food.js","js/history.js","js/lib.js","js/main.js","js/report.js","js/scale.js","js/settings.js","js/shop.js","js/skin.js","js/store.js","js/today.js","js/train.js","icons/180.png","icons/192.png","icons/512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('fitness-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
