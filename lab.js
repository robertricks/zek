// Lissaaa's lab: she does not do weapons. Zek pulls in off the hallway and gets a demonstration of the nuclear toaster.
import { THREE, V, TAU, FX, ease, rand, clamp, lerp, damp, shot, camTo, onUpdate, tween, wait, fade, say, reveal, shake, sfx } from './core.js';
import * as K from './models.js';
const { mat, glow, box, rbox, cyl, sph, cap, tube, plane, tex, grp, sign, M, rig, hairShell, mono, LINE, sstep, strand, chrome } = K;
const DOOR = 2.78, DEEP = 12, HALF = 5.25, TALL = 6.4;
const L = (x, y, z) => [DOOR + x, y, z]; // lab floor plan to world, once the ride has stopped at the door
const lathe = (pts, m, p, seg = 32) => M(new THREE.LatheGeometry((pts[0][1] > pts.at(-1)[1] ? [...pts].reverse() : pts).map(q => new THREE.Vector2(...q)), seg), m, 0, 0, 0, p);

let trefoilTex = null;
const trefoil = (w, p, x, y, z, ry = -Math.PI / 2) => {
  trefoilTex ||= tex(256, 256, c => { c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(128, 128, 124, 0, TAU); c.fill(); c.fillStyle = '#15120a'; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.PI / 6 + Math.PI / 3; c.beginPath(); c.arc(128, 128, 102, a - Math.PI / 6, a + Math.PI / 6); c.arc(128, 128, 32, a + Math.PI / 6, a - Math.PI / 6, true); c.fill(); } c.beginPath(); c.arc(128, 128, 20, 0, TAU); c.fill(); });
  const o = plane(w, w, mat(0xffffff, { map: trefoilTex, transparent: true, alphaTest: .4, roughness: .6 }), x, y, z, p); o.rotation.y = ry; o.castShadow = false; return o;
};
const put = (o, x, y, z, p, ry = -Math.PI / 2) => { o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; };

// A cartoon rocket standing on its fins, nose up, looking pleased with itself.
function rocket(h, r, body, tip, eyes = true) {
  const g = grp(), bm = mat(body, { roughness: .42, metalness: .15 }), tm = mat(tip, { roughness: .35 }), dk = mat(0x22252b, { roughness: .6 });
  lathe([[r * .55, 0], [r * .72, .06 * h], [r * .98, .16 * h], [r, .3 * h], [r, .66 * h], [r * .93, .74 * h]], bm, g); lathe([[r * .93, .74 * h], [r * .74, .84 * h], [r * .42, .94 * h], [.001, h]], tm, g);
  for (const y of [.3, .68]) cyl(r * 1.025, r * 1.025, h * .018, tm, 0, y * h, 0, g, 32); cyl(r * .5, r * .66, h * .05, dk, 0, -h * .012, 0, g, 24);
  for (let i = 0; i < 4; i++) { const f = grp(0, 0, 0, g); f.rotation.y = i / 4 * TAU + Math.PI / 4; const s = new THREE.Shape(); s.moveTo(r * .8, h * .22); s.lineTo(r * 1.9, h * .05); s.lineTo(r * 1.9, -h * .03); s.lineTo(r * .7, h * .04); M(new THREE.ExtrudeGeometry(s, { depth: r * .09, bevelEnabled: false }), tm, 0, 0, -r * .045, f); }
  if (eyes) { for (const s of [-1, 1]) { sph(r * .27, mat(0xffffff, { roughness: .2 }), s * r * .34, h * .59, r * .86, g, 1, 1.1, .5); sph(r * .12, dk, s * r * .3, h * .585, r * 1.0, g, 1, 1.1, .4); } tube([[-r * .42, h * .515, r * .92], [0, h * .492, r * 1.03], [r * .42, h * .515, r * .92]], r * .05, dk, g, false, 14); }
  return g;
}
// A fat round one for the rack
function dumpling(k, col) { const g = grp(), m = mat(col, { roughness: .45 }), y = mat(0xffd21f), b = grp(0, 0, 0, g); b.rotation.x = Math.PI / 2; b.scale.setScalar(k); lathe([[.001, .72], [.26, .64], [.42, .4], [.46, .1], [.4, -.24], [.24, -.52], [.14, -.62]], m, b); cyl(.465, .465, .05, y, 0, .14, 0, b, 32); for (let i = 0; i < 4; i++) { const f = grp(0, 0, 0, b); f.rotation.y = i / 4 * TAU + .78; box(.34, .3, .025, m, .2, -.62, 0, f); } cyl(.3, .3, .1, m, 0, -.74, 0, b, 24).material = m; return g; }

function slice() { // one piece of bread, standing up
  const s = new THREE.Shape(); s.moveTo(-.13, -.14); s.lineTo(.13, -.14); s.quadraticCurveTo(.15, -.14, .15, -.11); s.lineTo(.145, .05); s.bezierCurveTo(.22, .1, .17, .19, .08, .18); s.quadraticCurveTo(0, .2, -.08, .18); s.bezierCurveTo(-.17, .19, -.22, .1, -.145, .05); s.lineTo(-.15, -.11); s.quadraticCurveTo(-.15, -.14, -.13, -.14);
  const crumb = mat(0xf3dcae, { roughness: 1 }), crust = mat(0xa9682c, { roughness: .9 }), o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }), [crumb, crust]); o.geometry.translate(0, 0, -.025); o.castShadow = true;
  const g = grp(); g.add(o); g.cook = k => { crumb.color.set(0xf3dcae).lerp(new THREE.Color(0x4f8f2c), k); crumb.emissive.set(0x39ff5a); crumb.emissiveIntensity = .42 * k; crust.emissive.set(0x22d040); crust.emissiveIntensity = .5 * k; }; return g;
}

// The device. Long axis along z, slot up on the shoulder facing the door, lever on the side.
function makeToaster() {
  const g = grp(), od = mat(0x59673a, { roughness: .5, metalness: .2 }), ye = mat(0xffcf2e, { roughness: .45 }), st = mat(0x3a3f47, { roughness: .5, metalness: .6 }), cr = chrome(), R = 1.15, Y = 1.8;
  const hull = grp(0, Y, 0, g); hull.rotation.x = Math.PI / 2; lathe([[.001, 2.75], [.34, 2.66], [.7, 2.36], [.98, 1.86], [R, 1.2], [R, -1.1], [1.0, -1.75], [.68, -2.3], [.5, -2.5]], od, hull, 56);
  for (const y of [1.28, -1.02]) cyl(R * 1.012, R * 1.012, .16, ye, 0, y, 0, hull, 56); sph(.36, mat(0xd3262f, { roughness: .35 }), 0, 2.56, 0, hull, 1, .75, 1);
  for (let i = 0; i < 4; i++) { const f = grp(0, 0, 0, hull); f.rotation.y = i / 4 * TAU + Math.PI / 4; const s = new THREE.Shape(); s.moveTo(.5, -1.7); s.lineTo(1.45, -2.45); s.lineTo(1.45, -3.0); s.lineTo(.4, -2.75); M(new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false }), od, 0, 0, -.035, f); }
  { const ring = M(new THREE.CylinderGeometry(1.08, 1.08, .42, 44, 1, true), mat(0x59673a, { roughness: .5, side: 2 }), 0, -2.74, 0, hull); ring.castShadow = true; }
  for (const z of [1.35, -1.25]) { rbox(2.3, .34, .5, .05, st, 0, .17, z, g); for (const s of [-1, 1]) { const q = rbox(.24, 1.1, .42, .05, st, s * .92, .62, z, g); q.rotation.z = s * .42; } }
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; for (const z of [1.02, -.8]) sph(.028, st, Math.cos(a) * R, Y + Math.sin(a) * R, z, g); }
  trefoil(1.05, g, -R - .012, Y + .02, -.45);
  // slot
  const sl = grp(0, Y, .55, g); sl.rotation.z = .62; rbox(.56, .12, 1.0, .05, cr, 0, R + .01, 0, sl); const hot = glow(0x101410, 1); for (const x of [-.13, .13]) box(.1, .03, .74, hot, x, R + .065, 0, sl);
  // panel: dial and lever
  const pn = grp(-R - .02, Y - .3, .72, g); pn.rotation.z = -.2; rbox(.12, .86, .98, .04, st, .03, 0, 0, pn);
  const dial = tex(256, 256, c => { c.fillStyle = '#e9e4d2'; c.beginPath(); c.arc(128, 128, 126, 0, TAU); c.fill(); c.fillStyle = '#1a1a1a'; c.font = '27px Bungee'; c.textAlign = 'center'; c.fillText('LIGHT', 66, 176); c.fillText('DARK', 128, 58); c.fillStyle = '#c01818'; c.font = '24px Bungee'; c.fillText('HALF-', 196, 150); c.fillText('LIFE', 196, 176); c.strokeStyle = '#1a1a1a'; c.lineWidth = 6; c.beginPath(); c.arc(128, 128, 118, 0, TAU); c.stroke(); });
  const df = M(new THREE.CircleGeometry(.23, 36), mat(0xffffff, { map: dial, roughness: .5 }), -.04, .06, -.2, pn); df.rotation.y = -Math.PI / 2; const kn = grp(-.06, .06, -.2, pn); const kb = cyl(.075, .085, .06, st, 0, 0, 0, kn, 24); kb.rotation.z = Math.PI / 2; box(.03, .16, .025, mat(0xd3262f), -.035, .06, 0, kn); kn.rotation.x = .9;
  box(.02, .7, .06, mat(0x0b0c0e), -.035, 0, .27, pn); const lever = grp(-.05, .27, .27, pn); rbox(.13, .05, .05, .015, cr, -.04, 0, 0, lever); sph(.075, mat(0xd3262f, { roughness: .3 }), -.13, 0, 0, lever);
  const lamp = [0, 1, 2].map(i => { const m = glow(0x0c2a10, 1); cyl(.03, .03, .03, m, -.045, -.29, -.36 + i * .12, pn, 14).rotation.z = Math.PI / 2; return m; });
  K.fuse(g, [sl, pn, lever]);
  return { g, lever, knob: kn, hot, lamp, slotAt: () => sl.localToWorld(V(-.13, R + .1, 0)), gripAt: p => lever.localToWorld(p.set(-.17, 0, 0)), throb: k => { hot.emissive.set(0x3aff5c); hot.emissiveIntensity = k * 5; lamp.forEach((m, i) => { m.emissive.set(k > i / 3 + .05 ? 0x4dff6a : 0x0c2a10); m.emissiveIntensity = k > i / 3 + .05 ? 4 : 1; }); } };
}

export function makeLissaaa() {
  const SK = 0xf2c6a2, skin = mat(SK, { roughness: .62 }), coat = mat(0xf4f6f8, { roughness: .85, side: 2 }), glove = mat(0xffd21f, { roughness: .35 }), hair = mat(0xd9481c, { roughness: .5 }), top = mat(0x2a9d8f, { roughness: .85 });
  const c = rig({ thigh: .37, shin: .37, torso: .53, headR: .33, sw: .235, arm: .29, armR: .07, legR: .09, skinM: glove, sleeve: coat, cuff: glove, pants: mat(0x2b3350), shoe: mat(0x1d1f24, { roughness: .4 }), sole: mat(0xffd21f), face: { skin: '#f2c6a2', brow: '#a8330f', browT: 2, blush: true } });
  const T = c.torso, H = c.head, r = c.headR;
  const body = lathe([[.001, -.1], [.19, -.09], [.2, .02], [.175, .14], [.2, .28], [.215, .38], [.19, .48], [.1, .55], [.001, .56]], top, T); body.scale.set(1.08, 1, .78);
  const cl = M(new THREE.LatheGeometry([[.31, -.5], [.275, -.28], [.238, -.06], [.218, .12], [.236, .28], [.25, .4], [.215, .5], [.13, .57]].map(q => new THREE.Vector2(...q)), 40, .36, TAU - .72), coat, 0, 0, 0, T); cl.scale.set(1.08, 1, .86);
  for (const s of [-1, 1]) { const lp = rbox(.09, .26, .02, .008, coat, s * .1, .4, .175, T); lp.rotation.set(-.14, s * .36, -s * .24); rbox(.11, .1, .016, .006, coat, s * .185, .0, .165, T).rotation.y = s * .72; }
  trefoil(.085, T, .15, .3, .2, .42); for (const [i, q] of [0xd3262f, 0x2f7de1].entries()) cyl(.0075, .0075, .09, mat(q), -.18 + i * .026, .075, .172, T, 8);
  cyl(.075, .088, .15, skin, 0, .54, 0, T); sph(r, skin, 0, 0, 0, H, .95, 1.03, .95); c.facePatch(r * .965, r * 1.046, r * .967, 0); sph(.042, skin, 0, -.02, r * .965, H); for (const s of [-1, 1]) sph(.056, skin, s * r * .95, -.01, -.01, H, .45, 1.05, .8);
  // a bun that has been through a few experiments, with a pencil through it
  hairShell(H, r, hair, mono(LINE.bob), (a, y, d) => .05 + .1 * sstep(.35, .9, y) + .04 * sstep(.3, .8, d.z) * sstep(.4, .7, y) + .014 * strand(d, 22, 4)); sph(.15, hair, .02, r * 1.12, -.12, H, 1, .92, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3, q = tube([[.02 + Math.cos(a) * .1, r * 1.12 + Math.sin(a) * .09, -.12], [.02 + Math.cos(a) * .2, r * 1.12 + Math.sin(a) * .19, -.14], [.02 + Math.cos(a + .3) * .25, r * 1.12 + Math.sin(a + .3) * .26, -.1]], .011, hair, H, false, 10); q.castShadow = false; }
  const pc = cyl(.012, .012, .46, mat(0xffb02e), .02, r * 1.14, -.12, H, 8); pc.rotation.z = 1.15;
  // goggles pushed up on the forehead
  const gl = grp(0, r * .62, r * .74, H); gl.rotation.x = -.62; const rim = mat(0x2a2d33, { roughness: .5 }), lens = mat(0x58ff8c, { roughness: .06, metalness: .4, emissive: 0x1a8038, emissiveIntensity: .5 }); for (const s of [-1, 1]) { M(new THREE.TorusGeometry(.078, .021, 10, 28), rim, s * .092, 0, .05, gl); sph(.074, lens, s * .092, 0, .045, gl, 1, 1, .35); } M(new THREE.TorusGeometry(r * .985, .017, 8, 48), rim, 0, .13, 0, H).rotation.x = Math.PI / 2 - .3;
  c.root.scale.setScalar(1.04); return c;
}

// Everything in the room. x runs away from the door, z along the hall, exactly like the other hallway rooms.
export function makeLab() {
  const g = grp(DOOR, 0, 0), live = [], wallM = mat(0x35505a, { roughness: .95, emissive: 0x35505a, emissiveIntensity: .32, side: 2 }), dk = mat(0x2a2f37, { roughness: .6, metalness: .3 }), hz = tex(256, 64, (c, W, H) => { c.fillStyle = '#ffcf2e'; c.fillRect(0, 0, W, H); c.fillStyle = '#17150f'; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(i * 64, H); c.lineTo(i * 64 + 32, H); c.lineTo(i * 64 + 64, 0); c.lineTo(i * 64 + 32, 0); c.fill(); } }, { repeat: [6, 1] }), hzM = mat(0xffffff, { map: hz, roughness: .8 });
  const flTex = tex(512, 512, (c, W, H) => { c.fillStyle = '#8b9197'; c.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rand() < .5 ? '40,44,50' : '220,225,230'},.09)`; c.fillRect(rand(W), rand(H), rand(1, 5), rand(1, 5)); } c.strokeStyle = 'rgba(30,34,40,.55)'; c.lineWidth = 4; c.strokeRect(0, 0, W, H); }, { repeat: [6, 5] });
  const wall = (w, h, x, y, z, rx, ry, m = wallM) => { const o = plane(w, h, m, x, y, z, g); o.rotation.set(rx, ry, 0); o.castShadow = false; return o; };
  wall(DEEP, HALF * 2, DEEP / 2, .006, 0, -Math.PI / 2, 0, mat(0xffffff, { map: flTex, roughness: .55, emissive: 0xffffff, emissiveMap: flTex, emissiveIntensity: .13 })); wall(HALF * 2, TALL, DEEP, TALL / 2, 0, 0, -Math.PI / 2); wall(DEEP, TALL, DEEP / 2, TALL / 2, -HALF, 0, 0); wall(DEEP, TALL, DEEP / 2, TALL / 2, HALF, 0, Math.PI); wall(DEEP, HALF * 2, DEEP / 2, TALL, 0, Math.PI / 2, 0, mat(0x1d2a31, { side: 2, emissive: 0x1d2a31, emissiveIntensity: .3 }));
  for (const s of [-1, 1]) wall(HALF - 1.7, TALL, .06, TALL / 2, s * (HALF + 1.7) / 2, 0, Math.PI / 2); wall(3.4, TALL - 3.1, .06, (TALL + 3.1) / 2, 0, 0, Math.PI / 2);
  for (const [w, x, z, ry] of [[7, 5.2, -2.7, 0], [7, 5.2, 2.95, 0]]) { const o = plane(w, .2, hzM, x, .014, z, g); o.rotation.x = -Math.PI / 2; o.castShadow = false; }
  // strip lights and roof beams
  const tubeM = glow(0xe9fff2, 2.2); for (const x of [2.2, 5.6, 9]) { box(.24, .3, HALF * 2, dk, x, TALL - .16, 0, g); for (const z of [-2.6, 2.6]) box(.12, .06, 2.6, tubeM, x + .9, TALL - .12, z, g); }
  // the back row: five of them, each with an explanation
  [['NOT A MISSILE', 0xe9ecef, 0xd3262f], ['ALSO NOT A MISSILE', 0x7f9a4c, 0xffcf2e], ['VERY TALL PEN', 0xdfe6ee, 0x2f7de1], ['GARDEN ORNAMENT', 0xf3a7c0, 0x8a3df0], ['LAMP', 0x596b7a, 0xff8a1f]].forEach(([t, a, b], i) => { const z = -4 + i * 2, m = rocket(4.5 - (i % 2) * .5, .42, a, b); m.position.set(10.7, .32, z); m.rotation.y = -Math.PI / 2 - z * .05; g.add(m); cyl(.62, .74, .3, dk, 10.7, .15, z, g, 28); put(sign(t, { w: 1.7, h: .34, fg: '#17150f', bg: '#fff6d8', size: 118 }), 9.93, .52, z, g); });
  // the big sign, corrected by hand
  put(sign('WEAPONS OF MASS DESTRUCTION', { w: 9, h: .8, fg: '#ff5a48', size: 104, em: 1.7, px: 2048 }), 9.7, 5.62, 0, g); { const p = put(sign('ENERGY', { w: 2.25, h: .66, fg: '#0b4a1e', bg: '#b9ad78', size: 200 }), 9.6, 5.58, -3.0, g); p.rotation.z = .07; }
  // assembly line down the left wall
  rbox(8.6, .22, .95, .05, dk, 6, .82, -4.3, g); for (let i = 0; i < 6; i++) box(.12, .75, .8, dk, 2.2 + i * 1.5, .38, -4.3, g); box(8.5, .02, .8, mat(0x121417, { roughness: .9 }), 6, .94, -4.3, g);
  const line = Array.from({ length: 6 }, (_, i) => { const o = grp(0, 1.17, -4.3, g), m = rocket(1.25, .19, [0xe9ecef, 0xffcf2e, 0x7fc4e8][i % 3], [0xd3262f, 0x2b3140, 0xff7a1f][i % 3], false); m.rotation.z = -Math.PI / 2; m.position.x = -.6; K.fuse(m); o.add(m); live.push(o); return o; });
  const arms = [3.6, 7.6].map(x => { const a = grp(x, 1.02, -4.95, g), or = mat(0xff7a1f, { roughness: .4 }); cyl(.2, .26, .3, dk, 0, .1, 0, a); const b = grp(0, .25, 0, a); cap(.085, .8, or, 0, .5, 0, b); const f = grp(0, 1.0, 0, b); sph(.13, dk, 0, 0, 0, f); cap(.065, .56, or, 0, -.05, .36, f).rotation.x = Math.PI / 2 + .3; const tip = grp(0, -.2, .78, f); cyl(.02, .05, .2, dk, 0, -.06, 0, tip); live.push(a); return { a, b, f, tip }; });
  put(sign('PEACEFUL ASSEMBLY LINE', { w: 4.6, h: .5, fg: '#aef7c4', size: 120, em: .9 }), 6, 3.1, -HALF + .05, g, 0);
  // rack of round ones, waste drums, a crate
  for (let j = 0; j < 2; j++) { rbox(3.3, .1, 1.1, .03, dk, 9, .5 + j * 1.35, 4.45, g); for (let i = 0; i < 3; i++) { const d = dumpling(.92, [0x4a5a34, 0x3b4654, 0x7a2f2a][(i + j) % 3]); d.position.set(8 + i * 1.02, .99 + j * 1.35, 4.42); d.rotation.y = Math.PI; g.add(d); } } for (const x of [7.4, 10.6]) for (const z of [3.95, 4.95]) box(.08, 2.9, .08, dk, x, 1.45, z, g);
  put(sign('PAPERWEIGHTS', { w: 2.2, h: .36, fg: '#17150f', bg: '#fff6d8', size: 150 }), 9, 3.15, 4.3, g, Math.PI);
  const goo = glow(0x3dff5e, 1.5), drum = mat(0xf0b91e, { roughness: .5 }); for (const [x, z] of [[2, 4.5], [2.85, 4.65], [2.4, 3.75]]) { cyl(.34, .34, .92, drum, x, .46, z, g, 28); for (const y of [.12, .46, .8]) cyl(.352, .352, .04, dk, x, y, z, g, 28); cyl(.3, .3, .02, goo, x, .925, z, g, 28); trefoil(.36, g, x, .47, z - .356, Math.PI); }
  put(sign('DAYS SINCE LAST GLOW: 0', { w: 3.6, h: .5, fg: '#ffe27a', bg: '#1a1d22', size: 125, em: .7 }), 5, 4.2, HALF - .05, g, Math.PI);
  const toaster = makeToaster(); toaster.g.position.set(7.25, 0, .55); g.add(toaster.g); live.push(toaster.g);
  // cart with a loaf on it
  const cart = grp(4.7, 0, -1.75, g); rbox(.62, .05, .85, .02, chrome(), 0, .8, 0, cart); rbox(.6, .04, .8, .02, chrome(), 0, .3, 0, cart); for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) cyl(.018, .018, .8, dk, x * .27, .4, z * .37, cart, 8); for (let i = 0; i < 6; i++) { const b = slice(); b.position.set(.02, .975, -.28 + i * .068); b.rotation.x = i === 5 ? .16 : 0; cart.add(b); live.push(b); } live.push(cart);
  // one more, on a hook, for later
  const hook = grp(6.9, 5.6, -2.35, g), hang = rocket(1.9, .3, 0xe9ecef, 0xd3262f); hang.position.y = -2.15; hook.add(hang); K.fuse(hang); cyl(.018, .018, 4, dk, 0, 1.75, 0, hook, 8); live.push(hook);
  const bea = [[.6, -2.2], [11.7, -5], [11.7, 5]].map(([x, z]) => { const m = glow(0xff2a1a, .4); cyl(.13, .15, .22, m, x, 4.35, z * .98, g, 18); return m; });
  const who = makeLissaaa(); who.root.position.set(5.15, 0, -.65); who.root.rotation.y = .9; g.add(who.root); live.push(who.root);
  const wr = grp(); cap(.02, .22, chrome(), 0, -.05, .1, wr).rotation.x = Math.PI / 2; const wj = M(new THREE.TorusGeometry(.045, .017, 8, 20, 4.4), chrome(), 0, -.05, .27, wr); wj.rotation.y = Math.PI / 2; who.hold(wr);
  K.fuse(g, live);
  const lab = { g, who, wrench: wr, toaster, hook, heat: 0, alarm: 0, busy: true, tip: V() }; let n = 0;
  lab.update = (dt, t) => {
    line.forEach((o, i) => { o.position.x = 1.9 + (t * .55 + i * 1.4) % 8.4; }); arms.forEach((a, i) => { const k = Math.sin(t * 1.7 + i * 2); a.a.rotation.y = k * .3; a.b.rotation.x = .16 + .14 * Math.sin(t * 2.3 + i); a.f.rotation.x = .5 + .2 * Math.sin(t * 2.9 + i); });
    if ((n += dt) > .05) { n = 0; const a = arms[Math.floor(t * .8) % 2]; FX.emit(a.tip.getWorldPosition(lab.tip), { n: 3, color: [0xfff2c0, 0xffb03a], speed: 2.4, life: .35, size: .05, g: 7 }); if (lab.busy) FX.emit(wr.getWorldPosition(lab.tip), { n: 2, color: [0xc8ffd4, 0x5dff86], speed: 2, life: .3, size: .045, g: 6 }); }
    hook.rotation.z = Math.sin(t * 1.3) * .03; toaster.throb(lab.heat); bea.forEach(m => { m.emissiveIntensity = lab.alarm ? 1 + 5 * Math.max(0, Math.sin(t * 13)) : .4; }); who.update(dt);
  };
  return lab;
}

// ride: { sp, lane, amp, turn }. The door slides up beside him, he turns in, and afterwards he is back on his way.
export async function meetLissaaa(s, { hall, zek, seg, ride, lab }) {
  const wide = innerWidth > innerHeight, F = (a, b = a + 16) => wide ? a : b, room = hall.host(lab, 'NUCLEAR ENERGY (PEACEFUL)'), { who, toaster } = lab, kept = hall.lamps.map(l => ({ c: l.color.clone(), i: l.intensity, d: l.distance, p: l.position.clone() }));
  let mode = 'near', was = 0, geiger = 0, cook = 0; hall.ahead(20); lab.g.visible = true; zek.setFace('w');
  onUpdate(dt => {
    if (mode === 'near') { const d = room.o.position.z; ride.sp = d > .01 ? Math.min(3.8, Math.sqrt(4.2 * d) + .05) : 0; ride.amp = clamp(d / 8 - .2, 0, 1); ride.lane = damp(ride.lane, 0, 3, dt); zek.headY = .55 * clamp(1 - d / 7, 0, 1); }
    if (mode !== 'gone') { seg.roll(ride.lane - was); was = ride.lane; }
    if (cook && (geiger -= dt) < 0) { geiger = rand(.03, .2); sfx.tick(); }
  });
  shot([-1.2, 2.0, -3.7], [1.4, 1.5, 4], F(50)); camTo([-1.35, 1.8, -2.6], [2.2, 1.5, 2.2], F(50), 4.4, ease.soft);
  while (room.o.position.z > .02) await wait(.05); ride.sp = ride.amp = 0; mode = 'in'; was = ride.lane;
  // the room takes over the hallway's lamps while he is inside
  const light = (i, p, c, k, d) => { const l = hall.lamps[i]; l.position.set(...p); l.color.set(c); l.intensity = k; l.distance = d; };
  light(0, L(3, 5, 1.5), 0xfff2dc, 40, 15); light(1, L(8.6, 5.3, -1.5), 0xdff6ff, 46, 15); light(2, L(2.5, 2.6, -2), 0xffe2c0, 5, 8);
  shot(L(.55, 2.7, -4.1), L(9, 2.2, .6), F(58, 72)); sfx.power(); await camTo(L(.6, 3.1, 3.9), L(9.4, 2.3, -.9), F(58, 72), 4, ease.soft); // all of it, in one go
  zek.headY = 0; const roll = tween(1.7, k => { ride.turn = Math.PI / 2 * Math.min(1, k * 1.8); ride.lane = lerp(0, DOOR + 2.2, clamp((k - .2) / .8, 0, 1)); }, ease.soft); shot(L(4.1, 1.75, 2.1), L(.4, 1.25, -.1), F(46)); await roll;
  lab.busy = false; sfx.clink(); await tween(.45, k => { who.root.rotation.y = lerp(.9, -Math.PI / 2, k); }); who.setFace('happy');
  await reveal(who, 'Lissaaa', 'Does not do weapons', '#5dff86', { dist: 2.5, side: -.3, up: .05, ty: .1, face: 'happy' });
  const two = () => shot(L(3.75, 1.65, wide ? 4.1 : 4.7), L(3.75, 1.35, -.4), F(42, 50));
  two(); await say('lissa', 'Oh hey, Zek!', { char: who }); who.setFace('w'); zek.headY = .12; await say('zek', 'Working on some nuclear missiles?', { char: zek });
  // she explains, and one of them comes down on its hook right behind her
  shot(L(2.95, 1.55, .75), L(5.7, 1.7, -1.05), F(46)); camTo(L(3.15, 1.6, .55), L(5.7, 1.72, -1.05), F(43), 6, ease.lin); tween(4.5, k => { lab.hook.position.y = lerp(5.6, 3.35, k); }, ease.soft); who.pose('shrug'); await say('lissa', "No, I don't do weapons.", { char: who }); who.setFace('happy'); who.pose('podium'); await say('lissa', "I'm working on nuclear energy, for the betterment of mankind.", { char: who });
  // well?
  who.setFace('w'); who.pose('stand'); shot(L(4.3, 1.6, .75), L(2.1, 1.5, 0), F(38)); zek.headX = -.16; zek.headY = -.3; zek.pose('point'); await wait(.35); await say('zek', "Well, what's that?", { char: zek });
  shot(L(3.5, .55, 3.0), L(7.2, 1.0, .5), F(52, 66)); sfx.boom(); await camTo(L(3.1, .8, 2.3), L(7.2, 2.1, .4), F(52, 66), 2.4, ease.soft);
  zek.pose('ride'); who.root.rotation.y = -Math.PI / 2; shot(L(3.0, 1.75, 1.5), L(5.9, 1.65, -.3), F(48)); who.setFace('happy'); await say('lissa', "Oh, that's a nuclear toaster.", { char: who });
  shot(L(4.1, 1.6, .55), L(2.1, 1.52, 0), F(32)); zek.headX = 0; zek.headY = 0; await wait(.4); await say('zek', 'A toaster?', { char: zek });
  two(); await say('lissa', 'Yeah!', { char: who });
  await demo();
  async function demo() {
    // goggles on in spirit: one slice, over the shoulder, into the slot
    const bread = slice(); lab.wrench.visible = false; who.hold(bread); bread.position.set(0, -.12, .1); who.setFace('w'); who.walk = .8; const from = who.root.position.clone(), to = V(5.42, 0, .98);
    shot(L(3.5, 2.5, 3.5), L(6.3, 1.95, .75), F(48, 62)); await tween(1, k => { who.root.position.lerpVectors(from, to, k); who.root.rotation.y = lerp(-Math.PI / 2, Math.PI / 2, Math.min(1, k * 1.6)); }, ease.soft); who.walk = 0;
    who.pose('throw'); await wait(.35); const a = bread.getWorldPosition(V()), b = toaster.slotAt(); s.add(bread); bread.position.copy(a); who.pose('point'); sfx.whoosh(); await tween(.75, k => { bread.position.lerpVectors(a, b, k); bread.position.y += Math.sin(k * Math.PI) * 1.1; bread.rotation.set(k * TAU, Math.PI / 2 * k, 0); }, ease.lin); sfx.thunk(); await tween(.12, k => { bread.position.y = b.y - .3 * k; }); bread.visible = false;
    // lever down
    who.pose('stand'); const R = who.reach.R = { p: V(), w: 0 }; await tween(.35, k => { toaster.gripAt(R.p); R.w = k; }); sfx.clamp(); await tween(.3, k => { toaster.lever.position.y = lerp(.27, -.25, k); toaster.gripAt(R.p); }, ease.in); shake(.08); await wait(.15); await tween(.2, k => { R.w = 1 - k; }); who.reach.R = null;
    sfx.charge(); lab.alarm = 1; sfx.alarm(); who.setFace('happy'); const hot = hall.lamps[2]; light(2, [b.x - .5, b.y + .5, b.z], 0x4dff6a, 0, 12);
    camTo(L(2.6, 2.1, 3.3), L(6.5, 2.0, .5), F(52, 66), 2.6, ease.soft); await tween(2.5, k => { lab.heat = k; toaster.knob.rotation.x = lerp(.9, -2.1, k); hot.intensity = 40 * k * (.75 + .25 * Math.sin(k * 90)); toaster.g.position.x = 7.25 + Math.sin(k * 170) * .014 * k; shake(.012 + .05 * k); }, ease.in);
    // done
    await fade(1, .06, '#d8ffdf'); sfx.bigBlast(1.1); sfx.good(); shake(.32); toaster.g.position.x = 7.25; bread.cook(1); bread.visible = true; toaster.lever.position.y = .27; lab.alarm = 0; for (let i = 0; i < 9; i++) FX.smoke(V(b.x, b.y + .2 + i * .22, b.z).add(V(rand(-.12, .12), 0, rand(-.12, .12))), .5, 0xc8ffd0); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; FX.smoke(V(b.x + Math.cos(q) * .62, b.y + 2.35, b.z + Math.sin(q) * .62), .7, 0xb8ffc4); } FX.emit(b, { n: 40, color: [0x4dff6a, 0xd8ffdf], speed: 5, life: 1, size: .09, g: 5 }); fade(0, .35, '#d8ffdf');
    who.root.position.set(5.0, 0, -.15); who.root.rotation.y = -Math.PI / 2 + .35; who.pose('hold', true); const plate = grp(); cyl(.17, .12, .025, mat(0xffffff, { roughness: .25 }), 0, 0, 0, plate, 32); who.hold(plate, 'L'); plate.position.set(0, -.02, .16); plate.rotation.x = 1.7; who.update(.3); who.root.updateWorldMatrix(true, true); plate.position.copy(plate.parent.worldToLocal(plate.getWorldPosition(V()).add(V(-.19, -.1, .03)))); plate.updateWorldMatrix(true, false);
    shot(L(2.7, 2.0, 2.9), L(5.6, 2.35, .2), F(56, 70)); const e = plate.getWorldPosition(V()).add(V(0, .17, 0)); lab.heat = .25; await tween(1.35, k => { bread.position.lerpVectors(b, e, ease.soft(k)); bread.position.y += Math.sin(Math.pow(k, .8) * Math.PI) * 2.1; bread.rotation.set(k * TAU * 2, lerp(Math.PI / 2, -.35, k), 0); hot.position.copy(bread.position).add(V(-.35, .15, .25)); hot.intensity = 6; }, ease.lin); sfx.clink(); cook = 1;
    // it is, technically, toast
    zek.headX = .05; who.setFace('happy'); onUpdate((dt, t) => { if (!cook) return; bread.position.copy(plate.getWorldPosition(V())).add(V(0, .17, 0)); hot.position.copy(bread.position).add(V(-.55, -.2, .75)); hot.intensity = .9 + Math.sin(t * 5) * .25; if (rand() < .06) FX.emit(bread.position, { n: 1, color: 0x6dff8a, speed: .35, life: .9, size: .035, g: -.6 }); });
    shot(L(4.0, 1.72, 2.35), [e.x + .22, e.y + .24, e.z - .1], F(42, 52)); camTo(L(4.05, 1.68, 1.95), [e.x + .2, e.y + .26, e.z - .1], F(38, 50), 5, ease.lin); await wait(1.1); await say('lissa', "It's still a work in progress.", { char: who });
    shot(L(3.95, 1.6, .75), L(2.1, 1.52, 0), F(34)); await wait(1.3); // he has no notes
  }
  // back out on the carpet
  mode = 'gone'; cook = 0; hall.lamps.forEach((l, i) => { const k = kept[i]; l.color.copy(k.c); l.intensity = k.i; l.distance = k.d; l.position.copy(k.p); }); ride.lane = ride.turn = 0; ride.amp = 1; zek.headX = zek.headY = 0; hall.ahead(10); who.root.updateWorldMatrix(true, true);
}
