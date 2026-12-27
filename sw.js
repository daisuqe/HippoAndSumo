// オフラインモードのサービスワーカー。ヘルプのスイッチをオンにしたときだけ動く（js/offline.js）
// つながるときは必ず新しいものを取り、つながらないときや遅いときだけ、しまってあるものを使う
'use strict';
const NAME = 'hippo-and-sumo-offline', SLOW = 4000;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const saved = async () => {
    if (!await caches.has(NAME)) return undefined;
    const c = await caches.open(NAME);
    return await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? c.match(self.registration.scope) : undefined);
  };
  const net = fetch(e.request, { cache: 'no-cache' });
  e.waitUntil(net.then(async r => {       // 新しいものにしまい直す。オフにしたあと（入れ物がないとき）は何もしない
    if (!r.ok || new URL(e.request.url).search || !await caches.has(NAME)) return;
    const copy = r.clone(); await (await caches.open(NAME)).put(e.request, copy);
  }).catch(() => {}));
  const late = new Promise(ok => setTimeout(ok, SLOW)).then(saved).then(r => r || net);
  e.respondWith(Promise.race([net.then(r => r.ok ? r.clone() : saved().then(s => s || r)), late]).catch(async err => { const r = await saved(); if (r) return r; throw err; }));
});
