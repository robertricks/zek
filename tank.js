// The Bull (a tank with horns), the Hedge Suit, the robot bears, and the battle between them.
// Everything faces +z. Speeds are metres per second.
import { THREE, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, damp, cam, toScreen, onUpdate, tween, onEnd, minigame, pop, shake, hitstop, sfx } from './core.js';
import { loadGuns, tankMotor } from './audio.js';
import { makeFire } from './fireball.js';
import * as K from './models.js';
const { mat, glow, box, rbox, cyl, sph, tex, grp, sign, tube, M, fuse } = K;
const COARSE = matchMedia('(pointer:coarse)').matches;

// ---------- parts ----------
// A side profile [z, y] given a width.
const side = (P, w, m, x, p, bev = .06) => { const s = new THREE.Shape(); P.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3 }); g.translate(0, 0, -(w - bev * 2) / 2); const o = M(g, m, x, 0, 0, p); o.rotation.y = -Math.PI / 2; return o; };
// A tube that thins out toward its end: horns.
function taper(pts, r0, r1, m, p) { const c = new THREE.CatmullRomCurve3(pts.map(q => V(...q))), S = 26, R = 14, g = new THREE.TubeGeometry(c, S, 1, R), a = g.attributes.position, q = V(), o = V(); for (let j = 0; j <= S; j++) { c.getPointAt(j / S, o); const k = lerp(r0, r1, (j / S) ** 1.25); for (let i = 0; i <= R; i++) { const n = j * (R + 1) + i; q.fromBufferAttribute(a, n).sub(o).multiplyScalar(k).add(o); a.setXYZ(n, q.x, q.y, q.z); } } g.computeVertexNormals(); return M(g, m, 0, 0, 0, p); }
// Where a track pad sits: bottom run, round the back, along the top, round the front.
const loop = (u, L, R) => { const P = 2 * L + TAU * R; let d = ((u % 1) + 1) % 1 * P; if (d < L) return [L / 2 - d, 0, 0]; d -= L; if (d < Math.PI * R) { const t = d / R; return [-L / 2 - Math.sin(t) * R, R - Math.cos(t) * R, t]; } d -= Math.PI * R; if (d < L) return [-L / 2 + d, 2 * R, 0]; const t = (d - L) / R; return [L / 2 + Math.sin(t) * R, R + Math.cos(t) * R, t]; };
function track(p, x, L, R, w, n, live) {
  const rb = mat(0x17181b, { roughness: .9 }), st = mat(0x6d737c, { metalness: .85, roughness: .42 }), lt = mat(0x9aa1aa, { metalness: .9, roughness: .35 });
  for (let i = 0; i < 5; i++) { const z = lerp(-L / 2, L / 2, i / 4), a = cyl(R * .82, R * .82, w * .8, rb, x, R, z, p, 26); a.rotation.z = Math.PI / 2; const b = cyl(R * .5, R * .5, w * .86, lt, x, R, z, p, 20); b.rotation.z = Math.PI / 2; const c = cyl(R * .16, R * .16, w * .96, st, x, R, z, p, 10); c.rotation.z = Math.PI / 2; } box(w * .5, R * .9, L, rb, x, R, 0, p);
  const pg = new THREE.BoxGeometry(w, .09, (2 * L + TAU * R) / n * .82); if (!live) { for (let i = 0; i < n; i++) { const [z, y, a] = loop(i / n, L, R); const o = M(pg, st, x, y, z, p); o.rotation.x = a; } return null; }
  const I = new THREE.InstancedMesh(pg, st, n), G2 = new THREE.InstancedMesh(new THREE.BoxGeometry(w * .9, .07, .06), rb, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), X = V(1, 0, 0), one = V(1, 1, 1), at = V(); I.castShadow = true; I.receiveShadow = true; I.frustumCulled = G2.frustumCulled = false; p.add(I, G2); let u = 0; const P = 2 * L + TAU * R;
  const roll = d => { u += d / P; for (let i = 0; i < n; i++) { const [z, y, a] = loop(u + i / n, L, R); q.setFromAxisAngle(X, a); I.setMatrixAt(i, m4.compose(at.set(x, y, z), q, one)); const f = Math.hypot(y - R, 0) ? 1 : 1; const oy = y < .01 ? -.06 : y > 2 * R - .01 ? .06 : 0, k = .06 * f; G2.setMatrixAt(i, m4.compose(oy ? at.set(x, y + oy, z) : at.set(x, y + (y - R) / R * k, z + (z > 0 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - ((y - R) / R) ** 2)) * k), q, one)); } I.instanceMatrix.needsUpdate = G2.instanceMatrix.needsUpdate = true; }; roll(0); return roll;
}
const muzzleFlash = () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, map: tex(128, 128, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); const g = c.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffe08a'); g.addColorStop(.6, '#a83c08'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) })); o.visible = false; return o; };

// ---------- ruin ----------
// Rubble, craters, tread marks and shockwaves. Nothing here is ever cleaned up: the field remembers.
// Return the first intersection of this frame's shell path with an
// upright target. Segment fractions keep cover, ground and enemy hits ordered.
function shellEntry(q, x, z, radius, top) {
  const a = q.prev, dx = q.p.x - a.x, dz = q.p.z - a.z, dy = q.p.y - a.y;
  const ox = x - a.x, oz = z - a.z, d2 = dx * dx + dz * dz;
  const proj = dx * ox + dz * oz, c = ox * ox + oz * oz - radius * radius;
  if (d2 < 1e-10 && c > 0) return Infinity;
  const disc = proj * proj - d2 * c;
  if (disc < 0) return Infinity;
  const half = Math.sqrt(disc);
  let entry = d2 < 1e-10 ? 0 : Math.max(0, (proj - half) / d2);
  const exit = d2 < 1e-10 ? 1 : Math.min(1, (proj + half) / d2);
  if (a.y + dy * entry > top) {
    if (dy >= 0) return Infinity;
    entry = (top - a.y) / dy;
  }
  return entry <= exit ? entry : Infinity;
}

export function makeRuin(p, floor = 0) {
  const N = 300, I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff, { roughness: .85 }), N), L = [...Array(N)].map(() => ({ p: V(0, -99, 0), v: V(), e: new THREE.Euler(), w: V(), s: V(.01, .01, .01), on: false })), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), one = V(1, 1, 1), at = V(); let n = 0, live = 0;
  const put = i => I.setMatrixAt(i, m4.compose(L[i].p, q.setFromEuler(L[i].e), L[i].s)); L.forEach((_, i) => { I.setColorAt(i, col.set(0x777777)); put(i); }); I.castShadow = true; I.frustumCulled = false; p.add(I);
  const decal = (n, w, h, draw, o) => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, mat(0xffffff, { map: tex(w, h, draw), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); m.renderOrder = o; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, m4.makeTranslation(0, -99, 0)); p.add(m); let k = 0; return (x, z, sx, sz, ry) => { m.setMatrixAt(k % n, m4.compose(at.set(x, floor + .05 + (k % n) * .0002, z), q.setFromAxisAngle(V(0, 1, 0), ry), one.set(sx, 1, sz))); one.set(1, 1, 1); k++; m.instanceMatrix.needsUpdate = true; }; };
  const pit = decal(56, 256, 256, (c, W) => { c.clearRect(0, 0, W, W); const g = c.createRadialGradient(128, 128, 8, 128, 128, 124); g.addColorStop(0, 'rgba(8,6,4,.96)'); g.addColorStop(.42, 'rgba(26,18,11,.92)'); g.addColorStop(.6, 'rgba(92,68,40,.8)'); g.addColorStop(1, 'rgba(40,28,16,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); c.strokeStyle = 'rgba(12,9,6,.6)'; c.lineCap = 'round'; for (let i = 0; i < 44; i++) { const a = rand(TAU), r = rand(50, 70), l = rand(20, 56); c.lineWidth = rand(2, 8); c.beginPath(); c.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.lineTo(128 + Math.cos(a) * (r + l), 128 + Math.sin(a) * (r + l)); c.stroke(); } }, 2), print = decal(420, 64, 64, (c, W) => { c.clearRect(0, 0, W, W); c.fillStyle = 'rgba(24,17,9,.5)'; c.fillRect(6, 0, 52, W); c.fillStyle = 'rgba(12,8,4,.75)'; for (let i = 0; i < 4; i++) c.fillRect(6, i * 16 + 2, 52, 7); }, 1);
  const RG = new THREE.RingGeometry(.86, 1, 56); RG.rotateX(-Math.PI / 2); const W = [...Array(5)].map(() => { const o = new THREE.Mesh(RG, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 })); o.visible = false; p.add(o); return { o, k: 1, r: 1 }; }); let wi = 0;
  return {
    chunks(o, cols, count, speed, size, dir) { for (let i = 0; i < count; i++) { const k = n++ % N, c = L[k], a = rand(TAU), s = size * rand(.35, 1); c.on = true; c.p.copy(o).add(V(rand(-1, 1) * size, rand(0, 1.6) * size, rand(-1, 1) * size)); c.v.set(Math.cos(a) * speed * rand(.2, 1), speed * rand(.35, 1.1), Math.sin(a) * speed * rand(.2, 1)); if (dir) c.v.add(dir); c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); c.s.set(s * rand(.5, 1.9), s * rand(.2, .6), s * rand(.4, 1)); I.setColorAt(k, col.set(pick(cols)).multiplyScalar(rand(.55, 1.05))); } live = 1; I.instanceColor.needsUpdate = true; },
    crater: (x, z, r) => pit(x, z, r * 2, r * 2, rand(TAU)), tread: (x, z, h, l) => print(x, z, .86, l, h),
    wave(o, r) { const w = W[wi++ % 5]; w.k = 0; w.r = r; w.o.position.set(o.x, floor + .3, o.z); w.o.visible = true; },
    step(dt) { for (const w of W) if (w.k < 1) { w.k = Math.min(1, w.k + dt * 2.6); w.o.scale.setScalar(.5 + w.r * (1 - (1 - w.k) ** 2.4)); w.o.material.opacity = (1 - w.k) ** 1.6 * .8; w.o.visible = w.k < 1; } if (!live) return; live = 0; for (let i = 0; i < N; i++) { const c = L[i]; if (!c.on) continue; live = 1; c.v.y -= 22 * dt; c.p.addScaledVector(c.v, dt); c.e.x += c.w.x * dt; c.e.y += c.w.y * dt; c.e.z += c.w.z * dt; const f = floor + c.s.y * .5 + .03; if (c.p.y < f) { c.p.y = f; if (c.v.y < -3) { c.v.y *= -.32; c.v.x *= .6; c.v.z *= .6; c.w.multiplyScalar(.5); } else { c.on = false; c.e.x = c.e.z = 0; } } put(i); } I.instanceMatrix.needsUpdate = true; },
  };
}

// ---------- The Bull ----------
export function makeBull() {
  const g = grp(), hide = mat(0x7c1f22, { roughness: .42, metalness: .35 }), dk = mat(0x4a1216, { roughness: .5, metalness: .35 }), br = mat(0xe2ac3a, { metalness: 1, roughness: .24 }), st = mat(0x33363d, { metalness: .8, roughness: .4 }), iv = mat(0xf3ead2, { roughness: .35 }), bk = mat(0x0a0b0d, { roughness: .6 });
  const H = grp(0, 0, 0, g); side([[3.25, 1.12], [2.35, 1.72], [-2.7, 1.8], [-3.25, 1.35], [-2.95, .62], [2.75, .55]], 2.5, hide, 0, H); side([[3.05, 1.42], [2.35, 1.86], [-2.9, 1.92], [-3.2, 1.62], [-3.1, 1.52], [2.3, 1.55], [2.95, 1.2]], 4.15, dk, 0, H, .05);
  for (const s of [-1, 1]) { box(.05, .07, 4.7, br, s * 2.08, 1.72, -.35, H); rbox(.42, .26, .12, .05, glow(0xfff1c8, 4), s * 1.45, 1.36, 2.98, H).rotation.x = -.5; rbox(.3, .14, .08, .03, glow(0xff2a1a, 3), s * 1.5, 1.6, -3.2, H); const ex = cyl(.15, .15, .7, st, s * .75, 1.95, -3.05, H, 18); ex.rotation.x = -.7; cyl(.11, .11, .02, bk, s * .75, 2.2, -3.28, H, 14).rotation.x = -.7; for (let i = 0; i < 4; i++) rbox(.6, .035, .1, .01, bk, s * .75, 1.93, -1.6 - i * .22, H); rbox(.5, .3, .9, .05, dk, s * 1.75, 2.05, -1.7, H); }
  // Rear deck is in the chase camera for the whole fight. Give the hatch,
  // stowage boxes, tow points and exhausts distinct silhouettes.
  for (const side of [-1, 1]) {
    const x = side * 1.75;
    box(.55, .052, .96, st, x, 2.2, -1.7, H);
    for (const z of [-2.01, -1.41]) box(.57, .05, .055, br, x, 2.23, z, H);
    box(.12, .12, .045, st, x, 2.08, -2.16, H);
    box(.44, .26, .08, st, side * .98, 1.2, -3.18, H);
    M(new THREE.TorusGeometry(.115, .029, 6, 16), br, side * .98, 1.13, -3.25, H);
    cyl(.165, .165, .065, st, side * .75, 2.15, -3.22, H, 20).rotation.x = -.7;
    for (let i = 0; i < 6; i++) cyl(.034, .034, .035, br, side * 1.33, 1.936, -2.7 + i * .2, H, 6);
  }
  box(1.26, .04, .39, st, 0, 1.92, -2.56, H);
  for (let i = -6; i <= 6; i++) box(.053, .022, .33, bk, i * .091, 1.95, -2.56, H);
  const pl = sign('BUY', { w: 1.25, h: .42, fg: '#1c1407', bg: '#f0c04a', size: 300 }); pl.position.set(0, .98, 3.2); pl.rotation.x = .12; H.add(pl); const pb = sign('ONLY UP', { w: 1.3, h: .36, fg: '#1c1407', bg: '#f0c04a', size: 210 }); pb.position.set(0, 1.15, -3.33); pb.rotation.y = Math.PI; H.add(pb);
  const RL = track(H, 1.62, 4.6, .56, .78, 40, true), RR = track(H, -1.62, 4.6, .56, .78, 40, true); fuse(H);
  // the turret is the bull's head: brow, ears, horns, and a nose you can load
  const Y = grp(0, 1.86, -.35, g); cyl(1.16, 1.24, .14, st, 0, .02, 0, Y, 48); const hd = sph(1, hide, 0, .52, -.1, Y, 1.42, .72, 1.62); hd.castShadow = true; sph(1, dk, 0, .86, .62, Y, 1.02, .34, .72); rbox(1.5, .5, .9, .2, dk, 0, .55, -1.45, Y);
  for (const s of [-1, 1]) { taper([[s * .85, .9, .35], [s * 1.55, 1.0, .5], [s * 2.05, 1.32, .85], [s * 2.12, 1.95, 1.25]], .23, .03, iv, Y); const c = M(new THREE.TorusGeometry(.22, .06, 10, 26), br, s * 1.02, .92, .39, Y); c.rotation.y = Math.PI / 2 - s * .2; const er = sph(1, hide, s * 1.5, .62, .02, Y, .42, .13, .24); er.rotation.z = -s * .35; const ey = sph(.17, glow(0xffb02e, 3), s * .62, .74, 1.2, Y, 1, .62, .5); ey.castShadow = false; const bw = rbox(.55, .12, .2, .04, dk, s * .6, .9, 1.24, Y); bw.rotation.set(.2, s * .35, s * .42); }
  const ht = grp(0, 1.12, -.62, Y), ring = M(new THREE.TorusGeometry(.5, .07, 10, 40), st, 0, .06, 0, ht); ring.rotation.x = Math.PI / 2; const pit = cyl(.48, .48, .02, bk, 0, .03, 0, ht, 30); pit.receiveShadow = false; const lid = grp(0, .1, -.52, ht); cyl(.52, .52, .08, hide, 0, 0, .5, lid, 36); cyl(.3, .3, .03, br, 0, .05, .5, lid, 30); fuse(lid);
  const fp = cyl(.025, .025, 2.4, st, -1.05, 1.9, -1.3, Y, 8), ft = tex(256, 160, (c, W, h) => { c.fillStyle = '#0f8f4c'; c.fillRect(0, 0, W, h); c.strokeStyle = '#fff'; c.lineWidth = 16; c.lineJoin = 'round'; c.beginPath(); c.moveTo(22, 128); c.lineTo(84, 78); c.lineTo(126, 104); c.lineTo(216, 30); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(240, 12); c.lineTo(190, 22); c.lineTo(228, 60); c.fill(); }), fg = new THREE.PlaneGeometry(1.3, .8, 16, 4), flag = M(fg, mat(0xffffff, { map: ft, side: 2, roughness: .9 }), 0, .78, 0, fp); fg.translate(-.65, 0, 0); flag.rotation.y = 0;
  const P = grp(0, .5, 1.25, Y); sph(.72, dk, 0, 0, .05, P, 1.05, .85, .9); const tb = (r, l, m, z) => { const o = M(new THREE.CylinderGeometry(r, r, l, 40, 1, true), m, 0, 0, z, P); o.rotation.x = Math.PI / 2; m.side = 2; return o; }; tb(.45, 2.5, hide, 1.75); tb(.375, 2.5, mat(0x08080a, { roughness: .9 }), 1.75); tb(.56, .62, dk, 2.85); for (const z of [2.54, 3.16]) M(new THREE.TorusGeometry(.5, .065, 12, 44), br, 0, 0, z, P); { const o = M(new THREE.RingGeometry(.37, .55, 44), dk, 0, 0, 3.165, P); o.castShadow = false; } const end = cyl(.38, .38, .02, bk, 0, 0, 1.2, P, 30); end.rotation.x = Math.PI / 2; for (const s of [-1, 1]) sph(.1, bk, s * .3, .28, 3.05, P, 1, .7, .7); const nr = M(new THREE.TorusGeometry(.3, .055, 12, 36), br, 0, -.72, 2.95, P); nr.rotation.y = .0;
  fuse(P); fuse(Y, [P, fp, lid]); const fl = muzzleFlash(); fl.position.set(0, 0, 3.7); P.add(fl); const li = new THREE.PointLight(0xffb060, 0, 22, 1.4); li.position.set(0, 0, 3.8); P.add(li);
  const T = { travel: 0, lean: 0, root: g, H, Y, P, hatch: ht, lid, yaw: 0, pitch: 0, kick: 0, flash: 0, muzzle: () => P.localToWorld(V(0, 0, 3.4)), t: 0, sway: 0 };
  T.roll = (l, r) => {
    RL(l); RR(r);
    T.travel += (l + r) * .5;
    T.lean = clamp((r - l) / (Math.abs(l) + Math.abs(r) + .04), -1, 1);
  };
  T.fire = () => { T.kick = 1; T.flash = 1; };
  T.update = dt => { T.t += dt; T.kick = damp(T.kick, 0, 5.5, dt); T.flash = Math.max(0, T.flash - dt * 7); Y.rotation.y = T.yaw; P.rotation.x = -T.pitch; P.position.z = 1.25 - T.kick * .55; H.rotation.x = Y.rotation.x = -T.kick * .035 * Math.cos(T.yaw) + .005 * Math.sin(T.travel * 3);
    H.rotation.z = Y.rotation.z = damp(H.rotation.z, T.lean * .024 + T.kick * Math.sin(T.yaw) * .034, 7, dt); fl.visible = T.flash > .05; fl.scale.setScalar(2 + T.flash * 4.2); fl.material.rotation = T.t * 9; li.intensity = T.flash * 70; const a = fg.attributes.position; for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), phase = x * 5 + T.t * 9 + a.getY(i) * 1.6;
      a.setZ(i, -x * (.094 * Math.sin(phase) + .024 * Math.sin(phase * 1.86)));
    }
    a.needsUpdate = true; fg.computeVertexNormals(); }; return T;
}

// ---------- the Hedge Suit ----------
// Bolts onto an ordinary Zek. on(i, k): plate group i slides into place as k goes 0 to 1.
export function hedgeSuit(z) {
  // painted steel that has been through something: chips down to bare metal on the edges, gouges, soot
  const worn = (base, dark, words) => tex(512, 512, (c, W, H) => { c.fillStyle = base; c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { c.fillStyle = pick(['rgba(0,0,0,.1)', 'rgba(255,255,255,.04)']); c.beginPath(); c.ellipse(rand(W), rand(H), rand(20, 90), rand(8, 40), rand(3), 0, TAU); c.fill(); } c.strokeStyle = dark; c.lineWidth = 7; c.strokeRect(34, 34, W - 68, H - 68); for (let i = 0; i < 90; i++) { c.fillStyle = pick(['#8d939d', '#6c727c', '#a4aab3']); const e = pick([0, 1, 2, 3]), a = rand(W), b = Math.random() ** 2.4 * 26, x = e < 2 ? a : e === 2 ? b : W - b, y = e < 2 ? e ? b : H - b : a; c.beginPath(); c.ellipse(x, y, rand(4, 20), rand(3, 9), e < 2 ? 0 : Math.PI / 2, 0, TAU); c.fill(); } c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = rand(W), y = rand(H), a = rand(-.9, -.3), l = rand(60, 190); c.strokeStyle = pick(['rgba(170,176,186,.6)', 'rgba(8,6,12,.55)']); c.lineWidth = rand(2, 5); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } for (let i = 0; i < 3; i++) { const x = rand(W), y = rand(H), g = c.createRadialGradient(x, y, 2, x, y, 130); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); } if (words) { c.font = '46px Bungee'; c.fillStyle = 'rgba(240,238,250,.7)'; c.textAlign = 'center'; for (const x of [128, 384]) c.fillText(words, x, 214); } });
  const vi = mat(0xffffff, { map: worn('#69713e', '#303b23'), roughness: .46, metalness: .55 }), wh = mat(0xffffff, { map: worn('#a1a46c', '#484c31'), roughness: .5, metalness: .4 }), dk = mat(0x17151c, { roughness: .6, metalness: .5 }), gm = mat(0x565b66, { roughness: .38, metalness: .9 }), rb = mat(0x0c0c0f, { roughness: .95 }), tl = glow(0x98efd6, 1.45), up = glow(0x35e07a, 2.4), dn = glow(0xff4a5a, 2.2), J = z.joints, T = z.torso, S = [], part = (p, from, f) => { const o = grp(0, 0, 0, p); f(o); fuse(o); o.visible = false; S.push({ o, from: V(...from) }); return S.length - 1; }, sets = [];
  const plate = (w, h, d, m, x, y, z2, o, rx = 0, ry = 0, rz = 0) => { const q = rbox(w, h, d, Math.min(w, h, d) * .32, m, x, y, z2, o); q.rotation.set(rx, ry, rz); return q; }, bolt = (x, y, z2, o) => { const b = cyl(.012, .012, .012, gm, x, y, z2, o, 6); b.rotation.x = Math.PI / 2; };
  // legs: slabs over the thighs, reinforced knees, greaves, and boots like small cars
  sets.push(['L', 'R'].flatMap((s, i) => { const k = i ? -1 : 1; return [part(J['l' + s], [k * 1.4, 0, .3], o => { cyl(.125, .12, .17, rb, 0, -.09, 0, o); plate(.2, .17, .09, vi, k * .01, -.085, .105, o, -.06); plate(.08, .18, .2, vi, k * .125, -.085, .0, o, 0, 0, k * .07); plate(.12, .035, .1, wh, 0, -.02, .115, o); plate(.06, .1, .11, dk, k * .165, -.1, 0, o); bolt(-.06, -.14, .152, o); bolt(.06, -.14, .152, o); }), part(J['k' + s], [k * 1.4, 0, .4], o => { cyl(.12, .13, .17, rb, 0, -.09, 0, o); plate(.2, .13, .11, wh, 0, .0, .1, o, .18); plate(.14,.085,.045,vi,0,0,.162,o,.18); plate(.22, .2, .1, vi, 0, -.125, .115, o, -.1); plate(.05, .17, .05, wh, 0, -.12, .17, o, -.1); for (const q of [-1, 1]) { plate(.06, .19, .2, vi, q * .125, -.12, 0, o); box(.012, .08, .03, tl, q * .157, -.12, .03, o); } plate(.2, .18, .09, dk, 0, -.12, -.1, o); }), part(z['foot' + s], [k * 1.4, 0, .6], o => { plate(.28, .17, .3, vi, 0, .03, -.01, o); plate(.27, .12, .2, wh, 0, .0, .22, o, .16); plate(.31, .07, .5, rb, 0, -.045, .065, o); for (let q = 0; q < 4; q++) box(.312, .03, .035, gm, 0, -.06, -.12 + q * .12, o); plate(.24, .04, .06, gm, 0, .075, .16, o, .3); })]; }));
  // body: a barrel of plate, a belt that carries things, a pack that hums
  sets.push([part(T, [0, .2, 1.8], o => { const a = sph(.318, dk, 0, .235, 0, o, 1.04, 1.02, .95); a.castShadow = true; for (const k of [-1, 1]) { plate(.27, .2, .12, vi, k * .142, .36, .235, o, -.3, k * .34, -k * .06); plate(.2, .035, .05, wh, k * .145, .455, .215, o, -.4, k * .34); plate(.13, .25, .22, vi, k * .285, .2, .06, o, 0, k * .3, k * .1); for (let i = 0; i < 3; i++) plate(.2, .058, .08, i % 2 ? gm : wh, k * .11, .2 - i * .072, .295 - i * .012, o, .1 + i * .06, k * .3); bolt(k * .22, .42, .29, o); bolt(k * .06, .3, .352, o); } plate(.1, .1, .05, gm, 0, .33, .325, o, -.2); const cr = sph(.034, tl, 0, .33, .355, o); cr.scale.z = .5; cyl(.29, .275, .09, rb, 0, -.03, 0, o, 32); for (let i = 0; i < 9; i++) { const q = (i - 4) * .4; if (i === 4) continue; plate(.09, .1, .055, i % 2 ? gm : dk, Math.sin(q) * .3, -.035, Math.cos(q) * .3, o, 0, q); } plate(.13, .1, .05, wh, 0, -.03, .3, o); tube([[-.045, -.05, .33], [-.015, -.02, .332], [.01, -.035, .332], [.045, .0, .33]], .008, up, o, false, 14); const gg = M(new THREE.TorusGeometry(.215, .05, 10, 40), vi, 0, .475, .01, o); gg.rotation.x = Math.PI / 2 + .12; }), part(T, [0, .4, -1.8], o => { plate(.44, .42, .2, vi, 0, .28, -.33, o); plate(.3, .3, .1, dk, 0, .28, -.45, o); for (let i = 0; i < 4; i++) plate(.24, .025, .03, gm, 0, .19 + i * .06, -.505, o); for (const s of [-1, 1]) { cyl(.085, .1, .34, wh, s * .2, .22, -.42, o, 20); cyl(.07, .07, .02, tl, s * .2, .045, -.42, o, 16); cyl(.03, .035, .16, gm, s * .2, .47, -.42, o, 12); plate(.1, .08, .16, gm, s * .15, .48, -.24, o, -.3); } cyl(.006, .006, .5, gm, .17, .7, -.36, o, 6); sph(.016, dn, .17, .96, -.36, o); })]);
  // arms: layered shoulders carrying a price chart, elbow cops, gauntlets with knuckles
  sets.push(['L', 'R'].flatMap((s, i) => { const k = i ? -1 : 1; return [part(J['a' + s], [k * 1.6, .6, 0], o => { sph(.13, rb, k * .01, .0, 0, o); plate(.29, .115, .34, vi, k * .085, .102, 0, o, 0, 0, -k * .32);
    plate(.19, .054, .32, wh, k * .115, .151, 0, o, 0, 0, -k * .32); plate(.075, .17, .28, vi, k * .15, .015, 0, o, 0, 0, k * .16); plate(.065, .13, .24, vi, k * .168, -.09, 0, o, 0, 0, k * .1); plate(.03, .05, .24, gm, k * .19, -.05, 0, o, 0, 0, k * .1); cyl(.1, .095, .13, rb, 0, -.11, 0, o, 20); for (const [j, [h, y]] of [[.1, .18], [.16, .21], [.22, .24]].entries()) { const q = i ? 2 - j : j, m = i ? dn : up; box(.024, h * .62, .04, m, k * .07, y, -.075 + q * .075, o); box(.007, h, .007, m, k * .07, y, -.075 + q * .075, o); } }), part(J['e' + s], [k * 1.6, -.3, .3], o => { cyl(.1, .092, .15, rb, 0, -.085, 0, o, 22); sph(.085, gm, 0, .0, -.05, o, 1, .9, .8); plate(.1, .17, .2, vi, k * .075, -.09, 0, o, 0, 0, k * .05); plate(.19, .16, .07, vi, 0, -.095, .085, o); plate(.04, .15, .04, wh, 0, -.095, .125, o); box(.014, .1, .05, tl, k * .13, -.09, 0, o); plate(.21, .035, .21, gm, 0, -.165, 0, o); sph(.09, rb, 0, -.212, .005, o, 1, .95, 1.05);
    for (let n=-1.5;n<=1.5;n++) plate(.039,.077,.048,gm,n*.043,-.224,.072-Math.abs(n)*.009,o,-.25);
    plate(.065,.094,.066,dk,-k*.082,-.201,.045,o,-.38,k*.32); })]; }));
  // Armoured trading helmet. The amber lens follows a curved polygonal gasket.
  const he = grp(0, 0, 0, z.head), amber = new THREE.MeshPhysicalMaterial({
    color: 0xff940a, metalness: .85, roughness: .13, clearcoat: .72,
    envMap: K.shineEnv('day'), envMapIntensity: 1.55, emissive: 0x552100, emissiveIntensity: .45
  });
  plate(.98, .91, .88, vi, 0, .025, -.055, he);
  // Folded armour plates. All outlines use head-local metres, with +Z out of the visor.
  const olive = mat(0x788653,{roughness:.55,metalness:.32});
  const highlight = mat(0x99a474,{roughness:.5,metalness:.28});
  const faceplate = (outline, depth, front, material, parent=he) => {
    const shape = new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelThickness:.008, bevelSize:.008, bevelSegments:1
    });
    return M(geo, material, 0, 0, front-depth, parent);
  };
  faceplate([[-.43,.32],[-.29,.49],[-.22,.527],[.22,.527],[.29,.49],[.43,.32],[.39,.245],[-.39,.245]],.62,.299,olive);
  faceplate([[-.235,.488],[-.19,.516],[.19,.516],[.235,.488],[.26,.377],[.157,.346],[-.157,.346],[-.26,.377]],.22,.381,highlight).rotation.x=.15;
  plate(.94, .68, .49, dk, 0, -.032, .19, he);
  const lens = (scale, depth, material) => {
    // Continuous normals across the visor with a tighter wrap at the temples.
    const positions = [], indices = [];
    for (let i = 0; i <= 40; i++) {
      const u = (i-20)/20, v = Math.abs(u);
      const top = .196-.018*v-.061*Math.max(0,(v-.80)/.20);
      const bottom = -.168+.032*v+.182*Math.max(0,(v-.53)/.47);
      for (let j=0; j<=8; j++) {
        const y = lerp(bottom,top,j/8)*scale, x = .45*u*scale;
        positions.push(x,.044+y,depth-.68*x*x-.44*y*y);
        if (i && j) {
          const b = positions.length/3 - 1;
          indices.push(b-10,b-1,b, b-10,b,b-9);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
    geo.setIndex(indices); geo.computeVertexNormals(); material.side = THREE.DoubleSide;
    M(geo, material, 0, 0, 0, he);
  };
  lens(1.09,.547,rb); lens(1,.56,amber);
  // Fine protective seam on the inner layer of the lens.
  const seam = mat(0x783f17,{metalness:.45,roughness:.3});
  for (const k of [-1,1]) {
    const edge = [[0,.136],[.072,.165],[.23,.151],[.275,.116],[.33,.103],[.35,.044],[.279,-.034],[.231,-.003],[.104,.006],[0,.006]];
    tube(edge.map(([x,y])=>[k*x,y,.565-.68*x*x-.44*(y-.044)**2]),.004,seam,he,false,50);
  }
  // Raised brow ridge above a shadowed inner rim.
  faceplate([[-.447,.245],[-.34,.347],[-.15,.38],[.15,.38],[.34,.347],[.447,.245],[.365,.209],[.26,.247],[-.26,.247],[-.365,.209]],.26,.497,olive);
  faceplate([[-.342,.282],[-.28,.34],[.28,.34],[.342,.282],[.27,.259],[-.27,.259]],.065,.57,highlight);
  faceplate([[-.295,.246],[-.21,.267],[.21,.267],[.295,.246],[.26,.236],[-.26,.236]],.065,.575,dk);
  const radio = glow(0xffaa34,1.2);
  for (const k of [-1,1]) {
    const temple = grp(k*.406,0,.325,he);
    temple.rotation.y=k*.68;
    const panel = (pts,d,f,m) => faceplate(pts.map(([x,y])=>[k*x,y]),d,f,m,temple);
    panel([[-.07,.302],[.11,.29],[.21,.184],[.23,-.16],[.12,-.23],[.08,.121],[-.07,.186]],.22,.147,olive);
    panel([[-.09,.28],[.052,.302],[.132,.27],[.084,.226],[-.072,.217]],.17,.172,highlight);
    panel([[.12,.074],[.206,.102],[.253,.018],[.248,-.168],[.169,-.194],[.124,-.13]],.2,.17,olive);
    panel([[.15,.042],[.211,.055],[.215,-.114],[.18,-.148],[.151,-.112]],.035,.187,dk);
    for(const y of [0,-.079]) {
      cyl(.026,.026,.021,gm,k*.182,y,.198,temple,12).rotation.x=Math.PI/2;
      cyl(.014,.014,.026,rb,k*.182,y,.201,temple,6).rotation.x=Math.PI/2;
    }
    const cheek = grp(k*.30,-.158,.451,he);
    cheek.rotation.y = k*.51;
    faceplate([[-.216,-.035],[-.09,.026],[.184,.203],[.207,.014],[.155,-.123],[-.124,-.281],[-.216,-.165]].map(([x,y])=>[k*x,y]),.213,.049,olive,cheek);
    const vent = grp(.045*k,-.037,.06,cheek);
    vent.rotation.z=-k*.49;
    plate(.202,.088,.032,rb,0,0,0,vent);
    for(let i=-2;i<=2;i++) plate(.03,.063,.024,gm,i*.034,0,.017,vent);
    box(.044,.014,.022,radio,k*.063,.258,.573,he);
  }
  faceplate([[-.2,-.137],[0,-.18],[.2,-.137],[.217,-.309],[.103,-.445],[-.103,-.445],[-.217,-.309]],.227,.531,olive);
  faceplate([[-.159,-.14],[-.095,-.061],[.095,-.061],[.159,-.14],[.091,-.201],[-.091,-.201]],.06,.563,rb);
  faceplate([[-.116,-.141],[-.079,-.089],[.079,-.089],[.116,-.141],[.054,-.18],[-.054,-.18]],.032,.577,gm);
  faceplate([[-.097,-.18],[.097,-.18],[.066,-.269],[-.066,-.269]],.03,.571,highlight);
  for (const y of [-.228,-.251]) box(.135,.011,.012,rb,0,y,.579,he);
  const badge = sign('Z / 41', {w:.142,h:.042,fg:'#f6efc6',size:74,px:256});
  badge.position.set(0,.311,.58); he.add(badge);
  fuse(he); he.visible = false; const bare = z.head.children.filter(o => o !== he).map(o => [o, o.visible]), A = { sets, S, he };
  A.on = (i, k) => { for (const j of sets[i]) { const { o, from } = S[j]; o.visible = k > .01; o.position.copy(from).multiplyScalar((1 - k) ** 2); o.rotation.set((1 - k) * 2.4, (1 - k) * 1.6, 0); o.scale.setScalar(lerp(.6, 1, k)); } };
  A.helmet = k => { he.visible = k > .01; he.position.y = (1 - k) * 1.5; he.scale.setScalar(1 + .15 * (1 - k)); bare.forEach(([o, v]) => { o.visible = v && k < 1; }); };
  A.wear = () => { sets.forEach((_, i) => A.on(i, 1)); A.helmet(1); };
  let tk = 0;
  A.update = dt => {
    tk += dt;
    radio.emissiveIntensity = z.talking ? 2.6 + Math.sin(tk * 29) * 1.8 : .55;
  }; return A;
}

// ---------- the bears ----------
export function makeBear(boss) {
  const g = grp(), fur = mat(boss ? 0x2a2d35 : 0x54606e, { roughness: .5, metalness: .45 }), dk = mat(boss ? 0x14151a : 0x2f3741, { roughness: .55, metalness: .4 }), lt = mat(0x9aa7b4, { roughness: .5, metalness: .3 }), rd = glow(0xff2a1a, 4), bk = mat(0x08090b);
  const H = grp(0, 0, 0, g); side([[2.2, .95], [1.7, 1.45], [-1.9, 1.5], [-2.25, 1.1], [-2, .5], [1.9, .5]], 2.05, fur, 0, H, .12); for (const s of [-1, 1]) { track(H, s * 1.32, 3, .46, .62, 22, false); rbox(.7, .1, 3.7, .04, dk, s * 1.32, 1.08, 0, H); for (let i = 0; i < 3; i++) { const c = M(new THREE.ConeGeometry(.07, .3, 8), lt, s * 1.32 + (i - 1) * .2, .98, 2.02, H); c.rotation.x = Math.PI / 2 + .3; } } const sl = sign('SELL', { w: 1.1, h: .34, fg: '#fff', bg: '#b3161c', size: 260 }); sl.position.set(0, .85, 2.26); H.add(sl); fuse(H);
  const Y = grp(0, 1.5, -.1, g); sph(1, fur, 0, .5, 0, Y, 1.05, .78, 1.02); for (const s of [-1, 1]) { sph(.31, fur, s * .72, 1.1, -.1, Y, 1, 1, .6); sph(.19, dk, s * .74, 1.11, .06, Y, 1, 1, .5); const e = sph(.13, rd, s * .38, .74, .84, Y, 1.2, .6, .6); e.castShadow = false; const b = rbox(.5, .11, .16, .04, dk, s * .38, .87, .86, Y); b.rotation.set(.1, s * .3, s * .45); } sph(.42, lt, 0, .38, .82, Y, 1.05, .8, .9); sph(.13, bk, 0, .58, 1.18, Y, 1.35, .85, .8); const bl = cyl(.13, .15, 1.7, dk, 0, .3, 1.85, Y, 20); bl.rotation.x = Math.PI / 2; const mz = cyl(.2, .2, .3, bk, 0, .3, 2.65, Y, 20); mz.rotation.x = Math.PI / 2;
  if (boss) { const au = mat(0xe2ac3a, { metalness: 1, roughness: .25 }); cyl(.46, .42, .22, au, 0, 1.36, -.05, Y, 24); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; const c = M(new THREE.ConeGeometry(.1, .3, 6), au, Math.sin(a) * .42, 1.58, Math.cos(a) * .42 - .05, Y); c.rotation.set(0, 0, 0); } } fuse(Y); if (boss) g.scale.setScalar(1.75); g.traverse(o => { if (o.isMesh) o.receiveShadow = false; }); g.userData.Y = Y; return g;
}

// ---------- the battle ----------
// field: { c: centre [x, z], r: radius, palms: [{ o, x, z, up }], start: { p, yaw } }
export function makeBattle(s, bull, field) {
  const all = grp(0, 0, 0, s), proto = makeBear(false), boss = makeBear(true), E = [], N = 12, tmp = V(), dir = V();
  for (let i = 0; i < N; i++) { const ace = i === N - 1, o = ace ? boss : i ? proto.clone() : proto; o.userData = { Y: o.children[1] }; o.visible = false; all.add(o); E.push({ o, Y: o.children[1], ace, st: 'off', hp: 1, max: ace ? 11 : 2, p: V(), v: V(), yaw: 0, ty: 0, a: 0, r: 26, da: .2, ch: 0, t: 0, hurt: 0 }); }
  const shellG = new THREE.CapsuleGeometry(.14, .5, 4, 12); shellG.rotateX(Math.PI / 2); const orb = (col, k) => { const m = new THREE.Mesh(shellG, glow(col, 7)); m.scale.setScalar(k); m.visible = false; all.add(m); return { o: m, on: false, p: V(), prev: V(), v: V(), t: 0 }; }, MY = [...Array(5)].map(() => orb(0xffd070, 1.5)), TH = [...Array(10)].map(() => orb(0xff3a1a, 2.1));
  const ruin = makeRuin(all), blaze = makeFire(all), props = field.props || [], burnt = mat(0x14110e, { roughness: 1 }), BC = [0x54606e, 0x2f3741, 0x14151a, 0x9aa7b4], lamp = new THREE.PointLight(0xffa050, 0, 110, 1.2), late = []; all.add(lamp); let hitAll = null, razed = 0, shellT = 2, walk = 0;
  const STUFF = { hut: [0xb08a55, 0x7a5a38, 0xa58a4e, 0x5b4326], tower: [0x7a5a38, 0xa58a4e, 0x5b4326], bags: [0xa8966a, 0x8a7750], crate: [0x5a5b36, 0x7a6a44], hog: [0x5b626c, 0x3a3f47], drum: [0x8a2a1a, 0x33363d, 0x5b626c] };
  // One explosion with everything: flash, two fireballs, sparks, dirt, a column of smoke, a shockwave, a hole and a shove.
  const big = (p, k = 1, cols = BC, quietly) => { const g = V(p.x, .3, p.z), d = p.distanceTo(cam.position); FX.emit(p, { n: 1, color: 0xffe9c4, speed: 0, life: .2, size: 26 * k, grow: 1.8 }); blaze.blast(p, 1.3 * k); FX.emit(p, { n: 44, color: [0xffe08a, 0xff8a1f, 0xfff3c8], speed: 34 * k, up: 7, life: 1.9, size: .4, g: 17, grow: 0, floor: .05 }); FX.emit(g, { n: 18, color: [0x4a3520, 0x6b5130, 0x2e2114], speed: 9 * k, up: 12 * k, life: 1.4, size: 1.1, g: 19, grow: 1.4, glow: false }); FX.emit(p, { n: d < 19 ? 2 : 7, color: [0x1f1b18, 0x35302a], speed: 1.6, up: d < 19 ? 9 : 5.5, life: d < 19 ? 1.5 : 3.6, size: (d < 19 ? 1.6 : 2.7) * k, grow: 2.7, glow: false, alpha: d < 19 ? .3 : .62, drag: .5, spread: 1.2 * k }); ruin.wave(g, 19 * k); ruin.crater(p.x, p.z, 3.5 * k); ruin.chunks(g, cols, 13 * k | 0, 14, .62 * k); lamp.position.copy(p).y += 2; lamp.intensity = 950 * k; shake(clamp(15 * k / (d + 9), .08, .85)); if (!quietly) sfx.bigBlast(k, pan(p), d); for (const q of field.palms) if (q.up && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (5.5 * k) ** 2) topple(q, q.x - p.x, q.z - p.z); };
  const smash = (q, dx = 0, dz = 0) => { if (!q.up) return; q.up = false; q.o.visible = false; razed++; const p = V(q.x, q.kind === 'hut' || q.kind === 'tower' ? 2 : .7, q.z), dir = V(dx, 0, dz).multiplyScalar(7); if (q.kind === 'drum') { big(p, 1.3, STUFF.drum); late.push({ t: .14, p, r: 9.5 }); return; } const heavy = q.kind === 'hut' || q.kind === 'tower'; ruin.chunks(p, STUFF[q.kind], heavy ? 64 : 13, heavy ? 10 : 7, heavy ? .95 : .6, dir); FX.emit(p, { n: heavy ? 20 : 7, color: [0xa89878, 0x7d6c50], speed: 5, up: 2, life: 2, size: heavy ? 2.8 : 1.3, grow: 2.4, glow: false, alpha: .5, spread: q.r * .6, dir: dir.clone().multiplyScalar(.5) }); heavy ? sfx.crumble(pan(p)) : sfx.dirt(pan(p)); shake(heavy ? .26 : .1); };
  const pos = bull.root.position, mine = { v: 0, h: field.start.yaw }; let motor = null, live = false, puff = 0; onEnd(() => motor && motor.stop());
  s.userData.dog = { E, RK: [], T: bull };
  const spawn = (e, a, r) => { e.st = 'fly'; e.t = 0; e.hp = e.max; e.hurt = 0; e.ch = 0; const R = Math.min(r, 62); e.p.set(pos.x + Math.sin(a) * R, 0, pos.z + Math.cos(a) * R); const dx = e.p.x - field.c[0], dz = e.p.z - field.c[1], d = Math.hypot(dx, dz), lim = field.r + 8; if (d > lim) { e.p.x = field.c[0] + dx / d * lim; e.p.z = field.c[1] + dz / d * lim; } e.a = Math.atan2(e.p.x - pos.x, e.p.z - pos.z); e.r = rand(20, 32); e.da = rand(.1, .2) * pick([-1, 1]); e.yaw = e.ty = e.a + Math.PI; e.o.visible = true; e.Y.position.set(0, 1.5, -.1); e.Y.rotation.set(0, 0, 0); e.o.rotation.set(0, e.yaw, 0); e.v.set(0, 0, 0); };
  const pan = p => tmp.copy(p).applyMatrix4(cam.matrixWorldInverse).normalize().x;
  const kill = e => { e.st = 'dead'; e.t = 0; const q = e.p.clone().add(V(0, 1.8, 0)); big(q, e.ace ? 2 : 1.25); if (e.ace) for (let i = 1; i < 6; i++) late.push({ t: i * .24, p: q.clone().add(V(rand(-5, 5), rand(0, 3), rand(-5, 5))), k: rand(.8, 1.3) }); e.o.traverse(o => { if (o.isMesh) o.material = burnt; }); e.fly = V(rand(-3, 3), e.ace ? 19 : 14, rand(-3, 3)); };
  const topple = (q, dx, dz) => { q.up = false; sfx.crack(); const ax = V(dz, 0, -dx).normalize(), from = q.o.quaternion.clone(), to = new THREE.Quaternion().setFromAxisAngle(ax, 1.5).multiply(from); FX.emit(V(q.x, .4, q.z), { n: 10, color: [0x8a7550, 0x5e8a3a], speed: 4, life: .8, size: .5, glow: false, g: 6 }); tween(.75, k => { q.o.quaternion.slerpQuaternions(from, to, k); }, ease.in); };
  const step = dt => {
    ruin.step(dt); blaze.step(dt); lamp.intensity *= Math.exp(-5 * dt); for (let i = late.length - 1; i >= 0; i--) { const j = late[i]; if ((j.t -= dt) > 0) continue; late.splice(i, 1); if (j.k) { big(j.p, j.k); continue; } for (const q of props) if (q.up && Math.hypot(q.x - j.p.x, q.z - j.p.z) < j.r) smash(q); if (hitAll) hitAll(j.p, j.r); }
    bull.update(dt); if (live && !motor) motor = tankMotor(); if (motor) motor.set(Math.min(1, Math.abs(mine.v) / 13));
    for (const e of E) {
      if (e.st === 'off') continue; e.t += dt; e.hurt = Math.max(0, e.hurt - dt * 5);
      if (e.st === 'dead') { // the head pops off, the rest smokes and sinks
        e.fly.y -= 24 * dt; e.Y.position.addScaledVector(e.fly, dt / e.o.scale.x); e.Y.rotation.x += dt * 5; e.Y.rotation.z += dt * 3; if (e.Y.position.y < .4) { e.Y.position.y = .4; e.fly.set(0, 0, 0); } if (Math.random() < dt * (e.t < 4 ? 18 : 3.2)) FX.smoke(e.p.clone().add(V(0, 1.4, 0)), 1.7); if (Math.random() < dt * (e.t < 3 ? 40 : 7)) FX.fire(e.p.clone().add(V(rand(-.8, .8), 1.3, rand(-.8, .8))), 1.2); continue; }
      for (const q of props) if (q.up && q.kind !== 'drum' && Math.hypot(q.x - e.p.x, q.z - e.p.z) < q.r + 1.5 * e.o.scale.x) smash(q, e.v.x * .1, e.v.z * .1);
      e.a += e.da * dt; const tx = pos.x + Math.sin(e.a) * e.r - e.p.x, tz = pos.z + Math.cos(e.a) * e.r - e.p.z, d = Math.hypot(tx, tz) || 1, sp = e.live === false ? 0 : Math.min(e.ace ? 6 : 8.5, d * .8); dir.set(tx / d * sp, 0, tz / d * sp); for (const q of E) if (q !== e && q.st === 'fly') { const ax = e.p.x - q.p.x, az = e.p.z - q.p.z, m = ax * ax + az * az; if (m < 49 && m > .01) { dir.x += ax / m * 22; dir.z += az / m * 22; } } e.v.lerp(dir, 1 - Math.exp(-2 * dt)); e.p.addScaledVector(e.v, dt);
      const fx = e.p.x - field.c[0], fz = e.p.z - field.c[1], fd = Math.hypot(fx, fz); if (fd > field.r + 9) { e.p.x = field.c[0] + fx / fd * (field.r + 9); e.p.z = field.c[1] + fz / fd * (field.r + 9); e.da *= -1; }
      if (e.v.lengthSq() > .6) { const w = Math.atan2(e.v.x, e.v.z); e.yaw += Math.atan2(Math.sin(w - e.yaw), Math.cos(w - e.yaw)) * (1 - Math.exp(-3.4 * dt)); } const aim = Math.atan2(pos.x - e.p.x, pos.z - e.p.z); e.ty += Math.atan2(Math.sin(aim - e.ty), Math.cos(aim - e.ty)) * (1 - Math.exp(-5 * dt)); e.o.position.set(e.p.x + rand(-.08, .08) * e.hurt, Math.sin(e.t * 13) * .025, e.p.z + rand(-.08, .08) * e.hurt); e.o.rotation.y = e.yaw; e.Y.rotation.y = e.ty - e.yaw; if (e.v.lengthSq() > 9 && Math.random() < dt * 7) FX.emit(tmp.set(e.p.x, .3, e.p.z).clone(), { n: 1, color: 0xb59a6a, speed: .8, up: .8, life: 1, size: 1, grow: 2, glow: false, alpha: .35 });
    }
    for (const L of [MY, TH]) for (const q of L) if (q.on) { q.t += dt; q.prev.copy(q.p); q.p.addScaledVector(q.v, dt); q.o.position.copy(q.p); FX.emit(q.p, { n: 1, color: L === MY ? 0xffd9a0 : 0xff6a3a, speed: .3, life: .22, size: .6 }); if (q.t > 3) q.on = q.o.visible = false; }
  }; onUpdate(step);
  const load = (L, from, v) => { const q = L.find(o => !o.on) || L[0]; q.on = q.o.visible = true; q.t = 0; q.prev.copy(from); q.p.copy(from); q.v.copy(v); q.o.position.copy(from); q.o.lookAt(tmp.copy(from).add(v)); return q; };
  const drive = (dt, wx, wz) => { // turn the hull toward where you are pushing, then go
    const m = Math.min(1, Math.hypot(wx, wz)); let turn = 0; if (m > .1) { const want = Math.atan2(wx, wz); let dy = Math.atan2(Math.sin(want - mine.h), Math.cos(want - mine.h)), back = Math.abs(dy) > 2.1; if (back) dy = Math.atan2(Math.sin(dy + Math.PI), Math.cos(dy + Math.PI)); turn = clamp(dy * 5, -2.3, 2.3) * dt; mine.h += turn; mine.v = damp(mine.v, (back ? -9 : 13) * m * Math.max(.25, Math.cos(dy)), 2.6, dt); } else mine.v = damp(mine.v, 0, 3.5, dt);
    pos.x += Math.sin(mine.h) * mine.v * dt; pos.z += Math.cos(mine.h) * mine.v * dt; const fx = pos.x - field.c[0], fz = pos.z - field.c[1], d = Math.hypot(fx, fz); if (d > field.r) { pos.x = field.c[0] + fx / d * field.r; pos.z = field.c[1] + fz / d * field.r; } bull.root.rotation.y = mine.h; bull.root.position.y = Math.sin(G.time * 17) * .012 * Math.min(1, Math.abs(mine.v) / 5); bull.roll(mine.v * dt - turn * 1.6, mine.v * dt + turn * 1.6);
    if (Math.abs(mine.v) > 3 && (puff -= dt) <= 0) { puff = .07; for (const k of [-1.6, 1.6]) FX.emit(V(pos.x - Math.sin(mine.h) * 2.8 + Math.cos(mine.h) * k, .3, pos.z - Math.cos(mine.h) * 2.8 - Math.sin(mine.h) * k), { n: 1, color: 0xb59a6a, speed: .8, up: 1, life: 1.1, size: 1, grow: 2.2, glow: false, alpha: .4 }); }
    const sx = Math.sin(mine.h) * Math.sign(mine.v || 1), sz = Math.cos(mine.h) * Math.sign(mine.v || 1); if ((walk += Math.abs(mine.v) * dt + Math.abs(turn) * 1.6) > .8) { for (const k of [-1.62, 1.62]) ruin.tread(pos.x + Math.cos(mine.h) * k, pos.z - Math.sin(mine.h) * k, mine.h, walk + .12); walk = 0; }
    if (Math.abs(mine.v) > 1.5) for (const q of props) if (q.up && Math.hypot(q.x - pos.x, q.z - pos.z) < q.r + 2.3) { smash(q, sx, sz); mine.v *= .86; } for (const e of E) if (e.st === 'dead' && e.t > .8) { const ax = e.p.x - pos.x, az = e.p.z - pos.z, d2 = Math.hypot(ax, az), R = e.ace ? 5.4 : 4; if (d2 < R && d2 > .01) { e.p.x = pos.x + ax / d2 * R; e.p.z = pos.z + az / d2 * R; e.o.position.x = e.p.x; e.o.position.z = e.p.z; e.o.rotation.y += dt * 1.4; if (Math.random() < dt * 24) FX.emit(V(pos.x + ax * .6, .8, pos.z + az * .6), { n: 6, color: [0xfff2c0, 0xffb03a], speed: 9, life: .35, size: .3, g: 12 }); if (e.t - (e.scr || 0) > .5) { e.scr = e.t; sfx.hull(); shake(.12); } } }
    for (const q of field.palms) if (q.up && Math.abs(mine.v) > 2 && (q.x - pos.x) ** 2 + (q.z - pos.z) ** 2 < 8) topple(q, Math.sin(mine.h) * Math.sign(mine.v), Math.cos(mine.h) * Math.sign(mine.v));
  };
  let vy = field.start.yaw, vp = -.05; const fwd = V(), sh = () => { fwd.set(Math.sin(vy) * Math.cos(vp), Math.sin(vp), Math.cos(vy) * Math.cos(vp)); C.pos.set(pos.x - Math.sin(vy) * 11, 6.3, pos.z - Math.cos(vy) * 11); C.look.copy(C.pos).addScaledVector(fwd, 20); C.look.y -= 2.6; C.fov = 56 + bull.kick * 5; }; const view = () => { vy = field.start.yaw; sh(); return [C.pos.toArray(), C.look.toArray(), C.fov]; };

  const play = () => minigame({ title: 'THE BULL', how: COARSE ? 'Left stick drives. Touch and hold to aim and fire.' : 'WASD drives. Aim with the mouse. Hold to fire.', art: 'tank', fallback: { k: 0, bail: 0, trees: 0 } }, (mg, done) => {
    loadGuns(); live = true; const bx = mg.ui('<div>The Bull</div><div class="meter"><i style="width:100%"></i></div><div id="nn">12 robot bears</div>', 'topbox combat pass'), hud = mg.ui('<canvas></canvas>', 'pass').firstChild, c = hud.getContext('2d'); hud.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none';
    const yell = (t, col) => { pop(t, col, mg); }, stick = { x: 0, y: 0 }; if (COARSE) { const el = mg.ui('<i></i>', 'stick'), nb = el.firstChild; let id = null; const mv = e => { if (e.pointerId !== id) return; e.stopPropagation(); const r = el.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = -y; nb.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, off = e => { if (e.pointerId !== id) return; e.stopPropagation(); id = null; stick.x = stick.y = 0; nb.style.transform = ''; }; el.addEventListener('pointerdown', e => { e.stopPropagation(); id = e.pointerId; try { el.setPointerCapture(id); } catch { } mv(e); }); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); }
    let hp = 100, k = 0, bail = 0, cool = 0, wave = 0, atk = 3, over = 0, hurt = 0, mark = 0, safe = 0; const aim = V(0, 1, 40), ray = V(), foes = () => E.filter(e => e.st === 'fly'), send = L => L.forEach(([i, a, r]) => spawn(E[i], vy + a, r)); E.forEach(e => { e.live = true; }); foes().forEach(e => { e.a = Math.atan2(e.p.x - pos.x, e.p.z - pos.z); }); sh();
    const next = () => { wave++; if (wave === 1) { yell('MORE BEARS', '#ff6a4a'); sfx.alarm(); send([[4, -.6, 50], [5, .55, 52], [6, 1.5, 46], [7, -1.6, 48]]); } else if (wave === 2) { yell('THE BIG BEAR', '#ff3b2a'); sfx.alarm(); send([[11, .05, 54], [8, -.8, 48], [9, .85, 48], [10, 2.4, 44]]); } else if (!over) { over = 2.6; tween(.35, q => { G.ts = lerp(.35, 1, q); }, ease.lin, true); yell('BULL MARKET', '#3dff8b'); sfx.fanfare(); } };
    hitAll = (p, r) => { for (const e of foes()) if (e.p.distanceTo(p) < r) hitBear(e, 3); }; razed = 0;
    const barrage = () => { const a = vy + rand(-1.1, 1.1), near = Math.random() < .55, d = near ? rand(17, 34) : rand(62, 95), p = V(pos.x + Math.sin(a) * d, .5, pos.z + Math.cos(a) * d); if (near) { sfx.fall(); late.push({ t: 1.05, p, k: rand(.8, 1.15) }); } else { blaze.blast(p, 2.6); FX.emit(p, { n: 5, color: 0x2a2622, speed: 2, up: 8, life: 4, size: 7, grow: 2.4, glow: false, alpha: .5, spread: 3 }); sfx.farBlast(pan(p)); sfx.quake(.45, pan(p), .12); shake(.12); } };
    const hitBear = (e, n) => { e.hp -= n; e.hurt = 1; mark = 1; if (e.hp <= 0) { kill(e); k++; hitstop(.06); if (e.ace) yell('MARKET CORRECTED', '#ffcf4a'); else if (k % 2) yell(pick(['BEAR DOWN', 'SHORT SQUEEZED', 'LIQUIDATED', 'STOPPED OUT', 'BOUGHT THE DIP']), '#ffcf4a'); bx.querySelector('#nn').textContent = N - k ? `${N - k} robot bear${N - k > 1 ? 's' : ''}` : 'All clear'; } else { sfx.ping(pan(e.p)); sfx.dirt(pan(e.p)); } };
    mg.update(dt => {
      const f = G.mouse, Q = G.keys, on = !COARSE || f.down, down = f.down || Q.has('Space'), kx = (Q.has('KeyD') || Q.has('ArrowRight') ? 1 : 0) - (Q.has('KeyA') || Q.has('ArrowLeft') ? 1 : 0) + stick.x, ky = (Q.has('KeyW') || Q.has('ArrowUp') ? 1 : 0) - (Q.has('KeyS') || Q.has('ArrowDown') ? 1 : 0) + stick.y;
      const nx = f.nx, ny = clamp(f.ny + (COARSE ? .14 : 0), -1, 1), e0 = Math.max(0, Math.abs(nx) - .34) / .66; vy += (on ? -Math.sign(nx) * e0 ** 1.4 * 2.3 : 0) * dt; if (COARSE && !on) vy -= stick.x * 1.1 * dt; vp = damp(vp, clamp((on ? ny * .14 : 0) - .05, -.16, .06), 4, dt); drive(dt, Math.sin(vy) * ky - Math.cos(vy) * kx, Math.cos(vy) * ky + Math.sin(vy) * kx); sh();
      ray.set(on ? nx : 0, on ? ny : 0, .5).unproject(cam).sub(cam.position).normalize(); let best = null, bd = 9; for (const e of E) if (e.st === 'fly') { tmp.copy(e.p); tmp.y = e.ace ? 3 : 1.7; tmp.sub(cam.position); const d = tmp.length(), a = Math.acos(clamp(tmp.dot(ray) / d, -1, 1)); if (a < Math.max(COARSE ? .075 : .05, (e.ace ? 4.2 : 2.7) / d) && a < bd) { bd = a; best = e; } }
      if (best) { const d = best.p.distanceTo(pos) / 92; aim.copy(best.p).addScaledVector(best.v, d); aim.y = best.ace ? 2.8 : 1.5; } else { const t = ray.y < -.02 ? (cam.position.y - .6) / -ray.y : 80; aim.copy(cam.position).addScaledVector(ray, clamp(t, 14, 80)); aim.y = Math.max(.6, Math.min(aim.y, 9)); }
      const bs = bull.Y.getWorldPosition(V()), ax = aim.x - bs.x, az = aim.z - bs.z, want = Math.atan2(ax, az) - mine.h; bull.yaw += Math.atan2(Math.sin(want - bull.yaw), Math.cos(want - bull.yaw)) * (1 - Math.exp(-13 * dt)); bull.pitch = damp(bull.pitch, clamp(Math.atan2(aim.y - bs.y - .5, Math.hypot(ax, az)), -.14, .35), 13, dt); cool = Math.max(0, cool - dt); mark = Math.max(0, mark - dt * 4); safe = Math.max(0, safe - dt); hurt = Math.max(0, hurt - dt * 2);
      if (down && !cool && !over) { cool = .62; const m = bull.muzzle(); dir.copy(aim).sub(m).normalize(); load(MY, m, dir.clone().multiplyScalar(92)); bull.fire(); sfx.cannon(); shake(.27); mine.v -= 1.6 * Math.cos(bull.yaw); FX.emit(m, { n: 1, color: 0xffe0a8, speed: 0, life: .1, size: 8, grow: 1.4 }); FX.emit(m, { n: 12, color: [0xd8cfbd, 0x9a9184], speed: 5, life: .9, size: 1.1, grow: 2.4, glow: false, alpha: .45, dir: dir.clone().multiplyScalar(7) }); FX.emit(V(pos.x, .2, pos.z), { n: 22, color: [0x8a7048, 0x5f4a2c], speed: 11, life: .9, size: 1.5, grow: 2.2, glow: false, alpha: .45, spread: 2.4 }); }
      if (!over && (shellT -= dt) <= 0) { shellT = rand(1.7, 3.4); barrage(); } if (Math.random() < dt * 26) FX.emit(V(cam.position.x + rand(-16, 16), rand(.5, 9), cam.position.z + rand(-16, 16)).addScaledVector(fwd, 14), { n: 1, color: pick([0xff7a2a, 0xffb04a, 0x8a8078]), speed: .7, up: .8, life: 2.2, size: .13, grow: .6 });
      for (const q of MY) if (q.on) {
        let h = null, wall = null;
        const ground = q.p.y < .15;
        let first = ground ? clamp((q.prev.y - .15) / Math.max(1e-8, q.prev.y - q.p.y), 0, 1) : Infinity;
        for (const e of E) if (e.st === 'fly') {
          const t = shellEntry(q, e.p.x, e.p.z, e.ace ? 3.9 : 2.5, e.ace ? 6.5 : 4);
          if (t < first) { first = t; h = e; }
        }
        for (const o of props) if (o.up) {
          const t = shellEntry(q, o.x, o.z, o.r + .9, o.kind === 'hut' || o.kind === 'tower' ? 5 : 1.8);
          if (t < first) { first = t; h = null; wall = o; }
        }
        if (first === Infinity) continue;
        q.p.lerpVectors(q.prev, q.p, first);
        if (wall) { q.on = q.o.visible = false; smash(wall, q.v.x / 92, q.v.z / 92); if (wall.kind !== 'drum') big(q.p, .8, STUFF[wall.kind]); for (const e of foes()) if (e.p.distanceTo(q.p) < 5) hitBear(e, 1); continue; } if (h || ground) { q.on = q.o.visible = false; if (h) { FX.emit(q.p, { n: 14, color: [0xfff2c0, 0xffb03a, 0xff6a1f], speed: 13, life: .45, size: .6, g: 9 }); FX.emit(q.p, { n: 5, color: 0x3a332c, speed: 3, life: 1, size: 1.4, grow: 2, glow: false, alpha: .5 }); hitBear(h, 1); } else { big(q.p, .75, [0x4a3520, 0x6b5130], true); sfx.dirt(pan(q.p)); sfx.bigBlast(.7, pan(q.p), q.p.distanceTo(cam.position)); for (const e of foes()) if (e.p.distanceTo(q.p) < 4.2) { hitBear(e, .5); } } } }
      if (!over) atk -= dt; if (atk <= 0) { const L = foes().filter(e => e.ch <= 0 && e.p.distanceTo(pos) < 60); if (L.length) { pick(L).ch = 1.05; sfx.lock(); } atk = rand(1.2, 2) - wave * .22; }
      for (const e of E) if (e.st === 'fly') { if (e.ch > 0 && (e.ch -= dt) <= 0) { const m = V(e.p.x + Math.sin(e.ty) * 3 * e.o.scale.x, 1.85 * e.o.scale.x, e.p.z + Math.cos(e.ty) * 3 * e.o.scale.x); for (const off of e.ace ? [-.16, 0, .16] : [0]) { const d = Math.hypot(pos.x - m.x, pos.z - m.z), a = Math.atan2(pos.x - m.x, pos.z - m.z) + off + rand(-.03, .03); load(TH, m, V(Math.sin(a) * 25, (1.6 - m.y) / Math.max(.3, d / 25), Math.cos(a) * 25)); } FX.emit(m, { n: 12, color: [0xffd9a0, 0xff6a2a], speed: 5, life: .3, size: 1 }); sfx.farBlast(pan(m)); }
        const d = e.p.distanceTo(pos), lim = e.ace ? 6 : 4.4; if (d < lim) { const nx2 = (e.p.x - pos.x) / (d || 1), nz2 = (e.p.z - pos.z) / (d || 1); e.p.x = pos.x + nx2 * lim; e.p.z = pos.z + nz2 * lim; if (Math.abs(mine.v) > 7 && e.t - (e.ram || -9) > 1) { e.ram = e.t; e.v.set(nx2 * 16, 0, nz2 * 16); mine.v *= .4; shake(.3); sfx.hull(); hitBear(e, 2); if (e.hp > 0 || !e.ace) yell('HORNED', '#ffcf4a'); } } }
      for (const q of TH) if (q.on) { const impact = shellEntry(q, pos.x, pos.z, 2.7, Infinity); if (impact <= 1 && !over) { q.p.lerpVectors(q.prev, q.p, impact); q.on = q.o.visible = false; big(q.p, .7, [0x7c1f22, 0x4a3520], true); if (safe) continue; hp -= 13; hurt = 1; sfx.hull(); shake(.36); if (hp <= 0) { hp = 100; bail++; safe = 2.5; yell('BAILED OUT', '#5fe0ff'); sfx.cash(); } } else if (q.p.y < .2) { q.on = q.o.visible = false; big(q.p, .5, [0x4a3520, 0x6b5130], true); sfx.dirt(pan(q.p)); } }
      const bar = bx.querySelector('i'); bar.style.width = hp + '%'; bar.style.background = safe ? '#5fe0ff' : hp < 40 ? '#ff4b3a' : ''; if (!over && !foes().length) next(); if (over && (over -= dt) <= 0) { done({ k, bail, razed, trees: field.palms.filter(q => !q.up).length }); return; }
      // brackets, arrows to whoever is behind you, and the gunsight with its reload ring
      const W = innerWidth, H = innerHeight; if (hud.width !== W || hud.height !== H) { hud.width = W; hud.height = H; } c.clearRect(0, 0, W, H); if (hurt) { const g = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(255,30,10,0)'); g.addColorStop(1, `rgba(255,30,10,${hurt * .6})`); c.fillStyle = g; c.fillRect(0, 0, W, H); } c.lineCap = 'round'; const blink = G.time % .24 < .14;
      for (const e of E) if (e.st === 'fly') { const col = e.ch > 0 ? blink ? '#fff' : '#ff2a1a' : '#ff6a4a'; tmp.copy(e.p); tmp.y = e.ace ? 3.2 : 1.9; const v = tmp.clone().applyMatrix4(cam.matrixWorldInverse), q = toScreen(tmp); if (v.z < 0 && q.x > 26 && q.x < W - 26) { const r = clamp((e.ace ? 5 : 2.9) * H * cam.projectionMatrix.elements[5] / 1.96 / -v.z, 12, H * .24), l = r * .4; c.strokeStyle = col; c.lineWidth = e.ch > 0 ? 5 : 2.5; c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(q.x + a * r, q.y + b * (r - l)); c.lineTo(q.x + a * r, q.y + b * r); c.lineTo(q.x + a * (r - l), q.y + b * r); } c.stroke(); if (e.hp < e.max) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(q.x - r, q.y - r - 13, r * 2, 6); c.fillStyle = '#ff6a4a'; c.fillRect(q.x - r, q.y - r - 13, r * 2 * Math.max(0, e.hp / e.max), 6); } } else { const sd = v.x > 0 ? 1 : -1, x = sd > 0 ? W - 30 : 30, y = clamp(H * .46 + (v.z > 0 ? 60 : 0) + e.a % 1 * 50, 150, H - 170); c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + sd * 16, y); c.lineTo(x - sd * 13, y - 18); c.lineTo(x - sd * 13, y + 18); c.closePath(); c.stroke(); c.fill(); } }
      if (on || down) { const x = on ? (nx + 1) / 2 * W : W / 2, y = on ? (1 - ny) / 2 * H : H / 2, col = mark > .1 ? '#ff4b3a' : best ? '#3dff8b' : '#fff', r = 25 - mark * 6; for (const [w, s2] of [[7, 'rgba(0,0,0,.6)'], [3.5, col]]) { c.lineWidth = w; c.strokeStyle = s2; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - cool / .62)); c.stroke(); c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3)); c.lineTo(x + Math.cos(a) * (r + 13), y + Math.sin(a) * (r + 13)); } c.stroke(); } c.fillStyle = col; c.fillRect(x - 2.5, y - 2.5, 5, 5); }
    });
  });
  const line = () => { for (const [i, x, z] of [[0, -9, 58], [1, -3, 62], [2, 4, 61], [3, 10, 57]]) { const e = E[i]; spawn(e, 0, 40); e.p.set(x, 0, z); e.live = false; e.yaw = e.ty = Math.PI; } };
  const clear = (x, z, r) => { for (const q of [...field.palms, ...props]) if (Math.hypot(q.x - x, q.z - z) < r) q.o.visible = q.up = false; for (const e of E) if (e.st === 'dead' && Math.hypot(e.p.x - x, e.p.z - z) < r + 2) { const a = Math.atan2(e.p.x - x, e.p.z - z); e.p.set(x + Math.sin(a) * (r + 5), 0, z + Math.cos(a) * (r + 5)); e.o.position.set(e.p.x, 0, e.p.z); } };
  const end = () => { live = false; hitAll = null; late.length = 0; if (motor) { motor.stop(); motor = null; } mine.v = 0; C.fn = null; for (const q of [...MY, ...TH]) q.on = q.o.visible = false; E.forEach(e => { if (e.st === 'fly') { e.st = 'off'; e.o.visible = false; } }); };
  return { play, line, view, end, clear, big, ruin, E, drive, mine, setLive: v => { live = v; } };
}
