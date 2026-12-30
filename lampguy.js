// The backflip: Zek steps off the Segway and does the best backflip of all time. A man carrying a lamp walks in front of it. Twice.
import { THREE, V, TAU, C, G, FX, ease, clamp, lerp, damp, shot, camTo, onUpdate, afterMotion, tween, wait, say, shake, hint, ui, cine, music, sfx } from './core.js';
import * as K from './models.js';
const { mat, glow, rbox, cyl, sph, cap, tube, tex, M, grp, rig, sign } = K;
const lathe = (pts, m, p, seg = 40) => M(new THREE.LatheGeometry((pts[0][1] > pts.at(-1)[1] ? [...pts].reverse() : pts).map(q => new THREE.Vector2(...q)), seg), m, 0, 0, 0, p);
const ring = (R, r, m, y, p, seg = 72) => { const o = M(new THREE.TorusGeometry(R, r, 8, seg), m, 0, y, 0, p); o.rotation.x = Math.PI / 2; return o; };
const SHADE = 1.95; // middle of the shade, measured up from the foot of the lamp

// A floor lamp far too big for any room. The foot is at the origin, +z is the way it is being carried.
function makeLamp() {
  const g = grp(), brass = mat(0xc99a35, { metalness: .95, roughness: .24 }), dark = mat(0x4a3416, { metalness: .6, roughness: .45 }), gold = mat(0xd9a63c, { roughness: .55, metalness: .35 });
  lathe([[.001, 0], [.25, 0], [.27, .02], [.265, .045], [.2, .062], [.17, .085], [.085, .11], [.05, .16], [.032, .2]], brass, g, 56); ring(.222, .009, dark, .058, g);
  cyl(.021, .021, 1.5, brass, 0, .9, 0, g, 20);
  for (const [y, r] of [[.36, .042], [.72, .034], [1.24, .042]]) { sph(r, brass, 0, y, 0, g, 1, .8, 1); for (const s of [-1, 1]) cyl(r * .8, r * .8, .012, dark, 0, y + s * r * .8, 0, g, 20); }
  // pleated shade, brightest around the bulb
  const lit = tex(16, 256, c => { const q = c.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#a8662a'); q.addColorStop(.38, '#ffd493'); q.addColorStop(.62, '#ffe3b0'); q.addColorStop(1, '#b06f30'); c.fillStyle = q; c.fillRect(0, 0, 16, 256); });
  const H = 1.3, R0 = .56, R1 = .86, SEG = 384, FOLD = 64, geo = new THREE.CylinderGeometry(R0, R1, H, SEG, 10, true), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), y = P.getY(i), k = .5 - y / H, a = Math.atan2(x, z), R = lerp(R0, R1, Math.pow(k, 1.25)) + (.017 + .009 * k) * Math.cos(a * FOLD); P.setX(i, Math.sin(a) * R); P.setZ(i, Math.cos(a) * R); }
  geo.computeVertexNormals();
  const shade = grp(0, SHADE, 0, g); M(geo, mat(0xb98f55, { roughness: 1, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: .3 }), 0, 0, 0, shade); const inner = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffcf8a, emissiveIntensity: .8, side: THREE.BackSide }); M(geo, inner, 0, 0, 0, shade).castShadow = false;
  ring(R0 + .012, .017, gold, H / 2, shade, 96); ring(R1 + .014, .021, gold, -H / 2, shade, 120); ring(R1 - .012, .011, gold, -H / 2 + .09, shade, 120);
  for (let i = 0; i < 84; i++) { const a = i / 84 * TAU, x = Math.sin(a) * (R1 + .012), z = Math.cos(a) * (R1 + .012); cyl(.004, .011, .085, gold, x, -H / 2 - .058, z, shade, 6).castShadow = false; if (i % 2) sph(.013, gold, x, -H / 2 - .02, z, shade); }
  for (let i = 0; i < 3; i++) { const q = grp(0, H / 2 - .02, 0, shade); q.rotation.y = i / 3 * TAU; const w = cyl(.007, .007, R0, brass, 0, 0, R0 / 2, q, 8); w.rotation.x = Math.PI / 2; }
  sph(.115, glow(0xfff0c8, 3), 0, -.12, 0, shade).castShadow = false; cyl(.035, .045, .1, dark, 0, -.27, 0, shade); cyl(.012, .012, .95, brass, 0, .22, 0, shade, 12); lathe([[.001, 0], [.03, .01], [.036, .04], [.018, .075], [.026, .1], [.001, .15]], brass, shade, 24).position.y = H / 2 + .02;
  const chain = grp(.16, -.3, .06, shade); for (let i = 0; i < 17; i++) sph(.0075, brass, 0, -i * .021, 0, chain); sph(.02, mat(0x7a1f1f, { roughness: .4 }), 0, -.37, 0, chain, .8, 1.5, .8);
  // it is not plugged in, and it is on anyway
  const wire = mat(0x3a2c1c, { roughness: .7 }), cord = grp(0, 0, 0, g); tube([[0, .03, -.2], [.02, -.02, -.34], [.05, -.16, -.5], [.0, -.225, -.78], [-.1, -.23, -1.05], [.06, -.23, -1.32], [.0, -.23, -1.6]], .011, wire, cord, false, 60); const plug = grp(0, -.215, -1.66, cord); rbox(.06, .045, .09, .014, wire, 0, 0, 0, plug); for (const s of [-1, 1]) rbox(.007, .02, .05, .003, brass, s * .015, 0, -.065, plug);
  K.fuse(g, [chain]); g.chain = chain; return g;
}

function makeMover() {
  const SK = 0xd9a077, skin = mat(SK, { roughness: .62 }), blue = mat(0x3d6c9e, { roughness: .92, side: 2 }), navy = mat(0x27476c, { roughness: .92 }), glove = mat(0xe3b65a, { roughness: .8 }), hat = mat(0xffc31f, { roughness: .32 }), hair = mat(0x5b4a3c, { roughness: .7 }), dk = mat(0x1d2026, { roughness: .6 }), tin = mat(0xc4cad1, { metalness: .9, roughness: .25 });
  const c = rig({ thigh: .25, shin: .24, torso: .5, headR: .27, sw: .255, arm: .25, armR: .078, legR: .1, skinM: glove, sleeve: blue, cuff: navy, pants: blue, shoe: mat(0x6a4526, { roughness: .85 }), sole: mat(0x241a12), face: { skin: '#d9a077', brow: '#4a392c', browT: 4 } });
  const T = c.torso, H = c.head, r = c.headR; for (const f of [c.footL, c.footR]) f.scale.setScalar(1.12);
  const body = lathe([[.001, -.13], [.2, -.12], [.27, -.05], [.292, .07], [.285, .18], [.25, .3], [.225, .39], [.19, .47], [.1, .54], [.001, .55]], blue, T, 48); body.scale.set(1.04, 1, .94);
  tube([[0, .47, .17], [0, .38, .218], [0, .28, .243], [0, .16, .272], [0, .06, .277], [0, -.05, .258]], .008, tin, T, false, 30);
  for (const s of [-1, 1]) { const q = rbox(.13, .11, .02, .008, navy, s * .115, .285, .222, T); q.rotation.set(-.14, s * .46, 0); const l = rbox(.1, .055, .018, .007, navy, s * .062, .475, .158, T); l.rotation.set(-.6, s * .34, s * .5); }
  { const n = sign('LAMPS', { w: .1, h: .038, fg: '#27476c', bg: '#f3ead2', size: 210, px: 256 }); n.position.set(.12, .305, .238); n.rotation.set(-.14, .46, 0); T.add(n); const b = sign('LAMP CO.', { w: .3, h: .085, fg: '#ffe9b0', size: 190, px: 512 }); b.position.set(0, .3, -.258); b.rotation.set(0, Math.PI, 0); T.add(b); }
  // spare bulbs, like bullets
  const belt = ring(.29, .024, mat(0x6b4526, { roughness: .8 }), .02, T, 48); belt.scale.set(1.04, .95, 1.3); rbox(.07, .055, .02, .008, tin, 0, .02, .292, T); const glass = mat(0xfff3cf, { roughness: .12, metalness: .1, emissive: 0xffc766, emissiveIntensity: .35 }); for (const a of [.55, .95, 1.35, -.55, -.95, -1.35]) { const x = Math.sin(a) * .325, z = Math.cos(a) * .3; sph(.034, glass, x, .058, z, T, 1, 1.12, 1); cyl(.017, .015, .04, tin, x, .012, z, T, 14); }
  cyl(.09, .11, .12, skin, 0, .53, 0, T);
  sph(r, skin, 0, 0, 0, H, 1.03, 1, .96); c.facePatch(r * 1.044, r * 1.016, r * .977, 0); sph(.052, skin, 0, -.02, r * .97, H, 1.05, .9, 1); for (const s of [-1, 1]) sph(.066, skin, s * r * 1.04, -.01, -.01, H, .42, 1.1, .8);
  sph(.12, skin, 0, -.17, .07, H, 1.2, .6, 1); const nape = M(new THREE.SphereGeometry(r * 1.03, 40, 20, Math.PI - .02, Math.PI + .04, .6, 1.25), hair, 0, 0, 0, H); nape.scale.set(1.035, 1, 1); for (const s of [-1, 1]) cap(.022, .07, hair, s * r * 1.0, -.005, .062, H).scale.x = .6; // hair round the back, and sideburns
  // hard hat, with a small lamp on it
  const h = grp(0, .085, -.008, H), R = r * 1.2; h.rotation.x = -.1; const dome = M(new THREE.SphereGeometry(R, 44, 16, 0, TAU, 0, Math.PI / 2), hat, 0, 0, 0, h); dome.scale.set(1, .8, 1.06); const brim = cyl(R * 1.1, R * 1.13, .018, hat, 0, .004, .035, h, 48); brim.scale.z = 1.12;
  for (const s of [-1, 0, 1]) tube(Array.from({ length: 13 }, (_, i) => { const a = lerp(-1.35, 1.35, i / 12), x = s * .075; return [x, Math.cos(a) * R * .8 * Math.sqrt(1 - (x / R) ** 2) + .004, Math.sin(a) * R * 1.06]; }), .013, hat, h, false, 30);
  const band = M(new THREE.TorusGeometry(R * 1.015, .013, 8, 56), dk, 0, .06, 0, h); band.rotation.x = Math.PI / 2; band.scale.set(1, 1.06, 1); const hl = grp(0, .072, R * 1.07, h); cyl(.044, .05, .045, dk, 0, 0, .012, hl, 26).rotation.x = Math.PI / 2; sph(.037, glow(0xfff2cf, 2.6), 0, 0, .034, hl, 1, 1, .4).castShadow = false;
  c.setFace('w'); return c;
}

// The pair of them. `at` puts the lamp somewhere in the hall; he is always on the other end of it.
export function makeLampGuy(s) {
  const c = makeMover(), lamp = makeLamp(), o = { c, lamp, p: V(), dir: V(0, 0, -1), turn: 0, eye: V(), on: false, foot: 0 }, was = V(), way = V(); let yaw = null, swing = 0;
  c.reach = { L: { p: V(), w: 1 }, R: { p: V(), w: 1 } }; s.add(c.root, lamp); c.root.visible = lamp.visible = false;
  o.show = on => { o.on = c.root.visible = lamp.visible = on; yaw = null; };
  // p.y is the height of the middle of the shade
  o.tick = (dt, moved) => {
    const head = Math.atan2(o.dir.x, o.dir.z), cam = Math.atan2(o.eye.x - o.p.x, o.eye.z - o.p.z), d = Math.atan2(Math.sin(cam - head), Math.cos(cam - head)), want = head + clamp(d, -1.05, 1.05) * o.turn;
    if (yaw === null) { yaw = want; was.copy(o.p); } yaw = dt ? damp(yaw, want, 8, dt) : yaw;
    const v = dt ? way.copy(o.p).sub(was).setY(0).length() / dt : 0; was.copy(o.p); c.walk = moved ?? (v > .25 ? clamp(v / 1.9, .5, 1.25) : 0);
    swing = damp(swing, c.walk ? Math.sin(c.t * 9) * .02 : 0, 8, dt);
    c.root.position.set(o.p.x - o.dir.x * .43, 0, o.p.z - o.dir.z * .43); c.root.rotation.y = yaw;
    lamp.position.set(o.p.x, o.p.y - SHADE, o.p.z); lamp.rotation.set(0, head, 0); lamp.rotation.z = swing; lamp.chain.rotation.x = swing * 5;
    c.headY = damp(c.headY || 0, clamp(d - (yaw - head), -.75, .75) * o.turn, 7, dt);
    c.root.updateWorldMatrix(true, false); const lift = clamp(o.p.y - 2.2, 0, .5); [['L', .74], ['R', .98]].forEach(([k, y]) => c.reach[k].p.set(o.p.x, y + lift * .5, o.p.z));
    c.update(dt);
  };
  return o;
}

// ride: { sp, lane, amp, turn } is read by the hallway every frame.
export async function backflip(s, { hall, zek, seg, ride, rider, guy }) {
  const wide = innerWidth > innerHeight, F = (a, b = a) => wide ? a : b, L = hall.lamps[2], kept = { p: L.position.clone(), c: L.color.clone(), i: L.intensity, d: L.distance }, HIPS = 1.12;
  // he pulls up where there is a plain stretch of wall behind him, not a doorway
  let left = Math.min(...hall.rooms.filter(r => r.k < 0).map(r => (((r.o.position.z - 3) % 8) + 8) % 8)), mode = 'near'; if (left < 5) left += 8;
  const spot = V(0, HIPS - .028, -.95), P = spot.clone(), piv = grp(0, 0, 0, s), lock = V(); // P: the middle of Zek
  let follow = false, slide = 0, F0 = .62;
  onUpdate(dt => {
    if (mode === 'near') { ride.sp = left > .01 ? Math.min(3.8, Math.sqrt(4.2 * left) + .05) : 0; left -= ride.sp * dt; ride.lane = damp(ride.lane, 0, 3, dt); ride.amp = damp(ride.amp, 0, 3, dt); }
    if (mode === 'go') ride.sp = damp(ride.sp, 3.8, 1.6, dt);
  });
  afterMotion(dt => {
    if (!guy.on) return; guy.eye.copy(C.pos);
    if (follow) { // the shade stays on the line between the camera and Zek, wherever either of them goes
      lock.lerpVectors(C.pos, P, F0).addScaledVector(guy.dir, slide); lock.y = clamp(lock.y, 2.2, 2.95); const k = dt ? 1 - Math.exp(-15 * dt) : 1; guy.p.x = lock.x; guy.p.z = lerp(guy.p.z, lock.z, Math.abs(slide) > .02 ? 1 : k); if (guy.dir.x) { guy.p.x = lock.x; guy.p.z = lock.z; } guy.p.y = lerp(guy.p.y, lock.y, k);
    } else if (mode === 'go') guy.p.z -= (ride.sp - 1.05) * dt;
    guy.tick(dt, mode === 'go' ? .62 : undefined);
    L.position.set(guy.p.x, guy.p.y - .1, guy.p.z); if (guy.p.z < -14) { guy.show(false); light(false); }
  });
  const light = on => { if (on) { L.color.set(0xffc67a); L.intensity = 3.5; L.distance = 7; } else { L.position.copy(kept.p); L.color.copy(kept.c); L.intensity = kept.i; L.distance = kept.d; } };

  // ---- coast clear
  shot([-1.5, 1.75, 4.3], [0, 1.4, 0], F(46)); camTo([-.75, 1.62, 2.9], [0, 1.5, 0], F(40), 3.2, ease.soft); zek.setFace('w');
  while (left > .02) await wait(.05); ride.sp = 0; mode = 'stop'; ride.lane = ride.amp = 0; music(null); await wait(.25);
  for (const a of [.85, -.85]) { await tween(.28, k => { zek.headY = lerp(a > 0 ? 0 : .85, a, k); }, ease.soft); await wait(.42); }
  await tween(.22, k => { zek.headY = lerp(-.85, -.2, k); }); zek.setFace('smug'); await say('zek', "Nobody's around. Watch this backflip.", { char: zek });

  // ---- off the Segway
  const hop = async (from, to, a, b, up) => { zek.pose('crouch'); await tween(.16, k => { zek.compression = .3 * k; }); sfx.whoosh(); zek.pose('jump'); await tween(.42, k => { zek.root.position.lerpVectors(from, to, k); zek.root.position.y += 4 * up * k * (1 - k); zek.root.rotation.y = lerp(a, b, k); if (k > .6) zek.pose('stand'); }, ease.lin); zek.compression = 0; sfx.footfall(); };
  hall.cut(1); shot([6.2, 1.3, -.75], [0, 1.42, -.75], F(42, 36)); await wait(.35); s.attach(zek.root); zek.headY = 0;
  await hop(zek.root.position.clone(), V(0, -.028, spot.z), 0, 0, .3); zek.pose('stand'); await wait(.3);
  s.add(piv); const hang = () => { piv.position.copy(P); piv.rotation.set(0, 0, 0); piv.add(zek.root); zek.root.position.set(0, -HIPS, 0); zek.root.rotation.set(0, 0, 0); };
  hint('Zek has never missed a backflip.'); await tween(.3, k => { zek.headZ = .4 * k; }); await tween(.4, k => { zek.headZ = lerp(.4, -.4, k); }); await tween(.25, k => { zek.headZ = -.4 * (1 - k); });

  // One perfect backflip. u is how much of it is done; the middle runs in slow motion for as long as `during` takes.
  const UP = 1.72, BACK = .8, air = u => { P.set(0, spot.y + 4 * UP * u * (1 - u), spot.z - BACK * u); piv.position.copy(P); piv.rotation.x = -TAU * ease.soft(clamp((u - .06) / .88, 0, 1)); };
  const flip = async (during, slow) => {
    zek.pose('jump'); sfx.dash(); sfx.whoosh(); await tween(.26, k => air(.36 * k), ease.lin); zek.pose('crouch');
    let u = .36; const drift = onUpdate(dt => { u = Math.min(.66, u + .3 * dt / slow); air(u); }); await during(); drift();
    zek.pose('jump'); const u0 = u; await tween(.26, k => air(lerp(u0, 1, k)), ease.lin);
    P.set(0, spot.y, spot.z - BACK); piv.position.copy(P); piv.rotation.x = 0; zek.pose('crouch'); sfx.slam(); shake(.07); FX.emit(V(P.x, .1, P.z), { n: 12, color: 0xd8c8b0, speed: 1.8, life: .5, size: .2, glow: false, alpha: .4 });
  };
  const windUp = async (sec, enter) => { zek.setFace('angry'); sfx.snare(sec); tween(sec * .45, () => { }).then(() => zek.pose('crouch')); await tween(sec, k => { slide = -enter * (1 - k); }, ease.lin); slide = 0; };
  const start = () => { P.copy(spot); hang(); zek.pose('stand', true); };

  // ---- take one
  start(); guy.dir.set(0, 0, -1); guy.turn = 0; guy.p.set(2.4, 2.2, 5); guy.show(true); light(true); follow = true; F0 = .62; slide = -4.6;
  camTo([6.0, 1.3, -1.05], [0, 1.5, -1.05], F(40, 36), 2.1, ease.soft); tween(1.2, () => { }).then(() => hint('')); await windUp(2.1, 4.6);
  await flip(async () => {
    // freeze the picture on the wrong person
    guy.turn = 1; await wait(.42); const keep = [C.pos.clone(), C.look.clone(), C.fov], face = guy.c.head.getWorldPosition(V()), at = face.clone().add(V(0, wide ? -.02 : -.2, wide ? -.42 : -.05));
    sfx.whoosh(); await camTo(keep[0], at, F(23, 24), .34, ease.expo, true, .05); G.ts = 0; document.querySelector('#gl').classList.add('frozen'); const card = document.querySelector('#card'); card.style.setProperty('--c', '#ffd98a'); document.querySelector('#cardName').textContent = 'Lamp Guy'; document.querySelector('#cardSub').textContent = 'Worst timing in Little Rock'; card.classList.add('on'); sfx.slam();
    await camTo(keep[0], at, F(20, 21), 2.3, ease.lin, true, -.02); card.classList.remove('on'); document.querySelector('#gl').classList.remove('frozen'); G.ts = 1; sfx.whoosh(); await camTo(...keep, .4, ease.expo, true);
    // try to see round him
    const [p, l, f] = keep, lean = (z, y, t) => camTo([p.x, y, p.z + z], [l.x, l.y + (y - 1.3) * .25, l.z], f, t, ease.soft); const line = say('lampguy', "'Scuse me.", { char: guy.c });
    await lean(1.75, 1.35, .7); await wait(.25); sfx.squeak(); await lean(-1.75, 1.35, 1); await wait(.25); await lean(.1, 2.9, .8); await wait(.35); sfx.squeak(); await lean(0, 1.3, .55); await line;
  }, 9);
  guy.turn = 0; const leave = tween(2.1, k => { slide = 5.4 * k; }, k => k * (.55 + .45 * k)); await wait(.3); zek.pose('cheer'); zek.setFace('happy'); sfx.cheer(); sfx.good();
  const party = (n, y = 2.9) => FX.emit(V(.2, y, P.z), { n, color: [0xff5a7a, 0xffd34a, 0x4dd6ff, 0x6dff8a, 0xffffff], speed: 2.4, life: 2.2, size: .075, g: 2.6, grow: 1, glow: false, spread: 1.1 }); party(60); await wait(.5); party(40); await leave; follow = false; guy.show(false);

  // ---- nobody saw it
  const Z = P.z; hall.cut(0); shot([.72, 1.62, Z + 2.5], [0, 1.52, Z], F(38)); zek.pose('stand'); zek.headY = .2; await say('zek', 'Nailed it.', { char: zek }); zek.setFace('w'); await wait(.25); camTo([.52, 1.6, Z + 1.95], [0, 1.54, Z], F(36), 1.6, ease.soft); await say('zek', 'You saw that, right?', { char: zek }); zek.setFace('shock'); await wait(.7);

  // ---- the replay, from the good angle
  const tag = ui('<i></i>INSTANT REPLAY', 'replaytag'); sfx.power(); zek.headY = 0; ride.lane = 1.15; start(); // the Segway is moved over so it is plain that he is not on it
  guy.dir.set(-1, 0, 0); guy.p.set(2.6, 2.2, 1.6); guy.show(true); light(true); follow = true; F0 = .52; slide = -2.7;
  shot([-1.25, 1.35, 4.5], [0, 1.45, -1], F(44, 42)); camTo([-1.1, 1.35, 4.2], [0, 1.6, -1], F(42, 40), 1.7, ease.soft); await windUp(1.7, 2.7);
  await flip(async () => { guy.turn = 1; await wait(.5); const again = say('lampguy', "'Scuse me again.", { char: guy.c }); await camTo([1.15, 1.35, 4.2], [0, 1.6, -1], C.fov, 1.3, ease.soft); sfx.squeak(); await again; }, 5);
  zek.pose('cheer'); zek.setFace('happy'); await wait(.55); tag.remove(); zek.pose('stand');

  // ---- the only witness
  follow = false; ride.lane = 0; hall.cut(1); guy.dir.set(0, 0, -1); guy.turn = 0; guy.p.set(.12, 2.2, -1.08); guy.show(true); piv.position.set(0, HIPS - .028, -2.75); zek.setFace('w');
  shot([wide ? 5.6 : 6.2, 1.55, -1.5], [0, 1.45, -1.5], F(42, 36)); await wait(.35); await say('lampguy', 'Does this go in the kitchen?', { char: guy.c }); zek.headY = .5; shot([1.95, 1.45, -1.3], [0, 1.5, -2.75], F(42)); zek.setFace('smug'); await say('zek', 'Yep. Two miles.', { char: zek });
  hall.cut(0); shot([-1.6, 1.2, -2.05], [.1, 1.36, -.7], F(50)); guy.c.setFace('shock'); sfx.bonk(); await wait(1.1); guy.c.setFace('sad'); await wait(.5);

  // ---- and on he goes
  music('trade'); hall.cut(1); shot([6.2, 1.4, -.2], [0, 1.4, -.2], F(44, 38)); guy.p.set(1.15, 2.2, 3.2); guy.turn = 0; guy.c.setFace('sad'); zek.root.rotation.y = 0; s.attach(zek.root); zek.headY = zek.headX = 0; zek.root.position.set(0, -.028, spot.z);
  await hop(zek.root.position.clone(), rider.localToWorld(seg.stance.clone()), 0, 0, .34); rider.add(zek.root); zek.root.rotation.set(0, 0, 0); seg.mount(zek); s.remove(piv); zek.setFace('w'); await tween(.25, k => { zek.compression = .35 * Math.sin(Math.PI * k); }, ease.lin); zek.compression = 0;
  hall.cut(0); mode = 'go'; shot([-1.95, 1.7, 3.9], [.15, 1.45, .4], F(50)); await camTo([-1.9, 1.5, 3.5], [0, 1.35, -.9], F(48), 3.6, ease.soft); ride.amp = 1;
}
