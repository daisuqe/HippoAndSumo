// ステージをえらぶマップ（7×7）。左下がステージ1で、右上ほど難しい
'use strict';
const StageMap = (() => {
  const N = 7, PITCH = 94, SIZE = 68, X0 = 572, Y0 = 46;
  // 番号順（= やさしい順）に、左下から右上へ斜めの列ごとに並べる
  const cells = [];
  for (let d = 0; d <= 2 * (N - 1); d++) {
    const line = [];
    for (let c = 0; c < N; c++) if (d - c >= 0 && d - c < N) line.push({ c, r: d - c });     // c = 左から、r = 下から
    cells.push(...(d % 2 ? line : line.reverse()));
  }
  const at = (c, r) => cells.findIndex(p => p.c === c && p.r === r);
  const near = i => [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([c, r]) => at(cells[i].c + c, cells[i].r + r)).filter(j => j >= 0);
  // クリア済みか、上下左右のどれかがクリア済みなら遊べる。ステージ1は最初から遊べる
  const playable = (done, i) => i === 0 || done(i) || near(i).some(done);
  const move = (i, dir) => { const [x, y] = Rules.DIRS[dir], j = at(cells[i].c + x, cells[i].r - y); return j < 0 ? i : j; };
  // 島の場所。最後の島だけは土俵を置くので大きい
  const LAST = N * N - 1;
  const box = i => i === LAST ? { x: 1128, y: 8, w: 140, h: 108 } : { x: X0 + cells[i].c * PITCH, y: Y0 + (N - 1 - cells[i].r) * PITCH, w: SIZE, h: SIZE };
  const START = { x: 40, y: 598, w: 500, h: 80 }, BACK = { x: 40, y: 22, w: 160, h: 46 };
  const inside = (b, x, y, m = 0) => x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m;
  function hit(x, y) {
    if (inside(START, x, y, 10)) return 'start';
    if (inside(BACK, x, y, 14)) return 'back';
    return cells.findIndex((_, i) => inside(box(i), x, y, i === LAST ? 8 : (PITCH - SIZE) / 2));
  }

  const GRASS = { '#': '#3f9f35', _: '#3f9f35', '%': '#b9bebd', o: '#b9bebd', '.': '#74ee7c', '~': '#3ba8f5' }, WOOD = { ...GRASS, '#': '#b87339', '.': '#ffb870' };
  // 未クリア（secret）の面は、水と陸の2色だけ見せる
  function preview(g, stage, x, y, s, secret) {
    const col = stage.theme === 'wood' ? WOOD : GRASS;
    stage.map.forEach((row, j) => [...row].forEach((ch, i) => {
      const k = ch === 'S' ? '.' : ch === 'H' || ch === 'B' ? '~' : ch;
      g.fillStyle = secret && k !== '~' ? col['.'] : col[k]; g.fillRect(x + i * s, y + j * s, s + (i < 19 ? 1 : 0), s + (j < 9 ? 1 : 0));
      if (secret) return;
      if (ch === 'B') { g.fillStyle = '#d8996f'; g.fillRect(x + i * s + 1, y + j * s + 1, s - 2, s - 2); g.fillStyle = '#6f4e3b'; g.fillRect(x + i * s + 6, y + j * s + 6, s - 12, s - 12); }
      if (ch === 'S' || ch === 'H') { g.fillStyle = ch === 'S' ? '#f2a488' : '#9a86c4'; g.beginPath(); g.arc(x + (i + .5) * s, y + (j + .5) * s, s * .42, 0, 7); g.fill(); if (ch === 'S') { g.fillStyle = '#20202e'; g.beginPath(); g.arc(x + (i + .5) * s, y + (j + .32) * s, s * .24, 0, 7); g.fill(); } }
    }));
  }

  // ---- 島と橋 ----
  function shape(g, b, m = 0) {            // 角を落とした四角
    const x = b.x - m, y = b.y - m, w = b.w + m * 2, h = b.h + m * 2, c = 13 + m * .5;
    g.beginPath(); [[c, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]].forEach(([a, d], k) => g[k ? 'lineTo' : 'moveTo'](x + a, y + d)); g.closePath();
  }
  function tile(g, img, b, size) {         // もようを敷く（ドットのまま拡大）
    if (!img.complete || !img.width) return;
    g.save(); g.clip(); g.imageSmoothingEnabled = false;
    for (let y = b.y; y < b.y + b.h + 12; y += size) for (let x = b.x; x < b.x + b.w; x += size) g.drawImage(img, x, y, size, size);
    g.restore();
  }
  const CLIFF = 10, WIDE = 26;             // がけの高さ、橋の幅
  // x, y から len の長さの橋。down = 下へのびる
  function bridge(g, x, y, len, down, open) {
    g.save(); g.translate(x, y); if (down) { g.transform(0, 1, 1, 0, 0, 0); }      // 横向きで描いて、縦の橋は x と y を入れ替える
    const h = WIDE / 2;
    g.fillStyle = 'rgba(16,60,130,.35)'; g.fillRect(down ? 6 : 0, -h + (down ? 5 : 8), len - (down ? 6 : 0), WIDE);
    g.fillStyle = open ? '#7a4a2a' : '#3a6fae'; g.fillRect(0, -h, len, WIDE);
    for (let a = 0, k = 0; a < len; a += 8, k++) { g.fillStyle = open ? (k % 2 ? '#d8935c' : '#e6a870') : (k % 2 ? '#5590cf' : '#5f9bd8'); g.fillRect(a, -h + 2, Math.min(7, len - a), WIDE - 4); }
    g.fillStyle = open ? '#8f5730' : '#4279ba'; g.fillRect(0, -h - 2, len, 5); g.fillRect(0, h - 3, len, 5);
    g.restore();
  }
  function island(g, b, look, art) {
    const green = look !== 'far';
    g.fillStyle = green ? 'rgba(190,238,255,.75)' : 'rgba(150,205,245,.35)'; shape(g, { ...b, h: b.h + CLIFF }, 5); g.fill();     // 波うちぎわ
    shape(g, { ...b, y: b.y + CLIFF }); g.fillStyle = '#7b4a38'; g.fill(); tile(g, art.rock, { ...b, y: b.y + CLIFF }, 64);
    if (!green) { g.fillStyle = 'rgba(48,104,176,.78)'; shape(g, { ...b, y: b.y + CLIFF }); g.fill(); }
    shape(g, b); g.fillStyle = '#45b52c'; g.fill();
    const top = { x: b.x + 5, y: b.y + 5, w: b.w - 10, h: b.h - 10 }; shape(g, top); g.fillStyle = '#62ef72'; g.fill(); tile(g, art.grass, top, 72);
    if (!green) { g.fillStyle = 'rgba(72,138,208,.8)'; shape(g, b); g.fill(); }
    if (look === 'gold') {                 // 最短の手数でクリアした面は金色
      shape(g, b); g.fillStyle = '#d18a12'; g.fill(); shape(g, top); g.fillStyle = '#ffd23c'; g.fill();
      g.save(); g.clip(); for (let k = 0; k < 14; k++) { g.fillStyle = k % 3 ? '#ffe680' : '#f2b521'; g.fillRect(top.x + (k * 37 + b.x) % top.w, top.y + (k * 23 + b.y) % top.h, 5, 5); } g.restore();
    }
  }
  // 金色の島の、ときどき光る十字のきらめき
  function twinkle(g, b, t) {
    [[.12, .2], [.88, .16], [.5, .05]].forEach(([x, y], k) => {
      const v = Math.sin(t * 2.4 + k * 2.1 + b.x), s = v > .55 ? 3 : v > .1 ? 2 : 0; if (!s) return;
      const X = Math.round(b.x + b.w * x), Y = Math.round(b.y + b.h * y); g.fillStyle = '#fff'; g.fillRect(X - s * 2.5, Y - s / 2, s * 5, s); g.fillRect(X - s / 2, Y - s * 2.5, s, s * 5);
    });
  }
  function crate(g, x, y, s) {
    g.fillStyle = 'rgba(20,90,40,.35)'; g.fillRect(x + 4, y + 5, s, s);
    g.fillStyle = '#d8996f'; g.fillRect(x, y, s, s); g.fillStyle = '#b3754c'; g.fillRect(x, y + s - 4, s, 4);
    const e = Math.round(s * .14), n = (s - e * 2) / 4; for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#6b4b39' : '#76543f'; g.fillRect(x + e, y + e + k * n, s - e * 2, n); }
  }

  // o: { sel, best(i), done(i), fresh:Set, freshT, now, touch, text, art }
  function draw(g, o) {
    g.fillStyle = '#3ba8f5'; g.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 70; i++) { g.fillStyle = i % 4 ? '#4cc4fa' : '#3a86e4'; g.fillRect((i * 487 + o.now * 9) % 1300 - 10, (i * 211) % 720, 9, 9); }
    const gold = i => o.done(i) && o.best(i) <= STAGES[i].min;      // 最短の手数でクリアした
    const can = cells.map((_, i) => playable(o.done, i)), pop = i => o.fresh.has(i) ? Math.min(1, o.freshT * 2.2) : 1;
    cells.forEach((_, i) => island(g, box(i), gold(i) ? 'gold' : can[i] ? 'near' : 'far', o.art));
    // 橋。どちらかの島をクリアしていれば渡れる（木の色になる）
    const span = (i, j, down) => {
      const a = box(i), b = box(j), open = o.done(i) || o.done(j), k = Math.min(pop(i), pop(j)), small = i === LAST ? b : a;
      const p = down ? [small.x + small.w / 2, a.y + a.h - 3, b.y - a.y - a.h + 6] : [a.x + a.w - 3, small.y + small.h / 2, b.x - a.x - a.w + 6];
      if (!open || k < 1) bridge(g, ...p, down, false);
      if (open) { g.save(); g.globalAlpha = k; bridge(g, ...p, down, true); g.restore(); }
    };
    cells.forEach((p, i) => { const right = at(p.c + 1, p.r), below = at(p.c, p.r - 1); if (right >= 0) span(i, right, false); if (below >= 0) span(i, below, true); });
    const home = box(0); bridge(g, home.x + home.w / 2, home.y + home.h - 3, 720 - home.y - home.h + 8, true, true);      // ステージ1へは画面の外から渡ってくる

    cells.forEach((_, i) => {
      const b = box(i), done = o.done(i), n = String(i + 1); let cx = b.x + b.w / 2, cy = b.y + b.h / 2, side = 50;
      if (i === LAST) {                    // 屋根のついた土俵
        const s = 74, x = b.x + 8, y = b.y + 30;
        g.fillStyle = 'rgba(20,70,40,.3)'; g.fillRect(x + 5, y + 5, s, s);
        g.imageSmoothingEnabled = false; if (o.art.ring.width) g.drawImage(o.art.ring, x, y, s, s); if (o.art.roof.width) g.drawImage(o.art.roof, x - 3, y - 36, s + 6, s + 6); g.imageSmoothingEnabled = true;
        cx = b.x + 110; cy = b.y + 58; side = 44;
      }
      if (!can[i]) o.text(n, cx, cy + 1, 28, 'center', 'rgba(235,248,255,.85)');
      else if (done) { const col = gold(i) ? '#7a3d00' : '#135a1c'; o.text(n, cx, cy - 9, 36, 'center', col); o.text(String(o.best(i)).padStart(3, '0'), cx, cy + 18, 21, 'center', col); if (gold(i)) twinkle(g, b, o.now); }
      else {                               // まだクリアしていない島には箱が残っている
        const k = pop(i), y = cy - side / 2 - 2 - Math.abs(Math.sin(o.now * 2.2 + i)) * 3 - (1 - k) * 26;
        g.save(); g.globalAlpha = k; crate(g, cx - side / 2, y, side); o.text(n, cx, y + side / 2 + 1, 29, 'center', '#fff'); g.restore();
      }
    });
    const s = { ...box(o.sel) }, q = 3 + Math.sin(o.now * 5) * 1.5; s.h += CLIFF;
    for (const [w, col] of [[8, '#1f5fae'], [4, '#fff']]) { g.lineWidth = w; g.strokeStyle = col; g.lineJoin = 'round'; shape(g, s, q + 2); g.stroke(); }
    // 左がわ: えらんでいるステージ
    const done = o.done(o.sel), ok = can[o.sel], count = cells.filter((_, i) => o.done(i)).length;
    g.fillStyle = 'rgba(16,70,150,.55)'; g.beginPath(); g.roundRect(BACK.x, BACK.y, BACK.w, BACK.h, 14); g.fill(); o.text(I18N.t('back'), BACK.x + BACK.w / 2, BACK.y + 24, 21, 'center', '#fff');
    o.text(`${I18N.t('cleared')} ${count} / ${cells.length}`, 540, 46, 35, 'right', '#fff');
    if (count) {                           // クリアした面の手数の合計 / その面の最短の合計
      const sum = f => STAGES.reduce((n, s, i) => n + (o.done(i) ? f(s, i) : 0), 0);
      o.text(`${I18N.t('steps')} ${sum((s, i) => o.best(i))}/${sum((s, i) => s.min || o.best(i))}`, 540, 84, 28, 'right', '#fff');
    }
    o.text(I18N.t('stage') + ' ' + (o.sel + 1), 40, 122, 50, 'left', '#fff');
    const level = 1 + Math.floor((cells[o.sel].c + cells[o.sel].r) / 2);
    o.text(I18N.t('level'), 40, 182, 35, 'left', '#fff');
    for (let k = 0; k < 7; k++) { g.fillStyle = k < level ? '#ffe27a' : 'rgba(16,70,150,.4)'; g.fillRect(212 + k * 30, 171, 22, 22); }
    g.fillStyle = '#fff'; g.fillRect(36, 220, 508, 258); preview(g, STAGES[o.sel], 40, 224, 25, !done);
    if (!ok) { g.fillStyle = 'rgba(12,50,110,.62)'; g.fillRect(40, 224, 500, 250); }
    o.text(done ? I18N.t('best') + ' ' + o.best(o.sel) + (STAGES[o.sel].min ? '/' + STAGES[o.sel].min : '') : ok ? I18N.t('yet') : I18N.t('locked'), 290, 530, 35, 'center', gold(o.sel) ? '#ffe36b' : '#fff');
    g.fillStyle = ok ? '#d9573f' : 'rgba(16,70,150,.4)'; g.beginPath(); g.roundRect(START.x, START.y, START.w, START.h, 24); g.fill();
    o.text((o.touch ? '' : 'X:') + I18N.t('go'), START.x + START.w / 2, START.y + 41, 43, 'center', ok ? '#fff' : 'rgba(255,255,255,.6)');
  }
  return { N, cells, at, near, playable, move, hit, draw };
})();
if (typeof module !== 'undefined') module.exports = StageMap;
