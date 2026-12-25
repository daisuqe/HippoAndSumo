// ゲームのルール（画面とは切り離してある。tools/ の検証スクリプトからも使う）
'use strict';
const Rules = (() => {
  const W = 20, H = 10;
  const EXIT_X = 18;                       // ここまで来たら画面の外へ走り抜ける
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  // ステージの文字: # 高い地面  _ 落書きの地面（入れない）  . 地面（お相撲さん）
  //                 ~ 水（カバ）  B 水に浮かぶ箱  S お相撲さん  H カバ
  //                 % 石のブロック（通れない）  o 石の床（お相撲さん）
  function parse(stage) {
    const rows = stage.map && !Array.isArray(stage) ? stage.map : stage;
    if (rows.length !== H) throw new Error('ステージは ' + H + ' 行にしてください');
    const cells = [], look = [], st = { theme: stage.theme || 'grass', boxes: [], steps: 0, active: 'sumo', sumo: null, hippo: null };
    rows.forEach((row, y) => {
      if (row.length !== W) throw new Error((y + 1) + ' 行目が ' + W + ' 文字ではありません: ' + row);
      [...row].forEach((c, x) => {
        if (!'#_.~BSH%o'.includes(c)) throw new Error('使えない文字です: ' + c);
        if (c === 'B') st.boxes.push({ x, y });
        if (c === 'S') st.sumo = { x, y, dir: 'right', out: false };
        if (c === 'H') st.hippo = { x, y, dir: 'right', out: false };
        const k = c === 'S' ? '.' : c === 'H' || c === 'B' ? '~' : c;
        look.push(k); cells.push(k === '%' ? '#' : k === 'o' ? '.' : k);   // look = 見た目、cells = 通れるかどうか
      });
    });
    st.cells = cells; st.look = look;
    if (stage.theme === 'hall') return st;
    if (!st.sumo || !st.hippo) throw new Error('S と H が 1 つずつ必要です');
    return st;
  }

  const cell = (st, x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? '#' : st.cells[y * W + x];
  const boxAt = (st, x, y) => st.boxes.find(b => b.x === x && b.y === y);
  const at = (p, x, y) => !p.out && p.x === x && p.y === y;

  // 1マス動かす。戻り値 type: move / turn / blocked、箱を押したら box、出口に着いたら exit
  function move(st, dir) {
    const who = st.active, p = st[who], [dx, dy] = DIRS[dir];
    if (p.out) return { type: 'blocked' };
    const x = p.x + dx, y = p.y + dy, box = boxAt(st, x, y), c = cell(st, x, y);
    const turned = p.dir !== dir;
    p.dir = dir;
    let pushed = null;
    if (who === 'sumo') {
      // 箱のほうを向いたときは、まず向くだけ（その場で壊せるように）。もう一度押すと箱に乗る
      if (box && turned) return { type: 'turn' };
      if (c !== '.' && !box) return { type: 'blocked' };
    } else {
      if (c !== '~') return { type: 'blocked' };
      if (box) {
        const bx = x + dx, by = y + dy;
        if (at(st.sumo, x, y)) return { type: 'blocked', heavy: true, box };   // 上にお相撲さんがいると重くて動かない
        if (cell(st, bx, by) !== '~' || boxAt(st, bx, by) || bx >= EXIT_X || bx < 0) return { type: 'blocked', box };
        box.x = bx; box.y = by; pushed = box;
      }
    }
    p.x = x; p.y = y; st.steps++;
    const exit = x >= EXIT_X;
    if (exit) p.out = true;
    return { type: 'move', box: pushed, exit };
  }

  // その場で向きだけ変える（スマホのフリック用）。変わったら true
  function face(st, dir) {
    const p = st[st.active];
    if (p.out || p.dir === dir) return false;
    p.dir = dir;
    return true;
  }

  // お相撲さんが向いている先の箱を壊す
  function smash(st) {
    const p = st.sumo;
    if (st.active !== 'sumo' || p.out) return null;
    const [dx, dy] = DIRS[p.dir], b = boxAt(st, p.x + dx, p.y + dy);
    if (b) st.boxes.splice(st.boxes.indexOf(b), 1);
    return b || null;
  }

  function swap(st) {
    const o = st.active === 'sumo' ? 'hippo' : 'sumo';
    if (st[o].out) return false;
    st.active = o;
    return true;
  }

  const cleared = st => st.sumo.out && st.hippo.out;
  return { W, H, EXIT_X, DIRS, parse, cell, boxAt, move, face, smash, swap, cleared };
})();
if (typeof module !== 'undefined') module.exports = Rules;
