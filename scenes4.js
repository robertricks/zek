// The Volvo, darts night, and Zek Force One
import { THREE, renderer, onEnd, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, damp, cam, newScene, clearUpdates, toScreen, shot, camTo, orbit, onUpdate, tween, wait, fade, cine, hint, say, reveal, minigame, pop, shake, hitstop, music, sfx, setBloom, setGloss } from './core.js';
import * as K from './models.js';
import { softShadow } from './gloss.js';
import { hovLane, hovCast, drivePose, makeCarl, seatCarl } from './carpool.js';
import { makeDogfight, turret } from './dogfight.js';
import { skyTex, outdoors, stars } from './scenes1.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, sign, lamp } = K;
const asChar = (o, y, z = 0) => ({ root: o, head: grp(0, y, z, o) });
const winTex = (lit = .35, a = '#10141f') => tex(128, 256, (c, W, H) => { c.fillStyle = a; c.fillRect(0, 0, W, H); for (let y = 6; y < H; y += 14) for (let x = 6; x < W; x += 14) { c.fillStyle = Math.random() < lit ? pick(['#ffd78a', '#fff0c8', '#9fd0ff']) : '#1a2030'; c.fillRect(x, y, 8, 8); } }, { nearest: true });

// Render the short reverse view at mirror resolution. No extra pass in gameplay.
function rearMirror(scene, car) {
  const target = new THREE.WebGLRenderTarget(320, 80);
  const camera = new THREE.PerspectiveCamera(19, 4, .1, 150);
  const glass = car.rearView;
  glass.map = target.texture;
  glass.color.setHex(0xb4becc);
  glass.needsUpdate = true;
  let elapsed = 1, active = true;
  const off = onUpdate(dt => {
    elapsed += dt;
    if (elapsed < 1 / 20) return;
    elapsed = 0;
    camera.position.set(car.position.x, 1.52, -2.6);
    camera.rotation.x = -.06;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try { renderer.render(scene, camera); }
    finally { renderer.setRenderTarget(previous); }
  });
  const stop = () => {
    if (!active) return;
    active = false;
    off();
    glass.map = null;
    glass.color.setHex(0x232735);
    glass.needsUpdate = true;
    target.dispose();
  };
  onEnd(stop);
  return stop;
}

export async function driveScene() {
  let s = newScene({ bg: 0x07080b, amb: .12, env: .55, sun: .5, sunPos: [3, 8, 4], area: 6 }); setBloom(.42, .95); setGloss({ reflect: .75 }); const v = K.makeVolvo(0x27466b, { env: 'studio', shine: .8, interior: true }); s.add(v); v.lamps.emissiveIntensity = 0; v.tails.emissiveIntensity = .3;
  const fl = plane(40, 40, softShadow(mat(0x15171b, { roughness: .2, metalness: .5 }), .03), 0, 0, 0, s); fl.rotation.x = -Math.PI / 2; for (let i = 0; i < 6; i++) { const b = box(.09, .05, 7, glow(0xffffff, 3), -5 + i * 2, 4.2, 0, s); b.castShadow = false; } for (const k of [-1, 1]) { box(.12, 3.4, 12, mat(0x22262d), k * 6.5, 1.7, 0, s); box(.05, .06, 11, glow(0x3dff8b, 2), k * 6.4, .5, 0, s); } const nw = sign('GARAGE 7 OF 12', { w: 5, h: .8, fg: '#ffffff', size: 140, em: 1 }); nw.position.set(0, 2.7, -7); s.add(nw); for (const [x, z, c] of [[-4, 3, 0xbfdcff], [4, 3, 0xffe2c0], [0, -4, 0xffffff]]) lamp(s, c, 28, x, 3.6, z, 12);
  const z = K.makeZek(); s.add(z.root); z.root.position.set(3.3, 0, .6); z.root.rotation.y = -Math.PI / 2; onUpdate(dt => z.update(dt));
  const crew = hovCast(v); let show = 1, st = 0, sa = 0; onUpdate(dt => { st += dt; sa += ((show ? Math.sin(st * 2.3) * .42 : 0) - sa) * (1 - Math.exp(-9 * dt)); v.steer(sa); }); // front tires sweep lock to lock while the car shows off
  music('drive'); cine(true); shot([1.9, .45, 4.1], [.2, .6, 2], 32); fade(0, .7); await camTo([-1.9, .75, 4.7], [-.25, .72, 1.9], 32, 2.4, ease.soft); v.lamps.emissiveIntensity = 3; sfx.engine(); await wait(1.1); shot([-3.4, .6, 1.9], [-.8, .5, 1.3], 34); await camTo([-3.8, 1, -1.2], [-.7, .8, -.4], 36, 2, ease.soft); shot([-2.1, 1.35, -5.1], [-.2, .95, -2], 34); tween(.5, k => { v.tails.emissiveIntensity = .3 + k * 1.1; }); await camTo([1.9, 1.2, -4.9], [.2, .95, -2], 34, 2.4, ease.soft);
  const studio = s.children.filter(o => o.isPointLight);
  const lightCabin = (inside) => {
    studio.forEach(light => { light.intensity = inside ? 9 : 28; });
    setBloom(inside ? .15 : .42, .95);
  };
  lightCabin(true);
  show = 0; v.steer(0); sa = 0; C.hand = .0015; crew.dome.position.set(.03, 1.61, -.16); crew.dome.intensity = .21;
  shot([0, 1.43, -.54], [0, 1.15, .36], 58);
  await camTo([.049, 1.37, -.31], [.115, 1.169, .36], 57, 3, ease.soft);
  lightCabin(false); C.hand = .012; crew.dome.intensity = 0; crew.dome.position.set(0, 1.62, .75);
  shot([-4.4, 1.7, 5], [0, .7, 0], 38); await reveal(asChar(v, .95, 1.4), 'VOLVO XC90', '2027  /  Safety first', '#9fb8d0', { dist: 4.2, side: -.75, up: .35 }); z.setFace('smug');
  z.pose('jump'); sfx.dash(); const p = z.root.position.clone(); await tween(.5, k => { z.root.position.lerpVectors(p, V(.9, .4, .2), k); z.root.position.y += Math.sin(k * Math.PI) * 1.4; z.root.scale.setScalar(1 - k * .6); }, ease.lin); z.root.visible = false; sfx.thunk(); await wait(.35); lightCabin(true); const rider = await hovLane(v, crew); lightCabin(false); onUpdate(() => { rider.carl.lean = -.1; }); shot([-4.4, 1.7, 5], [0, .7, 0], 38); sfx.engine(); camTo([-2.5, 1, 7], [0, .8, 0], 40, 1); tween(1.5, k => { v.position.z = k * 14; v.roll(.25); }, ease.in); await wait(.8); await fade(1, .5, '#000');
  // --- the road ---
  clearUpdates(); s = newScene({ bg: skyTex('#1a1440', '#c4527a', '#ffb066'), fog: [0xb8607a, 60, 230], amb: .55, env: .5, sun: 1.5, sunPos: [10, 9, -14], sunColor: 0xffb98a, area: 16, near: .3 }); setBloom(.5, .9); setGloss({ floorY: .01, reflect: .22 }); const car = K.makeVolvo(0x27466b, { env: 'dusk', shine: 1.7, interior: true }); s.add(car); car.position.y = .012; const dv = K.makeZek(); dv.root.scale.setScalar(.58); dv.root.position.set(.36, .645, -.215); dv.setFace('smug'); car.add(dv.root); const carl = makeCarl({ env: 'dusk', shine: 1.2 }); carl.set(1); carl.seal(); seatCarl(carl, car); const drive = drivePose(dv, car); onUpdate(dt => { car.steer(clamp(vx * .009, -.12, .12)); drive(dt); carl.lean = clamp(vx * -.05, -.35, .35); carl.update(dt); });
  const rt = tex(256, 512, (c, W, H) => { c.fillStyle = '#26272c'; c.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { c.fillStyle = pick(['rgba(255,255,255,.05)', 'rgba(0,0,0,.16)']); c.fillRect(rand(W), rand(H), 2, 2); } c.fillStyle = '#e8e8e8'; for (const x of [64, 128, 192]) c.fillRect(x - 2, 0, 4, 230); c.fillStyle = '#f0b030'; c.fillRect(6, 0, 4, H); c.fillStyle = '#e8e8e8'; c.fillRect(W - 10, 0, 4, H); }, { repeat: [1, 39] }); const rd = plane(15, 480, softShadow(mat(0xffffff, { map: rt, roughness: .55 }), .018), 0, .01, 50, s); rd.rotation.x = -Math.PI / 2; const gs = outdoors(s, { grass: 0x3c4a34, size: 700 }); gs.position.y = -.05;
  const W1 = winTex(.4), mv = []; const put = (o, x, z, loop) => { o.position.x = x; o.position.z = z; s.add(o); mv.push({ o, loop }); }; for (let i = 0; i < 26; i++) { const h = rand(5, 26), b = box(rand(6, 11), h, rand(6, 11), new THREE.MeshStandardMaterial({ map: W1, emissiveMap: W1, emissive: 0xffffff, emissiveIntensity: .75, roughness: .5 }), 0, h / 2, 0); put(b, (i % 2 ? 1 : -1) * rand(17, 34), i * 12, 312); } for (let i = 0; i < 24; i++) { const g = grp(), k = i % 2 ? 1 : -1; cyl(.09, .13, 6, mat(0x3a3f48), 0, 3, 0, g, 8); box(1.8, .08, .12, mat(0x3a3f48), -k * .9, 6, 0, g); box(.7, .07, .24, glow(0xffd9a0, 5), -k * 1.6, 5.93, 0, g); put(g, k * 8.6, i * 13, 312); } for (let i = 0; i < 12; i++) put(K.tree(0, 0, rand(1, 1.7), null, 0x2c4a30), (i % 2 ? 1 : -1) * rand(10.5, 14), i * 26, 312); for (const [i, t] of ['LITTLE ROCK\nPOP. 202,000 + ZEK', 'HOV LANE\n2+ PEOPLE', 'DARTS\n2 MILES', "TUNA'S FAVORITE\nFIRE HYDRANT"].entries()) { const g = grp(); for (const k of [-1, 1]) cyl(.07, .07, 4, mat(0x888888), k * 1.6, 2, 0, g, 8); const q = sign(t, { w: 4.6, h: 1.7, bg: '#0f6b3a', size: 150 }); q.position.y = 4; q.rotation.y = Math.PI; g.add(q); put(g, -10.5, 60 + i * 78, 312); }
  const sl = K.M(new THREE.CircleGeometry(26, 48), new THREE.MeshBasicMaterial({ color: 0xffd08a, fog: false }), 0, 14, 330, s); sl.rotation.y = Math.PI; const hl = new THREE.SpotLight(0xfff2d8, 260, 60, .5, .7, 1.4); hl.position.set(0, .9, 2.4); hl.target.position.set(0, 0, 20); car.add(hl, hl.target); let sp = 24, x = -1.8, vx = 0; const world = dt => { for (const m of mv) { m.o.position.z -= sp * dt; if (m.o.position.z < -30) m.o.position.z += m.loop; } rt.offset.y = (rt.offset.y + sp * dt / 480 * 39) % 1; car.roll(sp * dt); }; onUpdate(world); car.position.x = x;
  cine(true); shot([-4, 1, 6.5], [-1.4, .8, 0], 42); fade(0, .5); await camTo([-6.2, 1.4, -1], [-1.6, .8, .6], 42, 2.6, ease.soft);
  // Brief driver's-eye view, then restore the chase camera before input.
  cam.near = .035; C.hand = .0015; dv.head.visible = false; car.setSpeed(sp);
  for (const o of car.windshield) o.visible = false;
  const stopMirror = rearMirror(s, car);
  tween(1.8, t => { sp = lerp(24, 30, t); car.setSpeed(sp); });
  shot([x + .32, 1.46, -.212], [x + .16, 1.26, .44], 74);
  await camTo([x + .35, 1.48, -.185], [x + .32, 1.215, 1.45], 68, 1.85, ease.soft);
  stopMirror();
  for (const o of car.windshield) o.visible = true;
  dv.head.visible = true; cam.near = .3; C.hand = .012;
  shot([-6.2, 1.4, -1], [-1.6, .8, .6], 42);
  const chase = dt => { C.pos.set(damp(C.pos.x, car.position.x * .75, 6, dt), 2.75, -7.4); C.look.set(car.position.x * .85, 1.1, 8); C.fov = 48 + sp * .16; C.hand = .02; }; await camTo([x * .75, 2.75, -7.4], [x * .85, 1.1, 8], 52, 1); C.fn = chase;
  const r = await minigame({ title: 'DRIVE', how: 'Steer with A and D or the mouse. Dodge traffic and grab nuggets.', art: 'drive', fallback: { nug: 0, hits: 0 } }, (mg, done) => {
    const T = mg.ui('<div>Ton 80 Tavern</div><div class="meter"><i></i></div><div id="nn">0 nuggets</div>', 'topbox combat');
    const LN = [-5.5, -1.85, 1.85, 5.5], TR = [], NG = [];
    let d = 0, spw = 0, sn = 0, nug = 0, hits = 0, tx = x, lm = 9;
    // All traffic shares its geometry. Retired cars and pickups stay in
    // the scene pool for reuse and for disposal when the drive ends.
    const paints = [0xc62828, 0xe0e0e0, 0x2a5aa8, 0xe0a020, 0x444a52, 0x2f8a5a];
    const prototype = K.makeCar(paints[0]);
    const gold = mat(0xe0952e, { roughness: .9, emissive: 0x6a3a00 });
    const nugget = new THREE.SphereGeometry(.42, 14, 10);
    const cars = [], food = [];
    const retire = (o, pool) => { o.visible = false; pool.push(o); };
    const clean = () => { for (const o of TR.concat(NG)) o.visible = false; };
    mg.offs.push(clean);
    mg.update(dt => {
      sp = damp(sp, 44, .7, dt); d += sp * dt; const k = G.keys, ky = (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0) - (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0); if (ky) tx += ky * 13 * dt; else if (Math.abs(G.mouse.nx - lm) > .002) { lm = G.mouse.nx; tx = -lm * 8; } tx = clamp(tx, -6, 6); const ox = x; x = damp(x, tx, 5, dt); vx = (x - ox) / Math.max(dt, .001); car.position.x = x; car.rotation.y = clamp(vx * .022, -.3, .3); car.rotation.z = clamp(vx * .006, -.07, .07);
      if ((spw -= dt) < 0) {
        spw = rand(.55, .95);
        const lane = pick(LN);
        if (!TR.some(o => o.position.z > 150 && Math.abs(o.position.x - lane) < 1)) {
          const c = cars.pop() || prototype.clone();
          if (!c.parent) {
            s.add(c);
            const body = c.children.find(o => o.material.name === 'Traffic paint');
            c.paint = body.material = body.material.clone();
          }
          c.paint.color.setHex(pick(paints));
          c.visible = true; c.dead = c.bx = c.by = 0;
          c.rotation.set(0, 0, 0); c.position.set(lane, 0, 170); c.v = rand(13, 21);
          TR.push(c);
        }
      }
      if ((sn -= dt) < 0) {
        sn = .8;
        const lx = pick(LN);
        for (let i = 0; i < 3; i++) {
          const o = food.pop() || K.M(nugget, gold, 0, 0, 0, s);
          o.dead = 0; o.visible = true; o.position.set(lx, .85, 150 + i * 4); o.scale.set(1.3, .75, 1);
          NG.push(o);
        }
      }
      for (const o of TR) { o.position.z -= (sp - o.v) * dt; if (o.bx) { o.position.x += o.bx * dt; o.position.y += o.by * dt; o.by -= 16 * dt; o.rotation.z -= dt * 5 * Math.sign(o.bx); o.rotation.y += dt * 4 * Math.sign(o.bx); if (o.position.y < -4) o.dead = 1; } else if (Math.abs(o.position.z) < 4.3 && Math.abs(o.position.x - x) < 1.85) { hits++; o.bx = Math.sign(o.position.x - x || 1) * 13; o.by = 9; sp *= .72; shake(.22); sfx.boom(); sfx.horn(); FX.boom(o.position.clone().add(V(0, 1, 0)), .8); pop(pick(['VOLVO SAFETY: 5 STARS', 'NOT A SCRATCH', 'SIDE IMPACT EXCELLENCE', 'BUILT IN SWEDEN']), '#9fe3ff', mg); } if (o.position.z < -14) o.dead = 1; if (o.dead) retire(o, cars); } for (const o of NG) { o.position.z -= sp * dt; o.rotation.y += dt * 4; if (Math.abs(o.position.z) < 2.6 && Math.abs(o.position.x - x) < 1.5) { o.dead = 1; nug++; sfx.coin(); FX.emit(o.position, { n: 9, color: 0xffc04a, speed: 3, life: .4, size: .3 }); T.querySelector('#nn').textContent = nug + (nug === 1 ? ' nugget' : ' nuggets'); } if (o.position.z < -10) o.dead = 1; if (o.dead) retire(o, food); }
      for (const A of [TR, NG]) for (let i = A.length - 1; i >= 0; i--) if (A[i].dead) A.splice(i, 1); T.querySelector('i').style.width = Math.min(100, d / 13) + '%'; if (d > 1300) { sfx.fanfare(); done({ nug, hits }); }
    });
  });
  G.stats.drive = `${r.nug} road nuggets`; cine(true); hint('Ton 80 Tavern'); sp = 26; await camTo([car.position.x + 3.4, 1.2, 7.5], [car.position.x, .8, 0], 40, 1.4); sfx.engine(); hint(''); await fade(1, .5, '#000');
}

// ---------- darts ----------
const ORD = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5], RG = { b: .045, o: .105, t0: .545, t1: .635, d0: .92, d1: 1 }, BR = .62, BP = V(0, 1.85, -3.86);
const boardTex = () => tex(1024, 1024, (c, W) => { const m = W / 2, R = W * .4; c.fillStyle = '#0c0c0e'; c.beginPath(); c.arc(m, m, m, 0, TAU); c.fill(); const w = (r0, r1, a, col) => { c.fillStyle = col; c.beginPath(); c.arc(m, m, R * r1, a - Math.PI / 20, a + Math.PI / 20); c.arc(m, m, R * r0, a + Math.PI / 20, a - Math.PI / 20, true); c.fill(); }; ORD.forEach((n, i) => { const a = -Math.PI / 2 + i * TAU / 20, e = i % 2 === 0; w(RG.o, RG.t0, a, e ? '#17171a' : '#eadfbf'); w(RG.t1, RG.d0, a, e ? '#17171a' : '#eadfbf'); w(RG.t0, RG.t1, a, e ? '#c9262b' : '#1c8a45'); w(RG.d0, RG.d1, a, e ? '#c9262b' : '#1c8a45'); c.fillStyle = '#f2f2f2'; c.font = '54px Bungee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, m + Math.cos(a) * R * 1.125, m + Math.sin(a) * R * 1.125); }); c.strokeStyle = 'rgba(210,210,215,.7)'; c.lineWidth = 2; for (const r of [RG.t0, RG.t1, RG.d0, RG.d1]) { c.beginPath(); c.arc(m, m, R * r, 0, TAU); c.stroke(); } for (let i = 0; i < 20; i++) { const a = -Math.PI / 2 + (i + .5) * TAU / 20; c.beginPath(); c.moveTo(m + Math.cos(a) * R * RG.o, m + Math.sin(a) * R * RG.o); c.lineTo(m + Math.cos(a) * R, m + Math.sin(a) * R); c.stroke(); } c.fillStyle = '#1c8a45'; c.beginPath(); c.arc(m, m, R * RG.o, 0, TAU); c.fill(); c.fillStyle = '#c9262b'; c.beginPath(); c.arc(m, m, R * RG.b, 0, TAU); c.fill(); });
export function scoreAt(x, y) { const r = Math.hypot(x, y); if (r <= RG.b) return [50, 'BULL']; if (r <= RG.o) return [25, '25']; if (r > 1) return [0, 'MISS']; const a = (Math.atan2(x, y) + TAU + Math.PI / 20) % TAU, n = ORD[Math.floor(a / (TAU / 20)) % 20]; if (r >= RG.t0 && r <= RG.t1) return [n * 3, 'T' + n]; if (r >= RG.d0) return [n * 2, 'D' + n]; return [n, '' + n]; }
function pub(s) {
  const br = tex(512, 512, (c, W, H) => { c.fillStyle = '#3a2a24'; c.fillRect(0, 0, W, H); for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) { const k = rand(-14, 14) | 0; c.fillStyle = `rgb(${112 + k},${56 + k},${42 + k})`; c.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); } }, { repeat: [3, 1.4] }); K.room(s, 12, 4.6, 9, { wall: mat(0xffffff, { map: br, roughness: 1 }), floor: mat(0xffffff, { map: K.plankTex([3, 2.4], [84, 52, 30]), roughness: .42 }), ceil: 0x1a1210 });
  cyl(.95, .95, .08, mat(0x1b1310), 0, BP.y, -4.4, s, 48).rotation.x = Math.PI / 2; const bd = K.M(new THREE.CylinderGeometry(BR / .8, BR / .8, .12, 64), [mat(0x111111), mat(0xffffff, { map: boardTex(), roughness: .9 }), mat(0x111111)], BP.x, BP.y, BP.z - .06, s); bd.rotation.set(Math.PI / 2, Math.PI / 2, 0); const sp = new THREE.SpotLight(0xfff0d8, 13, 9, .4, .6, 1.3); sp.position.set(0, 4.2, -1); sp.target.position.copy(BP); s.add(sp, sp.target);
  const n1 = sign('TON 80 TAVERN', { w: 4, h: .8, fg: '#ffb03a', size: 170, em: 2.2 }); n1.position.set(0, 3.75, -4.4); s.add(n1); const wd = mat(0xffffff, { map: K.woodTex([92, 50, 26]), roughness: .35 }); rbox(1, 1.15, 6, .04, wd, 4.6, .58, -.6, s); rbox(1.25, .09, 6.2, .03, wd, 4.55, 1.18, -.6, s); for (let r = 0; r < 3; r++) { box(.35, .05, 5.6, wd, 5.75, 1.6 + r * .72, -.6, s); for (let i = 0; i < 15; i++) { const h = rand(.28, .44), m = new THREE.MeshPhysicalMaterial({ color: pick([0x2f8a4a, 0xb86a1a, 0x7a1f2a, 0xe0d0a0, 0x2a5aa8]), roughness: .08, transparent: true, opacity: .85 }); cyl(.06, .07, h, m, 5.72, 1.63 + r * .72 + h / 2, -3.2 + i * .37, s, 12); cyl(.022, .035, .13, m, 5.72, 1.63 + r * .72 + h + .06, -3.2 + i * .37, s, 8); } } box(.03, 2.2, 5.6, glow(0x5a2aff, .5), 5.95, 2.5, -.6, s); for (let i = 0; i < 4; i++) { const z = -2.7 + i * 1.4; cyl(.24, .24, .08, mat(0x8a2020, { roughness: .4 }), 3.6, .82, z, s); cyl(.03, .03, .8, K.chrome(), 3.6, .4, z, s, 10); cyl(.2, .22, .03, K.chrome(), 3.6, .02, z, s); }
  const pt = grp(-4, 0, .4, s); rbox(1.8, .2, 3.1, .06, wd, 0, .82, 0, pt); box(1.5, .02, 2.8, mat(0x176b3f, { roughness: 1 }), 0, .93, 0, pt); for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(.09, .07, .75, wd, a * .72, .38, b * 1.3, pt, 10); for (let i = 0; i < 9; i++) sph(.05, mat(pick([0xffd02a, 0x2a4fd0, 0xd02a2a, 0x7a2ad0, 0x111111, 0xffffff]), { roughness: .1 }), rand(-.6, .6), .98, rand(-1.2, 1.2), pt); const n2 = sign('COLD ONES', { w: 2, h: .6, fg: '#5fe0ff', size: 180, em: 2.4 }); n2.position.set(-5.93, 2.9, -1); n2.rotation.y = Math.PI / 2; s.add(n2); lamp(s, 0xffb060, 13, -3.4, 3.3, .4, 9); lamp(s, 0xff9a50, 12, 3, 3.4, .5, 10); lamp(s, 0xff70b0, 5, 0, 3, 2.6, 8); lamp(s, 0x6a4aff, 7, 5, 2.6, -1, 6); return { spot: sp, party: lamp(s, 0xffffff, 0, 0, 3.1, -2.3, 13) };
}
const dart = c => { const g = grp(), m = K.chrome(); const a = cyl(.004, .012, .16, m, 0, 0, -.08, g, 8); a.rotation.x = Math.PI / 2; const b = cyl(.017, .017, .16, mat(0x8a6a2a, { metalness: 1, roughness: .3 }), 0, 0, .06, g, 10); b.rotation.x = Math.PI / 2; cyl(.006, .006, .14, mat(0x111111), 0, 0, .2, g, 6).rotation.x = Math.PI / 2; for (let i = 0; i < 2; i++) { const f = box(.11, .004, .1, mat(c, { side: 2 }), 0, 0, .29, g); f.rotation.z = i * Math.PI / 2; } return g; };

// The chalkboard by the oche. Every score gets written down, struck out, and written again.
function chalkboard(s) {
  const g = grp(1.72, 2.02, -4.4, s); rbox(1.5, 1.94, .07, .02, mat(0x4a2c16, { roughness: .7 }), 0, 0, 0, g); box(1.3, .04, .1, mat(0x5a381c), 0, -.94, .06, g); for (let i = 0; i < 3; i++) cyl(.012, .012, .09, mat([0xffffff, 0xffd97a, 0x9fd8ff][i]), -.3 + i * .16, -.91, .07, g, 8).rotation.z = Math.PI / 2;
  const T = tex(560, 740, () => { }), pl = plane(1.38, 1.82, mat(0xffffff, { map: T, roughness: 1, emissive: 0xffffff, emissiveMap: T, emissiveIntensity: .22 }), 0, .02, .04, g); pl.castShadow = false; const L = [[301], [301]], smear = Array.from({ length: 16 }, () => [rand(560), rand(740), rand(60, 170), rand(12, 40), rand(-.5, .5)]);
  const o = { L, turn: -1, foot: 'LOSER BUYS WINGS', draw() { const c = T.g, W = 560, H = 740; c.fillStyle = '#1d2b26'; c.fillRect(0, 0, W, H); for (const [x, y, a, b, r] of smear) { c.fillStyle = 'rgba(220,235,225,.035)'; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); } c.textAlign = 'center'; c.textBaseline = 'middle'; const tx = (t, x, y, z, k = '#f2f4ee', r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.font = `${z}px Bungee`; c.fillStyle = k; c.fillText(t, 0, 0); c.restore(); }; const ln = (a, b, d, e, w = 5, k = 'rgba(240,244,236,.8)') => { c.strokeStyle = k; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }; tx('301', W / 2, 46, 52, '#ffd97a', -.02); ln(40, 82, 520, 78); ln(280, 92, 278, 640); [['ZEK', 145, '#ff9fc8'], ['EARL', 415, '#9fd8ff']].forEach(([n, x, k], p) => { tx(n, x, 122, 46, k); if (o.turn === p) { ln(x - 66, 154, x + 66, 151, 7, k); } const a = L[p].slice(-6); a.forEach((v, i) => { const y = 200 + i * 74, last = i === a.length - 1; tx(v <= 0 ? 'OUT' : v, x, y, last ? 62 : 46, last ? '#fffef6' : 'rgba(240,244,236,.45)', (i % 2 ? .02 : -.03)); if (!last) ln(x - 56, y + 8, x + 56, y - 10, 6, 'rgba(255,120,110,.75)'); }); }); ln(40, 652, 520, 656); tx(o.foot, W / 2, 698, 34, '#ffd97a', .01); c.globalCompositeOperation = 'destination-over'; c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 1500; i++) { c.fillStyle = i % 3 ? 'rgba(29,43,38,.5)' : 'rgba(255,255,255,.07)'; c.fillRect(rand(W), rand(H), 2, 2); } T.needsUpdate = true; }, add(p, v) { L[p].push(v); sfx.chalk(); o.draw(); FX.emit(V(1.72 + (p ? .33 : -.33), 2, -4.3), { n: 8, color: 0xffffff, speed: .3, life: .7, size: .07, g: .6, glow: false, alpha: .5 }); } }; o.draw(); return o;
}

export async function dartsScene() {
  const s = newScene({ bg: 0x0c0806, amb: .42, env: .22, sun: .55, sunPos: [-3, 7, 5], area: 7 }); setBloom(.5, .95); const pb = pub(s), cb = chalkboard(s), z = K.makeZek('jiggly'), e = K.makePerson('earl'), b = K.makePerson('ben'), da = K.makeZek('dad'); da.root.scale.setScalar(1.16); da.root.position.set(-1.72, 0, -2.35); da.root.rotation.y = .5; da.setFace('happy'); s.add(da.root); z.root.position.set(-.3, 0, 1.3); z.root.rotation.y = Math.PI * .82; e.root.position.set(1.7, 0, .3); e.root.rotation.y = -.9; b.root.position.set(3.0, 0, -1.4); b.root.rotation.y = -1.2; b.hold(K.canProp()); b.pose('hold'); s.add(z.root, e.root, b.root); onUpdate(dt => { z.update(dt); e.update(dt); b.update(dt); da.update(dt); });
  // Doc took the corner. He brought his own chair, and his condition.
  const dn = grp(-4.55, 0, -3.35, s), dch = K.makeChair(), dc = K.makePerson('doc'); dn.rotation.y = .78; dch.scale.setScalar(.92); dn.add(dch, dc.root); dc.root.position.set(0, -.22, .07); dc.pose('sit', true); dc.pregnant(1, true); dc.setFace('worry'); lamp(s, 0xcfe0ff, 4, -3.9, 2.7, -2.5, 4); dc.reach.L = { p: V(), w: 1 }; dc.reach.R = { p: V(), w: 1 }; onUpdate((dt, t) => { dc.update(dt); for (const [k, x] of [['L', .13], ['R', -.13]]) { dc.root.updateWorldMatrix(true, true); dc.reach[k].p.copy(dc.bellyAt(x, .1 + Math.sin(t * 2.2 + x * 9) * .03)); dc.reach[k].w = damp(dc.reach[k].w, dc.poseName === 'cheer' ? 0 : 1, 9, dt); } });
  music('bar'); cine(true); shot([4.2, 2.6, 3.6], [0, 1.6, -3], 50); fade(0, .6); await camTo([1.2, 2.1, 3.7], [0, 1.6, -3.5], 48, 2.6, ease.soft); z.root.rotation.y = .1; z.setFace('smug'); await reveal(z, 'DARTS ZEK', 'Undefeated', '#ff8fbd', { dist: 2.35, side: .3 }); e.root.rotation.y = -.35; await reveal(e, 'BIG EARL', 'Local legend', '#d8b24a', { dist: 1.9, side: -.2 }); e.root.rotation.y = -1.1; z.root.rotation.y = .9; shot([.5, 1.75, 3.9], [.6, 1.5, .6], 42); await say('earl', 'Three oh one. Loser buys the wings.', { char: e }); await say('zek', 'One ton eighty, coming up.', { char: z }); shot([.9, 1.7, -.2], [-1.72, 1.35, -2.35], 42); da.pose('cheer'); await reveal(da, "ZEK'S DAD", 'Never missed a match', '#8fd16a', { dist: 2.5, side: .25 }); await say('dad', 'You can do it son!', { char: da, shout: true }); da.pose('stand'); sfx.whoosh(); shot([-2.3, 1.75, -3.15], [-4.5, .92, -3.3], 50); camTo([-2.55, 1.62, -3.5], [-4.5, .98, -3.32], 50, 6, ease.lin); await say('doc', 'The board is a CIRCLE, Zek. Like the money, Zek.', { char: dc }); await say('zek', 'Yeah man.', { char: z });
  z.root.position.set(-.85, 0, 1.2); z.root.rotation.y = Math.PI * .96; z.pose('throw'); await camTo([.18, 1.95, .95], [0, 1.83, -3.9], 38, 1.1); const old = [];
  const bits = []; const r = await minigame({ title: 'DARTS', how: 'Aim with the mouse. Hold to steady. Release when the crosshair turns green.', art: 'darts', fallback: { win: true, me: 0, earl: 82, best: 180, v: 2 } }, (mg, done) => {
    const T = mg.ui('<div class="dsc"><div id="d0">ZEK<b>301</b></div><div id="d1">EARL<b>301</b></div></div><div class="dsl"><i></i><i></i><i></i></div>', 'topbox'); const ch = grp(0, 0, 0, s), cm = new THREE.MeshBasicMaterial({ color: 0x3dff8b, depthTest: false, transparent: true }), rg = new THREE.Mesh(new THREE.RingGeometry(.05, .06, 32), cm), dt0 = new THREE.Mesh(new THREE.CircleGeometry(.009, 12), cm); ch.add(rg, dt0); ch.renderOrder = 9; bits.push(ch);
    // the big moments: shock rings off the board, colours round the room, paper from the rafters
    const blast = { t: 9, T: 1, big: false }, rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 72), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: 2 })); m.position.set(BP.x, BP.y, BP.z + .16); m.visible = false; s.add(m); bits.push(m); return m; }), PC = [0xffcf4a, 0xff8fbd, 0x5fe0ff, 0x7dffa9], goBig = big => { blast.t = 0; blast.T = big ? 2.7 : 1.3; blast.big = big; big ? sfx.ton80() : sfx.bull(); hitstop(big ? .2 : .15); shake(big ? .34 : .24); FX.emit(V(0, BP.y, BP.z + .2), { n: big ? 90 : 60, color: PC, speed: big ? 6 : 4.4, life: 1.3, size: .1, g: 4 }); if (big) dc.pose('cheer'); }, blaze = dt => { if (blast.t >= blast.T) return; blast.t += dt; const k = Math.min(1, blast.t / blast.T), gapT = blast.big ? .42 : .13; rings.forEach((r, i) => { const u = (blast.t - i * gapT) / (blast.big ? .8 : .62); r.visible = u > 0 && u < 1; if (r.visible) { r.scale.setScalar(.12 + ease.out(u) * (blast.big ? 4.6 : 2.7)); r.material.opacity = (1 - u) ** 1.4 * .9; r.material.color.set(blast.big ? PC[i % 4] : i % 2 ? 0xff3a2a : 0xffd34a); } }); pb.party.color.setHSL((blast.t * (blast.big ? 2.4 : .3)) % 1, 1, .55); pb.party.intensity = k >= 1 ? 0 : (blast.big ? 26 : 15) * (1 - k) * (.55 + .45 * Math.sin(blast.t * (blast.big ? 26 : 34))); pb.spot.intensity = 13 + (1 - k) * 5; if (blast.big) for (const q of [-1, 1]) FX.emit(V(q * 2.1, 3.5, -2.2), { n: 2, color: PC, speed: 1.6, life: 2.4, size: .11, g: 1.7, dir: V(-q * 1.2, .2, .3) }); if (k >= 1) { pb.spot.intensity = 13; if (dc.poseName === 'cheer') dc.pose('sit'); } };
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.035, .006), cm); const a = i * Math.PI / 2; l.position.set(Math.cos(a) * .078, Math.sin(a) * .078, 0); l.rotation.z = a; ch.add(l); }
    const P0 = C.pos.clone(), L0 = V(0, 1.83, -3.9), bub = mg.ui('You can do it son!', 'bubble'); let cheer = 2.2, tall = innerWidth < innerHeight; if (tall) { da.root.position.set(-.62, 0, -2.3); da.root.scale.setScalar(.74); da.root.rotation.y = .12; bub.classList.add('side'); } bub.hidden = true; const root4 = a => { cheer = 1.9; da.pose('cheer'); da.talking = true; bub.textContent = a; bub.hidden = false; }; root4('You can do it son!');
    const left = [301, 301], S = [0, 1].map(i => T.querySelector('#d' + i)), slots = [...T.querySelectorAll('.dsl i')]; let turn = 0, n = 0, vs = 0, best = 0, vis = 0, hold = -1, t = 0, st = 'aim', w = 0, fly = null, ax = 0, ay = 1.9, off = 0, over = 0, ei = 0, ew = 0, ep = 0, bg = 0; const shown = [301, 301];
    const info = () => { S.forEach((d, i) => { d.classList.toggle('on', turn === i); }); cb.turn = turn; }, slot = (i, v, nm) => { slots[i].textContent = nm; slots[i].className = v >= 50 ? 'big' : 'hit'; }, wipe = () => slots.forEach(q => { q.textContent = ''; q.className = ''; }); info(); cb.draw();
    // darts in flight and darts still shivering in the board
    const live = [], stick = d => { d.base = d.quaternion.clone(); d.sh = 0; old.push(d); if (d.tr) d.tr.visible = false; }, qx = new THREE.Quaternion(), XX = V(1, 0, 0); const mk = c => { const d = dart(c); d.tr = K.M(new THREE.CylinderGeometry(.002, .013, 1.1, 10, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending, side: 2 }), 0, 0, .88, d); d.tr.rotation.x = -Math.PI / 2; d.tr.castShadow = false; d.tr.visible = false; s.add(d); bits.push(d); return d; };
    const held = mk(0xff8fbd); held.scale.setScalar(.95); const clear = () => { old.splice(0).forEach(o => s.remove(o)); };
    const launch = (d, a, x, y, highlight) => { d.position.copy(a); d.scale.setScalar(1.5); d.tr.visible = !highlight; fly = { d, a, b: V(BP.x + x, BP.y + y, BP.z + .1), t: 0, T: highlight ? .32 : .2, x: x / BR, y: y / BR, highlight }; sfx.dart(fly.T); };
    mg.listen(window, 'pointerdown', ev => { if (st === 'aim' && !ev.target.closest('#tools')) { hold = 0; off = ev.pointerType === 'touch' ? .2 : 0; } }); const rel = () => { if (!G.pause && st === 'aim' && hold >= 0) thr(); hold = -1; }; mg.listen(window, 'pointerup', rel); mg.key({ Space: () => { if (st === 'aim' && hold < 0) hold = 0; } }); mg.listen(window, 'keyup', ev => { if (ev.code === 'Space') rel(); });
    const thr = () => { let x = ch.position.x - BP.x, y = ch.position.y - BP.y; const c = (RG.t0 + RG.t1) / 2 * BR; if (Math.hypot(x, y - c) < .1) { x *= .3; y = lerp(y, c, .78); } /* the Oracle's touch */ const v = scoreAt(x / BR, y / BR)[0], highlight = n === 2 && (vs >= 100 || left[0] - v <= 0) || left[0] - v <= 0; held.visible = false; launch(mk(0xff8fbd), highlight ? V(-.35, 1.75, .7) : held.position.clone(), x, y, highlight); st = 'fly'; if (highlight) { C.pos.set(2.55, 1.98, -1.5); C.look.set(0, 1.85, -1.5); C.fov = 64; } else { C.fov = 27; C.pos.z -= .28; } z.speed = 30; z.pose('point'); ch.visible = false; };
    const land = () => { const f = fly, [v, nm] = scoreAt(f.x, f.y), big = v >= 50; f.d.position.copy(f.b); stick(f.d); fly = null; f.d.scale.setScalar(1.5); sfx.dartHit(v, turn === 1); hitstop(big ? .055 : .03); shake(big ? .16 : .08); bg = 1; FX.emit(f.b, { n: big ? 26 : 12, color: big ? [0xffd34a, 0xffffff] : 0xffffff, speed: big ? 2.6 : 1.5, life: .42, size: .06, g: 3 }); vs += v; left[turn] = Math.max(0, left[turn] - v); slot(turn ? ei : n, v, nm); const bull = !turn && nm === 'BULL'; f.bull = bull; if (bull) { goBig(false); if (left[0] > 0) pop('BULLSEYE!', '#ff5a3a', mg); C.fn = null; } else if (big) turn ? sfx.tick() : sfx.good(.108); if (left[turn] <= 0) { over = 2.3; cb.add(turn, 0); st = 'over'; best = turn ? best : Math.max(best, vs); pop(turn ? 'EARL TAKES IT' : 'GAME SHOT!', turn ? '#9fd8ff' : '#ffcf4a', mg); sfx.slam(); turn ? sfx.bad() : sfx.cheer(); if (!turn) { root4("THAT'S MY BOY!"); FX.emit(V(0, 2.5, -2.5), { n: 90, color: [0xffcf4a, 0xff8fbd, 0x5fe0ff], speed: 5, life: 2, size: .12, g: 3 }); } } };
    const earlUp = () => { turn = 1; vs = 0; ei = 0; ep = 0; ew = .55; st = 'earl'; clear(); wipe(); info(); cb.draw(); e.root.position.set(.72, 0, 1.25); e.root.rotation.y = Math.PI * .98; e.pose('throw', true); e.setFace('angry'); z.root.position.set(-1.75, 0, 1.7); z.root.rotation.y = Math.PI * .8; z.pose('stand'); C.fn = null; C.pos.set(2.15, 1.72, -.35); C.look.set(.62, 1.52, 1.1); C.fov = 40; sfx.whoosh(); hint('Big Earl to throw'); };
    const zekUp = () => { turn = 0; vs = 0; n = 0; st = 'aim'; hold = -1; clear(); wipe(); info(); cb.draw(); hint(''); e.root.position.set(1.7, 0, .3); e.root.rotation.y = -1.1; e.pose('stand'); z.root.position.set(-.85, 0, 1.2); z.root.rotation.y = Math.PI * .96; z.pose('throw'); C.pos.copy(P0); C.look.copy(L0); C.fov = 38; ch.visible = held.visible = true; root4('You can do it son!'); };
    mg.update(dt => {
      blaze(dt); t += dt; for (let i = 0; i < 2; i++) if (shown[i] !== left[i]) { shown[i] = Math.max(left[i], shown[i] - Math.ceil(dt * 160)); S[i].querySelector('b').textContent = shown[i]; } for (const d of old) if (d.base && d.sh < 1.2) { d.sh += dt; d.quaternion.copy(d.base).multiply(qx.setFromAxisAngle(XX, Math.sin(d.sh * 75) * .13 * Math.exp(-d.sh * 7))); } bg = damp(bg, 0, 9, dt);
      if (st === 'aim') { if (hold >= 0) hold += dt; const q = V(G.mouse.nx, G.mouse.ny, .5).unproject(cam).sub(cam.position), k = (BP.z + .1 - cam.position.z) / q.z; ax = damp(ax, clamp(cam.position.x + q.x * k, -1, 1), 14, dt); ay = damp(ay, clamp(cam.position.y + q.y * k + off, .9, 2.8), 14, dt); const f = hold < 0 ? 1 : hold < .7 ? lerp(1, .14, hold / .7) : clamp(.14 + (hold - 1.5) * .7, .14, 1.4), A = .135 * f; ch.position.set(ax + Math.sin(t * 1.9) * A + Math.sin(t * 4.3) * A * .35, ay + Math.cos(t * 2.3) * A + Math.sin(t * 5.1) * A * .3, BP.z + .1); rg.scale.setScalar(.6 + f * .7); cm.color.set(f < .3 ? 0x3dff8b : 0xffffff); C.fov = damp(C.fov, hold >= 0 ? 29 : 38, 6, dt); C.pos.lerp(P0, 1 - Math.exp(-7 * dt)); C.look.lerp(V(ax * .5, lerp(1.83, ay, hold >= 0 ? .6 : .2), -3.9), 1 - Math.exp(-6 * dt)); const pull = hold >= 0 ? Math.min(1, hold * 2.4) : 0, r = cam.position.clone().add(V(.16, -.1, -.78 + pull * .16)); r.x += Math.sin(t * 31) * .0025 * pull; held.position.lerp(r, 1 - Math.exp(-22 * dt)); held.lookAt(held.position.clone().multiplyScalar(2).sub(ch.position)); }
      if (!bub.hidden) { const q = toScreen(da.head.getWorldPosition(V()).add(tall ? V(.62, .1, 0) : V(.1, .95, 0))), hw = bub.offsetWidth / 2 + 8; bub.style.left = clamp(q.x + (tall ? hw - 8 : 0), hw, innerWidth - hw) + 'px'; bub.style.top = Math.max(q.y, 170) + 'px'; bub.style.visibility = st === 'earl' ? 'hidden' : 'visible'; if ((cheer -= dt) <= 0) { bub.hidden = true; da.pose('stand'); da.talking = false; } }
      if (fly) {
        // The side shot stretches playback slightly, not the physical flight.
        const f = fly, D = f.d, k = Math.min(1, (f.t += dt) / f.T);
        const flight = .2, rise = 4.9 * flight * flight;
        D.position.lerpVectors(f.a, f.b, k);
        D.position.y += rise * k * (1 - k);
        const ve = f.b.clone().sub(f.a);
        ve.y += rise * (1 - 2 * k);
        D.quaternion.setFromUnitVectors(V(0, 0, -1), ve.normalize());
        D.rotateZ(k * flight * 40);
        if (f.highlight) C.look.z = lerp(-1.5, -2.28, k);
        if (k < 1) FX.emit(D.position, { n: f.highlight ? 1 : 2, color: turn ? 0x9fd8ff : 0xffd34a, speed: .01, spread: .005, life: f.highlight ? .14 : .2, size: .055, alpha: .9 }); else { const me = turn === 0; land(); if (st !== 'over') { if (me) { n++; st = 'wait'; w = (n === 3 ? .95 : .3) + (f.bull ? .85 : 0); z.speed = 12; z.pose('throw'); } else { ep = 2; ew = .34; } } } }
      if (st === 'wait' || st === 'over' && !turn) { C.fov = damp(C.fov, 34, 5, dt); C.pos.lerp(P0, 1 - Math.exp(-5 * dt)); C.look.lerp(L0, 1 - Math.exp(-5 * dt)); }
      if (st === 'wait' && (w -= dt) <= 0) { if (n < 3) { st = 'aim'; hold = -1; ch.visible = held.visible = true; } else { best = Math.max(best, vs); cb.add(0, left[0]); if (vs === 180) { pop('ONE HUNDRED<br>AND EIGHTY!', '#ffcf4a', mg); goBig(true); z.pose('cheer'); root4("THAT'S MY BOY!"); } else { pop(vs > 100 ? `TON ${vs - 100}!` : vs === 100 ? 'TON!' : vs + '', vs >= 100 ? '#ffcf4a' : '#fff', mg); vs >= 100 ? sfx.cheer() : sfx.tick(); } st = 'turn'; w = vs === 180 ? 2.7 : 1.35; } }
      if (st === 'turn' && (w -= dt) <= 0) { earlUp(); return; }
      if (st === 'earl') { ew -= dt; // wind up, throw, land, three times
        if (ep === 0 && ew <= .16) e.headX = damp(e.headX || 0, -.12, 9, dt); if (ep === 0 && ew <= 0) { ep = 1; e.speed = 34; e.pose('point'); const c = (RG.t0 + RG.t1) / 2 * BR, q = () => (rand(-1, 1) + rand(-1, 1) + rand(-1, 1)) * .056; launch(mk(0x5fc8ff), V(1.02, 1.5, .5), q(), c + q() - .006, false); shake(.03); }
        if (ep === 1 && ei === 0 && fly && fly.t > .07 && C.pos.z > -2) { C.pos.set(.85, 2.02, -2.15); C.look.set(.05, 1.98, -3.9); C.fov = 40; }
        if (ep === 2 && ew <= 0) { ei++; e.headX = 0; if (ei < 3) { ep = 0; ew = .42; e.speed = 14; e.pose('throw'); if (ei === 1) { C.pos.set(1.75, 2.02, 2.75); C.look.set(.12, 1.72, -3.4); C.fov = 38; } } else { ep = 3; ew = 1.5; cb.add(1, left[1]); pop(`EARL ${vs}`, '#9fd8ff', mg); e.setFace(vs >= 100 ? 'smug' : 'worry'); C.pos.set(.9, 2.05, -1.7); C.look.set(.95, 2, -4.3); C.fov = 44; } }
        if (ep === 3 && ew <= 0) { vis++; if (vis >= 6) { over = .1; st = 'over'; } else zekUp(); } }
      if (st === 'over' && (over -= dt) <= 0) { ch.removeFromParent(); s.remove(held); hint(''); st = 'end'; done({ win: left[0] < left[1] || left[0] <= 0, me: left[0], earl: left[1], best, v: vis + 1 }); }
    });
  });
  bits.concat(old).forEach(o => s.remove(o)); pb.party.intensity = 0; pb.spot.intensity = 13; dc.pose('sit'); cb.turn = -1; const win = r.win; cb.foot = win ? 'EARL BUYS WINGS' : 'ZEK BUYS WINGS'; cb.draw(); G.stats.darts = win ? `Beat Big Earl in ${r.v}, best visit ${r.best}` : `Lost to Big Earl, best visit ${r.best}`; cine(true); hint(''); e.headX = 0; e.root.position.set(1.7, 0, .3); e.pose('stand'); z.speed = e.speed = 10; z.root.position.set(-.3, 0, 1.3); z.root.rotation.y = .5; z.pose(win ? 'cheer' : 'shrug'); z.setFace(win ? 'happy' : 'w'); e.setFace(win ? 'shock' : 'smug'); e.root.rotation.y = -.5; b.pose('cheer'); b.root.rotation.y = -.5; if (win) { sfx.cheer(); sfx.fanfare(); FX.emit(V(0, 2.6, 1), { n: 80, color: [0xffcf4a, 0xff8fbd, 0x5fe0ff], speed: 4, life: 2.4, size: .13, g: 2.5 }); } await orbit([.4, 1.2, .9], 4.2, .8, -.5, .5, 2.6, 44, ease.soft, .1); await say('earl', win ? 'Best I ever saw. Wings are on me.' : 'Good game, Zek. I like mine spicy.', { char: e }); z.pose('stand'); da.root.position.set(-1.72, 0, -2.35); da.root.scale.setScalar(1.16); da.root.rotation.y = .5; shot([.6, 1.7, .9], [-1.72, 1.4, -2.35], 40); da.pose('cheer'); await say('dad', "THAT'S MY BOY!", { char: da, shout: true }); shot([.6, 1.65, 3.4], [-.3, 1.4, 1.3], 40); z.setFace('happy'); await say('zek', 'Thanks, Dad. I have a board meeting.', { char: z }); await fade(1, .5, '#000');
}

// ---------- the jet ----------
// A portable stairway remains on the apron when the jet lifts away.
async function boardJet(s, j, z) {
  const stairs = grp(0,0,0,s);
  stairs.position.copy(j.localToWorld(V(0,-2.12,4.98)));
  stairs.rotation.y = j.rotation.y;
  const point = (x,y,z=0) => stairs.localToWorld(V(x,y,z));
  const metal = mat(0x6e7b87,{metalness:.55,roughness:.38}), tread = mat(0x253138);
  const edge = glow(0xffce72,1.25), steps = 8, rise = 1.36 / steps, run = .32;
  const x = i => -1.44 + (i-steps)*run;
  for (let i=1;i<=steps;i++) {
    const width = i === steps ? .79 : run;
    box(width,.092,1.24,metal,x(i)+width/2-.16,i*rise-.061,0,stairs);
    box(width,.03,1.2,tread,x(i)+width/2-.16,i*rise-.015,0,stairs);
    box(.026,.025,1.16,edge,x(i)-.157,i*rise-.016,0,stairs);
  }
  for (const side of [-1,1]) {
    const lateral = side*.618;
    for (const i of [1,4,7]) {
      cyl(.022,.022,.78,metal,x(i),rise*i+.36,lateral,stairs,10);
      cyl(.038,.038,rise*i,metal,x(i),rise*i/2,lateral,stairs,10);
    }
    K.tube([[x(1),.92,lateral],[x(4),1.43,lateral],[x(7),1.94,lateral]],.031,metal,stairs);
    K.tube([[x(1),.06,lateral],[x(4),.57,lateral],[x(7),1.08,lateral]],.054,metal,stairs);
  }
  K.fuse(stairs);
  const start = stairs.worldToLocal(z.root.getWorldPosition(V()));
  stairs.attach(z.root);
  z.setFace('happy'); z.pose('stand');
  shot(point(-7.35,2.15,5.8),point(-2.6,1.36),51);
  camTo(point(-4.6,2.25,4.3),point(-1.95,1.73),46,2.6,ease.soft);
  sfx.clamp();
  tween(.98,j.openDoor,ease.soft);
  const bearing = Math.atan2(x(0)-start.x,-start.z);
  z.walk = 1.8;
  await tween(1.28,k => {
    z.root.position.lerpVectors(start,V(x(0),-.028,0),k);
    z.root.rotation.y = lerp(bearing,Math.PI/2,ease.soft(clamp((k-.66)*3,0,1)));
    z.root.position.y = lerp(.132,-.028,ease.soft(clamp((k-.25)*6,0,1)));
  },ease.lin);
  z.walk = 0; z.body.position.y = 0;
  // Alternate planted ankles. Solve the two equal leg links in the sagittal plane.
  const feet = [0,0], height = i => Math.min(i,steps)*rise;
  for (let i=1;i<=steps+3;i++) {
    const swing = i%2, from = feet[swing];
    await tween(.23,k => {
      const phase = i-1+k, duck = ease.soft(clamp((phase-6.6)/1.8,0,1));
      const ankles = feet.map((n,leg) => {
        const moving = leg === swing;
        const u = moving ? ease.soft(k) : 0;
        const h = moving ? ease.soft(Math.min(1,k*2)) : 0;
        return [lerp(x(n),x(i),u)-.066, lerp(height(n),height(i),h)+.042+(moving ? .095*Math.sin(k*Math.PI) : 0)];
      });
      const hipX = (ankles[0][0]+ankles[1][0])/2;
      const hipY = Math.min(...ankles.map(([a,b]) => b+Math.sqrt(.378**2-(a-hipX)**2)))-.123*duck;
      z.root.position.set(hipX,hipY-z.hipY,0);
      z.torso.rotation.x = .15+.54*duck;
      z.headX = .42*duck;
      for (const [leg,key] of ['L','R'].entries()) {
        const dx = ankles[leg][0]-hipX, dy = hipY-ankles[leg][1];
        const bend = Math.acos(clamp(Math.hypot(dx,dy)/.38,0,1)), tilt = Math.atan2(dx,dy);
        z.joints['l'+key].rotation.x = -tilt-bend;
        z.joints['k'+key].rotation.x = 2*bend;
        z['foot'+key].rotation.x = tilt-bend;
        z.joints['a'+key].rotation.x = -.64 + (leg ? 1 : -1)*.41*Math.cos(phase*Math.PI);
      }
    },ease.lin);
    feet[swing] = i;
    sfx.footfall(swing ? .14 : -.14);
    if (i === 4) camTo(point(-4.95,2.55,1.8),point(-.95,2.16),42,1.68,ease.soft);
  }
  // The plug slides across outside the cabin. Keep the passenger behind it until latched.
  const inside = z.root.position.x;
  await tween(.72,k => {
    z.root.position.x = lerp(inside,-.51,k);
    z.joints.lL.rotation.x = z.joints.lR.rotation.x = -.84;
    z.joints.kL.rotation.x = z.joints.kR.rotation.x = 1.68;
    z.footL.rotation.x = z.footR.rotation.x = -.84;
    j.openDoor(1-k);
  },ease.soft);
  z.root.visible = false;
  sfx.thunk();
  await wait(.25);
}

export async function jetScene() {
  // Optional practice link. Normal scene-picker and story progression keep the full flight.
  if (new URLSearchParams(location.search).get('boss') === 'headwinds') return aboveClouds(true);
  let s = newScene({ bg: 0x0a0d1e, fog: [0x0a0d1e, 40, 150], amb: .45, env: .35, sun: 1, sunPos: [-8, 14, 12], sunColor: 0xa8bcff, area: 18, near: .2 }); stars(s, 900, 300); setBloom(.5, .9); const rd = plane(90, 26, mat(0x24262c, { roughness: .6 }), 0, 0, 6, s); rd.rotation.x = -Math.PI / 2; for (let i = 0; i < 16; i++) { const l = plane(2.4, .16, mat(0xe8d070), -38 + i * 5, .015, 7, s); l.rotation.x = -Math.PI / 2; } box(90, .16, 4, mat(0x5a5e66), 0, .08, -5.4, s); const W1 = winTex(.3);
  const br = mat(0x5a2e24, { roughness: 1 }); box(11, 5, 5, br, -3, 2.5, -9.8, s); const n = sign('TON 80 TAVERN', { w: 6, h: 1.1, fg: '#ffb03a', size: 170, em: 2.4 }); n.position.set(-3, 3.9, -7.25); s.add(n); box(1.5, 2.6, .1, glow(0xffb870, .8), -3, 1.4, -7.27, s); for (const x of [-6, 0]) box(2.2, 1.5, .1, glow(0xffcf8a, 1), x, 1.9, -7.27, s); for (let i = 0; i < 9; i++) { const h = rand(7, 22), b = box(8, h, 8, new THREE.MeshStandardMaterial({ map: W1, emissiveMap: W1, emissive: 0xffffff, emissiveIntensity: .7 }), -40 + i * 10, h / 2, -20 - (i % 2) * 6, s); } for (const x of [-9, 5, 14]) { cyl(.08, .1, 4.4, mat(0x2a2d33), x, 2.2, -4, s, 8); sph(.24, glow(0xffdfae, 4), x, 4.5, -4, s); lamp(s, 0xffd09a, 24, x, 4.3, -3.6, 13); }
  const z = K.makeZek('jiggly'); z.root.position.set(-1.6, .16, -5); s.add(z.root); const ph = K.phoneProp(); z.hold(ph); const j = K.makeJet({ env: 'night', shine: .9, lit: 1.1, boarding: true }); j.position.set(5.5, 60, 4.5); j.rotation.y = -Math.PI / 2 - .25; s.add(j); turret(j).lift(0); let down = 0, dust = 0; /* only the closed hatch: the gun is a surprise for later */ onUpdate(dt => { z.update(dt); j.update(dt); if (down && j.position.y < 10) dust += dt * 205 * (1 - (j.position.y - 2.12) / 8);
    while (dust >= 1) { dust--; const a = rand(TAU); FX.emit(V(j.position.x + Math.cos(a) * 3, .3, j.position.z + Math.sin(a) * 3), { n: 1, color: 0x9a9080, speed: .5, life: 1.2, size: 1.1, grow: 2.5, glow: false, alpha: .35 * down, dir: V(Math.cos(a) * 9, .6, Math.sin(a) * 9), drag: 1.5 }); } });
  music('exec'); cine(true); shot([-3.2, 1.3, -1.6], [-1.6, 1.4, -5], 42); fade(0, .5); z.pose('phone'); sfx.ring(); await wait(1.4); z.setFace('smug'); await say('zek', "It's me. Send the jet.", { char: z }); await say('pilot', 'Already overhead, sir.'); sfx.hang(); ph.visible = false; z.pose('stand'); await wait(.4);
  sfx.jet(); down = .4; shake(.06); z.headX = -.35; z.setFace('w'); camTo([-7.5, 1.5, 0], [3, 6, 2], 56, 2.2, ease.soft); tween(3.4, k => { j.position.y = lerp(60, 2.12, k); down = .3 + k * .7; j.rotation.z = Math.sin(k * 9) * .06 * (1 - k); if (k === 1) { sfx.thunk(); shake(.085); } }, ease.out);
  await wait(1.7); sfx.jet(); shake(.12); await camTo([-6.4, 1.2, 1.5], [3.5, 2.4, 3.5], 52, 1.9); down = 0; z.headX = 0; await reveal(asChar(j, .3, 4.6), 'ZEK FORCE ONE', 'Right on time', '#178a48', { dist: 7.5, side: .75, up: .1 });
  await boardJet(s,j,z);
  shot([-4, 2.4, 11], [2, 1.8, 2], 46);
  sfx.jet(); down = 1; tween(3, k => { j.position.y = 2.12 + k * 34; j.position.x = 5.5 - k * 26; j.rotation.x = -k * .35; j.retract(ease.soft(clamp((k - .048) / .22, 0, 1))); }, ease.in); camTo([-4, 1.6, 12], [-6, 12, 3], 58, 2.4); await wait(1.9); await fade(1, .5, '#fff');
  return aboveClouds(false);
}

// The cloud layer shares a texture and velocity. Send the centers and
// widths once, then scroll all 90 camera-facing quads with one uniform.
function flightClouds(s,map){
  const count=90, data=new Float32Array(count*4);
  for(let i=0;i<count;i++){
    const size=rand(24,64);
    data.set([rand(-150,150),rand(-34,-13),rand(-60,330),size],i*4);
  }
  const quad=new THREE.PlaneGeometry();
  const geo=new THREE.InstancedBufferGeometry();
  geo.setIndex(quad.index);
  geo.setAttribute('position',quad.attributes.position);
  geo.setAttribute('uv',quad.attributes.uv);
  geo.setAttribute('cloud',new THREE.InstancedBufferAttribute(data,4));
  geo.instanceCount=count;
  const travel={value:0};
  const material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.95});
  material.onBeforeCompile=shader=>{
    shader.uniforms.travel=travel;
    shader.vertexShader='attribute vec4 cloud; uniform float travel;\n'+
      shader.vertexShader.replace('#include <project_vertex>',`
        vec3 center=cloud.xyz;
        center.z=mod(center.z+80.-travel,400.)-80.;
        vec4 mvPosition=modelViewMatrix*vec4(center,1.);
        mvPosition.xy+=position.xy*cloud.w*vec2(1.,.55);
        gl_Position=projectionMatrix*mvPosition;
      `);
  };
  const bank=new THREE.Mesh(geo,material);
  bank.frustumCulled=false;
  bank.renderOrder=-1;
  s.add(bank);
  return dt=>{ travel.value=(travel.value+62*dt)%400; };
}

async function aboveClouds(bossOnly) {
  clearUpdates(); const s = newScene({ bg: skyTex('#2a63c0', '#9fd0f5', '#ffe3c0'), fog: [0xd8e8f5, 80, 420], amb: .85, env: .5, sun: 3, sunPos: [20, 26, 16], sunColor: 0xfff0d8, area: 14 }); setBloom(.25, 1); const J = K.makeJet(); J.gear.visible = false; s.add(J); const fly = { roll: 0 }, df = makeDogfight(s, J, fly); const ct = tex(256, 256, (c, W) => { for (let i = 0; i < 26; i++) { const x = rand(60, 196), y = rand(90, 166), r = rand(20, 56), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } });
  const moveClouds=flightClouds(s,ct);
  onUpdate((dt, t) => { J.update(dt); J.rotation.z = Math.sin(t * .7) * .12 + fly.roll; J.position.y = Math.sin(t * .9) * .5; moveClouds(dt); for (const k of [-1, 1]) FX.emit(V(J.position.x + k * 1.72, .62 + J.position.y, -7.9), { n: 1, color: 0xbfe0ff, speed: .2, life: .3, size: .8, dir: V(0, 0, -20), alpha: .5 }); }); fade(0, .6);
  if (!bossOnly) {
    hint('Little Rock to Santa Clara'); shot([-13, 2, 14], [0, 0, 0], 44); await camTo([-8, 4.5, -13], [0, .4, 2], 46, 3.6, ease.soft); shot([5.6, .7, 9.4], [0, .4, 3.2], 42); await camTo([7.4, 1.7, 4.6], [0, .2, 2.4], 42, 2.2, ease.lin); hint(''); }
  await df.run(bossOnly);
  shot([5.6, .7, 9.4], [0, .4, 3.2], 42); camTo([7.4, 1.7, 4.6], [0, .2, 2.4], 42, 3, ease.lin); await say('pilot', 'AMD in two minutes, sir. They are all waiting for you.'); shot([8, 2.6, -13], [0, .4, -3], 44); await wait(.25); const hit = V(1.72, .7 + J.position.y, -5.6); FX.boom(hit, 1.1); sfx.hull(); sfx.blast(1.1, .3); shake(.4); let lit = 1; onUpdate(() => { if (lit) { FX.fire(V(1.72, .7 + J.position.y, -6.2), 1); FX.smoke(V(1.72, .8 + J.position.y, -7), 1.4); } }); sfx.alarm(); await wait(.8); await say('zek', 'What was that?'); await say('pilot', 'That was an engine, sir.'); await fade(1, .5, '#fff');
}
