// 使い方: node tools/check.js  … 全ステージが解けるか確認する
'use strict';
const { solve, replay } = require('./solver.js'), { STAGES } = require('../js/stages.js');
let bad = 0;
const check = name => (s, i) => {
  try {
    let r = solve(s, 200000); if (r.fail === 'limit') r = solve(s, 1500000, 2);
    if (r.fail) throw new Error(r.fail === 'limit' ? '広すぎて調べきれない' : '解けない');
    const q = replay(s, r.ops);
    if (q.steps < s.min) throw new Error(`min ${s.min} より短い ${q.steps} 歩で解けた`);
    console.log(`${name} ${i + 1}（${s.id}）: OK  押す ${q.push} 回・壊す ${q.smash} 回・交代 ${q.turns - 1} 回（一例 ${q.steps} 歩）`);
  } catch (e) { bad++; console.log(`${name} ${i + 1}: NG  ${e.message}`); }
};
STAGES.forEach(check('ステージ'));
if (new Set(STAGES.map(s => s.id)).size !== STAGES.length) { bad++; console.log('NG  id が重なっている'); }
process.exit(bad ? 1 : 0);
