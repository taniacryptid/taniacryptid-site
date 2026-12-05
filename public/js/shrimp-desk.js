// Blog banner: a WebGPU pixel-art aquarium where an emerald shrimp in clear glasses writes the blog.
// Drawn into #sd-stage on the blog page; click (or press Enter on) the shrimp to say hi.
// Without WebGPU a short note stands in and the rest of the page is unaffected.
const HEX = [
 '#0d0b14','#1b1824','#2c2836','#423c4a','#5e5763','#807a80','#a8a29e','#d2cdc4',
 '#f4efe2','#e9e1cc','#d9cdb0','#c2b394','#fffaf0','#a8977a',
 '#4a2516','#6e3a1f','#93542a','#b5713a','#cf9153','#e6b679',
 '#2e1a12','#4d2f20','#714a31',
 '#04241b','#083a2b','#0d5a3f','#138055','#1fa56b','#3cc988',
 '#0f2a1c','#17432a','#1f6136','#2f8a3e','#4fb24a','#8bd45a','#c9ec7c',
 '#2a1f5e','#5a43a8','#9a84e6','#3f8a80',
 '#5c1e0c','#9a3612','#d9561a','#f2862a','#ffc157',
 '#3d0a10','#7a1220','#b8202e','#e5484b',
 '#0f1d3a','#1d3a6e','#2f62a8','#4f93d6','#8cc6ee','#cbe9f7',
 '#7fe3b2','#c2f7dc','#f2a2c0','#ffd6e4',
 '#7a5a12','#c2951e','#f2d04a',
 '#4a2f6a','#8a5ec2'
];
const PAL = HEX.map(h => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16) / 255));
function oklab(c) {
  const lin = c.map(v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const l = 0.4122214708*lin[0] + 0.5363325363*lin[1] + 0.0514459929*lin[2];
  const m = 0.2119034982*lin[0] + 0.6806995451*lin[1] + 0.1073969566*lin[2];
  const s = 0.0883024619*lin[0] + 0.2817188376*lin[1] + 0.6299787005*lin[2];
  const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
  return [0.2104542553*l_ + 0.7936177850*m_ - 0.0040720468*s_,
          1.9779984951*l_ - 2.4285922050*m_ + 0.4505937099*s_,
          0.0259040371*l_ + 0.7827717662*m_ - 0.8086757660*s_];
}

// ---- colour ramps, dark to light. Shadows lean cool and highlights warm (hue shifting).
// Every surface is shaded only with the colours of its own ramp, so light never invents a new hue.
const OWN = [[0,1,2,3,4,5,6,7,8,12],[9,10,11,13],[14,15,16,17,18,19],[20,21,22],[23,24,25,26,27,28,55,56],[29,30,31,32,33,34,35],
  [36,37,38,62,63],[39],[40,41,42,43,44],[45,46,47,48],[49,50,51,52,53,54],[57,58],[59,60,61]];
const RAMPS = [
  [0,1,2,3,4,5,6,7,8,12],          // neutral / metal
  [0,1,2,3,4,13,11,10,9,12],       // cream walls
  [0,20,14,15,16,17,18,19],        // light wood
  [0,1,20,21,22,17,18],            // walnut
  [0,23,24,25,26,27,28,55,56],     // emerald (shrimp)
  [0,29,30,31,32,33,34,35],        // green
  [0,1,36,62,37,63,38],            // violet
  [0,49,39,53,54],                 // teal
  [0,45,40,41,42,43,44,12],        // orange
  [0,1,45,46,47,48,57,58],         // red
  [0,36,49,50,51,52,53,54,12],     // blue
  [0,1,46,57,58,12],               // pink
  [0,20,40,59,60,61,44,12]         // mustard
].map(r => [...r].sort((a, b) => oklab(PAL[a])[0] - oklab(PAL[b])[0]));
const RAMP_OF = new Uint32Array(64);
OWN.forEach((list, r) => list.forEach(c => RAMP_OF[c] = r));
const RAMP_DATA = new Uint32Array(16 + 16 * 10);
RAMPS.forEach((r, i) => { RAMP_DATA[i] = r.length; r.forEach((c, j) => RAMP_DATA[16 + i * 10 + j] = c); });

// ---- math ----
const add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const scl = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = x => Math.min(1, Math.max(0, x));
const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const M4 = {
  id: () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
  mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k*4+r] * b[c*4+k]; o[c*4+r] = s; } return o; },
  tr: (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1],
  sc: (x, y, z) => [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1],
  ry: a => { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; },
  rx: a => { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; },
  ortho(l, r, b, t, n, f) { return [2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,1/(n-f),0, -(r+l)/(r-l), -(t+b)/(t-b), n/(n-f), 1]; },
  lookAt(eye, tgt, up) {
    const z = norm(sub(eye, tgt)), x = norm(cross(up, z)), y = cross(z, x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  }
};
const chain = (...ms) => ms.reduce((a, b) => M4.mul(a, b));


// ---- geometry builder ----
let GV = [];
let seed = 1;
const srand = s => { seed = s >>> 0; };
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const pick = arr => arr[Math.floor(rnd() * arr.length)];
// ---- pixel grid: whole screen pixels per world unit (set by the app before each build) ----
let PPU = 10;
const PX = n => n / PPU;                                                   // n screen pixels, in world units
const q = v => Math.sign(v) * Math.round(Math.abs(v) * PPU) / PPU;         // snap a length to whole pixels
let XF = null;                                                             // transform for camera-facing sprites
const xf = p => [XF[0]*p[0] + XF[4]*p[1] + XF[8]*p[2] + XF[12], XF[1]*p[0] + XF[5]*p[1] + XF[9]*p[2] + XF[13], XF[2]*p[0] + XF[6]*p[1] + XF[10]*p[2] + XF[14]];
function tri(a, b, c, ctr, col, o) {
  if (XF) { a = xf(a); b = xf(b); c = xf(c); ctr = xf(ctr); }
  let n = cross(sub(b, a), sub(c, a));
  const L = Math.hypot(n[0], n[1], n[2]); if (L < 1e-10) return;
  n = scl(n, 1/L);
  const mid = scl(add(add(a, b), c), 1/3);
  if (dot(n, sub(mid, ctr)) < 0) n = scl(n, -1);
  const rgb = PAL[col];
  const word = (o.g || 0) | (RAMP_OF[col] << 8) | (o.d ? 1 << 16 : 0) | (o.u ? 1 << 17 : 0) | (o.r ? 1 << 18 : 0);
  for (const p of [a, b, c]) GV.push(p[0], p[1], p[2], n[0], n[1], n[2], rgb[0], rgb[1], rgb[2], o.e || 0, word, o.id || 0);
}
const FACES = [[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]],[[0,0,0],[0,1,0],[0,1,1],[0,0,1]],
               [[1,0,0],[1,1,0],[1,1,1],[1,0,1]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]];
function pbox(o, a, b, c, col, opt = {}) {
  const P = (i, j, k) => [o[0]+i*a[0]+j*b[0]+k*c[0], o[1]+i*a[1]+j*b[1]+k*c[1], o[2]+i*a[2]+j*b[2]+k*c[2]];
  const ctr = P(.5, .5, .5);
  for (const f of FACES) { const q = f.map(v => P(v[0], v[1], v[2])); tri(q[0], q[1], q[2], ctr, col, opt); tri(q[0], q[2], q[3], ctr, col, opt); }
}
const box = (x0, y0, z0, x1, y1, z1, col, opt) => pbox([x0,y0,z0], [x1-x0,0,0], [0,y1-y0,0], [0,0,z1-z0], col, opt);
function ell(cx, cy, cz, rx, ry, rz, col, opt = {}) {
  const seg = opt.seg || 8, rings = opt.rings || 6, ctr = [cx, cy, cz];
  const V = (i, j) => { const th = j / rings * Math.PI, ph = i / seg * 2 * Math.PI;
    return [cx + rx*Math.sin(th)*Math.cos(ph), cy + ry*Math.cos(th), cz + rz*Math.sin(th)*Math.sin(ph)]; };
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = V(i, j), b = V(i+1, j), c = V(i+1, j+1), d = V(i, j+1);
    tri(a, b, c, ctr, col, opt); tri(a, c, d, ctr, col, opt);
  }
}
function cyl(cx, y0, cz, r, h, col, opt = {}) {
  const seg = opt.seg || 10, ctr = [cx, y0 + h/2, cz];
  const P = (i, y) => { const a = i / seg * 2 * Math.PI; return [cx + r*Math.cos(a), y, cz + r*Math.sin(a)]; };
  for (let i = 0; i < seg; i++) {
    const a = P(i, y0), b = P(i+1, y0), c = P(i+1, y0+h), d = P(i, y0+h);
    tri(a, b, c, ctr, col, opt); tri(a, c, d, ctr, col, opt);
    tri([cx, y0, cz], a, b, ctr, col, opt); tri([cx, y0+h, cz], d, c, ctr, col, opt);
  }
}
// truncated cone: radius r0 at the bottom, r1 at the top
function cone(cx, y0, cz, r0, r1, h, col, opt = {}) {
  const seg = opt.seg || 14, ctr = [cx, y0 + h / 2, cz];
  const P = (i, y, r) => { const a = i / seg * 2 * Math.PI; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)]; };
  for (let i = 0; i < seg; i++) {
    const a = P(i, y0, r0), b = P(i + 1, y0, r0), c = P(i + 1, y0 + h, r1), d = P(i, y0 + h, r1);
    tri(a, b, c, ctr, col, opt); tri(a, c, d, ctr, col, opt);
    tri([cx, y0, cz], a, b, ctr, col, opt); tri([cx, y0 + h, cz], d, c, ctr, col, opt);
  }
}
function limb(from, to, th, col, opt) {
  const d = sub(to, from), len = Math.hypot(d[0], d[1], d[2]);
  const up = Math.abs(d[1]) < 0.9 * len ? [0,1,0] : [1,0,0];
  const p1 = scl(norm(cross(d, up)), th), p2 = scl(norm(cross(d, p1)), th);
  pbox(sub(from, scl(add(p1, p2), .5)), d, p1, p2, col, opt);
}
function decal(rows, map, o, u, v, n, s, th, opt = {}) {
  rows.forEach((row, j) => {
    let i = 0;
    while (i < row.length) {
      const ch = row[i]; let k = i; while (k < row.length && row[k] === ch) k++;
      const val = map[ch];
      if (val !== undefined) {
        const [col, e, g] = Array.isArray(val) ? val : [val, opt.e || 0, opt.g || 0];
        const org = sub(add(o, scl(u, i * s)), scl(v, (j + 1) * s));
        pbox(org, scl(u, (k - i) * s), scl(v, s), scl(n, th), col, { e, g, id: opt.id || 0, u: opt.u });
      }
      i = k;
    }
  });
}
const decalB = (x, yTop, z, rows, map, s, th, opt) => decal(rows, map, [x, yTop, z], [1,0,0], [0,1,0], [0,0,1], s, th, opt);


const F5 = {
  '0':['###','#.#','#.#','#.#','###'],'1':['.#.','##.','.#.','.#.','###'],'2':['###','..#','###','#..','###'],'3':['###','..#','.##','..#','###'],
  '4':['#.#','#.#','###','..#','..#'],'5':['###','#..','###','..#','###'],'6':['###','#..','###','#.#','###'],'7':['###','..#','.#.','.#.','.#.'],
  '8':['###','#.#','###','#.#','###'],'9':['###','#.#','###','..#','###'],
  A:['.#.','#.#','###','#.#','#.#'],C:['###','#..','#..','#..','###'],E:['###','#..','##.','#..','###'],H:['#.#','#.#','###','#.#','#.#'],
  L:['#..','#..','#..','#..','###'],P:['##.','#.#','##.','#..','#..'],R:['##.','#.#','##.','#.#','#.#'],S:['###','#..','###','..#','###'],
  T:['###','.#.','.#.','.#.','.#.'],O:['###','#.#','#.#','#.#','###'],' ':['..','..','..','..','..'],
  I:['###','.#.','.#.','.#.','###'],M:['#...#','##.##','#.#.#','#...#','#...#'],U:['#.#','#.#','#.#','#.#','###'],
  B:['##.','#.#','##.','#.#','##.'],G:['###','#..','#.#','#.#','###']
};
function text5(str) {
  const rows = ['','','','',''];
  [...str.toUpperCase()].forEach((ch, i) => { const g = F5[ch] || F5[' ']; g.forEach((r, j) => rows[j] += r + (i < str.length - 1 ? '.' : '')); });
  return rows;
}


// ---- pixel art laid flat on the room's surfaces ----
// A grid holds one character per screen pixel. stamp() copies a sprite into it at k pixels per sprite pixel.
const grid = (w, h, ch = '.') => Array.from({ length: h }, () => Array(w).fill(ch));
function stamp(g, rows, x, y, k = 1, as = null) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
      const yy = y + j * k + dy, xx = x + i * k + dx;
      if (g[yy] && xx >= 0 && xx < g[yy].length) g[yy][xx] = as || ch;
    }
  }));
}
const fillRect = (g, x0, y0, w, h, ch) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (g[y] && x >= 0 && x < g[y].length) g[y][x] = ch; };
// Where to split a grid into strips: every strip is at most `maxW` pixels wide and ends in the emptiest column
// available, so the one-pixel steps of an angled surface fall in gaps between letters and shapes.
function stripBreaks(g, maxW = 22) {
  const W = g[0].length, H = g.length, filled = i => { let n = 0; for (let j = 0; j < H; j++) if (g[j][i] !== '.') n++; return n; };
  const br = [0];
  while (W - br[br.length - 1] > maxW) {
    const s0 = br[br.length - 1];
    let best = s0 + maxW, bn = Infinity;
    for (let i = s0 + maxW; i >= s0 + Math.floor(maxW / 3); i--) { const n = filled(i); if (n < bn) { bn = n; best = i; } }
    br.push(best);
  }
  br.push(W);
  return br;
}
// Lay a grid on a plane facing +z (a wall, a label), with `front` as the top-left corner of its front face.
// The plane keeps the room's angle. Columns snap to the screen grid one by one horizontally; vertically each
// strip (from stripBreaks) moves as one, centred on the true slope, so the angled surface steps down by one
// pixel between strips and never inside a letter or icon. Coordinates are world space, or a cartridge's
// local space (its position is snapped the same way).
function planeArt(g, map, front, th, opt = {}) {
  const su = 1 / (PPU * VR[0]), sv = 1 / (PPU * VU[1]);
  const H = g.length, W = g[0].length;
  const br = opt.breaks || stripBreaks(opt.breakGrid || g);
  for (let s = 0; s + 1 < br.length; s++) {
    const c0 = br[s], c1 = br[s + 1];
    const C = [front[0] + (c0 + c1) / 2 * su, front[1], front[2]];
    const bC = dot(C, VU), db = Math.round(bC * PPU) / PPU - bC;
    for (let i = c0; i < c1; i++) {
      let j = 0;
      while (j < H) {
        const ch = g[j][i]; let e = j; while (e < H && g[e][i] === ch) e++;
        const val = map[ch];
        if (val !== undefined) {
          const [col, em, gr] = Array.isArray(val) ? val : [val, opt.e || 0, opt.g || 0];
          const P = [front[0] + i * su, front[1] - j * sv, front[2]];
          const a = dot(P, VR);
          const Q = add(P, add(scl(VR, Math.round(a * PPU) / PPU - a), scl(VU, db)));
          pbox([Q[0], Q[1] - (e - j) * sv, Q[2] - th], [su, 0, 0], [0, (e - j) * sv, 0], [0, 0, th], col, { e: em, g: gr, id: opt.id || 0, u: opt.u });
        }
        j = e;
      }
    }
  }
  return br;
}
const SU = () => 1 / (PPU * VR[0]), SV = () => 1 / (PPU * VU[1]);


// ---- groups and pick ids ----
const GR = { STATIC: 0, SHRIMP: 1, ANT: 2, GLASS: 3, GLINT: 4, GRASS: 5, BUB: 13, WORD: 21, FISH: 37, LAMP: 44 };
const NG = 48;
const ID = { SHRIMP: 1, TANK: 2 };
const N_GRASS = 8, N_BUB = 6, MAX_WORDS = 16;
const rr = (a, b) => a + rnd() * (b - a);
// ---- scene layout: Tania's wide rimmed tank in its dark wood stand (x -16..16 inside, y 0.7..11 water, z 0..9) ----
const TANK = { x0: -16, x1: 16, y0: 0.7, y1: 11.6, z0: 0, z1: 9, water: 11.0 };
// The shrimp: the cherry shrimp sprite from The Filter Feed, recoloured emerald, with the dark saddle seen in
// Tania's photos (blue dream / sakura) and a pair of clear glasses around the eye. Facing right, 40 x 17.
const SHRIMP_ROWS = ["..............33333333333333............", "............33..............33..........", "...........3..................3.........", ".................1111111111111.3........", "..............11133344444443331.3...11..", "...........1113334222222222233111g11....", ".........113342222122ss1ssss22gggO......", ".......11334212221222s1sssgggg2heg......", "......134222222222222sssssss2geeOg33333.", ".....134222122212221222222222g222g......", ".....122OOOOOOOOOOOO1111111111ggg33.....", "....1222O.3..3..3..OOOOOOOOOOO....333...", "....122O..2..2..2..3.3..3.3..3..........", "...1221O...........2..2..2..2...........", "..132221O.........1...1..1..1...........", ".132O.12O...............................", ".OO....O................................"];
const SHRIMP_MAP = { O: [23, .95], '1': [25, .95], '2': [26, .95], '3': [28, .95], '4': [55, .95], s: [24, .95], e: [0, 0], h: [12, 1] };
const SHOULDER_PX = [29, 10];              // where the front legs join, in sprite pixels
const PEN_PX = [4, 6];                     // pencil slant: pixels back from the tip to the claw
const SPR_FOOT = [-4.9, 3.62, 6.0];        // world point under the sprite's bottom-left corner (on the centre rock)
let SPR = { a: 0, b: 0, c: 0, k: 1 };      // sprite top-left in view space, set by buildScene
const fromView = (a, b, c) => add(add(scl(VR, a), scl(VU, b)), scl(VF, c));
let PAD = { tl: [0, 0, 0], k: 1, W: 24, H: 18, ox: 0, oy: 0 };   // pad, and its offset from the sprite in screen pixels
let PAGE = [];                               // words on the current page, made by makePage()
let GRASS_PIV = [];
const SPOT = [-3.6, 4.6, 6.0];               // where the spotlight falls (the shrimp's rock)                          // sway pivot for each plant clump
const N_FISH = 6;

// a small seeded random for page layouts (separate from the scene's)
function rng(seedv) { let x = seedv >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
// scribbled words in pencil: a wandering 3-pixel-tall line, k pixels per step
function scribble(w, r) {
  const rows = ['', '', ''];
  let y = Math.floor(r() * 3);
  for (let i = 0; i < w; i++) {
    if (r() < .45) y = Math.max(0, Math.min(2, y + (r() < .5 ? -1 : 1)));
    for (let j = 0; j < 3; j++) rows[j] += j === y || (i % 4 === 1 && j === 2 && r() < .3) ? '#' : '.';
  }
  return rows;
}
// title BLOG, then three ruled lines of scribbles; positions are in pad pixels (before scaling by k)
function makePage(seedv) {
  const r = rng(seedv), words = [];
  'BLOG'.split('').forEach((ch, i) => words.push({ rows: F5[ch], x: 3 + i * 4, y: 3, w: 3 }));
  for (const base of [12, 16]) {
    let x = 2;
    while (words.length < MAX_WORDS) {
      const w = 3 + Math.floor(r() * 4);
      if (x + w > 22) break;
      words.push({ rows: scribble(w, r), x, y: base - 3, w });
      x += w + 2;
    }
  }
  return words.slice(0, MAX_WORDS);
}

// midpoint circle: a clean one-pixel ring
function ringRows(rp) {
  const n = 2 * rp + 1, g = grid(n, n);
  let x = rp, y = 0, err = 1 - rp;
  while (x >= y) {
    for (const [a, b] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) g[rp + b][rp + a] = 'f';
    y++;
    if (err < 0) err += 2 * y + 1; else { x--; err += 2 * (y - x) + 1; }
  }
  return g;
}

function pack() {
  const n = GV.length / 12, buf = new ArrayBuffer(n * 48), f32 = new Float32Array(buf), u32 = new Uint32Array(buf);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 10; k++) f32[i*12+k] = GV[i*12+k]; u32[i*12+10] = GV[i*12+10]; u32[i*12+11] = GV[i*12+11]; }
  GV = [];
  return { buffer: buf, count: n };
}

function buildShrimp() {
  const k = SPR.k, G = grid(40 * k, 17 * k), L = grid(40 * k, 17 * k);
  // body in one layer, glasses in their own (so they can be pushed up), all crisp on the screen grid
  stamp(G, SHRIMP_ROWS.map(r => r.replace(/g/g, '.')), 0, 0, k);
  stamp(L, SHRIMP_ROWS.map(r => r.replace(/[^g]/g, '.')), 0, 0, k);
  planeArt(G.map(r => r.join('')), Object.fromEntries(Object.entries(SHRIMP_MAP).map(([c, v]) => [c, [v[0], v[1], GR.SHRIMP]])), [0, 0, 0], .1, { id: ID.SHRIMP, u: 1 });
  planeArt(L.map(r => r.join('')), { g: [54, 1.05, GR.GLASS] }, [0, 0, .06], .04, { id: ID.SHRIMP, u: 1 });
}

// build something in its own frame: XF moves it to `at` and turns it (z: lean left/right, x: tip toward the viewer)
function placed(at, rz, rx, fn) { XF = chain(M4.tr(...at), [Math.cos(rz), Math.sin(rz), 0, 0, -Math.sin(rz), Math.cos(rz), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], M4.rx(rx)); fn(); XF = null; }

function buildScene() {
  GV = []; srand(1207);
  const T = { id: ID.TANK };
  // room: pink-violet LED wash on the wall behind the stand, dark floor
  box(-40, -10, -4, 40, 11.4, -3, 62, { e: .75, u: 1 });
  box(-40, 11.4, -4, 40, 13.2, -3, 63, { e: .8, u: 1 });
  box(-40, 13.2, -4, 40, 30, -3, 38, { e: .7, u: 1 });
  box(-40, -10, -3, 40, -2, 20, 1, { e: .9, u: 1 });

  // tank panes: the back glows like lit water, darker at the gravel; side glass reads as deeper water
  const B = { ...T, u: 1 };
  for (let x = TANK.x0; x < TANK.x1; x += 2) {
    const f = 1;
    for (const [y0, y1, e] of [[TANK.y0, 4.2, .55], [4.2, 7.8, .68], [7.8, TANK.water, .82]]) box(x, y0, -0.25, x + 2, y1, 0, 39, { ...B, e: e * f });
  }
  box(TANK.x0, TANK.water, -0.25, TANK.x1, TANK.y1, 0, 63, { ...B, e: .7 });
  for (const x of [TANK.x0 - .25, TANK.x1]) box(x, TANK.y0, 0, x + .25, TANK.water, TANK.z1, 39, { ...B, e: .45 });
  // black rims top and bottom, glass corners and the waterline
  box(TANK.x0 - .35, 0, -0.35, TANK.x1 + .35, TANK.y0, TANK.z1 + .35, 1);
  // top rim is an open frame: front and back bars, and the two ends
  box(TANK.x0 - .35, TANK.y1, TANK.z1 - .5, TANK.x1 + .35, TANK.y1 + .6, TANK.z1 + .35, 1);
  box(TANK.x0 - .35, TANK.y1, -0.35, TANK.x1 + .35, TANK.y1 + .6, .5, 1);
  for (const x of [TANK.x0 - .35, TANK.x1 - .5]) box(x, TANK.y1, -0.35, x + .85, TANK.y1 + .6, TANK.z1 + .35, 1);
  const G = { e: .8, u: 1 };
  for (const x of [TANK.x0 - .3, TANK.x1 + .15]) box(x, TANK.y0, TANK.z1, x + .15, TANK.y1, TANK.z1 + .1, 54, G);
  box(TANK.x0, TANK.water - .1, TANK.z1, TANK.x1, TANK.water, TANK.z1 + .08, 53, G);
  box(TANK.x0, TANK.water - .1, 0, TANK.x1, TANK.water, .08, 54, G);
  // slim light bar on wire legs, with a strip of RGB LEDs along its front
  for (const x of [-15.6, 15.4]) { limb([x, TANK.y1 + .6, 4.7], [x, 13.6, 4.7], .14, 6); limb([x, 13.6, 4.7], [x + (x < 0 ? .9 : -.9), 13.6, 4.7], .14, 6); }
  box(-14.6, 13.4, 4.4, 14.6, 13.8, 5.0, 1);
  for (let i = 0, x = -14.3; x < 14.3; x += .5, i++) box(x, 13.42, 5.0, x + .35, 13.7, 5.08, [57, 53, 34, 12][i % 4], { e: 1.1, u: 1, g: GR.LAMP });
  // dark wood stand: posts at each end and the shelf above
  for (const x of [-18.8, 16.9]) box(x, -3, 9.4, x + 1.9, 18.4, 10.6, 21);
  box(-18.8, 17.2, -1, 18.8, 18.4, 10.6, 21);
  box(-18.8, -3, -1, 18.8, -.1, 10.6, 20);

  // aquasoil, rising toward the back, with pebbles
  for (let i = 0; i < 6; i++) { const z0 = i * TANK.z1 / 6; box(TANK.x0, TANK.y0, z0, TANK.x1, 2.7 - i * .14, z0 + TANK.z1 / 6, i % 2 ? 21 : 20, T); }
  for (let n = 0; n < 70; n++) ell(rr(-15.6, 15.6), rr(2.0, 2.6), rr(.4, 8.6), rr(.15, .35), rr(.1, .2), rr(.15, .3), pick([4, 5, 13, 21, 3]), { seg: 6, rings: 4, id: ID.TANK });

  // ---- planting, layered like Tania's tank: dense stems at the back, swords, lotus, fern and crypts in the
  // middle, rocks and a carpet in front, with the shrimp's rock left open in the light ----
  const leaf = (x, y, z, ang, len, wid, col, o = {}) => placed([x, y, z], ang, -.25, () => ell(0, len / 2, 0, wid, len / 2, .05, col, { seg: 8, rings: 4, id: ID.TANK, ...o }));
  // stem plant: a stem with pairs of narrow leaves; leaves turn from green to pink/red toward the tip (rotala, ludwigia)
  function stemPlant(x, z, h, base, tip, lean, o = {}) {
    let p = [x, 2.5, z];
    const n = Math.round(h / .38);
    for (let i = 1; i <= n; i++) {
      const t = i / n, q = [x + lean * t * t, 2.5 + h * t, z];
      limb(p, q, .12, t > .6 ? 46 : 31, { id: ID.TANK, ...o });
      const col = t > .55 ? pick(tip) : pick(base), L = .55 - t * .15;
      const sk = i % 2 ? .25 : -.25;
      if (rnd() > .12) leaf(q[0], q[1], q[2] + .05, .95 + sk + rr(-.3, .3), L * rr(.8, 1.15), .13, col, o);
      if (rnd() > .12) leaf(q[0], q[1], q[2] + .05, -.95 + sk + rr(-.3, .3), L * rr(.8, 1.15), .13, col, o);
      p = q;
    }
    leaf(p[0], p[1], p[2] + .05, rr(-.2, .2), .5, .14, pick(tip), o);
  }
  // back row: dense stems, pink-topped rotala in the middle, red ludwigia right, green hygrophila left
  for (let n = 0; n < 30; n++) {
    const x = -15.2 + n * 30.4 / 29 + rr(-.3, .3), z = rr(.5, 2.2), h = rr(4.8, 8.2);
    const pinkish = x > -7 && x < 3, red = x >= 3 && x < 9;
    stemPlant(x, z, h, [31, 32, 33], pinkish ? [57, 58, 48] : red ? [47, 48, 46] : [33, 34, 35], Math.min(TANK.x1 - .7 - x, Math.max(TANK.x0 + .7 - x, rr(-.6, .6))));
  }
  // left: grassy sagittaria / vallisneria in front of the stems, swaying in clumps
  GRASS_PIV = [];
  for (let c = 0; c < N_GRASS; c++) GRASS_PIV.push([-15 + c * 1.05, 2.6, 3.5]);
  for (let n = 0; n < 60; n++) {
    const c = n % N_GRASS, x = Math.max(TANK.x0 + .4, GRASS_PIV[c][0] + rr(-.7, .7)), z = rr(2.5, 6.2), h = rr(2.8, 7.4), lean = Math.max((TANK.x0 + .5 - x) / 1.6, rr(-.9, .9));
    const O = { g: GR.GRASS + c, id: ID.TANK }, col = pick([33, 34, 34, 35, 32]);
    let p = [x, 2.5, z];
    for (let i = 1; i <= 5; i++) { const t = i / 5, q = [x + lean * t * t * 1.6, 2.5 + h * t, z]; limb(p, q, .2, col, O); p = q; }
  }
  // smooth river rocks, the shrimp's rock in front
  for (const [x, y, z, rx, ry, rz, c] of [[-10.4, 3.0, 4.6, 2.0, 1.4, 1.5, 3], [-7.4, 3.0, 6.4, 2.6, 1.6, 1.7, 4], [-4.6, 2.7, 4.2, 1.6, 1.1, 1.3, 3], [-2.0, 2.6, 5.4, 2.2, 1.05, 1.3, 5], [-12.4, 2.6, 7.4, 1.0, .7, .8, 4], [1.4, 2.5, 6.8, 1.1, .7, .9, 3]])
    ell(x, y, z, rx, ry, rz, c, { seg: 18, rings: 9, id: ID.TANK });
  // driftwood branch with a fuzzy moss crown and java fern growing on it
  limb([-6.0, 2.6, 3.0], [-3.4, 6.6, 3.2], .4, 15, T); limb([-3.4, 6.6, 3.2], [-1.2, 8.0, 3.0], .3, 16, T); limb([-3.4, 6.6, 3.2], [-4.8, 8.4, 3.0], .26, 16, T);
  for (let n = 0; n < 90; n++) {
    const a = rr(0, Math.PI * 2), b = rr(-1, 1), r = rr(1.0, 2.2), sq = Math.sqrt(1 - b * b);
    ell(-3.2 + Math.cos(a) * sq * r * 1.4, 8.4 + b * r * .8, 2.6 + Math.sin(a) * sq * r * .7, rr(.3, .55), rr(.25, .45), rr(.3, .45), pick([30, 31, 31, 32, 33]), { seg: 7, rings: 5, id: ID.TANK });
  }
  for (let n = 0; n < 9; n++) {
    const len = rr(1.8, 3.0);
    placed([-5.2 + rr(-.4, .6), 3.6 + rr(0, 1.2), 3.6], rr(-.9, .9), -.3, () => {
      ell(0, len / 2, 0, .32, len / 2, .05, pick([30, 31]), { seg: 10, rings: 6, id: ID.TANK });
      limb([0, .1, .06], [0, len * .95, .06], .08, 32, T);
    });
  }
  // red tiger lotus behind the pad rock: broad blotched leaves, layered low
  for (let n = 0; n < 9; n++) {
    const bx = 4.4 + rr(-1.4, 1.4), bz = rr(1.6, 4.2), h = 1.0 + n * .6 + rr(-.3, .3), lx = bx + rr(-2.4, 2.4), ly = 2.6 + h;
    limb([bx, 2.6, bz], [lx, ly, bz + .2], .14, 46, T);
    placed([lx, ly, bz + .25], rr(-.6, .6), rr(-.8, -.35), () => {
      ell(0, 0, 0, rr(.95, 1.3), rr(.7, .95), .07, pick([57, 57, 48, 58, 47]), { seg: 16, rings: 8, id: ID.TANK });
      for (let s2 = 0; s2 < 4; s2++) ell(rr(-.7, .7), rr(-.45, .45), .07, rr(.15, .3), rr(.12, .22), .02, pick([46, 47, 32]), { seg: 6, rings: 3, id: ID.TANK });
    });
  }
  // right: big Amazon sword leaves fanning out, a second smaller sword, java fern behind
  for (const [cx, cz, nl, sc] of [[11.6, 5.0, 14, 1], [13.9, 3.2, 9, .7]]) for (let n = 0; n < nl; n++) {
    const len = rr(4.0, 7.2) * sc, maxA = Math.asin(Math.min(1, (TANK.x1 - .6 - cx) / len));
    const ang = Math.max(-maxA, -1.0 + n * 2.0 / (nl - 1) + rr(-.08, .08));
    placed([cx, 2.5, cz + rr(-1.2, 1.2)], ang, rr(-.55, -.15), () => {
      limb([0, 0, 0], [0, len * .3, 0], .14, 32, T);
      ell(0, len * .65, 0, .72 * sc + .1, len * .36, .06, pick([34, 34, 33, 35]), { seg: 12, rings: 8, id: ID.TANK });
      limb([0, len * .3, .07], [0, len * .98, .07], .1, 35, T);
    });
  }
  for (let n = 0; n < 10; n++) placed([8.6 + rr(-.8, .8), 2.6, rr(1, 2.6)], rr(-.8, .8), -.2, () => ell(0, 2.2, 0, .42, 2.2, .06, pick([30, 31]), { seg: 10, rings: 6, id: ID.TANK }));
  // cryptocoryne rosettes in front of the rocks: bronze-green wavy leaves
  for (const [cx, cz] of [[-11.2, 7.0], [-0.2, 7.6], [6.4, 7.0], [9.4, 7.8]]) for (let n = 0; n < 8; n++)
    leaf(cx + rr(-.4, .4), 2.5, cz + rr(-.4, .4), -1.1 + n * 2.2 / 7, rr(1.1, 1.8), .3, pick([22, 31, 15, 32]));
  // carpet of small grassy tufts along the front
  for (let n = 0; n < 120; n++) {
    const x = rr(-15.5, 15.5), z = rr(7.4, 8.8);
    if (x > -6.6 && x < -.6 && z < 8) continue;
    for (let b = 0; b < 3; b++) limb([x, 2.45, z], [x + rr(-.3, .3), 2.45 + rr(.45, .9), z + .1], .12, pick([33, 34, 35]), T);
  }
  // floating plants on the surface
  for (let n = 0; n < 46; n++) ell(rr(-15.4, 15.4), TANK.water - .05, rr(.4, 8.6), rr(.25, .5), .06, rr(.2, .4), pick([33, 34, 35]), { seg: 8, rings: 3, id: ID.TANK });
  // airline tube down the back right, bubbles from its end
  limb([13.6, TANK.y1 + 1.2, .8], [13.6, 2.8, .8], .12, 7, T);
  box(13.2, 2.5, .5, 14.0, 2.85, 1.1, 5, T);

  // the shrimp sprite's place, snapped to the pixel grid
  const k = Math.max(1, Math.round(PPU / 15));
  const fa = dot(SPR_FOOT, VR), fb = dot(SPR_FOOT, VU), fc = dot(SPR_FOOT, VF);
  SPR = { a: Math.round(fa * PPU) / PPU, b: Math.round((fb + 17 * k / PPU) * PPU) / PPU, c: fc, k };
  // the notepad, beside the shrimp's head: wooden backing, paper with binding and ruled lines, each word its own layer
  const PW = 24 * k, PH = 18 * k, ox = 37 * k, oy = -2 * k;
  const tl = fromView(SPR.a + ox / PPU, SPR.b - oy / PPU, SPR.c - .5);
  PAD = { tl, k, W: 24, H: 18, ox, oy };
  const br = add(tl, [PW * SU(), -PH * SV(), 0]);
  box(tl[0] - .1, br[1] - .1, tl[2] - .3, br[0] + .1, tl[1] + .1, tl[2] - .1, 16, T);
  limb([(tl[0] + br[0]) / 2, tl[1] - .3, tl[2] - .25], [(tl[0] + br[0]) / 2, br[1] - .3, tl[2] - 1.1], .14, 15, T);
  const paper = grid(PW, PH, 'p');
  fillRect(paper, 0, 0, PW, 2 * k, 'b');
  for (let x = 2 * k; x < PW - k; x += 3 * k) fillRect(paper, x, 0, k, k, 'r');
  for (const y of [12, 16]) fillRect(paper, 1 * k, y * k, PW - 2 * k, k, 'l');
  planeArt(paper.map(r => r.join('')), { p: [8, .82], b: [47, .8], r: [6, .8], l: [53, .82] }, tl, .06, { u: 1, id: ID.TANK });
  PAGE.forEach((w, i) => {
    const L = grid(PW, PH); stamp(L, w.rows, w.x * k, w.y * k, k);
    planeArt(L.map(r => r.join('')), { '#': [i < 4 ? 50 : 3, .9, GR.WORD + i] }, add(tl, [0, 0, .03]), .03, { u: 1, id: ID.TANK });
  });

  // little red fish (moved every frame), facing +x in their own space
  for (let i = 0; i < N_FISH; i++) {
    const F = { g: GR.FISH + i, id: ID.TANK };
    ell(0, 0, 0, .55, .2, .16, 47, { ...F, seg: 10, rings: 6 });
    limb([.05, .1, .14], [.4, .06, .14], .08, 48, F);
    ell(-.62, 0, 0, .18, .2, .04, 46, { ...F, seg: 6, rings: 4 });
    box(.32, .02, .14, .42, .1, .18, 0, F);
  }
  // bubbles (moved every frame)
  for (let i = 0; i < N_BUB; i++) ell(0, 0, 0, .2 + (i % 3) * .05, .2 + (i % 3) * .05, .2, 54, { g: GR.BUB + i, e: .75, u: 1, seg: 8, rings: 6 });

  buildShrimp();
  return pack();
}

// the writing legs and pencil, drawn in pixels every frame: from the front legs to the pencil tip on the pad
function line2(G, x0, y0, x1, y1, ch) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (G[y0] && x0 >= 0 && x0 < G[y0].length) G[y0][x0] = ch;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function buildArm(sprTL, tipPx) {
  GV = [];
  const k = SPR.k, top = 16 * k, W = 40 * k + PAD.W * k + 40 * k, H = 17 * k + top + 4 * k;
  const G = grid(W, H), T = [tipPx[0], tipPx[1] + top];
  const S = [SHOULDER_PX[0] * k, SHOULDER_PX[1] * k + top];
  const C = [T[0] - PEN_PX[0] * k, T[1] - PEN_PX[1] * k];
  // two-segment leg reaching the claw, knee bending down and forward
  const L1 = 12 * k, dx = C[0] - S[0], dy = C[1] - S[1], D = Math.min(Math.hypot(dx, dy), 2 * L1 - 1);
  const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1), h = Math.sqrt(Math.max(0, L1 * L1 - (D / 2) ** 2));
  let px = -uy, py = ux; if (py < 0) { px = -px; py = -py; }
  const E = [S[0] + ux * D / 2 + px * h, S[1] + uy * D / 2 + py * h], Cc = [S[0] + ux * D, S[1] + uy * D];
  for (let t = 0; t < k; t++) { line2(G, S[0] + t, S[1], E[0] + t, E[1], 'l'); line2(G, E[0] + t, E[1], Cc[0] + t, Cc[1], 'l'); }
  // pencil, two pixels thick: graphite point, sharpened wood, yellow body, ferrule, pink eraser
  const len = Math.hypot(...PEN_PX), vx = PEN_PX[0] / len, vy = PEN_PX[1] / len;
  for (let t = 0; t <= 13 * k; t += .5) {
    const ch = t < 1 * k ? 'G' : t < 3 * k ? 'w' : t < 11 * k ? 'y' : t < 12 * k ? 'f' : 'r';
    const x = T[0] - vx * t, y = T[1] - vy * t;
    for (let o = 0; o < 2 * k; o++) { const X = Math.round(x) + (t < 1 * k ? 0 : o - (o >> 1)), Y = Math.round(y) - (o & 1) * (t < 1 * k ? 0 : 1); if (G[Y] && X >= 0 && X < W) G[Y][X] = ch; }
  }
  for (let t = 0; t < 2 * k; t++) for (let u = 0; u < 2 * k; u++) { const X = Math.round(Cc[0]) + t - k, Y = Math.round(Cc[1]) + u - k; if (G[Y] && G[Y][X] !== undefined) G[Y][X] = 'c'; }
  const front = add(sprTL, add(scl(VU, top / PPU), scl(VF, .25)));
  planeArt(G.map(r => r.join('')), { l: [28, .95], c: [28, .95], G: [0, 0], w: [19, .95], y: [61, .95], f: [6, .95], r: [57, .95] }, front, .05, { id: ID.SHRIMP, u: 1 });
  return pack();
}

// ---- camera ----
// Angled but pixel-clean: with sin(pitch) = tan(yaw) = 0.2, edges going back into the room step exactly
// 1:1 on screen and left-right edges step a steady 1:25, so lines keep even runs instead of stray pixels.
const PITCH = Math.asin(0.2), YAW = Math.atan(0.2);
const VR = [Math.cos(YAW), 0, -Math.sin(YAW)];
const VU = [-Math.sin(YAW) * Math.sin(PITCH), Math.cos(PITCH), -Math.cos(YAW) * Math.sin(PITCH)];
const VF = [Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH)];
const FACE = [...VR, 0, ...VU, 0, ...VF, 0, 0, 0, 0, 1];
// move a point onto the screen-pixel grid without changing its depth
function snapView(p) {
  const a = Math.round(dot(p, VR) * PPU) / PPU, b = Math.round(dot(p, VU) * PPU) / PPU, c = dot(p, VF);
  return add(add(scl(VR, a), scl(VU, b)), scl(VF, c));
}
const fitPPU = (halfW, halfH, aspect, lowH) => Math.max(1, Math.floor(lowH / (2 * Math.max(halfH, halfW / aspect))));
function camera(tgtIn, aspect, lowH) {
  // whole pixels per world unit, and the view snapped to that grid, so edges land on the same pixels every frame
  const zoom = lowH / (2 * PPU);
  const tgt = snapView(tgtIn);
  const eye = add(tgt, scl(VF, 130));
  return { vp: M4.mul(M4.ortho(-zoom * aspect, zoom * aspect, -zoom, zoom, 1, 280), M4.lookAt(eye, tgt, [0, 1, 0])), range: 279 };
}
function project(vp, p) {
  const x = vp[0]*p[0] + vp[4]*p[1] + vp[8]*p[2] + vp[12];
  const y = vp[1]*p[0] + vp[5]*p[1] + vp[9]*p[2] + vp[13];
  const w = vp[3]*p[0] + vp[7]*p[1] + vp[11]*p[2] + vp[15];
  return [(x / w + 1) / 2, (1 - y / w) / 2];
}
const hash = n => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };


// ---- WebGPU renderer (same pipeline as the room: light, 64-colour snap, Bayer dither, depth outlines) ----
const SCENE_WGSL = `
struct Cam { vp: mat4x4f, sunDir: vec4f, sunCol: vec4f, amb: vec4f, lights: array<vec4f, 16>, misc: vec4f };
@group(0) @binding(0) var<uniform> cam: Cam;
@group(0) @binding(1) var<storage, read> gm: array<mat4x4f, ${NG}>;
@group(0) @binding(2) var<storage, read> gp: array<vec4f, ${NG}>;
@group(0) @binding(3) var<storage, read> ramp: array<u32, 176>;
@group(0) @binding(4) var<storage, read> palRGB: array<vec4f, 64>;
@group(0) @binding(5) var<storage, read> palLab: array<vec4f, 64>;
struct VIn { @location(0) pos: vec3f, @location(1) nrm: vec3f, @location(2) col: vec3f, @location(3) emis: f32, @location(4) grp: u32, @location(5) oid: u32 };
struct VOut { @builtin(position) clip: vec4f, @location(0) wpos: vec3f, @location(1) nrm: vec3f, @location(2) col: vec3f,
  @location(3) @interpolate(flat) emis: f32, @location(4) @interpolate(flat) oid: u32, @location(5) @interpolate(flat) mat: u32 };
@vertex fn vs(v: VIn) -> VOut {
  let g = v.grp & 255u;
  let m = gm[g];
  let wp = m * vec4f(v.pos, 1.0);
  var o: VOut;
  o.clip = cam.vp * wp;
  o.wpos = wp.xyz;
  o.nrm = (m * vec4f(v.nrm, 0.0)).xyz;
  o.col = v.col;
  o.emis = v.emis * gp[g].x;
  o.oid = v.oid;
  o.mat = v.grp >> 8u;
  return o;
}
fn lumL(c: vec3f) -> f32 {
  let lin = select(pow((c + vec3f(0.055)) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045));
  let l = pow(max(0.4122214708 * lin.r + 0.5363325363 * lin.g + 0.0514459929 * lin.b, 0.0), 1.0 / 3.0);
  let m = pow(max(0.2119034982 * lin.r + 0.6806995451 * lin.g + 0.1073969566 * lin.b, 0.0), 1.0 / 3.0);
  let s = pow(max(0.0883024619 * lin.r + 0.2817188376 * lin.g + 0.6299787005 * lin.b, 0.0), 1.0 / 3.0);
  return 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
}
struct FOut { @location(0) color: vec4f, @location(1) id: u32 };
@fragment fn fs(i: VOut) -> FOut {
  let n = normalize(i.nrm);
  var l = cam.amb.rgb + max(dot(n, cam.sunDir.xyz), 0.0) * cam.sunCol.rgb;
  let nl = u32(cam.misc.x);
  for (var k = 0u; k < nl; k = k + 1u) {
    let lp = cam.lights[k * 2u];
    let lc = cam.lights[k * 2u + 1u];
    let d = lp.xyz - i.wpos;
    let dist = length(d);
    let att = clamp(1.0 - dist / lp.w, 0.0, 1.0);
    l = l + lc.rgb * att * att * (0.3 + 0.7 * max(dot(n, d / max(dist, 0.0001)), 0.0));
  }
  let unlit = ((i.mat >> 9u) & 1u) == 1u;
  // rounded objects: glow shaded by how much the surface faces the key light (upper left, toward the viewer)
  var em = i.emis;
  if (((i.mat >> 10u) & 1u) == 1u) {
    let key = normalize(vec3f(${VF.join(',')}) + vec3f(-0.55, 0.35, 0.0));
    em = em * (0.35 + 0.8 * max(dot(n, key), 0.0));
  }
  let L = lumL(select(max(i.col * l, i.col * em), i.col * em, unlit));
  // pick a shade from this material's ramp only
  let r = i.mat & 255u;
  let base = 16u + r * 10u;
  let cnt = ramp[r];
  var k = 0u;
  for (var j = 1u; j < cnt; j = j + 1u) { if (palLab[ramp[base + j]].x <= L) { k = j; } }
  var pick = k;
  if (k + 1u < cnt) {
    let a = palLab[ramp[base + k]].x;
    let b = palLab[ramp[base + k + 1u]].x;
    let f = (L - a) / max(b - a, 0.0001);
    if (((i.mat >> 8u) & 1u) == 1u) {
      // large flat areas only: one 50% checker between two neighbouring shades, never a gradient of patterns
      let px = vec2u(i.clip.xy);
      let checker = ((px.x + px.y) & 1u) == 1u;
      if (f > 0.67 || (f > 0.33 && checker)) { pick = k + 1u; }
    } else if (f > 0.5) { pick = k + 1u; }
  }
  var o: FOut;
  o.color = vec4f(palRGB[ramp[base + pick]].rgb, 1.0);
  o.id = (i.oid & 255u) | (r << 8u) | (pick << 16u);
  return o;
}`;
const QUANT_WGSL = `
struct PP { lowW: f32, lowH: f32, depthRange: f32, edge: f32, bg0: vec4f, bg1: vec4f };
@group(0) @binding(0) var colTex: texture_2d<f32>;
@group(0) @binding(1) var depTex: texture_depth_2d;
@group(0) @binding(2) var<uniform> pp: PP;
@group(0) @binding(3) var idTex: texture_2d<u32>;
@group(0) @binding(4) var<storage, read> ramp: array<u32, 176>;
@group(0) @binding(5) var<storage, read> palRGB: array<vec4f, 64>;
fn dep(p: vec2i) -> f32 {
  let q = clamp(p, vec2i(0, 0), vec2i(i32(pp.lowW) - 1, i32(pp.lowH) - 1));
  return textureLoad(depTex, q, 0);
}
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return vec4f(p[i], 0.0, 1.0);
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2i(pos.xy);
  let dc = dep(p);
  if (dc >= 1.0) { return vec4f(palRGB[1].rgb, 1.0); }
  var c = textureLoad(colTex, p, 0).rgb;
  // selective outline: only the pixel on the near side of a depth step is darkened, using its own ramp.
  // Where the step faces the light (above) it drops one shade; elsewhere two.
  let th = pp.edge / pp.depthRange;
  let up = dep(p - vec2i(0, 1)) - dc > th;
  let dn = dep(p + vec2i(0, 1)) - dc > th;
  let lf = dep(p - vec2i(1, 0)) - dc > th;
  let rt = dep(p + vec2i(1, 0)) - dc > th;
  if (up || dn || lf || rt) {
    let idv = textureLoad(idTex, p, 0).x;
    let r = (idv >> 8u) & 255u;
    let k = (idv >> 16u) & 255u;
    let d = select(2u, 1u, up && !dn && !lf && !rt);
    let nk = select(0u, k - d, k >= d);
    c = palRGB[ramp[16u + r * 10u + nk]].rgb;
  }
  return vec4f(c, 1.0);
}`;
const BLIT_WGSL = `
@group(0) @binding(0) var lowTex: texture_2d<f32>;
@group(0) @binding(1) var<uniform> sc: vec4f;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return vec4f(p[i], 0.0, 1.0);
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2i(floor(pos.xy / sc.x));
  return textureLoad(lowTex, min(p, vec2i(i32(sc.y) - 1, i32(sc.z) - 1)), 0);
}`;

function createRenderer(device, outFormat) {
  const U = GPUBufferUsage, T = GPUTextureUsage;
  let geo, vbuf, dbuf = null;
  function build() {
    if (vbuf) vbuf.destroy();
    geo = buildScene();
    vbuf = device.createBuffer({ size: geo.buffer.byteLength, usage: U.VERTEX | U.COPY_DST });
    device.queue.writeBuffer(vbuf, 0, geo.buffer);
  }
  build();
  const camBuf = device.createBuffer({ size: 384, usage: U.UNIFORM | U.COPY_DST });
  const gmBuf = device.createBuffer({ size: NG * 64, usage: U.STORAGE | U.COPY_DST });
  const gpBuf = device.createBuffer({ size: NG * 16, usage: U.STORAGE | U.COPY_DST });
  const ppBuf = device.createBuffer({ size: 48, usage: U.UNIFORM | U.COPY_DST });
  const scBuf = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
  const palRGB = new Float32Array(256), palLab = new Float32Array(256);
  PAL.forEach((c, i) => { palRGB.set([...c, 1], i * 4); palLab.set([...oklab(c), 0], i * 4); });
  const rgbBuf = device.createBuffer({ size: 1024, usage: U.STORAGE | U.COPY_DST }); device.queue.writeBuffer(rgbBuf, 0, palRGB);
  const labBuf = device.createBuffer({ size: 1024, usage: U.STORAGE | U.COPY_DST }); device.queue.writeBuffer(labBuf, 0, palLab);
  const pickBuf = device.createBuffer({ size: 256, usage: U.MAP_READ | U.COPY_DST });
  const rampBuf = device.createBuffer({ size: RAMP_DATA.byteLength, usage: U.STORAGE | U.COPY_DST }); device.queue.writeBuffer(rampBuf, 0, RAMP_DATA);

  const sm = device.createShaderModule({ code: SCENE_WGSL });
  const scenePipe = device.createRenderPipeline({ layout: 'auto',
    vertex: { module: sm, entryPoint: 'vs', buffers: [{ arrayStride: 48, attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32x3' }, { shaderLocation: 3, offset: 36, format: 'float32' },
      { shaderLocation: 4, offset: 40, format: 'uint32' }, { shaderLocation: 5, offset: 44, format: 'uint32' }] }] },
    fragment: { module: sm, entryPoint: 'fs', targets: [{ format: 'rgba16float' }, { format: 'r32uint' }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' } });
  const qm = device.createShaderModule({ code: QUANT_WGSL });
  const quantPipe = device.createRenderPipeline({ layout: 'auto', vertex: { module: qm, entryPoint: 'vs' },
    fragment: { module: qm, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] }, primitive: { topology: 'triangle-list' } });
  const bm = device.createShaderModule({ code: BLIT_WGSL });
  const blitPipe = device.createRenderPipeline({ layout: 'auto', vertex: { module: bm, entryPoint: 'vs' },
    fragment: { module: bm, entryPoint: 'fs', targets: [{ format: outFormat }] }, primitive: { topology: 'triangle-list' } });
  const sceneBind = device.createBindGroup({ layout: scenePipe.getBindGroupLayout(0), entries: [
    { binding: 0, resource: { buffer: camBuf } }, { binding: 1, resource: { buffer: gmBuf } }, { binding: 2, resource: { buffer: gpBuf } },
    { binding: 3, resource: { buffer: rampBuf } }, { binding: 4, resource: { buffer: rgbBuf } }, { binding: 5, resource: { buffer: labBuf } }] });

  let tg = null, lowW = 0, lowH = 0, pickBusy = false;
  function resize(w, h, scale) {
    if (tg) for (const k of ['col', 'id', 'dep', 'low']) tg[k].destroy();
    lowW = w; lowH = h;
    const mk = (format, usage) => device.createTexture({ size: [w, h], format, usage });
    tg = { col: mk('rgba16float', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING), id: mk('r32uint', T.RENDER_ATTACHMENT | T.COPY_SRC | T.TEXTURE_BINDING),
           dep: mk('depth32float', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING), low: mk('rgba8unorm', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING) };
    tg.quantBind = device.createBindGroup({ layout: quantPipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: tg.col.createView() }, { binding: 1, resource: tg.dep.createView() }, { binding: 2, resource: { buffer: ppBuf } },
      { binding: 3, resource: tg.id.createView() }, { binding: 4, resource: { buffer: rampBuf } }, { binding: 5, resource: { buffer: rgbBuf } }] });
    tg.blitBind = device.createBindGroup({ layout: blitPipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: tg.low.createView() }, { binding: 1, resource: { buffer: scBuf } }] });
    device.queue.writeBuffer(scBuf, 0, new Float32Array([scale, w, h, 0]));
  }
  function render(view, cam, st, dyn) {
    const cb = new Float32Array(96);
    cb.set(cam.vp, 0); cb.set([...st.sunDir, 0], 16); cb.set([...st.sunCol, 0], 20); cb.set([...st.amb, 0], 24);
    st.lights.slice(0, 8).forEach((L, i) => { cb.set([L[0], L[1], L[2], L[3]], 28 + i * 8); cb.set([L[4], L[5], L[6], 0], 32 + i * 8); });
    cb[92] = Math.min(8, st.lights.length);
    device.queue.writeBuffer(camBuf, 0, cb);
    device.queue.writeBuffer(gmBuf, 0, st.gm);
    device.queue.writeBuffer(gpBuf, 0, st.gp);
    device.queue.writeBuffer(ppBuf, 0, new Float32Array([lowW, lowH, cam.range, 0.55, ...st.bg0, 1, ...st.bg1, 1]));
    const enc = device.createCommandEncoder();
    const p1 = enc.beginRenderPass({
      colorAttachments: [
        { view: tg.col.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } },
        { view: tg.id.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }],
      depthStencilAttachment: { view: tg.dep.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store' } });
    p1.setPipeline(scenePipe); p1.setBindGroup(0, sceneBind); p1.setVertexBuffer(0, vbuf); p1.draw(geo.count);
    if (dyn && dyn.count) {
      if (!dbuf || dbuf.size < dyn.buffer.byteLength) { if (dbuf) dbuf.destroy(); dbuf = device.createBuffer({ size: Math.max(65536, dyn.buffer.byteLength), usage: U.VERTEX | U.COPY_DST }); }
      device.queue.writeBuffer(dbuf, 0, dyn.buffer); p1.setVertexBuffer(0, dbuf); p1.draw(dyn.count);
    }
    p1.end();
    const p2 = enc.beginRenderPass({ colorAttachments: [{ view: tg.low.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    p2.setPipeline(quantPipe); p2.setBindGroup(0, tg.quantBind); p2.draw(3); p2.end();
    const p3 = enc.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    p3.setPipeline(blitPipe); p3.setBindGroup(0, tg.blitBind); p3.draw(3); p3.end();
    device.queue.submit([enc.finish()]);
  }
  async function pickAt(x, y) {
    if (pickBusy) return -1;
    if (!tg || x < 0 || y < 0 || x >= lowW || y >= lowH) return 0;
    pickBusy = true;
    const enc = device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: tg.id, origin: { x, y } }, { buffer: pickBuf, bytesPerRow: 256 }, [1, 1]);
    device.queue.submit([enc.finish()]);
    await pickBuf.mapAsync(GPUMapMode.READ);
    const v = new Uint32Array(pickBuf.getMappedRange())[0] & 255;
    pickBuf.unmap(); pickBusy = false;
    return v;
  }
  return { resize, render, pick: pickAt, rebuild: build };
}

// ============================================================ app
(async () => {
  const stage = document.getElementById('sd-stage'), canvas = document.getElementById('sd-canvas'), msg = document.getElementById('sd-msg');
  if (!stage || !canvas || !msg) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fail = text => { msg.textContent = text; msg.classList.add('show'); canvas.style.display = 'none'; };
  if (!navigator.gpu) return fail('The shrimp’s tank needs WebGPU (recent Chrome, Edge or Safari). The posts below are all here.');
  let device, ctx, format, R;
  let pageNo = 1;
  PAGE = makePage(pageNo);
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return fail('WebGPU is on, but no graphics adapter was found.');
    device = await adapter.requestDevice();
    ctx = canvas.getContext('webgpu');
    format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: 'opaque' });
    R = createRenderer(device, format);
  } catch (e) { return fail('WebGPU could not start here (' + e.message + ').'); }
  device.lost.then(info => fail('The graphics device was lost (' + info.message + '). Reload to restart.'));

  // ---- sizing: even low-res buffer, whole pixels per world unit ----
  const HALF_W = 18.4, HALF_H = 7.7, TARGET = [0, 6.8, 5];
  let lowW = 320, lowH = 320, scale = 3;
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const dw = Math.max(1, stage.clientWidth * dpr), dh = Math.max(1, stage.clientHeight * dpr);
    scale = Math.max(2, Math.round(dh / 300));
    lowW = Math.max(16, Math.floor(dw / scale / 2) * 2); lowH = Math.max(16, Math.floor(dh / scale / 2) * 2);
    canvas.width = lowW * scale; canvas.height = lowH * scale;
    canvas.style.width = (lowW * scale / dpr) + 'px'; canvas.style.height = (lowH * scale / dpr) + 'px';
    R.resize(lowW, lowH, scale);
    const ppu = fitPPU(HALF_W, HALF_H, lowW / lowH, lowH);
    if (ppu !== PPU) { PPU = ppu; R.rebuild(); }
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  // ---- writing: one word at a time, pencil tip travelling along it ----
  const vis = new Array(MAX_WORDS).fill(false);
  let wi = 0, w0 = 0, pauseAt = -1;
  const wordDur = w => .35 + w.w * .09;
  const REST = [18, 15];
  if (reduce) { PAGE.forEach((_, i) => vis[i] = true); wi = PAGE.length; }

  function newPage() {
    pageNo++; PAGE = makePage(pageNo); R.rebuild();
    vis.fill(false); wi = 0; pauseAt = -1;
    if (reduce) { PAGE.forEach((_, i) => vis[i] = true); wi = PAGE.length; }
  }
  // pencil tip, in pad pixels (before scaling)
  function tipAt(t) {
    if (wi >= PAGE.length) return REST;
    const w = PAGE[wi], f = Math.min(1, (t - w0) / wordDur(w));
    const wig = Math.sin(t * 38) * .9 + Math.sin(t * 23) * .5;
    return [w.x + f * w.w, w.y + 1 + wig * .6 + (w.rows.length === 5 ? 1.5 : 0)];
  }

  // ---- click the shrimp: a hop, glasses pushed up, a glint ----
  let hopAt = -10;
  const now = () => performance.now() / 1000;

  function frameState(t, f) {
    const gm = new Float32Array(NG * 16), gp = new Float32Array(NG * 4);
    for (let g = 0; g < NG; g++) { gm.set(M4.id(), g * 16); gp[g * 4] = 1; }
    // writing progress
    if (!reduce) {
      if (wi < PAGE.length) {
        if (t - w0 >= wordDur(PAGE[wi])) { vis[wi] = true; wi++; w0 = t; if (wi >= PAGE.length) pauseAt = t; }
      } else if (pauseAt >= 0 && t - pauseAt > 3) newPage(), (w0 = t);
    }
    const tip = tipAt(t), k = SPR.k;
    // the shrimp shuffles along the rock with its pencil, and hops when clicked (all in whole pixels)
    const hp = t - hopAt, hopPx = hp < .5 ? Math.round(Math.sin(hp / .5 * Math.PI) * 4 * k) : 0;
    const slidePx = reduce ? 0 : Math.round((tip[0] - 12) * .7 * k);
    const sprTL = fromView(SPR.a + slidePx / PPU, SPR.b + hopPx / PPU, SPR.c);
    const tipPx = [PAD.ox - slidePx + Math.round(tip[0] * k), PAD.oy - hopPx + Math.round(tip[1] * k)];
    gm.set(M4.tr(...sprTL), GR.SHRIMP * 16);
    const push = hp < .9 && hp > .1 ? k : 0;
    gm.set(M4.tr(...add(sprTL, scl(VU, push / PPU))), GR.GLASS * 16);
    // plants sway in clumps around their roots
    for (let i = 0; i < N_GRASS; i++) {
      const a = reduce ? 0 : Math.sin(t * .9 + i * 1.3) * .045, P = GRASS_PIV[i];
      gm.set(chain(M4.tr(...P), [Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], M4.tr(...scl(P, -1))), (GR.GRASS + i) * 16);
    }
    // little red fish cruise back and forth, turning at the ends
    for (let i = 0; i < N_FISH; i++) {
      const sp = .045 + (i % 3) * .012, ph = i * .29, u = (t * sp + ph) % 1, tri = u < .5 ? u * 2 : 2 - u * 2, dir = u < .5 ? 1 : -1;
      const x = reduce ? -10 + i * 4 : -14 + tri * 28, y = 6.2 + (i % 3) * 1.3 + Math.sin(t * 1.4 + i) * .2, z = 2.2 + (i % 2) * 1.6;
      gm.set(chain(M4.tr(...snapView([x, y, z])), M4.ry(dir > 0 ? 0 : Math.PI)), (GR.FISH + i) * 16);
    }
    // bubbles rise from the airstone and pop at the surface
    for (let i = 0; i < N_BUB; i++) {
      const u = reduce ? (i + .5) / N_BUB : ((t * .16 + i / N_BUB) % 1);
      const y = 3.0 + u * (TANK.water - 3.3);
      gm.set(M4.tr(...snapView([13.6 + Math.sin(t * 3 + i * 2) * .25, y, 1.4])), (GR.BUB + i) * 16);
    }
    for (let i = 0; i < MAX_WORDS; i++) if (!vis[i] || i >= PAGE.length) gm.set(M4.sc(0, 0, 0), (GR.WORD + i) * 16);
    const lights = [
      [-8, 13, 5, 18, .9, .9, .85],
      [8, 13, 5, 18, .9, .9, .85],
      [0, 6, 18, 30, .3, .35, .42],
      [-3, 7, 11, 1, 0, 0, 0]
    ];
    return { gm, gp, lights, sprTL, tipPx, sunDir: norm([-0.25, 0.8, 0.55]), sunCol: [.22, .24, .26], amb: [.14, .15, .2], bg0: [0, 0, 0], bg1: [0, 0, 0] };
  }

  let lastStep = -1;
  // Only draw while the tank is on screen, so scrolling through posts costs nothing
  let onScreen = true;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(stage);
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!onScreen || document.hidden) return;
    const t = ts / 1000, step = Math.floor(t * 20);
    if (step === lastStep) return;
    lastStep = step;
    if (w0 === 0) w0 = t;
    const st = frameState(t, step);
    const cam = camera(TARGET, lowW / lowH, lowH);
    R.render(ctx.getCurrentTexture().createView(), cam, st, buildArm(st.sprTL, st.tipPx));
  }
  requestAnimationFrame(loop);

  const toLow = e => { const r = canvas.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * lowW), Math.floor((e.clientY - r.top) / r.height * lowH)]; };
  let lastMove = 0;
  canvas.addEventListener('pointermove', async e => {
    if (e.pointerType !== 'mouse' || performance.now() - lastMove < 50) return;
    lastMove = performance.now();
    const id = await R.pick(...toLow(e));
    if (id >= 0) canvas.classList.toggle('hot', id === ID.SHRIMP);
  });
  canvas.addEventListener('click', async e => {
    let id = -1; for (let i = 0; i < 5 && id < 0; i++) { id = await R.pick(...toLow(e)); if (id < 0) await new Promise(r => setTimeout(r, 16)); }
    if (id === ID.SHRIMP) hopAt = now();
  });
  canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { hopAt = now(); e.preventDefault(); } });
})();
