// ステージのかざり: 木、しげみ、花、動物。どれも角を落とした直方体の組み合わせ（右向き = +x）
// 置くのは高い地面（#）の上だけ。歩く所や水の上には置かない（パズルに関係があるように見えてしまうため）
'use strict';
const Decor = (() => {
  const INK = '#17151c', WHITE = '#f6f2ea', PINK = '#f0a3a8';
  const ANIMALS = ['neko', 'inu', 'usagi', 'kuma', 'panda', 'kitsune', 'tanuki', 'saru', 'buta', 'ushi', 'hitsuji', 'niwatori', 'kaeru', 'kame', 'shika'];
  const both = f => [-1, 1].forEach(f);

  // 四つ足で立つ動物の、共通の体。o: body head chest muzzle nose foot（色） long（足の長さ）
  function walk(m, o) {
    const head = o.head || o.body, foot = o.foot || o.body, u = (o.long || .26) - .26;
    for (const x of [-.27, .25]) both(z => m.cut(x, .14 + u / 2, .155 * z, .22, .3 + u, .21, foot, .05));
    m.cut(0, .46 + u, 0, .84, .42, .52, o.body, .11);
    if (o.chest) m.cut(.38, .43 + u, 0, .12, .3, .36, o.chest, .045);
    m.cut(.5, .8 + u, 0, .46, .46, .56, head, .11);
    if (o.muzzle) m.cut(.76, .7 + u, 0, .16, .2, .3, o.muzzle, .05).cut(.85, .755 + u, 0, .04, .07, .12, o.nose || INK, .015);
    both(z => m.cut(.73, .87 + u, .16 * z, .04, .12, .09, INK, .018));      // 目。白い光は入れない（パンダとウシだけ別に入れる）
    return m;
  }
  const shine = (m, x, y, z) => both(s => m.box(x, y, z * s, .012, .04, .04, '#ffffff'));
  const ears = (m, col, inner, w, h, z = .19, x = .46, y = 1.0) => both(s => m.cut(x, y + h / 2 - .04, z * s, .11, h, w, col, .035).cut(x + .05, y + h / 2 - .06, z * s, .035, h * .6, w * .55, inner, .012));

  const MAKE = {
    neko(m) { ears(walk(m, { body: WHITE, muzzle: '#ffffff', nose: PINK }), '#e8953c', PINK, .17, .2); m.cut(.44, .98, .16, .32, .14, .22, '#e8953c', .045).cut(.44, .98, -.16, .32, .14, .22, '#4a4148', .045).cut(-.05, .62, .12, .34, .14, .3, '#e8953c', .045).cut(-.3, .62, -.12, .22, .14, .26, '#4a4148', .045).cut(-.46, .72, 0, .12, .5, .12, '#4a4148', .04); },
    inu(m) { ears(walk(m, { body: '#d98a3d', chest: WHITE, muzzle: WHITE, foot: WHITE }), '#c87930', '#f3c9a0', .17, .18); both(z => m.cut(.725, .97, .15 * z, .04, .045, .1, WHITE, .015)); m.cut(.33, .62, 0, .12, .14, .5, '#d8453f', .03).cut(-.42, .72, 0, .2, .24, .18, '#d98a3d', .06).cut(-.34, .82, 0, .14, .12, .15, WHITE, .04); },
    usagi(m) { ears(walk(m, { body: '#f7f3ef', muzzle: '#ffffff', nose: PINK }), '#f7f3ef', PINK, .15, .5, .13); m.cut(-.46, .54, 0, .18, .18, .2, '#ffffff', .06); },
    kuma(m) { ears(walk(m, { body: '#8a5a3a', muzzle: '#d9b48a' }), '#8a5a3a', '#c69a6c', .17, .15, .23); m.cut(-.43, .54, 0, .1, .13, .13, '#7a4e32', .035); },
    panda(m) { ears(walk(m, { body: WHITE, muzzle: '#ffffff', foot: '#2b2a33' }), '#2b2a33', '#45434f', .17, .15, .23); m.cut(.25, .46, 0, .24, .44, .54, '#2b2a33', .07); both(z => m.cut(.725, .86, .16 * z, .045, .19, .17, '#2b2a33', .035)); shine(m, .752, .89, .15); m.cut(-.43, .54, 0, .1, .13, .13, WHITE, .035); },
    kitsune(m) { ears(walk(m, { body: '#e8782c', chest: WHITE, muzzle: WHITE, foot: '#4b2f2a' }), '#e8782c', '#4b2f2a', .17, .25); both(z => m.cut(.66, .7, .21 * z, .14, .19, .14, WHITE, .045)); m.cut(-.5, .62, 0, .34, .24, .26, '#e8782c', .08).cut(-.7, .7, 0, .2, .2, .22, WHITE, .065); },
    tanuki(m) { ears(walk(m, { body: '#8b7355', chest: '#efe2c8', muzzle: '#efe2c8', foot: '#4a3b30' }), '#4a3b30', '#8b7355', .16, .14, .22); both(z => m.cut(.72, .855, .175 * z, .04, .17, .2, '#5a493b', .035).cut(.738, .87, .16 * z, .04, .11, .08, INK, .015)); m.cut(.52, 1.05, 0, .26, .045, .2, '#5fae46', .018).cut(-.48, .52, 0, .28, .24, .26, '#6b563f', .08).cut(-.62, .52, 0, .12, .2, .22, '#4a3b30', .05); },
    saru(m) { walk(m, { body: '#9a6b45', muzzle: '#f0b9a0', nose: '#a85f55', foot: '#7d5436' }); both(z => m.cut(.48, .84, .33 * z, .12, .19, .12, '#f0b9a0', .045).cut(.725, .88, .125 * z, .03, .2, .19, '#f0b9a0', .035).cut(.742, .88, .13 * z, .03, .11, .08, INK, .015)); m.cut(-.48, .62, 0, .12, .4, .1, '#7d5436', .035).cut(-.43, .5, 0, .06, .16, .24, '#e88f86', .025); },
    buta(m) { ears(walk(m, { body: '#f3a9b2', foot: '#e08c98' }), '#e08c98', '#f3a9b2', .17, .15); m.cut(.77, .73, 0, .15, .19, .27, '#e7818f', .05); both(z => m.cut(.85, .73, .06 * z, .02, .08, .05, '#9c4456', .01)); m.cut(-.45, .56, 0, .09, .11, .11, '#e08c98', .03); },
    ushi(m) { walk(m, { body: WHITE, foot: '#2f2c33' }); m.cut(.76, .69, 0, .18, .23, .42, '#f2b5a7', .06).cut(.45, .98, .17, .38, .16, .24, '#2f2c33', .05).cut(-.2, .6, -.12, .3, .18, .32, '#2f2c33', .05).cut(.1, .6, .14, .28, .18, .3, '#2f2c33', .05); shine(m, .757, .895, .15); both(z => m.cut(.855, .71, .09 * z, .02, .06, .06, '#8f4f4a', .01).cut(.46, .93, .36 * z, .1, .11, .2, z < 0 ? WHITE : '#2f2c33', .035).cut(.44, 1.1, .17 * z, .09, .17, .09, '#e6d7a8', .03)); m.cut(-.45, .5, 0, .06, .32, .07, WHITE, .02).cut(-.45, .33, 0, .09, .1, .1, '#2f2c33', .03); },
    hitsuji(m) { const w = '#fbf7ee', f = '#d8b89a'; for (const x of [-.25, .22]) both(z => m.cut(x, .14, .165 * z, .2, .3, .2, '#6b5a50', .045)); m.cut(-.04, .52, 0, .9, .56, .7, w, .16).cut(.52, .8, 0, .42, .42, .46, f, .09).cut(.44, 1.02, 0, .44, .24, .54, w, .09); both(z => m.cut(.46, .84, .32 * z, .12, .11, .2, f, .035).cut(.735, .84, .13 * z, .035, .11, .08, INK, .015)); m.cut(.735, .71, 0, .03, .05, .1, '#8f5f52', .012); },
    niwatori(m) { both(z => m.cut(.02, .12, .12 * z, .11, .24, .11, '#f2ab2e', .025).cut(.08, .03, .12 * z, .22, .06, .15, '#f2ab2e', .02)); m.cut(-.04, .44, 0, .62, .44, .5, '#ffffff', .12).cut(-.36, .66, 0, .18, .34, .28, '#e9e4da', .06).cut(.22, .76, 0, .32, .5, .34, '#ffffff', .09).cut(.43, .84, 0, .16, .1, .13, '#f2ab2e', .025).cut(.39, .71, 0, .07, .13, .09, '#de3e3e', .025); for (const [x, h] of [[.32, .14], [.21, .2], [.1, .14]]) m.cut(x, 1.03 + h / 4, 0, .11, h, .09, '#de3e3e', .025); both(z => m.cut(.27, .87, .168 * z, .08, .09, .03, INK, .012).cut(.382, .9, .1 * z, .025, .08, .055, INK, .01).cut(-.06, .46, .26 * z, .36, .24, .07, '#e9e4da', .025)); },
    kaeru(m) { const g = '#3f9d3a', d = '#358a32'; m.cut(-.04, .24, 0, .62, .34, .54, g, .11).cut(.26, .38, 0, .44, .34, .62, g, .1).cut(.485, .31, 0, .02, .03, .4, '#1f5a24', .008).cut(.45, .22, 0, .08, .16, .4, '#e9f2c4', .03); both(z => m.cut(.3, .6, .2 * z, .18, .17, .17, g, .05).cut(.395, .61, .2 * z, .03, .11, .1, INK, .015).cut(-.2, .16, .34 * z, .38, .24, .18, d, .06).cut(-.02, .05, .4 * z, .26, .09, .16, d, .03).cut(.3, .1, .32 * z, .13, .2, .13, d, .035).cut(.37, .04, .35 * z, .2, .07, .17, d, .025)); },
    kame(m) { m.cut(-.06, .28, 0, .74, .34, .7, '#6f7f34', .13).cut(-.06, .47, 0, .5, .14, .46, '#8c9c42', .06).cut(-.06, .16, 0, .8, .1, .76, '#d9c27a', .04).cut(.43, .34, 0, .3, .3, .32, '#9cc05a', .085); both(z => m.cut(.57, .4, .09 * z, .03, .09, .07, INK, .014).cut(.24, .08, .37 * z, .25, .17, .23, '#9cc05a', .05).cut(-.34, .08, .35 * z, .25, .17, .23, '#9cc05a', .05)); m.cut(-.49, .14, 0, .12, .08, .1, '#9cc05a', .025); },
    shika(m) { const b = '#b9773f'; ears(walk(m, { body: b, chest: WHITE, muzzle: '#f1d9b8', foot: '#8a5630', long: .36 }), b, '#f1d9b8', .13, .17, .28, .44, 1.04); both(z => m.cut(.44, 1.28, .13 * z, .07, .34, .07, '#e2cfa4', .022).cut(.44, 1.36, .22 * z, .07, .07, .17, '#e2cfa4', .022).cut(.52, 1.24, .13 * z, .17, .06, .06, '#e2cfa4', .018)); for (const [x, z] of [[-.24, .13], [-.08, -.1], [-.28, -.12], [.06, .12]]) m.cut(x, .775, z, .08, .025, .08, WHITE, .008); m.cut(-.44, .62, 0, .08, .15, .13, WHITE, .03); },
  };

  // ---- 木と草 ----
  const trunk = (m, h, w = .24) => m.cut(0, h / 2, 0, w, h, w, '#7a5236', .05);
  const PLANTS = {
    maruki(m) { trunk(m, .7).cut(0, .96, 0, 1.24, .74, 1.2, '#2f8f3c', .16).cut(.03, 1.42, -.02, .8, .36, .78, '#3fa648', .11); },      // 葉は3段まで
    ringo(m) { trunk(m, .7).cut(0, .98, 0, 1.18, .76, 1.18, '#4c9f35', .22).cut(-.05, 1.4, .03, .78, .36, .8, '#5eb440', .14); for (const [x, y, z] of [[.5, 1.12, .4], [-.42, 1.28, .5], [.12, 1.58, .3], [-.3, 1.52, -.2], [.42, 1.36, -.2], [.05, 1.1, .6]]) m.cut(x, y, z, .17, .17, .17, '#e0483c', .05); },
    sugi(m) { trunk(m, .5, .22); [[1.16, .58, .5, '#1f6f45'], [.82, 1.02, .46, '#2c8752'], [.46, 1.42, .4, '#45a568']].forEach(([w, y, h, c]) => m.cut(0, y, 0, w, h, w, c, .09)); },
    sakura(m) { trunk(m, .72, .22).cut(0, 1, 0, 1.22, .74, 1.14, '#f2a7c0', .22).cut(.1, 1.4, .06, .8, .36, .76, '#f9c4d5', .14); for (const [x, y, z, c] of [[.4, 1.34, .4, 0], [-.1, 1.36, .52, 1], [.2, 1.59, .2, 1], [-.12, 1.58, -.14, 0], [.5, 1.34, -.2, 1], [.36, 1.58, -.12, 0], [-.44, 1.35, .1, 0], [-.4, 1.35, -.3, 1], [.14, 1.12, .58, 0]]) m.cut(x, y, z, .13, .08, .13, c ? '#ffffff' : '#e8769f', .025); },
    take(m) { for (const [x, z, h] of [[-.2, .12, 1.5], [.18, .2, 1.2], [.06, -.22, 1.75]]) { for (let k = 0; k < 3; k++) m.cut(x, h * (k + .5) / 3, z, .13, h / 3 - .03, .13, '#7dbb4b', .035); m.cut(x + .1, h, z + .06, .44, .09, .2, '#4f9a37', .03).cut(x - .06, h + .08, z - .02, .2, .08, .38, '#6dbb4e', .03); } },
    shigemi(m) { m.cut(0, .24, 0, .74, .48, .66, '#2f8f3c', .14).cut(.24, .3, .14, .42, .4, .42, '#3fa648', .12).cut(-.22, .36, -.06, .4, .4, .44, '#379a42', .12); },
    tsutsuji(m) { m.cut(0, .22, 0, .8, .46, .7, '#2c8238', .14).cut(-.05, .42, 0, .52, .22, .46, '#37933f', .08); for (const [x, y, z] of [[.26, .46, .2], [-.28, .47, .22], [0, .56, .1], [.2, .56, -.12], [-.22, .56, -.1], [.36, .34, -.02], [-.02, .36, .36]]) m.cut(x, y, z, .15, .12, .15, '#e8488c', .04); },
    hana(m) { for (const [x, z, c] of [[-.22, .14, '#ffffff'], [.16, .22, '#ffd84a'], [.04, -.2, '#ff8fb0'], [.3, -.08, '#ffffff']]) { m.cut(x, .1, z, .05, .2, .05, '#2f8f3c', .01).cut(x, .22, z, .19, .07, .19, c, .025).cut(x, .265, z, .07, .05, .07, c === '#ffd84a' ? '#e58a2a' : '#ffc02e', .015); } },
    ishi(m) { m.cut(0, .16, 0, .56, .34, .48, '#a9b0b3', .11).cut(.3, .1, .2, .28, .2, .26, '#969ea2', .07); },
    kirikabu(m) { m.cut(0, .16, 0, .5, .32, .5, '#8a5f3e', .1).cut(0, .325, 0, .38, .03, .38, '#e2b985', .012).cut(0, .345, 0, .18, .02, .18, '#c9965f', .008).cut(.3, .06, .14, .2, .12, .16, '#7a5236', .04); },
    // 木の床の面では、はち植えにする
    bonsai(m) { m.cut(0, .13, 0, .74, .24, .52, '#3f5f8f', .05).cut(0, .25, 0, .62, .04, .42, '#5b4030', .01).cut(-.05, .42, 0, .15, .4, .15, '#6b4630', .04).cut(.1, .6, 0, .34, .13, .13, '#6b4630', .04).cut(.3, .68, .04, .5, .2, .44, '#2a7a44', .07).cut(-.2, .84, 0, .56, .24, .5, '#33884c', .08).cut(-.06, 1.04, -.02, .34, .18, .32, '#419a59', .06); },
    hachi(m) { m.cut(0, .14, 0, .46, .28, .46, '#c56a43', .06).cut(0, .27, 0, .54, .08, .54, '#d67b52', .025).cut(0, .46, 0, .56, .36, .54, '#2f8f3c', .11); for (const [x, y, z] of [[.18, .62, .16], [-.18, .63, .14], [0, .66, -.08], [.2, .6, -.16], [.02, .5, .28]]) m.cut(x, y, z, .15, .12, .15, '#e8488c', .04); },
    takebachi(m) { m.cut(0, .15, 0, .5, .3, .5, '#4a4d58', .06); for (const [x, z, h] of [[-.1, .08, 1.05], [.12, .02, .85], [0, -.12, 1.25]]) m.cut(x, .3 + h / 2, z, .1, h, .1, '#7dbb4b', .03).cut(x + .1, .3 + h, z + .05, .34, .08, .18, '#4f9a37', .025).cut(x - .08, .2 + h, z - .06, .28, .08, .17, '#5fae46', .025); },
  };
  const TREES = ['maruki', 'sugi', 'ringo', 'maruki', 'sakura', 'sugi', 'take'], BUSHES = ['shigemi', 'tsutsuji', 'shigemi'], SMALL = ['hana', 'hana', 'ishi'], POTS = ['bonsai', 'hachi', 'takebachi'];

  // 四つ足の動物の頭（前のほうの高い所にある部品）を、まとめて少し胴体に寄せる
  const BACK = .07, near = m => {
    const pull = (x, y) => x > .42 && y > .64 ? x - BACK : x, w = { cut: (x, y, ...a) => (m.cut(pull(x, y), y, ...a), w), box: (x, y, ...a) => (m.box(pull(x, y), y, ...a), w) };
    return w;
  };
  const build = make => Object.fromEntries([...Object.entries(MAKE), ...Object.entries(PLANTS)].map(([k, f]) => { const m = make(); f(MAKE[k] && k !== 'niwatori' ? near(m) : m); return ['d_' + k, m.build()]; }));

  // 全体の大きさ。置き場所もこれに合わせて選びなおす
  const SIZE = 2;
  // だいたいの半径と高さ（SIZE をかける前）
  const span = k => k === 'sumo' ? [.52, 1.45] : MAKE[k] ? [{ niwatori: .5, kaeru: .5, kame: .58 }[k] || .66, k === 'usagi' || k === 'shika' ? 1.45 : 1.15] : { take: [.5, 1.9], shigemi: [.45, .56], tsutsuji: [.45, .62], hana: [.4, .3], ishi: [.58, .4], kirikabu: [.4, .35], bonsai: [.55, 1.15], hachi: [.36, .72], takebachi: [.4, 1.6] }[k] || [.67, 1.65];

  // 飾りの場所を決める。同じステージはいつも同じ並びになる。戻り値: { k 種類, x, y 中心, yaw, s 大きさ, animal, t ずれ }
  function place(st, seed, W, H) {
    if (st.theme === 'hall') return [];
    let r = (seed + 1) * 7919 % 2147483647; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; rnd(); rnd();
    const high = (x, y) => x < 0 || y < 0 || x >= W || y >= H || st.look[y * W + x] === '#';
    const spots = [], out = []; let area = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < 16; x++) if (high(x, y) && !(x < 4 && y > 5)) area++;
    for (let y = .5; y < H; y += .5) for (let x = .5; x < 16; x += .5) spots.push({ x, y, o: rnd() });
    spots.sort((a, b) => a.o - b.o);
    // 見える範囲（奥へかぶさる分）と、右手前へ落ちる影が、全部高い地面の上におさまるか
    const fits = (x, y, R, h) => {
      const far = (v, c) => c + (v - c) * (1 + h * .7 / 40);                        // 背の高い物は、画面の外側へ広がって見える
      const x0 = Math.min(x - R, far(x - R, 10)), x1 = Math.max(x + R, far(x + R, 10)), y0 = y - R - h * .2, y1 = Math.max(y + R, far(y + R, 5));
      if (x1 > (y1 > 5 ? 16.8 : 17) || (x0 < 3.9 && y1 > 6)) return false;                          // 右はしと左下は文字が出る
      for (let j = Math.floor(y0); j <= Math.floor(y1 + h * .15); j++) for (let i = Math.floor(x0); i <= Math.floor(x1 + h * .28); i++) if (!high(i, j)) return false;
      return true;
    };
    const put = (k, s, yaw, animal, inside) => {
      const [R, h] = span(k).map(v => v * s), mid = y => y - h * .1;
      const c = spots.find(c => (!inside || (c.x - R > .5 && c.y - R - h * .2 > .1 && c.y + R < 10)) && fits(c.x, c.y, R, h)
        && out.every(o => Math.hypot(o.x - c.x, o.mid - mid(c.y)) >= (o.R + R) * (o.animal && animal ? 1.6 : 1.02)));
      if (c) out.push({ k, x: c.x, y: c.y, s, yaw: typeof yaw === 'function' ? yaw(c) : yaw, animal: !!animal, t: rnd() * 9, R, h, mid: mid(c.y) });
      return !!c;
    };
    const wood = st.theme === 'wood', pick = a => a[Math.floor(rnd() * a.length)];
    // 動物。1面に1〜2匹で、15種類がまんべんなく出るように番号からえらぶ
    // 向きは、だいたい画面の中央を向くものと、好きなほうを向くものが半々
    // 背中しか見えないと何か分かりにくいので、真上から左右40度以内は向かない（入ったら、近いほうの横へずらす）
    const face = c => {
      const yaw = rnd() < .5 ? Math.atan2(c.y - 5, 10 - c.x) + (rnd() - .5) * .9 : rnd() * Math.PI * 2, up = Math.PI / 2, limit = 40 * Math.PI / 180;
      const off = Math.atan2(Math.sin(yaw - up), Math.cos(yaw - up));
      return up + (Math.abs(off) < limit ? (off < 0 ? -1 : 1) * (limit + .05 + rnd() * .5) : off);
    };
    // 板の間は動物のかわりに、まわしの色がちがうお相撲さんを1〜2人。大きさはプレイヤーと同じ
    const n = area < (wood ? 24 : 45) ? 1 : 2;
    if (wood) for (let i = 0; i < n; i++) { if (put('sumo', 1.16, face, true, true)) out[out.length - 1].belt = (seed + i * 2) % 4; }
    else for (let i = 0; i < n; i++) for (let j = 0; j < (i ? 1 : 15) && !put(ANIMALS[(seed * 7 + i * 4 + j) % 15], .574 * SIZE, face, true, true); j++);   // せまくて入らないときは、次の動物をためす
    const some = (count, list, s, yaw) => { for (let i = 0; i < Math.round(count); i++) put(pick(list), s() * SIZE, yaw()); };
    if (wood) some(area < 24 ? 0 : 1, POTS, () => .9, () => 0);
    else {
      // ステージが見やすいように、草木は少なめ
      some(area * .015, TREES, () => .92 + rnd() * .16, () => rnd() < .5 ? .15 : -.2);
      some(Math.max(1, area * .015), BUSHES, () => .85 + rnd() * .2, () => (rnd() - .5) * .8);
      some(area * .014, SMALL, () => .9, () => rnd() * 1.5);
    }
    return out;
  }
  return { SIZE, ANIMALS, PLANTS: Object.keys(PLANTS), build, place };
})();
if (typeof module !== 'undefined') module.exports = Decor;
