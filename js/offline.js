// オフラインモード。オンにすると、ゲームのファイルを端末にしまい、電波がなくても開けるようにする
'use strict';
(() => {
  const KEY = 'hippo-and-sumo-offline', NAME = 'hippo-and-sumo-offline';      // NAME は sw.js とそろえる
  const sw = navigator.serviceWorker, scope = new URL('./', location.href).href;
  const button = document.getElementById('offSwitch'), note = document.getElementById('offState');
  const usable = !!sw && 'caches' in window && /^https?:$/.test(location.protocol);
  const wanted = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  const want = v => { try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { /* 保存なし */ } };
  const show = (on, key) => { button.setAttribute('aria-checked', on); if (key) { note.dataset.i = key; note.textContent = I18N.t(key); } else { delete note.dataset.i; note.textContent = ''; } };
  // 同じサイトの別のアプリのものに触らないように、このゲームの分だけを探す
  const mine = async () => (await sw.getRegistrations()).filter(r => r.scope === scope);

  async function on() {
    // このページが読んでいるファイルを全部しまう
    const files = [scope, scope + 'index.html', ...[...document.querySelectorAll('script[src]')].map(e => e.src), ...[...document.querySelectorAll('link[href]')].map(e => e.href)];
    const c = await caches.open(NAME);
    await c.addAll([...new Set(files)].map(u => new Request(u, { cache: 'reload' })));
    const r = await sw.register('sw.js'), w = r.active || r.waiting || r.installing;
    if (w && w.state !== 'activated') await new Promise((ok, ng) => { const f = () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') ng(new Error('sw')); }; w.addEventListener('statechange', f); f(); });
  }
  async function off() { for (const r of await mine()) await r.unregister(); await caches.delete(NAME); }

  if (!usable) { button.disabled = true; show(false, 'offNo'); return; }
  show(wanted(), wanted() ? 'offOn' : '');
  let busy = false;
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true; const next = button.getAttribute('aria-checked') !== 'true';
    show(next, next ? 'offBusy' : '');
    try { if (next) await on(); else await off(); want(next); show(next, next ? 'offOn' : ''); }
    catch (e) { console.warn(e); if (next) { await off().catch(() => {}); want(false); show(false, 'offFail'); } else show(true, 'offOn'); }
    busy = false;
  });
  // 前にオンにしてあって、端末に消されていたら、しまい直す
  if (wanted()) (async () => { if (!await caches.has(NAME) || !(await mine()).length) { busy = true; try { await on(); } catch (e) { show(true, 'offFail'); } busy = false; } })();
})();
