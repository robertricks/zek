// Emergency landing: Zek Force One bellies into a rice valley, the local garrison needs a tank driver, and the meeting is still on.
import { THREE, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, newScene, shot, camTo, orbit, onEnd, onUpdate, tween, wait, fade, cine, hint, say, reveal, shake, music, sfx, setBloom } from './core.js';
import { bellySkid } from './audio.js';
import * as K from './models.js';
import { skyTex, outdoors } from './scenes1.js';
import { makeBull, hedgeSuit, makeBattle } from './tank.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, tube, M, fuse } = K, asChar = (o, y, z = 0) => ({ root: o, head: grp(0, y, z, o) });
const lateLight = 0xffb878, FIELD = { c: [0, 46], r: 50, start: { yaw: 0 } };

// ---------- the valley ----------
let frondM = null;
const frond = (len, w, lift, drop, m, n = 9) => { const p = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, z = len * (t - .12 * t * t), y = lift * t - drop * t * t, q = w * (.35 + .65 * Math.sin(Math.PI * Math.min(1, t * .9 + .1))); for (const k of [-1, 0, 1]) { p.push(k * q, y - Math.abs(k) * q * .38, z); uv.push(.5 + k * .5, t); } } for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, m); };
const leafMat = () => mat(0xffffff, { side: 2, alphaTest: .45, roughness: .6, map: tex(128, 512, (c, W, H) => { c.clearRect(0, 0, W, H); for (let i = 0; i < 46; i++) { const y = H - 8 - i / 46 * (H - 20); for (const s of [-1, 1]) { c.strokeStyle = pick(['#3f8a34', '#4f9d3a', '#35782f', '#6bb046']); c.lineWidth = rand(8, 11); c.lineCap = 'round'; c.beginPath(); c.moveTo(W / 2, y); c.quadraticCurveTo(W / 2 + s * 34, y - 14, W / 2 + s * 58, y - 6 + rand(-3, 3)); c.stroke(); } } c.fillStyle = '#8fbf5a'; c.fillRect(W / 2 - 4, 0, 8, H); }) });
function palm(h = 7, distant = false) {
  const g = grp(), bx = rand(.5, 1.4), bark = mat(0x8a6f4e, { roughness: .94 }), top = [bx, h, 0];
  const spine = [[0, -.3, 0], [bx * .12, h * .35, 0], [bx * .5, h * .72, 0], top];
  tube(spine, .17, bark, g, false, distant ? 5 : 14);
  // Keep the curved silhouette and leaf cutouts at the edge of the valley.
  // Bark and coconut details only resolve on trees in the playable area.
  if (!distant) {
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      M(new THREE.TorusGeometry(.175, .03, 5, 12), bark, bx * t ** 1.9, h * t, 0, g).rotation.x = Math.PI / 2;
    }
    const shell = mat(0x5b4a26);
    for (let i = 0; i < 4; i++) {
      M(new THREE.SphereGeometry(.15, 9, 6), shell, bx + Math.cos(i * 1.6) * .22, h - .2, Math.sin(i * 1.6) * .22, g);
    }
  }
  for (let i = 0; i < 11; i++) {
    const f = frond(rand(2.9, 3.6), .52, i % 2 ? 1.5 : .55, i % 2 ? 2.6 : 2.5, frondM, distant ? 5 : 9);
    f.position.set(...top); f.rotation.y = i / 11 * TAU + rand(-.15, .15); f.castShadow = true; g.add(f);
  }
  return fuse(g);
}
const bush = () => { const g = grp(); for (let i = 0; i < 12; i++) { const f = frond(rand(1.3, 2.1), .34, rand(1, 1.9), rand(1.2, 1.9), frondM, 5); f.rotation.y = i / 12 * TAU + rand(-.2, .2); f.castShadow = true; g.add(f); } return fuse(g); };
// One model drawn many times in a single go.
function scatter(s, src, L, shadow = true) { src.updateMatrixWorld(true); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); src.traverse(o => { if (!o.isMesh) return; const I = new THREE.InstancedMesh(o.geometry, o.material, L.length); L.forEach(([x, y, z, k, ry, ky = k], i) => { m.compose(V(x, y, z), q.setFromEuler(e.set(0, ry, 0)), V(k, ky, k)).multiply(o.matrixWorld); I.setMatrixAt(i, m); }); I.castShadow = shadow; I.receiveShadow = false; s.add(I); }); }
function karst(seed) { // limestone tower: sheer grey sides, jungle on every ledge
  const S = 40, R = 26, p = [], col = [], ix = [], n3 = (a, y) => Math.sin(a * 3 + seed + y * 2.1) * .5 + Math.sin(a * 7 - seed * 2 + y * 5) * .28 + Math.sin(a * 13 + y * 11 + seed) * .14, G1 = new THREE.Color(0x3f7a35), G2 = new THREE.Color(0x6aa048), R1 = new THREE.Color(0x9a9c94), R2 = new THREE.Color(0x6e716c), c = new THREE.Color();
  for (let j = 0; j <= R; j++) { const t = j / R, y = Math.sin(t * Math.PI / 2) ** .8, w = (t < .72 ? 1 - .22 * t : .8416 * Math.sqrt(Math.max(0, 1 - ((t - .72) / .28) ** 2))) * (1 + .1 * Math.sin(y * 9 + seed)); for (let i = 0; i <= S; i++) { const a = i / S * TAU, k = w * (1 + .2 * n3(a, y * 2) * (1 - t * .5)); p.push(Math.sin(a) * k, y * 2.5 + .1 * n3(a * 2, y) * t, Math.cos(a) * k); const g = clamp((t - .52) * 3.4 + n3(a + 1, y * 6) * .75, 0, 1), sh = .5 + .5 * n3(a * 2, y * .6); c.copy(R1).lerp(R2, sh).lerp(G1.clone().lerp(G2, sh), g); col.push(c.r, c.g, c.b); } }
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, roughness: 1 }));
}
function hut(x, z, ry, s) { const g = grp(x, 0, z, s), wd = mat(0x7a5a38, { roughness: 1 }), wv = mat(0xffffff, { roughness: 1, map: tex(256, 256, (c, W, H) => { c.fillStyle = '#b08a55'; c.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { c.fillStyle = (i + j) % 2 ? 'rgba(80,50,20,.28)' : 'rgba(255,230,170,.16)'; c.fillRect(i * 16, j * 16, 15, 15); } }) }), th = mat(0xffffff, { roughness: 1, side: 2, map: tex(256, 256, (c, W, H) => { c.fillStyle = '#a58a4e'; c.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { c.strokeStyle = pick(['rgba(70,50,20,.35)', 'rgba(230,205,140,.35)']); c.lineWidth = 2; const X = rand(W), Y = rand(H); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + rand(-4, 4), Y + 34); c.stroke(); } }) }); g.rotation.y = ry; for (const a of [-2, 0, 2]) for (const b of [-1.5, 1.5]) cyl(.1, .12, 1.5, wd, a, .75, b, g, 8); box(5, .16, 4, wd, 0, 1.5, 0, g); box(4.4, 2.1, 3.2, wv, 0, 2.6, -.1, g); box(1, 1.6, .1, mat(0x2a1c10), .6, 2.4, 1.52, g); for (let i = 0; i < 5; i++) box(.7, .07, .18, wd, .6, .25 + i * .29, 2.9 - i * .2, g); for (const k of [-1, 1]) { const r = box(5.8, .22, 3, th, 0, 4.35, k * 1.2, g); r.rotation.x = k * .72; } return fuse(g); }
function valley(s) {
  frondM = leafMat(); outdoors(s, { grass: 0x465a30, size: 1500 });
  const dirt = tex(1024, 1024, (c, W, H) => { c.clearRect(0, 0, W, H); const g = c.createRadialGradient(512, 512, 120, 512, 512, 505); g.addColorStop(0, 'rgba(98,72,42,.97)'); g.addColorStop(.7, 'rgba(92,70,42,.86)'); g.addColorStop(1, 'rgba(120,110,60,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { const a = rand(TAU), r = Math.sqrt(rand()) * 470; c.fillStyle = pick(['rgba(40,27,14,.34)', 'rgba(150,120,78,.16)', 'rgba(62,84,38,.3)', 'rgba(20,14,9,.3)']); c.beginPath(); c.ellipse(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, rand(2, 13), rand(2, 7), rand(3), 0, TAU); c.fill(); } }), dp = plane(128, 128, mat(0xffffff, { map: dirt, transparent: true, roughness: 1, depthWrite: false }), 0, .03, 46, s); dp.rotation.x = -Math.PI / 2; dp.castShadow = false;
  // flooded paddies with banks between them, on both sides of the valley
  const water = mat(0x7fa7a0, { roughness: .08, metalness: .25 }), bank = mat(0x6a7a3a, { roughness: 1 }), rice = [], tuft = grp(), blade = mat(0x8fc24a, { side: 2 }); for (let i = 0; i < 7; i++) { const b = M(new THREE.ConeGeometry(.045, .75, 3, 1, true), blade, Math.cos(i * .9) * .1, .34, Math.sin(i * .9) * .1, tuft); b.rotation.set(rand(-.35, .35), 0, rand(-.35, .35)); } fuse(tuft);
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const x = k * (74 + j * 31), z = -42 + i * 27, w = plane(29, 25, water, x, .05, z, s); w.rotation.x = -Math.PI / 2; w.castShadow = false; box(31, .5, 1.6, bank, x, .12, z + 13.2, s).castShadow = false; box(1.6, .5, 28, bank, x - k * 15.3, .12, z, s).castShadow = false; if (!j) for (let a = 0; a < 13; a++) for (let b = 0; b < 11; b++) rice.push([x - 13 + a * 2.15 + rand(-.2, .2), .05, z - 11 + b * 2.15 + rand(-.2, .2), rand(.9, 1.4), rand(6)]); } scatter(s, tuft, rice, false);
  const spot = (a, r) => [Math.cos(a) * r, 46 + Math.sin(a) * r], far = [[], [], []], low = [[], []]; for (let i = 0; i < 90; i++) { const a = rand(TAU), r = rand(57, 70), [x, z] = spot(a, r); if (z < 4 && Math.abs(x) < 17) continue; far[i % 3].push([x, 0, z, rand(.85, 1.35), rand(TAU)]); } for (let i = 0; i < 60; i++) { const k = pick([-1, 1]); far[i % 3].push([k * rand(19, 58), 0, rand(-190, -10), rand(.9, 1.4), rand(TAU)]); } for (let i = 0; i < 210; i++) { const a = rand(TAU), r = rand(54, 72), [x, z] = spot(a, r); if (z < 6 && Math.abs(x) < 18) continue; low[i % 2].push([x, -.05, z, rand(.8, 1.7), rand(TAU)]); } for (let i = 0; i < 50; i++) low[i % 2].push([pick([-1, 1]) * rand(14, 40), -.05, rand(-120, -6), rand(.8, 1.6), rand(TAU)]);
  [6.4, 7.6, 8.8].forEach((h, i) => scatter(s, palm(h, true), far[i])); low.forEach(L => scatter(s, bush(), L)); const KL = [[], [], []]; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU + rand(-.07, .07), r = rand(175, 300), x = Math.cos(a) * r, z = 46 + Math.sin(a) * r; if (z < 0 && Math.abs(x) < 62) continue; const k = rand(19, 40); KL[i % 3].push([x, -3, z, k, rand(TAU), k * rand(.8, 1.45)]); } KL.forEach((L, i) => scatter(s, karst(i * 2.3 + 1), L, false));
  hut(-24, -3, .5, s); hut(25, 0, -.6, s); hut(-33, 9, .9, s);
  // palms standing in the arena can be driven over
  const A = palm(6.6), palms = []; for (const [x, z] of [[-14, 30], [17, 34], [-26, 52], [28, 58], [-9, 74], [12, 80], [-36, 34], [38, 40], [-20, 84], [24, 26], [0, 90], [-30, 68]]) { const o = A.clone(); o.position.set(x, 0, z); o.rotation.y = rand(TAU); o.scale.setScalar(rand(.9, 1.2)); s.add(o); palms.push({ o, x, z, up: true }); }
  const bag = mat(0xa8966a, { roughness: 1 }), bags = grp(0, 0, 0, s); for (const [cx, cz, ry] of [[-7.5, 5.2, .15], [15.5, 4, -.3]]) { const w = grp(cx, 0, cz, bags); w.rotation.y = ry; for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const b = K.cap(.17, .42, bag, (i - (5 - r) / 2) * .72, .17 + r * .29, 0, w); b.rotation.z = Math.PI / 2; b.scale.z = 1.25; } } fuse(bags);
  // everything in the arena that can be flattened, and what is already burning beyond it
  const props = [], drop = (kind, o, x, z, r, ry = rand(TAU)) => { o.position.set(x, 0, z); o.rotation.y = ry; s.add(o); props.push({ kind, o, x, z, r, up: true }); }, h0 = hut(0, 0, 0, s); s.remove(h0); for (const [x, z, ry] of [[-22, 27, .5], [27, 47, -1.1], [-31, 58, 1.8], [19, 69, 2.9], [-15, 73, .2]]) drop('hut', h0.clone(), x, z, 2.6, ry);
  const wd = mat(0x6d5236, { roughness: 1 }), th = mat(0x8f7a45, { roughness: 1 }), tw = grp(); for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = cyl(.09, .12, 6, wd, a * 1.05, 3, b * 1.05, tw, 8); q.rotation.set(-b * .05, 0, a * .05); } for (const y of [1.6, 3.4]) for (const k of [0, 1]) { const b = box(2.3, .08, .08, wd, k ? 1 : 0, y, k ? 0 : 1, tw); if (k) b.rotation.y = Math.PI / 2; b.rotation.z = .5; } box(2.6, .14, 2.6, wd, 0, 4.7, 0, tw); for (const k of [-1, 1]) { box(2.6, .6, .07, wd, 0, 5.15, k * 1.25, tw); box(.07, .6, 2.6, wd, k * 1.25, 5.15, 0, tw); } const rf = M(new THREE.ConeGeometry(2.2, 1.2, 4), th, 0, 7, 0, tw); rf.rotation.y = Math.PI / 4; fuse(tw); for (const [x, z] of [[-34, 40], [35, 60], [3, 84]]) drop('tower', tw.clone(), x, z, 1.6);
  const wl = grp(); for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const b = K.cap(.17, .42, bag, (i - (5 - r) / 2) * .72, .17 + r * .29, 0, wl); b.rotation.z = Math.PI / 2; b.scale.z = 1.25; } fuse(wl); for (const [x, z, ry] of [[-10, 40, .3], [12, 44, -.5], [-3, 68, .1], [22, 34, 1.2], [-24, 44, 1.5]]) drop('bags', wl.clone(), x, z, 1.6, ry);
  const st = mat(0x4b4540, { metalness: .7, roughness: .65 }), hg = grp(); for (const [a, b] of [[.95, 0], [-.6, .95], [-.6, -.95]]) { const q = box(.22, 2.5, .22, st, 0, .8, 0, hg); q.rotation.set(b, 0, a); } fuse(hg); for (const [x, z] of [[-16, 50], [7, 55], [20, 56], [-7, 82], [33, 70], [-38, 50]]) drop('hog', hg.clone(), x, z, .9);
  const dm = grp(), rd = mat(0x8a2a1a, { roughness: .55, metalness: .4 }); for (const [x, z] of [[-.35, 0], [.36, .1], [0, .62]]) { cyl(.3, .3, .92, rd, x, .46, z, dm, 20); for (const y of [.3, .62]) cyl(.315, .315, .04, st, x, y, z, dm, 20); } fuse(dm); for (const [x, z] of [[-19, 31], [15, 51], [-6, 60], [25, 63], [-28, 72], [30, 31], [9, 77]]) drop('drum', dm.clone(), x, z, .8);
  for (const [x, z] of [[-12, 36], [17, 40], [-34, 64], [5, 72]]) { const c = grp(); rbox(1.1, .7, .7, .04, mat(0x5a5b36), 0, .35, 0, c); rbox(.9, .6, .6, .04, mat(0x4d4e2e), .1, .98, .05, c); drop('crate', fuse(c), x, z, .8); }
  const sm = tex(128, 128, c => { for (let i = 0; i < 16; i++) { const x = rand(38, 90), y = rand(38, 90), r = rand(18, 38), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } }), puffs = []; for (const [x, z] of [[-95, 130], [70, 165], [-130, 60], [125, 85], [15, 190], [-60, -95]]) for (let i = 0; i < 8; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: sm, color: i < 2 ? 0x6b3a1c : 0x2a2521, transparent: true, depthWrite: false })); s.add(o); puffs.push([o, x, z, i / 8, rand(9)]); } onUpdate((dt, t) => { for (const [o, x, z, k, a] of puffs) { const q = (k + t * .035) % 1; o.position.set(x + q * 34, q * 78, z); o.scale.setScalar(12 + q * 44); o.material.opacity = Math.min(1, q * 8) * (1 - q) * .9; o.material.rotation = a + t * .08; } }); palms.props = props;
  for (const [x, z, r] of [[-9.6, 3.6, .3], [-10.4, 4.3, .8], [18, 3.2, .1]]) { const b = rbox(1, .62, .62, .04, mat(0x5a5b36), x, .31, z, s); b.rotation.y = r; } return palms;
}

// ---------- the scene ----------
export async function landingScene() {
  const s = newScene({ bg: skyTex('#46565f', '#a8957c', '#d98c4a'), fog: [0x9a8468, 70, 380], amb: .5, env: .24, sun: 3, sunPos: [-22, 24, -14], sunColor: lateLight, area: 30, near: .3 }); setBloom(.28, 1); const palms = valley(s), sun = s.userData.sun, J = K.makeJet(); J.gear.visible = false; s.add(J);
  const z = K.makeZek('exec'), suit = hedgeSuit(z), bull = makeBull(), sg = K.makePerson('soldier'), S = [sg, K.makePerson('soldier'), K.makePerson('soldier')]; z.root.visible = false; s.add(z.root); S.forEach(o => { o.root.visible = false; s.add(o.root); }); bull.root.position.set(9.5, 0, 3.5); bull.root.rotation.y = -.35; s.add(bull.root); bull.lid.rotation.x = -1.9; const war = makeBattle(s, bull, { ...FIELD, palms, props: palms.props });
  // Expose the churned soil from the point of contact to the belly.
  // Ragged edges and parallel grooves replace a solid strip of color.
  const track = tex(128, 1024, c => {
    for (let row = 0; row < 1024; row++) {
      const inset = 6 + rand(8) + Math.sin(row * .038) * 4;
      c.fillStyle = 'rgba(57,35,21,.78)';
      c.fillRect(inset, row, 128 - inset - rand(5, 15), 1);
      for (const x of [19, 26, 47, 72, 98, 109]) {
        c.fillStyle = x % 2 ? 'rgba(21,17,12,.5)' : 'rgba(173,127,73,.5)';
        c.fillRect(x + rand(-2, 2), row, rand(1, 5), 1);
      }
    }
  });
  const scar = plane(3.4, 1, mat(0xffffff, { roughness: 1, transparent: true, map: track, depthWrite: false }), 0, .035, -60, s); scar.rotation.x = -Math.PI / 2; scar.castShadow = false; scar.visible = false; let burn = 1, slide = 0, follow = null, dust = 0, flame = 0; const eng = V();
  onUpdate(dt => { J.update(dt); for (const p of [z, ...S]) if (p.root.visible) p.update(dt); suit.update(dt); const f = follow || J.position; sun.target.position.set(f.x, 0, f.z); sun.position.set(f.x - 22, 24, f.z - 14); if (burn) { J.localToWorld(eng.set(-1.72, .7, -5.6)); flame += dt * burn * 54; while (flame >= 1) { flame--; FX.fire(eng.clone(), 1.1); FX.smoke(eng.clone(), 1.6); } } dust += dt * slide * 174; while (dust >= 1) { dust--; FX.emit(V(rand(-1.4, 1.4), .2, J.position.z + rand(-7, 3)), { n: 1, color: pick([0x8a6b40, 0xb59a6a, 0x5e7a3a]), speed: 4, up: 3.5, life: 1.1, size: 1.3, grow: 2.2, g: 6, glow: false, alpha: .6 }); } });
  // down through the clouds with one engine
  const fly = k => { J.position.set(Math.sin(k * 7) * 3 * (1 - k), 1.12 + (1 - k) * (42.88 - 26 * k), lerp(-330, -78, k)); J.rotation.set(lerp(.1, -.05, k), 0, Math.sin(k * 11) * .2 * (1 - k)); }; fly(0); music('landing'); cine(true); sfx.jet(); sfx.alarm(); let ride = true; const off = V(-13, 4.5, 17), seen = V(); C.fn = () => { if (!ride) return; C.pos.copy(J.position).add(off); C.look.copy(J.position).add(seen); C.fov = 50; shake(.035); }; fade(0, .5); let failing = false; const drop = tween(7.4, k => { fly(k); if (k > .7 && !failing) { failing = true; sfx.turbineFail(); } }, ease.lin); await wait(.5);
  // Let all three lines finish during the descent even without a click.
  await say('pilot', 'Mayday! They hit an engine! We are landing right now!', { shout: true, auto: 1.65 });
  off.set(11, 3.4, 15);
  await say('zek', 'Is this Santa Clara?', { auto: 1.12 });
  await say('pilot', 'Vietnam, sir.', { auto: .96 });
  off.set(3.5, 6.5, -21); seen.set(0, 1, 10); await drop; ride = false; C.fn = null;
  shot([-9, 1.5, -38], [0, 1.6, -72], 52);
  const skid = bellySkid(), impacts = [0, .59, .96, 1.18];
  onEnd(skid.stop);
  scar.visible = true;
  const z0 = -78, z1 = -21, duration = 3.3;
  let contact = -1;
  camTo([-9, 1.7, -14], [0, 1.5, -24], 50, 2.9, ease.soft);
  await tween(duration, u => {
    const t = u * duration, speed = 1 - u;
    // Constant braking from 34.5 m/s matches the approach at touchdown.
    const z = lerp(z0, z1, 1 - speed * speed);
    while (contact + 1 < impacts.length && t >= impacts[contact + 1]) {
      const force = [1, .67, .45, .27][++contact];
      sfx.bellyHit(force, contact % 2 ? -.24 : .21); shake(force * .48);
      FX.emit(V(0, .26, z), { n: Math.ceil(28 * force), color: [0xffcc65, 0xff7b27, 0xfff5b7], speed: 9, up: 3.6, life: .62, g: 12, dir: V(0, 0, -10), size: .18 });
    }
    const height = contact < 3 ? 4.905 * (t - impacts[contact]) * (impacts[contact + 1] - t) : 0;
    J.position.set(0, 1.12 + height, z);
    J.rotation.set(-.05 * Math.exp(-t * 2) * Math.cos(t * 12), Math.sin(u * 5) * .057, Math.sin(t * 10) * .048 * Math.exp(-t * 1.6));
    scar.scale.y = z - z0 + 4; scar.position.z = (z0 + z) / 2 - 2;
    const pressure = 1 - Math.min(.83, height * 2);
    slide = speed * pressure; skid.set(speed, pressure);
    if (t > 1.25) shake(.09 * slide);
  }, ease.lin);
  skid.stop(); slide = 0; burn = .25; sfx.steam(); await wait(.7);
  await reveal(asChar(J, .4, 4), 'EMERGENCY LANDING', 'Vietnam. Not Santa Clara.', '#ffb43a', { dist: 8, side: -.8, up: .6, ty: .3 });
  // the welcome party
  follow = V(3, 0, 0); z.root.visible = true; z.root.position.set(2, 0, -10.5); z.root.rotation.y = .25; z.pose('stand', true); z.setFace('w'); music('exec'); [[7.4, 3], [9.4, 4.6], [5.6, 5]].forEach(([x, zz], i) => { const o = S[i]; o.root.visible = true; o.root.position.set(x, 0, zz); o.walk = 1.5; o.pose('stand', true); }); const goal = [[3.6, -7.2], [5.5, -6.4], [1.6, -6.2]], from = S.map(o => o.root.position.clone()); shot([-1.6, 1.8, -13.2], [3.2, 1.2, -5], 48); camTo([-.9, 1.7, -12.8], [3.1, 1.2, -6.5], 44, 2.4, ease.soft); await tween(2, k => S.forEach((o, i) => { o.root.position.lerpVectors(from[i], V(goal[i][0], 0, goal[i][1]), k); o.root.rotation.y = Math.atan2(goal[i][0] - from[i].x, goal[i][1] - from[i].z); }), ease.lin); S.forEach(o => { o.walk = 0; o.root.rotation.y = Math.atan2(z.root.position.x - o.root.position.x, z.root.position.z - o.root.position.z); o.setFace('shock'); }); z.root.rotation.y = Math.atan2(sg.root.position.x - z.root.position.x, sg.root.position.z - z.root.position.z);
  sg.pose('hold'); await say('sarge', 'Please! Our tank driver ran away! Can you drive a tank?', { char: sg }); shot([3.1, 1.35, -7.9], [2, .98, -10.5], 36); camTo([2.9, 1.3, -8.3], [2, 1, -10.5], 34, 4, ease.lin); await say('zek', 'I have a meeting.', { char: z }); shot([1, 1.6, -9], [3.7, 1.4, -7.1], 40); await say('sarge', 'The bears are coming! Robot bears!', { char: sg, shout: true });
  war.line(); music('landing'); shot([-5, 1.2, 46], [0, 1.6, 60], 46); sfx.farBlast(); camTo([-1.5, 1.7, 48], [0, 1.6, 60], 44, 3, ease.soft); follow = V(0, 0, 58); await wait(.8); await reveal(asChar(war.E[1].o, 2.1, .4), 'THE BEARS', 'They want everything to go down', '#ff4b3a', { dist: 6.4, side: .55, up: .4, ty: .2 });
  follow = V(3, 0, -4); z.setFace('smug'); shot([3.1, 1.2, -8.1], [2, 1.0, -10.5], 34); camTo([2.8, 1.2, -8.6], [2, 1.05, -10.5], 30, 2.6, ease.lin); await say('zek', 'I hate bears. Hold my tie.', { char: z });
  // suit up
  const key = K.lamp(s, 0xffefd0, 8, 3.8, 3, -8.6, 5);
  z.setFace('w'); z.pose('cheer'); z.root.rotation.y = .3; const zp = [2, 0, -10.5]; sfx.gunUp(); await wait(.35); const cut = [[[1.2, .35, -9.1], [2, .25, -10.5], 34], [[3.3, 1, -9.2], [2, .85, -10.5], 32], [[.6, 1.3, -9.4], [2, .95, -10.5], 36]]; for (let i = 0; i < 3; i++) { const [p, l, f] = cut[i]; shot(p, l, f); camTo([lerp(p[0], l[0], .16), p[1], lerp(p[2], l[2], .16)], l, f - 3, .75, ease.lin); if (i === 2) z.pose('stand'); sfx.dash(); await tween(.42, k => suit.on(i, k), ease.in); sfx.clamp(); shake(.05); FX.emit(V(zp[0], l[1], zp[2] + .4), { n: 12, color: [0x2ff0c8, 0xffffff], speed: 3, life: .35, size: .12 }); await wait(.3); }
  shot([2.6, 1.15, -8.5], [2, 1.25, -10.5], 36); camTo([2.5, 1.2, -8.8], [2, 1.2, -10.5], 34, 1, ease.lin); sfx.dash(); await tween(.5, suit.helmet, ease.in); suit.helmet(1); sfx.clamp(); await wait(.15); sfx.power(); FX.emit(V(2, 1.3, -10), { n: 26, color: [0x2ff0c8, 0xb8a4ff], speed: 4, life: .6, size: .14 }); z.pose('podium');
  await wait(.35);
  await camTo([1.65, .92, -6.86], [2, .97, -10.5], 39, .9, ease.soft);
  await reveal(z, 'THE HEDGE SUIT', 'Fully protected against losses', '#87964c', { dist: 3.62, side: .32, up: .04, ty: .165 });
  await wait(.42);
  s.remove(key);
  // all aboard
  follow = bull.root.position; shot([4.6, 2.2, 12.5], [9.2, 1.7, 3.8], 46); sfx.engine(); camTo([3.8, 1.8, 11], [9.2, 1.9, 3.8], 44, 2.2, ease.soft); await wait(1); await reveal(asChar(bull.root, 2.4, 1.2), 'THE BULL', 'Only goes up', '#e2ac3a', { dist: 6.8, side: -.55, up: .5, ty: .1 });
  z.pose('jump'); z.root.position.set(6, 0, -1); const seat = bull.hatch.getWorldPosition(V()).add(V(0, -.62, 0)), p0 = z.root.position.clone(); shot([3.2, 3.2, 9], [8.6, 2.6, 2.6], 46); sfx.dash(); await tween(.85, k => { z.root.position.lerpVectors(p0, seat, k); z.root.position.y += Math.sin(k * Math.PI) * 2.6; z.root.rotation.y = -.35 + k * TAU; }, ease.lin); bull.hatch.add(z.root); z.root.position.set(0, -.62, 0); z.root.rotation.set(0, 0, 0); z.pose('podium'); sfx.clamp(); shake(.08); S.forEach((o, i) => { o.root.position.set(-8.6 + i * 1.3, 0, 4.1); o.root.rotation.y = .5; o.pose('cheer'); o.setFace('happy'); }); camTo([5.2, 3.9, 6.6], [9.2, 3.5, 2.8], 38, 1.6, ease.soft); z.setFace('smug'); await say('zek', 'Buy the dip.', { char: z }); sfx.engine();
  war.setLive(true); const yaw0 = bull.root.rotation.y; war.mine.h = 0; const [cp, cl, cf] = war.view(); camTo(cp, cl, cf, 1.5, ease.soft); await tween(1.5, k => { bull.root.rotation.y = lerp(yaw0, 0, k); }, ease.inOut);
  const r = await war.play(); war.end(); G.stats.tank = r.k >= 12 ? `Beat 12 robot bears${r.trees ? `, ran over ${r.trees} palm tree${r.trees > 1 ? 's' : ''}` : ''}${r.razed ? `, flattened ${r.razed} other thing${r.razed > 1 ? 's' : ''}` : ''}` : r.k ? `Beat ${r.k} robot bears` : 'Helped a little';
  // late for the meeting
  cine(true); music('exec'); follow = bull.root.position; bull.root.position.set(4, 0, 12); bull.root.rotation.y = 0; bull.yaw = 0; bull.pitch = .04; war.clear(4, 14, 13); const pals = [[.2, 17.6], [-1.4, 16.6], [-.7, 19.2]]; S.forEach((o, i) => { o.root.position.set(pals[i][0], 0, pals[i][1]); o.root.rotation.y = Math.atan2(4 - pals[i][0], 14 - pals[i][1]); o.pose('cheer'); }); sfx.cheer(); shot([-3.4, 1.9, 21.5], [2.6, 2, 13.6], 48); camTo([-2.8, 2.1, 20.6], [2.8, 2.3, 13.6], 44, 3, ease.soft); await say('sarge', 'You saved the valley! Stay for dinner!', { char: sg });
  const eye = bull.hatch.getWorldPosition(V()); shot([eye.x - 1.3, eye.y + .7, eye.z + 3.1], [eye.x, eye.y + .45, eye.z], 38); z.pose('drink'); z.headX = .35; z.setFace('shock'); sfx.alarm(); camTo([eye.x - .8, eye.y + .6, eye.z + 2.2], [eye.x, eye.y + .5, eye.z], 34, .5, ease.expo); await say('zek', "Oh no. I'm almost late for my meeting.", { char: z, shout: true }); z.headX = 0;
  shot([-4.6, 2.6, 18.5], [4, 2.4, 14.4], 46); z.pose('jump'); sfx.dash(); s.attach(z.root); const q0 = z.root.position.clone(), mz = () => bull.P.localToWorld(V(0, 0, 3.2)), at = mz(); await tween(.8, k => { z.root.position.lerpVectors(q0, at, k); z.root.position.y += Math.sin(k * Math.PI) * 2.2; z.root.rotation.set(k * Math.PI, 0, 0); z.root.scale.setScalar(lerp(1, .62, k)); }, ease.lin); sfx.plug(); bull.P.add(z.root); z.pose('stand', true); z.root.rotation.set(Math.PI / 2, 0, 0); z.root.position.set(0, 0, 2.6); // feet first down the barrel, head out of the end
  z.setFace('w'); shot([1.6, 2.7, 19.4], [4, 2.45, 15.9], 38); camTo([2.2, 2.6, 18.8], [4, 2.45, 15.9], 34, 2.2, ease.lin); await say('zek', 'Sergeant. Aim for California.', { char: z }); S.forEach(o => { o.pose('rage'); o.setFace('shock'); }); shot([-7.5, 1.4, 20], [3.6, 3.6, 13.6], 52); sfx.gunUp(); await tween(1.3, k => { bull.pitch = lerp(.04, .82, k); }, ease.inOut); sfx.lock(); await wait(.75);
  s.attach(z.root); const a0 = z.root.position.clone(), dirv = V(0, Math.sin(.82), Math.cos(.82)); z.root.scale.setScalar(.62); z.pose('cheer', true); bull.fire(); sfx.cannon(); sfx.blast(1.2); shake(.6); const mp = bull.muzzle(); FX.boom(mp, 1.3); FX.emit(mp, { n: 26, color: [0xffffff, 0xd8cfbd], speed: 9, life: 1.4, size: 1.8, grow: 2.5, glow: false, alpha: .6, dir: dirv.clone().multiplyScalar(9) }); S.forEach(o => o.pose('crouch'));
  let on = true; const trail = onUpdate(() => { if (on) FX.emit(z.root.position, { n: 2, color: [0x2ff0c8, 0xb8a4ff, 0xffffff], speed: .8, life: 1.2, size: .8, grow: .4, spread: .3 }); }); const go = tween(3, k => { const d = k * 210; z.root.position.copy(a0).addScaledVector(dirv, d); z.root.position.y -= k * k * 34; z.root.rotation.set(Math.PI / 2 - .82 + k * .35, Math.sin(k * 30) * .25, 0); }, ease.lin); C.fn = null; z.setFace('happy'); await wait(.4); C.tok++; let ct = 0; const wind = onUpdate(dt => { ct += dt; if (ct < 1.75) for (let i = 0; i < 3; i++) FX.emit(z.root.position.clone().addScaledVector(dirv, 9).add(V(rand(-4, 4), rand(-4, 4), rand(-4, 4))), { n: 1, color: 0xffffff, speed: .1, life: .35, size: .16, dir: dirv.clone().multiplyScalar(-26) }); }); C.fn = () => { if (ct < 1.75) { C.pos.copy(z.root.position).addScaledVector(dirv, .9 + ct * .3).add(V(2.5, .1, .5)); C.look.copy(z.root.position).addScaledVector(dirv, .5); C.fov = 46; C.roll = Math.sin(ct * 3) * .12; shake(.03); } else { C.pos.set(-6.5, 1.7, 9); C.look.copy(z.root.position); C.fov = 15; C.roll = 0; } }; await go; wind(); on = false; trail(); z.root.visible = false; sfx.star(); const tw = sph(1, glow(0xffffff, 9), z.root.position.x, z.root.position.y, z.root.position.z, s); await tween(.55, k => { tw.scale.set(3.4 * Math.sin(k * Math.PI) + .01, .35 * Math.sin(k * Math.PI) + .01, .3); }, ease.lin); tw.visible = false; hint('Vietnam to Santa Clara, nonstop'); await wait(1.3); await fade(1, .5, '#fff'); hint('');
}
