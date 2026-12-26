// ステージをえらぶマップ（7×7）。左下がステージ1で、右上ほど難しい
'use strict';
const StageMap = (() => {
  const N = 7, PITCH = 96, SIZE = 88, X0 = 582, Y0 = 24;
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
  const box = i => ({ x: X0 + cells[i].c * PITCH, y: Y0 + (N - 1 - cells[i].r) * PITCH });
  const START = { x: 40, y: 598, w: 500, h: 80 }, BACK = { x: 40, y: 22, w: 160, h: 46 };
  const inside = (b, x, y, m = 0) => x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m;
  function hit(x, y) {
    if (inside(START, x, y, 10)) return 'start';
    if (inside(BACK, x, y, 14)) return 'back';
    const c = Math.floor((x - X0 + 4) / PITCH), r = N - 1 - Math.floor((y - Y0 + 4) / PITCH);
    return at(c, r);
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

  // o: { sel, best(i), done(i), fresh:Set, freshT, now, touch, text, grass }
  function draw(g, o) {
    g.fillStyle = '#3ba8f5'; g.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 70; i++) { g.fillStyle = i % 4 ? '#4cc4fa' : '#3a86e4'; g.fillRect((i * 487 + o.now * 9) % 1300 - 10, (i * 211) % 720, 9, 9); }
    for (let i = 0; i < cells.length; i++) {
      const done = o.done(i), can = playable(o.done, i), pop = o.fresh.has(i) ? Math.min(1, o.freshT * 2.2) : 1;
      let { x, y } = box(i); const n = String(i + 1);
      if (!can) { g.fillStyle = 'rgba(16,70,150,.34)'; g.fillRect(x + 6, y + 6, SIZE - 12, SIZE - 12); o.text(n, x + SIZE / 2, y + SIZE / 2 + 2, 30, 'center', 700, 'rgba(235,248,255,.75)'); }
      else if (done) {           // クリア = 緑の地面
        g.fillStyle = '#2d7f22'; g.fillRect(x, y + 6, SIZE, SIZE); g.fillStyle = '#45b52c'; g.fillRect(x, y, SIZE, SIZE);
        g.imageSmoothingEnabled = false; if (o.grass.complete && o.grass.width) g.drawImage(o.grass, (i * 7) % 40, (i * 13) % 40, 14, 14, x + 7, y + 7, SIZE - 14, SIZE - 14); g.imageSmoothingEnabled = true;
        o.text(n, x + SIZE / 2, y + 37, 38, 'center', 700, '#135a1c'); o.text(String(o.best(i)).padStart(3, '0'), x + SIZE / 2, y + 68, 19, 'center', 700, '#135a1c');
      } else {                   // 遊べる = 水に浮かぶ箱
        y += Math.sin(o.now * 2.2 + i) * 2.5 + (1 - pop) * 26; g.save(); g.globalAlpha = pop;
        g.fillStyle = 'rgba(20,70,140,.35)'; g.fillRect(x + 6, y + 10, SIZE, SIZE);
        g.fillStyle = '#d8996f'; g.fillRect(x, y, SIZE, SIZE); g.fillStyle = '#b3754c'; g.fillRect(x, y + SIZE - 5, SIZE, 5);
        for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#6b4b39' : '#76543f'; g.fillRect(x + 13, y + 13 + k * 15.5, SIZE - 26, 15.5); }
        o.text(n, x + SIZE / 2, y + SIZE / 2 + 2, 38, 'center', 700, '#fff'); g.restore();
      }
      if (i === o.sel) { const p = 5 + Math.sin(o.now * 5) * 1.5; g.lineWidth = 7; g.strokeStyle = '#2a6fc0'; g.strokeRect(x - p, y - p, SIZE + p * 2, SIZE + p * 2); g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeRect(x - p, y - p, SIZE + p * 2, SIZE + p * 2); }
    }
    // 左がわ: えらんでいるステージ
    const done = o.done(o.sel), can = playable(o.done, o.sel), count = cells.filter((_, i) => o.done(i)).length;
    g.fillStyle = 'rgba(16,70,150,.55)'; g.beginPath(); g.roundRect(BACK.x, BACK.y, BACK.w, BACK.h, 14); g.fill(); o.text('◀ タイトル', BACK.x + BACK.w / 2, BACK.y + 24, 21, 'center', 700, '#fff');
    o.text(`クリア ${count} / ${cells.length}`, 540, 46, 28, 'right', 700, '#fff');
    o.text('ステージ ' + (o.sel + 1), 40, 122, 50, 'left', 700, '#fff');
    const level = 1 + Math.floor((cells[o.sel].c + cells[o.sel].r) / 2);
    o.text('むずかしさ', 40, 182, 23, 'left', 600, '#fff');
    for (let k = 0; k < 7; k++) { g.fillStyle = k < level ? '#ffe27a' : 'rgba(16,70,150,.4)'; g.fillRect(176 + k * 30, 171, 22, 22); }
    g.fillStyle = '#fff'; g.fillRect(36, 220, 508, 258); preview(g, STAGES[o.sel], 40, 224, 25, !done);
    if (!can) { g.fillStyle = 'rgba(12,50,110,.62)'; g.fillRect(40, 224, 500, 250); }
    o.text(done ? 'ベスト ' + o.best(o.sel) + ' 歩' : can ? 'まだクリアしていません' : 'となりのステージをクリアすると遊べます', 290, 530, 25, 'center', 600, '#fff');
    g.fillStyle = can ? '#d9573f' : 'rgba(16,70,150,.4)'; g.beginPath(); g.roundRect(START.x, START.y, START.w, START.h, 24); g.fill();
    o.text(o.touch ? 'はじめる' : 'A：はじめる', START.x + START.w / 2, START.y + 42, 34, 'center', 700, can ? '#fff' : 'rgba(255,255,255,.6)');
  }
  return { N, cells, at, near, playable, move, hit, draw };
})();
if (typeof module !== 'undefined') module.exports = StageMap;
