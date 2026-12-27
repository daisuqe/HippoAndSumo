'use strict';
(() => {
  const $ = id => document.getElementById(id), glc = $('gl'), hud = $('hud'), g = hud.getContext('2d');
  const WEIGHT = () => I18N.lang === 'ko' ? 700 : 400;      // ハングルは端末の書体で出るので太くする
  const FONT = 'Yodaka, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif', dot = size => Math.max(2, Math.round(size * .14)) / .14;      // ドットの大きさが整数になる文字サイズ
  const tr = I18N.t;                       // 今の言語の言葉
  let touch = false;
  const setTouch = () => { touch = true; document.body.classList.add('touch'); };
  if (matchMedia('(pointer: coarse)').matches) setTouch();
  const YAW = { right: 0, up: Math.PI / 2, left: Math.PI, down: -Math.PI / 2 };
  const STEP = .1, OUT = .37, TURN = .12, PUNCH = .34;   // 1マス歩く・画面の外へ出る・向きを変えてから歩き出すまで・張り手（秒）

  // ---- 音 ----
  let ac = null, muted = false;
  const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); BGM.start(ac); } catch (e) { /* 音なしで続ける */ } };
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });      // 画面を離れているあいだは鳴らさない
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
  // お相撲さんの足音。大太鼓の「ドン」: 低い胴の鳴り + 皮の倍音 + バチの当たる音。右足と左足で少し高さを変える
  let foot = 0;
  function taiko() {
    const k = (foot ^= 1) ? 1 : .9;
    tone(120 * k, 62 * k, .32, 'sine', .105); tone(230 * k, 120 * k, .14, 'triangle', .05); noise(.035, 1500, .075);
  }
  // カバの足音。やわらかい水音: ふわっと立ち上がって引いていく「ちゃぷ」 + 泡の「ぽこ」。高さは毎回少し変える
  function water() {
    if (!ac || muted) return;
    const t = ac.currentTime, len = .3, n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(), k = .9 + Math.random() * .2;
    s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.6;
    f.frequency.setValueAtTime(420 * k, t); f.frequency.exponentialRampToValueAtTime(950 * k, t + .07); f.frequency.exponentialRampToValueAtTime(320 * k, t + len);
    a.gain.setValueAtTime(.0005, t); a.gain.linearRampToValueAtTime(.107, t + .05); a.gain.exponentialRampToValueAtTime(.0005, t + len);
    s.connect(f).connect(a).connect(ac.destination); s.start(t);
    [[.03, 340, .025], [.11, 480, .016]].forEach(([at, hz, vol]) => {          // 泡は音の高さがすっと上がる
      const o = ac.createOscillator(), g = ac.createGain(), u = t + at;
      o.type = 'sine'; o.frequency.setValueAtTime(hz * k, u); o.frequency.exponentialRampToValueAtTime(hz * k * 1.7, u + .08);
      g.gain.setValueAtTime(.0005, u); g.gain.linearRampToValueAtTime(vol, u + .015); g.gain.exponentialRampToValueAtTime(.0005, u + .1);
      o.connect(g).connect(ac.destination); o.start(u); o.stop(u + .1);
    });
  }
  const sfx = {
    pick: () => tone(150, 80, .08, 'triangle', .12), sumo: taiko, hippo: water, push: () => { noise(.2, 700, .5); tone(110, 70, .14, 'triangle', .22); },
    bump: () => tone(110, 80, .07, 'square', .025), swap: () => { tone(520, 520, .06); tone(780, 780, .09, 'square', .05, .06); },
    smash: () => { noise(.35, 2600, .5); tone(170, 40, .25, 'triangle', .3); }, miss: () => noise(.1, 1600, .06), out: () => { tone(620, 1100, .16, 'square', .04); },
    start: () => [523, 659, 784].forEach((f, i) => tone(f, f, .1, 'square', .05, i * .08)), retry: () => tone(500, 180, .2, 'square', .04),
    clear: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? .4 : .12, 'square', .055, i * .11)),
  };

  // ---- 進みぐあい ----
  // ステージの id ごとに最少の歩数を残す（並び順を変えても消えないように）
  const KEY = 'hippo-and-sumo-map';
  let data = { best: {}, last: '' };
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.best) data = d; } catch (e) { /* 保存なし */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 保存なし */ } };
  const best = i => data.best[STAGES[i].id] || 0, done = i => best(i) > 0;
  const sumBest = skip => STAGES.reduce((n, _, i) => n + (i === skip ? 0 : best(i)), 0);

  let mode = 'title', sel = Math.max(0, STAGES.findIndex(s => s.id === data.last)), stage = 0, total = 0, st = null, now = 0;
  let act = {}, crates = new Map(), bits = [], shake = 0, wait = 0, clearT = 0, fade = null, sweat = 0;
  let card = 0, endT = 0, fresh = new Set(), freshT = 0;      // ステージ名の表示の残り時間、新しく遊べるようになったステージ
  const pad = n => String(n).padStart(3, '0');
  const overMin = (s, i, w = 0) => STAGES[i].min ? s + '/' + String(STAGES[i].min).padStart(w, '0') : s;      // 分母は最短の手数

  function load(i, showCard) {
    if (showCard || i !== stage) undoOn = false;      // リトライでは消さない
    card = showCard ? 1.7 : 0; stage = i; st = Rules.parse(STAGES[i]); total = sumBest(i); sel = i; data.last = STAGES[i].id; store();
    for (const w of ['sumo', 'hippo']) act[w] = { x: st[w].x, y: st[w].y, fx: st[w].x, fy: st[w].y, t: 1, len: STEP, yaw: 0, walk: 0, bump: 0, punch: 0, push: 0, gone: false };
    crates = new Map(st.boxes.map(b => [b, { x: b.x, y: b.y, sink: 0 }]));
    bits = []; past = []; wait = 0; clearT = 0; held.length = 0; queued = null;
    Scene.setStage(st, i);
  }
  const toTitle = () => { mode = 'title'; };
  const toMap = () => { mode = 'map'; freshT = 0; };
  // ---- Undo ----
  let past = [];                           // 1マス動く前・箱を壊す前のようす
  let undoOn = false;                      // メニューで Undo をえらんだら、そのステージのあいだ右下にボタンを出す
  const snap = () => ({ boxes: st.boxes.map(b => ({ x: b.x, y: b.y })), sumo: { ...st.sumo }, hippo: { ...st.hippo }, steps: st.steps, active: st.active });
  const canUndo = () => mode === 'play' && !card && !clearT && !fade && past.length > 0;
  function undo() {
    if (!canUndo()) { sfx.bump(); return; }
    Object.assign(st, past.pop());
    for (const w of ['sumo', 'hippo']) Object.assign(act[w], { x: st[w].x, y: st[w].y, fx: st[w].x, fy: st[w].y, t: 1, walk: 0, bump: 0, punch: 0, push: 0, gone: st[w].out });
    crates = new Map(st.boxes.map(b => [b, { x: b.x, y: b.y, sink: 0 }]));
    bits = []; wait = 0; shake = 0; sweat = 0; held.length = 0; queued = null; sfx.swap();
  }
  // 黒い幕でつなぐ
  const go = f => { if (!fade) fade = { t: 0, f, done: false }; };

  // ---- 入力 ----
  const HOLD = .5;                         // 移動キーをこの秒数押し続けたら、連続で動く
  const held = []; let queued = null, holdT = 0;
  const isDir = k => k in Rules.DIRS;
  function press(k) {
    wake();
    if (fade) return;
    if (mode === 'title') {
      // 上下でスタートとヘルプをえらぶ。何もえらんでいなければスタート
      if (k === 'up' || k === 'down') (k === 'up' ? startBtn : helpBtn).focus({ focusVisible: true });
      else if (k === 'a') { if (document.activeElement === helpBtn) openHelp(); else { sfx.start(); go(toMap); } }
      return;
    }
    if (mode === 'map') {
      if (isDir(k)) { const n = StageMap.move(sel, k); if (n !== sel) { sel = n; sfx.pick(); } }
      if (k === 'quit') go(toTitle);
      if (k === 'a') { if (StageMap.playable(done, sel)) { sfx.start(); go(() => { mode = 'play'; load(sel, true); }); } else sfx.bump(); }
      return;
    }
    if (mode === 'end') { if (k === 'a') go(toMap); return; }
    if (k === 'quit') { go(toMap); return; }
    if (clearT) return;
    if (card) { if (k === 'a') card = Math.min(card, .01); return; }
    if (isDir(k)) { held.push(k); holdT = 0; queued = k; }
    else if (k === 'undo') undo();
    else if (k === 'y') { sfx.retry(); go(() => load(stage)); }
    else if (k === 'b' || k === 'a') queued = k;
  }
  const release = k => { for (let i; (i = held.indexOf(k)) >= 0;) held.splice(i, 1); };
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'a', Space: 'a', Enter: 'a', KeyX: 'a', KeyB: 'b', KeyZ: 'b', KeyY: 'y', KeyR: 'y', Escape: 'quit', KeyU: 'undo', Backspace: 'undo' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (apps.open || license.open) return;
    if (mode === 'title' && [appsBtn, copyBtn, startBtn, helpBtn].includes(e.target) && /^( |Enter)$/.test(e.key)) return;      // タイトルにあるボタンは標準の動きで押せるように
    if (e.key.toLowerCase() === 'm' || e.code === 'KeyM') { if (!e.repeat) { if (menu.open) menu.close(); else openMenu(); } return; }
    if (modal()) return;
    // 文字キーは配列に合わせて刻印（e.key）を優先する
    const k = { x: 'a', z: 'b', r: 'y', a: 'a', b: 'b', y: 'y', u: 'undo' }[e.key.toLowerCase()] || KEYS[e.code]; if (!k) return;
    e.preventDefault(); if (!e.repeat) press(k);
  });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) release(k); });
  addEventListener('blur', () => { held.length = 0; });
  // ---- 指の操作（フリックとタップ） ----
  const FLICK = 22;                        // これだけ動いたらフリック（px）
  let finger = null; const letGo = f => { if (f.dir) release(f.dir); };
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
    const f = finger; finger = null; letGo(f); wake();
    if (!f.used) tap(f.x, f.y);
  });
  addEventListener('pointercancel', e => { if (finger && finger.id === e.pointerId) { letGo(finger); finger = null; } });
  function flick(dir) {
    if (mode === 'map') { press(dir); return; }
    if (mode === 'play' && !fade && !card && !clearT) { queued = 'flick ' + dir; if (finger) { held.length = 0; held.push(finger.dir = dir); holdT = 0; } }      // 指を離さなければ、HOLD 秒後から動き続ける
  }
  function tap(cx, cy) {
    const r = hud.getBoundingClientRect(), k = 1280 / r.width, x = (cx - r.left) * k, y = (cy - r.top) * k;
    if (mode === 'title') return;          // スタートとヘルプは、それぞれのボタンで
    if (mode === 'map') {
      const h = StageMap.hit(x, y);
      if (h === 'start') press('a'); else if (h === 'back') press('quit');
      else if (h >= 0) { if (h === sel) press('a'); else { sel = h; sfx.pick(); } }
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
  const menu = $('menu'), help = $('help'), apps = $('apps'), appsBtn = $('appsBtn'), modal = () => menu.open || help.open || apps.open || license.open, license = $('license'), copyBtn = $('copyBtn'), startBtn = $('startBtn'), helpBtn = $('helpBtn');
  const openHelp = () => { help.showModal(); help.scrollTop = 0; };
  startBtn.addEventListener('click', () => { wake(); if (mode === 'title' && !fade && !modal()) { sfx.start(); go(toMap); } });
  helpBtn.addEventListener('click', () => { wake(); if (mode === 'title' && !fade && !modal()) openHelp(); });
  function openMenu() { wake(); if (mode === 'play' && !fade && !modal()) { held.length = 0; queued = null; menu.querySelector('[data-m=undo]').disabled = !canUndo(); menu.showModal(); } }
  for (const id of ['menuBtn', 'menuKey']) $(id).addEventListener('click', openMenu);
  $('menuKey').addEventListener('mousedown', e => e.preventDefault());      // 押したあとスペースキーなどで開かないように
  $('harite').addEventListener('pointerdown', e => { e.preventDefault(); wake(); press('a'); });
  $('harite').addEventListener('click', e => { if (e.detail === 0) press('a'); });      // キーボードや読み上げからの操作
  $('undoBtn').addEventListener('pointerdown', e => { e.preventDefault(); if (e.button === 0) press('undo'); });
  $('undoBtn').addEventListener('click', e => { if (e.detail === 0) press('undo'); });
  for (const d of [menu, help, license]) d.addEventListener('click', e => {
    const m = e.target.dataset.m;
    if (!m && e.target !== d) return;
    if (m === 'sound') { muted = !muted; if (ac) BGM.mute(ac, muted); e.target.dataset.i = muted ? 'soundOff' : 'soundOn'; e.target.textContent = tr(e.target.dataset.i); return; }
    d.close();
    if (m === 'help') openHelp();
    if (m === 'undo') { undoOn = true; press('undo'); }
    if (m === 'retry') press('y');
    if (m === 'title' && !fade) go(toTitle);
  });
  // ---- 著作権の表示（タイトル画面の一番下） ----
  // LICENSE ファイルと同じ文章。変えるときは両方をそろえる
  const LICENSE = `Copyright (c) 2026 daisuqe. All rights reserved.
This game ("カバと初場所"), including its source code, graphics, music data, and
text, is the property of the copyright holder. No license is granted to copy,
modify, distribute, sublicense, sell, or publish any part of it, in source or
compiled form, without prior written permission from the copyright holder.
You may play the game as published at its official page.
本ゲーム「カバと初場所」(ソースコード、画像、音楽データ、文章を含む)の著作権は、
daisuqe が保有します。著作権者の事前の書面による許可なく、全部または一部を、
複製、改変、再配布、転載、販売、公開することを禁じます。
公式に公開されているページで、遊ぶことは自由です。
`;
  // 画面の幅で折り返せるように、文の途中の改行だけつないで見せる
  for (const s of LICENSE.trim().replace(/([^.。\n])\n/g, (m, c) => /[\x20-\x7e]/.test(c) ? c + ' ' : c).split('\n')) $('licenseText').append(Object.assign(document.createElement('p'), { textContent: s }));
  copyBtn.addEventListener('click', () => { if (mode === 'title' && !fade && !modal()) { license.showModal(); license.scrollTop = 0; } });
  license.addEventListener('close', () => copyBtn.focus());
  // ---- アプリ一覧へ移動するボタン（タイトル画面の右上） ----
  const APPS_URL = 'https://daisuqe.github.io/';
  const APPS_ICON = [
    '......###...###.',
    '.....#...#.#...#',
    '.....#...#.#...#',
    '.....#..#..#..#.',
    '.....#..#..#..#.',
    '....##..####..#.',
    '..##.......#..#.',
    '.#............#.',
    '#.............#.',
    '#..............#',
    '############...#',
    '............#..#',
    '.###########...#',
    '.#............#.',
    '..##........##..',
    '....########....'
  ];
  const appsCtx = appsBtn.querySelector('canvas').getContext('2d'); appsCtx.fillStyle = '#fff';
  APPS_ICON.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') appsCtx.fillRect(x, y, 1, 1); }));
  appsBtn.addEventListener('click', () => {
    if (mode !== 'title' || fade || modal()) return;
    $('appsT').textContent = tr('apps');
    apps.showModal(); apps.querySelector('[data-a=no]').focus();      // 誤操作を防ぐため No から
  });
  apps.addEventListener('click', e => {
    const a = e.target.dataset.a, r = apps.getBoundingClientRect();
    if (a === 'yes') { location.href = APPS_URL; return; }
    if (a === 'no' || (e.target === apps && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))) apps.close();
  });
  apps.addEventListener('close', () => appsBtn.focus());
  for (const el of [apps, appsBtn, license, copyBtn, help, startBtn, helpBtn]) el.addEventListener('keydown', e => { if (e.repeat && e.key === 'Enter') e.preventDefault(); });      // 押しっぱなしで開閉をくり返さないように
  // ゲームパッド（ボタンの位置は Switch と同じ: 右 = A、下 = B、左 = Y）
  const padOld = {};
  function pollPad() {
    if (modal()) return;
    const p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q && q.connected); if (!p) return;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0, hor = Math.abs(ax) >= Math.abs(ay);
    const s = { up: b(12) || (!hor && ay < -.5), down: b(13) || (!hor && ay > .5), left: b(14) || (hor && ax < -.5), right: b(15) || (hor && ax > .5), a: b(1), b: b(0), y: b(2), undo: b(4), quit: b(8) };
    for (const k in s) { if (s[k] && !padOld[k]) press(k); if (!s[k] && padOld[k]) release(k); padOld[k] = s[k]; }
  }

  // ---- 進行 ----
  // auto = 押し続けての連続移動。箱を押しているあいだは、行きすぎないように PUSH 倍の時間をかける
  const PUSH = 3;
  function step(dir, auto) {
    const who = st.active, a = act[who], fx = st[who].x, fy = st[who].y, before = snap(), r = Rules.move(st, dir);
    if (r.type === 'turn') { wait = TURN; return; }
    if (r.type === 'blocked') { a.bump = 1; a.bd = Rules.DIRS[dir]; wait = .26; if (r.box) { a.push = 1; sweat = who === 'hippo' ? 1 : 0; } sfx.bump(); return; }
    past.push(before);
    Object.assign(a, { fx, fy, t: 0, len: r.exit ? OUT : r.box && auto ? STEP * PUSH : STEP });
    a.x = st[who].x + (r.exit ? 3.5 : 0); a.y = st[who].y;
    if (r.box) { const c = crates.get(r.box); Object.assign(c, { fx: c.x, fy: c.y, tx: r.box.x, ty: r.box.y, by: a }); a.push = 1; sfx.push(); splash(r.box.x, r.box.y, 5); }
    else sfx[who]();
    if (who === 'hippo') trail(fx, fy, Rules.DIRS[dir]);
    if (r.exit) sfx.out();
  }
  // カバが泳ぎ出したとき、おしりの両わきから後ろへ軽く飛ぶ水しぶき。d = 進む向き
  function trail(x, y, d) {
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1, out = side * (.12 + Math.random() * .28), back = .3 + Math.random() * .15, vb = 1 + Math.random() * 1.6, vs = side * (.2 + Math.random() * .8), z = .06 + Math.random() * .05;
      bits.push({ p: [x + .5 - d[0] * back - d[1] * out, Scene.WATER + .12, y + .5 - d[1] * back + d[0] * out], v: [-d[0] * vb - d[1] * vs, 1.6 + Math.random() * 1.6, -d[1] * vb + d[0] * vs], r: [0, 0, 0], w: 0, s: [z, z, z], c: i % 3 ? [.72, .92, 1] : [1, 1, 1], life: .32 + Math.random() * .12 });
    }
  }
  function splash(x, y, n) {
    for (let i = 0; i < n; i++) bits.push({ p: [x + .5 + (Math.random() - .5) * .8, Scene.WATER + .1, y + .5 + (Math.random() - .5) * .8], v: [(Math.random() - .5) * 2, 2 + Math.random() * 2, (Math.random() - .5) * 2], r: [0, 0, 0], w: 0, s: [.09, .09, .09], c: [.72, .92, 1], life: .5 });
  }
  function hit() {
    const a = act.sumo, before = snap(), b = Rules.smash(st);
    a.hit = true;
    if (!b) { sfx.miss(); return; }
    past.push(before);
    crates.delete(b); sfx.smash(); shake = 1;
    for (let i = 0; i < 18; i++) bits.push({ p: [b.x + .5 + (Math.random() - .5) * .7, -.2 + Math.random() * .3, b.y + .5 + (Math.random() - .5) * .7], v: [(Math.random() - .5) * 6, 3 + Math.random() * 5, (Math.random() - .5) * 6], r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: 8, s: [.12 + Math.random() * .4, .06, .12], c: i % 2 ? [.85, .6, .43] : [.46, .33, .25], life: .75 });
    splash(b.x, b.y, 12);
  }
  function update(dt) {
    pollPad();
    if (fade) { fade.t += dt / .28; if (fade.t >= 1 && !fade.done) { fade.done = true; fade.f(); } if (fade.t >= 2) fade = null; }
    if (modal()) return;
    if (mode === 'title') return;
    if (mode === 'end') { endT += dt; return; }
    if (mode === 'map') { if (!fade || fade.done) freshT += dt; return; }
    if (mode !== 'play') return;
    if (card) { if (!fade) { card = Math.max(0, card - dt); if (!card) { card = .001; go(() => { card = 0; }); } } return; }
    let busy = false;
    for (const w of ['sumo', 'hippo']) {
      const a = act[w], p = st[w];
      if (a.t < 1) { a.t += dt / a.len; if (a.t > .999) a.t = 1; a.walk += dt * 4.5; if (a.t < 1) busy = true; else { a.walk = 0; if (p.out) { a.gone = true; if (Rules.cleared(st)) win(); else if (st.active === w) { Rules.swap(st); sfx.swap(); held.length = 0; } } } }
      let d = YAW[p.dir] - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * Math.min(1, dt * 36);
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
    if (held.length) holdT += dt;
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
    const d = queued || (wait || holdT < HOLD ? null : held[held.length - 1]);
    if (d) { const auto = !queued; queued = null; step(d, auto); }
  }
  // 右上（最後）のステージをクリアすると、土俵の画面へ
  function win() {
    clearT = .001; sfx.clear(); if (ac) BGM.duck(ac, 1.2);
    const before = STAGES.map((_, i) => StageMap.playable(done, i));
    data.best[STAGES[stage].id] = done(stage) ? Math.min(best(stage), st.steps) : st.steps; store();
    fresh = new Set(STAGES.map((_, i) => i).filter(i => !before[i] && StageMap.playable(done, i)));
  }
  function next() {
    go(() => { if (stage !== STAGES.length - 1) return toMap(); mode = 'end'; endT = 0; total = sumBest(-1); Scene.setStage(Rules.parse(CLEAR_STAGE)); });
  }

  // ---- 2D（タイトルと文字） ----
  const image = src => { const i = new Image(); i.src = src; return i; };
  const doodle = image(TEX.doodle), banner = image(TEX.banner), cardArt = image(TEX.card), doodleTouch = image(TEX.doodleTouch);
  function pixels(rows) {
    const c = document.createElement('canvas'); c.width = 72; c.height = 62; const q = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { q.fillStyle = ART.colors[ch]; q.fillRect(x, y, 1, 1); } }));
    return c;
  }
  const face = pixels(ART.face); let ttl, late;
  const mapArt = { grass: image(TEX.grass), rock: image(TEX.rock), ring: image(TEX.ring), roof: image(TEX.roof) };
  const DOT = 11.565, AX = 284.5, AY = 2.5;
  function text(s, x, y, size, align = 'center', col = '#eefaf0') {
    const z = dot(size); g.font = `${WEIGHT()} ${z}px ${FONT}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = col;
    if (align !== 'left') x -= g.measureText(s).width / (align === 'center' ? 2 : 1);
    g.fillText(s, Math.round(x), Math.round(y + z * .35));
  }
  function drop(x, y, d) {
    x = Math.round(x); y = Math.round(y);
    g.fillStyle = '#8fe6f2'; g.fillRect(x - d, y - 2 * d, 2 * d, 4 * d); g.fillRect(x - 2 * d, y - d, 4 * d, 2 * d);
    g.fillStyle = '#c4f2f6'; g.fillRect(x - d, y - 2 * d, 2 * d, 3 * d); g.fillRect(x - 2 * d, y - d, 3 * d, 2 * d);
    g.fillStyle = '#ffffff'; g.fillRect(x - d, y - d, d, d);
  }
  // タイトルのお相撲さんは右へ走っている。1歩ごとに上下にはずみ、前後にゆれる
  const PACE = 2.7;                        // 1秒の歩数
  const run = t => { const a = t * PACE * Math.PI; return [Math.sin(a * 2 + .7) * 13, (1 - Math.abs(Math.sin(a))) * 34]; };
  // 走ると髪や首すじ、肩から飛び散る汗。うしろ（左）へ飛んで落ちる。顔の右半分からは出さない
  const SWEAT = [[560, 95], [545, 215], [610, 70], [650, 130], [540, 330], [600, 400], [730, 55], [800, 45], [870, 60]];
  const rand = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function drawSweat() {
    const steps = 3, len = steps / PACE;      // 1つの汗は3歩ぶんの時間だけ飛ぶ
    for (let i = 0; i < 9; i++) {
      const p = now / len + (i % steps) / steps, n = Math.floor(p), t = (p - n) * len, id = i * 57 + n * 13, born = n * len - (i % steps) / steps * len;
      const [sx, sy] = SWEAT[Math.floor(rand(id) * SWEAT.length)], [dx, dy] = run(born);
      const top = sx > 700;          // 前髪がわの汗は、顔にかからないように高く速く飛ばす
      const vx = -((top ? 680 : 320) + rand(id + 2) * (top ? 425 : 730)), vy = -((top ? 320 : 120) + rand(id + 3) * (top ? 200 : 430)), k = t / len;
      g.globalAlpha = Math.min(1, (1 - k) * 4); drop(sx + dx + vx * t, sy + dy + vy * t + 520 * t * t, DOT * (.45 + rand(id + 4) * .55) * (1 - k * .35));
    }
    g.globalAlpha = 1;
  }
  function drawTitle() {
    g.fillStyle = '#60e2e8'; g.fillRect(0, 0, 1280, 720);
    g.imageSmoothingEnabled = false;
    const put = (c, dx = 0, dy = 0) => g.drawImage(c, AX + dx, AY + dy, 72 * DOT, 62 * DOT);
    put(face, ...run(now)); drawSweat();
    put(ttl, -265); put(late, 280 + Math.floor(now * 3) % 2 * 3, 0);      // 題名は左、「ちこくちこく」は右によせる
    g.imageSmoothingEnabled = true;
  }
  // 右下の Undo ボタンの上のはし（1280×720 の座標）。ボタンがないときや、右下の文字にかからないときは 720
  function undoTop() {
    const b = $('undoBtn').getBoundingClientRect(), r = hud.getBoundingClientRect(), k = 1280 / r.width;
    return b.width && (b.left - r.left) * k < 1275 ? (b.top - r.top) * k : 720;
  }
  function drawHud() {
    if (st.look.includes('_')) { g.imageSmoothingEnabled = false; [246, 518, 798].forEach((x, i) => g.drawImage(touch ? doodleTouch : doodle, i * 64, 0, 64, 64, x, 445, 237, 237)); g.imageSmoothingEnabled = true; }
    text(String(stage + 1), stage < 9 ? 1187 : 1176, touch ? 219 : 176, stage < 9 ? 132 : 112, 'center');
    const ub = undoTop(), up = Math.min(0, ub - 520);      // ボタンが Total にかかるなら Total は出さず、Step にもかかるなら上へよける
    text('Step', 1193, 437 + up, 35); text(overMin(pad(st.steps), stage, 3), 1193, 491 + up, 28, 'center');
    if (ub > 635) { text('Total', 1193, 543, 35); text(String(total + st.steps).padStart(4, '0'), 1193, 604, 50, 'center'); }
    if (!touch) {
      tr('hud').forEach((s, i) => text(s, 18, 447 + i * 48, 35, 'left'));
    }
    if (clearT > .15) {
      const k = Math.min(1, (clearT - .15) * 5), s = 1 + (1 - k) * .8;
      g.save(); g.globalAlpha = k; g.translate(640, 250); g.scale(s, s); g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#fff'; g.font = `${WEIGHT()} ${dot(130)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeText(tr('clear'), 0, 0); g.fillStyle = ART.colors.p; g.fillText(tr('clear'), 0, 0); g.restore();
    }
  }
  function drawCard() {
    g.fillStyle = '#d2f5ff'; g.fillRect(0, 0, 1280, 720);
    g.imageSmoothingEnabled = false; g.drawImage(cardArt, 61, -6, 43 * 19.29, 33 * 19.29); g.imageSmoothingEnabled = true;
    text(String(stage + 1), stage < 9 ? 1036 : 1068, 372, stage < 9 ? 440 : 280, 'center', '#74bbff');
  }
  let shade = null, sign = null;           // クリア画面の看板の文字と、その影
  function makeSign() {
    sign = document.createElement('canvas'); sign.width = banner.width; sign.height = banner.height; const q = sign.getContext('2d'); q.drawImage(banner, 0, 0);
    const goal = ART[I18N.lang] && ART[I18N.lang].goal; if (!goal) return;
    q.clearRect(0, 34, 64, 30); q.drawImage(pixels(goal), 0, 35);      // 2行目だけ入れ替える
  }
  // 言語を変えたときに、文字と絵をそろえる
  function setLang(l) { if (l) I18N.set(l); else I18N.apply(); const a = ART[I18N.lang] || ART; ttl = pixels(a.title); late = pixels(a.late); shade = null; $('menuBtn').setAttribute('aria-label', tr('menu')); }
  $('langs').addEventListener('click', e => { if (e.target.dataset.lang) setLang(e.target.dataset.lang); });
  setLang();
  function drawEnd() {
    if (!shade && banner.complete && banner.width) {      // 文字の影
      makeSign(); shade = document.createElement('canvas'); shade.width = banner.width; shade.height = banner.height;
      const q = shade.getContext('2d'); q.drawImage(sign, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgba(110,50,10,.4)'; q.fillRect(0, 0, 999, 999);
    }
    if (shade) { g.imageSmoothingEnabled = false; g.drawImage(shade, 299, 123, 752, 430); g.drawImage(sign, 264, 55, 752, 430); g.imageSmoothingEnabled = true; }      // 64×64 ドットを、元のゲームと同じく横長にのばす
    const n = STAGES.filter((_, i) => done(i)).length;
    text(tr('cleared'), 340, 520, 46, 'left', '#8ff08c'); text(`${n} / ${STAGES.length}`, 620, 520, 52, 'center', '#fff');
    text('Total', 340, 600, 46, 'left', '#8ff08c'); text(String(total).padStart(4, '0'), 620, 600, 52, 'center', '#fff');
    if (endT > 1.5) text(tr(touch ? 'tapMap' : 'keyMap'), 890, 646, 28);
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
    cl.toggle('title', mode === 'title');
    $('titleBtns').style.opacity = fade ? Math.abs(1 - fade.t) : 1;      // 黒い幕といっしょに消える
    cl.toggle('play', playing); cl.toggle('undo', undoOn); cl.toggle('sumo', playing && st.active === 'sumo' && !st.sumo.out);
    if (mode === 'play' && !card) draw3D(); else if (mode === 'end') drawHall();
    g.setTransform(hud.width / 1280, 0, 0, hud.height / 720, 0, 0); g.clearRect(0, 0, 1280, 720);
    if (mode === 'title') drawTitle(); else if (mode === 'map') StageMap.draw(g, { sel, best, done, fresh, freshT, now, touch, text, art: mapArt }); else if (mode === 'play') { if (card) drawCard(); else drawHud(); } else drawEnd();
    if (fade) { g.globalAlpha = fade.t < 1 ? fade.t : 2 - fade.t; g.fillStyle = '#10281a'; g.fillRect(0, 0, 1280, 720); g.globalAlpha = 1; }
  }
  let last = 0;
  function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; now += dt; update(dt); BGM.play(mode !== 'play' ? 'sanpo' : STAGES[stage].theme === 'wood' ? 'dohyo' : 'hare'); draw(); requestAnimationFrame(frame); }

  (async () => {
  try { await Promise.race([document.fonts.load('20px Yodaka', 'あ'), new Promise(r => setTimeout(r, 2000))]); } catch (e) { /* 書体なしで続ける */ }
  let ok = false; try { ok = await Scene.init(glc); } catch (e) { console.error(e); }
  if (!ok) { document.body.textContent = tr('noGL'); document.body.style.color = '#fff'; return; }
  // 開発用: コンソールから game.load(3) でステージ3へ
  window.game = { load: n => { mode = 'play'; load(n - 1); }, press, release, get state() { return { mode, sel: sel + 1, stage: stage + 1, total, fade: !!fade, clear: !!clearT, card: !!card, busy: !!st && (act.sumo.t < 1 || act.hippo.t < 1 || act.sumo.punch > 0), queued, st }; }, tick: s => { for (let i = 0; i < s * 60; i++) { now += 1 / 60; update(1 / 60); } draw(); } };
  requestAnimationFrame(frame);
  })();
})();
