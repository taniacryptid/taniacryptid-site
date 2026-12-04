// Chapter select on the My story page: a WebGPU pixel-art room where each chapter is a cartridge.
// Chapters are written in the admin editor (My story → Chapter select) and arrive as JSON in the page.
// Without WebGPU the CH buttons and the manual below the stage still work on their own.
const ROOT = document.getElementById('chapter-select');
const $ = id => document.getElementById(id);
let CHAPTERS = [];
try { CHAPTERS = JSON.parse($('cs-data').textContent); } catch { CHAPTERS = []; }
CHAPTERS = CHAPTERS.map((c, i) => ({ ...c, num: String(i + 1).padStart(2, '0') }));

// ---- palette (same 64 colors as Tania's room) ----
const HEX = [
 '#0d0b14','#1b1824','#2c2836','#423c4a','#5e5763','#807a80','#a8a29e','#d2cdc4',
 '#f4efe2','#e9e1cc','#d9cdb0','#c2b394','#fffaf0','#a8977a',
 '#4a2516','#6e3a1f','#93542a','#b5713a','#cf9153','#e6b679',
 '#2e1a12','#4d2f20','#714a31',
 '#2e0f24','#4f1739','#74214f','#9a2f66','#bd4a83','#d97aa6',
 '#0f2a1c','#17432a','#1f6136','#2f8a3e','#4fb24a','#8bd45a','#c9ec7c',
 '#2a1f5e','#5a43a8','#9a84e6','#3f8a80',
 '#5c1e0c','#9a3612','#d9561a','#f2862a','#ffc157',
 '#3d0a10','#7a1220','#b8202e','#e5484b',
 '#0f1d3a','#1d3a6e','#2f62a8','#4f93d6','#8cc6ee','#cbe9f7',
 '#8c3e66','#d06a9a','#f2a2c0','#ffd6e4',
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
const OWN = [[0,1,2,3,4,5,6,7,8,12],[9,10,11,13],[14,15,16,17,18,19],[20,21,22],[23,24,25,26,27,28],[29,30,31,32,33,34,35],
  [36,37,38,62,63],[39],[40,41,42,43,44],[45,46,47,48],[49,50,51,52,53,54],[55,56,57,58],[59,60,61]];
const RAMPS = [
  [0,1,2,3,4,5,6,7,8,12],          // neutral / metal
  [0,1,2,3,4,13,11,10,9,12],       // cream walls
  [0,20,14,15,16,17,18,19],        // light wood
  [0,1,20,21,22,17,18],            // walnut
  [0,23,24,25,26,27,28,57,58],     // plum
  [0,29,30,31,32,33,34,35],        // green
  [0,1,36,62,37,63,38],            // violet
  [0,49,39,53,54],                 // teal
  [0,45,40,41,42,43,44,12],        // orange
  [0,23,45,46,47,48,57,58],        // red
  [0,36,49,50,51,52,53,54,12],     // blue
  [0,23,24,55,56,57,58,12],        // pink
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

// ---- groups and pick ids ----
const GR = { STATIC:0, CART:1, CRT:9, BULBS:10, SIGN:11, LAVA:12, BLOB:13, EYES:16, LED:17, CRTBAR:18 };
const NG = 24;
const ID = { CONSOLE:5, TV:6, CART:10 };
const MAXC = 8;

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

// ---- pixel sprites ----
const SKULL = ["...bbbbbbb...",".bbhhbbbbbbb.","bbhhbbbbbbbss","bhbbbbbbbbbss","bbbbbbbbbbbss","bbeeebbbeeebs","bbeeebbbeeess",
 "bbbebbbbbebss","bbbbbbebbbbss",".bbbbeeebbss.","..bbbbbbbss..","..bwbwbwbws..","..bebebebes..","...bbbbbss..."];
const SIT_CAT = [".#...#...",".##.##...",".#####...",".#g#g#...",".#####...","..###....",".#####...","#######..","#######.#","#######.#","########.",".######.."];
const ICONS = {
  star:  ["...#...","..###..","#######",".#####.","..###..",".##.##.","##...##"],
  heart: [".##.##.","#######","#######",".#####.","..###..","...#...","......."],
  skull: [".#####.","#######","#..#..#","#######",".##.##.",".#####.",".#.#.#."],
  cat:   ["#.....#","##...##","#######","#.###.#","#######",".#####.","..###.."],
  bolt:  ["....##.","...##..","..##...",".#####.","...##..","..##...",".##...."],
  moon:  ["..###..",".##....","##.....","##.....","##.....",".##....","..###.."],
  ghost: [".#####.","#######","#.##.##","#######","#######","#######","#.#.#.#"],
  q:     [".#####.","##...##",".....##","...###.","...##..",".......","...##.."]
};
// cherry shrimp sprite from The Filter Feed (thefilterfeed.netlify.app/game)
const SHRIMP = [
 '..............33333333333333............',
 '............33..............33..........',
 '...........3..................3.........',
 '.................1111111111111.3........',
 '..............11133344444443331.3...11..',
 '...........1113334222222222233111111....',
 '.........113342222122221222222233O......',
 '.......113342122212222122222222heO......',
 '......134222222222222222222222eeO333333.',
 '.....1342221222122212222222222222O......',
 '.....122OOOOOOOOOOOO11111111111O333.....',
 '....1222O.3..3..3..OOOOOOOOOOO....333...',
 '....122O..2..2..2..3.3..3.3..3..........',
 '...1221O...........2..2..2..2...........',
 '..132221O.........1...1..1..1...........',
 '.132O.12O...............................',
 '.OO....O................................'];
const SHELLS = { gray:[6,5], black:[2,1], purple:[63,62], blue:[52,51], green:[33,31], orange:[43,42] };
const F5 = {
  '0':['###','#.#','#.#','#.#','###'],'1':['.#.','##.','.#.','.#.','###'],'2':['###','..#','###','#..','###'],'3':['###','..#','.##','..#','###'],
  '4':['#.#','#.#','###','..#','..#'],'5':['###','#..','###','..#','###'],'6':['###','#..','###','#.#','###'],'7':['###','..#','.#.','.#.','.#.'],
  '8':['###','#.#','###','#.#','###'],'9':['###','#.#','###','..#','###'],
  A:['.#.','#.#','###','#.#','#.#'],C:['###','#..','#..','#..','###'],E:['###','#..','##.','#..','###'],H:['#.#','#.#','###','#.#','#.#'],
  L:['#..','#..','#..','#..','###'],P:['##.','#.#','##.','#..','#..'],R:['##.','#.#','##.','#.#','#.#'],S:['###','#..','###','..#','###'],
  T:['###','.#.','.#.','.#.','.#.'],' ':['..','..','..','..','..'],
  I:['###','.#.','.#.','.#.','###'],M:['#...#','##.##','#.#.#','#...#','#...#'],U:['#.#','#.#','#.#','#.#','###'],
  B:['##.','#.#','##.','#.#','##.'],G:['###','#..','#.#','#.#','###']
};
function text5(str) {
  const rows = ['','','','',''];
  [...str.toUpperCase()].forEach((ch, i) => { const g = F5[ch] || F5[' ']; g.forEach((r, j) => rows[j] += r + (i < str.length - 1 ? '.' : '')); });
  return rows;
}

// ---- layout ----
const N = Math.min(MAXC, CHAPTERS.length);
const LAVA_X = -3.0, LAVA_Z = 4.4, LAVA_R0 = .98, LAVA_R1 = .52, LAVA_H = 4.6;
const RACK_W = 22.4, SPACING = RACK_W / Math.max(N, 1);
const restPos = k => [SPACING * (k + .5), 6.6, 4.0];
const SLOT = [26.75, 6.2, 6.0];
const SCREEN = { x0: 33.2, y0: 9.4, x1: 43.3, y1: 16.4, z: 6.12 };
const wireY = x => 21.2 - 1.2 * Math.sin(Math.PI * (x + 6) / 52);

// one chunky cartridge in local coords: bottom centre at the origin, label facing +z.
// The lower section (3.2 x 1.04) drops into the console slot (3.4 x 1.2); the wider upper body rests on the rim.
// Every edge sits on whole screen pixels and the cartridge faces the camera, so the label art stays crisp.
function cartridge(k, ch) {
  const g = GR.CART + k, id = ID.CART + k, O = { g, id };
  const [sh, shd] = SHELLS[ch.shell] || SHELLS.gray;
  const qb = (x0, y0, z0, x1, y1, z1, c, o) => box(q(x0), q(y0), z0, q(x1), q(y1), z1, c, o);
  qb(-1.6, 0, -.52, 1.6, 1.95, .52, sh, O);
  for (let i = 0; i < 3; i++) { const y = q(.4 + i * .4); box(q(-1.3), y, .52, q(1.3), y + PX(1), .56, shd, O); }
  qb(-1.8, 1.95, -.62, 1.8, 4.9, .62, sh, O);
  box(q(-1.85), q(1.95), -.66, q(1.85), q(1.95) + PX(2), .66, shd, O);
  qb(-1.65, 4.9, -.55, 1.65, 5.25, .55, sh, O);
  // label: one pixel grid (border, red ground, mustard band with the number, icon) on the front face
  const kd = Math.max(1, Math.round(.1 * PPU)), ki = Math.max(1, Math.round(.15 * PPU));
  const LW = Math.round(3.0 / SU()) & ~1, LH = Math.round((4.7 - 2.35) / SV());
  const lab = grid(LW + 2, LH + 2, 'k');
  fillRect(lab, 1, 1, LW, LH, 'r');
  const bandH = 5 * kd + 2;
  fillRect(lab, 1, 1, LW, bandH, 'y');
  const num = text5(String(ch.num).slice(0, 2));
  stamp(lab, num, 1 + Math.floor((LW - num[0].length * kd) / 2), 2, kd, 'd');
  let kk = ki; while (kk > 1 && 7 * kk + 2 > LH - bandH) kk--;
  const icon = ICONS[ch.icon] || ICONS.q;
  const m = Math.max(1, Math.floor((LH - bandH - 7 * kk) / 2));
  stamp(lab, icon, 1 + Math.floor((LW - 7 * kk) / 2), 1 + bandH + m, kk, 'i');
  const feat = lab.map(r => r.map(c => (c === 'd' || c === 'i') ? '#' : '.').join(''));
  planeArt(lab.map(r => r.join('')), { k: [0, 0, g], r: [47, .7, g], y: [61, .7, g], d: [46, .7, g], i: [61, .8, g] },
    [-(LW / 2 + 1) * SU(), q(4.7) + SV(), .68], .06, { id, u: 1, breakGrid: feat });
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

function buildScene() {
  GV = []; srand(4242);
  // wall, floor
  box(-9, -2, -1, 54, 30, 0, 9);
  box(-9, -2, 0, 54, 0, 16, 15);
  box(-9, 0, 0, 54, .7, .25, 12);

  // long walnut media console
  box(-6, 5.6, 0, 46, 6.2, 10, 22);
  box(-6, 5.45, 0, 46, 5.6, 10.1, 21);
  box(-5.6, 0, .4, 45.6, 5.45, 9.6, 21);
  for (let x = -5.2; x < 45.2; x += .5) box(x, .4, 9.6, x + .22, 5.2, 9.68, 20);
  for (const x of [-5.4, 44.9]) box(x, 0, 9, x + .5, 1, 9.8, 20);

  // cartridge rack
  box(0, 6.2, 1.5, RACK_W, 6.6, 6.2, 19);
  box(0, 6.6, 1.5, RACK_W, 9.4, 2.1, 18);
  box(0, 6.6, 5.6, RACK_W, 7.0, 6.2, 19);
  for (let k = 0; k <= N; k++) { const x = Math.min(RACK_W - .15, k * SPACING - .07 * (k > 0)); box(x, 6.6, 2.1, x + .15, 7.6, 6.2, 19); }

  // 16-bit-style game console (original design)
  const C = { id: ID.CONSOLE };
  box(22.8, 6.2, 3.2, 30.7, 6.9, 9.0, 6, C);
  box(23.0, 6.9, 3.4, 30.5, 7.6, 8.8, 7, C);
  box(23.4, 7.6, 3.8, 30.1, 7.9, 8.4, 7, C);
  box(24.85, 7.9, 4.95, 28.65, 8.1, 7.05, 5, C);
  box(25.05, 8.05, 5.4, 28.45, 8.12, 6.6, 0, C);
  box(23.7, 7.9, 7.2, 24.7, 8.0, 7.9, 4, C); box(23.95, 8.0, 7.4, 24.45, 8.3, 7.7, 3, C);
  box(29.1, 7.9, 7.2, 30.0, 8.0, 7.9, 4, C); box(29.3, 8.0, 7.4, 29.8, 8.3, 7.7, 3, C);
  box(24.1, 7.62, 8.4, 24.3, 7.82, 8.5, 48, { ...C, e: 1, g: GR.LED, u: 1 });
  box(22.8, 6.2, 9.0, 30.7, 6.45, 9.04, 5, C);
  box(24.0, 6.6, 8.8, 25.6, 7.25, 8.86, 3, C); box(27.9, 6.6, 8.8, 29.5, 7.25, 8.86, 3, C);
  // controller with cord
  box(24.6, 6.2, 9.7, 27.9, 6.55, 10.8, 7);
  cyl(24.6, 6.2, 10.25, .55, .35, 7, { seg: 10 }); cyl(27.9, 6.2, 10.25, .55, .35, 7, { seg: 10 });
  box(24.4, 6.55, 10.15, 25.1, 6.62, 10.35, 3); box(24.65, 6.55, 9.9, 24.85, 6.62, 10.6, 3);
  cyl(27.7, 6.55, 10.0, .17, .08, 47, { seg: 6 }); cyl(28.1, 6.55, 10.4, .17, .08, 61, { seg: 6 });
  box(25.9, 6.55, 10.3, 26.2, 6.6, 10.4, 4); box(26.4, 6.55, 10.3, 26.7, 6.6, 10.4, 4);
  limb([26.2, 6.3, 9.7], [25.2, 6.3, 8.95], .14, 5);

  // flat-front black CRT
  const T = { id: ID.TV };
  box(32.6, 6.4, -0.2, 43.9, 16.2, 1.8, 2, T);
  box(31.4, 6.2, 1.8, 45.1, 17.6, 5.9, 3, T);
  box(31.4, 17.45, 1.8, 45.1, 17.6, 5.9, 4, T);
  box(31.8, 8.6, 5.9, 44.7, 17.2, 6.0, 4, T);
  box(SCREEN.x0 - .25, SCREEN.y0 - .25, 6.0, SCREEN.x1 + .25, SCREEN.y1 + .25, 6.05, 1, T);
  box(SCREEN.x0, SCREEN.y0, 6.05, SCREEN.x1, SCREEN.y1, 6.07, 0, T);
  const cols = 12, rows = 10, tw = (SCREEN.x1 - SCREEN.x0) / cols, th = (SCREEN.y1 - SCREEN.y0) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    box(SCREEN.x0 + i * tw, SCREEN.y0 + j * th, 6.08, SCREEN.x0 + (i + 1) * tw, SCREEN.y0 + (j + 1) * th, SCREEN.z, pick([1,2,50,52,2,50]), { e: 1, g: GR.CRT, id: ID.TV, u: 1 });
  box(SCREEN.x0, -0.25, SCREEN.z, SCREEN.x1, 0, SCREEN.z + .03, 53, { e: 1.2, g: GR.CRTBAR, id: ID.TV, u: 1 });
  box(32.4, 16.55, 6.0, 33.0, 16.9, 6.06, 7, T);
  // lower control band: button row and flip-down AV panel
  box(31.6, 6.4, 5.9, 44.9, 8.5, 6.3, 3, T);
  box(31.6, 8.35, 6.3, 44.9, 8.5, 6.32, 5, T);
  for (let i = 0; i < 8; i++) box(36.1 + i * .42, 7.55, 6.3, 36.35 + i * .42, 7.75, 6.36, 6, T);
  box(39.9, 6.9, 6.3, 41.9, 8.05, 6.34, 1, T);
  for (const [x, c] of [[40.3, 61], [40.85, 12], [41.4, 47]]) cyl(x, 7.3, 6.35, .14, .14, c, { seg: 6 });
  box(39.9, 6.55, 6.3, 41.9, 6.85, 6.75, 3, T);
  limb([40.85, 7.35, 6.45], [42.6, 6.45, 6.9], .14, 0); limb([42.6, 6.45, 6.9], [44.6, 6.45, 6.6], .14, 0);
  for (const x of [32.2, 44.0]) box(x, 5.95, 2.2, x + .8, 6.2, 5.6, 1);
  // a black cat on top
  const kc = Math.max(1, Math.round(.22 * PPU)), catG = grid(9 * kc, 12 * kc);
  stamp(catG, SIT_CAT, 0, 0, kc);
  planeArt(catG.map(r => r.join('')), { '#': [0, 0], g: [34, 1, GR.EYES] }, [33.4 - 4.5 * kc * SU(), 17.6 + 12 * kc * SV(), 4.0], .3, { u: 1 });

  // neon green lava lamp: cone base, tapered bottle, cone cap
  const LX = LAVA_X, LZ = LAVA_Z;
  const LB = 8.2, LT = LB + LAVA_H;
  cone(LX, 6.2, LZ, 1.35, .78, 2.0, 6, { seg: 28, e: .75, u: 1, r: 1 });
  cone(LX, LB - .1, LZ, 1.0, 1.0, .12, 5, { seg: 28, e: .7, u: 1, r: 1 });
  cone(LX, LB, LZ, LAVA_R0, LAVA_R1, LAVA_H, 33, { seg: 28, e: 1.0, g: GR.LAVA, u: 1, r: 1 });
  cone(LX, LT, LZ, .56, .32, 1.4, 6, { seg: 28, e: .75, u: 1, r: 1 });
  cone(LX, LT + 1.4, LZ, .32, .32, .08, 5, { seg: 28, e: .7, u: 1, r: 1 });
  ell(LX, LB + .2, LZ + .7, .7, .3, .22, 35, { e: 1.2, g: GR.LAVA, seg: 20, rings: 10, u: 1, r: 1 });
  limb([LX - .28, LB + .35, LZ + .9], [LX - .165, LT - .3, LZ + .525], .1, 34, { e: 1, g: GR.LAVA, u: 1 });
  for (let b = 0; b < 3; b++) ell(0, 0, 0, .46 - b * .07, .62 - b * .1, .2, 35, { g: GR.BLOB + b, e: 1.25, seg: 24, rings: 12, u: 1, r: 1 });

  // neon "CHAPTER SELECT": a dark board on the wall with pink letters standing off it
  const kn = Math.max(1, Math.round(.24 * PPU));
  const ntxt = text5('CHAPTER SELECT'), nw = ntxt[0].length * kn, nh = 5 * kn, np = Math.max(2, kn * 2);
  const BW = nw + 2 * np, BH = nh + 2 * np;
  const nx = RACK_W / 2 - BW / 2 * SU(), ny = 13.9 + BH / 2 * SV();
  const ng = grid(BW, BH); stamp(ng, ntxt, np, np, kn, '#');
  const ngr = ng.map(r => r.join('')), nbr = stripBreaks(ngr);
  planeArt(grid(BW, BH, 'b').map(r => r.join('')), { b: [24, .9] }, [nx, ny, .12], .12, { u: 1, breaks: nbr });
  planeArt(ngr, { '#': [57, 1, GR.SIGN] }, [nx, ny, .22], .1, { u: 1, breaks: nbr });

  // "Shrimp is bugs" poster with the Filter Feed shrimp (red morph colours), as one pixel grid on the wall
  const k1 = Math.max(1, Math.round(.1 * PPU)), k2 = Math.max(1, Math.round(.15 * PPU)), pad = Math.max(2, Math.round(.25 * PPU)), bd = Math.max(2, Math.round(.2 * PPU));
  const tw1 = text5('SHRIMP')[0].length * k2, tw2 = text5('IS BUGS')[0].length * k2;
  const IW = Math.max(40 * k1, tw2) + 2 * pad, IH = pad + 17 * k1 + 2 * k1 + 5 * k2 + 2 * k2 + 5 * k2 + pad;
  const PW = IW + 2 * bd, PH = IH + 2 * bd, pg = grid(PW, PH, 'F');
  fillRect(pg, bd, bd, IW, IH, 'B');
  const pf = [25.6 - PW / 2 * SU(), 12.9 + PH / 2 * SV(), .06];
  planeArt(pg.map(r => r.join('')), { F: [46, .45], B: [61, .42] }, pf, .06, { u: 1 });
  // shrimp and each line of text are their own layer, each split at its own gaps
  const layer = fn => { const L = grid(PW, PH); fn(L); return L.map(r => r.join('')); };
  const SHR = { O: [45, .5], '2': [47, .5], '1': [46, .5], '4': [57, .5], e: [0, 0], h: [12, .5], '3': [48, .5] };
  const lf = [pf[0], pf[1], .09];
  planeArt(layer(L => stamp(L, SHRIMP, bd + Math.floor((IW - 40 * k1) / 2), bd + pad, k1)), SHR, lf, .03, { u: 1 });
  let ty = bd + pad + 19 * k1;
  planeArt(layer(L => stamp(L, text5('SHRIMP'), bd + Math.floor((IW - tw1) / 2), ty, k2, '#')), { '#': [46, .5] }, lf, .03, { u: 1 }); ty += 7 * k2;
  planeArt(layer(L => stamp(L, text5('IS BUGS'), bd + Math.floor((IW - tw2) / 2), ty, k2, '#')), { '#': [46, .5] }, lf, .03, { u: 1 });

  // string lights
  for (let x = -6; x < 46; x += .6) limb([x, wireY(x), .15], [x + .6, wireY(x + .6), .15], .13, 4);
  const bulbCols = [44, 61, 57, 53, 34];
  for (let i = 0, x = -5.4; x < 45.6; x += 1.5, i++) box(x - .1, wireY(x) - .32, .08, x + .1, wireY(x) - .06, .32, bulbCols[i % 5], { e: 1, g: GR.BULBS, u: 1 });

  // cartridges
  CHAPTERS.slice(0, N).forEach((ch, k) => cartridge(k, ch));

  const n = GV.length / 12, buf = new ArrayBuffer(n * 48), f32 = new Float32Array(buf), u32 = new Uint32Array(buf);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 10; k++) f32[i*12+k] = GV[i*12+k]; u32[i*12+10] = GV[i*12+10]; u32[i*12+11] = GV[i*12+11]; }
  GV = [];
  return { buffer: buf, count: n };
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
function camera(tx, aspect, lowH) {
  // whole pixels per world unit, and the view snapped to that grid, so edges land on the same pixels every frame
  const zoom = lowH / (2 * PPU);
  const tgt = snapView([tx, 12.2, 4]);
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
  let geo, vbuf;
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
  function render(view, cam, st) {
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
    p1.setPipeline(scenePipe); p1.setBindGroup(0, sceneBind); p1.setVertexBuffer(0, vbuf); p1.draw(geo.count); p1.end();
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
  if (!ROOT || !N) return;
  const stage = $('cs-stage'), canvas = $('cs-canvas'), msg = $('cs-msg');
  const crt = $('cs-crt'), ui = $('cs-buttons'), manual = $('cs-manual');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chapters = CHAPTERS.slice(0, N);

  // ---- state shared by the 3D scene and the buttons ----
  const S = { hover: -1, focus: -1, inserted: -1, moving: -1, dir: 0, p: 0, t0: 0, queued: -1, powerAt: -1 };
  const hoverAmt = new Array(N).fill(0);
  const INSERT_TIME = reduce ? 0.01 : 1.3;

  // ---- buttons and manual (also the whole experience without WebGPU) ----
  const btns = chapters.map((ch, k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = 'CH ' + ch.num; b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `Chapter ${ch.num}: ${ch.title}`);
    b.addEventListener('click', () => choose(k));
    b.addEventListener('focus', () => { S.focus = k; });
    b.addEventListener('blur', () => { if (S.focus === k) S.focus = -1; });
    b.addEventListener('mouseenter', () => { S.focus = k; });
    b.addEventListener('mouseleave', () => { if (S.focus === k && document.activeElement !== b) S.focus = -1; });
    ui.appendChild(b); return b;
  });
  const ejectBtn = document.createElement('button');
  ejectBtn.type = 'button'; ejectBtn.className = 'eject'; ejectBtn.textContent = '⏏ Eject'; ejectBtn.setAttribute('aria-label', 'Eject'); ejectBtn.disabled = true;
  ejectBtn.addEventListener('click', () => eject());
  ui.appendChild(ejectBtn);
  ui.addEventListener('keydown', e => {
    const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const n = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : -1) + N) % N;
      btns[n].focus(); e.preventDefault();
    }
  });
  // Esc ejects only while you're using the chapter select, not from anywhere on the page
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (ROOT.contains(document.activeElement) || document.activeElement === document.body)) eject();
  });

  function showManual(k) {
    if (k < 0) { manual.innerHTML = '<p class="cs-empty">No cartridge in the console yet.</p>'; return; }
    const ch = chapters[k];
    manual.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = `CH ${ch.num} · ${ch.title}`;
    const body = document.createElement('div'); body.className = 'cs-text'; body.innerHTML = ch.html || '';
    manual.append(h, body);
  }
  function setCrt(k) {
    if (k < 0) { crt.classList.remove('playing'); return; }
    const ch = chapters[k];
    $('cs-crt-ch').textContent = 'CHAPTER ' + ch.num;
    $('cs-crt-title').textContent = ch.title;
    $('cs-crt-sub').textContent = ch.sub || '';
    crt.classList.remove('playing'); void crt.offsetWidth; crt.classList.add('playing');
  }
  function syncUi() {
    btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === S.inserted)));
    ejectBtn.disabled = S.inserted < 0 && S.moving < 0;
  }
  const now = () => performance.now() / 1000;
  let gpuOk = false;

  function finishInsert(k) { S.inserted = k; S.moving = -1; S.powerAt = now(); setCrt(k); showManual(k); syncUi(); }
  function choose(k) {
    if (k === S.inserted) return;
    if (!gpuOk) { finishInsert(k); return; }
    if (S.moving >= 0) { S.queued = k; return; }
    if (S.inserted >= 0) { S.queued = k; eject(); return; }
    S.moving = k; S.dir = 1; S.p = 0; S.t0 = now(); syncUi();
  }
  function eject() {
    if (!gpuOk) { S.inserted = -1; setCrt(-1); showManual(-1); syncUi(); return; }
    if (S.inserted < 0 || S.moving >= 0) return;
    const k = S.inserted; S.inserted = -1; setCrt(-1); showManual(-1);
    S.moving = k; S.dir = -1; S.p = 1; S.t0 = now(); syncUi();
  }

  // Chapter 1 starts in the console, so the page opens already reading (the server rendered its manual)
  finishInsert(0);

  const fail = text => { msg.textContent = text; msg.classList.add('show'); canvas.style.display = 'none'; };
  if (!navigator.gpu) return fail('The 3D shelf needs WebGPU (recent Chrome, Edge or Safari). The chapter buttons below still work.');
  let device, ctx, format, R;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return fail('WebGPU is on, but no graphics adapter was found. The chapter buttons below still work.');
    device = await adapter.requestDevice();
    ctx = canvas.getContext('webgpu');
    format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: 'opaque' });
    R = createRenderer(device, format);
  } catch (e) { return fail('WebGPU could not start here (' + e.message + '). The chapter buttons below still work.'); }
  device.lost.then(info => fail('The graphics device was lost (' + info.message + '). Reload to restart.'));
  gpuOk = true;

  // ---- sizing ----
  let lowW = 320, lowH = 160, scale = 3, cssW = 1, cssH = 1, narrow = false, camX = 20.25;
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    cssW = stage.clientWidth; cssH = stage.clientHeight;
    const dw = Math.max(1, cssW * dpr), dh = Math.max(1, cssH * dpr);
    scale = Math.max(2, Math.round(Math.min(dh / 300, dw / 520)));
    lowW = Math.max(16, Math.floor(dw / scale / 2) * 2); lowH = Math.max(16, Math.floor(dh / scale / 2) * 2);
    canvas.width = lowW * scale; canvas.height = lowH * scale;
    canvas.style.width = (lowW * scale / dpr) + 'px'; canvas.style.height = (lowH * scale / dpr) + 'px';
    cssW = lowW * scale / dpr; cssH = lowH * scale / dpr;
    narrow = cssW / cssH < 1.3;
    R.resize(lowW, lowH, scale);
    const ppu = fitPPU(narrow ? 11.5 : 25, narrow ? 9 : 10, lowW / lowH, lowH);
    if (ppu !== PPU) { PPU = ppu; R.rebuild(); }
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  // ---- cartridge poses ----
  function cartMatrix(k, t) {
    const r = restPos(k), h = hoverAmt[k];
    const restM = M4.tr(...snapView([r[0], r[1] + .7 * h, r[2] + .25 * h]));
    const inSlot = k === S.inserted && S.moving < 0;
    if (k !== S.moving && !inSlot) return restM;
    const p = inSlot ? 1 : S.p;
    const lift = 12.4;
    const p1 = ease(p / .3), p2 = ease((p - .3) / .4), p3 = ease((p - .7) / .3);
    let x = r[0], y = lerp(r[1], lift, p1), z = r[2];
    x = lerp(x, SLOT[0], p2); z = lerp(z, SLOT[2], p2);
    y = lerp(y, SLOT[1], p3);
    const spin = reduce ? 0 : Math.PI * 2 * p2;
    const bob = (inSlot || reduce) ? 0 : Math.sin(p * Math.PI) * .2;
    return chain(M4.tr(...snapView([x, y + bob, z])), M4.ry(spin));
  }

  function frameState(t, f) {
    const gm = new Float32Array(NG * 16), gp = new Float32Array(NG * 4);
    for (let g = 0; g < NG; g++) { gm.set(M4.id(), g * 16); gp[g * 4] = 1; }
    for (let k = 0; k < N; k++) {
      gm.set(cartMatrix(k, t), (GR.CART + k) * 16);
      const lit = k === S.inserted || k === S.moving ? 1.3 : 0.55 + 0.7 * hoverAmt[k];
      gp[(GR.CART + k) * 4] = lit;
    }
    const on = S.inserted >= 0;
    const flick = reduce ? 1 : 0.75 + 0.45 * hash(f);
    gp[GR.CRT * 4] = on ? flick : 0.3;
    gm.set(on ? M4.tr(0, SCREEN.y1 - ((f * 0.12) % (SCREEN.y1 - SCREEN.y0)), 0) : M4.sc(0, 0, 0), GR.CRTBAR * 16);
    gp[GR.LED * 4] = on ? 1.4 : 0.15;
    gp[GR.BULBS * 4] = reduce ? 1 : (hash((f >> 3) * 7 + 1) < .5 ? 1 : .8);
    gp[GR.SIGN * 4] = (!reduce && hash(f >> 1) < 0.025) ? 0.35 : 1.0;
    gp[GR.EYES * 4] = 1.4;
    gp[GR.LAVA * 4] = 1;
    for (let b = 0; b < 3; b++) {
      const u = reduce ? .25 + b * .25 : Math.sin(t * 0.4 + b * 2.1) * .5 + .5;
      const y = 8.9 + u * (LAVA_H - 1.4), r = lerp(LAVA_R0, LAVA_R1, (y - 8.2) / LAVA_H), sz = r / LAVA_R0;
      gm.set(chain(M4.tr(LAVA_X + Math.sin(t * .3 + b) * .15 * sz, y, LAVA_Z + r * .86), M4.sc(sz, sz, 1)), (GR.BLOB + b) * 16);
    }
    const lights = [
      [RACK_W / 2, 11, 12, 11, 1.4, 1.2, 1.0],
      [31, 12.5, 12.5, 12, .9, .9, 1.0],
      [LAVA_X, 10, 6.5, 6, .25, .8, .2],
      on ? [38.2, 12.8, 11, 11.5, .5 * flick, .7 * flick, 1.3 * flick] : [37, 12, 9, 9, .08, .1, .22],
      [33.3, 19.9, 6, 3.5, .4, .7, .2]
    ];
    return {
      gm, gp, lights,
      sunDir: norm([-0.25, 0.8, 0.55]), sunCol: [.07, .08, .17], amb: [.12, .1, .19],
      bg0: [.11, .09, .14], bg1: [.05, .04, .08]
    };
  }

  // ---- CRT overlay follows the projected screen ----
  let lastRect = '';
  function placeCrt(vp) {
    const a = project(vp, [SCREEN.x0, SCREEN.y1, SCREEN.z + .05]), b = project(vp, [SCREEN.x1, SCREEN.y0, SCREEN.z + .05]);
    const l = Math.min(a[0], b[0]) * cssW, r = Math.max(a[0], b[0]) * cssW, tp = Math.min(a[1], b[1]) * cssH, bt = Math.max(a[1], b[1]) * cssH;
    const ox = (stage.clientWidth - cssW) / 2, oy = (stage.clientHeight - cssH) / 2;
    const key = [l, r, tp, bt, ox, oy].map(v => v.toFixed(1)).join();
    if (key === lastRect) return; lastRect = key;
    Object.assign(crt.style, { left: (ox + l) + 'px', top: (oy + tp) + 'px', width: (r - l) + 'px', height: (bt - tp) + 'px' });
    crt.style.setProperty('--h', (bt - tp) + 'px');
    crt.classList.add('ready');
  }

  // ---- loop ----
  let lastStep = -1, lastT = now();
  // Only draw while the stage is on screen, so reading the rest of the page costs nothing
  let onScreen = true;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(stage);
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!onScreen || document.hidden) return;
    const t = ts / 1000, dt = Math.min(.1, t - lastT); lastT = t;
    // cartridge flight
    if (S.moving >= 0) {
      const u = clamp01((now() - S.t0) / INSERT_TIME);
      S.p = S.dir > 0 ? u : 1 - u;
      if (u >= 1) {
        const k = S.moving;
        if (S.dir > 0) finishInsert(k);
        else { S.moving = -1; syncUi(); if (S.queued >= 0) { const q = S.queued; S.queued = -1; choose(q); } }
      }
    }
    // hover easing
    for (let k = 0; k < N; k++) {
      const want = (k === S.hover || k === S.focus) && k !== S.inserted && k !== S.moving ? 1 : 0;
      hoverAmt[k] += (want - hoverAmt[k]) * Math.min(1, dt * (reduce ? 60 : 12));
    }
    // camera: wide screens see everything; narrow screens pan between rack and TV
    const wantX = narrow ? ((S.inserted >= 0 || (S.moving >= 0 && S.dir > 0 && S.p > .35)) ? 34 : (S.focus >= 0 || S.hover >= 0 ? restPos(Math.max(S.focus, S.hover))[0] + 1 : 11)) : 20.25;
    camX += (wantX - camX) * Math.min(1, dt * (reduce ? 60 : 3));
    const step = Math.floor(t * 24);
    if (step === lastStep) return;
    lastStep = step;
    const cam = camera(camX, lowW / lowH, lowH);
    R.render(ctx.getCurrentTexture().createView(), cam, frameState(t, Math.floor(t * 12)));
    placeCrt(cam.vp);
  }
  requestAnimationFrame(loop);

  // ---- pointer picking ----
  const toLow = e => { const r = canvas.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * lowW), Math.floor((e.clientY - r.top) / r.height * lowH)]; };
  let lastMove = 0;
  canvas.addEventListener('pointermove', async e => {
    if (e.pointerType !== 'mouse' || performance.now() - lastMove < 40) return;
    lastMove = performance.now();
    const id = await R.pick(...toLow(e));
    if (id < 0) return;
    const k = id >= ID.CART && id < ID.CART + N ? id - ID.CART : -1;
    S.hover = k;
    canvas.classList.toggle('hot', k >= 0 || (S.inserted >= 0 && (id === ID.TV || id === ID.CONSOLE)));
  });
  canvas.addEventListener('pointerleave', () => { S.hover = -1; canvas.classList.remove('hot'); });
  canvas.addEventListener('click', async e => {
    let id = -1; for (let i = 0; i < 5 && id < 0; i++) { id = await R.pick(...toLow(e)); if (id < 0) await new Promise(r => setTimeout(r, 16)); }
    if (id >= ID.CART && id < ID.CART + N) { const k = id - ID.CART; if (k === S.inserted) manual.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); else choose(k); }
    else if ((id === ID.TV) && S.inserted >= 0) manual.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
    else if (id === ID.CONSOLE) eject();
  });
})();
