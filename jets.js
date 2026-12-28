// The raiders' fighter: twin engines slung under a blended body, canards, canted tails, and paint that has seen some weather.
// Nose along +z, ten metres long.
import { THREE, V, TAU, rand, pick, lerp } from './core.js';
import * as K from './models.js';
import { seated } from './pilots.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, tube, M, fuse } = K, HP = Math.PI / 2;
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, metalness: .25, clearcoat: .22, clearcoatRoughness: .4, envMap: K.shineEnv('high'), envMapIntensity: .7, ...o });

// ---------- shapes ----------
// S: [z, half width, top, bottom, edge (1 round, under 1 boxy, over 1 sharp sides), y]. Canvas x runs tail to nose, y runs round from the top.
const curve = (S, f) => { const i = Math.min(S.length - 2, Math.floor(f)), t = f - i; return S[0].map((_, q) => { const a = S[Math.max(0, i - 1)][q], b = S[i][q], c = S[i + 1][q], d = S[Math.min(S.length - 1, i + 2)][q]; const v = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); return q === 0 ? lerp(b, c, t) : q < 4 ? Math.max(.008, v) : v; }); };
const point = (s, a) => { const x = Math.sin(a), y = Math.cos(a), p = (v, e) => Math.sign(v) * Math.abs(v) ** e; return [p(x, s[4]) * s[1], s[5] + p(y, s[4]) * (y > 0 ? s[2] : s[3]), s[0]]; };
export function loft(S, m, p, { seg = 40, N = 70, x = 0, rake = 0, half = false } = {}) {
  const P = [], U = [], I = []; for (let k = 0; k <= N; k++) { const s = curve(S, k / N * (S.length - 1)); for (let i = 0; i <= seg; i++) { const a = half ? -HP * 1.12 + i / seg * Math.PI * 1.12 : i / seg * TAU, q = point(s, a); P.push(q[0] + x, q[1], q[2] + rake * (q[1] - s[5]) * Math.max(0, 1 - k / N * 5)); U.push((s[0] + 5) / 10, 1 - i / seg); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j <= N && !half; j++) { const a = j * (seg + 1), b = a + seg, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return M(g, m, 0, 0, 0, p);
}
// a wing with a real aerofoil. T: [x, y, front edge z, back edge z, thickness], root first
export function foil(T, m, p, uv) {
  const P = [], U = [], I = [], C = 15, R = C * 2, sec = t => (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4) * 5; T.forEach(([x, y, a, b, th]) => { for (let i = 0; i <= R; i++) { const up = i <= C, t = (1 - Math.cos((up ? i : R - i) / C * Math.PI)) / 2, z = lerp(a, b, t); P.push(x, y + (up ? 1 : -1) * sec(t) * th, z); U.push(...uv(x, z)); } });
  const flip = T[1][0] < T[0][0]; for (let j = 0; j < T.length - 1; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i, b = a + R + 1; flip ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); } const e = (T.length - 1) * (R + 1); for (let i = 1; i < C; i++) flip ? I.push(e + i, e + R - i, e + i + 1, e + i + 1, e + R - i, e + R - i - 1) : I.push(e + i, e + i + 1, e + R - i, e + i + 1, e + R - i - 1, e + R - i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return M(g, m, 0, 0, 0, p);
}
const flame = (p, x, y, z, r, len, col, op) => { const f = M(new THREE.ConeGeometry(r, len, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 }), x, y, z, p); f.rotation.x = -HP; return f; };

// ---------- paint ----------
export const skull = (c, x, y, s, col = '#f2efe6') => { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = c.fillStyle = col; c.lineWidth = 13; c.lineCap = 'round'; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(-62 * k, 26); c.lineTo(62 * k, 74); c.stroke(); for (const [a, b] of [[-62, 26], [62, 74]]) for (const d of [-7, 7]) { c.beginPath(); c.arc(a * k, b + d, 9, 0, TAU); c.fill(); } } c.beginPath(); c.arc(0, -14, 44, 0, TAU); c.fill(); c.beginPath(); c.roundRect(-25, 14, 50, 34, 8); c.fill(); c.fillStyle = '#0d0e11'; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * 17, -12, 12, 14, k * .3, 0, TAU); c.fill(); } c.beginPath(); c.moveTo(0, 4); c.lineTo(-6, 15); c.lineTo(6, 15); c.fill(); c.fillRect(-10, 30, 3, 18); c.fillRect(-1, 30, 3, 18); c.fillRect(8, 30, 3, 18); c.restore(); };
const PAL = [{ base: '#3f474f', tone: ['#2a3037', '#59636d', '#4a535c', '#1f242a'], trim: '#c81e1e', nose: '#15181c' }, { base: '#6d1418', tone: ['#4a0b0f', '#8c2024', '#1c1416', '#5c1014'], trim: '#e2ac3a', nose: '#120d0e' }];
const camo = (c, W, H, P, n) => { c.fillStyle = P.base; c.fillRect(0, 0, W, H); for (let i = 0; i < n; i++) { c.fillStyle = P.tone[i % 4]; const x = rand(W), y = rand(H), r = rand(.05, .13) * W; c.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + rand(.9); c.lineTo(x + Math.cos(a) * r * rand(.7, 1.5), y + Math.sin(a) * r * rand(.4, .9)); } c.fill(); } };
const wear = (c, W, H, ang) => { for (let i = 0; i < 420; i++) { c.save(); c.translate(rand(W), rand(H)); c.rotate(ang); const l = rand(20, 190), g = c.createLinearGradient(0, 0, l, 0), k = Math.random() < .7 ? '8,9,12' : '205,212,220'; g.addColorStop(0, `rgba(${k},${rand(.08, .26)})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(0, 0, l, rand(1, 6)); c.restore(); } };
// panel seam with fasteners, drawn for colour or for height
const seam = bump => (c, x0, y0, x1, y1, w = 3) => { c.lineWidth = w; c.strokeStyle = bump ? '#202020' : 'rgba(6,8,10,.62)'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * 7, ny = (x1 - x0) / l * 7; if (!bump) { c.lineWidth = 1.4; c.strokeStyle = 'rgba(210,220,232,.2)'; c.beginPath(); c.moveTo(x0 + nx * .4, y0 + ny * .4); c.lineTo(x1 + nx * .4, y1 + ny * .4); c.stroke(); } c.fillStyle = bump ? '#b8b8b8' : 'rgba(10,12,15,.42)'; for (let d = 8; d < l; d += 15) for (const s of [-1, 1]) { c.beginPath(); c.arc(lerp(x0, x1, d / l) + nx * s, lerp(y0, y1, d / l) + ny * s, 1.7, 0, TAU); c.fill(); } };
const hatch = (c, L, x, y, w, h) => { L(c, x, y, x + w, y, 2.4); L(c, x + w, y, x + w, y + h, 2.4); L(c, x + w, y + h, x, y + h, 2.4); L(c, x, y + h, x, y, 2.4); };

function bodyPaint(ace, bump) { // x: tail to nose, y: round from the top
  const P = PAL[ace ? 1 : 0]; return tex(2048, 1024, (c, W, H) => {
    const L = seam(bump); if (bump) { c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, W, H); } else { camo(c, W, H, P, 58); wear(c, W, H, Math.PI); }
    for (const x of [.05, .1, .17, .25, .33, .42, .5, .585, .68, .76, .84, .915]) L(c, x * W, 0, x * W, H); for (const y of [.07, .16, .25, .34, .43, .57, .66, .75, .84, .93]) for (let i = 0; i < 11; i++) if ((i * 7 + y * 100 | 0) % 4) L(c, i * W / 12, y * H, (i + 1) * W / 12, y * H); for (const [x, y] of [[.2, .19], [.29, .11], [.36, .29], [.46, .2], [.54, .36], [.62, .19], [.7, .1]]) for (const q of [y, 1 - y - .06]) hatch(c, L, x * W, q * H, W * .035, H * .06); if (bump) return;
    c.fillStyle = P.nose; c.fillRect(W * .935, 0, W * .065, H); c.fillStyle = P.trim; c.fillRect(W * .926, 0, W * .009, H); c.fillRect(W * .388, 0, W * .02, H); c.fillRect(W * .415, 0, W * .006, H); const so = c.createLinearGradient(0, 0, W * .2, 0); so.addColorStop(0, 'rgba(6,6,8,.92)'); so.addColorStop(1, 'rgba(6,6,8,0)'); c.fillStyle = so; c.fillRect(0, 0, W * .2, H); c.fillStyle = 'rgba(10,11,13,.8)'; c.beginPath(); c.moveTo(W * .84, 0); c.lineTo(W * .84, H * .045); c.lineTo(W * .93, H * .02); c.lineTo(W * .93, 0); c.fill(); c.beginPath(); c.moveTo(W * .84, H); c.lineTo(W * .84, H * .955); c.lineTo(W * .93, H * .98); c.lineTo(W * .93, H); c.fill();
    for (const s of [1, -1]) { const Y = k => (s > 0 ? k : 1 - k) * H, X = k => k * W, top = [[.985, .29], [.94, .27], [.88, .272], [.81, .287], [.76, .25]], bot = [[.76, .25], [.815, .362], [.88, .382], [.94, .372], [.985, .335]]; // jaws, both sides
      c.fillStyle = '#6d0a10'; c.beginPath(); for (const [x, y] of [...top, ...bot]) c.lineTo(X(x), Y(y)); c.fill(); c.lineWidth = 4; c.strokeStyle = '#e9e4d6'; c.stroke(); c.fillStyle = '#f3efe2'; const at = (Q, u) => { const f = u * (Q.length - 1), i = Math.min(Q.length - 2, Math.floor(f)); return [lerp(Q[i][0], Q[i + 1][0], f - i), lerp(Q[i][1], Q[i + 1][1], f - i)]; }; for (const [Q, d, n] of [[top, .027, 11], [bot, -.027, 10]]) for (let i = 0; i < n; i++) { const a = at(Q, i / n), b = at(Q, (i + 1) / n), m = at(Q, (i + .5) / n); c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(b[0]), Y(b[1])); c.lineTo(X(m[0]), Y(m[1] + d)); c.fill(); }
      c.fillStyle = '#f3efe2'; c.beginPath(); c.ellipse(X(.862), Y(.165), 34, 17, s * .2, 0, TAU); c.fill(); c.fillStyle = '#c81e1e'; c.beginPath(); c.arc(X(.868), Y(.168), 11, 0, TAU); c.fill(); c.fillStyle = '#0a0a0c'; c.beginPath(); c.moveTo(X(.836), Y(.145)); c.lineTo(X(.888), Y(.163)); c.lineTo(X(.888), Y(.135)); c.lineTo(X(.836), Y(.115)); c.fill();
      const word = (t, x, y, z, col = 'rgba(232,230,222,.8)') => { c.save(); c.translate(X(x), Y(y)); c.scale(s > 0 ? -1 : 1, s > 0 ? 1 : -1); c.font = `700 ${z}px Bungee`; c.textAlign = 'center'; c.fillStyle = col; c.fillText(t, 0, 0); c.restore(); }; word(ace ? 'BOSS' : 'NO FLY', .5, .265, 46); word('DANGER JET INTAKE', .575, .23, 13, 'rgba(255,90,70,.9)'); word('NO STEP', .3, .17, 13); word('RESCUE', .72, .16, 14, 'rgba(255,207,74,.9)'); word('HOT', .12, .27, 22, 'rgba(255,90,70,.85)'); for (let i = 0; i < 6; i++) skull(c, X(.63) + i * 25, Y(.2), .12, 'rgba(235,232,222,.8)'); }
  });
}
const TX = (x, z) => [(x + 4.6) / 9.2, (z + 5.4) / 10.8]; // wings and body seen from above
function planPaint(ace, bump) {
  const P = PAL[ace ? 1 : 0], N = matchMedia('(pointer:coarse)').matches ? 1024 : 2048; return tex(N, N, (c, W, H) => {
    const L = seam(bump), X = x => (x + 4.6) / 9.2 * W, Z = z => (1 - (z + 5.4) / 10.8) * H; if (bump) { c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, W, H); } else { camo(c, W, H, P, 64); wear(c, W, H, HP); }
    for (const s of [1, -1]) { const l = (a, b, d, e, w) => L(c, X(s * a), Z(b), X(s * d), Z(e), w), poly = (Q, col) => { c.fillStyle = col; c.beginPath(); for (const [a, b] of Q) c.lineTo(X(s * a), Z(b)); c.fill(); };
      for (const k of [.16, .36, .56]) l(1.1, lerp(1.2, -2.6, k), 4.2, lerp(-1.75, -2.7, k)); for (const x of [1.45, 1.95, 2.5, 3.05, 3.6]) l(x, 1.1 - (x - 1.1) * .95, x, -2.7); l(1.5, -2.05, 2.85, -2.1, 6); l(1.5, -2.05, 1.5, -2.7, 6); l(2.85, -2.1, 2.85, -2.7, 6); l(2.95, -2.1, 3.85, -2.25, 5); l(3.85, -2.25, 3.85, -2.7, 5); hatch(c, L, X(s * 2.2), Z(-.75), W * .035, H * .025); hatch(c, L, X(s * 1.65), Z(.1), W * .025, H * .03); for (const z of [2.2, 1.4, .6, -.3, -1.2, -2.1, -3]) l(0, z, 1.3, z - .12); l(.45, 2.6, .45, -4.4); l(.95, 1.6, .95, -4.2); l(1.35, -3.6, 2.5, -4.55); if (bump) continue;
      poly([[3.72, -1.1], [4.4, -1.8], [4.4, -3], [3.72, -3]], P.trim); poly([[2.1, -4.0], [2.7, -4.5], [2.7, -5.3], [2.1, -5]], P.trim); poly([[3.6, -1.0], [3.66, -1.05], [3.66, -3], [3.6, -3]], '#e9e4d6'); c.lineWidth = 9; c.strokeStyle = 'rgba(190,198,206,.5)'; c.setLineDash([26, 9, 60, 14, 12, 20]); c.beginPath(); c.moveTo(X(s * 1.15), Z(1.12)); c.lineTo(X(s * 4.2), Z(-1.72)); c.stroke(); c.setLineDash([]);
      c.strokeStyle = 'rgba(232,230,222,.4)'; c.lineWidth = 2.5; c.setLineDash([16, 10]); c.strokeRect(Math.min(X(s * 1.25), X(s * 1.85)), Z(.4), Math.abs(X(.6) - X(0)), Z(-1.9) - Z(.4)); c.setLineDash([]); c.fillStyle = 'rgba(232,230,222,.7)'; c.font = `700 ${W * .0085}px Bungee`; c.textAlign = 'center'; c.fillText('NO STEP', X(s * 2.2), Z(-2.3)); c.fillText('NO STEP', X(s * 1.55), Z(-1.98)); skull(c, X(s * 2.75), Z(-1.35), W * .00058); }
    if (bump) return; const so = c.createLinearGradient(0, Z(-3), 0, Z(-5)); so.addColorStop(0, 'rgba(6,6,8,0)'); so.addColorStop(1, 'rgba(6,6,8,.8)'); c.fillStyle = so; c.fillRect(X(-1.3), Z(-3), X(1.3) - X(-1.3), H);
  });
}
const FX2 = (x, z) => [x / 2, (z + 2.1) / 2.9];
function finPaint(ace, bump) { const P = PAL[ace ? 1 : 0]; return tex(512, 742, (c, W, H) => { const L = seam(bump), X = x => x / 2 * W, Z = z => (1 - (z + 2.1) / 2.9) * H; if (bump) { c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, W, H); } else { camo(c, W, H, P, 16); wear(c, W * 1, H, HP); } for (const x of [.4, .85, 1.3]) L(c, X(x), 0, X(x), H, 2.4); L(c, 0, Z(0), W, Z(-1.35), 2.4); L(c, X(.15), Z(-1.05), X(1.6), Z(-1.6), 5); if (bump) return; c.fillStyle = P.trim; c.fillRect(X(1.52), 0, W, H); c.fillStyle = '#e9e4d6'; c.fillRect(X(1.46), 0, X(.035), H); c.save(); c.translate(X(.92), Z(-.78)); c.rotate(-HP); skull(c, 0, 0, 1.18); c.restore(); }); }

// ---------- the aircraft ----------
let BUMP = null;
export function fighter(ace) {
  const g = grp(), PL = PAL[ace ? 1 : 0]; if (!BUMP) { BUMP = [bodyPaint(false, true), planPaint(false, true), finPaint(false, true)]; BUMP.forEach(b => { b.colorSpace = ''; }); }
  const paint = (m, b, s = 1) => phys(0xffffff, { map: m, bumpMap: b, bumpScale: 1.6 * s, side: 2 }), hull = paint(bodyPaint(ace, false), BUMP[0]), top = paint(planPaint(ace, false), BUMP[1]), finM = paint(finPaint(ace, false), BUMP[2]), dk = mat(0x0c0d10, { roughness: .75, side: 2 }), gr = mat(0x23262b, { roughness: .6, metalness: .3, side: 2 }), st = mat(0x7a828c, { metalness: 1, roughness: .34, side: 2 }), heat = mat(0x5e4a42, { metalness: 1, roughness: .38, side: 2 }), burnt = mat(0x2c2624, { metalness: .9, roughness: .5, side: 2 }), wh = mat(0xd5d9de, { roughness: .42 }), tr = phys(new THREE.Color(PL.trim).getHex(), { side: 2 }), wd = mat(0x3a3d3a, { roughness: .9 });
  loft([[5, .012, .012, .012, 1, -.04], [4.7, .1, .085, .08, 1.02, -.03], [4.1, .25, .2, .2, 1.08, .0], [3.4, .38, .3, .3, 1.14, .04], [2.8, .47, .33, .35, 1.16, .07], [2, .53, .32, .37, 1.14, .09], [1.3, .57, .36, .36, 1.1, .1], [.4, .6, .4, .33, 1.05, .1], [-1, .56, .36, .28, 1, .08], [-2.6, .44, .27, .22, 1, .05], [-4, .26, .18, .16, 1, .02], [-5, .1, .08, .08, 1, 0]], hull, g, { N: 110, seg: 48 });
  loft([[3.1, .42, .02, .02, 1.3, .1], [2.5, .72, .045, .05, 1.35, .1], [1.7, 1.02, .085, .08, 1.35, .09], [.7, 1.36, .15, .13, 1.25, .08], [-1, 1.42, .17, .15, 1.2, .06], [-2.8, 1.36, .13, .12, 1.2, .03], [-4.1, 1.24, .05, .05, 1.25, 0]], top, g, { N: 60, seg: 44 }).geometry.attributes.uv.array.set((() => { const p = g.children[g.children.length - 1].geometry.attributes.position, a = []; for (let i = 0; i < p.count; i++) a.push(...TX(p.getX(i), p.getZ(i))); return a; })());
  loft([[1.35, .28, .3, .1, 1, .4], [.4, .33, .33, .1, 1, .34], [-1.2, .27, .24, .1, 1, .3], [-3, .13, .12, .06, 1, .24], [-3.9, .04, .04, .03, 1, .18]], hull, g, { seg: 24, N: 40 });
  for (const s of [-1, 1]) {
    // engine tunnel: square mouth, round tail, with a fan down the throat
    loft([[1.45, .34, .31, .33, .32, -.3], [1.1, .355, .33, .35, .4, -.3], [.2, .38, .35, .37, .55, -.28], [-1.4, .41, .38, .4, .85, -.24], [-3, .43, .41, .42, 1, -.17], [-4.15, .41, .4, .4, 1, -.12]], hull, g, { x: s * .84, rake: .55, N: 60 }); loft([[1.4, .315, .285, .305, .32, -.3], [.9, .31, .29, .3, .5, -.29], [-.3, .3, .3, .3, 1, -.26]], dk, g, { x: s * .84, rake: .55, N: 14, seg: 32 }); { const f = grp(s * .84, -.26, -.2, g); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, b = box(.05, .2, .02, st, Math.cos(a) * .17, Math.sin(a) * .17, 0, f); b.rotation.set(.6, 0, a - HP); } const n = M(new THREE.ConeGeometry(.08, .16, 16), st, 0, 0, .06, f); n.rotation.x = HP; } rbox(.05, .56, .75, .02, gr, s * .475, -.27, 1.28, g).rotation.x = -.04; for (let i = 0; i < 5; i++) box(.16, .012, .05, dk, s * .84, .16 - i * .012, .5 - i * .12, g);
    foil([[s * 1.1, .06, 1.22, -2.62, .2], [s * 1.7, .06, .58, -2.64, .165], [s * 2.6, .06, -.27, -2.66, .12], [s * 3.6, .06, -1.21, -2.69, .075], [s * 4.12, .06, -1.7, -2.7, .045], [s * 4.2, .06, -1.95, -2.68, .012]], top, g, TX);
    foil([[s * .5, .14, 2.6, 1.72, .09], [s * 1.35, .2, 2.02, 1.42, .055], [s * 1.95, .245, 1.6, 1.24, .03], [s * 2, .25, 1.5, 1.24, .008]], top, g, TX); foil([[s * 1.12, -.06, -3.05, -4.62, .11], [s * 1.9, -.09, -3.8, -4.85, .07], [s * 2.6, -.12, -4.45, -5.08, .03], [s * 2.66, -.12, -4.6, -5.06, .008]], top, g, TX);
    const fin = grp(s * 1.12, .1, -2.45, g); fin.rotation.z = HP - s * .24; foil([[0, 0, .72, -1.72, .15], [.7, 0, .02, -1.82, .11], [1.45, 0, -.72, -1.92, .06], [1.86, 0, -1.12, -1.97, .035], [1.92, 0, -1.3, -1.95, .01]], finM, fin, FX2); cyl(.035, .035, .5, gr, 1.7, 0, -1.9, fin, 10).rotation.x = HP; sph(.03, glow(0xff3020, 5), 1.93, 0, -1.6, fin);
    // nozzle: two rings of petals, heat stained, with the fire behind
    { const n = grp(s * .84, -.12, -4.1, g), N = 18; cyl(.42, .43, .16, burnt, 0, 0, -.02, n, 36).rotation.x = HP; for (let i = 0; i < N; i++) { const a = i / N * TAU, q = grp(0, 0, 0, n); q.rotation.z = a; const p = box(.128, .022, .46, i % 2 ? heat : burnt, 0, .4, -.3, q); p.rotation.x = -.14; const r = box(.1, .018, .42, st, 0, .325, -.66, q); r.rotation.x = -.24; box(.016, .03, .4, burnt, .064, .41, -.3, q).rotation.x = -.14; } const inn = M(new THREE.CylinderGeometry(.33, .27, .8, 30, 1, true), mat(0x1b1210, { side: 2, emissive: 0xff5a14, emissiveIntensity: .7 }), 0, 0, -.42, n); inn.rotation.x = HP; cyl(.29, .29, .02, glow(0xff8a2a, 5), 0, 0, -.12, n, 26).rotation.x = HP; for (const r of [.1, .2]) M(new THREE.TorusGeometry(r, .012, 6, 28), dk, 0, 0, -.16, n); }
    // weapons: rails at the tips, pylons underneath
    const miss = (x, y, z, l, r, band) => { const m = grp(x, y, z, g); cyl(r, r, l, wh, 0, 0, 0, m, 16).rotation.x = HP; const c = M(new THREE.SphereGeometry(r, 16, 10, 0, TAU, 0, HP), gr, 0, 0, l / 2, m); c.rotation.x = HP; c.scale.y = 2.4; for (const q of [.3, .02]) cyl(r * 1.03, r * 1.03, .05, band, 0, 0, l * q, m, 16).rotation.x = HP; cyl(r * .8, r * .9, .06, dk, 0, 0, -l / 2 - .02, m, 14).rotation.x = HP; for (let i = 0; i < 4; i++) { const a = grp(0, 0, 0, m); a.rotation.z = i * HP + .785; const f = K.rbox(.16, .012, .26, .004, wh, r + .07, 0, -l * .4, a); f.rotation.y = .3; const w = K.rbox(.09, .01, .13, .004, gr, r + .04, 0, l * .24, a); w.rotation.y = .35; } }; const tm = mat(0xc7922c, { roughness: .5 });
    rbox(.09, .09, 1.5, .03, gr, s * 4.22, .06, -2.1, g); miss(s * 4.35, .06, -1.95, 1.7, .058, tr); for (const [x, z, l] of [[1.95, -.85, 2.2], [2.85, -1.55, 1.9]]) { rbox(.07, .24, 1.05, .03, gr, s * x, -.12, z - .05, g); miss(s * x, -.32, z, l, .085, tm); }
    sph(.05, glow(s > 0 ? 0xff2020 : 0x20ff50, 6), s * 4.2, .1, -1.62, g); rbox(.04, .2, .24, .015, gr, s * .2, -.32, 2.2 - s * .5, g); for (let i = 0; i < 3; i++) cyl(.006, .006, .3, st, s * (4.05 - i * .3), .06, -2.82, g, 5).rotation.x = HP;
  }
  // nose furniture, gun, spine aerials
  cyl(.008, .02, .85, st, 0, -.04, 5.35, g, 8).rotation.x = HP; for (const s of [-1, 1]) { const p = cyl(.007, .012, .3, st, s * .25, .1, 4.15, g, 6); p.rotation.set(HP, 0, -s * .25); } cyl(.1, .1, .1, gr, .12, .33, 3.55, g, 18); sph(.095, new THREE.MeshPhysicalMaterial({ color: 0x1a1206, roughness: .04, metalness: .6, clearcoat: 1, envMap: K.shineEnv('high') }), .12, .4, 3.55, g); const gun = cyl(.05, .05, .5, st, -.6, .17, 1.95, g, 14); gun.rotation.x = HP; cyl(.034, .034, .02, dk, -.6, .17, 2.21, g, 12).rotation.x = HP; for (const [y, z] of [[.68, -.2], [.5, -2]]) { const b = foil([[0, 0, .14, -.14, .04], [.2, 0, -.02, -.16, .015]], gr, g, FX2); b.rotation.z = HP; b.position.set(0, y - .06, z); }
  // the office
  const tub = grp(0, 0, 0, g); rbox(.58, .1, 1.72, .04, dk, 0, .385, 2.12, tub); for (const s of [-1, 1]) { rbox(.05, .1, 1.6, .02, gr, s * .3, .44, 2.12, tub); for (let i = 0; i < 6; i++) box(.02, .006, .05, i % 3 ? glow(0x3dff8b, 1.6) : glow(0xffb03a, 1.6), s * .3, .493, 2.45 - i * .14, tub); } rbox(.5, .13, .24, .05, dk, 0, .52, 2.83, tub); for (const x of [-.13, .13]) box(.17, .1, .01, glow(0x2f9f6a, .9), x, .5, 2.7, tub).rotation.x = .25; for (const s of [-1, 1]) box(.012, .19, .012, gr, s * .075, .555, 2.8, tub); { const hg = plane(.16, .17, new THREE.MeshBasicMaterial({ color: 0x3dff8b, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 }), 0, .595, 2.79, g); hg.rotation.x = -.6; }
  { const e = grp(0, .305, 1.65, tub); e.rotation.x = -.2; rbox(.36, .5, .1, .03, wd, 0, .1, 0, e); rbox(.25, .15, .13, .035, gr, 0, .39, .02, e); for (const s of [-1, 1]) { rbox(.03, .66, .06, .01, st, s * .16, .12, -.07, e); const h = M(new THREE.TorusGeometry(.045, .011, 8, 18), tm2(), s * .06, .485, .03, e); h.rotation.y = .2; } }
  const pl = seated(ace, .74); pl.position.set(0, .2, 1.94); g.add(pl); fuse(pl); fuse(g, [pl]);
  // Low, raked windscreen, a nearly level crown over the seat, then a long dorsal fairing.
  const GS = [
    [3.47,.065,.032,.02,.89,.306], [3.12,.206,.176,.03,.87,.36],
    [2.67,.287,.354,.035,.83,.398], [2.34,.303,.445,.04,.83,.405],
    [1.96,.301,.484,.04,.81,.415], [1.58,.282,.446,.04,.83,.422],
    [1.14,.242,.312,.03,.87,.446], [.62,.154,.129,.03,.91,.477],
    [.28,.08,.04,.02,.95,.49]
  ];
  const glass = phys(ace ? 0xd59347 : 0x7695ad, {
    transparent:true, opacity:.29, roughness:.09, metalness:.22, clearcoat:1,
    depthWrite:false, envMapIntensity:1.15, side:THREE.DoubleSide
  });
  const cn = loft(GS, glass, g, { seg:36, N:64, half:true });
  // Terminate the transparent and opaque panels on the same station.
  const split = 5*8*36*6;
  cn.geometry.setDrawRange(0, split);
  const fairing = new THREE.Mesh(cn.geometry.clone(), gr);
  fairing.geometry.setDrawRange(split, cn.geometry.index.count-split);
  g.add(fairing);
  cn.renderOrder = 2;
  const frame = grp(0,0,0,g);
  // Evaluate the glass surface at each point along both swept bows and the sill.
  for (const [station, rake, radius] of [[1.86,.57,.017],[5,0,.024]]) {
    const arc = Array.from({length:29}, (_,i) => {
      const a = (i / 14 - 1) * HP;
      return point(curve(GS, station + rake * Math.cos(a)), a);
    });
    tube(arc, radius, gr, frame, false, 40);
  }
  for (const s of [-1,1]) {
    const sill = Array.from({length:33}, (_,i) => point(curve(GS,i/4), s*HP));
    tube(sill,.027,gr,frame,false,48);
    tube(sill.map(([x,y,z]) => [x,y-.031,z]),.013,st,frame,false,48);
  }
  fuse(frame);
  for (const s of [-1, 1]) { flame(g, s * .84, -.12, -6.3, .27, 3, 0xff8a3a, .5); flame(g, s * .84, -.12, -5.6, .17, 1.8, 0xbfd4ff, .8); for (let i = 0; i < 3; i++) { const d = sph(.1 - i * .022, new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: .6 - i * .14, blending: THREE.AdditiveBlending, depthWrite: false }), s * .84, -.12, -5.3 - i * .42, g); d.scale.z = 1.7; } }
  if (ace) g.scale.setScalar(1.35); g.traverse(o => { o.castShadow = false; }); return g;
}
const tm2 = () => mat(0xf2c21a, { roughness: .5 });
