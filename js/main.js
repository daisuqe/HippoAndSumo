'use strict';
(() => {
  const $ = id => document.getElementById(id), glc = $('gl'), hud = $('hud'), g = hud.getContext('2d');
  const FONT = '"Hiragino Maru Gothic ProN", "BIZ UDPGothic", "Yu Gothic UI", "Yu Gothic", Meiryo, system-ui, sans-serif';
  let touch = false;
  const setTouch = () => { touch = true; document.body.classList.add('touch'); };
  if (matchMedia('(pointer: coarse)').matches) setTouch();
  const YAW = { right: 0, up: Math.PI / 2, left: Math.PI, down: -Math.PI / 2 };
  const STEP = .15, OUT = .55, PUNCH = .34;

  // ---- 音 ----
  let ac = null, muted = false;
  const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { /* 音なしで続ける */ } };
  function tone(f0, f1, len, type = 'square', vol = .05, at = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.0005, t + len);
    o.connect(a).connect(ac.destination); o.start(t); o.stop(t + len);
  }
  function noise(len, freq, vol) {
    if (!ac || muted) return;
    const n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; a.gain.value = vol; s.connect(f).connect(a).connect(ac.destination); s.start();
  }
  const sfx = {
    sumo: () => tone(150, 80, .08, 'triangle', .12), hippo: () => noise(.13, 900, .1), push: () => { noise(.2, 500, .25); tone(110, 70, .14, 'triangle', .1); },
    bump: () => tone(110, 80, .07, 'square', .025), swap: () => { tone(520, 520, .06); tone(780, 780, .09, 'square', .05, .06); },
    smash: () => { noise(.35, 2600, .5); tone(170, 40, .25, 'triangle', .3); }, miss: () => noise(.1, 1600, .06), out: () => { tone(620, 1100, .16, 'square', .04); },
    start: () => [523, 659, 784].forEach((f, i) => tone(f, f, .1, 'square', .05, i * .08)), retry: () => tone(500, 180, .2, 'square', .04),
    clear: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? .4 : .12, 'square', .055, i * .11)),
  };

  // ---- 進みぐあい ----
  const KEY = 'hippo-and-sumo-7';
  let open = 0; try { open = Math.min(STAGES.length - 1, Math.max(0, parseInt(localStorage.getItem(KEY), 10) || 0)); } catch (e) { /* 保存なし */ }
  const save = n => { if (n > open) { open = n; try { localStorage.setItem(KEY, n); } catch (e) { /* 保存なし */ } } };

  let mode = 'title', sel = open, stage = 0, total = 0, st = null, now = 0;
  let act = {}, crates = new Map(), bits = [], shake = 0, wait = 0, clearT = 0, fade = null, sweat = 0;
  let card = 0, results = [], endT = 0;      // ステージ名の表示の残り時間、ステージごとの歩数
  const pad = n => String(n).padStart(3, '0');

  function load(i, showCard) {
    card = showCard ? 1.7 : 0; stage = i; st = Rules.parse(STAGES[i]);
    for (const w of ['sumo', 'hippo']) act[w] = { x: st[w].x, y: st[w].y, fx: st[w].x, fy: st[w].y, t: 1, len: STEP, yaw: 0, walk: 0, bump: 0, punch: 0, push: 0, gone: false };
    crates = new Map(st.boxes.map(b => [b, { x: b.x, y: b.y, sink: 0 }]));
    bits = []; wait = 0; clearT = 0; held.length = 0; queued = null;
    Scene.setStage(st);
  }
  // 黒い幕でつなぐ
  const go = f => { if (!fade) fade = { t: 0, f, done: false }; };

  // ---- 入力 ----
  const held = []; let queued = null;
  const isDir = k => k in Rules.DIRS;
  function press(k) {
    wake();
    if (fade) return;
    if (mode === 'title') {
      if (k === 'left' && sel > 0) { sel--; sfx.bump(); }
      if (k === 'right' && sel < open) { sel++; sfx.bump(); }
      if (k === 'a') { sfx.start(); total = 0; results = []; go(() => { mode = 'play'; load(sel, true); }); }
      return;
    }
    if (mode === 'end') { if (k === 'a') go(() => { mode = 'title'; sel = 0; }); return; }
    if (k === 'quit') { go(() => { mode = 'title'; sel = Math.min(stage, open); }); return; }
    if (clearT) return;
    if (card) { if (k === 'a') card = Math.min(card, .01); return; }
    if (isDir(k)) { held.push(k); queued = k; }
    else if (k === 'y') { sfx.retry(); go(() => load(stage)); }
    else if (k === 'b' || k === 'a') queued = k;
  }
  const release = k => { for (let i; (i = held.indexOf(k)) >= 0;) held.splice(i, 1); };
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'a', Space: 'a', Enter: 'a', KeyZ: 'a', KeyB: 'b', KeyX: 'b', KeyY: 'y', KeyR: 'y', Escape: 'quit' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || modal()) return;
    if (e.code === 'KeyM' && !e.repeat) { muted = !muted; document.querySelector('[data-m=sound]').textContent = '音：' + (muted ? 'オフ' : 'オン'); }
    // 文字キーは配列に合わせて刻印（e.key）を優先する
    const k = { a: 'a', b: 'b', y: 'y' }[e.key.toLowerCase()] || KEYS[e.code]; if (!k) return;
    e.preventDefault(); if (!e.repeat) press(k);
  });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) release(k); });
  addEventListener('blur', () => { held.length = 0; });
  // ---- 指の操作（フリックとタップ） ----
  const FLICK = 22;                        // これだけ動いたらフリック（px）
  let finger = null;
  addEventListener('contextmenu', e => { if (touch) e.preventDefault(); });
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && !touch) setTouch();
    if (finger || modal() || (e.target.closest && e.target.closest('button'))) return;
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false };
  });
  addEventListener('pointermove', e => {
    if (!finger || finger.id !== e.pointerId || finger.used) return;
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < FLICK) return;
    finger.used = true;
    if (touch) flick(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  addEventListener('pointerup', e => {
    if (!finger || finger.id !== e.pointerId) return;
    const f = finger; finger = null; wake();
    if (!f.used) tap(f.x, f.y);
  });
  addEventListener('pointercancel', e => { if (finger && finger.id === e.pointerId) finger = null; });
  function flick(dir) {
    if (mode === 'title') { if (dir === 'left') press('right'); if (dir === 'right') press('left'); return; }   // ページをめくる向き
    if (mode === 'play' && !fade && !card && !clearT) queued = 'flick ' + dir;
  }
  function tap(cx, cy) {
    const r = hud.getBoundingClientRect(), k = 1280 / r.width, x = (cx - r.left) * k, y = (cy - r.top) * k;
    if (mode === 'title') {
      if (open > 0 && y > 600 && y < 760 && x > PILL.x - 20) press(x < PILL.x + PILL.w * .32 ? 'left' : x > PILL.x + PILL.w * .68 ? 'right' : 'a');
      else press('a');
      return;
    }
    if (mode === 'end' || card) { press('a'); return; }
    if (!touch || fade || clearT) return;
    // 指の太さを考えて、キャラの近くなら当たりにする。二人が隣どうしで迷うときは切り替える
    const far = w => st[w].out ? 1e9 : Math.hypot(640 + (act[w].x + .5 - 10) * 65.1 - x, 360 + (act[w].y + .3 - 4.92) * 65.1 - y) / k;
    const now_ = far(st.active), other = far(st.active === 'sumo' ? 'hippo' : 'sumo'), size = Math.max(26, 50 / k);
    if (other < size && other < now_ + 12) queued = 'b';
  }

  // ---- メニュー ----
  const menu = $('menu'), help = $('help'), modal = () => menu.open || help.open;
  $('menuBtn').addEventListener('click', () => { wake(); if (!fade && !modal()) { held.length = 0; queued = null; menu.showModal(); } });
  $('harite').addEventListener('pointerdown', e => { e.preventDefault(); wake(); press('a'); });
  $('harite').addEventListener('click', e => { if (e.detail === 0) press('a'); });      // キーボードや読み上げからの操作
  for (const d of [menu, help]) d.addEventListener('click', e => {
    const m = e.target.dataset.m;
    if (!m && e.target !== d) return;
    if (m === 'sound') { muted = !muted; e.target.textContent = '音：' + (muted ? 'オフ' : 'オン'); return; }
    d.close();
    if (m === 'help') help.showModal();
    if (m === 'retry') press('y');
    if (m === 'quit') press('quit');
  });
  // ゲームパッド（ボタンの位置は Switch と同じ: 右 = A、下 = B、左 = Y）
  const padOld = {};
  function pollPad() {
    if (modal()) return;
    const p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q && q.connected); if (!p) return;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0, hor = Math.abs(ax) >= Math.abs(ay);
    const s = { up: b(12) || (!hor && ay < -.5), down: b(13) || (!hor && ay > .5), left: b(14) || (hor && ax < -.5), right: b(15) || (hor && ax > .5), a: b(1), b: b(0), y: b(2), quit: b(8) };
    for (const k in s) { if (s[k] && !padOld[k]) press(k); if (!s[k] && padOld[k]) release(k); padOld[k] = s[k]; }
  }

  // ---- 進行 ----
  function step(dir) {
    const who = st.active, a = act[who], fx = st[who].x, fy = st[who].y, r = Rules.move(st, dir);
    if (r.type === 'turn') { wait = .24; return; }
    if (r.type === 'blocked') { a.bump = 1; a.bd = Rules.DIRS[dir]; wait = .26; if (r.box) { a.push = 1; sweat = who === 'hippo' ? 1 : 0; } sfx.bump(); return; }
    Object.assign(a, { fx, fy, t: 0, len: r.exit ? OUT : STEP });
    a.x = st[who].x + (r.exit ? 3.5 : 0); a.y = st[who].y;
    if (r.box) { const c = crates.get(r.box); Object.assign(c, { fx: c.x, fy: c.y, tx: r.box.x, ty: r.box.y, by: a }); a.push = 1; sfx.push(); splash(r.box.x, r.box.y, 5); }
    else sfx[who]();
    if (r.exit) sfx.out();
  }
  function splash(x, y, n) {
    for (let i = 0; i < n; i++) bits.push({ p: [x + .5 + (Math.random() - .5) * .8, Scene.WATER + .1, y + .5 + (Math.random() - .5) * .8], v: [(Math.random() - .5) * 2, 2 + Math.random() * 2, (Math.random() - .5) * 2], r: [0, 0, 0], w: 0, s: [.09, .09, .09], c: [.72, .92, 1], life: .5 });
  }
  function hit() {
    const a = act.sumo, b = Rules.smash(st);
    a.hit = true;
    if (!b) { sfx.miss(); return; }
    crates.delete(b); sfx.smash(); shake = 1;
    for (let i = 0; i < 18; i++) bits.push({ p: [b.x + .5 + (Math.random() - .5) * .7, -.2 + Math.random() * .3, b.y + .5 + (Math.random() - .5) * .7], v: [(Math.random() - .5) * 6, 3 + Math.random() * 5, (Math.random() - .5) * 6], r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: 8, s: [.12 + Math.random() * .4, .06, .12], c: i % 2 ? [.85, .6, .43] : [.46, .33, .25], life: .75 });
    splash(b.x, b.y, 12);
  }
  function update(dt) {
    pollPad();
    if (fade) { fade.t += dt / .28; if (fade.t >= 1 && !fade.done) { fade.done = true; fade.f(); } if (fade.t >= 2) fade = null; }
    if (modal()) return;
    if (mode === 'end') { endT += dt; return; }
    if (mode !== 'play') return;
    if (card) { if (!fade) { card = Math.max(0, card - dt); if (!card) { card = .001; go(() => { card = 0; }); } } return; }
    let busy = false;
    for (const w of ['sumo', 'hippo']) {
      const a = act[w], p = st[w];
      if (a.t < 1) { a.t = Math.min(1, a.t + dt / a.len); a.walk += dt * 3; if (a.t < 1) busy = true; else { a.walk = 0; if (p.out) { a.gone = true; if (Rules.cleared(st)) win(); else if (st.active === w) { Rules.swap(st); sfx.swap(); held.length = 0; } } } }
      let d = YAW[p.dir] - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * Math.min(1, dt * 18);
      a.bump = Math.max(0, a.bump - dt * 6); a.push = Math.max(0, a.push - dt * 4);
      if (a.punch) { a.punch += dt / PUNCH; busy = true; if (a.punch > .6 && !a.hit) hit(); if (a.punch >= 1) a.punch = 0; }
    }
    crates.forEach((c, b) => {
      if (c.by) { const t = c.by.t; c.x = c.fx + (c.tx - c.fx) * t; c.y = c.fy + (c.ty - c.fy) * t; if (t >= 1) c.by = null; }
      const on = !st.sumo.out && st.sumo.x === b.x && st.sumo.y === b.y;
      c.sink += ((on ? -.09 : 0) - c.sink) * Math.min(1, dt * 14);
    });
    for (const b of bits) { b.life -= dt; b.v[1] -= 16 * dt; for (let i = 0; i < 3; i++) { b.p[i] += b.v[i] * dt; b.r[i] += b.w * dt; } }
    bits = bits.filter(b => b.life > 0);
    shake = Math.max(0, shake - dt * 4); sweat = Math.max(0, sweat - dt * 2); wait = Math.max(0, wait - dt);
    if (clearT) { clearT += dt; if (clearT > 2 && !fade) next(); return; }
    if (busy || fade) return;
    if (queued && !isDir(queued)) {
      const k = queued; queued = null;
      if (k.startsWith('flick ')) { const d = k.slice(6); if (!Rules.face(st, d)) step(d); return; }   // 向いていなければ向くだけ
      if (k === 'b') { if (Rules.swap(st)) sfx.swap(); else sfx.bump(); }
      else if (st.active === 'sumo') { act.sumo.punch = .001; act.sumo.hit = false; }
      else { act.hippo.push = 1; sfx.miss(); }
      return;
    }
    const d = queued || (wait ? null : held[held.length - 1]);
    if (d) { queued = null; step(d); }
  }
  function win() { clearT = .001; sfx.clear(); save(Math.min(stage + 1, STAGES.length - 1)); }
  function next() {
    const steps = st.steps;
    go(() => { total += steps; results[stage] = steps; if (stage + 1 < STAGES.length) load(stage + 1, true); else { mode = 'end'; endT = 0; Scene.setStage(Rules.parse(CLEAR_STAGE)); } });
  }

  // ---- 2D（タイトルと文字） ----
  const image = src => { const i = new Image(); i.src = src; return i; };
  const doodle = image(TEX.doodle), banner = image(TEX.banner), cardArt = image(TEX.card), pressA = image(ART.pressA), doodleTouch = image(TEX.doodleTouch), pressTouch = image(ART.pressTouch);
  function pixels(rows) {
    const c = document.createElement('canvas'); c.width = 65; c.height = 62; const q = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { q.fillStyle = ART.colors[ch]; q.fillRect(x, y, 1, 1); } }));
    return c;
  }
  const face = pixels(ART.face), ttl = pixels(ART.title), late = pixels(ART.late);
  const PILL = { x: 1018, y: 654, w: 250, h: 50 };      // ステージを選ぶ所
  const DOT = 11.565, AX = 284.5, AY = 2.5;
  function text(s, x, y, size, align = 'center', weight = 600, col = '#eefaf0') { g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); }
  const DROPS = [[435, 18], [563, 28], [482, 235], [482, 385], [875, 152], [678, 338], [1000, 520], [300, 640]];
  function drop(x, y) {
    const d = DOT; x = Math.round(x); y = Math.round(y);
    g.fillStyle = '#8fe6f2'; g.fillRect(x - d, y - 2 * d, 2 * d, 4 * d); g.fillRect(x - 2 * d, y - d, 4 * d, 2 * d);
    g.fillStyle = '#c4f2f6'; g.fillRect(x - d, y - 2 * d, 2 * d, 3 * d); g.fillRect(x - 2 * d, y - d, 3 * d, 2 * d);
    g.fillStyle = '#ffffff'; g.fillRect(x - d, y - d, d, d);
  }
  function drawTitle() {
    g.fillStyle = '#60e2e8'; g.fillRect(0, 0, 1280, 720);
    for (const x of [-47, 105, 1030, 1184]) for (let y = -22; y < 720; y += 155) g.drawImage(touch ? pressTouch : pressA, x, y);
    g.imageSmoothingEnabled = false;
    const put = (c, dx = 0, dy = 0) => g.drawImage(c, AX + dx, AY + dy, 65 * DOT, 62 * DOT);
    put(face); put(ttl);
    DROPS.forEach(([x, y], i) => drop(x, ((y - now * (22 + i * 5)) % 800 + 800) % 800 - 40));
    put(late, Math.floor(now * 3) % 2 * 3, 0);
    g.imageSmoothingEnabled = true;
    if (open > 0) {
      Object.assign(PILL, touch ? { x: 868, y: 612, w: 400, h: 92 } : { x: 1018, y: 654, w: 250, h: 50 });
      const { x, y, w, h } = PILL, z = h * .52, m = y + h / 2 + 1;
      g.fillStyle = 'rgba(30,90,150,.88)'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
      text('ステージ ' + (sel + 1), x + w / 2, m, z, 'center', 700, '#fff');
      if (sel > 0) text('◀', x + w * .1, m, z * .85, 'center', 700, '#fff'); if (sel < open) text('▶', x + w * .9, m, z * .85, 'center', 700, '#fff');
    }
  }
  function drawHud() {
    if (st.look.includes('_')) { g.imageSmoothingEnabled = false; [246, 518, 798].forEach((x, i) => g.drawImage(touch ? doodleTouch : doodle, i * 64, 0, 64, 64, x, 445, 237, 237)); g.imageSmoothingEnabled = true; }
    text(String(stage + 1), 1187, 176, 132, 'center', 700);
        text('Step', 1193, 437, 32); text(pad(st.steps), 1193, 491, 42, 'center', 700);
    text('Total', 1193, 543, 32); text(String(total + st.steps).padStart(4, '0'), 1193, 604, 50, 'center', 700);
    if (!touch) {
      text('↑↓←→：移動', 214, 445, 26, 'right'); text('B：操作切り替え', 214, 488, 26, 'right'); text('A：箱を壊す', 30, 534, 27, 'left');
      text('Y：ステージ', 30, 578, 27, 'left'); text('リトライ', 82, 624, 27, 'left');
    }
    if (clearT > .15) {
      const k = Math.min(1, (clearT - .15) * 5), s = 1 + (1 - k) * .8;
      g.save(); g.globalAlpha = k; g.translate(640, 250); g.scale(s, s); g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#fff'; g.font = `800 120px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeText('クリア！', 0, 0); g.fillStyle = ART.colors.p; g.fillText('クリア！', 0, 0); g.restore();
    }
  }
  function drawCard() {
    g.fillStyle = '#d2f5ff'; g.fillRect(0, 0, 1280, 720);
    g.imageSmoothingEnabled = false; g.drawImage(cardArt, 61, -6, 43 * 19.29, 33 * 19.29); g.imageSmoothingEnabled = true;
    text(String(stage + 1), 1036, 366, 440, 'center', 700, '#74bbff');
  }
  let shade = null;
  function drawEnd() {
    if (!shade && banner.complete && banner.width) {      // 文字の影
      shade = document.createElement('canvas'); shade.width = banner.width; shade.height = banner.height;
      const q = shade.getContext('2d'); q.drawImage(banner, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgba(110,50,10,.4)'; q.fillRect(0, 0, 999, 999);
    }
    if (shade) { g.drawImage(shade, 285, 238); g.drawImage(banner, 250, 170); }
    STAGES.forEach((_, i) => { const x = 333 + Math.floor(i / 3) * 239, y = 488 + (i % 3) * 68; text(String(i + 1), x, y, 52, 'center', 700, '#8ff08c'); text(pad(results[i] || 0), x + 102, y, 52, 'center', 700, '#fff'); });
    text('Total', 1193, 543, 32); text(String(total).padStart(4, '0'), 1193, 604, 50, 'center', 700);
    if (endT > 1.5) text(touch ? 'タップでタイトルへ' : 'A：タイトルへ', 930, 624, 28);
  }
  // クリア画面: 二人が左から到着する
  function drawHall() {
    const k = Math.min(1, endT / 1.6), e = 1 - (1 - k) ** 2, D = -Math.PI / 2, cheer = Math.abs(Math.sin(now * 5));
    Scene.sumo(-1 + e * 6.4, 4, k < 1 ? 0 : D, { walk: k < 1 ? endT * 3 : 0, hop: k < 1 ? 0 : cheer * .12 });
    Scene.hippo(-1.6 + e * 6.2, 5, k < 1 ? 0 : D, Math.sin(now * 2.4) * .03, 0);
    Scene.sumo(8.5, 1.9, 0, { walk: 0, hop: 0 }); Scene.sumo(10.5, 1.9, Math.PI, { walk: 0, hop: 0 });
    Scene.sumo(13, .4, D, { walk: 0, hop: 0 });
    [7.3, 9.5, 11.7].forEach((x, i) => Scene.sumo(x, 5, D, { walk: now * .8 + i * .3, hop: Math.abs(Math.sin(now * 5 + i)) * .14 }));
    Scene.hippo(13.4, 5, D, Math.sin(now * 3) * .04, 0);
    Scene.render(glc.width, glc.height, now, null);
  }

  function draw3D() {
    const s = act.sumo, h = act.hippo, L = (a, k) => a['f' + k] + (a[k] - a['f' + k]) * a.t, B = (a, i) => a.bump ? Math.sin(a.bump * Math.PI) * .09 * a.bd[i] : 0;
    crates.forEach((c, b) => Scene.crate(c.x, c.y, c.sink + Math.sin(now * 2 + b.x) * .008));
    const sx = L(s, 'x') + B(s, 0), sy = L(s, 'y') + B(s, 1), hx = L(h, 'x') + B(h, 0), hy = L(h, 'y') + B(h, 1);
    const hop = s.t < 1 ? Math.abs(Math.sin(s.t * Math.PI * (s.len > STEP ? 4 : 1))) * .08 : 0, bob = Math.sin(now * 2.4) * .025;
    if (!s.gone) Scene.sumo(sx, sy, s.yaw, { walk: s.walk, punch: s.punch, hop });
    if (!h.gone) Scene.hippo(hx, hy, h.yaw, bob, -h.push);
    if (sweat) for (let i = 0; i < 3; i++) Scene.bit([hx + .2 + i * .3, .35 + (1 - sweat) * .5, hy + .1 - (1 - sweat) * .5], [0, 0, 0], [.09, .09, .09], [.75, .95, 1]);
    if (!clearT) { if (st.active === 'sumo' && !s.gone) Scene.ring(sx, .42, sy, now); if (st.active === 'hippo' && !h.gone) Scene.ring(hx, 1.5, hy + .33, now); }
    for (const b of bits) { const k = Math.min(1, b.life * 5); Scene.bit(b.p, b.r, b.s.map(v => v * k), b.c); }
    Scene.render(glc.width, glc.height, now, shake ? [Math.sin(now * 90) * .07 * shake, Math.cos(now * 70) * .07 * shake] : null);
  }
  function resize() {
    const r = hud.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.max(1, Math.min(1920, Math.round(r.width * d))), h = Math.round(w * 9 / 16);
    for (const c of [glc, hud]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }
  function draw() {
    resize();
    const cl = document.body.classList, playing = mode === 'play' && !card && !clearT;
    cl.toggle('play', playing); cl.toggle('sumo', playing && st.active === 'sumo' && !st.sumo.out);
    if (mode === 'play' && !card) draw3D(); else if (mode === 'end') drawHall();
    g.setTransform(hud.width / 1280, 0, 0, hud.height / 720, 0, 0); g.clearRect(0, 0, 1280, 720);
    if (mode === 'title') drawTitle(); else if (mode === 'play') { if (card) drawCard(); else drawHud(); } else drawEnd();
    if (fade) { g.globalAlpha = fade.t < 1 ? fade.t : 2 - fade.t; g.fillStyle = '#10281a'; g.fillRect(0, 0, 1280, 720); g.globalAlpha = 1; }
  }
  let last = 0;
  function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; now += dt; update(dt); draw(); requestAnimationFrame(frame); }

  (async () => {
  let ok = false; try { ok = await Scene.init(glc); } catch (e) { console.error(e); }
  if (!ok) { document.body.textContent = 'このブラウザでは WebGL2 が使えないため、遊べません。'; document.body.style.color = '#fff'; return; }
  // 開発用: コンソールから game.load(3) でステージ3へ
  window.game = { load: n => { mode = 'play'; load(n - 1); }, press, release, get state() { return { mode, stage: stage + 1, total, fade: !!fade, clear: !!clearT, card: !!card, busy: !!st && (act.sumo.t < 1 || act.hippo.t < 1 || act.sumo.punch > 0), queued, st }; }, tick: s => { for (let i = 0; i < s * 60; i++) { now += 1 / 60; update(1 / 60); } draw(); } };
  requestAnimationFrame(frame);
  })();
})();
