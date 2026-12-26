// BGM。どちらもこのゲームのためのオリジナル曲（4拍子、32小節でくり返し）。SONGS に足せば曲を増やせる
// 音のファイルは持たず、下の楽譜を8ビット風の音源（矩形波2つ・三角波・ノイズ）で演奏する
// 遊ぶときに1周ぶんをメモリーの中で演奏しておき、それをループで流す。遊んでいるあいだの負担はほとんどない
'use strict';
const BGM = (() => {
  const BPM = 132, RATE = 32000, VOL = .42, CUT = 1100;       // VOL で全体の大きさを変える
  const E8 = 30 / BPM, BAR = E8 * 8, TAIL = 2;

  // 曲。「音:長さ」（長さは8分音符いくつ分か。- は休み）、1行が1小節
  // 長さは 2 と 1 だけ。音をのばさず、区切りでもすぐ次へ進む
  const HEAD = ['A5:2 C6:1 A5:1 F5:2 A5:2', 'G5:2 E5:1 F5:1 G5:2 C5:2', 'F5:2 A5:1 F5:1 D5:2 F5:2', 'E5:2 C5:1 D5:1 E5:2 A5:2', 'Bb5:2 D6:1 Bb5:1 A5:2 G5:2', 'A5:2 C6:1 A5:1 F5:2 C5:2'];
  const LAST = ['Bb5:1 A5:1 G5:2 E5:2 G5:2', 'F5:2 A5:1 G5:1 F5:2 -:2'], WALK = 'F C Dm Am Bb F ';
  const SANPO = [      // カバのおさんぽ（ヘ長調）
    { lead: 'pulse25', bars: [...HEAD, 'D5:2 G5:1 Bb5:1 A5:2 G5:2', 'E5:2 G5:1 E5:1 C5:2 E5:2'], chords: WALK + 'Gm C' },
    { lead: 'pulse25', arp: true, bars: [...HEAD, ...LAST], chords: WALK + 'Gm/C F' },
    { lead: 'pulse50', bars: ['D6:2 Bb5:1 C6:1 D6:2 Bb5:2', 'C6:2 A5:1 Bb5:1 C6:2 A5:2', 'Bb5:2 G5:1 A5:1 Bb5:2 G5:2', 'A5:2 F5:1 G5:1 A5:2 F5:2', 'Bb5:2 D6:1 C6:1 Bb5:2 F5:2', 'A5:2 C6:1 Bb5:1 A5:2 E5:2', 'G5:2 Bb5:1 A5:1 G5:2 D5:2', 'E5:2 F5:1 G5:1 Bb5:2 G5:2'], chords: 'Bb F Gm Dm Bb Am Gm C' },
    { lead: 'pulse25', arp: true, bars: [...HEAD, ...LAST], chords: WALK + 'Gm/C F' },
  ];
  // どひょうびより。琴や三味線の古い曲で使う都節の音階（レ ミ♭ ソ ラ シ♭）だけで書く。琴、横笛、琴の順。はねない
  const KOTO = ['A4:1 Bb4:1 D5:2 Eb5:1 D5:1 Bb4:2', 'A4:1 Bb4:1 D5:1 Bb4:1 A4:2 -:2', 'D5:1 Eb5:1 G5:2 A5:1 G5:1 Eb5:2', 'D5:1 Eb5:1 D5:1 Bb4:1 A4:2 -:2', 'A5:2 A5:1 Bb5:1 A5:1 G5:1 Eb5:2', 'G5:2 G5:1 A5:1 G5:1 Eb5:1 D5:2'];
  const DOHYO = [
    { lead: 'koto', wa: true, bars: [...KOTO, 'Eb5:1 D5:1 Bb4:2 D5:1 Bb4:1 A4:2', 'Bb4:1 D5:1 Eb5:1 Bb4:1 D5:2 -:2'], chords: 'Do Do Go Do Do Go Go Do' },
    { lead: 'koto', wa: true, bars: [...KOTO, 'Eb5:1 G5:1 A5:2 G5:1 Eb5:1 D5:2', 'Bb4:1 A4:1 Bb4:1 Eb5:1 D5:2 -:2'], chords: 'Do Do Go Do Do Go Go Do' },
    { lead: 'pulse50', wa: true, bars: ['D6:1 D6:1 Bb5:1 D6:1 A5:2 A5:2', 'Bb5:1 A5:1 G5:1 Eb5:1 D5:2 -:2', 'D5:1 Eb5:1 G5:1 A5:1 Bb5:2 A5:2', 'G5:1 A5:1 G5:1 Eb5:1 D5:2 -:2', 'D6:2 D6:1 Eb6:1 D6:1 Bb5:1 A5:2', 'Bb5:2 Bb5:1 D6:1 Bb5:1 A5:1 G5:2', 'A5:1 Bb5:1 A5:1 G5:1 Eb5:1 G5:1 Eb5:1 D5:1', 'Eb5:1 D5:1 Bb4:1 A4:1 Bb4:2 D5:2'], chords: 'Do Do Go Do Do Go Do Do' },
    { lead: 'koto', wa: true, bars: [...KOTO, 'Eb5:1 G5:1 A5:2 G5:1 Eb5:1 D5:2', 'Bb4:1 A4:1 Bb4:1 Eb5:1 D5:2 -:2'], chords: 'Do Do Go Do Do Go Go Do' },
  ];
  // はれのちカバ（ハ長調）。南の島のような「タッカタッカタン」のリズム。こだまを付けず、音を少なめにした軽い8ビット風
  const HARE1 = ['G4:1 C5:1 E5:1 G5:2 E5:1 C5:2', 'A5:2 G5:1 A5:2 F5:1 C5:2', 'G5:1 G5:1 E5:1 G5:2 E5:1 C5:2', 'D5:2 E5:1 D5:2 B4:1 G4:2', 'G4:1 C5:1 E5:1 G5:2 E5:1 C5:2', 'A5:2 B5:1 C6:2 A5:1 F5:2'];
  const HARE_LAST = ['G5:1 F5:1 D5:1 F5:2 D5:1 B4:2', 'C5:2 E5:1 G5:2 E5:1 C5:2'];
  const HARE = [
    { lead: 'pulse25', sun: true, bars: [...HARE1, 'F5:2 E5:1 F5:2 D5:1 A4:2', 'B4:1 D5:1 G5:1 D5:2 B4:1 G4:2'], chords: 'C F C G C F Dm G' },
    { lead: 'pulse25', sun: true, bars: [...HARE1, ...HARE_LAST], chords: 'C F C G C F G C' },
    { lead: 'pulse50', sun: true, bars: ['C6:1 C6:1 A5:1 C6:2 A5:1 F5:2', 'G5:2 E5:1 G5:2 C6:1 G5:2', 'B5:1 B5:1 G5:1 B5:2 G5:1 D5:2', 'A5:2 E5:1 A5:2 C6:1 A5:2', 'A5:1 B5:1 C6:1 A5:2 F5:1 A5:2', 'G5:2 A5:1 G5:2 E5:1 C5:2', 'D5:1 E5:1 F5:1 A5:2 F5:1 D5:2', 'G5:1 A5:1 B5:1 G5:2 F5:1 D5:2'], chords: 'F C G Am F C Dm G' },
    { lead: 'pulse25', sun: true, bars: [...HARE1, ...HARE_LAST], chords: 'C F C G C F G C' },
  ];
  const SONGS = { sanpo: SANPO, dohyo: DOHYO, hare: HARE };      // タイトルとマップ、板の間の面、そのほかの面
  const CHORD = { Do: ['D2', 'A3', 'D4'], Go: ['G2', 'G3', 'D4'], G: ['G2', 'G3', 'B3', 'D4'], F: ['F2', 'A3', 'C4', 'F4'], Dm: ['D2', 'A3', 'D4', 'F4'], Bb: ['Bb2', 'Bb3', 'D4', 'F4'], C: ['C2', 'G3', 'C4', 'E4'], Gm: ['G2', 'Bb3', 'D4', 'G4'], Am: ['A2', 'A3', 'C4', 'E4'] };
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = n => 440 * 2 ** ((SEMI[n[0]] + (n[1] === 'b' ? -1 : 0) + 12 * (+n.slice(-1) + 1) - 69) / 12);

  // 1小節ぶんを音にする（全部いちどに作ると、とても時間がかかる）
  async function renderBar(part, b) {
    const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil((BAR + TAIL) * RATE), RATE);
    const hiss = oc.createBuffer(1, RATE / 4, RATE), h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
    // 全体をこもらせる: CUT より高い響きをなだらかに2回けずる。CUT を下げるほどこもる
    const [out, last] = [0, 1].map(() => { const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = CUT; f.Q.value = -4; return f; }); out.connect(last).connect(oc.destination);
    // やわらかい矩形波: 高い倍音ほど弱める。duty は波の山の幅（.5 はまるい音、.25 は少し細い音）
    const pulse = duty => { const n = 24, im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = Math.sin(Math.PI * k * duty) / k / (1 + (k / 3) ** 2); return oc.createPeriodicWave(im, new Float32Array(n)); };
    const WAVE = { pulse25: pulse(.25), pulse50: pulse(.5) };
    const osc = (t, f, dur, vol, attack, type = 'pulse50', wob = 0, from = 1) => {
      const o = oc.createOscillator(), g = oc.createGain(); if (WAVE[type]) o.setPeriodicWave(WAVE[type]); else o.type = type; o.frequency.value = f; g.gain.value = 0;
      if (from !== 1) { o.frequency.setValueAtTime(f * from, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); }      // 下からすくい上げる・上から落とす
      if (wob) { const l = oc.createOscillator(), d = oc.createGain(); l.frequency.value = 5; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(f * wob, t + .5); l.connect(d).connect(o.frequency); l.start(t); l.stop(t + dur + .1); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
      o.connect(g).connect(out); o.start(t); o.stop(t + dur + .1); return g.gain;
    };
    const pluck = (t, f, dur, vol, type) => osc(t, f, dur, vol, .014, type).exponentialRampToValueAtTime(.0002, t + dur);      // はじく音
    const lead = (t, f, d, type, vol, from) => {      // メロディー。出だしが少し強く、のばすと少しゆれる
      const g = osc(t, f, d, vol * .85, .022, type, .005, from); g.linearRampToValueAtTime(vol * .6, t + .13); g.linearRampToValueAtTime(vol * .45, t + Math.max(.14, d - .05)); g.linearRampToValueAtTime(0, t + d);
    };
    const koto = (t, f, long) => {      // 琴。はじいて消える音。長めの音は、弦を押して少し上げてもどす
      const g = osc(t, f, .6, .24, .008, 'pulse25', 0, long ? 1.06 : 1); g.exponentialRampToValueAtTime(.07, t + .16); g.exponentialRampToValueAtTime(.0002, t + .6); pluck(t, f * 2, .18, .05, 'pulse50');
    };
    const tick = (t, freq, dur, vol) => {
      const s = oc.createBufferSource(), f = oc.createBiquadFilter(), g = oc.createGain(); s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = 0;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0002, t + dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
    };
    const bar = part.bars[b], names = part.chords.split(' ')[b].split('/'), chord = half => CHORD[names[half] || names[0]];
    const at = e => (Math.floor(e / 2) * 2 + (e % 2) * (part.wa || part.sun ? 1 : 1.1)) * E8;      // 裏拍を少し遅らせて、はねさせる
    let e = 0;
    for (const w of bar.split(' ')) { const [n, l] = w.split(':'); if (n !== '-') { const d = at(e + +l) - at(e) - .03, v = (part.lead === 'pulse50' ? .11 : .16) * (part.sun ? .85 : 1); if (part.lead === 'koto') koto(at(e), hz(n), l === '2'); else { lead(at(e), hz(n), d, part.lead, v, part.wa && l === '2' ? .9 : 1); if (!part.sun) lead(at(e) + E8 * 1.5, hz(n), d, part.lead, v * .22); } }
      else if (part.wa) ['D6', 'A5', 'Bb5', 'A5'].forEach((m, i) => pluck(at(e) + i * E8 / 2, hz(m), .3, .05, 'pulse25'));      // 休みには合いの手「コロリン」
      e += +l; }
    if (!part.wa && !part.sun) for (let q = 0; q < 4; q++) {
      const c = chord(q >> 1), t = at(q * 2);
      if (q % 2 === 0) { const f = hz(c[0]) * (q && names.length < 2 ? 1.5 : 1), g = osc(t, f, .42, .16, .012, 'triangle'); g.setValueAtTime(.16, t + .3); g.linearRampToValueAtTime(0, t + .42); }      // 三角波のベース
      else c.slice(1).forEach((n, i) => pluck(t + i * .045, hz(n), .2, .055, 'pulse50'));      // 和音は1音ずつ素早く
      tick(at(q * 2 + 1), 3000, .04, .04); if (q % 2) tick(t, 1200, .07, .07);      // ノイズのリズム
    }
    if (part.wa) {
      const [low, ...top] = chord(0), don = (e, v) => osc(at(e), 66, .28, v, .006, 'sine', 0, 2).exponentialRampToValueAtTime(.0002, at(e) + .28);
      [[0, 1], [4, 1.5]].forEach(([e, m]) => pluck(at(e), hz(low) * m, .4, .14, 'triangle'));                                  // 低い弦
      [2, 3, 6].forEach(e => top.forEach(n => pluck(at(e), hz(n), .16, .06, 'pulse25')));                                       // 三味線「チャン チャカ」
      (b % 2 ? [[0, 1], [3, .6], [4, 1]] : [[0, 1], [4, 1], [5, .6]]).forEach(([e, v]) => don(e, .26 * v));                       // 太鼓「ドン ドドン」
      (b % 2 ? [6, 6.5, 7] : [2, 6]).forEach(e => { pluck(e * E8, 900, .05, .1, 'triangle'); });                                 // ふちを打つ「カッ カカカ」
    }
    if (part.sun) {
      const c = chord(0);
      [[0, 1], [3, 1.5], [6, 2]].forEach(([e, m]) => { const t = at(e), g = osc(t, hz(c[0]) * m, .28, .1, .012, 'triangle'); g.setValueAtTime(.1, t + .2); g.linearRampToValueAtTime(0, t + .28); });      // 三角波のはずむベース
      [2, 5].forEach(e => c.slice(1).forEach((n, i) => pluck(at(e) + i * .04, hz(n), .11, .03, 'pulse50')));      // 和音は1音ずつ素早く「タララ」
      [2, 6].forEach(e => tick(at(e), 1400, .05, .04));                                                           // ノイズのリズム
    }
    if (part.arp) for (let i = 0; i < 4; i++) pluck(at(i * 2 + 1), hz(chord(i >> 1)[1 + i % 3]) * 2, .22, .03, 'pulse25');      // 2回目は高い合いの手が入る
    return (await oc.startRendering()).getChannelData(0);
  }
  async function render(name = 'sanpo') {
    const SONG = SONGS[name];
    const n = Math.round(SONG.length * 8 * BAR * RATE), out = new Float32Array(n);
    for (let k = 0; k < SONG.length * 8; k++) {
      const d = await renderBar(SONG[k >> 3], k % 8), from = Math.round(k * BAR * RATE);
      for (let i = 0; i < d.length; i++) out[(from + i) % n] += d[i];      // 最後の余韻は頭に重なるので、つなぎ目がない
    }
    return out;
  }

  let gain = null, off = false, want = 'sanpo', now = null, box = null;      // now = 流れている曲 { name, src, vol }
  const made = {};                         // できあがった曲（1回作れば使いまわす）
  const level = (ac, v, sec) => { const g = gain.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, sec); };
  const make = name => made[name] = made[name] || render(name).then(d => { const b = box.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); return b; });
  function change() {                      // want の曲へ、なめらかに入れかえる
    const name = want;
    make(name).then(buf => {
      if (name !== want || (now && now.name === name)) return;      // 用意しているあいだに、また変わった
      const t = box.currentTime, src = box.createBufferSource(), vol = box.createGain(), old = now;
      src.buffer = buf; src.loop = true; vol.gain.value = 0; vol.gain.setValueAtTime(0, t); vol.gain.linearRampToValueAtTime(1, t + .4); src.connect(vol).connect(gain); src.start();
      if (old) { old.vol.gain.cancelScheduledValues(t); old.vol.gain.setTargetAtTime(0, t, .12); old.src.stop(t + 1); }
      now = { name, src, vol };
      Object.keys(SONGS).forEach(n => make(n).catch(() => {}));      // ほかの曲も先に作っておく
    }).catch(() => { /* 曲なしで続ける */ });
  }
  return {
    render, RATE,
    start(ac) {                            // 何回呼んでもよい。最初の1回だけ用意して流しはじめる
      if (box) return; box = ac;
      gain = ac.createGain(); gain.gain.value = off ? 0 : VOL; gain.connect(ac.destination); change();
    },
    play(name) { if (name !== want) { want = name; if (box) change(); } },      // 毎フレーム呼んでもよい
    get playing() { return now && now.name; },
    mute(ac, on) { off = on; if (gain) level(ac, on ? 0 : VOL, .05); },
    duck(ac, sec) { if (gain && !off) { level(ac, VOL * .2, .05); gain.gain.setTargetAtTime(VOL, ac.currentTime + sec, .4); } },      // クリアの音のあいだ小さくする
  };
})();
