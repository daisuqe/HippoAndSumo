// ステージが解けるか調べる。「箱を1つ押す／壊す／外へ出る」を1手として最短手順を探し、
// 広いステージで最短が見つからないときは、お相撲さんの橋が短くなる向きを優先して探す（greedy）。
// 見つけた手順を本物のルール（js/rules.js）で最後まで動かして確かめる。
'use strict';
const R = require('../js/rules.js');
const { W, H, EXIT_X } = R, D = [-1, 1, -W, W], NAME = ['left', 'right', 'up', 'down'];
const ok = (p, q) => q >= 0 && q < W * H && (Math.abs(p - q) === W || Math.floor(p / W) === Math.floor(q / W));

function solve(rows, limit = 60000, greedy = false) {
  const st = R.parse(rows), wat = st.cells.map(c => c === '~'), gr = st.cells.map(c => c === '.');
  const idx = p => p.y * W + p.x;
  function region(start, pass) {
    const seen = new Uint8Array(W * H), q = [start]; let rep = start, exit = false; seen[start] = 1;
    for (const p of q) {
      if (p < rep) rep = p;
      if (p % W >= EXIT_X) { exit = true; continue; }
      for (const d of D) { const n = p + d; if (ok(p, n) && !seen[n] && pass(n)) { seen[n] = 1; q.push(n); } }
    }
    return { seen, rep, exit, q };
  }
  // お相撲さんが出口へ行くのに、あと何マス水を埋める必要があるか ＋ 最初の穴までの箱の距離
  function guess(b, s) {
    if (s < 0) return 0;
    const bx = new Set(b), dist = new Int16Array(W * H).fill(-1), from = new Int16Array(W * H).fill(-1);
    let cur = [s], next = [], c = 0; dist[s] = 0;
    while (cur.length) {
      for (const p of cur) {
        if (dist[p] !== c) continue;
        if (p % W >= EXIT_X) { let d = 0; if (c) { d = 99; for (const x of b) d = Math.min(d, Math.abs(x % W - from[p] % W) + Math.abs((x / W | 0) - (from[p] / W | 0))); } return c * 5 + d; }
        for (const d of D) {
          const n = p + d; if (!ok(p, n) || !(gr[n] || wat[n])) continue;
          const hole = wat[n] && !bx.has(n), v = c + (hole ? 1 : 0);
          if (dist[n] < 0 || dist[n] > v) { dist[n] = v; from[n] = from[p] >= 0 ? from[p] : hole ? n : -1; (hole ? next : cur).push(n); }
        }
      }
      cur = next; next = []; c++;
    }
    return 999;
  }
  const start = { b: st.boxes.map(idx).sort((a, b) => a - b), s: idx(st.sumo), h: idx(st.hippo), prev: null, op: null };
  const queue = [start], vis = new Set(), bucket = [[start]];
  const pop = i => { if (!greedy) return queue[i]; const k = bucket.findIndex(q => q && q.length); return k < 0 ? undefined : bucket[k].shift(); };
  for (let i = 0, n; (n = pop(i)); i++) {
    if (queue.length > limit) return { fail: 'limit' };
    const box = new Set(n.b);
    const S = n.s < 0 ? null : region(n.s, p => gr[p] || box.has(p));
    const Hh = n.h < 0 ? null : region(n.h, p => wat[p] && !box.has(p));
    const add = (b, s, h, op) => {
      const bx = new Set(b);
      const sr = s < 0 ? -1 : region(s, p => gr[p] || bx.has(p)).rep, hr = h < 0 ? -1 : region(h, p => wat[p] && !bx.has(p)).rep;
      const k = b.join() + '|' + sr + '|' + hr;
      if (!vis.has(k)) { vis.add(k); const m = { b, s, h, prev: n, op, g: (n.g || 0) + 1 }; queue.push(m); if (greedy) { const f = m.g + 4 * guess(b, s); (bucket[f] = bucket[f] || []).push(m); } }
    };
    if (!S && !Hh) {
      const ops = []; for (let m = n; m.op; m = m.prev) ops.unshift(m.op);
      return { ops, states: vis.size };
    }
    if (S && S.exit) add(n.b, -1, n.h, { t: 'sOut' });
    if (Hh && Hh.exit) add(n.b, n.s, -1, { t: 'hOut' });
    for (const b of n.b) for (let k = 0; k < 4; k++) {
      const d = D[k], from = b - d;
      if (!ok(b, from)) continue;
      if (Hh && Hh.seen[from] && from % W < EXIT_X) {
        const to = b + d;
        if (ok(b, to) && wat[to] && !box.has(to) && to % W < EXIT_X) {
          const nb = n.b.map(x => x === b ? to : x).sort((p, q) => p - q);
          // お相撲さんはこの箱の上以外のどこかで待つ。待つ場所で行ける範囲が変わることがある
          const done = new Set();
          if (!S) add(nb, -1, b, { t: 'push', b, k, wait: -1 });
          else for (const w of S.q) {
            if (w === b || w % W >= EXIT_X || done.has(w)) continue;
            const nbx = new Set(nb); region(w, p => gr[p] || nbx.has(p)).q.forEach(p => done.add(p));
            add(nb, w, b, { t: 'push', b, k, wait: w });
          }
        }
      }
      if (S && S.seen[from] && from % W < EXIT_X) {
        // 壊した後に立っている場所は from
        add(n.b.filter(x => x !== b), from, n.h, { t: 'smash', b, k, from });
      }
    }
  }
  return { fail: 'unsolvable' };
}

// 手順を本物のルールで再生し、歩数を返す
function replay(rows, ops) {
  const st = R.parse(rows);
  let presses = '';   // 操作の記録（LRUD = 移動、B = 交代、A = 壊す）
  const act = w => { if (st.active !== w) { if (st[st.active].out) st.active = w; else { if (!R.swap(st)) throw new Error('交代できない'); presses += 'B'; } } };
  const press = k => { const b = st.steps, r = R.move(st, NAME[k]); presses += 'LRUD'[k]; if (r.type === 'turn') { R.move(st, NAME[k]); presses += 'LRUD'[k]; } if (st.steps !== b + 1) throw new Error('動けない'); return r; };
  const walk = (who, goal) => {
    act(who);
    const p = st[who], s = p.y * W + p.x, prev = new Map([[s, null]]), q = [s];
    for (const c of q) {
      if (goal(c)) { const path = []; for (let m = c; prev.get(m); m = prev.get(m).p) path.unshift(prev.get(m).k); path.forEach(press); return; }
      D.forEach((d, k) => {
        const n = c + d; if (!ok(c, n) || prev.has(n)) return;
        const x = n % W, y = Math.floor(n / W), cc = R.cell(st, x, y), b = R.boxAt(st, x, y);
        if (who === 'sumo' ? (cc === '.' || b) : (cc === '~' && !b)) { prev.set(n, { p: c, k }); q.push(n); }
      });
    }
    throw new Error('たどり着けない');
  };
  let last = null, turns = 0;
  for (const o of ops) {
    const w = o.t === 'push' || o.t === 'hOut' ? 'hippo' : 'sumo'; if (w !== last) { turns++; last = w; }
    if (o.t === 'sOut') walk('sumo', c => c % W >= EXIT_X);
    if (o.t === 'hOut') walk('hippo', c => c % W >= EXIT_X);
    if (o.t === 'push') { if (o.wait >= 0 && st.sumo.y * W + st.sumo.x !== o.wait) { const reach = o.wait; walk('sumo', c => c === reach); } walk('hippo', c => c === o.b - D[o.k]); press(o.k); }
    if (o.t === 'smash') {
      walk('sumo', c => c === o.from);
      if (st.sumo.dir !== NAME[o.k]) { const r = R.move(st, NAME[o.k]); if (r.type !== 'turn') throw new Error('箱を向けない'); presses += 'LRUD'[o.k]; }
      if (!R.smash(st)) throw new Error('壊せない'); presses += 'A';
    }
  }
  if (!R.cleared(st)) throw new Error('クリアになっていない');
  return { presses, steps: st.steps, turns, push: ops.filter(o => o.t === 'push').length, smash: ops.filter(o => o.t === 'smash').length };
}
module.exports = { solve, replay };
