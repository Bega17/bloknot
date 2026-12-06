/* Блокнот официанта: работа без интернета.
   Сначала сеть (чтобы обновления доходили сразу), при плохой связи через 3 секунды — сохранённая копия. */
const CACHE = 'bloknot-v12';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

/* Новая версия: старые копии Блокнота, которые висят в фоне (вкладки, второе окно),
   перезагружаются — тогда старый код со старыми данными в памяти не сможет их записать. */
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(list => Promise.all(list.map(c => (c.visibilityState === 'hidden' && c.navigate) ? c.navigate(c.url).catch(() => null) : null))));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const net = fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  const slow = new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 3000));
  e.respondWith(
    Promise.race([net, slow]).catch(() =>
      caches.match(req, { ignoreSearch: true })
        .then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : null))
        .then(hit => hit || net))
  );
});
