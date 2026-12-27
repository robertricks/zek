// Terrorist planes box in Zek Force One, a gatling turret rises out of the roof, and Zek shoots back.
// Everything lives in the jet's own frame: the sky moves, the jet stays near the origin with its nose along +z.
import { THREE, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, damp, cam, toScreen, shot, camTo, onUpdate, tween, wait, onEnd, cine, hint, say, reveal, minigame, pop, shake, hitstop, music, sfx } from './core.js';
import { loadGuns, gunMotor, startBurst } from './audio.js';
import * as K from './models.js';
import { fighter, chute, suitcase, makeHandler } from './raiders.js';
import { parachutist, ragdoll } from './pilots.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, sign, tube, M, fuse } = K;
const COARSE = matchMedia('(pointer:coarse)').matches, UP = V(0, 1, 0), RED = 0xc81e1e;
const asChar = (o, y, z = 0) => ({ root: o, head: grp(0, y, z, o) });

const rocket = () => { const g = grp(), b = cyl(.17, .17, 2, mat(0xe8eaee, { roughness: .4 }), 0, 0, 0, g, 14); b.rotation.x = Math.PI / 2; const n = M(new THREE.ConeGeometry(.17, .5, 14), mat(RED), 0, 0, 1.25, g); n.rotation.x = Math.PI / 2; for (let i = 0; i < 2; i++) box(.8, .02, .4, mat(RED), 0, 0, -.8, g).rotation.z = i * Math.PI / 2; const f = sph(.24, glow(0xffb04a, 6), 0, 0, -1.15, g, 1, 1, 1.9); g.traverse(o => { o.castShadow = false; }); g.visible = false; f.castShadow = false; return g; };

// ---------- the gun ----------
export function turret(J) {
  // the hull is stretched along z, so undo that before anything turns
  const R = grp(0, 1.1, 1.62, J); J.beacon[0].position.z = .7; R.scale.z = 1 / J.scale.z; const st = mat(0x2b2f36, { metalness: .9, roughness: .34 }), lt = mat(0x8f98a3, { metalness: 1, roughness: .26 }), au = mat(0xe0a92e, { metalness: 1, roughness: .24 }), gn = mat(0x0f6a35, { roughness: .35, metalness: .3 }), br = mat(0xd9a03a, { metalness: 1, roughness: .3 });
  const col = M(new THREE.TorusGeometry(.8, .06, 12, 56), lt, 0, .06, 0, R); col.rotation.x = Math.PI / 2; const pit = cyl(.79, .79, .02, mat(0x050608), 0, .05, 0, R, 40); pit.receiveShadow = false; M(new THREE.CylinderGeometry(.82, .86, .5, 56, 1, true), mat(0xe4e7ec, { roughness: .4, side: 2 }), 0, -.19, 0, R); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; cyl(.025, .025, .04, st, Math.cos(a) * .8, .12, Math.sin(a) * .8, R, 6); }
  const door = [-1, 1].map(s => { const h = grp(s * .8, .09, 0, R), d = M(new THREE.CylinderGeometry(.8, .8, .045, 32, 1, false, s > 0 ? 0 : Math.PI, Math.PI), gn, -s * .8, 0, 0, h); box(.03, .02, .5, au, -s * .25, .03, 0, h); d.castShadow = true; return h; });
  const Y = grp(0, 0, 0, R), z = K.makeZek('jiggly'); z.root.position.set(0, -.36, -.22); z.shades.visible = true; z.setFace('smug'); Y.add(z.root);
  const ring = M(new THREE.TorusGeometry(.7, .045, 10, 48), st, 0, .12, 0, Y); ring.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const a = rbox(.09, .62, .34, .03, st, s * .37, .36, .62, Y); a.rotation.x = .12; const p = cyl(.09, .09, .1, au, s * .37, .62, .66, Y, 20); p.rotation.z = Math.PI / 2; const sh = rbox(.5, .62, .05, .03, gn, s * .62, .5, .7, Y); sh.rotation.y = s * .42; rbox(.36, .035, .06, .01, au, s * .62, .72, .73, Y).rotation.y = s * .42; }
  const P = grp(0, .62, .66, Y); rbox(.4, .34, .62, .06, st, 0, 0, -.02, P); const mo = cyl(.23, .23, .5, st, 0, 0, .5, P, 32); mo.rotation.x = Math.PI / 2; for (const q of [.3, .5, .7]) { const c = M(new THREE.TorusGeometry(.232, .016, 8, 36), au, 0, 0, q, P); c.castShadow = false; }
  const sg = sign('COMPLAINTS', { w: .5, h: .13, fg: '#ffcf4a', bg: '#0c0d10', size: 220 }); for (const s of [-1, 1]) { const q = s > 0 ? sg : sg.clone(); q.position.set(s * .206, .06, -.02); q.rotation.y = s * Math.PI / 2; P.add(q); }
  const dr = cyl(.27, .27, .34, gn, -.47, -.12, -.02, P, 30); dr.rotation.z = Math.PI / 2; cyl(.275, .275, .04, au, -.47, -.12, -.02, P, 30).rotation.z = Math.PI / 2; for (let i = 0; i < 9; i++) { const k = i / 8, a = Math.PI * (1 - k), o = cyl(.022, .022, .2, br, lerp(-.42, -.12, k), .16 + Math.sin(a) * .15, .06, P, 8); o.rotation.x = Math.PI / 2; } // drum and belt
  const grips = [1, -1].map(s => { const h = grp(s * .17, .02, -.42, P); cyl(.032, .032, .2, mat(0x0a0a0c), 0, 0, 0, h, 12); box(.04, .03, .14, st, 0, .1, .07, h); return h; });
  const B = grp(0, 0, .72, P); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = cyl(.036, .036, 1.9, lt, Math.cos(a) * .118, Math.sin(a) * .118, .95, B, 14); b.rotation.x = Math.PI / 2; const h = cyl(.022, .022, .02, mat(0x020202), Math.cos(a) * .118, Math.sin(a) * .118, 1.905, B, 10); h.rotation.x = Math.PI / 2; } for (const [q, r] of [[.35, .175], [1.05, .17], [1.72, .18]]) { const c = cyl(r, r, .06, q > 1.5 ? au : st, 0, 0, q, B, 30); c.rotation.x = Math.PI / 2; } const ax = cyl(.03, .03, 1.7, st, 0, 0, .85, B, 10); ax.rotation.x = Math.PI / 2;
  fuse(B); fuse(P, [B, ...grips]); fuse(Y, [P, z.root]);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, map: tex(128, 128, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); c.translate(64, 64); const g = c.createRadialGradient(0, 0, 0, 0, 0, 40); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffd34a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); c.fillStyle = '#ffb02e'; for (let i = 0; i < 7; i++) { c.rotate(TAU / 7); c.beginPath(); c.moveTo(-7, 8); c.lineTo(0, 62); c.lineTo(7, 8); c.fill(); } }) })); fl.position.set(0, 0, 2.05); fl.visible = false; B.add(fl); const li = new THREE.PointLight(0xffb04a, 0, 9, 1.4); li.position.set(0, .2, 2); P.add(li);
  z.reach = { L: { p: V(), w: 1 }, R: { p: V(), w: 1 } }; Y.visible = false; const T = { R, Y, P, B, z, door, fl, li, spin: 0, yaw: 0, pitch: 0, flash: 0, muzzle: () => P.localToWorld(V(0, 0, 2.75)) };
  T.lift = k => { Y.visible = k > .001; Y.position.y = -1.95 * (1 - k); }; T.open = k => door.forEach((d, i) => { d.rotation.z = (i ? -1 : 1) * 2.15 * k; });
  T.update = dt => { Y.rotation.y = T.yaw; P.rotation.x = -T.pitch + rand(-.009, .009) * T.flash; P.position.z = .66 - T.flash * .11; B.rotation.z += T.spin * dt; T.flash = Math.max(0, T.flash - dt * 16); fl.visible = T.flash > .1; fl.scale.setScalar(.6 + T.flash * rand(.7, 1.35)); fl.material.rotation = rand(TAU); li.intensity = T.flash * 22; if (!Y.visible) return; Y.updateWorldMatrix(true, true); grips[0].getWorldPosition(z.reach.L.p); grips[1].getWorldPosition(z.reach.R.p); z.headX = -T.pitch * .5; z.update(dt); }; return T;
}

export function makeDogfight(s, J, fly) {
  const T = turret(J), proto = fighter(false), boss = fighter(true), all = grp(0, 0, 0, s), E = [], t0 = { t: 0 };
  for (let i = 0; i < 12; i++) { const ace = i === 11, o = ace ? boss : i ? proto.clone() : proto; o.visible = false; all.add(o); E.push({ o, ace, fl: o.children.filter(q => q.material && q.material.blending === THREE.AdditiveBlending && q.geometry.type === 'ConeGeometry'), st: 'off', hp: 1, max: ace ? 95 : 15, a: 0, r: 50, h: 4, da: 0, k: 1, ph: rand(9), p: V(), v: V(), ch: 0, t: 0 }); }
  const pilotSize = 2.15, canopySize = 1.7, canopyHits = 10, freefallHits = 19;
  const fallWindow = 4.1, shotInterval = .058;
  const cano = chute(), pilot = parachutist();
  const CH = Array.from({ length: 6 }, () => {
    const c = cano.clone(), m = pilot.clone();
    m.visible = false;
    all.add(c, m);
    c.userData = { man: m, rag: ragdoll(m, pilotSize), pin: [V(), V(), V(), V()] };
    return c;
  });
  const PC = CH.map(c => ({ o: c, chute: true, hp: 0, p: V() })), RK = [0, 1, 2, 3].map(() => { const o = rocket(); all.add(o); return { o, on: false, hp: 2, p: V(), q: V(), v: 0, t: 0 }; });
  const tm = new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false }); tm.color.multiplyScalar(2); const tg = new THREE.BoxGeometry(.075, .075, 4.2), TR = [...Array(16)].map(() => { const o = new THREE.Mesh(tg, tm); o.visible = false; all.add(o); return { o, k: 1, a: V(), b: V(), d: 1 }; });
  const CN = 40, cs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.022, .022, .13, 8), mat(0xe0a83a, { metalness: 1, roughness: .25 }), CN), CA = [...Array(CN)].map(() => ({ p: V(0, -999, 0), v: V(), r: 0 })), mx = new THREE.Matrix4(), qu = new THREE.Quaternion(), eu = new THREE.Euler(), one = V(1, 1, 1), look = new THREE.Object3D(), tmp = V(), dir = V(); cs.frustumCulled = false; all.add(cs); let ci = 0, ti = 0, chi = 0;
  s.userData.dog = { E, RK, T };
  // the Baggage Handler, his weak spots (two engines, a heart, a fist) and the luggage he throws
  const H = makeHandler(), BT = [0, 1, 2, 3].map(i => ({ part: i, p: V(), hp: 0, max: [84, 84, 180, 15][i], size: [3.5, 3.5, 2.9, 2.8][i], st: 'off' })), BAG = [...Array(9)].map((_, i) => { const o = suitcase([0xb3272d, 0x2b63b5, 0x2f8a56, 0xd98a1f, 0x7a3fb0][i % 5]); o.scale.setScalar(2.3); o.visible = false; all.add(o); return { o, on: false, hp: 2, p: V(), q: V(), d: V(), v: 0, t: 0 }; }), B = { a: 0, to: 0, y: 0 }; H.root.visible = false; all.add(H.root, H.beam);
  const place = () => { H.root.position.set(Math.sin(B.a) * 50, B.y + Math.sin(t0.t * 1.2) * 1.2, Math.cos(B.a) * 50); H.root.rotation.y = B.a + Math.PI; };

  const spawn = (e, a, r, h, far) => { e.a = a; e.r = r; e.h = h; e.da = rand(.13, .26) * pick([-1, 1]); e.k = .9; e.hp = e.max; e.st = 'fly'; e.ch = 0; e.v.set(0, 0, 0); e.o.visible = true; far === 'below' ? e.p.set(Math.sin(a) * r * 1.1, -46, Math.cos(a) * r * 1.1 - 14) : e.p.set(Math.sin(a) * 190, h + 24, Math.cos(a) * 190); };
  const kill = e => { e.st = 'dead'; e.t = 0; e.v.set(clamp(e.v.x, -12, 12) + rand(-3, 3), 5, -14); FX.boom(e.p, e.ace ? 3.4 : 2); sfx.blast(e.ace ? 1.4 : 1, side(e.p)); shake(e.ace ? .34 : .15); const c = CH[chi++ % CH.length]; c.visible = true; c.position.copy(e.p).add(V(0, 5, 0)); c.userData.t = c.userData.cut = c.userData.jolt = 0; c.rotation.set(0, 0, 0); c.scale.setScalar(.01); c.userData.rag.reset(tmp.copy(c.position).add(V(0, -.3 * canopySize - .4 * pilotSize, 0)), V(rand(-5, 5), 9, rand(-5, 5))); hang(c); PC[CH.indexOf(c)].hp = canopyHits; };
  // hands on the lines, shoulders in the harness; everything below that swings
  const hang = (c, attach = true) => {
    const u = c.userData;
    for (const [i, joint] of [3, 6, 5, 8].entries()) {
      const side = i % 2 ? 1 : -1;
      const x = i < 2 ? .19 * pilotSize : .31 * canopySize;
      const y = i < 2 ? -.3 * canopySize : .19 * canopySize;
      u.pin[i].set(side * x, y, .02).applyEuler(c.rotation).add(c.position);
      if (attach) u.rag.pins.set(joint, u.pin[i]);
    }
  };
  // a round lands on a body: it is thrown about, and what the round hit can come off
  const LIMB = { 2: 'HEADS UP', 5: 'HAND LUGGAGE', 8: 'HAND LUGGAGE', 4: 'DISARMED', 7: 'DISARMED', 11: 'EXTRA LEG ROOM', 14: 'EXTRA LEG ROOM', 10: 'EXTRA LEG ROOM', 13: 'EXTRA LEG ROOM' }, RAGS = [0x59624a, 0x424a38, 0x9a8a62], RD = [0xb01216, 0x7a0d10, 0xd8262a];
  const burst = (p, n, k = 1) => { FX.emit(p, { n, color: RD, speed: 8 * k, life: .45, size: .17 * k, g: 14, glow: false, drag: 1 }); if (n > 4) FX.emit(p, { n: 1, color: 0x7a1014, speed: 1, life: .3, size: .8, grow: 2, glow: false, alpha: .32, dir: V(0, 0, -9) }); FX.emit(p, { n: n > 4 ? 7 : 2, color: RAGS, speed: 7 * k, life: 1, size: .2, g: 7, glow: false, drag: 1.6 }); };
  function wound(q, to) {
    const u = q.o.userData, r = u.rag;
    dir.copy(to).sub(cam.position).normalize();
    dir.y += .22;
    const j = r.hit(to, dir, u.cut ? 26 : 22, u.cut ? 5 : 3);
    // Keep the angular response, but limit cumulative translation from a burst.
    tmp.set(0, 0, 0);
    for (let i = 0; i < r.V.length; i++) if (!r.gone.has(i)) tmp.add(r.V[i]);
    tmp.divideScalar(r.V.length - r.gone.size);
    const speed = tmp.length();
    if (speed > 8) {
      tmp.multiplyScalar(1 - 8 / speed);
      for (let i = 0; i < r.V.length; i++) if (!r.gone.has(i)) r.V[i].sub(tmp);
    }
    u.jolt = Math.min(1, u.jolt + .4);
    burst(r.X[j], 2);
    sfx.thwack(side(to));
    if (!u.cut) {
      if (q.hp === 6 || q.hp === 3) r.pins.delete(q.hp === 6 ? 5 : 8);
      return;
    }
    // Separate the big reactions by roughly a third of a second. Even
    // center hits progress through the closest remaining joints in stages.
    const hits = freefallHits - q.hp;
    if (hits !== 5 && hits !== 11 && hits !== 16) return;
    let joint, best = Infinity;
    for (const k of [5, 8, 11, 14, 4, 7, 10, 13, 2]) {
      if (r.gone.has(k)) continue;
      const miss = r.X[k].distanceToSquared(to);
      if (miss < best) { best = miss; joint = k; }
    }
    if (joint === undefined) return;
    const at = r.sever(joint, dir, rand(5, 11));
    if (!at) return;
    burst(at, 9, 1.2); sfx.tear(side(at)); hitstop(.03);
    return LIMB[joint];
  }
  const snip = q => { const u = q.o.userData; q.hp = freefallHits; u.cut = 1; u.t = 0; u.rag.free(rand(5, 10)); sfx.rip(); sfx.fall(); FX.emit(q.p.clone().add(V(0, 3.4, 0)), { n: 26, color: [0xc81e1e, 0xf4f1e8, 0xffcf4a], speed: 8, life: 1.2, size: .55, g: 5, glow: false, drag: 1.4 }); }; // the canopy goes, the rest carries on down
  const finishPilot = q => {
    const u = q.o.userData;
    const d = q.p.clone().sub(cam.position).normalize();
    const p = u.rag.breakApart(d);
    if (!p) return;
    // A short directional spray, then a softer cloud carried away in the slipstream.
    const drift = d.multiplyScalar(4).add(V(0, 0, -6));
    FX.emit(p, { n: 56, color: RD, speed: 12, size: .21, life: .46, spread: .36, dir: drift, drag: 2, g: 8, glow: false });
    FX.emit(p, { n: 24, color: RD, speed: 4.7, size: 1.65, grow: 3, life: .94, spread: .67, alpha: .34, dir: drift, drag: 1.3, glow: false });
    FX.emit(p, { n: 15, color: RAGS, speed: 9, size: .25, life: .64, spread: .25, g: 9, glow: false });
    sfx.breakup(side(p));
    hitstop(.045);
  };
  const drop = r => { r.on = r.o.visible = false; };
  loadGuns(); let motor = null; onEnd(() => motor && motor.stop()); const side = p => tmp2.copy(p).applyMatrix4(cam.matrixWorldInverse).normalize().x, tmp2 = V();
  const step = dt => {
    t0.t += dt; T.update(dt); if (T.Y.visible && !motor) motor = gunMotor(); if (motor) motor.set(T.Y.visible ? Math.min(1, T.spin / 46) : 0, T.flash > .2);
    for (const e of E) {
      if (e.st === 'off') continue; e.t += dt;
      if (e.st === 'dead') { // spins away burning, then goes up
        e.v.y -= 15 * dt; e.p.addScaledVector(e.v, dt); e.o.rotateZ(dt * 5); e.o.rotateX(dt * 1.6); e.o.position.copy(e.p); FX.emit(e.p, { n: 2, color: [0xff7a1a, 0xffb02e, 0xff3b0a], speed: 1.5, life: .6, size: 2.2, grow: .3, spread: .7, dir: V(0, 0, -14) }); FX.emit(e.p, { n: 1, color: 0x26231f, speed: 1, life: 1.7, size: 2.4, grow: 2.2, glow: false, alpha: .6, dir: V(0, 0, -16) });
        if (e.t > 1.35) { FX.boom(e.p, 2.2); sfx.farBlast(side(e.p)); e.st = 'off'; e.o.visible = false; } continue;
      }
      e.a += e.da * dt; tmp.set(Math.sin(e.a) * e.r, e.h + Math.sin(t0.t * 1.1 + e.ph) * 3.6, Math.cos(e.a) * e.r); const b = e.p.clone(); e.p.lerp(tmp, 1 - Math.exp(-e.k * dt)); if (dt > 0) e.v.lerp(b.subVectors(e.p, b).divideScalar(dt), 1 - Math.exp(-5 * dt));
      dir.set(e.v.x, e.v.y, e.v.z * .4 + 52).normalize(); if (e.ch > 0) dir.lerp(tmp.copy(e.p).negate().normalize(), Math.min(1, (1.15 - e.ch) * 2.2)).normalize(); look.position.copy(e.p); look.lookAt(tmp.copy(e.p).add(dir)); look.rotateZ(clamp(-e.v.x * .035, -1.1, 1.1)); e.o.position.copy(e.p); e.o.quaternion.slerp(look.quaternion, 1 - Math.exp(-6 * dt)); for (const f of e.fl) f.scale.set(1, rand(.75, 1.2), 1);
    }
    if (H.root.visible) { place(); H.update(dt); BT.forEach((b, i) => H.at(i, b.p)); for (const i of [0, 1]) if (H.eng[i].bad.visible) { FX.fire(BT[i].p.clone().add(V(0, 1.5, 0)), 2.6); if (Math.random() < .5) FX.smoke(BT[i].p.clone().add(V(0, 2.4, 0)), 3.4); } }
    for (const c of CH) { const u = c.userData, r = u.rag; u.man.visible = c.visible; if (!c.visible) continue; u.t += dt; u.jolt = Math.max(0, (u.jolt || 0) - dt * 2.4); for (const b of r.bits) if (!r.broken && b.t < .8 && Math.random() < 1 - Math.exp(-32 * dt)) FX.emit(b.p, { n: 1, color: RD, speed: .6, life: .4, size: .15, g: 6, glow: false }); const pc = PC[CH.indexOf(c)];
      if (r.broken) {
        r.step(dt, { g: 17, wind: tmp.set(0, -6, -15) });
        c.scale.multiplyScalar(Math.exp(-10 * dt));
        c.position.z -= 14 * dt;
        if (r.breakAge >= .5) c.visible = u.man.visible = false;
        continue;
      }
      if (u.cut) { // the canopy has folded up and streams behind him
        r.step(dt, { g: 17, wind: tmp.set(0, -6, -15), drag: .5, gust: 26 }); dir.set(0, 0, -15).sub(r.V[1]).normalize(); if (dir.lengthSq() < .5) dir.copy(UP); c.quaternion.slerp(qu.setFromUnitVectors(UP, dir), 1 - Math.exp(-7 * dt)); const k = canopySize * (.16 + .84 * Math.exp(-u.t * 7)) * (1 + Math.sin(u.t * 31) * .16); c.scale.set(k, canopySize * (1 + Math.min(.35, u.t)), k * (1 + Math.sin(u.t * 23) * .2)); c.position.copy(r.X[1]); pc.p.lerpVectors(r.X[0], r.X[1], .5); if (u.t > fallWindow + .7) c.visible = u.man.visible = false; continue; }
      c.position.y -= 1.9 * dt; c.position.z -= 6.5 * dt; c.rotation.set(Math.sin(u.t * 1.7) * .1, 0, Math.sin(u.t * 2.4) * .22 + Math.sin(u.t * 26) * .3 * u.jolt); c.scale.setScalar(canopySize * Math.min(1, u.t * 3)); hang(c, false); r.step(dt, { g: 12, wind: tmp.set(0, 0, -11), drag: .7, gust: 9 }); pc.p.lerpVectors(r.X[0], r.X[1], .5); if (u.t > 7) c.visible = u.man.visible = false; }
    for (const q of TR) if (q.k < 1) { q.k += dt * 430 / q.d; q.o.visible = q.k < 1; q.o.position.lerpVectors(q.a, q.b, Math.min(1, q.k)); }
    CA.forEach((c, i) => { if (c.p.y > -40) { c.v.y -= 12 * dt; c.v.z -= 22 * dt; c.p.addScaledVector(c.v, dt); c.r += dt * 17; } cs.setMatrixAt(i, mx.compose(c.p, qu.setFromEuler(eu.set(c.r, c.r * .7, i)), one)); }); cs.instanceMatrix.needsUpdate = true;
  };
  onUpdate(step);
  const fire = to => { // one round: flash, tracer, brass
    const m = T.muzzle(); T.flash = 1; const q = TR[ti++ % TR.length]; q.a.copy(m); q.b.copy(to); q.k = 0; q.d = m.distanceTo(to); q.o.lookAt(to); q.o.position.copy(m); const c = CA[ci++ % CN]; T.P.localToWorld(c.p.set(.24, -.02, .1)); c.v.set(Math.cos(T.yaw) * rand(2, 3.4), rand(1.6, 3), -Math.sin(T.yaw) * 2); };

  // ---------- the ambush ----------
  async function ambush() {
    hint(''); music('flight'); sfx.alarm(); E.slice(0, 5).forEach((e, i) => { spawn(e, [.42, -.62, 1.75, -1.85, 2.85][i], [34, 38, 32, 33, 36][i], [3, 6, 4.5, 8, 7][i], 'below'); e.da = 0; e.k = 1.5; });
    shot([-6, 5.5, -21], [1, .5, 8], 58); const m = camTo([5, 7.5, -23], [0, 1.5, 8], 60, 3, ease.soft); await say('pilot', 'Sir! Terrorist planes! They are all around us!', { shout: true }); await m;
    const L = E[0]; shot([L.p.x + 9, L.p.y + 1.6, L.p.z + 13], L.p.toArray(), 40); await wait(.35); await reveal(asChar(L.o, .7, 2.6), 'TERRORISTS', 'Not on the guest list', '#ff4b3a', { dist: 7.4, side: .8, up: .9, ty: .3 });
    shot([3.4, 3.6, 7.6], [0, 1.6, 2], 44); await say('zek', 'I have a meeting. Open the roof.'); sfx.thunk(); tween(.55, T.open, ease.back); await wait(.4); sfx.gunUp(); T.yaw = 0; const cm = camTo([2.7, 2.7, 6.9], [0, 1.95, 2.3], 42, 1.7, ease.soft); await tween(1.5, T.lift, ease.out); sfx.thunk(); shake(.05); await cm; T.spin = 26; sfx.spin();
    await reveal(asChar(T.R, .95, .4), 'THE GATLING GUN', 'Carry-on item', '#ffcf4a', { dist: 3.6, side: .62, up: .15, ty: .1 }); T.spin = 6;
  }

  // ---------- the game ----------
  let vy = 0, vp = .1; const fwd = V(), piv = V();
  const view = () => { piv.set(0, 1.1 + J.position.y, 1.62 * J.scale.z); fwd.set(Math.sin(vy) * Math.cos(vp), Math.sin(vp), Math.cos(vy) * Math.cos(vp)); C.pos.set(piv.x - Math.sin(vy) * 4.9, piv.y + 2.25, piv.z - Math.cos(vy) * 4.9); C.look.copy(C.pos).addScaledVector(fwd, 20); C.fov = 54; };
  const play = big => minigame(big ? { title: 'BAGGAGE HANDLER', how: 'Shoot out both shoulder engines. Then shoot the heart.', art: 'handler', fallback: { k: 0, rolls: 0 } } : { title: 'GATLING GUN', how: 'Aim. Hold to fire. Push the edge to spin around.', art: 'gun', fallback: { k: 0, rolls: 0 } }, (mg, done) => {
    const MS = big ? BAG : RK; s.userData.dog = { E: big ? BT : E, RK: MS, T };
    const box = mg.ui(big ? '<div>Zek Force One</div><div class="meter"><i style="width:100%"></i></div><div>The Baggage Handler</div><div class="meter"><i id="bh" style="width:100%;background:#ff6a13"></i></div><div id="nn">Shoot the shoulder engines</div>' : '<div>Zek Force One</div><div class="meter"><i style="width:100%"></i></div><div id="nn">12 terrorist planes</div><div id="pc" style="font-size:.8em;opacity:.85">Shoot the parachutes too</div>', 'topbox combat pass'), hud = mg.ui('<canvas></canvas>', 'pass').firstChild, c = hud.getContext('2d'); hud.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none';
    const yell = (t, c) => { pop(t, c, mg); }; let hot = 0, cut = 0, hp = 100, k = 0, rolls = 0, cool = 0, wave = 0, atk = 3.6, over = 0, roll = 0, heat = 0, mark = 0, beep = 0, hurt = 0; const aim = V(0, 0, 60), ray = V();
    let pilotFocus = 0;
    // Buffer a few rounds on the audio clock so frame jitter cannot bunch up
    // gunshots. Stop the loop on release, skip, or a switch to another chapter.
    let firing = null;
    mg.offs.push(() => firing?.());
    function hitPilot(q, to) {
      const u = q.o.userData;
      pilotFocus = .48;
      if (!q.hp && u.cut) return finishPilot(q);
      const message = wound(q, to);
      if (message && u.cut) yell(message, '#ff9ad0');
      if (q.hp > 0) return;
      snip(q);
      cut++;
      yell(pick(['NO SOFT LANDING', 'PARACHUTE FEE', 'EXIT ROW', 'MIND THE GAP', 'BAGGAGE CLAIM']), '#ff9ad0');
      box.querySelector('#pc').textContent = `Parachutes: ${cut}`;
    }
    const live = () => E.filter(e => e.st === 'fly'), send = L => L.forEach(([i, a, r, h]) => spawn(E[i], a, r, h)); E.slice(0, 5).forEach(e => { e.da = rand(.13, .26) * pick([-1, 1]); e.k = .9; }); view();
    const ouch = (n, p) => { if (roll || over) return; hp -= n; hurt = 1; FX.boom(p, 1.2); sfx.hull(); shake(.34); if (hp <= 0) { rolls++; roll = .001; hp = 100; yell('BARREL ROLL', '#5fe0ff'); sfx.jet(); MS.forEach(drop); } };
    // ---------- what the Baggage Handler is thinking ----------
    const say2 = t => { box.querySelector('#nn').textContent = t; }, jet = V(0, .4, 4); Object.assign(B, { a: 0, to: 0, y: 0, move: 5, act: '', t: 0, gap: 1.4, n: 0, seq: 0, two: false, stag: 0, L: .35, back: false, die: 0, gone: false }); if (big) [0, 1].forEach(i => { BT[i].st = 'fly'; BT[i].hp = BT[i].max; });
    const rest = gap => { B.act = ''; B.gap = gap; H.charge = 0; H.spin = .5; H.beam.visible = false; H.rest(); };
    const wreck = b => { b.st = 'off'; const i = b.part; FX.boom(b.p, i < 3 ? 2.8 : 1.6); FX.emit(b.p, { n: 24, color: [0xffe08a, 0xff8a1f, 0xfff3c8], speed: 22, life: 1, size: .7, g: 12, grow: 0 }); sfx.blast(i < 3 ? 1.4 : .9, side(b.p)); shake(i < 3 ? .4 : .2); hitstop(.07); if (i === 3) { B.back = true; sfx.clamp(); return yell('GATE CLOSED', '#ffcf4a'); }
      if (i < 2) { H.wreck(i); if (BT[1 - i].st === 'fly') { H.board(1); say2('One engine left'); return yell('ENGINE FAILURE', '#ffcf4a'); } B.two = true; BT[3].st = 'off'; H.reach(B.L = .35); rest(1.6); H.wantOpen = 1; H.board(2); BT[2].st = 'fly'; BT[2].hp = BT[2].max; say2('Shoot the heart'); sfx.mech(); return yell('SHOOT THE HEART', '#ff3b2a'); }
      over = 5.2; B.die = .001; BT.forEach(q => { q.st = 'off'; }); BAG.forEach(drop); H.reach(.35); rest(99); H.board(3); say2('Going down'); yell('CANCELLED', '#ffcf4a'); };
    const think = dt => {
      if (B.die) { B.die += dt; if (B.gone) { for (const r of BAG) if (r.o.visible) { r.d.y -= 9 * dt; r.p.addScaledVector(r.d, dt); r.o.position.copy(r.p); r.o.rotateX(dt * 6); r.o.rotateY(dt * 4); } return; } H.hurt = 1; H.lean = damp(H.lean, .5, .8, dt); B.y -= dt * B.die * 1.6; if ((B.gap -= dt * 60) < 80) { B.gap = 99; const q = V(rand(-7, 7), rand(-8, 13), rand(-3, 4)).add(H.root.position); FX.boom(q, rand(1.4, 2.6)); Math.random() < .6 ? sfx.farBlast(side(q)) : sfx.blast(.8, side(q)); shake(.16); }
        if (B.die > 2.7) { B.gone = true; H.root.visible = false; const c = H.root.position.clone().add(V(0, 6, 0)); for (let i = 0; i < 6; i++) FX.boom(c.clone().add(V(rand(-7, 7), rand(-9, 8), rand(-4, 4))), rand(3.4, 5)); FX.emit(c, { n: 60, color: [0xffe08a, 0xff8a1f, 0xfff3c8], speed: 42, life: 1.6, size: 1, g: 9, grow: 0 }); FX.emit(c, { n: 1, color: 0xffffff, speed: 0, life: .5, size: 70, grow: 1.5 }); sfx.blast(1.5); sfx.cannon(); sfx.blast(1.4, .4); shake(.9); hitstop(.12); BAG.forEach(r => { r.o.visible = true; r.p.copy(c).add(V(rand(-4, 4), rand(-4, 4), 0)); r.d.set(rand(-24, 24), rand(4, 22), rand(-30, 4)); }); say2('All clear'); yell('BAGGAGE CLAIMED', '#3dff8b'); sfx.fanfare(); } return; }
      if ((B.move -= dt) <= 0) { B.move = rand(4.5, 7); B.to = B.a + pick([-1, 1]) * rand(.5, 1.1); } if (B.act !== 'punch' && B.act !== 'beam') B.a = damp(B.a, B.to, .8, dt); H.lean = damp(H.lean, B.act ? 0 : clamp((B.to - B.a) * .4, -.3, .3), 3, dt); if (roll) return;
      if (!B.act) { if ((B.gap -= dt) > 0) return; B.act = (B.two ? ['beam', 'bags', 'punch', 'bags'] : ['bags', 'punch', 'bags'])[B.seq++ % (B.two ? 4 : 3)]; B.t = B.n = 0; if (B.act === 'beam') { B.stag = 24; sfx.charge(); yell('HE IS CHARGING', '#ff6a4a'); H.pose(0, -.3, 1.25, -.5); H.pose(1, -.3, -1.25, -.5); } else sfx.lock(); if (B.act === 'punch') { B.back = false; B.L = .35; BT[3].st = 'fly'; BT[3].hp = BT[3].max; sfx.mech(); } }
      B.t += dt;
      if (B.act === 'bags') { const N = B.two ? 5 : 3; H.aim(1, jet); H.spin = 3.2; while (B.n < N && B.t > .75 + B.n * .26) { const r = BAG.find(q => !q.on); B.n++; if (!r) continue; r.on = r.o.visible = true; r.hp = 2; r.t = 0; r.v = 5; H.bagAt(r.p); r.d.set(rand(-13, 13), rand(5, 15), rand(-5, 5)); r.q.set(rand(-.6, .6), rand(-.3, .6), rand(-4, 6)); sfx.rocket(); } if (B.t > 1.2 + N * .26) rest(B.two ? rand(.7, 1.3) : rand(1.1, 1.9)); }
      else if (B.act === 'punch') { const d = H.aim(0, jet) - 5.6; if (B.back) { B.L = damp(B.L, .3, 5, dt); H.reach(B.L); if (B.L < .5) rest(rand(.9, 1.6)); } else { const k = clamp((B.t - 1.1) / 1.7, 0, 1); H.reach(B.L = lerp(.35, d, k * k)); if (k >= 1) { BT[3].st = 'off'; B.back = true; ouch(22, jet.clone().add(V(0, 1, 1))); } } }
      else { H.charge = Math.min(1, B.t / 2.9); if (B.stag <= 0) { FX.boom(BT[2].p, 1.6); sfx.blast(.8, side(BT[2].p)); H.hurt = 1; yell('DELAYED', '#3dff8b'); return rest(1.5); } if (B.t > 2.9) { if (!H.beam.visible) { sfx.beam(); ouch(28, jet.clone().add(V(0, 1.2, 0))); shake(.4); } const q = BT[2].p, w = (1 - (B.t - 2.9) / .7) * rand(.8, 1.3) * 1.3; H.beam.visible = true; H.beam.position.copy(q).add(jet).multiplyScalar(.5); H.beam.lookAt(jet); H.beam.scale.set(w, w, q.distanceTo(jet)); if (B.t > 3.6) rest(1.4); } }
    };
    const next = () => { wave++; if (wave === 1) { yell('MORE OF THEM', '#ff6a4a'); sfx.alarm(); const b = vy; send([[5, b - .5, 44, 7], [6, b + .45, 52, 11], [7, b + 1.9, 46, 5], [8, b - 2.2, 48, 9]]); } else if (wave === 2) { yell('THEIR LEADER', '#ff3b2a'); sfx.alarm(); const b = vy; send([[11, b + .1, 46, 9], [9, b - 1.3, 44, 6], [10, b + 1.4, 48, 8]]); } else if (!over) { over = 3.2; tween(.35, q => { G.ts = lerp(.35, 1, q); }, ease.lin, true); yell('SKY IS CLEAR', '#3dff8b'); sfx.fanfare(); } };
    mg.update(dt => {
      const f = G.mouse, K2 = G.keys, down = f.down || K2.has('Space'), on = !COARSE || f.down, kx = (K2.has('ArrowLeft') || K2.has('KeyA') ? 1 : 0) - (K2.has('ArrowRight') || K2.has('KeyD') ? 1 : 0), ky = (K2.has('ArrowUp') || K2.has('KeyW') ? 1 : 0) - (K2.has('ArrowDown') || K2.has('KeyS') ? 1 : 0);
      const nx = f.nx, ny = clamp(f.ny + (COARSE ? .16 : 0), -1, 1), e0 = Math.max(0, Math.abs(nx) - .3) / .7; // steer with the edge of the screen: +x on screen is -yaw
      if (big) think(dt); vy += (on ? -Math.sign(nx) * e0 ** 1.4 * 2.5 : 0) * dt + kx * 2 * dt; vp = damp(vp, clamp((on ? ny * .3 : 0) + .1 + ky * .25, -.16, .5), 4, dt); view();
      ray.set(on ? nx : 0, on ? ny : 0, .5).unproject(cam).sub(cam.position).normalize(); let best = null, bd = 9; const test = (p, size, o) => { tmp.copy(p).sub(cam.position); const d = tmp.length(), a = Math.acos(clamp(tmp.dot(ray) / d, -1, 1)); if (a < Math.max(.036, size / d) && a < bd) { bd = a; best = o; } };
      const scan = () => { for (const r of MS) if (r.on) test(r.p, 2.2, r); if (!best) for (const e of E) if (e.st === 'fly') test(e.p, e.ace ? 4 : 2.9, e); if (big && !best) for (const b of BT) if (b.st === 'fly') test(b.p, b.size, b); if (!best) for (const q of PC) if (q.o.visible && q.hp > 0) {
        const u = q.o.userData;
        if (u.cut ? u.t < fallWindow : u.t > .35) test(q.p, u.cut ? 2.5 : 3.2, q);
      } }; scan(); if (!best && COARSE && on) { const r0 = ray.clone(); ray.set(nx, f.ny, .5).unproject(cam).sub(cam.position).normalize(); scan(); if (!best) ray.copy(r0); } // touching the plane itself counts too
      let plate = false; if (big && !best && H.root.visible) { tmp.copy(H.root.position); tmp.y += 5; tmp.sub(cam.position); const d = tmp.length(); plate = Math.acos(clamp(tmp.dot(ray) / d, -1, 1)) < 9 / d; }
      aim.copy(best ? best.p : tmp.copy(cam.position).addScaledVector(ray, plate ? 49 : 70));
      const m = T.P.getWorldPosition(V()), ax = aim.x - m.x, az = aim.z - m.z, want = Math.atan2(ax, az), dy = Math.atan2(Math.sin(want - T.yaw), Math.cos(want - T.yaw)); T.yaw += dy * (1 - Math.exp(-16 * dt)); T.pitch = damp(T.pitch, clamp(Math.atan2(aim.y - m.y, Math.hypot(ax, az)), -.25, .8), 16, dt);
      T.spin = damp(T.spin, down ? 46 : 5, down ? 9 : 2.5, dt); pilotFocus -= dt;
      cool = down && T.spin > 24 && !roll ? cool - dt : Math.max(0, cool - dt);
      mark = Math.max(0, mark - dt * 6); if (hot && (!down || roll)) { hot = 0; firing?.(); firing = null; sfx.gatTail(); }
      if (down && T.spin > 24 && !roll) while (cool <= 0) { cool = Math.max(cool + shotInterval, 0); const rg = best && best.chute ? best.o.userData.rag : null, to = rg ? rg.target(cam.position, ray).add(V(rand(-.12, .12), rand(-.12, .12), 0)) : aim.clone().add(V(rand(-.5, .5), rand(-.5, .5), rand(-.5, .5))); fire(to); firing ??= startBurst(shotInterval); hot = 1; C.shake = Math.max(C.shake, .048); if (plate && ti % 2) { FX.emit(to, { n: 3, color: [0xfff2c0, 0xffb03a], speed: 12, life: .25, size: .4, g: 9 }); if (ti % 4 === 1) sfx.ping(side(to)); } if (ti % 4 === 0) FX.emit(T.muzzle(), { n: 1, color: 0xb9b4ac, speed: .5, life: .45, size: .35, grow: 3, glow: false, alpha: .3, dir: V(0, .5, -9) });
        if (best) {
          best.hp--;
          mark = 1;
          if (best.chute) {
            hitPilot(best, to);
            if (!best.hp) best = null;
            break;
          }
          if (best.part !== undefined) { H.hurt = Math.max(H.hurt, .5); if (best.part === 2 && B.act === 'beam') B.stag--; } if (Math.random() < .8) sfx.ping(side(to)); FX.emit(to, { n: 5, color: [0xfff2c0, 0xffb03a, 0xff6a1f], speed: 11, life: .3, size: .5, g: 9 }); if (ti % 3 === 0) FX.emit(to, { n: 1, color: 0x2a2724, speed: 1, life: .6, size: 1, grow: 2, glow: false, alpha: .5, dir: V(0, 0, -12) }); if (best.hp <= 0) { if (best.part !== undefined) wreck(best); else if (MS.includes(best)) { drop(best); FX.boom(best.p, 1.1); sfx.blast(.7, side(best.p)); } else { kill(best); k++; hitstop(.05); if (best.ace) yell('CANCELLED', '#ffcf4a'); else if (k % 2) yell(pick(['DEPLANED', 'NO REFUNDS', 'FLIGHT CANCELLED', 'PLEASE EXIT', 'FINAL CALL']), '#ffcf4a'); box.querySelector('#nn').textContent = 12 - k ? `${12 - k} terrorist plane${12 - k > 1 ? 's' : ''}` : 'All clear'; } best = null; break; } } }
      // they shoot back: nose swings round, a red warning, then a rocket you can shoot down
      if (!big && !over && !roll) atk -= dt; if (atk <= 0) { const L = live().filter(e => e.ch <= 0 && e.p.length() < 75); if (L.length && MS.filter(r => r.on).length < (wave > 1 ? 3 : 2)) { const e = pick(L); e.ch = 1.15; sfx.lock(); } atk = rand(1.7, 2.7) - wave * .25; }
      for (const e of E) if (e.st === 'fly' && e.ch > 0 && (e.ch -= dt) <= 0) { const r = MS.find(q => !q.on); if (r) { r.on = r.o.visible = true; r.hp = 2; r.t = 0; r.v = 8; r.p.copy(e.p); r.q.set(rand(-.6, .6), rand(-.3, .6), rand(-5, 6)); sfx.rocket(); } }
      let near = 99; for (const r of MS) if (r.on) { r.t += dt; r.v = damp(r.v, 19, 1.4, dt); tmp.copy(r.q).add(J.position).sub(r.p); const d = tmp.length(); near = Math.min(near, d); tmp.normalize(); r.p.addScaledVector(tmp, r.v * dt); if (r.d) { r.p.addScaledVector(r.d, dt); r.d.multiplyScalar(Math.exp(-1.7 * dt)); } r.o.position.copy(r.p); r.o.position.y += Math.sin(r.t * 7) * .25; if (r.d) { r.o.rotateX(dt * 5); r.o.rotateY(dt * 3.4); } else r.o.lookAt(look.position.copy(r.p).add(tmp)); FX.emit(r.p.clone().addScaledVector(tmp, -1.4), { n: 1, color: 0xd8d8d8, speed: .4, life: 1.1, size: .9, grow: 2, glow: false, alpha: .55 }); FX.emit(r.p.clone().addScaledVector(tmp, -1.2), { n: 1, color: 0xffa03a, speed: .5, life: .18, size: 1 });
        if (d < 1.7) { drop(r); ouch(15, r.p); } }
      if (near < 30 && (beep -= dt) <= 0) { beep = lerp(.09, .3, near / 30); sfx.beep(); } if (roll) { roll += dt / 1.25; fly.roll = ease.inOut(Math.min(1, roll)) * TAU; if (roll >= 1) { roll = 0; fly.roll = 0; } } hurt = Math.max(0, hurt - dt * 2.2);
      const bar = box.querySelector('i'); bar.style.width = hp + '%'; bar.style.background = hp < 40 ? '#ff4b3a' : ''; if (big) box.querySelector('#bh').style.width = Math.max(0, ((BT[0].st === 'fly' ? BT[0].hp : 0) + (BT[1].st === 'fly' ? BT[1].hp : 0) + (B.die ? 0 : B.two ? BT[2].hp : BT[2].max)) / (BT[0].max * 2 + BT[2].max) * 100) + '%'; if (!big && !over && !live().length) next(); if (over && (over -= dt) <= 0) { done({ k, rolls, cut, win: big }); return; }
      // sights, brackets, and arrows to whoever is behind you
      const W = innerWidth, SH = innerHeight; if (hud.width !== W || hud.height !== SH) { hud.width = W; hud.height = SH; } c.clearRect(0, 0, W, SH); if (hurt) { const g = c.createRadialGradient(W / 2, SH / 2, SH * .3, W / 2, SH / 2, Math.max(W, SH) * .7); g.addColorStop(0, 'rgba(255,30,10,0)'); g.addColorStop(1, `rgba(255,30,10,${hurt * .6})`); c.fillStyle = g; c.fillRect(0, 0, W, SH); }
      const blink = G.time % .24 < .14; c.lineCap = 'round'; const tag = (p, sz, col, w, hpK) => { tmp.copy(p).sub(cam.position); const vis = tmp.dot(fwd) > 0, q = toScreen(p), M0 = 30; if (vis && q.x > M0 && q.x < W - M0 && q.y > M0 && q.y < SH - M0) { const r = clamp(sz * SH * cam.projectionMatrix.elements[5] / 1.96 / tmp.length(), 13, SH * .22), l = r * .42; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(q.x + a * r, q.y + b * (r - l)); c.lineTo(q.x + a * r, q.y + b * r); c.lineTo(q.x + a * (r - l), q.y + b * r); } c.stroke(); if (hpK < 1) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(q.x - r, q.y + r + 7, r * 2, 5); c.fillStyle = col; c.fillRect(q.x - r, q.y + r + 7, r * 2 * hpK, 5); } return; }
        const v = p.clone().applyMatrix4(cam.matrixWorldInverse), sd = v.x > 0 ? 1 : -1, x = sd > 0 ? W - 30 : 30, y = clamp(SH * .5 - v.y / v.length() * SH * .7, 150, SH - 110); c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + sd * 16, y); c.lineTo(x - sd * 13, y - 18); c.lineTo(x - sd * 13, y + 18); c.closePath(); c.stroke(); c.fill(); };
      for (const e of E) if (e.st === 'fly') { const hot = e.ch > 0 && blink; tag(e.p, e.ace ? 5.4 : 4.2, hot ? '#ffffff' : e.ch > 0 ? '#ff2a1a' : '#ff6a4a', e.ch > 0 ? 5 : 2.5, e.hp / e.max); } if (big) for (const b of BT) if (b.st === 'fly') tag(b.p, b.size * 1.35, b.part === 3 || (b.part === 2 && B.act === 'beam') ? blink ? '#ffffff' : '#ff2a1a' : '#ffcf4a', b.part > 1 ? 5 : 3.5, b.hp / b.max); for (const q of PC) if (q.o.visible && q.hp > 0 && (!q.o.userData.cut || q.o.userData.t < fallWindow) && tmp.copy(q.p).sub(cam.position).dot(fwd) > 0) {
        const falling = q.o.userData.cut;
        tag(q.p, falling ? 2.5 : 3.4, '#ff9ad0', falling ? 1 : 2, q.hp / (falling ? freefallHits : canopyHits));
      } for (const r of MS) if (r.on) tag(r.p, 1.5 + .7 * (G.time * 3 % 1), blink ? '#ffe14a' : '#ff2a1a', 4, 1);
      if (on || down) {
        // Leave the smaller target visible between the four ticks.
        const open = best?.chute || pilotFocus > 0;
        const x = on ? (nx + 1) / 2 * W : W / 2, y = on ? (1 - ny) / 2 * SH : SH / 2;
        const r = open ? 24 + mark * 4 : 22 - mark * 6;
        const col = mark > .1 ? '#ff4b3a' : best ? '#3dff8b' : '#ffffff';
        for (const [w, ink] of [[open ? 4 : 6, 'rgba(0,0,0,.6)'], [open ? 2 : 3, col]]) {
          c.lineWidth = w; c.strokeStyle = ink; c.beginPath();
          if (!open) c.arc(x, y, r, 0, TAU);
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2;
            c.moveTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6));
            c.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10));
          }
          c.stroke();
        }
        const dot = open ? 1 : 2;
        c.fillStyle = col; c.fillRect(x - dot, y - dot, 2 * dot, 2 * dot);
      }
    });
  });
  async function arrive() { // out of the clouds, straight up in front of the nose
    C.fn = null; fly.roll = 0; T.yaw = 0; T.pitch = .1; T.spin = 6; T.flash = 0; cine(true); music('flight'); sfx.alarm(); B.a = 0; B.y = -78; H.root.visible = true; H.rest(); shot([-7, 4.5, -22], [0, 2, 10], 58); const cm = camTo([5, 5.5, -25], [0, 7, 34], 62, 3.6, ease.soft); sfx.mech(); const up = tween(3.6, k => { B.y = lerp(-78, 0, k); if (k < .8) { shake(.05); FX.emit(V(rand(-14, 14), rand(-14, -9), 50 + rand(-6, 6)), { n: 2, color: 0xffffff, speed: 5, up: 8, life: 1.6, size: 6, grow: 1.8, glow: false, alpha: .5 }); } }, ease.out);
    await say('pilot', 'Sir! Something enormous is coming out of the clouds!', { shout: true }); await Promise.all([up, cm]); sfx.blast(1.2); await reveal(asChar(H.root, 3.9, 0), 'THE BAGGAGE HANDLER', 'He loses everything', '#ff7a1a', { dist: 27, side: -.42, up: -5, ty: .5 });
    sfx.mech(); shot([-7, 8, 29], [0, 13.4, 50], 40); camTo([-5.6, 9, 32], [0, 13.6, 50], 36, 3, ease.lin); await say('handler', 'YOUR BAG IS OVERWEIGHT.', { shout: true }); shot([2.9, 2.55, 6.6], [0, 1.95, 2.3], 38); T.z.setFace('smug'); await say('zek', 'So are you.', { char: T.z }); T.spin = 30; sfx.spin(); vy = 0; vp = .1;
  }
  const tidy = () => { C.fn = null; fly.roll = 0; T.spin = 8; T.flash = 0; E.forEach(e => { e.st = 'off'; e.o.visible = false; }); [...RK, ...BAG].forEach(drop); CH.forEach(c => { c.visible = c.userData.man.visible = false; }); TR.forEach(q => { q.k = 1; q.o.visible = false; }); };
  async function run() {
    await ambush(); await camTo([0, 3.35, -3], [0, 5.3, 17], 54, .8, ease.soft); const r = await play(false); tidy(); await arrive(); await camTo([0, 3.35, -3], [0, 5.3, 17], 54, .8, ease.soft); const r2 = await play(true); tidy(); H.root.visible = H.beam.visible = false;
    C.fn = null; fly.roll = 0; T.spin = 8; T.flash = 0; E.forEach(e => { e.st = 'off'; e.o.visible = false; }); RK.forEach(drop); TR.forEach(q => { q.k = 1; q.o.visible = false; }); G.stats.jet = r.k >= 12 ? `Shot down 12 terrorist planes${r.rolls ? `, ${r.rolls} barrel roll${r.rolls > 1 ? 's' : ''}` : ''}${r.cut ? `, ${r.cut} parachute${r.cut > 1 ? 's' : ''}` : ''}` : r.k ? `Shot down ${r.k} terrorist planes` : 'Made it'; if (r2.win) G.stats.jet += r.k ? ' and a giant robot' : ', beat a giant robot';
    cine(true); music('exec'); T.yaw = 0; T.pitch = .12; const sm = onUpdate(() => { const m = T.muzzle(); FX.emit(m, { n: 1, color: 0xcfd3d8, speed: .15, up: .5, life: 1.1, size: .22, grow: 3, glow: false, alpha: .5, dir: V(0, .4, -3) }); }); shot([2.9, 2.55, 6.6], [0, 1.95, 2.3], 40); camTo([1.9, 2.5, 6], [0, 2.05, 2.2], 38, 4, ease.soft); await wait(.5); T.z.setFace('smug'); await say('zek', 'Send them a bill for the bullets.', { char: T.z }); sm && sm();
    sfx.gunUp(); await tween(.9, k => T.lift(1 - k), ease.in); T.open(0); sfx.thunk();
  }
  return { run, T, E };
}
