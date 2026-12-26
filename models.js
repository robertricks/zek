// Procedural models. Characters face +Z, feet at y=0.
import { THREE, V, rand, TAU, damp, clamp, lerp, pick } from './core.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: 0, ...o });
export const glow = (color, i = 2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: i });
export const chrome = () => mat(0xdfe4ea, { metalness: 1, roughness: .16 });
export const M = (geo, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; };
export const box = (w, h, d, m, x, y, z, p) => M(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
export const rbox = (w, h, d, r, m, x, y, z, p) => M(new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z, p);
export const cyl = (r0, r1, h, m, x, y, z, p, seg = 24) => M(new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z, p);
export const sph = (r, m, x, y, z, p, sx = 1, sy = 1, sz = 1) => { const o = M(new THREE.SphereGeometry(r, 28, 20), m, x, y, z, p); o.scale.set(sx, sy, sz); return o; };
export const cap = (r, l, m, x, y, z, p) => M(new THREE.CapsuleGeometry(r, l, 6, 16), m, x, y, z, p);
export const grp = (x = 0, y = 0, z = 0, p) => { const g = new THREE.Group(); g.position.set(x, y, z); if (p) p.add(g); return g; };
export const tube = (pts, r, m, p, closed = false, seg = 40) => M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q)), closed), seg, r, 10, closed), m, 0, 0, 0, p);
export function tex(w, h, draw, { nearest = false, repeat } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (nearest) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.g = g; t.c = c; return t;
}
export const plane = (w, h, m, x, y, z, p) => M(new THREE.PlaneGeometry(w, h), m, x, y, z, p);
export function sign(text, { w = 2, h = .5, fg = '#fff', bg = null, font = 'Bungee', size = 90, em = 0, px = 1024 } = {}) {
  const t = tex(px, Math.round(px * h / w), (g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const L = text.split('\n'); let s = size; g.font = `${s}px ${font}`; const mw = Math.max(...L.map(l => g.measureText(l).width)); if (mw > W * .94) { s *= W * .94 / mw; g.font = `${s}px ${font}`; }
    L.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (L.length - 1) / 2) * s * 1.1));
  });
  const m = em ? new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: em, map: t, transparent: !bg, side: 2 }) : new THREE.MeshStandardMaterial({ map: t, transparent: !bg, roughness: .7, side: 2 });
  const o = plane(w, h, m, 0, 0, 0); o.castShadow = false; return o;
}
const noiseFill = (g, W, H, n, col, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = col(); g.fillRect(rand(W), rand(H), rand(1, s), rand(1, s)); } };
export const woodTex = (base = [104, 60, 30], rep) => tex(1024, 512, (g, W, H) => {
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 520; i++) { const y = rand(H), k = rand(-26, 26); g.strokeStyle = `rgba(${base[0] + k},${base[1] + k * .7},${base[2] + k * .5},.45)`; g.lineWidth = rand(.5, 3); g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 64) g.lineTo(x, y + Math.sin(x * .006 + y * .03) * 9); g.stroke(); }
  for (let i = 0; i < 5; i++) { const x = rand(W), y = rand(H); for (let r = 26; r > 2; r -= 4) { g.strokeStyle = `rgba(50,25,10,.35)`; g.beginPath(); g.ellipse(x, y, r * 1.9, r * .6, 0, 0, TAU); g.stroke(); } }
}, { repeat: rep });
export const plankTex = (rep = [4, 4], base = [122, 76, 42]) => tex(1024, 1024, (g, W, H) => {
  for (let r = 0; r < 8; r++) for (let c = -1; c < 3; c++) { const k = rand(-16, 16); g.fillStyle = `rgb(${base.map(b => b + k | 0)})`; const x = c * 420 + (r % 2) * 210, y = r * 128; g.fillRect(x, y, 420, 128); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(40,20,8,${rand(.04, .16)})`; g.fillRect(x, y + rand(128), 420, rand(1, 3)); } g.strokeStyle = 'rgba(20,10,4,.75)'; g.lineWidth = 3; g.strokeRect(x, y, 420, 128); }
}, { repeat: rep });
export const marbleTex = (rep = [3, 3], checker = true) => tex(1024, 1024, (g, W, H) => {
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const d = checker && (i + j) % 2; g.save(); g.beginPath(); g.rect(i * 512, j * 512, 512, 512); g.clip(); g.fillStyle = d ? '#2b2f33' : '#efeae0'; g.fillRect(i * 512, j * 512, 512, 512); for (let k = 0; k < 16; k++) { g.strokeStyle = d ? 'rgba(220,220,220,.13)' : 'rgba(120,110,100,.17)'; g.lineWidth = rand(1, 5); g.beginPath(); let x = i * 512 + rand(512), y = j * 512; g.moveTo(x, y); while (y < j * 512 + 512) { x += rand(-46, 46); y += rand(20, 60); g.lineTo(x, y); } g.stroke(); } g.restore(); }
}, { repeat: rep });

// ---------- faces ----------
const PX = 72;
function drawFace(g, e, style, blink) {
  g.clearRect(0, 0, PX, PX);
  const px = (x, y, w = 1, h = 1, c = '#0a0a0a') => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const oval = (cx, cy, rx, ry, c) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / ((rx + .5) * (rx + .5)) + (y * y) / ((ry + .5) * (ry + .5)) <= 1) px(cx + x, cy + y, 1, 1, c); };
  const line = (x0, y0, x1, y1, t = 2, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1; for (let i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, t, t, c); };
  const L = 20, R = 50, Y = 27, z = style.zek;
  const mood = e.replace('+', ''), talk = e.endsWith('+');
  // eyes
  for (const [i, x] of [L, R].entries()) {
    const s = i ? 1 : -1;
    if (blink && !['happy', 'dead', 'smug'].includes(mood)) { line(x - 5, Y + 2, x + 5, Y + 2, 2); continue; }
    if (mood === 'happy') { line(x - 6, Y + 4, x, Y - 3, 3); line(x, Y - 3, x + 6, Y + 4, 3); }
    else if (mood === 'dead') { line(x - 5, Y - 5, x + 5, Y + 5, 3); line(x + 5, Y - 5, x - 5, Y + 5, 3); }
    else if (mood === 'smug') { oval(x, Y + 2, 6, 5); px(x - 7, Y - 5, 15, 5, style.skin); line(x - 7, Y - 1, x + 7, Y - 1, 2); px(x + 1, Y + 2, 3, 3, '#fff'); }
    else if (mood === 'shock') { oval(x, Y, 8, 10, '#0a0a0a'); oval(x, Y, 6, 8, '#fff'); oval(x, Y, 2, 2); }
    else {
      oval(x, Y, z ? 6 : 4, z ? 10 : 6); // tall black avatar eyes with sparkles
      if (z) { oval(x + 2, Y - 4, 2, 3, '#fff'); px(x - 3, Y + 3, 2, 3, '#fff'); px(x - 1, Y + 6, 3, 1, '#cfcfcf'); }
      else { px(x, Y - 4, 3, 3, '#fff'); }
    }
    if (mood === 'rage' || mood === 'angry') line(x + s * 9, Y - 16, x - s * 5, Y - 9, 4, z ? '#0a0a0a' : style.brow);
    else if (mood === 'worry') line(x + s * 8, Y - 9, x - s * 4, Y - 14, 3, style.brow || '#0a0a0a');
    else if (!z) line(x - 5, Y - 11, x + 5, Y - 11, style.browT || 2, style.brow);
  }
  if (style.glasses) for (const x of [L, R]) { g.strokeStyle = style.glasses; g.lineWidth = 2; g.beginPath(); g.arc(x + .5, Y + .5, 10, 0, TAU); g.stroke(); line(L + 11, Y - 1, R - 11, Y - 1, 2, style.glasses); }
  // cheeks
  if (z || style.blush) for (const [i, x] of [12, 59].entries()) {
    if (z) { let ox, oy; for (let a = 0; a < 13; a += .22) { const r = .5 + a * .52, X = x + Math.cos(a * (i ? -1 : 1)) * r, Yy = Y + 21 + Math.sin(a) * r; if (ox !== undefined) line(ox, oy, X, Yy, 1, mood === 'rage' ? '#d61f1f' : '#e07a72'); ox = X; oy = Yy; } }
    else oval(x, Y + 18, 4, 2, 'rgba(230,110,100,.6)');
  }
  // mouth
  const m = Y + 20;
  if (talk) { oval(35, m + 6, 6, 5); oval(35, m + 9, 3, 2, '#e0605e'); }
  else if (mood === 'rage') { px(23, m, 25, 13); for (let i = 0; i < 5; i++) { px(24 + i * 5, m + 1, 4, 5, '#fff'); px(24 + i * 5, m + 7, 4, 5, '#fff'); } }
  else if (mood === 'shock') oval(35, m + 7, 5, 8);
  else if (mood === 'happy') { for (let y = 0; y < 11; y++) { const w = Math.round(Math.sqrt(1 - (y / 11) ** 2) * 12); px(36 - w, m + y, w * 2, 1); } oval(36, m + 8, 5, 2, '#e0605e'); }
  else if (mood === 'smug') { line(26, m + 5, 36, m + 8, 3); line(36, m + 8, 47, m - 1, 3); }
  else if (mood === 'sad' || mood === 'worry' || mood === 'dead') { line(26, m + 9, 31, m + 4, 3); line(31, m + 4, 40, m + 4, 3); line(40, m + 4, 45, m + 9, 3); }
  else if (mood === 'angry') line(27, m + 6, 44, m + 6, 3);
  else if (z) { line(23, m - 2, 29, m + 12, 3); line(29, m + 12, 35, m + 2, 3); line(35, m + 2, 41, m + 12, 3); line(41, m + 12, 47, m - 2, 3); } // the w
  else { line(27, m + 3, 32, m + 6, 2); line(32, m + 6, 39, m + 6, 2); line(39, m + 6, 44, m + 3, 2); }
}

const POSES = {
  stand: { aL: [0, 0, .16], aR: [0, 0, -.16], eL: -.25, eR: -.25, lL: 0, lR: 0, kL: 0, kR: 0 },
  sit: { aL: [-.75, 0, .12], aR: [-.75, 0, -.12], eL: -.85, eR: -.85, lL: -1.5, lR: -1.5, kL: 1.45, kR: 1.45 },
  ride: { aL: [-1.0, 0, -.1], aR: [-1.0, 0, .1], eL: -.35, eR: -.35, lL: 0, lR: 0, kL: .08, kR: .08 },
  phoneRide: { aL: [-1.0, 0, -.1], aR: [-.85, 0, .3], eL: -.35, eR: -1.35, lL: 0, lR: 0, kL: .05, kR: .05 },
  phone: { aL: [0, 0, .16], aR: [-.55, 0, -.75], eL: -.3, eR: -2.25, lL: 0, lR: 0, kL: 0, kR: 0 },
  rage: { aL: [-2.9, 0, .5], aR: [-2.9, 0, -.5], eL: -.35, eR: -.35, lL: 0, lR: 0, kL: 0, kR: 0 },
  jump: { aL: [-2.6, 0, .9], aR: [-2.6, 0, -.9], eL: -.2, eR: -.2, lL: -.7, lR: .4, kL: 1.1, kR: .8 },
  cheer: { aL: [-3.0, 0, .35], aR: [-3.0, 0, -.35], eL: 0, eR: 0, lL: 0, lR: 0, kL: 0, kR: 0 },
  hold: { aL: [-.9, 0, -.1], aR: [-.9, 0, .1], eL: -.8, eR: -.8, lL: 0, lR: 0, kL: 0, kR: 0 },
  drink: { aL: [0, 0, .16], aR: [-1.35, 0, .25], eL: -.3, eR: -1.9, lL: 0, lR: 0, kL: 0, kR: 0 },
  point: { aL: [0, 0, .5], aR: [-1.5, 0, 0], eL: -1.6, eR: 0, lL: 0, lR: 0, kL: 0, kR: 0 },
  throw: { aL: [0, 0, .3], aR: [-1.6, 0, -.1], eL: -.4, eR: -2.0, lL: -.15, lR: .2, kL: 0, kR: 0 },
  drive: { aL: [-1.25, 0, -.05], aR: [-1.25, 0, .05], eL: -.3, eR: -.3, lL: -1.4, lR: -1.4, kL: 1, kR: 1 },
  shrug: { aL: [-.4, 0, .9], aR: [-.4, 0, -.9], eL: -1.7, eR: -1.7, lL: 0, lR: 0, kL: 0, kR: 0 },
  crouch: { aL: [-1.1, 0, .1], aR: [-1.1, 0, -.1], eL: -.3, eR: -.3, lL: -1.2, lR: -1.2, kL: 1.9, kR: 1.9 },
};

function rig(o) {
  const { thigh, shin, torso, headR, sw, arm } = o, S = o.skinM, root = grp(), body = grp(0, 0, 0, root);
  const hip = thigh + shin + .07, sy = hip + torso * .86, c = { root, body, joints: {}, talking: false, walk: 0, t: rand(9), hipY: hip, poseName: 'stand', speed: 10 };
  c.pelvis = grp(0, hip, 0, body); c.torso = grp(0, 0, 0, c.pelvis);
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const a = grp(s * sw, sy - hip, 0, c.torso), e = grp(0, -arm, 0, a);
    cap(o.armR, arm * .72, o.sleeve, 0, -arm / 2, 0, a); cap(o.armR * .92, arm * .6, o.sleeve, 0, -arm * .42, 0, e);
    const h = grp(0, -arm * .98, 0, e); sph(o.armR * 1.25, S, 0, 0, 0, h); sph(o.armR * .5, S, -s * o.armR, .02, .03, h);
    c.joints['a' + k] = a; c.joints['e' + k] = e; c['hand' + k] = h;
    const l = grp(s * sw * .5, 0, 0, c.pelvis), n = grp(0, -thigh, 0, l);
    cap(o.legR, thigh * .7, o.pants, 0, -thigh / 2, 0, l); cap(o.legR * .88, shin * .6, o.pants, 0, -shin * .42, 0, n);
    const f = grp(0, -shin, 0, n); c['foot' + k] = f;
    if (o.bare) { sph(.1, o.footM, 0, .02, .07, f, .95, .62, 1.55); for (let i = 0; i < 5; i++) sph(i ? .032 : .046, o.footM, (i - 1.7) * .043 * -s + s * -.01, .03, .215 - Math.abs(i - 1) * .012, f); }
    else rbox(.17, .12, .32, .05, o.shoe, 0, 0, .06, f);
    c.joints['l' + k] = l; c.joints['k' + k] = n;
  }
  c.head = grp(0, hip + torso + headR * .84 - hip, 0, c.torso); c.headR = headR;
  // face
  const cv = document.createElement('canvas'); cv.width = cv.height = PX; const fg = cv.getContext('2d'), ft = new THREE.CanvasTexture(cv);
  ft.magFilter = THREE.NearestFilter; ft.minFilter = THREE.LinearFilter; ft.generateMipmaps = false; ft.colorSpace = THREE.SRGBColorSpace;
  c.faceMat = new THREE.MeshStandardMaterial({ map: ft, transparent: true, roughness: .75, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -2 });
  let shown = ''; c.expr = 'w';
  c.setFace = e => { c.expr = e; };
  const pose = { ...structuredClone(POSES.stand) };
  c.pose = (n, snap) => { c.poseName = n; if (snap) { const p = structuredClone(POSES[n]); Object.assign(pose, p); } };
  c.update = dt => {
    c.t += dt; const P = POSES[c.poseName], k = 1 - Math.exp(-c.speed * dt), J = c.joints, w = c.walk ? Math.sin(c.t * 10 * c.walk) * .6 : 0;
    for (const s of ['aL', 'aR']) for (let i = 0; i < 3; i++) pose[s][i] = lerp(pose[s][i], P[s][i], k);
    for (const s of ['eL', 'eR', 'lL', 'lR', 'kL', 'kR']) pose[s] = lerp(pose[s], P[s], k);
    const tk = c.talking ? Math.sin(c.t * 13) * .07 : 0;
    J.aL.rotation.set(pose.aL[0] - w + tk, pose.aL[1], pose.aL[2]); J.aR.rotation.set(pose.aR[0] + w - tk, pose.aR[1], pose.aR[2]);
    J.eL.rotation.x = pose.eL; J.eR.rotation.x = pose.eR; J.lL.rotation.x = pose.lL + w; J.lR.rotation.x = pose.lR - w;
    J.kL.rotation.x = pose.kL + Math.max(0, -w) * .9; J.kR.rotation.x = pose.kR + Math.max(0, w) * .9;
    c.torso.scale.y = 1 + Math.sin(c.t * 2.2) * .012; c.body.position.y = c.walk ? Math.abs(Math.cos(c.t * 10 * c.walk)) * .04 : 0;
    c.head.rotation.x = (c.headX || 0) + (c.talking ? Math.sin(c.t * 9) * .05 : Math.sin(c.t * 1.3) * .015); c.head.rotation.z = (c.headZ || 0) + (c.talking ? Math.sin(c.t * 5.3) * .045 : 0); c.head.rotation.y = c.headY || 0;
    const e = c.expr + (c.talking && Math.sin(c.t * 22) > 0 ? '+' : ''), b = (c.t % 3.7) < .11, id = e + b;
    if (id !== shown) { shown = id; drawFace(fg, e, o.face, b); ft.needsUpdate = true; }
  };
  c.facePatch = (rx, ry, rz, z) => { const f = M(new THREE.SphereGeometry(1, 40, 40, Math.PI / 2 - .98, 1.96, Math.PI / 2 - .92, 1.9), c.faceMat, 0, 0, z, c.head); f.scale.set(rx, ry, rz); f.castShadow = false; f.renderOrder = 2; return f; };
  c.hold = (o, h = 'R') => { c['hand' + h].add(o); return o; };
  return c;
}

// ---------- ZEK ----------
export function makeZek(outfit = 'suit') {
  const O = { suit: [0x23934f, 0x23934f], jiggly: [0xffa3c7, 0x2c3a5c], exec: [0x20242f, 0x20242f], chef: [0xf4f4f0, 0x23934f], exile: [0x5a4a38, 0x3a3128], dad: [0x8a6238, 0xb9a67e] }[outfit];
  const skin = mat(0xf3cfaa, { roughness: .62 }), hoodCol = outfit === 'jiggly' ? 0xffa3c7 : outfit === 'dad' ? 0x4d6b3c : 0x1f8f4b, hood = mat(hoodCol, { roughness: .42, side: 2 }), rim = mat(outfit === 'jiggly' ? 0xe77ba8 : outfit === 'dad' ? 0x2f4526 : 0x0f5e30, { roughness: .5 });
  const top = mat(O[0], { roughness: .7 });
  const c = rig({ thigh: .19, shin: .19, torso: .5, headR: .47, sw: .25, arm: .21, armR: .072, legR: .095, skinM: skin, sleeve: top, pants: mat(O[1], { roughness: .75 }), bare: outfit !== 'exec' && outfit !== 'dad', footM: mat(0xf8c873, { roughness: .55 }), shoe: mat(outfit === 'dad' ? 0xf2f2f0 : 0x0b0b0e, { roughness: outfit === 'dad' ? .6 : .15 }), face: { zek: true, skin: '#f3cfaa' } });
  const T = c.torso; const belly = sph(.27, top, 0, .22, 0, T, 1, 1.05, .88); c.belly = belly;
  if (outfit === 'suit' || outfit === 'chef') { const b = M(new THREE.TorusGeometry(.245, .03, 10, 30), mat(0x6b3a1a), 0, .1, 0, T); b.rotation.x = Math.PI / 2; b.scale.y = .9; rbox(.1, .08, .03, .012, mat(0xf0c040, { metalness: 1, roughness: .25 }), 0, .1, .235, T); }
  // gold ticker chain
  if (outfit !== 'exec' && outfit !== 'dad') { const ch = M(new THREE.TorusGeometry(.17, .017, 8, 30), mat(0xffcc33, { metalness: 1, roughness: .2 }), 0, .4, .07, T); ch.rotation.x = 1.1; cyl(.05, .05, .02, mat(0xffcc33, { metalness: 1, roughness: .2 }), 0, .3, .25, T).rotation.x = Math.PI / 2; }
  if (outfit === 'exec') { sph(.2, mat(0xf5f5f5), 0, .26, .055, T, .55, 1.1, 1); const t = M(new THREE.ConeGeometry(.05, .3, 4), mat(0xff6a1a), 0, .22, .245, T); t.rotation.x = .1; sph(.03, mat(0xff6a1a), 0, .39, .2, T); for (const s of [-1, 1]) { const lp = box(.07, .26, .02, mat(0x14171f), s * .085, .27, .215, T); lp.rotation.z = -s * .28; } }
  if (outfit === 'chef') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) sph(.018, mat(0x222222), s * .06, .14 + i * .09, .235, T);
  const H = c.head, r = c.headR;
  if (outfit === 'jiggly') { // round singing-balloon face on the hoodie front
    const t = tex(256, 256, g => {
      g.clearRect(0, 0, 256, 256); const e = (x, y, a, b, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
      for (const x of [70, 186]) { e(x, 120, 40, 44, '#fff'); e(x, 122, 32, 37, '#1ba6a0'); e(x, 126, 18, 22, '#0b3c46'); e(x + 10, 106, 11, 12, '#fff'); }
      g.strokeStyle = '#8a2a50'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(128, 168, 22, .3, Math.PI - .3); g.stroke();
      g.strokeStyle = '#e77ba8'; g.lineWidth = 15; g.beginPath(); for (let a = 0; a < 9; a += .2) g.lineTo(128 + Math.cos(a) * a * 3.4, 40 + Math.sin(a) * a * 3.4); g.stroke();
    });
    const f = M(new THREE.SphereGeometry(.276, 30, 30, Math.PI / 2 - .8, 1.6, Math.PI / 2 - .75, 1.5), mat(0xffffff, { map: t, transparent: true }), 0, .22, 0, T); f.scale.set(1, 1.05, .9); f.castShadow = false;
  }
  if (outfit === 'dad') { // cardigan, moustache, reading glasses, white sneakers
    const sh = mat(0xeef0ea); sph(.2, sh, 0, .33, .045, T, .5, .9, 1); for (const s of [-1, 1]) { const l = box(.085, .06, .02, sh, s * .06, .45, .2, T); l.rotation.set(-.5, 0, s * .5); } for (let i = 0; i < 3; i++) sph(.016, mat(0x3a2614), .02, .04 + i * .07, .19 + i * .024, T); const gy = mat(0xa9aaa6, { roughness: .95 }); for (const s of [-1, 1]) { const q = cap(.036, .11, gy, s * .075, -.075, .555, H); q.rotation.z = Math.PI / 2 - s * .32; const b = cap(.02, .09, gy, s * .175, .25, .47, H); b.rotation.z = Math.PI / 2 + s * .12; const gl = M(new THREE.TorusGeometry(.108, .011, 8, 30), mat(0x5a4326, { metalness: .5, roughness: .3 }), s * .172, .09, .525, H); gl.rotation.y = s * .32; } box(.13, .012, .012, mat(0x5a4326), 0, .1, .56, H);
  }
  // egg face in a peaked green hood
  sph(r * 1.08, hood, 0, 0, -r * .1, H);
  sph(1, skin, 0, 0, r * .2, H, r * .88, r * .985, r * .95);
  c.facePatch(r * .893, r * .998, r * .962, r * .2);
  const rp = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, s = Math.sin(a); rp.push([Math.cos(a) * r * .82, s * r * .97, r * (.63 - .26 * s * s)]); }
  tube(rp, r * .062, rim, H, true, 72);
  const peak = (h, rad, x, y, z, lx, lz, rz) => { const g = new THREE.ConeGeometry(rad, h, 26, 14, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + h / 2) / h; p.setX(i, p.getX(i) * (1 + Math.sin(t * Math.PI) * .25) + lx * t * t); p.setZ(i, p.getZ(i) * (1 + Math.sin(t * Math.PI) * .25) + lz * t * t); } g.computeVertexNormals(); const o = M(g, hood, x, y, z, H); o.rotation.z = rz; return o; };
  c.peak = peak(r * 1.25, r * .78, 0, r * 1.05, -r * .12, -r * .55, -r * .18, .06);
  peak(r * .85, r * .4, -r * .83, r * .62, -r * .16, -r * .1, 0, .62); peak(r * .85, r * .4, r * .83, r * .62, -r * .16, r * .1, 0, -.62);
  sph(r * .8, hood, 0, -r * .62, -r * .1, H, 1, .55, .9);
  if (outfit === 'chef') { const w = mat(0xffffff, { roughness: .9 }); c.peak.visible = false; cyl(.24, .23, .24, w, 0, r * 1.2, -.05, H); for (let i = 0; i < 7; i++) sph(.145, w, Math.cos(i / 7 * TAU) * .17, r * 1.53, -.05 + Math.sin(i / 7 * TAU) * .17, H); sph(.18, w, 0, r * 1.65, -.05, H); }
  c.shades = grp(0, r * .17, r * 1.2, H); const bk = mat(0x050507, { roughness: .08, metalness: .6 }); for (const s of [-1, 1]) rbox(.29, .25, .05, .06, bk, s * .165, 0, 0, c.shades); box(.09, .035, .04, bk, 0, .07, 0, c.shades); for (const s of [-1, 1]) { const a = box(.02, .03, .3, bk, s * .325, .07, -.12, c.shades); a.rotation.y = s * .25; } c.shades.visible = false;
  c.skin = skin; c.red = v => { skin.color.set(0xf3cfaa).lerp(new THREE.Color(0xf23a1c), v); };
  return c;
}

// ---------- everyone else ----------
export function makePerson(kind) {
  const P = {
    ben: { skin: 0xe9b48c, top: 0x17181c, pants: 0x34486b, shoe: 0xf0f0f0, brow: '#4a2a14', hair: 0x5c3519, browT: 2, glasses: '#15100c' },
    doc: { skin: 0xc48a5c, top: 0xe9edf0, pants: 0x2b2f38, shoe: 0x111111, brow: '#08080a', hair: 0x08080a, browT: 3 },
    plan: { skin: 0xd9a27a, top: 0x3f7d3a, pants: 0x4a3a2a, shoe: 0x3a2314, brow: '#3a2a20', hair: 0x4a3222, glasses: '#caa23a' },
    lisa: { skin: 0xf0c8a4, top: 0x17181d, pants: 0x17181d, shoe: 0x0a0a0a, brow: '#1a1412', hair: 0x191413, blush: true },
    earl: { skin: 0xd99a78, top: 0x3d3a34, pants: 0x283247, shoe: 0x3a2314, brow: '#7a7468', hair: 0x9a948a, browT: 4, wide: 1.35 },
    suit: { skin: pick([0xe9b48c, 0xb97f56, 0x8a5a3a, 0xf0c8a4]), top: 0x2b3140, pants: 0x2b3140, shoe: 0x0a0a0a, brow: '#2a1c12', hair: pick([0x2a1c12, 0x8a8a8a, 0x5a3a1c]) },
    jensen: { skin: 0xe6b98e, top: 0x0b0b0d, pants: 0x0e0e11, shoe: 0x0a0a0a, brow: '#6d6f73', hair: 0xb7babf, glasses: '#2a2c30' },
    pilot: { skin: 0xc98d62, top: 0xf4f4f4, pants: 0x14203a, shoe: 0x0a0a0a, brow: '#20140c', hair: 0x20140c },
  }[kind];
  const w = P.wide || 1, skin = mat(P.skin), top = mat(P.top, kind === 'lisa' ? { roughness: .38 } : kind === 'jensen' ? { roughness: .27, envMapIntensity: 2.4 } : {}), hair = mat(P.hair, { roughness: .9 });
  const c = rig({ thigh: .36, shin: .36, torso: .56, headR: .33, sw: .27 * w, arm: .29, armR: .075, legR: .1, skinM: skin, sleeve: top, pants: mat(P.pants), shoe: mat(P.shoe, { roughness: .4 }), face: { skin: '#' + P.skin.toString(16).padStart(6, '0'), brow: P.brow, browT: P.browT, glasses: P.glasses, blush: P.blush } });
  const T = c.torso, H = c.head, r = c.headR;
  M(new THREE.CapsuleGeometry(.23, .26, 8, 24), top, 0, .27, 0, T).scale.set(w * 1.05, 1, .74 * (P.wide || 1)); cyl(.08, .09, .14, skin, 0, .55, 0, T);
  sph(r, skin, 0, 0, 0, H, .95, 1.05, .95); c.facePatch(r * .965, r * 1.066, r * .967, 0);
  sph(.05, skin, 0, -.02, r * .97, H, .8, .8, 1); for (const s of [-1, 1]) sph(.06, skin, s * r * .95, 0, 0, H, .5, 1, .8);
  const cap2 = (sy, z, th = 1.35, tilt = -.35) => { const o = M(new THREE.SphereGeometry(r * 1.08, 30, 20, 0, TAU, 0, th), hair, 0, sy, z, H); o.rotation.x = tilt; return o; };
  // open-front shell that wraps the torso (vests, jackets)
  const shell = (prof, m, sx, sz, gap, z = 0) => { m.side = 2; const o = M(new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), 40, gap, TAU - gap * 2), m, 0, 0, z, T); o.scale.set(sx, 1, sz); return o; };
  if (kind === 'ben') {
    top.roughness = .92; cap2(.02, -.02, 1.5, -.45); for (let i = 0; i < 7; i++) { const q = sph(.1, hair, -.17 + i * .055, r * (.86 + Math.sin(i / 6 * Math.PI) * .12), .13 - Math.abs(i - 2) * .02, H, 1.5, .62, 1.35); q.rotation.set(-.2, 0, -.28); }
    M(new THREE.SphereGeometry(r * 1.025, 40, 14, 0, TAU, 2.1, Math.PI - 2.1), hair, 0, 0, .004, H).scale.set(.97, 1.06, .98);
    // black hoodie, hood down
    const hd = M(new THREE.TorusGeometry(.155, .062, 14, 30), top, 0, .53, -.03, T); hd.rotation.x = 1.2; hd.scale.set(1.1, 1, 1); sph(.18, top, 0, .46, -.17, T, 1.15, .8, .62); const st = mat(0xe8e8e8); for (const k of [-1, 1]) { cap(.0085, .15, st, k * .06, .36, .178, T); sph(.013, st, k * .06, .275, .182, T); } rbox(.3, .15, .05, .024, mat(0x101114, { roughness: .95 }), 0, .13, .162, T); cyl(.215, .205, .07, mat(0x101114, { roughness: 1 }), 0, -.02, 0, T).scale.set(1.08, 1, .8);
  }
  if (kind === 'doc') {
    hair.roughness = .42; sph(r * 1.03, hair, 0, .03, -.075, H, 1.03, 1.06, 1); // thick waves swept back from the forehead, long at the neck
    for (let i = -7; i <= 7; i++) { const lat = i / 7 * 1.2, side = Math.abs(i / 7), f0 = lerp(.8, .5, side ** 2), pts = []; for (let j = 0; j <= 16; j++) { const k = j / 16, p = lerp(f0, -2.05, k), L = lat + .07 * Math.sin(k * 7 + i * .9), R = r * (1.07 + .2 * Math.exp(-(((p - .5) / .5) ** 2)) * (1 - side * .55)) + .012 * Math.sin(k * 10 + i * 1.7); pts.push([R * Math.sin(L) * 1.02, R * Math.cos(L) * Math.cos(p) + .01, R * Math.cos(L) * Math.sin(p) * 1.02 - .02]); } tube(pts, .062, hair, H, false, 40); for (const q of [pts[0], pts[16]]) sph(.062, hair, ...q, H); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = .02 - i * .085; tube([[s * r * .9, .2, z + .03], [s * r * 1.1, .06, z], [s * r * 1.07, -.08, z - .03], [s * r * (.98 - i * .05), -.2 - i * .02, z - .05]], .058, hair, H, false, 20); sph(.058, hair, s * r * (.98 - i * .05), -.2 - i * .02, z - .05, H); }
    box(.2, .5, .03, mat(0x2f5b56), 0, .24, .175, T); const st = mat(0x1a1a1a); tube([[-.13, .5, .1], [-.13, .3, .21], [0, .18, .23], [.13, .3, .21], [.13, .5, .1]], .014, st, T); cyl(.045, .045, .03, chrome(), 0, .16, .235, T).rotation.x = Math.PI / 2;
    const coat = M(new THREE.CylinderGeometry(.25, .33, .55, 24, 1, true, .4, TAU - .8), mat(P.top, { side: 2 }), 0, -.12, 0, T); coat.scale.z = .85;
  }
  if (kind === 'plan') {
    cap2(.01, -.02, 1.55, -.45); const k = mat(0x12151f); cyl(.3, .32, .13, k, 0, .28, 0, H); box(.78, .03, .78, k, 0, .36, 0, H).rotation.y = .5; tube([[0, .38, 0], [.3, .38, .1], [.36, .16, .12]], .012, mat(0xffcf4a), H); cyl(.02, .035, .12, mat(0xffcf4a), .36, .1, .12, H);
    top.map = tex(256, 256, g => { g.fillStyle = '#3f7d3a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { g.save(); g.translate(rand(256), rand(256)); g.rotate(rand(TAU)); g.fillStyle = pick(['#6fbf55', '#2c5c2a', '#a7d86a']); g.beginPath(); g.ellipse(0, 0, 18, 7, 0, 0, TAU); g.fill(); g.strokeStyle = '#2c5c2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.stroke(); g.restore(); } }, { repeat: [2, 1] }); top.color.set(0xffffff); sph(.06, mat(0xd3262f), 0, .49, .19, T, 1.7, .8, .6);
    const sp = grp(0, .38, 0, H); cyl(.012, .016, .16, mat(0x4c9a3a), 0, .08, 0, sp, 8); for (const s of [-1, 1]) { const l = sph(.07, mat(0x63c24a, { roughness: .6 }), s * .07, .17, 0, sp, 1.2, .28, .7); l.rotation.z = s * .5; } const pt = potted(.62); pt.position.set(0, -.12, .06); c.hold(pt, 'L');
    const mu = mat(0x4a3222); for (const s of [-1, 1]) { const o = cap(.028, .1, mu, s * .065, -.12, r * .93, H); o.rotation.z = Math.PI / 2 + s * .35; }
  }
  if (kind === 'lisa') { cap2(.03, -.035, 1.62, -.62); for (const s of [-1, 1]) { sph(.15, hair, s * r * .86, -.03, -.08, H, .62, 1.45, 1.15); } const f = sph(.2, hair, .09, r * .82, r * .52, H, 1.35, .5, .7); f.rotation.z = -.4; sph(.12, mat(0xf4f4f4), 0, .42, .1, T, .8, 1.2, .8); for (const s of [-1, 1]) sph(.022, mat(0xffffff, { roughness: .1 }), s * r * .96, -.09, .03, H); rbox(.1, .05, .01, .005, mat(0xff6a1a), -.13, .4, .165, T); }
  if (kind === 'earl') {
    cap2(0, -.03, 1.45, -.5); for (let i = 0; i < 24; i++) { const a = -1.1 + i / 23 * 2.2; const b = cap(.045, rand(.1, .26), hair, Math.sin(a) * r * .8, -.27 - Math.cos(a) * .1, Math.cos(a) * r * .76, H); b.rotation.x = -.15; } const cw = mat(0x5a3a1e); cyl(.5, .5, .025, cw, 0, .2, 0, H); cyl(.2, .27, .24, cw, 0, .32, 0, H);
    // one-piece checked shirt that meets the jeans, a belt, and a leather vest hugging the belly
    const ck = tex(256, 256, g => { g.fillStyle = '#7d2b26'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(20,10,10,.5)'; for (let i = 0; i < 256; i += 64) { g.fillRect(i, 0, 28, 256); g.fillRect(0, i, 256, 28); } g.fillStyle = 'rgba(255,230,190,.35)'; for (let i = 46; i < 256; i += 64) { g.fillRect(i, 0, 4, 256); g.fillRect(0, i, 256, 4); } }, { repeat: [3, 2] }); top.map = ck; top.color.set(0xffffff);
    const P1 = [[.02, -.13], [.25, -.12], [.285, -.03], [.31, .08], [.308, .2], [.285, .33], [.24, .45], [.17, .54], [.09, .585]]; shell(P1, top, 1.2, 1.03, 0, .035); const vs = mat(0x4a2e1a, { roughness: .5 }); shell(P1.slice(2).map(([a, b]) => [a + .018, b]), vs, 1.2, 1.05, .42, .035); const bl = M(new THREE.TorusGeometry(.262, .03, 10, 40), mat(0x1d120a, { roughness: .4 }), 0, -.09, .035, T); bl.rotation.x = Math.PI / 2; bl.scale.set(1.2, 1.03, 1); rbox(.13, .09, .03, .014, mat(0xd9a932, { metalness: 1, roughness: .25 }), 0, -.09, .325, T);
    for (const s of [-1, 1]) sph(.125, top, s * .345, .44, .01, T, 1, .95, 1);
  }
  if (kind === 'jensen') { // silver hair and the leather jacket
    cap2(.02, -.03, 1.5, -.5); for (let i = 0; i < 6; i++) { const q = sph(.1, hair, -.16 + i * .062, r * (.88 + Math.sin(i / 5 * Math.PI) * .1), .12, H, 1.4, .6, 1.3); q.rotation.z = .3; } sph(.19, mat(0x050506, { roughness: 1 }), 0, .3, .055, T, .8, 1.35, .8); const lj = mat(0x0d0d10, { roughness: .25, envMapIntensity: 2.6 }); shell([[.24, -.1], [.255, .02], [.262, .2], [.258, .38], [.215, .5], [.13, .585]], lj, 1.06, .86, .3); for (const s of [-1, 1]) { const f = rbox(.1, .2, .025, .01, lj, s * .105, .44, .175, T); f.rotation.set(-.25, s * .35, s * .5); const zp = box(.008, .4, .008, chrome(), s * .083, .15, .215, T); zp.rotation.z = s * .04; const pk = box(.09, .008, .008, chrome(), s * .17, .1, .178, T); pk.rotation.z = s * .5; }
  }
  if (kind === 'suit') { cap2(.01, -.02, 1.4, -.4); sph(.12, mat(0xf4f4f4), 0, .38, .11, T, .8, 1.5, .7); box(.05, .24, .02, mat(pick([0x9a1b1b, 0x1b3f9a, 0x1f7a3f])), 0, .34, .195, T); }
  if (kind === 'pilot') { cap2(.01, -.02, 1.4, -.4); const n = mat(0x14203a); cyl(.38, .33, .1, n, 0, .28, 0, H); cyl(.35, .35, .07, n, 0, .2, 0, H); const v = cyl(.26, .26, .02, mat(0x050505, { roughness: .1 }), 0, .18, .2, H); v.rotation.x = .25; box(.05, .25, .02, n, 0, .34, .185, T); const g = mat(0x050507, { roughness: .1 }); for (const s of [-1, 1]) sph(.09, g, s * .11, .03, r * .92, H, 1.1, .8, .4); }
  return c;
}

export function potted(k = 1, kind = 0) { // a loved houseplant
  const g = grp(), pot = mat(pick([0xb8582e, 0xe9e0cf, 0x2f6f8a]), { roughness: .8 }), m = mat(pick([0x3f9a3a, 0x2f7a3a, 0x63b84a]), { roughness: .6, side: 2 }); cyl(.15, .11, .2, pot, 0, .1, 0, g); cyl(.165, .165, .04, pot, 0, .2, 0, g); cyl(.14, .14, .01, mat(0x2a1a10), 0, .215, 0, g); const hg = new THREE.SphereGeometry(1, 12, 8);
  if (kind === 1) { const b = cap(.09, .3, m, 0, .42, 0, g); for (const s of [-1, 1]) { const a = cap(.045, .1, m, s * .13, .42 + s * .05, 0, g); a.rotation.z = s * .9; } sph(.05, mat(0xff6fae), 0, .67, 0, g); }
  else for (let i = 0; i < 11; i++) { const a = i * 2.4, t = .35 + (i % 3) * .28, l = M(hg, m, Math.sin(a) * .16 * t * 1.6, .36 + (1 - t) * .28, Math.cos(a) * .16 * t * 1.6, g); l.scale.set(.05, .19, .02); l.rotation.set(0, a, 0); l.rotateX(t * 1.3); } g.scale.setScalar(k); return g;
}
export function makeTuna() {
  const root = grp(), c = { root, wag: 1, t: 0, happy: 0 }; const fur = mat(0xe0a765, { roughness: .95 }), wh = mat(0xfff3dd, { roughness: .95 }), dk = mat(0x8a5528, { roughness: .95 }), blk = mat(0x0c0a0a, { roughness: .2 });
  c.body = grp(0, .42, 0, root); const b = M(new THREE.CapsuleGeometry(.23, .42, 8, 24), fur, 0, 0, 0, c.body); b.rotation.x = Math.PI / 2; sph(.21, wh, 0, -.06, .22, c.body, 1, 1, 1);
  c.legs = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = grp(x * .14, -.08, z * .24, c.body); cap(.065, .18, z > 0 ? wh : fur, 0, -.14, 0, l); sph(.08, wh, 0, -.29, .035, l, 1, .6, 1.3); c.legs.push(l); }
  c.head = grp(0, .29, .43, c.body); sph(.25, fur, 0, 0, 0, c.head, 1, .95, .95); sph(.13, wh, 0, -.06, .2, c.head, 1.05, .78, 1.1); sph(.05, blk, 0, 0, .335, c.head, 1.2, .8, .8); sph(.09, wh, 0, .13, .16, c.head, .6, 1.3, .8);
  c.eyes = []; for (const s of [-1, 1]) { const e = sph(.043, blk, s * .105, .055, .205, c.head); c.eyes.push(e); sph(.013, glow(0xffffff, 1), s * .105 + .013, .072, .243, c.head); const er = sph(.1, dk, s * .235, .05, -.02, c.head, .42, 1.55, .9); er.rotation.z = s * .3; }
  c.tongue = rbox(.07, .02, .13, .01, mat(0xff7d8c), 0, -.145, .265, c.head); c.tongue.rotation.x = .55;
  c.tail = grp(0, .1, -.42, c.body); const tl = cap(.05, .22, fur, 0, .13, -.06, c.tail); tl.rotation.x = -.45; sph(.055, wh, 0, .26, -.115, c.tail);
  const col = M(new THREE.TorusGeometry(.2, .028, 10, 28), mat(0xd3262f), 0, .14, .33, c.body); col.rotation.x = .75; const tag = cyl(.065, .065, .015, mat(0xffcc33, { metalness: 1, roughness: .25 }), 0, -.02, .485, c.body); tag.rotation.x = Math.PI / 2 - .2;
  c.setFace = () => { }; c.update = dt => { c.t += dt; c.tail.rotation.z = Math.sin(c.t * (8 + c.happy * 16)) * (.35 + c.happy * .6) * c.wag; c.head.rotation.x = Math.sin(c.t * 2) * .04 + (c.headX || 0); c.head.rotation.z = Math.sin(c.t * 1.1) * .08 + (c.happy ? Math.sin(c.t * 9) * .1 * c.happy : 0) + (c.talking ? Math.sin(c.t * 20) * .06 : 0); c.tongue.position.y = -.145 + Math.sin(c.t * 10) * .008; c.body.position.y = .42 + Math.abs(Math.sin(c.t * 7)) * .05 * c.happy; if (c.walk) c.legs.forEach((l, i) => { l.rotation.x = Math.sin(c.t * 12 + (i % 3 ? Math.PI : 0)) * .6; }); else c.legs.forEach((l, i) => { l.rotation.x = i === 3 && c.happy > .75 ? Math.sin(c.t * 38) * .5 : 0; }); };
  return c;
}

// ---------- furniture & rig ----------
export function makeChair() { // sculpted white-frame ergonomic gaming chair, exposed spine and ribs
  const g = grp(), wh = mat(0xf1f1ee, { roughness: .35 }), bl = mat(0x3f7c93, { roughness: .8 }), bk = mat(0x141519, { roughness: .5 });
  g.seat = grp(0, .52, 0, g); const s = rbox(.66, .1, .62, .05, bl, 0, 0, .03, g.seat); s.rotation.x = -.04; rbox(.6, .07, .5, .03, wh, 0, -.08, 0, g.seat);
  const back = grp(0, .08, -.29, g.seat); back.rotation.x = -.13;
  for (let i = 0; i < 9; i++) { const w = .5 + Math.sin(i / 8 * Math.PI) * .12 - i * .006; const p = rbox(w, .125, .05, .024, bl, 0, .1 + i * .108, -Math.sin(i / 8 * Math.PI) * .05, back); p.rotation.x = (i - 4) * .035; }
  tube([[0, -.1, -.03], [0, .25, -.15], [0, .6, -.16], [0, .98, -.08]], .035, wh, back);
  for (let i = 0; i < 6; i++) { const y = .16 + i * .15; tube([[-.25, y + .02, -.045], [-.13, y - .02, -.12], [0, y, -.15], [.13, y - .02, -.12], [.25, y + .02, -.045]], .018, wh, back); for (const k of [-1, 1]) { rbox(.035, .09, .04, .012, wh, k * .15, y, -.1, back); } }
  rbox(.42, .16, .07, .034, bl, 0, 1.08, .0, back);
  for (const k of [-1, 1]) { tube([[k * .3, -.08, -.05], [k * .39, .08, -.08], [k * .39, .24, -.02]], .03, wh, g.seat); rbox(.11, .05, .36, .024, bk, k * .39, .27, .05, g.seat); }
  cyl(.035, .035, .3, bk, 0, .33, 0, g); cyl(.06, .07, .08, wh, 0, .18, 0, g);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; tube([[0, .17, 0], [Math.cos(a) * .2, .15, Math.sin(a) * .2], [Math.cos(a) * .4, .1, Math.sin(a) * .4]], .026, wh, g, false, 10); sph(.05, bk, Math.cos(a) * .4, .05, Math.sin(a) * .4, g, .7, 1, 1); }
  return g;
}
export function makePC() {
  const g = grp(), bk = mat(0x0d0f14, { metalness: .5, roughness: .4 }), W = .62, H = 1.12, D = 1.05; g.fans = [];
  box(W, .05, D, bk, 0, .03, 0, g); box(W, .05, D, bk, 0, H, 0, g); box(.04, H, D, bk, -W / 2 + .02, H / 2, 0, g); box(W, H, .04, bk, 0, H / 2, -D / 2, g); for (const z of [-1, 1]) box(.04, H, .04, bk, W / 2, H / 2, z * D / 2, g);
  const gl = new THREE.MeshPhysicalMaterial({ color: 0x9fb6d0, transparent: true, opacity: .1, roughness: .03, metalness: 0 }); for (const [w, d, x, z] of [[.015, D, W / 2, 0], [W, .015, 0, D / 2]]) { const o = box(w, H, d, gl, x, H / 2, z, g); o.castShadow = false; }
  box(.02, .92, .92, mat(0x14181c, { roughness: .4 }), -W / 2 + .06, .56, 0, g);
  const fan = (x, y, z, ry, c) => { const f = grp(x, y, z, g); f.rotation.y = ry; const t = M(new THREE.TorusGeometry(.125, .013, 8, 36), glow(c, 3), 0, 0, 0, f); t.castShadow = false; const b = grp(0, 0, 0, f); for (let i = 0; i < 7; i++) { const p = box(.045, .11, .008, mat(0x2a2f3a), 0, 0, 0, b); const a = i / 7 * TAU; p.position.set(Math.cos(a) * .06, Math.sin(a) * .06, 0); p.rotation.set(.5, 0, a + Math.PI / 2); } sph(.03, mat(0x111111), 0, 0, 0, f, 1, 1, .5); g.fans.push({ b, m: t.material }); };
  for (let i = 0; i < 3; i++) fan(0, .24 + i * .32, D / 2 - .05, 0, [0xff2ea6, 0x9b4dff, 0x27d8ff][i]); fan(.0, .9, -D / 2 + .06, 0, 0x27ff9c);
  const gpu = (y, label, col, fc) => { rbox(.34, .13, .76, .02, mat(0x20242b, { metalness: .8, roughness: .3 }), -.06, y, -.05, g); const s = sign(label, { w: .7, h: .115, fg: '#fff', bg: col, size: 120, em: 1.1 }); s.position.set(.12, y, -.05); s.rotation.y = Math.PI / 2; g.add(s); for (let i = 0; i < 3; i++) { const t = M(new THREE.TorusGeometry(.085, .008, 6, 28), glow(fc, 2.5), -.06, y - .07, -.29 + i * .24, g); t.rotation.x = Math.PI / 2; } };
  gpu(.56, 'NVIDIA GEFORCE RTX', '#3f7d00', 0x76ff03); gpu(.3, 'AMD RADEON', '#c41414', 0xff3a1a);
  const tm = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9, transparent: true, opacity: .8, roughness: .1 });
  tube([[-.15, .85, -.15], [.05, .88, -.12], [.12, .7, -.1], [.02, .62, -.1]], .017, tm(0x18e0ff), g); tube([[-.15, .78, .1], [.1, .8, .14], [.14, .52, .22], [0, .36, .24]], .017, tm(0xff2ea6), g);
  cyl(.07, .07, .24, tm(0x18e0ff), -.05, .87, .3, g); rbox(.05, .17, .17, .02, mat(0x222222, { metalness: 1, roughness: .2 }), -.2, .84, -.12, g); const o = cyl(.055, .055, .02, glow(0xff8a1f, 2.5), -.165, .84, -.12, g); o.rotation.z = Math.PI / 2; for (let i = 0; i < 4; i++) box(.05, .2, .015, glow([0xff2ea6, 0x9b4dff, 0x27d8ff, 0x27ff9c][i], 1.6), -.2, .84, .04 + i * .035, g);
  g.update = (dt, t) => g.fans.forEach((f, i) => { f.b.rotation.z += dt * 18; f.m.emissive.setHSL((t * .12 + i * .16) % 1, 1, .5); });
  return g;
}
export function makeMonitor(w, h, texture, curve = 0) {
  const g = grp(), bk = mat(0x0b0c10, { roughness: .35, metalness: .4 }); rbox(w + .05, h + .05, .05, .02, bk, 0, 0, -.03, g);
  g.screen = plane(w, h, new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: .95, roughness: .85 }), 0, 0, .002, g); g.screen.castShadow = false;
  box(.06, h * .8, .05, bk, 0, -h * .5, -.08, g); rbox(.5, .03, .28, .012, bk, 0, -h * .5 - h * .4 + .01, -.06, g); return g;
}
export function makeSegway() {
  const g = grp(), bk = mat(0x15171c, { roughness: .45 }), sv = mat(0xb9c0c8, { metalness: .9, roughness: .25 }); g.wheels = [];
  rbox(.52, .1, .42, .04, bk, 0, .25, 0, g); rbox(.46, .02, .36, .01, mat(0x2fbf6b), 0, .305, 0, g);
  for (const s of [-1, 1]) { const w = grp(s * .36, .24, 0, g); const t = M(new THREE.TorusGeometry(.19, .055, 12, 32), bk, 0, 0, 0, w); t.rotation.y = Math.PI / 2; const h = cyl(.15, .15, .05, sv, 0, 0, 0, w); h.rotation.z = Math.PI / 2; for (let i = 0; i < 5; i++) { const b = box(.06, .27, .03, bk, 0, 0, 0, w); b.rotation.x = i / 5 * Math.PI; } g.wheels.push(w); const f = rbox(.13, .03, .4, .014, mat(0x23934f, { roughness: .25 }), s * .36, .5, 0, g); }
  const st = grp(0, .28, .17, g); st.rotation.x = -.08; cyl(.025, .03, .85, sv, 0, .42, 0, st); const hb = cyl(.02, .02, .5, bk, 0, .85, 0, st); hb.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const q = cyl(.03, .03, .12, mat(0x23934f), s * .22, .85, 0, st); q.rotation.z = Math.PI / 2; } rbox(.12, .08, .04, .015, glow(0x2fffa0, 1.2), 0, .87, .01, st); const l = sph(.045, glow(0xffffff, 4), 0, .02, .24, g); l.position.y = .28;
  g.roll = d => g.wheels.forEach(w => { w.rotation.x += d / .24; }); return g;
}
export const phoneProp = () => { const g = grp(); rbox(.12, .22, .02, .012, mat(0x0a0a0c, { roughness: .2 }), 0, 0, 0, g); plane(.105, .2, glow(0x54ffa0, 1.1), 0, 0, .012, g); g.position.set(0, -.05, .06); g.rotation.x = -1.6; return g; };
export const canProp = (label = 'COLD\nONE') => { const g = grp(), t = tex(256, 128, (c) => { c.fillStyle = '#dfe8ee'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#1b6fc0'; c.fillRect(0, 30, 256, 68); c.fillStyle = '#fff'; c.font = '30px Bungee'; c.textAlign = 'center'; c.fillText('COLD', 64, 62); c.fillText('ONE', 64, 90); c.fillText('COLD', 192, 62); c.fillText('ONE', 192, 90); }); M(new THREE.CylinderGeometry(.055, .055, .19, 28), mat(0xffffff, { map: t, metalness: .55, roughness: .28 }), 0, 0, 0, g).rotation.y = -Math.PI / 2; cyl(.045, .055, .02, chrome(), 0, .105, 0, g); cyl(.055, .045, .02, chrome(), 0, -.105, 0, g); return g; };

// ---------- vehicles ----------
const mono = P => { // smooth monotone curve through [x, y] keys
  const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => { x = clamp(x, P[0][0], P[n - 1][0]); let i = 0; while (i < n - 2 && x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * P[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * P[i + 1][1] + (b - a) * h * m[i + 1]; };
};
export function makeVolvo(color = 0x27466b) { // big three-row Swedish SUV
  const g = grp(), paint = new THREE.MeshPhysicalMaterial({ color, metalness: .62, roughness: .3, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 2.3, side: 2 }), glass = new THREE.MeshPhysicalMaterial({ color: 0x05080c, metalness: .3, roughness: .05, clearcoat: 1, envMapIntensity: 2.2, side: 2 }), bk = mat(0x08090b, { roughness: .35, side: 2 }), cr = chrome(); cr.envMapIntensity = 2; cr.side = 2; const line = mat(0x04060a, { roughness: .8 });
  const Zr = -2.46, Zf = 2.47, WY = .385, WZ = 1.47, WR = .45, E = .28;
  const HW = mono([[-2.46, .8], [-2.42, .875], [-2.3, .925], [-2, .96], [-1.4, .985], [0, .985], [1.4, .985], [1.9, .965], [2.2, .92], [2.36, .865], [2.44, .8], [2.47, .75]]);
  const TOP = mono([[-2.46, 1.04], [-2.42, 1.1], [-2.3, 1.15], [-1, 1.155], [.6, 1.145], [.95, 1.14], [1.4, 1.125], [2, 1.085], [2.3, 1.035], [2.42, .985], [2.47, .945]]), /* sills */ BOT = mono([[-2.46, .42], [-2.35, .36], [-2, .32], [0, .28], [1.8, .28], [2.3, .25], [2.47, .3]]);
  const kx = y => 1 - .3 * Math.max(0, .42 - y) - .018 * Math.exp(-(((y - .62) / .13) ** 2)) + .008 * Math.exp(-(((y - .98) / .05) ** 2));
  const secX = (z, y) => { const a = TOP(z), b = BOT(z), t = Math.min(1, Math.abs((y - (a + b) / 2) / ((a - b) / 2))); return HW(z) * Math.pow(1 - Math.pow(t, 2 / E), E / 2) * kx(y); };
  const hoodY = (z, x) => { const a = TOP(z), b = BOT(z), t = Math.min(.999, Math.abs(x) / HW(z)); return (a + b) / 2 + (a - b) / 2 * Math.pow(1 - Math.pow(t, 2 / E), E / 2) + .03 * (1 - t * t) * clamp((z - .9) * 2, 0, 1); };
  const resample = (P, n) => { const L = [0]; for (let i = 1; i < P.length; i++) L[i] = L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const o = []; let j = 1; for (let i = 0; i <= n; i++) { const l = L[L.length - 1] * i / n; while (j < P.length - 1 && L[j] < l) j++; const t = (l - L[j - 1]) / (L[j] - L[j - 1] || 1); o.push([lerp(P[j - 1][0], P[j][0], t), lerp(P[j - 1][1], P[j][1], t)]); } return o; };
  const mesh = (pos, idx, m) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); return M(q, m, 0, 0, 0, g); };
  const loft = (zs, sec, n, m, caps) => { const pos = [], idx = [], N = n + 1; for (const z of zs) for (const [x, y] of resample(sec(z), n)) { let X = x; if (Math.abs(x) > .55 && caps) for (const w of [WZ, -WZ]) if (Math.hypot(z - w, y - WY) < WR - .06) X = Math.sign(x) * .57; pos.push(X, y, z); } for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * N + i, b = a + N; idx.push(a, a + 1, b, a + 1, b + 1, b); } if (caps) for (const j of [0, zs.length - 1]) { const c = pos.length / 3; for (let i = 0; i <= n; i++) { const q = (j * N + i) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); } const m0 = pos.length / 3; pos.push(0, .65, zs[j]); for (let i = 0; i < n; i++) j ? idx.push(m0, c + i, c + i + 1) : idx.push(m0, c + i + 1, c + i); } return mesh(pos, idx, m); };
  const skin = (f, nu, nv, m) => { const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const o = mesh(pos, idx, m); o.castShadow = false; return o; };
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  // lower body
  loft([...range(Zr, -2.3, 10), ...range(-2.27, 2.27, 150), ...range(2.3, Zf, 12)], z => { const a = TOP(z), b = BOT(z), P = []; for (let i = 0; i <= 360; i++) { const q = i / 360 * TAU, c = Math.cos(q), s = Math.sin(q), y = (a + b) / 2 + (a - b) / 2 * Math.sign(s) * Math.pow(Math.abs(s), E), x = Math.sign(c) * Math.pow(Math.abs(c), E) * HW(z) * kx(y); P.push([x, y + (s > 0 ? .03 * (1 - Math.min(1, Math.abs(x) / HW(z)) ** 2) * clamp((z - .9) * 2, 0, 1) * Math.pow(s, .3) : 0)]); } return P; }, 110, paint, true);
  box(1.12, .3, 4.5, bk, 0, .44, 0, g);
  // cabin
  const GT = mono([[-2.36, 1.16], [-2.3, 1.36], [-2.2, 1.55], [-2.08, 1.67], [-1.8, 1.735], [-1, 1.775], [-.4, 1.785], [.05, 1.765], [.3, 1.7], [.65, 1.46], [1.02, 1.16]]), GW = mono([[-2.36, .77], [-2.2, .835], [-1.8, .88], [-.5, .892], [.4, .875], [1.02, .81]]), B0 = 1.08, EG = .28, tap = y => 1 - .2 * (y - 1.1) / .68;
  const gx = (z, y) => { const t = clamp((y - B0) / (GT(z) - B0), 0, 1); return GW(z) * tap(y) * Math.pow(1 - Math.pow(t, 2 / EG), EG / 2); }, gy = (z, x) => { let y = GT(z); for (let i = 0; i < 5; i++) { const r = Math.min(.999, Math.abs(x) / (GW(z) * tap(y))); y = B0 + (GT(z) - B0) * Math.pow(1 - Math.pow(r, 2 / EG), EG / 2); } return y; };
  loft([...range(-2.36, -2, 22), ...range(-1.95, .95, 50), 1.02], z => { const P = []; for (let i = 0; i <= 240; i++) { const q = i / 240 * Math.PI, c = Math.cos(q), y = B0 + (GT(z) - B0) * Math.pow(Math.sin(q), EG); P.push([Math.sign(c) * Math.pow(Math.abs(c), EG) * GW(z) * tap(y), y]); } return P; }, 60, paint);
  skin((u, v) => { const z = lerp(.99, .235, v), x = (u * 2 - 1) * lerp(.735, .635, v); return [x, gy(z, x) + .004, z + .006]; }, 24, 24, bk); skin((u, v) => { const z = lerp(.955, .285, v), x = (u * 2 - 1) * lerp(.7, .605, v); return [x, gy(z, x) + .01, z + .01]; }, 24, 24, glass);
  skin((u, v) => { const z = lerp(-2.335, -2.13, v), x = (u * 2 - 1) * lerp(.63, .57, v); return [x, gy(z, x) + .004, z - .012]; }, 20, 20, glass); skin((u, v) => { const z = lerp(-1.55, .08, v), x = (u * 2 - 1) * .52; return [x, gy(z, x) + .006, z]; }, 12, 16, glass);
  const Yt = z => Math.min(1.675, GT(z) - .085) - 1.1 * Math.max(0, -1.72 - z) ** 1.6, Yb = z => 1.165 + .25 * Math.max(0, -1.6 - z) ** 1.4, z0 = -2.0, z1 = .845;
  // curved strips that follow the nose and tail corners: l is the distance from the centre line
  const path = (y, end, cab) => { const P = [[0, 0]]; if (!cab) { const a = end > 0 ? Zf : Zr; P[0] = [0, a]; for (let i = 0; i <= 90; i++) { const z = a - end * i * .012; P.push([secX(z, y), z]); } } else { let zr = -2.36; while (GT(zr) < y && zr < -1.8) zr += .002; P[0] = [0, zr]; for (let i = 0; i <= 90; i++) { const z = zr + .0006 * i * i; P.push([gx(z, y), z]); } } return P; };
  const along = (P, l, off) => { for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l <= d || i === P.length - 1) { const t = d ? l / d : 0, dx = (P[i][0] - P[i - 1][0]) / (d || 1), dz = (P[i][1] - P[i - 1][1]) / (d || 1), e = P[0][1] > 0 ? 1 : -1; return [lerp(P[i - 1][0], P[i][0], t) - dz * e * off, lerp(P[i - 1][1], P[i][1], t) + dx * e * off]; } l -= d; } };
  const strip = (s, end, l0, l1, yA, yB, off, m, nu = 22, nv = 4, cab = false) => skin((u, v) => { const f = q => typeof q === 'function' ? q(u, v) : q, y = lerp(f(yA), f(yB), v), l = lerp(f(l0), f(l1), u), [x, z] = along(path(y, end, cab), l, off); return [s * x, y, z]; }, nu, nv, m);
  g.lamps = glow(0xf4f9ff, 3); g.tails = glow(0xff1422, 2.6); g.lamps.side = g.tails.side = 2; const lens = new THREE.MeshPhysicalMaterial({ color: 0x42040a, roughness: .08, metalness: .2, clearcoat: 1, envMapIntensity: 1.6, side: 2 });
  for (const s of [-1, 1]) {
    // side glass, pillars, chrome surround
    skin((u, v) => { const z = lerp(z0, z1, u), y = lerp(Yb(z), Math.max(Yb(z) + .002, Yt(z)), v); return [s * (gx(z, y) + .005), y, z]; }, 60, 10, glass); for (const [a, b] of [[-.52, -.4], [-1.36, -1.28]]) skin((u, v) => { const z = lerp(a, b, u) - v * .03, y = lerp(Yb(z), Yt(z), v); return [s * (gx(z, y) + .009), y, z]; }, 2, 10, bk);
    const lp = []; for (let i = 0; i <= 26; i++) { const z = lerp(z1, z0, i / 26); lp.push([s * (gx(z, Yb(z)) + .008), Yb(z) - .004, z]); } for (let i = 0; i <= 30; i++) { const z = lerp(z0, z1 - .02, i / 30), y = Math.max(Yb(z) + .01, Yt(z)); lp.push([s * (gx(z, y) + .008), y + .004, z]); } tube(lp, .0105, cr, g, true, 180);
    const rl = []; for (let i = 0; i <= 14; i++) { const k = i / 14, z = lerp(.12, -1.98, k), x = lerp(.6, .57, k); rl.push([s * x, gy(z, x) + (i === 0 || i === 14 ? .0 : .055), z]); } tube(rl, .016, cr, g, false, 70);
    // doors, handles, trims
    const seam = pts => tube(pts.map(([z, y]) => [s * (secX(z, y) + .008), y, z]), .0075, line, g, false, 30); seam([[.74, 1.1], [.78, .9], [.8, .6], [.74, .37]]); seam([[-.46, 1.12], [-.46, .8], [-.46, .37]]); seam([[-1.36, 1.12], [-1.3, .98], [-1.12, .86], [-.98, .6], [-.95, .37]]); tube(range(.98, 2.36, 10).map(z => [s * lerp(.74, .66, (z - .98) / 1.4), hoodY(z, .7) + .001, z]), .005, line, g, false, 30);
    for (const z of [-.24, -1.1]) { rbox(.02, .06, .19, .009, line, s * (secX(z, .99) - .002), .985, z, g); rbox(.028, .03, .2, .012, paint, s * (secX(z, .99) + .018), .995, z, g); }
    skin((u, v) => { const z = lerp(.62, -.93, u), y = lerp(.45, .492, v); return [s * (secX(z, y) + .012), y, z]; }, 20, 2, cr); skin((u, v) => { const z = lerp(.98, -.98, u), y = lerp(.285, .375, v); return [s * (secX(z, y) + .008), y, z]; }, 20, 3, bk);
    const mr = rbox(.235, .155, .13, .055, paint, s * 1.085, 1.225, .66, g); mr.rotation.y = s * .18; rbox(.195, .12, .02, .008, cr, s * 1.075, 1.225, .596, g).rotation.y = s * .18; rbox(.14, .016, .02, .006, g.lamps, s * 1.12, 1.195, .722, g).rotation.y = s * .25; const am = box(.17, .035, .06, bk, s * .96, 1.155, .68, g); am.rotation.z = s * .25;
    // flared arches and dark wells
    for (const w of [WZ, -WZ]) { skin((u, v) => { const a = lerp(-.2, Math.PI + .2, u), r = lerp(WR - .065, WR + .062, v), z = w + Math.cos(a) * r, y = Math.max(.27, WY + Math.sin(a) * r); return [s * (secX(z, Math.min(y, 1.0)) + .004 + .018 * Math.sin(Math.min(1, v * 1.5) * Math.PI * .72 + .5)), y, z]; }, 48, 6, paint); const wl = M(new THREE.CylinderGeometry(WR - .015, WR - .015, .42, 40, 1, true, -.15, Math.PI + .3), new THREE.MeshBasicMaterial({ color: 0x030304, side: 1 }), s * .765, WY, w, g); wl.rotation.z = Math.PI / 2; const bkp = M(new THREE.CircleGeometry(WR, 32, -.15, Math.PI + .3), new THREE.MeshBasicMaterial({ color: 0x030304, side: 2 }), s * .575, WY, w, g); bkp.rotation.y = Math.PI / 2; }
    // Thor's hammer headlights: slim black lens, one white bar, one hammer head
    strip(s, 1, .51, 1.17, u => .846 - .05 * Math.sin(Math.min(1, u * 1.35) * Math.PI / 2) + .03 * u * u, u => .892 + .06 * u, .007, glass, 34, 6); strip(s, 1, .525, .985, u => .871 + .016 * u, u => .889 + .018 * u, .016, g.lamps, 26, 2); strip(s, 1, (u, v) => .975 + v * .045, (u, v) => 1.0 + v * .045, .822, .942, .017, g.lamps, 3, 8); strip(s, 1, 1.0, 1.075, .895, .912, .016, g.lamps, 5, 2); for (const l of [.75, .84, .925]) { const [x, z] = along(path(.838, 1), l, .008); sph(.016, mat(0x8fa0b0, { metalness: 1, roughness: .08 }), s * x, .838, z, g, 1.2, .8, .5); }
    // air curtains
    strip(s, 1, .8, .925, .43, .7, .006, bk, 8, 8); for (let i = 0; i < 7; i++) strip(s, 1, .805, .905, .45 + i * .035, .462 + i * .035, .014, mat(0x2a3038, { roughness: .3, metalness: .7, side: 2 }), 6, 1); strip(s, 1, .925, .942, .43, .7, .015, cr, 2, 8);
    // tail lights: tall blades up the pillar with a hook across the tailgate
    const lc = y => { const P = path(y, -1, true); return P[34][0] + .03; }; strip(s, -1, (u, v) => lc(lerp(1.13, 1.64, v)) - .075, (u, v) => lc(lerp(1.13, 1.64, v)) + .055, 1.13, 1.64, .012, lens, 10, 20, true); strip(s, -1, (u, v) => lc(lerp(1.13, 1.62, v)) - .03, (u, v) => lc(lerp(1.13, 1.62, v)) + .012, 1.13, 1.62, .018, g.tails, 4, 20, true);
    strip(s, -1, (u, v) => .64 + .06 * v, 1.0, .86, 1.13, .01, lens, 24, 8); strip(s, -1, .8, .845, .89, 1.13, .017, g.tails, 3, 8); strip(s, -1, .665, .845, .872, .9, .017, g.tails, 8, 2); strip(s, -1, .845, .97, .985, 1.008, .017, g.tails, 8, 2);
    strip(s, -1, .5, .8, .5, .522, .01, lens, 8, 1); rbox(.2, .05, .06, .02, cr, s * .56, .4, -2.45, g);
  }
  // nose
  const GTx = tex(1024, 360, (c, W, H) => { const tz = o => { c.beginPath(); c.moveTo(34 + o, 18 + o); c.lineTo(W - 34 - o, 18 + o); c.quadraticCurveTo(W - 8 - o, 20 + o, W - 14 - o, 60); c.lineTo(W - 70 - o, H - 50); c.quadraticCurveTo(W - 82 - o, H - 14 - o, W - 128 - o, H - 14 - o); c.lineTo(128 + o, H - 14 - o); c.quadraticCurveTo(82 + o, H - 14 - o, 70 + o, H - 50); c.lineTo(14 + o, 60); c.quadraticCurveTo(8 + o, 20 + o, 34 + o, 18 + o); c.closePath(); }; tz(0); c.fillStyle = '#04050a'; c.fill(); c.save(); tz(8); c.clip(); for (const k of [-1, 1]) { c.save(); c.beginPath(); c.rect(k < 0 ? 0 : W / 2, 0, W / 2, H); c.clip(); for (let i = -14; i < 34; i++) { const x = W / 2 + k * (i * 34 - 120); c.beginPath(); c.moveTo(x, H); c.lineTo(x + k * 250, 0); c.lineWidth = 13; c.strokeStyle = '#1b2027'; c.stroke(); c.beginPath(); c.moveTo(x - 4, H); c.lineTo(x - 4 + k * 250, 0); c.lineWidth = 4; c.strokeStyle = '#8a95a3'; c.stroke(); } c.restore(); } const sh = c.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(.3, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(0, 0, W, H); c.restore(); tz(3); c.lineWidth = 8; c.strokeStyle = '#aab4c0'; c.stroke(); });
  const gr = plane(1.05, .42, mat(0xffffff, { map: GTx, transparent: true, metalness: .55, roughness: .32 }), 0, .742, 2.484, g); gr.castShadow = false; const bd = cyl(.083, .083, .018, bk, 0, .74, 2.492, g, 40); bd.rotation.x = Math.PI / 2; M(new THREE.TorusGeometry(.079, .0095, 12, 44), cr, 0, .74, 2.502, g); const vt = sign('VOLVO', { w: .13, h: .034, bg: '#0a0c12', size: 220 }); vt.position.set(0, .74, 2.504); g.add(vt); const ar = box(.05, .012, .01, cr, .078, .818, 2.5, g); ar.rotation.z = .8;
  strip(1, 1, 0, .66, .335, .425, .006, bk, 10, 2); strip(-1, 1, 0, .66, .335, .425, .006, bk, 10, 2); for (const s of [-1, 1]) { strip(s, 1, 0, .95, u => .3 + .05 * Math.max(0, u - .6), u => .32 + .05 * Math.max(0, u - .6), .012, cr, 20, 1); for (let i = 0; i < 2; i++) strip(s, 1, 0, .64, .36 + i * .03, .366 + i * .03, .009, mat(0x30363e, { metalness: .6, side: 2 }), 10, 1); }
  const plate = (y, z, r) => { const p = grp(0, y, z, g); p.rotation.y = r; rbox(.5, .115, .012, .006, bk, 0, 0, -.004, p); const t = sign('ZEK 10T', { w: .43, h: .1, fg: '#15171c', bg: '#f4f5f7', size: 190 }); t.position.set(.025, 0, .004); p.add(t); const e = sign('S', { w: .045, h: .1, bg: '#1746b0', size: 700, px: 256 }); e.position.set(-.212, 0, .004); p.add(e); }; plate(.478, 2.492, 0); plate(.7, -2.478, Math.PI);
  // tail
  const vl = sign('V O L V O', { w: .56, h: .08, fg: '#e3e9ef', size: 150 }); vl.position.set(0, .95, -2.474); vl.rotation.y = Math.PI; g.add(vl); strip(1, -1, 0, .62, .79, .8, .008, line, 6, 1); strip(-1, -1, 0, .62, .79, .8, .008, line, 6, 1); rbox(1.2, .1, .05, .02, bk, 0, .47, -2.45, g); const wp = box(.42, .012, .02, bk, .12, 1.3, -2.37, g); wp.rotation.z = -.05;
  // wheels: dark alloy with bright cut faces
  g.wheels = []; const ty = mat(0x0b0b0d, { roughness: .85 }), dk = mat(0x14161a, { metalness: .8, roughness: .35 }), cut = mat(0xd4dae0, { metalness: 1, roughness: .2 }), tp = [[.295, -.115], [.335, -.128], [.372, -.12], [.385, -.09], [.385, .09], [.372, .12], [.335, .128], [.295, .115]].map(q => new THREE.Vector2(...q)); cut.envMapIntensity = 1.8;
  for (const s of [-1, 1]) for (const z of [WZ, -WZ]) { const w = grp(s * .86, WY, z, g), T = M(new THREE.LatheGeometry(tp, 56), ty, 0, 0, 0, w); T.rotation.z = Math.PI / 2; const bar = cyl(.278, .278, .19, dk, 0, 0, 0, w, 48); bar.rotation.z = Math.PI / 2; bar.geometry = new THREE.CylinderGeometry(.297, .297, .2, 48, 1, true); dk.side = 2; const dc = cyl(.2, .2, .02, mat(0x5a6068, { metalness: 1, roughness: .4 }), s * -.01, 0, 0, w, 40); dc.rotation.z = Math.PI / 2; rbox(.05, .16, .09, .02, mat(0x20242a), s * .01, .13, .1, w); const lp = M(new THREE.TorusGeometry(.296, .009, 10, 60), cut, s * .108, 0, 0, w); lp.rotation.y = Math.PI / 2;
    for (let i = 0; i < 5; i++) for (const [o, l, wd, m, x] of [[-.36, .25, .044, dk, .086], [.36, .25, .044, dk, .086], [-.36, .25, .021, cut, .1], [.36, .25, .021, cut, .1], [-.12, .25, .013, cut, .094], [.12, .25, .013, cut, .094], [.84, .25, .014, cut, .092], [-.84, .25, .014, cut, .092]]) { const a = i / 5 * TAU, p = grp(0, 0, 0, w); p.rotation.x = a + o * .55; const b = box(.02, l, wd, m, s * x, .045 + l / 2, 0, p); b.rotation.x = o * .28; } cyl(.05, .05, .03, dk, s * .096, 0, 0, w).rotation.z = Math.PI / 2; const hc = M(new THREE.TorusGeometry(.034, .005, 8, 24), cut, s * .112, 0, 0, w); hc.rotation.y = Math.PI / 2; g.wheels.push(w); }
  g.roll = d => g.wheels.forEach(w => { w.rotation.x += d / .385; }); g.paint = paint; return g;
}
export function makeCar(color) { const g = grp(), p = mat(color, { roughness: .3, metalness: .4 }), gl = mat(0x0a0f16, { roughness: .1 }); rbox(1.8, .62, 4.2, .2, p, 0, .62, 0, g); rbox(1.5, .55, 2.1, .22, gl, 0, 1.12, -.2, g); for (const s of [-1, 1]) { for (const z of [1.3, -1.3]) { const w = cyl(.34, .34, .24, mat(0x0c0c0e), s * .82, .34, z, g); w.rotation.z = Math.PI / 2; } box(.3, .12, .05, glow(0xff1525, 2.5), s * .65, .75, -2.1, g); box(.3, .12, .05, glow(0xfff2cc, 2.5), s * .65, .68, 2.1, g); } return g; }
export function makeJet() {
  const g = grp(), wh = new THREE.MeshPhysicalMaterial({ color: 0xf6f7f9, roughness: .22, metalness: .25, clearcoat: 1 }), gr = new THREE.MeshPhysicalMaterial({ color: 0x178a48, roughness: .25, metalness: .4, clearcoat: 1 }), gl = mat(0x070b12, { roughness: .06, metalness: .4 });
  const pts = [[0, 8], [.35, 7.7], [.7, 7], [1, 5.8], [1.12, 4], [1.12, -3], [.95, -5], [.55, -7], [.12, -8.6], [0, -8.7]].map(p => new THREE.Vector2(p[0], p[1])); const b = M(new THREE.LatheGeometry(pts, 40), wh, 0, 0, 0, g); b.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const w = (pts, m, t, x, y, z, rz = 0) => { const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0] * s, p[1]) : sh.moveTo(p[0] * s, p[1])); const o = M(new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }), m, x, y, z, g); o.rotation.set(-Math.PI / 2, 0, 0); m.side = 2; return o; };
    w([[.7, -1.6], [6.6, 1.6], [6.8, 2.5], [.7, 1.6]], wh, .1, 0, -.45, 0); w([[6.5, 1.5], [7, 1.7], [7.1, 2.6], [6.6, 2.5]], gr, .75, 0, -.4, 0); w([[.1, 0], [2.6, 1.2], [2.7, 1.9], [.1, 1.4]], gr, .08, 0, 2.7, -7.6);
    const e = grp(s * 1.62, .65, -4.4, g); const n = cyl(.48, .4, 2.2, wh, 0, 0, 0, e, 32); n.rotation.x = Math.PI / 2; const i = M(new THREE.TorusGeometry(.45, .06, 12, 32), chrome(), 0, 0, 1.12, e); cyl(.42, .42, .05, bkFan(), 0, 0, 1.0, e).rotation.x = Math.PI / 2; box(.7, .1, 1.1, wh, -s * .6, -.05, 0, e);
    for (let k = 0; k < 8; k++) sph(.17, gl, s * 1.03, .32, 3.7 - k * .95, g, .4, 1.15, 1); const st = box(.02, .1, 10, gr, s * 1.12, -.12, -.2, g); const t = sign('ZEK FORCE ONE', { w: 3.6, h: .42, fg: '#0f5e30', size: 170 }); t.position.set(s * 1.135, -.4, 1.4); t.rotation.y = s * Math.PI / 2; g.add(t);
  }
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(2.6, 0); sh.lineTo(.6, 2.6); sh.lineTo(-.6, 2.6); const f = M(new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }), gr, .06, .75, -7.6, g); f.rotation.y = -Math.PI / 2; const ck = sph(.72, gl, 0, .42, 6.35, g, .98, .72, 1.1);
  g.gear = grp(0, 0, 0, g); for (const [x, z] of [[0, 5.2], [-1.3, -1.6], [1.3, -1.6]]) { cyl(.05, .05, 1.1, chrome(), x, -1.3, z, g.gear); const w = cyl(.26, .26, .2, mat(0x0c0c0e), x, -1.85, z, g.gear); w.rotation.z = Math.PI / 2; } return g;
}
function bkFan() { return mat(0x15181d, { roughness: .3, metalness: .7 }); }

// ---------- set dressing ----------
export function room(s, w, h, d, { wall = 0x2b3140, floor, ceil = 0x15171f, open = '' } = {}) {
  const W = wall.isMaterial ? wall : mat(wall, { roughness: .95 }); const f = plane(w, d, floor.isMaterial ? floor : mat(floor), 0, 0, 0, s); f.rotation.x = -Math.PI / 2; f.castShadow = false;
  if (!open.includes('c')) { const c = plane(w, d, mat(ceil, { roughness: 1 }), 0, h, 0, s); c.rotation.x = Math.PI / 2; c.castShadow = false; }
  const wl = (W1, x, z, ry) => { const o = plane(W1, h, W, x, h / 2, z, s); o.rotation.y = ry; o.castShadow = false; return o; };
  if (!open.includes('b')) wl(w, 0, -d / 2, 0); if (!open.includes('f')) wl(w, 0, d / 2, Math.PI); if (!open.includes('l')) wl(d, -w / 2, 0, Math.PI / 2); if (!open.includes('r')) wl(d, w / 2, 0, -Math.PI / 2); return f;
}
export const lamp = (s, c, i, x, y, z, dist = 12) => { const l = new THREE.PointLight(c, i, dist, 1.6); l.position.set(x, y, z); s.add(l); return l; };
export function tree(x, z, k = 1, p, col = 0x2f7a3c) { const g = grp(x, 0, z, p); cyl(.14 * k, .22 * k, 1.5 * k, mat(0x5b3b22), 0, .75 * k, 0, g, 8); const m = mat(col, { roughness: 1, flatShading: true }); for (const [a, b, c, r] of [[0, 2.3, 0, 1.05], [.55, 1.9, .25, .75], [-.5, 1.95, -.3, .8], [.1, 3, -.1, .7]]) M(new THREE.IcosahedronGeometry(r * k, 1), m, a * k, b * k, c * k, g); return g; }
export function portrait(kind) { // gilded Zek paintings
  const g = grp(); const t = tex(256, 320, (c, W, H) => { const bg = { mona: ['#6a7a4a', '#3b3220'], king: ['#5a1420', '#220608'], space: ['#141b4a', '#050716'], chart: ['#e9e2cf', '#c9bfa4'] }[kind]; const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); c.fillStyle = gr; c.fillRect(0, 0, W, H); if (kind === 'chart') { c.strokeStyle = '#1f8a4c'; c.lineWidth = 9; c.beginPath(); c.moveTo(20, 270); [60, 95, 130, 165, 200].forEach((x, i) => c.lineTo(x, 280 - (i % 2 ? 8 : 26))); c.lineTo(236, 20); c.stroke(); return; } if (kind === 'space') for (let i = 0; i < 70; i++) { c.fillStyle = '#fff'; c.fillRect(rand(W), rand(H), 2, 2); } c.fillStyle = kind === 'king' ? '#8a1626' : '#1b5a34'; c.beginPath(); c.ellipse(128, 330, 95, 100, 0, 0, TAU); c.fill(); c.fillStyle = '#1f8f4b'; c.beginPath(); c.ellipse(128, 160, 74, 80, 0, 0, TAU); c.moveTo(70, 120); c.lineTo(95, 40); c.lineTo(170, 90); c.fill(); c.fillStyle = '#f3cfaa'; c.beginPath(); c.ellipse(130, 172, 57, 65, 0, 0, TAU); c.fill(); c.fillStyle = '#0a0a0a'; for (const x of [108, 154]) { c.beginPath(); c.ellipse(x, 160, 9, 15, 0, 0, TAU); c.fill(); } c.fillStyle = '#fff'; c.fillRect(110, 150, 6, 8); c.fillRect(156, 150, 6, 8); c.strokeStyle = '#0a0a0a'; c.lineWidth = 5; c.beginPath(); c.moveTo(114, 188); c.lineTo(122, 206); c.lineTo(131, 193); c.lineTo(140, 206); c.lineTo(148, 188); c.stroke(); if (kind === 'king') { c.fillStyle = '#ffcf4a'; c.beginPath(); c.moveTo(80, 92); c.lineTo(74, 38); c.lineTo(104, 68); c.lineTo(128, 26); c.lineTo(152, 68); c.lineTo(182, 38); c.lineTo(176, 92); c.fill(); } });
  plane(1, 1.25, mat(0xffffff, { map: t }), 0, 0, .035, g); const au = mat(0xd9a932, { metalness: .9, roughness: .35 }); rbox(1.2, .1, .1, .03, au, 0, .67, 0, g); rbox(1.2, .1, .1, .03, au, 0, -.67, 0, g); rbox(.1, 1.4, .1, .03, au, .55, 0, 0, g); rbox(.1, 1.4, .1, .03, au, -.55, 0, 0, g); return g;
}
export function makeMansion() {
  const g = grp(), wh = mat(0xf3eee2, { roughness: .8 }), rf = mat(0x39424d, { roughness: .8 }), win = glow(0xffd58a, 1.5), au = mat(0xd9a932, { metalness: .9, roughness: .3 });
  box(18, 7, 8, wh, 0, 3.5, 0, g); box(7, 6, 10, wh, -12, 3, .5, g); box(7, 6, 10, wh, 12, 3, .5, g);
  const roof = (w, d, h, x, y, z) => { const o = M(new THREE.CylinderGeometry(.35, .7071, 1, 4, 1), rf, x, y + h / 2, z, g); o.rotation.y = Math.PI / 4; const q = grp(x, y + h / 2, z, g); g.remove(o); q.add(o); o.position.set(0, 0, 0); q.scale.set(w, h, d); }; roof(19, 9, 2.6, 0, 7, 0); roof(8, 11, 2.2, -12, 6, .5); roof(8, 11, 2.2, 12, 6, .5);
  for (let i = 0; i < 6; i++) { cyl(.32, .36, 6.2, wh, -5 + i * 2, 3.3, 5.4, g); rbox(.95, .2, .95, .04, wh, -5 + i * 2, 6.4, 5.4, g); } box(12, .6, 2.6, wh, 0, 6.8, 4.9, g); const pd = new THREE.Shape(); pd.moveTo(-6.3, 0); pd.lineTo(6.3, 0); pd.lineTo(0, 2.5); M(new THREE.ExtrudeGeometry(pd, { depth: 2.4, bevelEnabled: false }), wh, 0, 7.1, 3.8, g); const z = sign('Z', { w: 1.8, h: 1.8, fg: '#d9a932', size: 760 }); z.position.set(0, 8.05, 6.25); g.add(z);
  for (let i = 0; i < 3; i++) box(12.5 + i, .22, 3 + i * .8, wh, 0, .55 - i * .22, 5.2 + i * .3, g); rbox(1.7, 3.1, .15, .05, mat(0x5a2d14), 0, 2.2, 4.05, g); sph(.09, au, .55, 2.1, 4.18, g);
  for (const y of [2.2, 5.2]) { for (const x of [-7.6, -4.8, -2.6, 2.6, 4.8, 7.6]) { box(1.1, 1.8, .08, win, x, y, 4.02, g); box(1.3, .1, .12, wh, x, y - .95, 4.06, g); box(.05, 1.8, .1, wh, x, y, 4.06, g); } } for (const s of [-12, 12]) for (const y of [1.9, 4.4]) for (const d of [-1.9, 0, 1.9]) { box(1.1, 1.6, .08, win, s + d, y, 5.52, g); box(.05, 1.6, .1, wh, s + d, y, 5.56, g); }
  return g;
}
