// 3D の描画（WebGL2）。ライブラリは使っていない
'use strict';
const Scene = (() => {
  const { W, H } = Rules;
  const WATER = -1, HIGH = 2, BLOCK = 1.2, PANEL = 0.12;
  const L_PLAIN = 0, L_GRASS = 1, L_WATER = 2, L_ROCK = 3, L_WOOD = 4, L_BRICK = 5, L_POST = 6, L_PLANK = 7, L_BOARD = 8, L_ROOF = 9, L_RING = 10, UNLIT = 20;
  const TILE = { [L_GRASS]: 5, [L_WATER]: 8, [L_ROCK]: 3, [L_BRICK]: 2, [L_POST]: 1, [L_PLANK]: 2, [L_BOARD]: 2, [L_PLAIN]: 1 };   // もよう 1 枚が何マスぶんか

  // ---- 行列（列優先） ----
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const T = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const S = (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  const RX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const RY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const RZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const chain = (...m) => m.reduce(mul);
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function look(eye, at, up) {
    const z = norm(eye.map((v, i) => v - at[i])), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  }
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
  const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  // ---- 形を組み立てる ----
  class Mesh {
    constructor() { this.v = []; }
    tri(ps, n, uvs, col, layer) { ps.forEach((p, i) => { const m = n.length === 3 && typeof n[0] === 'number' ? n : n[i]; this.v.push(...p, ...m, ...(uvs ? uvs[i] : [0, 0]), ...col, layer); }); }
    quad(a, b, c, d, n, uv, col, layer) { this.tri([a, b, c], n, uv && [uv[0], uv[1], uv[2]], col, layer); this.tri([a, c, d], n, uv && [uv[0], uv[2], uv[3]], col, layer); return this; }
    box(cx, cy, cz, sx, sy, sz, color, layer = L_PLAIN) {
      const c = rgb(color), x = sx / 2, y = sy / 2, z = sz / 2, uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      const p = (i, j, k) => [cx + i * x, cy + j * y, cz + k * z];
      this.quad(p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1), [0, 1, 0], uv, c, layer);
      this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), [0, -1, 0], uv, c, layer);
      this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, -1, 1), p(-1, -1, 1), [0, 0, 1], uv, c, layer);
      this.quad(p(-1, 1, -1), p(1, 1, -1), p(1, -1, -1), p(-1, -1, -1), [0, 0, -1], uv, c, layer);
      this.quad(p(1, 1, -1), p(1, 1, 1), p(1, -1, 1), p(1, -1, -1), [1, 0, 0], uv, c, layer);
      this.quad(p(-1, 1, -1), p(-1, 1, 1), p(-1, -1, 1), p(-1, -1, -1), [-1, 0, 0], uv, c, layer);
      return this;
    }
    // 輪切りをつないだ、面のはっきりした多角形の立体。axis = 'y'（下から上）か 'x'（うしろから前）
    // rings: [軸の位置, 中心, 中心, 半径, 半径]  axis y なら x と z、axis x なら y と z。color は 色 か (輪, 角度の番号) => 色
    loft(axis, rings, seg, color, ox = 0, oy = 0, oz = 0) {
      const pick = typeof color === 'function' ? color : () => color;
      const at = ([t, a, b, ra, rb], k) => { const g = (k + .5) / seg * Math.PI * 2, u = a + Math.cos(g) * ra, v = b + Math.sin(g) * rb; return axis === 'y' ? [ox + u, oy + t, oz + v] : [ox + t, oy + u, oz + v]; };
      const mid = ([t, a, b]) => axis === 'y' ? [ox + a, oy + t, oz + b] : [ox + t, oy + a, oz + b];
      const face = (ps, inner, col) => {
        const n = cross(ps[1].map((v, i) => v - ps[0][i]), ps[2].map((v, i) => v - ps[0][i])); if (Math.hypot(...n) < 1e-9) return;
        const m = norm(n), c = [0, 1, 2].map(i => (ps[0][i] + ps[1][i] + ps[2][i]) / 3 - inner[i]);
        this.tri(ps, dot(m, c) < 0 ? m.map(v => -v) : m, null, rgb(col), L_PLAIN);
      };
      for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < seg; k++) {
        const A = at(rings[r], k), B = at(rings[r], k + 1), C = at(rings[r + 1], k + 1), D = at(rings[r + 1], k), q = mid(rings[r]).map((v, i) => (v + mid(rings[r + 1])[i]) / 2), c = pick(r, k);
        face([A, B, C], q, c); face([A, C, D], q, c);
      }
      const q = mid(rings[0]).map((v, i) => (v + mid(rings[rings.length - 1])[i]) / 2);
      [[0, 0], [rings.length - 1, rings.length - 2]].forEach(([e, r]) => { for (let k = 0; k < seg; k++) face([mid(rings[e]), at(rings[e], k), at(rings[e], k + 1)], q, pick(r, k)); });
      return this;
    }
    build() {
      const vao = gl.createVertexArray(), b = gl.createBuffer(), st = 12 * 4;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.v), gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 3, 32], [4, 1, 44]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); });
      return { vao, b, n: this.v.length / 12 };
    }
  }

  // ---- もよう ----
  async function textures() {
    const N = 512, make = f => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); f(g); return g.getImageData(0, 0, N, N).data; };
    const load = async k => { const i = new Image(); await new Promise((ok, ng) => { i.onload = ok; i.onerror = ng; i.src = TEX[k]; }); return make(g => { g.imageSmoothingEnabled = false; g.drawImage(i, 0, 0, N, N); }); };
    let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const fill = (g, c, x = 0, y = 0, w = N, h = N) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const plain = make(g => fill(g, '#fff'));
    const water = make(g => {
      fill(g, '#38a5f1');
      for (let i = 0; i < 46; i++) { const x = Math.floor(r() * 62) * 8, y = Math.floor(r() * 62) * 8, k = r(); fill(g, k < .72 ? '#46c0f8' : '#3f83e2', x, y, 9, 9); }
      for (let i = 0; i < 5; i++) { const y = Math.floor(r() * 62) * 8; let x = Math.floor(r() * 44) * 8; for (let k = 0; k < 5; k++) { const w = 8 + Math.floor(r() * 3) * 6; fill(g, '#45c6f8', x, y, w, 8); if (k === 2) fill(g, '#e2f6ff', x, y, 8, 8); x += w + 6; } }
    });
    const wood = make(g => {
      for (let i = 0; i < 5; i++) { fill(g, ['#76543f', '#6b4b39', '#7c5943', '#6f4e3b', '#755340'][i], 0, i * N / 5, N, N / 5); fill(g, '#46301f', 0, i * N / 5, N, 9); }
      for (let i = 0; i < 60; i++) fill(g, 'rgba(50,30,20,.28)', r() * N, r() * N, 60 + r() * 160, 3);
    });
    const [grass, rock, brick, post, plank, board, roof, ringT] = await Promise.all(['grass', 'rock', 'brick', 'post', 'plank', 'board', 'roof', 'ring'].map(load));
    const all = [plain, grass, water, rock, wood, brick, post, plank, board, roof, ringT];
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, N, N, all.length);
    all.forEach((d, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer)));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  }

  const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in vec3 c; layout(location=4) in float l;
uniform mat4 vp, m, sm; uniform float time;
out vec3 N, C; out vec2 U; flat out float L; out vec4 Sp;
void main(){ vec4 w=m*vec4(p,1.); N=mat3(m)*n; C=c; U=uv; L=l; if(l>1.5&&l<2.5) U+=vec2(-time*.012,0.); Sp=sm*vec4(w.xyz+normalize(N)*.03,1.); gl_Position=vp*w; }`;
  const FS = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 N, C; in vec2 U; flat in float L; in vec4 Sp;
uniform sampler2DArray tex; uniform sampler2DShadow shadow; uniform vec3 sun; uniform vec4 tint; out vec4 o;
void main(){
  vec3 c=C*tint.rgb;
  if(L>19.) { o=vec4(c,1.); return; }
  vec4 t=texture(tex,vec3(U,L)); if(t.a<.5) discard; c*=t.rgb;
  vec3 q=Sp.xyz*.5+.5; float s=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s+=texture(shadow,vec3(q.xy+vec2(i,j)/2048.,q.z-.0012));
  s/=9.;
  float d=max(dot(normalize(N),sun),0.);
  c*=.68+.38*d*s+.06*normalize(N).z;
  o=vec4(c,1.);
}`;
  const DVS = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 vp, m; void main(){ gl_Position=vp*m*vec4(p,1.); }`;
  const DFS = `#version 300 es
precision mediump float; void main(){}`;

  let gl, prog, dprog, tex, sfb, stex, ter = null, models = {}, list = [], u = {}, du = {};
  function program(v, f) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); return p;
  }

  async function init(canvas) {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return false;
    prog = program(VS, FS); dprog = program(DVS, DFS);
    ['vp', 'm', 'sm', 'time', 'tex', 'shadow', 'sun', 'tint'].forEach(k => { u[k] = gl.getUniformLocation(prog, k); });
    ['vp', 'm'].forEach(k => { du[k] = gl.getUniformLocation(dprog, k); });
    tex = await textures();
    stex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, stex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, sfb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, stex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
    makeModels();
    return true;
  }

  // ---- キャラクターと箱（右向き = +x） ----
  function makeModels() {
    const skin = '#f4a98c', skin2 = '#e58f78', hair = '#272a3a', belt = '#2f7a58', white = '#f3efe6', ink = '#17151c';
    const pu = '#9684c2', pu2 = '#a897d0', pu3 = '#7f6fae', pink = '#e0a5a0', tan = '#d99a8c';
    const M = () => new Mesh();
    // お相撲さん
    const s = M();
    s.loft('y', [[.12, 0, 0, .2, .26], [.24, 0, 0, .3, .33], [.4, .05, 0, .37, .375], [.56, .05, 0, .36, .38], [.7, .02, 0, .3, .37], [.83, -.03, 0, .21, .31], [.92, -.02, 0, .11, .13]], 10, skin);
    s.loft('y', [[-.07, 0, 0, .06, .08], [0, 0, 0, .1, .13], [.07, 0, 0, .06, .09]], 6, skin2, .245, .7, .13).loft('y', [[-.07, 0, 0, .06, .08], [0, 0, 0, .1, .13], [.07, 0, 0, .06, .09]], 6, skin2, .245, .7, -.13);
    s.loft('y', [[.2, .005, 0, .31, .345], [.29, .02, 0, .365, .385], [.37, .03, 0, .39, .4]], 10, belt);                       // まわし
    s.box(.33, .2, 0, .07, .24, .2, belt).box(-.35, .32, 0, .1, .17, .16, '#28694c');
    s.loft('y', [[.86, .02, 0, .13, .13], [.93, .04, 0, .205, .19], [1.03, .03, 0, .215, .205], [1.14, .02, 0, .2, .195], [1.22, 0, 0, .13, .13]], 8, skin);   // 顔
    s.box(.02, 1.02, .21, .07, .1, .05, skin2).box(.02, 1.02, -.21, .07, .1, .05, skin2);
    s.loft('y', [[.98, -.1, 0, .13, .17], [1.08, -.07, 0, .18, .222], [1.18, -.035, 0, .205, .218], [1.26, -.05, 0, .15, .15], [1.3, -.06, 0, .07, .08]], 8, hair);
    s.loft('x', [[-.3, 1.27, 0, .025, .05], [-.21, 1.31, 0, .05, .06], [-.13, 1.335, 0, .035, .04], [-.02, 1.35, 0, .04, .065], [.08, 1.33, 0, .025, .1]], 6, r => r === 1 ? white : hair);   // まげ
    for (const z of [-1, 1]) s.box(.217, 1.075, .085 * z, .03, .026, .095, ink).box(.226, 1.02, .08 * z, .026, .03, .06, ink);
    s.loft('y', [[-.045, .02, 0, .035, .045], [.05, 0, 0, .012, .018]], 4, skin2, .24, .99, 0).box(.232, .915, 0, .03, .02, .1, '#a8443c');
    models.sumo = s.build();
    models.leg = M().loft('y', [[-.2, .01, 0, .1, .1], [-.1, 0, 0, .125, .12], [.06, 0, 0, .16, .14]], 7, skin).loft('y', [[-.28, .06, 0, .17, .115], [-.2, .04, 0, .14, .1], [-.16, .01, 0, .08, .08]], 7, skin2).build();
    models.arm = M().loft('x', [[-.08, 0, 0, .07, .07], [.02, 0, 0, .11, .11], [.14, 0, 0, .095, .095], [.21, 0, 0, .078, .078]], 7, skin).loft('x', [[.18, 0, 0, .088, .088], [.27, 0, 0, .084, .084]], 7, white)
      .loft('x', [[.26, 0, 0, .07, .07], [.33, 0, 0, .09, .1], [.41, -.01, 0, .05, .07]], 6, skin2).build();
    // カバ。角度の番号 k は 0 が真上から時計まわり
    const side = k => { const a = ((k + 1) % 12) / 12 * 360; return a > 95 && a < 265; }, spots = new Set(['1,0', '1,9', '2,11', '2,8', '3,1', '0,10']);
    const h = M();
    h.loft('x', [[-.56, .02, 0, .1, .12], [-.47, .01, 0, .25, .27], [-.28, 0, 0, .35, .37], [-.06, .01, 0, .37, .385], [.1, .03, 0, .35, .36], [.22, .02, 0, .29, .31]], 12, (r, k) => side(k) ? tan : r === 4 ? pink : spots.has(r + ',' + k) ? '#b096c8' : pu);
    h.loft('x', [[.14, .04, 0, .24, .27], [.27, .06, 0, .22, .3], [.42, .07, 0, .23, .345], [.54, .06, 0, .19, .32], [.61, .04, 0, .09, .2]], 12, (r, k) => r === 3 ? pu2 : pu);      // 鼻先
    h.loft('x', [[.1, -.13, 0, .13, .24], [.3, -.16, 0, .13, .28], [.46, -.17, 0, .11, .27], [.54, -.16, 0, .05, .18]], 10, tan);                                            // 下あご
    h.box(.36, -.105, 0, .34, .05, .56, '#c9573f');
    for (const z of [-1, 1]) {
      h.loft('x', [[-.04, 0, 0, .02, .03], [0, .02, 0, .035, .045], [.03, 0, 0, .012, .02]], 6, '#4d3f75', .54, .22, .13 * z);
      h.loft('y', [[-.07, 0, 0, .1, .09], [.02, 0, 0, .085, .075], [.06, 0, 0, .04, .035]], 8, pink, .13, .28, .235 * z);
      h.loft('y', [[-.02, 0, 0, .066, .066], [.05, 0, 0, .06, .06], [.08, 0, 0, .03, .03]], 8, ink, .15, .285, .25 * z).box(.17, .362, .25 * z - .015, .03, .015, .03, '#ffffff');
      h.loft('y', [[-.05, 0, 0, .045, .05], [.05, -.02, .02 * z, .07, .05], [.13, -.04, .04 * z, .02, .02]], 6, r => r ? pink : pu3, -.12, .33, .22 * z);
    }
    models.hippo = h.build();
    const c = M().box(0, 0, 0, .88, .88, .88, '#ffffff', L_WOOD), b = .13, e = .5 - b / 2, F = '#d8996f', F2 = '#c98a62';
    for (const i of [-e, e]) for (const j of [-e, e]) { c.box(0, i, j, 1 - 2 * b, b, b, F); c.box(i, j, 0, b, b, 1 - 2 * b, F); c.box(i, 0, j, b + .02, 1.02, b + .02, F2); }
    models.crate = c.build();
    models.cube = M().box(0, 0, 0, 1, 1, 1, '#ffffff').build();
    // 選んでいるキャラを囲む、ひとつ欠けた八角形
    const ring = M(), R = .74;
    for (let k = 0; k < 8; k++) {
      if (k === 6) continue;
      const a0 = (k - .5) * Math.PI / 4, a1 = (k + .5) * Math.PI / 4;
      const band = (r0, r1, y0, y1, col) => {
        const q = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], n = [Math.cos(k * Math.PI / 4), 0, Math.sin(k * Math.PI / 4)];
        ring.quad(q(a0, r0, y1), q(a1, r0, y1), q(a1, r1, y1), q(a0, r1, y1), [0, 1, 0], null, col, UNLIT);
        ring.quad(q(a0, r1, y1), q(a1, r1, y1), q(a1, r1, y0), q(a0, r1, y0), n, null, rgb('#5aa6e6'), UNLIT);
        ring.quad(q(a0, r0, y1), q(a1, r0, y1), q(a1, r0, y0), q(a0, r0, y0), n, null, rgb('#d9f3ff'), UNLIT);
      };
      band(R - .07, R - .02, 0, .1, rgb('#ffffff')); band(R - .02, R + .04, 0, .1, rgb('#7cc4f4'));
    }
    models.ring = ring.build();
  }

  // ---- 地形 ----
  function setStage(st) {
    if (ter) { gl.deleteBuffer(ter.b); gl.deleteVertexArray(ter.vao); }
    const m = new Mesh(), white = [1, 1, 1], theme = st.theme, wooden = theme !== 'grass';
    const kind = (x, y) => (y < 0 || y >= H) ? '#' : st.look[y * W + Math.max(0, Math.min(W - 1, x))];
    const hgt = (x, y) => ({ '#': HIGH, '%': BLOCK, '_': PANEL, '.': 0, o: 0, '~': WATER })[kind(x, y)];
    // 木のステージでは、手前（下がわ）の高い所だけ石になる
    const stone = (x, y) => { const k = kind(x, y); return k === '%' || k === 'o' || (theme === 'wood' && k === '#' && y >= 5); };
    const water = (x, y, col) => { const t = TILE[L_WATER]; m.quad([x, WATER, y], [x + 1, WATER, y], [x + 1, WATER, y + 1], [x, WATER, y + 1], [0, 1, 0], [[x / t, y / t], [(x + 1) / t, y / t], [(x + 1) / t, (y + 1) / t], [x / t, (y + 1) / t]], col, L_WATER); };
    const topOf = (x, y) => stone(x, y) ? L_BRICK : kind(x, y) === '~' ? L_WATER : wooden ? L_PLANK : L_GRASS;
    for (let y = -3; y < H + 3; y++) for (let x = -3; x < W + 3; x++) {
      const h = hgt(x, y), k = kind(x, y), isStone = stone(x, y), pier = wooden && k === '.';
      if (k === '~') { water(x, y, white); continue; }
      if (pier) water(x, y, [.36, .5, .82]);          // 足場の下は暗い水
      const top = topOf(x, y), side = isStone ? L_BRICK : pier ? L_POST : wooden ? L_BOARD : L_ROCK;
      const t = TILE[top], v = TILE[side], uv = (a, b) => [a / t, b / t], rim = rgb(isStone ? '#dfe4e4' : wooden ? '#b0672e' : '#45b52c');
      const low = (dx, dy) => hgt(x + dx, y + dy) < h - .01, raised = h > .01;
      const r = !raised ? 0 : k === '%' ? .07 : k === '_' ? .1 : .16;      // 面取りの幅
      // 壁。a→b は水平の線、hi から lo まで
      const wall = (a, b, n, hi, lo, u0, u1, layer = side, col = [1.18, 1.18, 1.18]) => { const q = TILE[layer]; m.quad([a[0], hi, a[1]], [b[0], hi, b[1]], [b[0], lo, b[1]], [a[0], lo, a[1]], n, [[u0 / q, (h - hi) / q], [u1 / q, (h - hi) / q], [u1 / q, (h - lo) / q], [u0 / q, (h - lo) / q]], col, layer); };
      // 四方の壁。角を落とす所はそのぶん短くする
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        if (!low(dx, dy)) continue;
        const s0 = raised && (dx ? low(0, -1) : low(-1, 0)) ? r : 0, s1 = 1 - (raised && (dx ? low(0, 1) : low(1, 0)) ? r : 0), lo = hgt(x + dx, y + dy);
        if (dx) { const X = x + (dx > 0 ? 1 : 0); wall([X, y + s0], [X, y + s1], [dx, 0, 0], h - r, lo, y + s0, y + s1); }
        else { const Y = y + (dy > 0 ? 1 : 0); wall([x + s0, Y], [x + s1, Y], [0, 0, dy], h - r, lo, x + s0, x + s1); }
      }
      if (!raised) { m.quad([x, h, y], [x + 1, h, y], [x + 1, h, y + 1], [x, h, y + 1], [0, 1, 0], [uv(x, y), uv(x + 1, y), uv(x + 1, y + 1), uv(x, y + 1)], white, top); continue; }
      // 上の面。まわりが低い所は、ふちを斜めに落とす（はじめてゲームプログラミングの直方体の「面取り」）
      const P = [0, r, 1 - r, 1], sgn = i => i === 0 ? -1 : i === 3 ? 1 : 0;
      const down = (i, j) => { const a = sgn(i), b = sgn(j); return (a && low(a, 0)) || (b && low(0, b)) || (a && b && low(a, b)); };
      const pt = (i, j) => [x + P[i], h - (down(i, j) ? r : 0), y + P[j]];
      const face = (...ps) => {
        const slope = ps.some(p => p[1] < h - .001);
        let n = [0, 1, 0]; if (slope) { n = norm(cross(ps[1].map((v, i) => v - ps[0][i]), ps[2].map((v, i) => v - ps[0][i]))); if (n[1] < 0) n = n.map(v => -v); }
        for (let i = 2; i < ps.length; i++) { const t3 = [ps[0], ps[i - 1], ps[i]]; m.tri(t3, n, t3.map(p => uv(p[0], p[2])), slope ? rim : white, slope ? L_PLAIN : top); }
      };
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        if (i === 1 || j === 1) { face(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)); continue; }
        const oi = i ? 3 : 0, ii = i ? 2 : 1, oj = j ? 3 : 0, ij = j ? 2 : 1, dx = sgn(oi), dy = sgn(oj);
        const inner = pt(ii, ij), A = pt(ii, oj), B = pt(oi, ij), O = [x + P[oi], 0, y + P[oj]];
        if (!(low(dx, 0) && low(0, dy))) { face(pt(oi, oj), A, inner); face(pt(oi, oj), inner, B); continue; }
        // 出っぱった角は、縦の辺も落とす
        face(inner, A, B);
        const near = [[dx, 0], [0, dy], [dx, dy]].map(([a, b]) => [x + a, y + b]).sort((a, b) => hgt(...b) - hgt(...a))[0], F = hgt(...near);
        wall([A[0], A[2]], [B[0], B[2]], norm([dx, 0, dy]), h - r, F, 0, 0, L_PLAIN, rim.map(v => v * .72));
        const fl = topOf(...near), ft = TILE[fl];
        m.tri([[O[0], F, O[2]], [A[0], F, A[2]], [B[0], F, B[2]]], [0, 1, 0], [O, A, B].map(p => [p[0] / ft, p[2] / ft]), white, fl);
        if (hgt(x + dx, y) < F) wall([O[0], O[2]], [B[0], B[2]], [dx, 0, 0], F, hgt(x + dx, y), O[2], B[2]);
        if (hgt(x, y + dy) < F) wall([O[0], O[2]], [A[0], A[2]], [0, 0, dy], F, hgt(x, y + dy), O[0], A[0]);
      }
    }
    if (theme === 'hall') {      // クリア画面の土俵と屋根
      const flat = (x0, z0, x1, z1, h, l) => m.quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], [0, 1, 0], [[.001, .001], [.999, .001], [.999, .999], [.001, .999]], white, l);
      flat(7.5, 0, 12.5, 5, .02, L_RING); flat(7.5, -2.35, 12.5, 2.65, 2.75, L_ROOF);
    }
    // 出口の矢印
    const P = [[-.65, -.2], [.1, -.2], [.1, -.42], [.65, 0], [.1, .42], [.1, .2], [-.65, .2]], w = .04;
    for (let y = 0; y < H; y++) {
      const c = kind(W - 1, y); if (c !== '.' && c !== '~') continue;
      const arrow = (ox, oz, h, col) => P.forEach((a, i) => {
        const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l * w, dz = (b[1] - a[1]) / l * w, X = ox + 16.87, Z = oz + y + .5;
        m.quad([X + a[0] - dx + dz, h, Z + a[1] - dz - dx], [X + b[0] + dx + dz, h, Z + b[1] + dz - dx], [X + b[0] + dx - dz, h, Z + b[1] + dz + dx], [X + a[0] - dx - dz, h, Z + a[1] - dz + dx], [0, 1, 0], null, col, UNLIT);
      });
      const h = c === '.' ? 0 : WATER;
      arrow(.035, .045, h + .012, rgb(c === '~' ? '#2471c4' : wooden ? '#a8602c' : '#3f9a48')); arrow(0, 0, h + .024, [1, 1, 1]);
    }
    ter = m.build();
  }

  // 画面と同じ見えかたになるカメラ（真上から少しだけ手前に倒す）
  const TILT = 11.5 * Math.PI / 180, DIST = 42;
  const sun = norm([-.3, 1, -.14]);
  const add = (model, m, tint) => list.push({ g: models[model], m, tint });

  function render(w, h, time, shake) {
    const at = [10 + (shake ? shake[0] : 0), 0, 4.92 + (shake ? shake[1] : 0)];
    const vp = mul(persp(2 * Math.atan(5.53 / DIST), 1280 / 720, 20, 70), look([at[0], Math.cos(TILT) * DIST, at[2] + Math.sin(TILT) * DIST], at, [0, 0, -1]));
    const sm = mul(ortho(14.5, 9.5, 1, 60), look([10 + sun[0] * 30, sun[1] * 30, 5 + sun[2] * 30], [10, 0, 5], [0, 0, -1]));
    const I = T(0, 0, 0), draw = (o, U) => { gl.uniformMatrix4fv(U.m, false, o.m); if (U.tint) gl.uniform4fv(U.tint, o.tint || [1, 1, 1, 1]); gl.bindVertexArray(o.g.vao); gl.drawArrays(gl.TRIANGLES, 0, o.g.n); };
    const cast = list, all = [{ g: ter, m: I }, ...list]; list = [];   // 地形は影を落とさない（元のゲームと同じ見た目）
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sfb); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(dprog); gl.uniformMatrix4fv(du.vp, false, sm); cast.forEach(o => draw(o, du));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(.08, .33, .8, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stex);
    gl.uniform1i(u.tex, 0); gl.uniform1i(u.shadow, 1); gl.uniform3fv(u.sun, sun); gl.uniform1f(u.time, time % 8000);
    gl.uniformMatrix4fv(u.vp, false, vp); gl.uniformMatrix4fv(u.sm, false, sm);
    all.forEach(o => draw(o, u));
  }

  // ---- 置く ----
  function sumo(x, y, yaw, o) {   // o: walk(足の動き) punch(0〜1) hop lift
    const root = chain(T(x + .5, .02 + (o.hop || 0) + (o.lift || 0), y + .84), RX(-.62), RY(yaw), RZ(-(o.punch || 0) * .35), S(1.24));
    const sw = Math.sin(o.walk * Math.PI * 2) * .5;
    add('sumo', root);
    add('leg', chain(root, T(0, .28, .17), RZ(sw))); add('leg', chain(root, T(0, .28, -.17), RZ(-sw)));
    const p = o.punch || 0, up = p > 0 ? (p < .45 ? p / .45 * 1.3 : 1.3 - (p - .45) / .55 * 2.5) : 0;
    add('arm', chain(root, T(.02, .74, .33), RY(p ? .25 : -.35), RZ(p ? up : -.55 + sw * .5)));
    add('arm', chain(root, T(.02, .74, -.33), RY(p ? -.25 : .35), RZ(p ? up : -.55 - sw * .5)));
  }
  const hippo = (x, y, yaw, bob, push) => add('hippo', chain(T(x + .5, WATER + .42 + bob, y + .5), RY(yaw), RZ(push * .12), S(1.26, 1.16, 1.14)));
  const crate = (x, y, sink) => add('crate', chain(T(x + .5, -.49 + sink, y + .5), S(.98)));
  const ring = (x, h, y, t) => add('ring', chain(T(x + .5, h, y + .5), S(1 + Math.sin(t * 4) * .025)));
  const bit = (p, rot, s, col) => add('cube', chain(T(p[0], p[1], p[2]), RX(rot[0]), RY(rot[1]), RZ(rot[2]), S(...s)), [...col, 1]);

  return { HIGH, init, setStage, render, sumo, hippo, crate, ring, bit, WATER, rgb };
})();
