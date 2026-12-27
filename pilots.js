// The raiders' pilots: a jointed body in flight gear, and the ragdoll that moves it. Faces +z, 1.8 tall, pelvis at the origin.
import { THREE, V, TAU, rand, lerp } from './core.js';
import * as K from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { mat, tex, tint, at3 } = K;

// ---------- cloth, plastic, glass ----------
let KIT = null;
const kit = () => KIT || (() => {
  const fold = tex(256, 256, (c, W, H) => { c.fillStyle = '#808080'; c.fillRect(0, 0, W, H); c.lineCap = 'round'; for (let i = 0; i < 70; i++) { const y = rand(H), x = rand(W), l = rand(30, 110), g = rand(5, 13); for (const q of [-W, 0, W]) { c.lineWidth = g; c.strokeStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(x + q, y); c.lineTo(x + q + l, y + 8); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.moveTo(x + q, y + g); c.lineTo(x + q + l, y + g + 8); c.stroke(); } } for (let y = 0; y < H; y += 3) { c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(0, y, W, 1); } }); fold.colorSpace = ''; fold.wrapS = fold.wrapT = THREE.RepeatWrapping;
  const env = K.shineEnv('high'), vis = (c, e) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .05, metalness: 1, clearcoat: 1, envMap: env, envMapIntensity: 1, emissive: e, emissiveIntensity: .12 });
  return KIT = { cloth: mat(0xffffff, { vertexColors: true, roughness: .88, bumpMap: fold, bumpScale: 2.2 }), hard: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .1, clearcoat: .6, clearcoatRoughness: .25, envMap: env, envMapIntensity: .6 }), visor: vis(0xc98a3a, 0x7a2a08), gold: vis(0xffc04a, 0xa05a08) };
})();
const skin = (P, U, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };

// a limb: rings of cloth with creases bunched up near both ends. R: radii from the joint down
function sleeve(len, R, { fold = .05, seg = 18, rows = 22, y0 = 0 } = {}) {
  const P = [], U = [], I = []; for (let j = 0; j <= rows; j++) { const t = j / rows, f = t * (R.length - 1), i = Math.min(R.length - 2, f | 0), k = f - i, r0 = lerp(R[i], R[i + 1], k * k * (3 - 2 * k)), w = fold * (.35 + .65 * Math.abs(2 * t - 1) ** 1.6); for (let q = 0; q <= seg; q++) { const a = q / seg * TAU, r = r0 * (1 + w * Math.sin(t * 34 + 1.6 * Math.sin(a + t * 3)) + w * .5 * Math.sin(a * 3 + t * 19)); P.push(Math.sin(a) * r, y0 - t * len, Math.cos(a) * r); U.push(q / seg * 1.5, t * 1.2); } }
  for (let j = 0; j < rows; j++) for (let q = 0; q < seg; q++) { const a = j * (seg + 1) + q, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } return skin(P, U, I);
}
function trunk(S, seg = 30) { // [y, half width, half depth, z]
  const P = [], U = [], I = [], n = (S.length - 1) * 5; for (let j = 0; j <= n; j++) { const f = j / 5, i = Math.min(S.length - 2, f | 0), k = f - i, e = k * k * (3 - 2 * k), v = [0, 1, 2, 3].map(q => lerp(S[i][q], S[i + 1][q], q ? e : k)); for (let q = 0; q <= seg; q++) { const a = q / seg * TAU, w = 1 + .018 * Math.sin(j * 1.9 + 2 * Math.sin(a * 2)); P.push(Math.sin(a) * v[1] * w, v[0], Math.cos(a) * v[2] * w + v[3]); U.push(q / seg * 3, j / n * 2); } }
  for (let j = 0; j < n; j++) for (let q = 0; q < seg; q++) { const a = j * (seg + 1) + q, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } return skin(P, U, I);
}
const RB = (w, h, d, r) => K.rbox(w, h, d, r ?? Math.min(w, h, d) * .3, null, 0, 0, 0).geometry, CY = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), SP = (r, a = 20, b = 14, ...x) => new THREE.SphereGeometry(r, a, b, ...x), TB = (p, r, n = 16) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), n, r, 8), TR = (r, t, a = TAU) => new THREE.TorusGeometry(r, t, 8, 26, a), CP = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8), HP = Math.PI / 2;

// ---------- the body ----------
export function person(ace) {
  const k = kit(), g = new THREE.Group(), H = k.hard, A = ace ? { suit: 0x26282d, g2: 0x34373d, vest: 0x5e1216, web: 0xc7922c, hel: 0x7a1016, st: 0xe2ac3a, glove: 0x1a1b1e } : { suit: 0x59624a, g2: 0x424a38, vest: 0x2c302f, web: 0x9a8a62, hel: 0x34383f, st: 0xc81e1e, glove: 0x33372f }, BT = 0x2b211a, SO = 0x100f0e, ME = 0x9aa2ac, RU = 0x23262a;
  // every part becomes one mesh per material; a() is cloth, b() is hard
  const part = (n, f) => { const by = new Map(), o = new THREE.Group(), add = m => (geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const q = tint(at3(geo.index ? geo.toNonIndexed() : geo, x, y, z, rx, ry, rz, sx, sy, sz), hex); by.has(m) ? by.get(m).push(q) : by.set(m, [q]); }; o.name = n; f(add(k.cloth), add(H), add(ace ? k.gold : k.visor)); for (const [m, L] of by) { const q = new THREE.Mesh(mergeGeometries(L), m); o.add(q); } g.add(o); };
  part('torso', (a, b) => {
    a(trunk([[-.13, .1, .085, 0], [-.07, .165, .118, 0], [.03, .168, .12, 0], [.13, .148, .108, .005], [.25, .165, .122, .012], [.36, .19, .125, .008], [.43, .165, .1, 0], [.475, .09, .07, -.005], [.52, .062, .062, 0], [.6, .058, .058, .005]]), A.suit);
    for (const s of [-1, 1]) { a(SP(.078), A.suit, s * .185, .405, 0, 0, 0, s * .4, 1.05, .95, 1); a(RB(.07, .018, .14), A.web, s * .115, .468, -.005, 0, 0, -s * .34); a(TB([[s * .115, .47, .03], [s * .122, .4, .125], [s * .1, .24, .165], [s * .09, .06, .135], [s * .12, -.05, .1]], .014), A.web); a(TB([[s * .115, .47, -.04], [s * .12, .36, -.115], [s * .1, .1, -.12]], .014), A.web); a(TB([[s * .14, -.03, .09], [s * .12, -.115, .1], [s * .03, -.13, .02], [s * .1, -.1, -.1]], .016), A.web); b(RB(.034, .05, .02), ME, s * .116, .345, .152); b(RB(.03, .02, .024), ME, s * .092, .16, .165); }
    a(RB(.27, .25, .075, .03), A.vest, 0, .235, .108, -.06); a(RB(.29, .27, .06, .026), A.vest, 0, .24, -.095, .05); for (const s of [-1, 1]) { a(RB(.05, .2, .19, .02), A.vest, s * .165, .19, .01); a(RB(.075, .085, .045, .012), A.g2, s * .085, .175, .158); a(RB(.078, .022, .05, .008), A.vest, s * .085, .215, .16); a(RB(.062, .06, .03, .01), A.g2, s * .1, .29, .152); } b(RB(.05, .11, .042, .01), RU, 0, .17, .162); b(CY(.005, .005, .13, 6), RU, .018, .28, .165, .12); b(CY(.034, .034, .022, 22), ME, 0, .075, .142, HP); b(CY(.019, .019, .03, 14), 0xc81e1e, 0, .075, .142, HP); a(TR(.17, .021), A.web, 0, .02, 0, HP, 0, 0, 1, .73, 1);
    a(RB(.3, .36, .12, .04), A.g2, 0, .24, -.175, .04); a(RB(.24, .1, .05, .02), A.vest, 0, .12, -.24); for (const y of [.18, .3]) a(RB(.31, .02, .125, .008), A.web, 0, y, -.176, .04); a(TR(.092, .03, Math.PI * 1.45), ace ? 0xc81e1e : 0x191b1e, 0, .487, .012, HP + .22, 0, Math.PI * .775); a(CY(.07, .078, .07, 20), 0x15171a, 0, .5, 0); a(CY(.034, .034, .008, 18), A.st, .172, .36, .105, HP - .2, .7, 0); a(RB(.075, .026, .008, .003), 0xd8d4c6, -.09, .352, .15, -.2);
  });
  part('head', (a, b, c) => { // origin: base of the skull
    b(SP(.137, 34, 26), A.hel, 0, .105, -.012, 0, 0, 0, .95, 1.03, 1.12); b(SP(.139, 34, 20, 0, TAU, 0, .62), A.hel, 0, .108, -.004, .5, 0, 0, .97, 1.05, 1.1); b(TR(.137, .0065), RU, 0, .107, -.012, 0, HP, 0, 1.13, 1.05, 1); for (const x of [-.022, 0, .022]) b(TR(.1385, .0085, Math.PI), A.st, x, .107, -.012, 0, HP, 0, 1.13, 1.045, 1); b(RB(.03, .022, .07, .008), RU, 0, .252, .03, .1);
    c(new THREE.SphereGeometry(.1425, 40, 20, HP - 1.12, 2.24, 1.12, .66), 0xffffff, 0, .105, .001, 0, 0, 0, .96, 1.03, 1.1); b(TR(.1395, .0085, 2.3), RU, 0, .163, .002, HP - .05, 0, HP - 1.15, .93, 1.07, 1); a(SP(.098, 18, 12), 0x16181b, 0, .035, .03, 0, 0, 0, .95, .85, 1.05); a(CY(.052, .06, .1), 0x15171a, 0, -.01, -.005);
    for (const s of [-1, 1]) { b(CY(.05, .056, .035, 22), A.hel, s * .128, .085, -.01, 0, 0, HP); b(TR(.04, .006), A.st, s * .147, .085, -.01, 0, HP); a(TB([[s * .13, .06, .03], [s * .115, .035, .085], [s * .06, .022, .14]], .0085, 10), A.web); b(RB(.014, .03, .026, .004), ME, s * .121, .05, .068, 0, s * .5); b(CY(.013, .013, .02, 12), 0x4a4f56, s * .044, .018, .157, HP + .2, s * .5); }
    b(SP(.062, 22, 16), RU, 0, .035, .125, .2, 0, 0, 1, 1.1, .85); b(CY(.032, .054, .055, 20), RU, 0, .012, .168, HP + .35); b(CY(.027, .027, .018, 18), 0x4a4f56, 0, .002, .199, HP + .35); b(TR(.029, .005), ME, 0, 0, .203, .35);
    const hs = [[0, -.028, .165], [.012, -.085, .165], [.04, -.15, .14], [.075, -.23, .15]]; a(TB(hs, .0155, 22), 0x2c3035); const cv = new THREE.CatmullRomCurve3(hs.map(q => V(...q))); for (let i = 0; i < 15; i++) { const p = cv.getPoint(i / 14), d = cv.getTangent(i / 14); a(TR(.0165, .0032), 0x17191c, p.x, p.y, p.z, HP + d.z * .9, 0, d.x); }
  });
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R';
    part('ua' + n, a => { a(sleeve(.3, [.07, .066, .06, .056, .054], { y0: .02 }), A.suit); a(RB(.02, .075, .07, .006), A.st, s * .064, -.09, 0); a(RB(.012, .05, .045, .004), 0xefeadd, s * .073, -.09, 0); a(RB(.012, .06, .055, .005), A.g2, s * .058, -.19, .005); a(SP(.054, 14, 10), A.suit, 0, -.28, 0); });
    part('fa' + n, (a, b) => {
      a(sleeve(.215, [.054, .055, .049, .042, .041]), A.suit); a(CY(.044, .041, .05, 18), A.glove, 0, -.222, 0); a(TR(.043, .006), A.web, 0, -.205, 0, HP); b(CY(.0435, .0435, .02, 18), 0x0d0e10, 0, -.18, 0); b(RB(.012, .03, .032, .004), 0x3a4048, s * .046, -.18, 0);
      a(RB(.044, .085, .082, .018), A.glove, 0, -.282, .004); for (let i = 0; i < 4; i++) { const z = -.03 + i * .0205; a(CP(.0098, .03), A.glove, -s * .006, -.335, z, 0, 0, -s * .35); a(CP(.0092, .025), A.glove, -s * .026, -.355, z, 0, 0, -s * 1.3); } a(CP(.011, .035), A.glove, -s * .01, -.285, .052, -.5, 0, -s * .3); a(RB(.012, .05, .06, .004), A.g2, s * .021, -.278, .002);
    });
    part('th' + n, a => { a(sleeve(.44, [.098, .1, .09, .078, .072], { y0: .03, fold: .04 }), A.suit); a(RB(.1, .24, .055, .024), A.g2, s * .012, -.17, .062, .05); for (let i = 0; i < 6; i++) a(RB(.012, .006, .118, .002), A.web, s * (.088 - i * .0025), -.08 - i * .042, 0); a(RB(.036, .15, .12, .014), A.g2, s * .092, -.19, 0, 0, 0, -s * .05); a(RB(.03, .02, .13, .006), A.vest, s * .1, -.13, 0); a(TR(.1, .011), A.web, 0, -.055, 0, HP + .1, s * .15); if (s > 0) { a(RB(.11, .13, .012, .004), 0xe8e4d6, .005, -.2, .094, .05); a(RB(.12, .016, .02, .004), 0x1a1b1d, .005, -.137, .094, .05); } else { a(RB(.024, .13, .034, .008), 0x17181a, -.114, -.27, 0); a(RB(.016, .06, .024, .006), 0xc81e1e, -.114, -.18, 0); } a(SP(.072, 16, 12), A.suit, 0, -.405, 0); });
    part('sh' + n, a => {
      a(sleeve(.31, [.071, .072, .073, .062, .054], { fold: .045 }), A.suit); a(RB(.09, .11, .04, .02), A.g2, 0, -.02, .058); a(RB(.055, .17, .1, .02), A.g2, s * .03, -.17, 0); for (let i = 0; i < 4; i++) a(RB(.01, .006, .1, .002), A.web, s * .059, -.11 - i * .035, 0);
      a(sleeve(.17, [.058, .056, .052, .05], { fold: .03, y0: -.26 }), BT); a(TR(.057, .008), 0x3a2e24, 0, -.262, 0, HP); for (let i = 0; i < 6; i++) a(CY(.0035, .0035, .055, 6), 0xb9aa84, 0, -.285 - i * .021, .053 + i * .004, 0, 0, HP + (i % 2 ? .3 : -.3)); a(RB(.092, .085, .2, .035), BT, 0, -.435, .045); a(SP(.05, 18, 12), BT, 0, -.44, .135, 0, 0, 0, .98, .75, 1.15); a(RB(.102, .028, .285, .012), SO, 0, -.483, .062); a(RB(.1, .034, .075, .008), SO, 0, -.497, -.045); a(RB(.05, .05, .03, .01), 0x3a2e24, 0, -.36, -.05);
    });
  } return g;
}

// Build the breakaway panels once on the parachutist template. All six
// copies share the original suit's vertex data, including the pack and straps.
export function parachutist() {
  const man = person(false), torso = man.getObjectByName('torso');
  const pieces = new THREE.Group();
  pieces.name = 'panels';
  pieces.visible = false;
  man.add(pieces);
  for (let row = 0; row < 4; row++) for (const side of [-1, 1]) {
    const piece = new THREE.Group();
    piece.position.set(side * .09, -.035 + row * .165, 0);
    pieces.add(piece);
  }
  for (const mesh of torso.children) {
    const geo = mesh.geometry, pos = geo.attributes.position;
    const indices = pieces.children.map(() => []);
    // The merged torso is triangle soup. Stagger the seams across the vest.
    for (let i = 0; i < pos.count; i += 3) {
      const x = (pos.getX(i) + pos.getX(i+1) + pos.getX(i+2)) / 3;
      const y = (pos.getY(i) + pos.getY(i+1) + pos.getY(i+2)) / 3;
      const row = Math.max(0, Math.min(3, Math.floor((y + .12 + x * .16) / .165)));
      indices[2 * row + (x > .025 * Math.sin(y * 23) ? 1 : 0)].push(i, i+1, i+2);
    }
    indices.forEach((list, i) => {
      if (!list.length) return;
      const g = new THREE.BufferGeometry();
      for (const [key, a] of Object.entries(geo.attributes)) g.setAttribute(key, a);
      g.setIndex(list);
      const panel = new THREE.Mesh(g, mesh.material), piece = pieces.children[i];
      panel.position.copy(piece.position).negate();
      piece.add(panel);
    });
  }
  return man;
}

// ---------- the ragdoll ----------
// Points: 0 pelvis 1 neck 2 head | 3 4 5 left shoulder elbow wrist | 6 7 8 right | 9 10 11 left hip knee ankle | 12 13 14 right
const RP = [[0, 0, 0], [0, .47, 0], [0, .68, .01], [-.19, .4, 0], [-.21, .12, 0], [-.21, -.13, 0], [.19, .4, 0], [.21, .12, 0], [.21, -.13, 0], [-.095, -.07, 0], [-.1, -.475, .015], [-.1, -.88, 0], [.095, -.07, 0], [.1, -.475, .015], [.1, -.88, 0]];
const STIFF = [[0, 1], [3, 6], [1, 3], [1, 6], [0, 3], [0, 6], [9, 12], [0, 9], [0, 12], [3, 9], [6, 12], [3, 12], [6, 9], [1, 9], [1, 12], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14]], APART = [[2, 3, .27], [2, 6, .27], [2, 0, .56], [3, 5, .2], [6, 8, .2], [9, 11, .34], [12, 14, .34], [1, 10, .5], [1, 13, .5], [10, 13, .13], [11, 14, .1], [5, 0, .19], [8, 0, .19], [4, 0, .2], [7, 0, .2]], MASS = [.5, .55, 1, .8, 1.5, 2, .8, 1.5, 2, .8, 1, 1.5, .8, 1, 1.5]; // inverse masses
const NAMES = ['torso', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR'], BONE = [[2, 3, 4], [3, 4, 5], [4, 6, 7], [5, 7, 8], [6, 9, 10], [7, 10, 11], [8, 12, 13], [9, 13, 14]], BEND = [[9, 10, 11, 1], [12, 13, 14, 1], [3, 4, 5, -1], [6, 7, 8, -1]], bx = V(), by = V(), bz = V(), fw = V(), q1 = V(), up = V(), dv = V(), dn = V(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion();
// What a round can take off. key: the joint it hits; gone: joints that leave; parts: pieces that fly; [part, x, y, z, radius, up]: where the torn ends show
const CUTS = { 2: { gone: [2], parts: [1], ends: [[0, 0, .565, 0, .06, 1], [1, 0, -.045, 0, .055, -1]] } };
for (const [s, h, u, f, a, b, c, l] of [[-1, 5, 2, 3, 4, 11, 10, 6], [1, 8, 4, 5, 7, 14, 13, 8]]) { CUTS[h] = { gone: [h], parts: [f], ends: [[u, 0, -.295, 0, .056, -1], [f, 0, .004, 0, .055, 1]] }; CUTS[a] = { gone: [a, h], parts: [u, f], ends: [[0, s * .215, .395, 0, .074, s * 2], [u, 0, .024, 0, .07, 1]] }; CUTS[b] = { gone: [b], parts: [l + 1], ends: [[l, 0, -.43, 0, .072, -1], [l + 1, 0, .004, 0, .07, 1]] }; CUTS[c] = { gone: [c, b], parts: [l, l + 1], ends: [[0, s * .095, -.1, 0, .1, -1], [l, 0, .034, 0, .097, 1]] }; }
let TORN = null; const torn = () => TORN || (() => { const L = [], add = (g, hex) => L.push(tint(g.index ? g.toNonIndexed() : g, hex)); add(at3(new THREE.SphereGeometry(1, 16, 10), 0, 0, 0, 0, 0, 0, .98, .34, .98), 0x7a0d10); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rand(.3); add(at3(new THREE.ConeGeometry(.2, rand(.5, 1), 5), Math.cos(a) * .86, rand(.1, .3), Math.sin(a) * .86, Math.sin(a) * .5, 0, -Math.cos(a) * .5), i % 3 ? 0x3c4232 : 0x9a1518); } add(at3(new THREE.CylinderGeometry(.26, .3, .8, 10), 0, .4, 0), 0xe9dfc8); for (const q of [-1, 1]) add(at3(new THREE.SphereGeometry(.24, 10, 8), q * .17, .82, 0), 0xf1e8d4); return TORN = mergeGeometries(L); })();
export function ragdoll(man, size = 1) {
  torn(); // made ahead of time, not in the middle of a fight
  const X = RP.map(p => V(...p)), O = RP.map(p => V(...p)), W = RP.map(() => V()), nz = RP.map(() => rand(99)), part = NAMES.map(n => man.children.find(o => o.name === n)), len = STIFF.map(([a, b]) => V(...RP[a]).distanceTo(V(...RP[b])) * size), pins = new Map(); part.forEach(o => { o.scale.setScalar(size); });
  const frame = (o, at, y, f) => { by.copy(y).normalize(); bx.crossVectors(by, f); if (bx.lengthSq() < 1e-6) bx.set(1, 0, 0); bx.normalize(); bz.crossVectors(bx, by); o.quaternion.setFromRotationMatrix(m4.makeBasis(bx, by, bz)); o.position.copy(at); };
  const pull = (a, b, want, half) => { if (gone.size && (gone.has(a) || gone.has(b))) return; const wa = pins.has(a) ? 0 : MASS[a], wb = pins.has(b) ? 0 : MASS[b]; if (!(wa + wb)) return; q1.subVectors(X[b], X[a]); const d2 = q1.lengthSq(); if (half && d2 >= want * want) return; const d = Math.sqrt(d2) || 1e-4; const e = (d - want) / d / (wa + wb); X[a].addScaledVector(q1, e * wa); X[b].addScaledVector(q1, -e * wb); };
  const gone = new Set(), off = new Set(), caps = [], bits = [];
  const panels = man.getObjectByName('panels');
  const origins = panels?.children.map(o => o.position.clone().multiplyScalar(size));
  const mend = () => {
    R.broken = false;
    R.breakAge = 0;
    part[0].visible = true;
    if (panels) panels.visible = false;
    for (const o of part) o.scale.setScalar(size);
    gone.clear(); off.clear(); caps.forEach(o => o.removeFromParent()); caps.length = bits.length = 0;
  };
  const R = {
    X, V: W, pins, bits, gone, limp: false, t: 0, broken: false, breakAge: 0,
    // Pick the closest remaining joint to the sight line, including a
    // midpoint on the vest so center hits don't always strike a shoulder.
    target(origin, ray) {
      const at = X[0].clone().lerp(X[1], .5);
      const miss = p => q1.subVectors(p, origin).cross(ray).lengthSq();
      let best = miss(at);
      X.forEach((p, i) => {
        if (gone.has(i)) return;
        const d = miss(p);
        if (d < best) { best = d; at.copy(p); }
      });
      return at;
    },
    breakApart(dir) {
      if (!panels || R.broken) return;
      pins.clear();
      // Release only the parts still connected. Earlier hits keep their momentum.
      for (const j of [2, 4, 7, 10, 13]) R.sever(j, dir, 3);
      R.broken = true;
      const torso = part[0], center = X[0].clone().lerp(X[1], .5);
      torso.visible = false;
      panels.visible = true;
      panels.children.forEach((o, i) => {
        const q = torso.quaternion.clone();
        const p = origins[i].clone().applyQuaternion(q).add(torso.position);
        const radial = p.clone().sub(center).normalize();
        const v = W[0].clone().lerp(W[1], .5).clampLength(0, 9)
          .addScaledVector(dir, rand(2, 7)).addScaledVector(radial, rand(3, 8));
        v.z += rand(-3, 3);
        bits.push({ p, q, v, w: V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(),
          s: rand(11, 26), t: 0, set: [{ o, d: V(), r: new THREE.Quaternion() }] });
      });
      R.draw();
      return center;
    },
    // takes a limb (or the helmet) off at joint j and sends it flying; returns where it tore, or null
    sever(j, dir, power) {
      if (R.broken || gone.has(j) || !CUTS[j]) return null; const c = CUTS[j], list = c.parts.filter(p => !off.has(p)); if (!list.length) return null; const root = part[list[0]], at = root.position.clone(), inv = root.quaternion.clone().invert();
      for (const [p, x, y, z, r, u] of c.ends) { if (off.has(p) && !list.includes(p)) continue; const o = new THREE.Mesh(torn(), kit().cloth); o.position.set(x, y, z); o.scale.setScalar(r); o.rotation.z = Math.abs(u) === 2 ? -u / 2 * Math.PI / 2 : u < 0 ? Math.PI : 0; part[p].add(o); caps.push(o); }
      for (const p of list) off.add(p); for (const i of c.gone) { gone.add(i); pins.delete(i); }
      const v = W[c.gone[0]].clone().multiplyScalar(.5).addScaledVector(dir, power).add(V(rand(-7, 7), rand(3, 10), rand(-7, 7))); bits.push({ p: at.clone(), q: root.quaternion.clone(), v, w: V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), s: rand(9, 18), t: 0, set: list.map(p => ({ o: part[p], d: part[p].position.clone().sub(at).applyQuaternion(inv), r: inv.clone().multiply(part[p].quaternion) })) }); return at;
    },
    reset(pos, vel) { mend(); R.limp = false; pins.clear(); R.t = 0; X.forEach((x, i) => { x.set(...RP[i]).multiplyScalar(size).add(pos); vel ? W[i].copy(vel) : W[i].set(0, 0, 0); }); R.draw(); },
    set(P) { X.forEach((x, i) => x.set(...P[i]).multiplyScalar(size)); R.draw(); },
    // a bullet: throws the joint it hits, drags the ones around it and sets the whole body turning. Returns the joint.
    hit(at, dir, power, spin = 0) { let b = 0, d = 1e9; X.forEach((x, i) => { if (gone.has(i)) return; const e = x.distanceToSquared(at) * rand(.7, 1.4); if (e < d) { d = e; b = i; } }); const a = q1.subVectors(X[b], X[0]).cross(dir).add(dv.set(rand(-.3, .3), rand(-.3, .3), rand(-.3, .3))).normalize().multiplyScalar(spin).clone(); X.forEach((x, i) => { W[i].addScaledVector(dir, power * (i === b ? 1 : .15 + .4 * Math.exp(-x.distanceTo(X[b]) / (size * .4)))); if (spin) W[i].add(dv.copy(a).cross(q1.subVectors(x, X[0]))); }); return b; },
    free(spin = 6) { R.limp = true; pins.clear(); const a = V(rand(-1, 1), rand(-.4, .4), rand(-1, 1)).normalize().multiplyScalar(spin); X.forEach((x, i) => W[i].add(q1.subVectors(x, X[0]).cross(a))); },
    step(dt, { g = 14, wind = null, drag = .5, gust = 0 } = {}) {
      if (dt <= 0) return;
      R.t += dt;
      if (R.broken) R.breakAge += dt;
      const n = R.broken ? 0 : Math.ceil(dt / .0125), h = dt / (n || 1);
      for (let s = 0; s < n; s++) {
        X.forEach((x, i) => { if (gone.has(i)) return; const v = W[i]; O[i].copy(x); v.y -= g * h; if (wind) v.addScaledVector(q1.subVectors(wind, v), Math.min(1, drag * h * (i % 3 === 2 ? 1.5 : 1))); if (gust) { const t = R.t * 5 + nz[i]; v.x += Math.sin(t * 1.7) * gust * h; v.y += Math.sin(t * 2.3 + 1) * gust * h; v.z += Math.cos(t * 1.9) * gust * h; } x.addScaledVector(v, h); }); for (const [i, p] of pins) X[i].copy(p);
        for (let k = 0; k < 5; k++) { for (let i = 0; i < STIFF.length; i++) pull(STIFF[i][0], STIFF[i][1], len[i]); for (const [a, b, m] of APART) pull(a, b, m * size, true);
          R.front(fw); for (const [a, b, c, w] of BEND) { if (gone.has(c)) continue; q1.addVectors(X[a], X[c]).multiplyScalar(.5).sub(X[b]); const d = -q1.dot(fw) * w; if (d < 0) { X[b].addScaledVector(fw, -d * w * .5); if (!pins.has(c)) X[c].addScaledVector(fw, d * w * .25); } } } // knees bend forward, elbows bend back
        X.forEach((x, i) => { if (gone.has(i)) return; W[i].subVectors(x, O[i]).divideScalar(h); const l2 = W[i].lengthSq(); if (l2 > 8100) W[i].multiplyScalar(90 / Math.sqrt(l2)); });
      }
      for (const b of bits) { b.t += dt; b.v.y -= g * 1.15 * dt; if (wind) b.v.addScaledVector(q1.subVectors(wind, b.v), Math.min(1, .35 * dt)); b.p.addScaledVector(b.v, dt); b.q.premultiply(qt.setFromAxisAngle(b.w, b.s * dt)); } R.draw();
    },
    front(o) { bx.subVectors(X[6], X[3]); by.subVectors(X[1], X[0]); return o.crossVectors(bx, by).normalize(); },
    draw() {
      const fade = R.broken ? Math.max(0, 1 - Math.max(0, R.breakAge - .14) / .36) : 1;
      for (const b of bits) for (const e of b.set) {
        e.o.position.copy(e.d).multiplyScalar(fade).applyQuaternion(b.q).add(b.p);
        e.o.quaternion.copy(b.q).multiply(e.r);
        e.o.scale.setScalar(size * fade);
      }
      if (R.broken) return;
      R.front(fw); up.subVectors(X[1], X[0]).normalize(); frame(part[0], X[0], up, fw); if (!off.has(1)) frame(part[1], dn.copy(X[1]).addScaledVector(up, .04 * size), dv.subVectors(X[2], X[1]), fw); for (const [p, a, b] of BONE) { if (off.has(p)) continue; dv.subVectors(X[a], X[b]).normalize(); frame(part[p], X[a], dv, Math.abs(dv.dot(fw)) > .97 ? up : fw); } },
  }; return R;
}
// strapped into a cockpit, hands on the throttle and the stick
export function seated(ace, size) { const m = person(ace); ragdoll(m, size).set([[0, 0, 0], [0, .47, -.04], [0, .68, 0], [-.19, .4, -.03], [-.27, .13, .04], [-.17, .09, .28], [.19, .4, -.03], [.26, .13, .04], [.07, .07, .3], [-.095, -.05, .02], [-.12, .06, .42], [-.1, -.3, .6], [.095, -.05, .02], [.12, .06, .42], [.1, -.3, .6]]); return m; }
