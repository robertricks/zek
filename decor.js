// Small showpieces: the space station on the title screen, and the holiday shelf in Zek's room
import { THREE, V, TAU, onUpdate, rand } from './core.js';
import * as K from './models.js';
const { M, mat, glow, box, rbox, cyl, sph, tube, tex, grp, glue, at3, lamp } = K;

// ---------- the International Space Station ----------
export function makeISS() { // truss along x, modules along z, solar wings flat, y points away from Earth
  const g = grp(), wh = mat(0xe9ebee, { roughness: .45, metalness: .25 }), al = mat(0xaab0b8, { roughness: .35, metalness: .7 }), dk = mat(0x4a4e55, { roughness: .6 }), foil = mat(0xd7b46a, { roughness: .3, metalness: .85 });
  // lattice truss
  const L = [], bar = (a, b, r = .012) => { const d = b.clone().sub(a), q = new THREE.CylinderGeometry(r, r, d.length(), 5); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const m = a.clone().add(b).multiplyScalar(.5); q.translate(m.x, m.y, m.z); L.push(q); }, W = .075, X = 2.25, n = 26;
  for (const y of [-W, W]) for (const z of [-W, W]) bar(V(-X, y, z), V(X, y, z), .014); for (let i = 0; i <= n; i++) { const x = -X + i * 2 * X / n, x2 = x + 2 * X / n, k = i % 2 ? 1 : -1; for (const s of [-W, W]) { bar(V(x, -W, s), V(x, W, s)); bar(V(x, s, -W), V(x, s, W)); if (i < n) { bar(V(x, -W * k, s), V(x2, W * k, s)); bar(V(x, s, W * k), V(x2, s, -W * k)); } } } M(glue(L), al, 0, 0, 0, g);
  for (const x of [-1.75, -1.1, -.45, .45, 1.1, 1.75]) rbox(.17, .12, .12, .02, x % 1 ? wh : foil, x, 0, 0, g);
  // eight wings: two long blankets each, gold-edged cells either side of a mast
  const cell = tex(128, 1024, (c, w, h) => { c.fillStyle = '#0d1a3e'; c.fillRect(0, 0, w, h); for (let j = 0; j < 40; j++) for (let i = 0; i < 6; i++) { const v = rand(-10, 10) | 0; c.fillStyle = `rgb(${24 + v},${46 + v},${104 + v})`; c.fillRect(i * 21.3 + 1.5, j * 25.6 + 1.5, 18.5, 22.6); } c.fillStyle = '#c98f3c'; c.fillRect(0, 0, 4, h); c.fillRect(w - 4, 0, 4, h); for (let j = 0; j < 9; j++) c.fillRect(0, j * 128 - 1, w, 3); }), pm = mat(0xffffff, { map: cell, metalness: .55, roughness: .28, side: 2, emissive: 0xffffff, emissiveMap: cell, emissiveIntensity: .32 });
  g.wings = []; for (const x of [-2.12, -1.42, 1.42, 2.12]) { const a = grp(x, 0, 0, g); g.wings.push(a); cyl(.05, .05, .2, dk, 0, 0, 0, a, 14).rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const m = cyl(.011, .011, 1.42, al, 0, 0, s * .82, a, 6); m.rotation.x = Math.PI / 2; for (const k of [-1, 1]) { const p = M(new THREE.PlaneGeometry(.15, 1.3), pm, k * .087, 0, s * .85, a); p.rotation.x = -Math.PI / 2; } box(.34, .022, .035, foil, 0, 0, s * .185, a); box(.34, .022, .03, foil, 0, 0, s * 1.51, a); } }
  // radiators hang below the truss
  const rm = mat(0xc9ced6, { roughness: .6, side: 2 }); for (const x of [-.62, .62]) for (let i = 0; i < 3; i++) { const p = box(.115, .008, .74, rm, x + (i - 1) * .125, -.1, -.5, g); p.rotation.x = .3; }
  // pressurised modules, nose to tail
  const mod = (r, l, x, y, z, m = wh, rx = Math.PI / 2, rz = 0) => { const o = grp(x, y, z, g); o.rotation.set(rx, 0, rz); cyl(r, r, l, m, 0, 0, 0, o, 28); for (const k of [-1, 1]) { const c = M(new THREE.CylinderGeometry(k > 0 ? r * .55 : r, k > 0 ? r : r * .55, .05, 28), m, 0, k * (l / 2 + .025), 0, o); c.castShadow = true; for (const q of [.2, .42]) { const t = M(new THREE.TorusGeometry(r + .001, .005, 6, 30), al, 0, k * l * q, 0, o); t.rotation.x = Math.PI / 2; } } return o; }, Y = -.19;
  mod(.115, .5, 0, Y, .33); mod(.105, .28, 0, Y, .77); mod(.1, .3, 0, Y, -.09, al); mod(.105, .52, 0, Y, -.53); mod(.12, .52, 0, Y, -1.09); mod(.115, .36, -.31, Y, .78, wh, 0, Math.PI / 2); mod(.125, .58, .42, Y, .78, wh, 0, Math.PI / 2); cyl(.075, .075, .15, wh, .46, Y + .18, .78, g, 20); box(.3, .02, .26, al, .88, Y - .06, .78, g); mod(.085, .22, 0, Y - .21, -.09, wh, 0); { const cu = M(new THREE.CylinderGeometry(.045, .07, .06, 7), mat(0x20262e, { roughness: .1, metalness: .4 }), .1, Y - .15, -.02, g); cu.rotation.z = Math.PI; }
  for (const s of [-1, 1]) { const p = M(new THREE.PlaneGeometry(.13, .5), pm, s * .42, Y, -1.12, g); p.rotation.set(-Math.PI / 2, 0, Math.PI / 2); const q = cyl(.008, .008, .3, al, s * .2, Y, -1.12, g, 6); q.rotation.z = Math.PI / 2; }
  { const d = grp(0, Y, -1.52, g); d.rotation.x = -Math.PI / 2; cyl(.045, .07, .16, mat(0x6e7a5a, { roughness: .8 }), 0, 0, 0, d, 20); sph(.055, mat(0x5e6a4d, { roughness: .8 }), 0, .1, 0, d); } { const d = grp(0, Y, 1.02, g); d.rotation.x = Math.PI / 2; cyl(.05, .088, .13, wh, 0, .05, 0, d, 24); cyl(.088, .088, .1, dk, 0, -.06, 0, d, 24); }
  tube([[.28, .1, .06], [.5, .34, .2], [.34, .5, .52], [.12, .34, .74]], .013, wh, g, false, 30); sph(.026, wh, .5, .34, .2, g); sph(.024, wh, .34, .5, .52, g); { const d = M(new THREE.SphereGeometry(.07, 20, 10, 0, TAU, 0, 1.1), wh, -.3, .2, .05, g); d.rotation.x = Math.PI; wh.side = 2; cyl(.007, .007, .16, al, -.3, .13, .05, g, 6); }
  const st = sph(.028, glow(0xffffff, 6), 0, .13, 0, g), red = sph(.022, glow(0xff2a20, 4), -2.3, 0, 0, g), grn = sph(.022, glow(0x2aff60, 4), 2.3, 0, 0, g); red.castShadow = grn.castShadow = st.castShadow = false; for(const wing of g.wings) K.fuse(wing);
  K.fuse(g,[...g.wings,st,red,grn]);
  g.update = t => {
    // The two banks slowly articulate on the long axis of the truss.
    const track=.38*Math.sin(t*.19+.42);
    for (const wing of g.wings) wing.rotation.x=track; st.visible = (t % 1.6) < .09 || (t % 1.6 > .2 && t % 1.6 < .27); }; return g;
}
// Circles the globe with its belly to the ground. The path crosses the front below Arkansas, so the zoom in never meets it.
export function orbitISS(s, { r = 12.6, k = .5, period = 30, start = -.75 } = {}) {
  const g = makeISS(); g.scale.setScalar(k); s.add(g); const n = V(-.3, .93, .2).normalize(), a = V(1, 0, 0).addScaledVector(n, -n.x).normalize(), b = a.clone().cross(n).normalize(), R = V(), v = V(), X = V(), m = new THREE.Matrix4(), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(.32, 0, .3)); let th = start * Math.PI; if (b.z > 0) b.negate();
  const put = t => { R.copy(a).multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th)); v.copy(a).multiplyScalar(-Math.sin(th)).addScaledVector(b, Math.cos(th)); X.crossVectors(R, v); m.makeBasis(X, R, v); g.quaternion.setFromRotationMatrix(m).multiply(tilt); g.position.copy(R).multiplyScalar(r); g.update(t); }; put(0); onUpdate((dt, t) => { th += dt * TAU / period; put(t); }); return g;
}

// ---------- the holiday shelf ----------
const LET = ['\u05e0', '\u05d2', '\u05d4', '\u05e9'], dmat = new Map(); // nun, gimel, hei, shin
export function dreidel(size = .3, col = '#2a62d8', ink = '#ffffff') {
  const g = grp(), id = col + ink; if (!dmat.has(id)) dmat.set(id, LET.map(ch => mat(0xffffff, { roughness: .28, map: tex(256, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = 9; c.strokeRect(20, 20, w - 40, h - 40); c.fillStyle = ink; c.font = '900 178px "Arial Hebrew","Segoe UI","Noto Sans Hebrew",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const m = c.measureText(ch), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent; c.fillText(ch, w / 2, h / 2 + (up - dn) / 2); c.lineWidth = 7; c.strokeText(ch, w / 2, h / 2 + (up - dn) / 2); }) })));
  const f = dmat.get(id), pl = mat(col, { roughness: .28 }), S = size; M(new THREE.BoxGeometry(S, S, S), [f[1], f[3], pl, pl, f[0], f[2]], 0, 0, 0, g); const tip = M(new THREE.ConeGeometry(S * .7071, S * .62, 4, 1), pl, 0, -S * .81, 0, g); tip.rotation.set(Math.PI, Math.PI / 4, 0); tip.material = mat(col, { roughness: .28, flatShading: true }); cyl(S * .1, S * .12, S * .55, pl, 0, S * .77, 0, g, 18); sph(S * .13, pl, 0, S * 1.05, 0, g, 1, .7, 1); return g;
}
export function menorah() { // nine lights: four arms a side and the taller helper candle in the middle
  const g = grp(), au = mat(0xe2b04a, { metalness: 1, roughness: .2, envMapIntensity: 2 }), H = .62, fl = []; M(new THREE.LatheGeometry([[.001, 0], [.2, 0], [.205, .02], [.17, .04], [.1, .055], [.05, .09], [.028, .13]].map(q => new THREE.Vector2(...q)), 40), au, 0, 0, 0, g); cyl(.02, .026, H - .02, au, 0, .1 + H / 2 - .03, 0, g, 18); for (const y of [.2, .34, .48]) sph(.038, au, 0, y, 0, g, 1, .72, 1);
  const cup = (x, y) => { M(new THREE.LatheGeometry([[.012, 0], [.02, .012], [.034, .04], [.04, .046], [.03, .05], [.001, .046]].map(q => new THREE.Vector2(...q)), 22), au, x, y, 0, g); const wax = cyl(.0165, .0165, .17, mat(x ? 0x3f7be0 : 0xf7f3e6, { roughness: .55, emissive: x ? 0x1a3f90 : 0x6a5a30, emissiveIntensity: .3 }), x, y + .13, 0, g, 14); wax.castShadow = false; cyl(.002, .002, .02, mat(0x1a1410), x, y + .222, 0, g, 5); const f = grp(x, y + .226, 0, g); const o = M(new THREE.LatheGeometry([[.001, 0], [.013, .012], [.0165, .028], [.012, .05], [.005, .074], [.001, .088]].map(q => new THREE.Vector2(...q)), 14), glow(0xffa632, 3.4), 0, 0, 0, f), i = M(new THREE.SphereGeometry(.008, 10, 8), glow(0xfff3c4, 5), 0, .022, 0, f); i.scale.y = 1.8; o.castShadow = i.castShadow = false; fl.push(f); };
  for (let i = 1; i <= 4; i++) { const r = i * .125; for (const s of [-1, 1]) { const P = []; for (let j = 0; j <= 14; j++) { const a = j / 14 * Math.PI / 2; P.push([s * Math.sin(a) * r, .1 + H - .06 - Math.cos(a) * r, 0]); } tube(P, .0125, au, g, false, 40); sph(.02, au, s * r * .7071, .1 + H - .06 - .7071 * r, 0, g); cup(s * r, .1 + H - .065); } } cup(0, .1 + H + .03);
  g.update = t => fl.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 13 + i * 2) * .07, 1 + Math.sin(t * 9 + i * 1.7) * .13 + Math.sin(t * 23 + i) * .06, 1); f.rotation.z = Math.sin(t * 3.1 + i * 1.3) * .07; }); return g;
}
export function holidayWall(s, z) { // on the wall behind the desk chair: menorah on a shelf, dreidels on it, under it and strung over the bed
  const wd = mat(0x6a3d1e, { roughness: .45 }), au = mat(0xe2b04a, { metalness: 1, roughness: .25 }), C = [['#2a62d8', '#ffffff'], ['#f4f6fb', '#2a62d8'], ['#e2a62a', '#ffffff'], ['#7a3fd0', '#ffffff'], ['#1f9a63', '#ffffff']], g = grp(0, 0, z, s); g.rotation.y = Math.PI;
  const sh = grp(4.45, 1.78, .2, g), me = menorah(); rbox(1.95, .06, .4, .015, wd, 0, 0, 0, sh); for (const k of [-1, 1]) tube([[k * .8, -.03, .14], [k * .8, -.12, .08], [k * .8, -.24, -.18]], .016, au, sh, false, 12); me.scale.setScalar(1.18); me.position.y = .03; sh.add(me); const d0 = [[-.8, 0, .22, .3], [.8, 1, .22, -.35]].map(([x, c, S, r]) => { const d = dreidel(S, ...C[c]); d.position.set(x, .03 + S * 1.12, .02); d.rotation.y = r; sh.add(d); return d; });
  const sw = [], hang = (p, x, y, l, S, c) => { const o = grp(x, y, .03, p); cyl(.004, .004, l, au, 0, -l / 2, 0, o, 5); const d = dreidel(S, ...C[c]); d.position.y = -l - S * 1.08; o.add(d); sw.push([o, d, sw.length]); };
  const P = [[-5.95, 3.25], [-5.25, 3.02], [-4.55, 2.9], [-3.85, 2.9], [-3.15, 3.02], [-2.45, 3.25]]; tube(P.map(([x, y]) => [x, y, .03]), .009, au, g, false, 60); for (let i = 1; i < 5; i++) hang(g, P[i][0], P[i][1], .1 + (i % 2) * .1, .3, [0, 2, 1, 3][i - 1]); hang(g, -2.6, 3.18, .22, .26, 4); hang(g, -5.77, 3.18, .22, .26, 4);
  // The narrow mouldings, hanging strings and tiny individual glyphs
  // project onto the back wall. Keep the solid shelf as the shadow caster.
  g.traverse(o=>{if(o.isMesh)o.castShadow=false;});
  sh.children[0].castShadow=true;
  K.fuse(sh,[me,...d0]);
  const li = lamp(s, 0xffb45a, 5, -4.45, 2.85, z - .75, 5); onUpdate((dt, t) => { me.update(t); li.intensity = 5 + Math.sin(t * 11) * .3 + Math.sin(t * 17) * .25; d0[0].rotation.y = .3 + t * .5; for (const [o, d, i] of sw) { o.rotation.z = Math.sin(t * 1.1 + i) * .05; d.rotation.y = Math.sin(t * .45 + i * 1.9) * .75; } }); return g;
}
