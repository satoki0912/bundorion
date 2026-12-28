// ブンドリオン オフライン対応
// ネットにつながるときは新しい版を取りにいき、つながらないときは保存した版で起動する
const PREFIX = 'bundorion-';
const CACHE = PREFIX + '1.0.0';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

// 同じ住所(github.io)にある別のアプリの保存データは消さない
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function save(key, res) {
  if (res.ok) { const c = await caches.open(CACHE); await c.put(key, res.clone()); }
  return res;
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) { // 文字の形は一度読んだら保存
    e.respondWith(caches.open(CACHE).then(c => c.match(r.url)).then(m => m || fetch(r.url, { mode: 'cors' }).then(x => save(r.url, x))));
    return;
  }
  if (u.origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  const old = () => caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true }));
  e.respondWith((async () => {
    const net = fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache' }).then(x => save(key, x));
    net.catch(() => {});
    try {
      const x = await Promise.race([net, new Promise((_, ng) => setTimeout(ng, 5000))]);
      if (x.ok) return x;
      return (await old()) || x;
    } catch (_) { return (await old()) || net; }
  })());
});
