// Buttons: an enormous father figure with a baby on each arm. Zek meets him on the Segway ride down the hall.
import { THREE, V, TAU, ease, clamp, lerp, damp, shot, camTo, onUpdate, wait, say, reveal, shake, sfx } from './core.js';
import * as K from './models.js';
const { mat, cyl, sph, cap, tube, M, grp, rig, hairShell, mono, LINE, sstep, strand, tex } = K;
const hex = c => '#' + c.toString(16).padStart(6, '0');

function makeBaby(i) {
  const [skin, suit, trim] = [[0xe3aa80, 0xff8f7a, 0xfff0d8], [0xb9794f, 0x6fc3e8, 0xfff0d8]][i], sm = mat(skin, { roughness: .62 }), st = mat(suit, { roughness: .92 }), tm = mat(trim, { roughness: .9 });
  const c = rig({ thigh: .1, shin: .09, torso: .27, headR: .215, sw: .125, arm: .125, armR: .052, legR: .068, skinM: sm, sleeve: st, cuff: tm, pants: st, bare: true, footM: st, shoe: st, face: { skin: hex(skin), brow: '#4a2c18', blush: true } });
  const T = c.torso, H = c.head, r = c.headR;
  sph(.165, st, 0, .1, 0, T, 1, 1.12, .9); sph(.13, st, 0, .2, 0, T, 1, .8, .85);
  sph(r, sm, 0, 0, 0, H, 1, .97, .97); c.facePatch(r * 1.014, r * .986, r * .987, 0);
  sph(.026, sm, 0, -.03, r * .98, H); for (const s of [-1, 1]) sph(.045, sm, s * r * .99, -.01, -.01, H, .5, 1, .8);
  for (const s of [c.footL, c.footR]) s.scale.setScalar(.62);
  // one proud curl, and a bow for the other one
  const hair = mat(0x3a2012, { roughness: .6 });
  tube([[0, r * .9, .03], [.05, r * 1.2, .05], [.02, r * 1.42, .02], [-.05, r * 1.3, .03], [-.01, r * 1.18, .06]], .016, hair, H, false, 24);
  if (i) { const bow = mat(0xffd34a, { roughness: .8 }); for (const s of [-1, 1]) sph(.062, bow, s * .062, r * .98, .07, H, 1, .72, .5); sph(.026, bow, 0, r * .99, .09, H); }
  for (let k = 0; k < 3; k++) { const b = cyl(.019, .019, .012, tm, 0, .19 - k * .07, .137 + (k === 1 ? .012 : 0), T, 14); b.rotation.x = Math.PI / 2; }
  c.pose('sit', true); c.setFace('happy'); return c;
}

// Blue plaid, one tile: two navy bands crossing, pale pinstripes over the top.
const plaid = repeat => mat(0xffffff, { roughness: .95, side: 2, map: tex(256, 256, c => {
  c.fillStyle = '#2f69c9'; c.fillRect(0, 0, 256, 256);
  const both = (col, at, w) => { c.fillStyle = col; c.fillRect(at, 0, w, 256); c.fillRect(0, at, 256, w); };
  both('rgba(10,22,66,.62)', 24, 84); both('rgba(120,180,255,.5)', 156, 44); both('rgba(255,255,255,.85)', 62, 8); both('rgba(255,255,255,.55)', 174, 7); both('rgba(8,16,48,.6)', 226, 10);
}, { repeat }) });
const checks = repeat => mat(0xffffff, { roughness: .85, side: 2, map: tex(128, 128, c => { c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#17181c'; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64); }, { repeat }) });

export function makeButtons() {
  const SK = 0xc88d62, skin = mat(SK, { roughness: .62 }), knit = plaid([9, 3]), rib = mat(0x14234f, { roughness: .95, side: 2 }), tee = mat(0xe2dccd, { roughness: .9, side: 2 }), hair = mat(0x2b1a10, { roughness: .6 });
  const c = rig({ thigh: .33, shin: .33, torso: .66, headR: .3, sw: .41, arm: .42, armR: .125, legR: .155, skinM: skin, sleeve: plaid([3, 2]), cuff: rib, pants: mat(0x3a3530), shoe: mat(0x6b3b2a, { roughness: .95 }), sole: mat(0x4a2519), face: { skin: hex(SK), brow: '#2b1a10', browT: 4, blush: true } });
  const T = c.torso, H = c.head, r = c.headR;
  for (const f of [c.footL, c.footR]) f.scale.set(1.55, 1.3, 1.35);
  // One body profile with a proper belly. Everything he wears is the same surface pushed out a little.
  const prof = mono([[-.2, .29], [-.12, .385], [0, .445], [.15, .455], [.3, .435], [.44, .405], [.54, .37], [.62, .3], [.68, .2], [.72, .1]]);
  const surf = (th, y, off = 0) => { const R = prof(y) + off, q = Math.max(0, Math.cos(th)); return V(Math.sin(th) * R * 1.2, y, Math.cos(th) * R * .92 + .15 * q * Math.exp(-(((y - .1) / .22) ** 2))); };
  const sheet = (m, nu, nv, f, p = T) => { const P = [], ix = [], uv = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv).toArray()); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return M(g, m, 0, 0, 0, p); };
  const NECK = .34, open = y => .62 * clamp((y - NECK) / .3, 0, 1);
  sheet(knit, 64, 36, (u, v) => surf((u - .5) * TAU, lerp(.71, -.2, v)));
  sheet(rib, 64, 4, (u, v) => surf((u - .5) * TAU, lerp(-.1, -.2, v), .014));
  sheet(tee, 14, 12, (u, v) => { const y = lerp(.68, NECK, v); return surf((u - .5) * 2 * open(y), y, .006); });
  sheet(rib, 4, 30, (u, v) => surf((u - .5) * .22, lerp(NECK + .02, -.2, v), .012));
  for (const s of [-1, 1]) tube(Array.from({ length: 8 }, (_, i) => { const y = lerp(.66, NECK, i / 7); return surf(s * (open(y) + .015), y, .012).toArray(); }), .022, rib, T);
  const flap = plaid([.7, 1.1]); for (const s of [-1, 1]) sheet(flap, 8, 14, (u, v) => { const y = lerp(.69, .44, v), w = .42 * Math.sin(Math.PI * Math.min(1, .28 + v * .5)) * (v > .7 ? 1 - (v - .7) / .3 : 1); return surf(s * (open(y) + .01 + u * w), y - u * .035, .032 + .012 * Math.sin(u * Math.PI)); }); // jacket collar
  cyl(.13, .16, .16, skin, 0, .64, 0, T);
  // the buttons he is named for: huge, and no two alike
  [0xe5383b, 0x2f7de1, 0xffd34a, 0x35b56a].forEach((col, i) => {
    const y = .275 - i * .118, p = surf(0, y, .02), n = surf(0, y + .02, .02).sub(surf(0, y - .02, .02)); const g = grp(p.x, p.y, p.z, T), m = mat(col, { roughness: .3 }), R = .057; g.rotation.x = Math.atan2(n.y, -n.z) * -1 + Math.PI; g.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, -n.z, n.y).normalize());
    cyl(R, R, .02, m, 0, .006, 0, g, 28); const rim = M(new THREE.TorusGeometry(R * .9, .0095, 8, 30), m, 0, .017, 0, g); rim.rotation.x = Math.PI / 2;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cyl(.0075, .0075, .004, mat(0x1c120c), a * .015, .0175, b * .015, g, 10);
  });
  // a cloth over the shoulder, for accidents
  const cloth = mat(0xffffff, { roughness: 1, side: 2 }); sheet(cloth, 10, 20, (u, v) => { const a = lerp(-.95, 1.1, v), x = -.27 + (u - .5) * .17; return V(x, .6 - .36 * a * a + .012 * Math.sin(u * 9), .02 + a * (a > 0 ? .3 : .27)); });
  // head: tight curls under a checkered cap, a serious moustache and a goatee
  sph(r, skin, 0, 0, 0, H, 1, 1.05, .97); c.facePatch(r * 1.014, r * 1.066, r * .987, 0);
  sph(.06, skin, 0, -.02, r * .97, H, 1, .85, 1); for (const s of [-1, 1]) sph(.066, skin, s * r * 1.0, 0, -.01, H, .45, 1.05, .8);
  sph(.17, skin, 0, -.21, .07, H, 1.25, .62, 1); // second chin
  hairShell(H, r * 1.03, hair, mono(LINE.short), (a, y, d) => .042 + (.022 * Math.sin(d.x * 26) * Math.sin(d.z * 26 + d.y * 9) + .008 * strand(d, 18)) * (1 - sstep(.3, .5, y)));
  const hat = grp(0, .125, -.012, H), CR = .388; hat.rotation.x = -.13;
  const dome = M(new THREE.SphereGeometry(CR, 48, 18, 0, TAU, 0, Math.PI / 2), checks([9, 3]), 0, 0, 0, hat); dome.scale.set(1, .86, 1.02);
  const band = M(new THREE.CylinderGeometry(CR * 1.012, CR * 1.012, .05, 48, 1, true), rib, 0, .012, 0, hat); band.scale.z = 1.02; sph(.034, rib, 0, CR * .86, 0, hat, 1, .55, 1);
  const peak = (u, v) => { const a = (u - .5) * 1.8, e = Math.cos(a / .9 * Math.PI / 2), k = Math.sin(a); return V(k * CR * 1.012, .004 - v * (.03 * v + .07 * k * k), Math.cos(a) * CR * 1.03 + v * .25 * Math.pow(Math.max(0, e), .55)); };
  sheet(checks([4, 1.5]), 32, 8, peak, hat); tube(Array.from({ length: 25 }, (_, i) => peak(i / 24, 1).toArray()), .011, rib, hat, false, 60);
  // a mouth big enough for the job, kept shut under the moustache until it is needed
  const tash = grp(0, 0, 0, H), maw = grp(0, -.175, r * .845, H); sph(.1, mat(0x3a0f10, { roughness: .8 }), 0, 0, 0, maw, 1.12, 1, .62); sph(.06, mat(0xe0605e, { roughness: .5 }), 0, -.05, .034, maw, 1.05, .6, .62); K.rbox(.125, .03, .03, .012, mat(0xffffff, { roughness: .3 }), 0, .062, .045, maw); maw.visible = false;
  for (const s of [-1, 1]) { const o = cap(.045, .12, hair, s * .075, -.095, r * .99, tash); o.rotation.z = Math.PI / 2 + s * .3; o.scale.z = .8; const e = cap(.026, .07, hair, s * .172, -.108, r * .885, tash); e.rotation.set(0, s * .5, Math.PI / 2 - s * .5); }
  // the goatee rides down with his jaw
  const goat = grp(0, 0, 0, H); sph(.09, hair, 0, -.248, .248, goat, 1.08, .72, .78); const tip = M(new THREE.ConeGeometry(.074, .16, 20), hair, 0, -.335, .275, goat); tip.rotation.x = Math.PI - .32; tip.scale.z = .7;
  const sides = [-1, 1].map(s => { const o = cap(.031, .08, hair, s * .112, -.185, .222, H); o.rotation.z = -s * .42; return o; });
  // the babies sit on his forearms, and his hands stay underneath them
  c.babies = [1, -1].map((s, i) => { const b = makeBaby(i); b.root.scale.setScalar(.66); b.root.position.set(s * .5, .075, .4); b.root.rotation.y = -s * .12; T.add(b.root); b.t = i * 1.9; return b; });
  c.reach = { L: { p: V(), w: 1 }, R: { p: V(), w: 1 } };
  const base = c.update; c.joy = 0; c.shout = 0; let hop = 0, gape = 0;
  c.update = dt => {
    c.root.updateWorldMatrix(true, true); for (const [k, s] of [['L', 1], ['R', -1]]) T.localToWorld(c.reach[k].p.set(s * .3, .1, .52));
    base(dt); hop = damp(hop, c.joy, 9, dt); gape = damp(gape, c.shout, 22, dt); maw.visible = gape > .04; maw.scale.set(.75 + .4 * gape, Math.max(.05, gape * (1.12 + .1 * Math.sin(c.t * 31))), 1); maw.position.y = -.165 - .035 * gape; tash.position.y = .03 * gape; goat.position.set(0, -.07 * gape, .07 * gape); sides.forEach((o, i) => { const q = i ? 1 : -1; o.position.set(q * (.112 + .03 * gape), -.185 - .035 * gape, .222); o.scale.y = 1 + .45 * gape; }); tash.rotation.z = gape * .03 * Math.sin(c.t * 37);
    c.babies.forEach((b, i) => { b.update(dt); b.root.position.y = .075 + hop * .05 * Math.abs(Math.sin(c.t * 9 + i * 1.4)); b.headZ = Math.sin(c.t * 1.7 + i * 2) * .1; });
  };
  c.root.scale.setScalar(1.88); c.pose('hold', true); c.setFace('w'); return c;
}

// The ride slows to a stop beside him, they say what they have to say, and it rolls on.
// ride: { sp, lane, amp } is read by the hallway every frame.
export async function meetButtons(s, { hall, zek, ride }) {
  const b = makeButtons(), STOP = 2.35, wide = innerWidth > innerHeight; let mode = 'near', yell = 0; b.root.position.set(1.02, 0, 17); b.root.rotation.y = Math.PI + .2; s.add(b.root); hall.ahead(20);
  zek.setFace('w'); zek.red(0);
  onUpdate(dt => {
    if (!b.root.visible) return; b.root.position.z -= ride.sp * dt;
    if (mode === 'near') { const d = b.root.position.z - STOP; ride.sp = d > .01 ? Math.min(3.8, Math.sqrt(4.2 * d) + .05) : 0; const k = clamp(1 - d / 9, 0, 1); ride.lane = -1.02 * ease.soft(k); ride.amp = 1 - k; zek.headY = .42 * k; zek.headX = -.26 * k; }
    else if (mode === 'go') { ride.sp = damp(ride.sp, 3.8, 1.6, dt); const past = b.root.position.z < -1; if (past) { ride.lane = damp(ride.lane, 0, 1.4, dt); ride.amp = damp(ride.amp, 1, 1.4, dt); } zek.headY = damp(zek.headY, past ? 0 : .5, 4, dt); zek.headX = damp(zek.headX, 0, 3, dt); b.headY = damp(b.headY || 0, past ? 0 : .5, 3, dt); if (b.root.position.z < -34) b.root.visible = false; }
    if (b.root.position.z < -34) b.root.visible = false;
    b.shout = yell; b.update(dt);
  });
  shot([1.0, 2.3, -4.1], [.3, 1.7, 5], wide ? 48 : 62); camTo([.75, 1.9, -3], [.3, 1.95, 3], wide ? 48 : 62, 4.6, ease.soft);
  while (b.root.position.z - STOP > .02) await wait(.05); ride.sp = 0; mode = 'stop'; await wait(.25);
  await reveal(b, 'Buttons', 'Super large father figure', '#ffb43a', { dist: wide ? 4.1 : 5, side: -.12, up: -.5, ty: -.04, face: 'w' });
  hall.cut(1); shot([wide ? 6.9 : 5.6, 1.9, .6], [0, 1.86, 1.1], wide ? 44 : 48); await say('zek', "How's it going, Buttons?", { char: zek });
  hall.cut(0); shot([.1, 1.35, -1.6], [.95, 2.4, 2.35], wide ? 46 : 62); b.headX = -.22; sfx.breathIn(); await wait(.55); // he fills up first
  b.headX = .1; b.joy = 1; yell = 1; b.setFace('rage'); b.babies.forEach(q => { q.pose('cheer'); q.joints.lL.rotation.x = -1.5; }); sfx.wakipai(); shake(.2); camTo([.3, 1.7, -.75], [1.0, 2.55, 2.35], wide ? 48 : 64, .5, ease.expo);
  const rumble = onUpdate(() => { if (yell) shake(.045); }); await say('buttons', 'Wakipai!!!!!!!!', { shout: true }); yell = 0; b.headX = 0; b.setFace('w'); b.joy = .35;
  shot([-.35, 1.62, 2.75], [-.78, 1.48, 0], wide ? 40 : 52); await wait(.5); await say('zek', 'Yeah, man.', { char: zek });
  mode = 'go'; hall.ahead(10); shot([-1.95, 1.7, 3.9], [.15, 1.45, .4], wide ? 50 : 64); await camTo([-1.9, 1.5, 3.5], [0, 1.4, -.6], wide ? 46 : 60, 3.4, ease.soft); zek.headY = zek.headX = 0; mode = 'past';
  return b;
}
