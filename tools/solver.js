// ステージを解くプログラム。「箱を1つ押す／壊す／外へ出る」を1手とし、
// 手数 ＋ 交代の回数 × 3 が最小の解きかたを探す。見つけた手順は replay() で
// 本物のルール（js/rules.js）で最後まで動かして確かめる。
'use strict';
const R = require('../js/rules.js');
const { W, H, EXIT_X } = R, D = [-1, 1, -W, W], NAME = ['left', 'right', 'up', 'down'], N = W * H, OUT = 255, SWITCH = 3;
const ok = (p, q) => q >= 0 && q < N && (Math.abs(p - q) === W || Math.floor(p / W) === Math.floor(q / W));
const NB = Array.from({ length: N }, (_, p) => D.map(d => ok(p, p + d) ? p + d : -1));

let cap = 0, A, B, act, cost, prev, op, table, mask;
function room(n) {
  if (n <= cap) return;
  cap = n; A = new Int32Array(n + 64); B = new Int32Array(n + 64); act = new Uint8Array(n + 64); cost = new Int32Array(n + 64); prev = new Int32Array(n + 64); op = new Int32Array(n + 64);
  let s = 1; while (s < n * 2) s *= 2; table = new Int32Array(s); mask = s - 1;
}
const stS = new Int32Array(N), stH = new Int32Array(N), stT = new Int32Array(N), stD = new Int32Array(N), qS = new Uint8Array(N), qH = new Uint8Array(N), qT = new Uint8Array(N), box = new Uint8Array(N);
let stamp = 0;

// hint > 0 なら、出口に近づく向きを優先して探す（広いステージ用。最小の手順とは限らない）
function solve(rows, limit = 200000, hint = 0, graph = null) {
  const st = R.parse(rows), wat = Uint8Array.from(st.cells, c => c === '~' ? 1 : 0), gr = Uint8Array.from(st.cells, c => c === '.' ? 1 : 0);
  const b0 = st.boxes.map(b => b.y * W + b.x).sort((a, b) => a - b), nb = b0.length;
  if (nb > 6) throw new Error('箱は 6 個まで');
  room(limit); table.fill(0);
  let count = 0, expanded = 0, at = 0; const buckets = [];
  const put = (i, c, bs, s) => { const f = hint ? c + Math.round(hint * toGo(st.cells, bs, s)) : c; (buckets[f] = buckets[f] || []).push(i, c); if (f < at) at = f; };
  let rep = 0, exit = false;
  function flood(start, sumo, seen, q) {      // 行ける範囲。rep = 代表マス、exit = 出口に届くか
    const t = ++stamp; let n = 0; q[n++] = start; seen[start] = t; rep = start; exit = false;
    for (let i = 0; i < n; i++) {
      const p = q[i]; if (p < rep) rep = p;
      if (p % W >= EXIT_X) { exit = true; continue; }
      const e = NB[p];
      for (let k = 0; k < 4; k++) { const x = e[k]; if (x >= 0 && seen[x] !== t && (sumo ? gr[x] || box[x] : wat[x] && !box[x])) { seen[x] = t; q[n++] = x; } }
    }
    return n;
  }
  function add(bs, s, h, who, c, from, o) {   // box[] は bs と同じ状態で呼ぶ
    if (s !== OUT) { flood(s, true, stT, qT); s = rep; }
    if (h !== OUT) { flood(h, false, stT, qT); h = rep; }
    const a = (bs[0] ?? 254) | (bs[1] ?? 254) << 8 | (bs[2] ?? 254) << 16 | (bs[3] ?? 254) << 24, b = (bs[4] ?? 254) | (bs[5] ?? 254) << 8 | s << 16 | h << 24;
    let x = Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA6B) ^ who * 0x27D4EB2F; x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 13; x &= mask;
    for (; table[x]; x = x + 1 & mask) {
      const i = table[x];
      if (A[i] === a && B[i] === b && act[i] === who) { if (graph) graph.edges.push(from, i); if (cost[i] <= c) return; cost[i] = c; prev[i] = from; op[i] = o; put(i, c, bs, s); return; }
    }
    const i = ++count; table[x] = i; if (graph) graph.edges.push(from, i); A[i] = a; B[i] = b; act[i] = who; cost[i] = c; prev[i] = from; op[i] = o; put(i, c, bs, s);
  }
  for (const b of b0) box[b] = 1;
  add(b0, st.sumo.y * W + st.sumo.x, st.hippo.y * W + st.hippo.x, 0, 0, 0, 0);
  for (const b of b0) box[b] = 0;
  const bs = [];
  for (at = 0; at < buckets.length;) {
    const q = buckets[at]; if (!q || !q.length) { at++; continue; }
    const c = q.pop(), n = q.pop(); if (cost[n] !== c) continue;
    if (count >= limit) return { fail: 'limit', states: count };
    expanded++;
    const a = A[n], b = B[n], s = b >>> 16 & 255, h = b >>> 24, who = act[n];
    if (s === OUT && h === OUT) {
      if (graph) { graph.goals.push(n); continue; }
      const ops = [], T = ['', 'push', 'smash', 'sOut', 'hOut'];
      for (let m = n; prev[m]; m = prev[m]) { const o = op[m], t = T[o & 7], k = o >> 3 & 3, q = o >> 5 & 255, w = o >> 13 & 255; ops.unshift(t === 'push' ? { t, b: q, k, wait: w === OUT ? -1 : w } : t === 'smash' ? { t, b: q, k, from: w } : { t }); }
      return { ops, cost: c, states: count, expanded };
    }
    bs.length = 0; for (const v of [a & 255, a >>> 8 & 255, a >>> 16 & 255, a >>> 24, b & 255, b >>> 8 & 255]) if (v < 254) { bs.push(v); box[v] = 1; }
    const cs = c + 1 + (who === 2 ? SWITCH : 0), ch = c + 1 + (who === 1 ? SWITCH : 0);
    let sn = 0, hn = 0, sx = false, hx = false;
    if (s !== OUT) { sn = flood(s, true, stS, qS); sx = exit; } const tS = stamp;
    if (h !== OUT) { hn = flood(h, false, stH, qH); hx = exit; } const tH = stamp;
    if (sx) add(bs, OUT, h, 1, cs, n, 3);
    if (hx) add(bs, s, OUT, 2, ch, n, 4);
    for (let i = 0; i < bs.length; i++) for (let k = 0; k < 4; k++) {
      const p = bs[i], from = NB[p][k ^ 1]; if (from < 0 || from % W >= EXIT_X) continue;
      if (hn && stH[from] === tH) {
        const to = NB[p][k];
        if (to >= 0 && wat[to] && !box[to] && to % W < EXIT_X) {
          const nx = bs.slice(); nx[i] = to; nx.sort((x, y) => x - y); box[p] = 0; box[to] = 1;
          const o = 1 | k << 3 | p << 5;
          if (!sn) add(nx, OUT, p, 2, ch, n, o | OUT << 13);
          else {      // お相撲さんは、押される箱の上以外で待つ。待つ場所で行ける範囲が変わることがある
            const cells = Array.from(qS.subarray(0, sn)), done = new Set();
            for (const w of cells) { if (w === p || w % W >= EXIT_X || done.has(w)) continue; const m = flood(w, true, stD, qT); for (let j = 0; j < m; j++) done.add(qT[j]); add(nx, w, p, 2, ch, n, o | w << 13); }
          }
          box[p] = 1; box[to] = 0;
        }
      }
      if (sn && tS === stS[from]) { box[p] = 0; add(bs.filter(x => x !== p), from, h, 1, cs, n, 2 | k << 3 | p << 5 | from << 13); box[p] = 1; }
    }
    for (const v of bs) box[v] = 0;
  }
  return { fail: graph ? '' : 'unsolvable', states: count };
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

// お相撲さんが出口へ行くのに、あと何マス水を埋めるか（× 5）＋ 最初の穴までの箱の距離
function toGo(cells, bs, s) {
  if (s === OUT || s < 0) return 0;
  const bx = new Set(bs), dist = new Int16Array(N).fill(-1), hole = new Int16Array(N).fill(-1);
  let cur = [s], next = [], c = 0; dist[s] = 0;
  while (cur.length) {
    for (const p of cur) {
      if (dist[p] !== c) continue;
      if (p % W >= EXIT_X) { let d = 0; if (c) { d = 99; for (const x of bs) d = Math.min(d, Math.abs(x % W - hole[p] % W) + Math.abs((x / W | 0) - (hole[p] / W | 0))); } return c * 5 + d; }
      for (const n of NB[p]) {
        if (n < 0 || cells[n] === '#' || cells[n] === '_') continue;
        const w = cells[n] === '~' && !bx.has(n), v = c + (w ? 1 : 0);
        if (dist[n] < 0 || dist[n] > v) { dist[n] = v; hole[n] = hole[p] >= 0 ? hole[p] : w ? n : -1; (w ? next : cur).push(n); }
      }
    }
    cur = next; next = []; c++;
  }
  return 999;
}

// 難しさの目安。倉庫番の研究（Jarušek & Pelánek）では、手数の長さより「目標から遠ざかって見える手」や
// 「部分ごとに分けて解けないこと」が効くので、そこを数える。
//   turns 交代の回数 / back 遠ざかって見える手 / weave 動かす箱が変わる回数 / reuse 一度置いた箱を、交代のあとでまた動かす回数
function rate(rows, r) {
  const st = R.parse(rows), pos = new Map(st.boxes.map((b, i) => [b.y * W + b.x, i])), touched = new Map();
  let s = st.sumo.y * W + st.sumo.x, g = toGo(st.cells, [...pos.keys()], s), turns = 0, back = 0, weave = 0, reuse = 0, push = 0, smash = 0, last = '', lastBox = -1, up = false;
  for (const o of r.ops) {
    const who = o.t === 'push' || o.t === 'hOut' ? 'h' : 's';
    if (last && who !== last) turns++; last = who;
    if (o.t === 'push') {
      push++; const id = pos.get(o.b); pos.delete(o.b); pos.set(o.b + D[o.k], id);
      if (id !== lastBox) { if (lastBox >= 0) weave++; if (touched.has(id) && touched.get(id) < turns) reuse++; } lastBox = id; touched.set(id, turns);
      if (o.wait >= 0) s = o.wait;
    } else if (o.t === 'smash') { smash++; pos.delete(o.b); s = o.from; lastBox = -1; } else if (o.t === 'sOut') s = -1;
    const n = toGo(st.cells, [...pos.keys()], s); if (n > g) { if (!up) back++; up = true; } else if (n < g) up = false; g = n;
  }
  // 箱を何度も壊すだけの交代と、同じ箱を交互に運ぶだけの手は、難しさとしては控えめに数える
  const score = 4 * (turns - .5 * Math.max(0, smash - 1)) + 2.5 * Math.min(back, 5) + .5 * Math.min(weave, 8) + 3 * reuse + .5 * smash + .5 * Math.log2(1 + r.expanded) + .05 * push;
  return { score: +score.toFixed(1), turns, back, weave, reuse, push, smash, look: r.expanded };
}
// 起こりうる状態のうち、もう解けなくなっている（詰んでいる）ものの割合。調べきれないときは null
function traps(rows, limit = 60000) {
  const g = { edges: [], goals: [] }, r = solve(rows, limit, 0, g); if (r.fail) return null;
  const n = r.states, head = new Int32Array(n + 1).fill(-1), nxt = new Int32Array(g.edges.length / 2), live = new Uint8Array(n + 1), q = [...g.goals];
  for (let i = 0; i < nxt.length; i++) { const t = g.edges[i * 2 + 1]; nxt[i] = head[t]; head[t] = i; }
  for (const x of q) live[x] = 1;
  for (let i = 0; i < q.length; i++) for (let e = head[q[i]]; e >= 0; e = nxt[e]) { const f = g.edges[e * 2]; if (f && !live[f]) { live[f] = 1; q.push(f); } }
  return +(1 - q.length / n).toFixed(3);
}
module.exports = { solve, replay, rate, traps, W, H };
