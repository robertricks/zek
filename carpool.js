// Zek needs a second person for the HOV lane. Carl Pool is vinyl, but he counts.
import { THREE, V, TAU, clamp, lerp, ease, sfx, onUpdate, tween, wait, shot, camTo, say, reveal, shake } from './core.js';
import { steeringHands } from './volvo-detail.js';
import { makeZek, grp, cyl, mat, tex, shineEnv, M } from './models.js';

const TALL = .56;
// Air pressure p: 0 is a limp sheet folded over itself, 1 is drum tight. Everything on Carl goes through here.
const bend = (x, y, z, p, along, out) => {
  const q = clamp(p, 0, 1), thin = lerp(.07, 1, q ** .7) * (1 + Math.max(0, p - 1) * .5), curl = (1 - q) ** 1.35 * 2.35, len = lerp(.82, 1, q), s = Math.max(0, y) / TALL, w = (1 - q) * .0075;
  const crease = w * (Math.sin(x * 74 + y * 31) + Math.sin(y * 57 - x * 43 + 2) + .6 * Math.sin(x * 130 - y * 90)); let Y, Z, d = (along ? 0 : z * thin) + crease;
  if (along) { Y = y * thin; Z = z * lerp(.9, 1, q); d = 0; Y += Math.abs(crease); } else if (curl < .002) { Y = y * len; Z = d; } else { const a = curl * s, r = TALL * len / curl; Y = Math.sin(a) * r - Math.sin(a) * d; Z = (1 - Math.cos(a)) * r + Math.cos(a) * d; }
  return out.set(x * lerp(1.12, 1, q), Math.max(.004, Y), Z);
};

const shirtTex = () => tex(512, 512, (c, W, H) => {
  c.fillStyle = '#12a5a0'; c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const x = (i * 137) % W, y = (i * 211) % H; c.save(); c.translate(x, y); c.rotate(i); c.fillStyle = i % 2 ? '#ffd23f' : '#ff7f50'; for (let k = 0; k < 5; k++) { c.rotate(TAU / 5); c.beginPath(); c.ellipse(0, 17, 9, 16, 0, 0, TAU); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill(); c.restore(); }
  c.fillStyle = '#0c7d7a'; c.fillRect(W / 2 - 5, 0, 10, H); c.fillStyle = '#fff'; for (let y = 120; y < H; y += 95) { c.beginPath(); c.arc(W / 2, y, 10, 0, TAU); c.fill(); }
  c.fillStyle = '#f7c98b'; c.beginPath(); c.moveTo(W * .33, 0); c.lineTo(W * .67, 0); c.lineTo(W / 2, 92); c.fill(); c.fillStyle = '#fff'; c.fillRect(W * .6, 205, 128, 62); c.fillStyle = '#d43d2a'; c.fillRect(W * .6, 205, 128, 20); c.fillStyle = '#1a1a1a'; c.font = '900 34px Arial,sans-serif'; c.textAlign = 'center'; c.fillText('CARL', W * .6 + 64, 258);
  // All the shirt detail is printed on the same flexible vinyl as the
  // flowers, so it curls and flattens with Carl.
  for(const s of [-1,1]){
    c.fillStyle='#0a625e';c.beginPath();c.moveTo(256,93);c.lineTo(256+s*84,0);
    c.lineTo(256+s*119,20);c.lineTo(256+s*65,122);c.fill();
    c.setLineDash([5,3]);c.lineWidth=2;c.strokeStyle='#87dcd2';c.stroke();
    c.beginPath();c.moveTo(256+s*9,92);c.lineTo(256+s*9,512);c.stroke();
  }
  for(let y=120;y<H;y+=95)for(const x of [252,260]){
    c.fillStyle='#165d66';c.beginPath();c.arc(x,y,2,0,TAU);c.fill();
  }
  c.setLineDash([6,4]);c.strokeStyle='#d4f9e4';c.beginPath();
  c.moveTo(307,273);c.lineTo(307,358);c.lineTo(370,384);c.lineTo(434,358);c.lineTo(434,273);c.stroke();
});
const faceTex = () => tex(512, 512, (c, W, H) => {
  c.fillStyle = '#f7c98b'; c.fillRect(0, 0, W, H); for (const s of [-1, 1]) { const x = W / 2 + s * 86; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, 232, 46, 54, 0, 0, TAU); c.fill(); c.lineWidth = 8; c.strokeStyle = '#4a2c18'; c.stroke(); c.fillStyle = '#2f6fb0'; c.beginPath(); c.arc(x + 6, 238, 25, 0, TAU); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(x + 6, 238, 13, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 4, 226, 8, 0, TAU); c.fill(); c.lineWidth = 17; c.lineCap = 'round'; c.strokeStyle = '#b4531c'; c.beginPath(); c.moveTo(x - 44, 162 - s * 5); c.quadraticCurveTo(x, 136, x + 44, 162 + s * 5); c.stroke(); c.fillStyle = 'rgba(240,110,80,.4)'; c.beginPath(); c.arc(W / 2 + s * 138, 312, 32, 0, TAU); c.fill(); }
  c.lineWidth = 10; c.strokeStyle = '#7a2b1a'; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(178, 356); c.quadraticCurveTo(256, 380, 334, 356); c.quadraticCurveTo(256, 446, 178, 356); c.fill(); c.stroke();
  for(const s of [-1,1]){
    const x=256+s*138;
    for(let j=0;j<6;j++){
      c.fillStyle='#b952305e';c.beginPath();
      c.arc(x+Math.sin(j*4)*19,310+Math.cos(j*5)*12,2+j%2,0,TAU);c.fill();
    }
  }
});

export function makeCarl({ env = 'studio', shine = 1 } = {}) {
  const root = grp(), sway = grp(0, 0, 0, root), envMap = shineEnv(env), vinyl = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .3, clearcoat: 1, clearcoatRoughness: .07, envMap, envMapIntensity: .32 * shine, side: 2, ...o });
  const skin = vinyl(0xf7c98b), hair = vinyl(0xc8601f), trou = vinyl(0xe9dfc6), weld = vinyl(0xfff1d2, { transparent: true, opacity: .55, roughness: .2 }), parts = [], tmp = V();
  // blob: a rounded pillow, stored at full pressure and re-bent whenever the pressure moves
  const blob = (m, cx, cy, cz, a, h, b, { tilt = 0, along = 0, e = .9, seam = 1, map } = {}) => {
    const U = 30, N = 18, rest = [], uv = [], idx = [], ca = Math.cos(tilt), sa = Math.sin(tilt), add = (x, y, z) => rest.push(cx + x * ca - y * sa, cy + x * sa + y * ca, cz + z), pw = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= U; i++) { const t = i / U * TAU - Math.PI / 2, f = j / N * Math.PI - Math.PI / 2, r = Math.cos(f) ** e, X = pw(Math.cos(t), .92) * r, Y = pw(Math.sin(f), e), Z = pw(Math.sin(t), .92) * r, pinch = 1 - .045 * Math.exp(-((Z / .12) ** 2)); add(X * a * pinch, Y * h, Z * b); uv.push(X * .5 + .5, Y * .5 + .5); }
    for (let j = 0; j < N; j++) for (let i = 0; i < U; i++) { const p = j * (U + 1) + i, q = p + U + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    const make = (rs, u, ix, mm) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(rs.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const o = M(g, mm, 0, 0, 0, sway); o.frustumCulled = false; parts.push({ g, rest: rs, along }); return o; };
    make(rest, uv, idx, map ? vinyl(0xffffff, { map }) : m);
    if (seam) { const rs = [], u2 = [], ix = [], K = 48; for (let i = 0; i <= K; i++) for (const o of [.955, 1]) { const t = i / K * TAU, x = pw(Math.cos(t), e) * (a * o + (o - .955) * .16), y = pw(Math.sin(t), e) * (h * o + (o - .955) * .16); rs.push(...(along ? [cx + x, cy, cz + y * b / h] : [cx + x * ca - y * sa, cy + x * sa + y * ca, cz])); u2.push(o, i / K); if (i < K && o < 1) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } make(rs, u2, ix, weld).castShadow = false; }
  };
  for (const s of [-1, 1]) blob(trou, s * .068, .05, .1, .062, .05, .155, { along: 1, e: .7 });
  blob(skin, 0, .165, 0, .14, .155, .1, { e: .72, map: shirtTex() }); for (const s of [-1, 1]) { blob(skin, s * .168, .2, .012, .038, .118, .04, { tilt: s * .42, e: .7 }); blob(skin, s * .222, .092, .016, .036, .036, .034, { seam: 0 }); }
  blob(skin, 0, .325, 0, .045, .035, .042, { seam: 0 }); blob(skin, 0, .432, 0, .102, .108, .092, { e: .86, map: faceTex() });
  blob(skin, 0, .428, .094, .019, .02, .02, { seam: 0 }); for (const s of [-1, 1]) blob(hair, s * .029, .4, .094, .034, .0145, .015, { tilt: -s * .28, seam: 0 }); // nose, moustache
  blob(hair, .012, .532, -.006, .09, .03, .078, { tilt: -.1 }); blob(hair, -.052, .556, .028, .046, .024, .042, { tilt: .5, seam: 0 }); // one magnificent comb-over
  const valve = grp(0, 0, 0, sway); valve.rotation.z = -1.15; cyl(.0125, .015, .006, weld, 0, .002, 0, valve, 20); cyl(.007, .008, .02, weld, 0, .013, 0, valve, 16); const plug = grp(.012, .004, .012, valve), pm = vinyl(0xd43d2a); cyl(.0085, .0085, .007, pm, 0, 0, 0, plug, 16); cyl(.0055, .0055, .009, pm, 0, -.006, 0, plug, 14);
  const c = { root, sway, valve, head: grp(0, .43, 0, sway), p: -1, to: .03, v: 0, w: 0, wv: 0, lean: 0 };
  const shape = p => { for (const { g, rest, along } of parts) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { bend(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2], p, along, tmp); a.setXYZ(i, tmp.x, tmp.y, tmp.z); } a.needsUpdate = true; g.computeVertexNormals(); } valve.position.copy(bend(.132, .235, .0, p, 0, tmp)); };
  c.set = p => { c.p = c.to = p; c.v = 0; shape(p); }; c.nudge = k => { c.wv += k; }; c.seal = () => { plug.position.set(0, .026, 0); };
  c.update = dt => { dt = Math.min(dt, .034); const was = c.p; c.v += ((c.to - c.p) * 130 - c.v * 9) * dt; c.p += c.v * dt; if (Math.abs(c.p - was) > .0004) shape(c.p); c.wv += (-c.w * 90 - c.wv * 3.2 + c.lean * 60) * dt; c.w += c.wv * dt; sway.rotation.z = c.w * clamp(c.p, 0, 1); sway.rotation.x = c.w * .25; };
  c.set(.03); return c;
}

export const seatCarl = (carl, car) => { carl.root.scale.setScalar(1.1); carl.root.position.set(-.36, 1.012, -.2); car.add(carl.root); };
const squeak = (n = 2) => { for (let i = 0; i < n; i++) sfx.squeak(i * .11); };
// Place each palm in world space after steering, including during the garage departure.
export function drivePose(z, car) {
  const hands = steeringHands(z, car);
  z.pose('drive', 1);
  for (const side of ['L', 'R']) {
    z.reach[side] = z.hands[side];
    z.reach[side].w = 1;
  }
  return dt => {
    car.grips.L.getWorldPosition(z.reach.L.p);
    car.grips.R.getWorldPosition(z.reach.R.p);
    z.update(dt);
    hands();
  };
}

export function hovCast(v) {
  const z = makeZek(); z.root.scale.setScalar(.58); z.root.position.set(.36, .645, -.215); z.pose('drive', 1); z.setFace('w'); v.add(z.root); const carl = makeCarl(); seatCarl(carl, v); z.root.visible = carl.root.visible = false;
  const dome = new THREE.PointLight(0xffe6c4, 0, 2.6, 1.2); dome.position.set(0, 1.62, .75); v.add(dome); return { z, carl, dome, drive: drivePose(z, v) };
}
// The bit itself. Everything happens inside the parked car `v`.
export async function hovLane(v, { z, carl, dome, drive }) {
  z.root.visible = carl.root.visible = true; dome.intensity = .1;
  // film it like a car commercial: the windshield and the dash screen come out while the camera sits on the hood
  const out = [...v.sightline, ...v.windshield]; out.forEach(o => { o.visible = false; });
  const hoseM = new THREE.MeshPhysicalMaterial({ color: 0xdff3ff, transparent: true, opacity: .6, roughness: .12, clearcoat: 1 }); let hose = null, on = 0;
  onUpdate(dt => { drive(dt); carl.update(dt); if (hose) { hose.geometry.dispose(); v.remove(hose); hose = null; } if (on) { v.updateMatrixWorld(true); const a = v.worldToLocal(z.head.localToWorld(V(0, -.17, .5))), b = v.worldToLocal(carl.valve.localToWorld(V(0, .022, 0))), m = a.clone().lerp(b, .5); m.y -= .05; m.z += .05; hose = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 18, .0065, 8), hoseM, 0, 0, 0, v); hose.castShadow = false; } });
  const turn = (y, d = .3) => { const a = z.headY || 0; return tween(d, k => { z.headY = lerp(a, y, k); }, ease.soft); };
  const two = () => shot([0, 1.63, 1], [0, 1.29, -.16], 54); two(); await wait(.5); await say('zek', 'Time to use the HOV lane.', { char: z, face: 'smug' });
  turn(-.75); sfx.thunk(); shot([-.12, 1.52, .4], [-.36, 1.04, -.08], 50); squeak(1); await camTo([-.22, 1.46, .34], [-.36, 1.04, -.08], 46, 1.1, ease.soft);
  two(); await turn(-.8, .25); z.setFace('o'); on = 1; let i = 0;
  for (const p of [.24, .47, .72, 1.04]) { // in through the nose, out through the hose
    sfx.breathIn(); await tween(.32, k => { z.headX = -.13 * k; z.head.scale.setScalar(1 + .05 * k); }, ease.soft); sfx.breathOut(++i); carl.to = p; carl.nudge(i % 2 ? .5 : -.5); await tween(.46, k => { z.headX = lerp(-.13, .1, k); z.head.scale.setScalar(1.05 - .07 * k); }, ease.out); if (i < 4) squeak(1);
  }
  on = 0; z.headX = 0; z.head.scale.setScalar(1); carl.to = 1; carl.seal(); carl.nudge(1.6); sfx.plug(); shake(.012); z.setFace('smug'); await wait(.45); squeak(2);
  await reveal(carl, 'CARL POOL', 'Legally a passenger', '#ffb347', { dist: .74, side: .16, up: .03, ty: .085 });
  two(); await turn(-.6, .2); carl.nudge(.9); squeak(2); await say('zek', 'Seatbelt, Carl.', { char: z, face: 'smug' }); turn(0, .25); await wait(.2); dome.intensity = 0; out.forEach(o => { o.visible = true; }); return { z, carl };
}
