// Procedural models. Characters face +Z, feet at y=0.
import { THREE, V, rand, TAU, damp, clamp, lerp, pick, tween, wait, ease, sfx, shake, hitstop } from './core.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Glue many small geometries (optionally tinted) into one mesh.
export const tint = (g, hex, tip) => { const a = new THREE.Color(hex), b = new THREE.Color(tip ?? hex), n = g.attributes.position.count, c = new Float32Array(n * 3), uv = g.attributes.uv; for (let i = 0; i < n; i++) { const k = uv && tip !== undefined ? uv.getY(i) : 0; c[i * 3] = lerp(a.r, b.r, k); c[i * 3 + 1] = lerp(a.g, b.g, k); c[i * 3 + 2] = lerp(a.b, b.b, k); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
export const glue = L => mergeGeometries(L.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
export const at3 = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
// relaxed fist: palm, four curled fingers, thumb. Unit size, scaled by the wrist.
const fistGeo = s => glue([at3(new THREE.SphereGeometry(1, 18, 14), 0, -.15, 0, 0, 0, 0, .82, 1.02, .98), ...[-.54, -.18, .18, .54].map((x, i) => at3(new THREE.CapsuleGeometry(.23, .5, 4, 10), x, -.72 + Math.abs(i - 1.4) * .07, .42, .95, 0, 0)), at3(new THREE.CapsuleGeometry(.23, .5, 4, 10), -s * .72, -.12, .62, .5, 0, s * .5)]);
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
    const R = o.armR; sph(R * 1.13, o.sleeve, 0, 0, 0, a); cyl(R * 1.12, R * .94, arm, o.sleeve, 0, -arm / 2, 0, a, 18); sph(R * .94, o.sleeve, 0, 0, 0, e); cyl(R * .94, R * .84, arm * .74, o.sleeve, 0, -arm * .37, 0, e, 18); cyl(R * .92, R * .92, R * .34, o.cuff || o.sleeve, 0, -arm * .74, 0, e, 18); cyl(R * .62, R * .62, arm * .2, S, 0, -arm * .84, 0, e, 12);
    const h = grp(0, -arm * .98, 0, e); M(fistGeo(s), S, 0, 0, 0, h).scale.setScalar(R * .98);
    c.joints['a' + k] = a; c.joints['e' + k] = e; c['hand' + k] = h;
    const l = grp(s * sw * .5, 0, 0, c.pelvis), n = grp(0, -thigh, 0, l);
    const Q = o.legR; sph(Q * 1.1, o.pants, 0, 0, 0, l); cyl(Q * 1.1, Q * .92, thigh, o.pants, 0, -thigh / 2, 0, l, 20); sph(Q * .92, o.pants, 0, 0, 0, n); cyl(Q * .92, Q * .82, shin * .92, o.pants, 0, -shin * .46, 0, n, 20);
    const f = grp(0, -shin, 0, n); c['foot' + k] = f;
    if (o.bare) { sph(.1, o.footM, 0, .02, .07, f, .95, .62, 1.55); for (let i = 0; i < 5; i++) sph(i ? .032 : .046, o.footM, (i - 1.7) * .043 * -s + s * -.01, .03, .215 - Math.abs(i - 1) * .012, f); }
    else { rbox(.165, .13, .3, .06, o.shoe, 0, .005, .055, f); rbox(.172, .032, .308, .015, o.sole || o.shoe, 0, -.05, .056, f); }
    c.joints['l' + k] = l; c.joints['k' + k] = n;
  }
  c.head = grp(0, hip + torso + headR * .84 - hip, 0, c.torso); c.headR = headR;
  // face
  const cv = document.createElement('canvas'); cv.width = cv.height = PX; const fg = cv.getContext('2d'), ft = new THREE.CanvasTexture(cv);
  ft.magFilter = THREE.NearestFilter; ft.minFilter = THREE.LinearFilter; ft.generateMipmaps = false; ft.colorSpace = THREE.SRGBColorSpace;
  c.faceMat = new THREE.MeshStandardMaterial({ map: ft, transparent: true, roughness: .75, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -2 });
  // Put a hand on a world-space point: c.reach.R = { p: Vector3, w: 0..1 }. Two-bone solve, elbows down and out.
  c.reach = { L: null, R: null }; const tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), tv = V(), te = V(), tp = V(), th = V();
  const solveArm = (s, g) => {
    const a = c.joints['a' + s], e = c.joints['e' + s]; c.torso.updateWorldMatrix(true, false); c.torso.worldToLocal(tv.copy(g.p)).sub(a.position); const st = 1 + (clamp(tv.length() / (arm * 2.0), 1, 1.55) - 1) * g.w, la = arm * st, lb = arm * 1.02 * st; a.scale.setScalar(st); const d = clamp(tv.length(), .06, (la + lb) * .998), bend = Math.acos(clamp((d * d - la * la - lb * lb) / (2 * la * lb), -1, 1)); tv.normalize();
    th.set(0, -la - lb * Math.cos(bend), lb * Math.sin(bend)).normalize(); tq.setFromUnitVectors(th, tv); te.set(0, -1, 0).applyQuaternion(tq); te.addScaledVector(tv, -te.dot(tv)); tp.set(s === 'L' ? .7 : -.7, -1, -.4); tp.addScaledVector(tv, -tp.dot(tv)); const ang = Math.atan2(tv.dot(te.clone().cross(tp)), te.dot(tp)); tq2.setFromAxisAngle(tv, ang); tq.premultiply(tq2); a.quaternion.slerp(tq, g.w); e.rotation.x = lerp(e.rotation.x, -bend, g.w);
  };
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
    for (const s of ['L', 'R']) if (c.reach[s] && c.reach[s].w > 0) solveArm(s, c.reach[s]); else c.joints['a' + s].scale.setScalar(1);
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

// Beat a surface with both fists. `pts` are where the hands stop, already sitting on the wood.
export async function slam(ch, pts, lift, n, hit) {
  const R = { L: { p: pts[0].clone(), w: 0 }, R: { p: pts[1].clone(), w: 0 } }, up = pts.map(q => q.clone().add(V(0, lift, 0))); ch.reach = R; const set = (k, w) => { R.L.p.lerpVectors(pts[0], up[0], k); R.R.p.lerpVectors(pts[1], up[1], k); if (w !== undefined) R.L.w = R.R.w = w; };
  await tween(.22, k => set(1, k)); for (let i = 0; i < n; i++) { await wait(.07); await tween(.085, k => { set(1 - k); ch.headX = k * .22; }, ease.in); sfx.table(); shake(.13); hitstop(.055); pts.forEach(hit); await wait(.1); await tween(i < n - 1 ? .17 : .3, k => { if (i < n - 1) set(k); else R.L.w = R.R.w = 1 - k; ch.headX = .22 * (1 - k); }, ease.out); } ch.reach = { L: null, R: null }; ch.headX = 0;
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
  c.shades = grp(0, 0, 0, H); { const fr = mat(0x08080a, { roughness: .16, metalness: .3 }), ln = new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, roughness: .04, metalness: .55, clearcoat: 1, envMapIntensity: 1.9, side: 2 }), Zs = (x, y, o) => r * .2 + r * .962 * Math.sqrt(Math.max(.02, 1 - (x / (r * .893)) ** 2 - (y / (r * .998)) ** 2)) + o; fr.envMapIntensity = 1.6;
    const out = (s, a, k) => { const ca = Math.cos(a), sa = Math.sin(a), n = 2 / 3.4, u = Math.sign(ca) * Math.abs(ca) ** n, v = Math.sign(sa) * Math.abs(sa) ** n; return [s * (.172 + u * .148 * k * (1 - .1 * Math.max(0, -v))), .094 + (v * .118 + u * .014) * k]; };
    for (const s of [-1, 1]) { const pos = [], idx = [], A = 40, B = 7; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const [x, y] = out(s, i / A * TAU, j / B); pos.push(x, y, Zs(x, y, .03 + .012 * (1 - (j / B) ** 2))); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); M(g, ln, 0, 0, 0, c.shades);
      const rm = []; for (let i = 0; i < 28; i++) { const [x, y] = out(s, i / 28 * TAU, 1.03); rm.push([x, y, Zs(x, y, .03)]); } tube(rm, .0145, fr, c.shades, true, 90); const [x, y] = out(s, .35, 1.02), z0 = Zs(x, y, .03); tube([[x, y, z0], [s * (Math.abs(x) + .028), y + .004, z0 - .035], [s * r * .8, y + .003, r * .655]], .012, fr, c.shades, false, 16); }
    tube([[-.03, .125, Zs(.03, .125, .032)], [0, .137, Zs(0, .137, .036)], [.03, .125, Zs(.03, .125, .032)]], .0135, fr, c.shades, false, 12); } c.shades.visible = false;
  c.skin = skin; c.red = v => { skin.color.set(0xf3cfaa).lerp(new THREE.Color(0xf23a1c), v); };
  return c;
}

// ---------- everyone else ----------
// Hair as a shell grown out of the skull: `line(az)` is the hairline height (az 0 = face, pi = back), `th(az, y, d)` its thickness, so it can never float or poke through.
function hairShell(H, r, m, line, th, below) {
  const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position, d = V(); for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); const az = Math.abs(Math.atan2(d.x, d.z)), L = line(az), c = below ? 1 - sstep(L - .05, L + .05, d.y) : sstep(L - .045, L + .055, d.y), k = .965 + c * (.055 + th(az, d.y, d)); p.setXYZ(i, d.x * r * .95 * k, d.y * r * 1.05 * k, d.z * r * .95 * k); } g.computeVertexNormals(); m.side = 2; return M(g, m, 0, 0, 0, H);
}
const LINE = { short: [[0, .56], [.55, .54], [.9, .44], [1.12, .16], [1.3, -.1], [1.42, .02], [1.58, .2], [1.78, .12], [1.98, -.3], [2.4, -.46], [3.15, -.5]], bob: [[0, .56], [.4, .5], [.75, .32], [.98, -.1], [1.15, -.42], [2, -.52], [3.15, -.55]], beard: [[0, -.6], [.35, -.58], [.62, -.42], [.9, -.18], [1.2, .02], [1.38, .1], [1.52, -.05], [1.7, -.6], [1.9, -1.4], [3.15, -1.4]] };
const strand = (d, n, w = 0) => Math.sin(Math.atan2(d.x, d.y + .25) * n + d.z * w);
export function makePerson(kind) {
  const P = {
    ben: { skin: 0xe9b48c, top: 0x17181c, pants: 0x34486b, shoe: 0xf0f0f0, brow: '#4a2a14', hair: 0x5c3519, browT: 2, glasses: '#15100c' },
    doc: { skin: 0xc48a5c, top: 0xe9edf0, pants: 0x2b2f38, shoe: 0x111111, brow: '#08080a', hair: 0x0a0a0d, browT: 4 },
    plan: { skin: 0xd9a27a, top: 0x3f7d3a, pants: 0x4a3a2a, shoe: 0x3a2314, brow: '#3a2a20', hair: 0x4a3222, glasses: '#caa23a' },
    lisa: { skin: 0xf0c8a4, top: 0x17181d, pants: 0x17181d, shoe: 0x0a0a0a, brow: '#1a1412', hair: 0x191413, blush: true },
    earl: { skin: 0xd99a78, top: 0x3d3a34, pants: 0x283247, shoe: 0x3a2314, brow: '#7a7468', hair: 0x9a948a, browT: 4, wide: 1.35 },
    suit: { skin: pick([0xe9b48c, 0xb97f56, 0x8a5a3a, 0xf0c8a4]), top: 0x2b3140, pants: 0x2b3140, shoe: 0x0a0a0a, brow: '#2a1c12', hair: pick([0x2a1c12, 0x8a8a8a, 0x5a3a1c]) },
    jensen: { skin: 0xe6b98e, top: 0x0b0b0d, pants: 0x0e0e11, shoe: 0x0a0a0a, brow: '#6d6f73', hair: 0xb7babf, glasses: '#2a2c30' },
    pilot: { skin: 0xc98d62, top: 0xf4f4f4, pants: 0x14203a, shoe: 0x0a0a0a, brow: '#20140c', hair: 0x20140c },
  }[kind];
  const w = P.wide || (kind === 'doc' ? 1.13 : 1), skin = mat(P.skin, { roughness: .62 }), top = mat(P.top, kind === 'lisa' ? { roughness: .38 } : kind === 'jensen' ? { roughness: .27, envMapIntensity: 2.4 } : {}), hair = mat(P.hair, { roughness: .62 });
  const c = rig({ thigh: .36, shin: .36, torso: .56, headR: .33, sw: .27 * w, arm: .29, armR: kind === 'doc' ? .082 : .075, legR: .1, skinM: skin, sleeve: top, cuff: ['suit', 'lisa'].includes(kind) ? mat(0xf4f4f4) : 0, pants: mat(P.pants), shoe: mat(P.shoe, { roughness: .4 }), sole: mat(kind === 'ben' ? 0xffffff : 0x17120e), face: { skin: '#' + P.skin.toString(16).padStart(6, '0'), brow: P.brow, browT: P.browT, glasses: P.glasses, blush: P.blush } });
  const T = c.torso, H = c.head, r = c.headR, short = mono(LINE.short), beard = mono(LINE.beard);
  // a chest with shoulders and a waist rather than a pill
  if (kind !== 'doc') { const t = M(new THREE.LatheGeometry([[.001, -.11], [.2, -.1], [.222, -.03], [.214, .1], [.224, .24], [.245, .36], [.24, .44], [.19, .52], [.1, .575], [.001, .585]].map(q => new THREE.Vector2(...q)), 40), top, 0, 0, 0, T); t.scale.set(w * 1.13, 1, .76 * (P.wide || 1)); } cyl(kind === 'doc' ? .1 : .082, kind === 'doc' ? .115 : .095, .16, skin, 0, .56, 0, T);
  sph(r, skin, 0, 0, 0, H, .95, 1.05, .95); c.facePatch(r * .965, r * 1.066, r * .967, 0);
  sph(.05, skin, 0, -.02, r * .97, H, .8, .8, 1); for (const s of [-1, 1]) { sph(.062, skin, s * r * .955, 0, -.01, H, .45, 1.05, .8); sph(.034, mat(new THREE.Color(P.skin).multiplyScalar(.75)), s * r * 1.02, 0, .005, H, .3, 1, .7); }
  // open-front shell that wraps the torso (vests, jackets)
  const shell = (prof, m, sx, sz, gap, z = 0) => { m.side = 2; const o = M(new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), 40, gap, TAU - gap * 2), m, 0, 0, z, T); o.scale.set(sx, 1, sz); return o; };
  const lapels = (m, shirt, tie) => { sph(.2, shirt, 0, .32, .045, T, .52, 1.12, .74); if (tie) { const t = M(new THREE.ConeGeometry(.042, .3, 4), tie, 0, .3, .2, T); t.rotation.x = .08; t.scale.z = .5; sph(.026, tie, 0, .455, .178, T); } for (const s of [-1, 1]) { const lp = rbox(.085, .3, .02, .008, m, s * .085, .34, .18, T); lp.rotation.set(-.12, s * .32, -s * .26); } sph(.012, m, 0, .13, .184, T); };
  if (kind === 'ben') {
    top.roughness = .92; hairShell(H, r, hair, short, (a, y, d) => .05 + .17 * sstep(.45, .95, y) + .07 * sstep(.35, .8, d.z) * sstep(.4, .7, y) + .014 * strand(d, 22, 5));
    // black hoodie, hood down
    const hd = M(new THREE.TorusGeometry(.155, .062, 14, 30), top, 0, .53, -.03, T); hd.rotation.x = 1.2; hd.scale.set(1.1, 1, 1); sph(.18, top, 0, .46, -.17, T, 1.15, .8, .62); const st = mat(0xe8e8e8); for (const k of [-1, 1]) { cap(.0085, .15, st, k * .06, .36, .192, T); sph(.013, st, k * .06, .275, .19, T); } rbox(.3, .15, .05, .024, mat(0x101114, { roughness: .95 }), 0, .1, .15, T); cyl(.225, .21, .07, mat(0x101114, { roughness: 1 }), 0, -.07, 0, T).scale.set(1.12, 1, .8);
  }
  if (kind === 'doc') { // jet black, tight sides, waves combed back, clean shaven
    hair.roughness = .34; hairShell(H, r, hair, short, (a, y, d) => .012 + .2 * sstep(.38, .86, y) * (1 - .35 * sstep(.2, -.9, d.z)) + .055 * sstep(.45, .85, d.z) * sstep(.45, .7, y) + sstep(.4, .7, y) * (.022 * Math.sin(d.x * 24 + Math.sin(d.z * 7) * 1.4) + .012 * Math.sin(d.z * 15 + d.x * 5)));
    // Scrubs and coat are one cloth solver: each is a body profile pushed out by the belly, the coat always a layer further out, so nothing can poke through.
    const sc = mat(0x2f7a72, { side: 2 }), cm = mat(P.top, { side: 2 }), X = 1.277, body = mono([[-.17, .12], [-.13, .205], [-.1, .222], [-.03, .222], [.1, .214], [.24, .224], [.36, .245], [.44, .24], [.52, .19], [.575, .1], [.59, .06]]), long = mono([[-.52, .292], [-.3, .268], [-.11, .25], [.1, .238], [.24, .242], [.36, .262], [.44, .257], [.52, .206], [.575, .115], [.59, .08]]), gapAt = mono([[-.52, .62], [-.3, .46], [-.05, .36], [.2, .36], [.36, .46], [.52, .66], [.59, .8]]); let bump = 0;
    const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
    const belly = (dx, dz, y) => { const A = .3 * bump, B = .27 * bump, D = .36 * bump, cz = .1; if (bump < .02) return 0; const qa = dx * dx / (A * A) + dz * dz / (D * D), qb = -2 * dz * cz / (D * D), qc = cz * cz / (D * D) + ((y - .1) / B) ** 2 - 1, q = qb * qb - 4 * qa * qc; return q < 0 ? 0 : Math.max(0, (-qb + Math.sqrt(q)) / (2 * qa)); };
    const at = (coat, th, y, off = 0) => { const R = (coat ? long : body)(y), sz = coat ? lerp(.8, .96, sstep(.1, -.5, y)) : .76, x = Math.sin(th) * R * X, z = Math.cos(th) * R * sz, d = Math.hypot(x, z), dx = x / d, dz = z / d; let e = smax(d, belly(dx, dz, y) + (coat ? .034 : 0), .07); if (coat && y < .1) e = Math.max(e, d + (smax(d, belly(dx, dz, .1) + .034, .07) - d) * (1 - .55 * sstep(.1, -.5, y))); e += off; return [dx * e, y, dz * e]; };
    const sheets = [], sheet = (m, nu, nv, f) => { const g = new THREE.BufferGeometry(), P = new Float32Array((nu + 1) * (nv + 1) * 3), ix = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(ix); const o = M(g, m, 0, 0, 0, T); o.frustumCulled = false; sheets.push(() => { let n = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); P[n++] = q[0]; P[n++] = q[1]; P[n++] = q[2]; } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }); return o; };
    const gap = y => gapAt(y) + .3 * bump * sstep(-.5, -.1, y) * (1 - sstep(.28, .5, y));
    sheet(sc, 64, 44, (u, v) => at(0, (u - .5) * TAU, lerp(.585, -.17, v))); // scrubs
    sheet(skin, 10, 8, (u, v) => { const y = lerp(.585, .43, v); return at(0, (u - .5) * 1.15 * (1 - v), y, .005); }); // open neck
    sheet(cm, 72, 52, (u, v) => { const y = lerp(.585, -.52, v), g = gap(y); return at(1, lerp(g, TAU - g, u), y); }); // coat
    for (const s of [-1, 1]) { sheet(cm, 6, 22, (u, v) => { const y = lerp(.575, .14, v), g = gap(y); return at(1, s * (g - .02 + u * .34 * Math.sin(Math.min(1, v * 1.7 + .25) * Math.PI / 2) * (1 - sstep(.45, 1, v))), y, .016 - .012 * u); }); sheet(mat(0xcdd4d9, { side: 2 }), 1, 30, (u, v) => { const y = lerp(.14, -.51, v), g = gap(y); return at(1, s * (g + .012 + u * .03), y, .004); }); }
    const pins = [], pin = (o, th, y, off) => { T.add(o); pins.push(() => { const q = at(1, th, y, off), a = at(1, th - .06, y), b = at(1, th + .06, y); o.position.set(...q); o.rotation.y = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); }); return o; };
    { const p = pin(grp(), .98, .3, .008); rbox(.1, .11, .012, .005, cm, 0, 0, 0, p); for (const [i, q] of [0xd3262f, 0x2a5fd0].entries()) cyl(.007, .007, .08, mat(q), -.02 + i * .03, .055, -.002, p, 8); const d = pin(grp(), -.98, .3, .01); rbox(.075, .1, .01, .004, mat(0xffffff), 0, 0, 0, d); box(.05, .035, .004, mat(0x2a5fd0), 0, .018, .006, d); }
    const st = mat(0x1a1a1a), yoke = M(new THREE.BufferGeometry(), st, 0, 0, 0, T), disc = cyl(.045, .045, .024, chrome(), 0, 0, 0, T); disc.rotation.x = Math.PI / 2; yoke.frustumCulled = false;
    c.pregnant = k => { bump = k; sheets.forEach(f => f()); pins.forEach(f => f()); yoke.geometry.dispose(); const h = lerp(.2, .24, k), low = at(0, 0, h, .03), on = (th, y) => V(...at(1, th, y, .024)); yoke.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([on(-1.5, .57), on(-.72, .47), V(...at(0, -.3, .33, .05)), V(...low), V(...at(0, .3, .33, .05)), on(.72, .47), on(1.5, .57)]), 48, .013, 8); disc.position.set(low[0], low[1] - .02, low[2] + .004); }; c.pregnant(0);
    c.bellyAt = (x, y) => T.localToWorld(V(...at(0, Math.atan2(x, .3), y, .05))); // where a hand can rest
  }
  if (kind === 'plan') {
    hairShell(H, r, hair, short, (a, y, d) => .05 * (1 - sstep(.5, .72, y)) + .01 * strand(d, 26)); const k = mat(0x12151f); cyl(.3, .335, .13, k, 0, .28, 0, H); box(.78, .03, .78, k, 0, .36, 0, H).rotation.y = .5; tube([[0, .38, 0], [.3, .38, .1], [.36, .16, .12]], .012, mat(0xffcf4a), H); cyl(.02, .035, .12, mat(0xffcf4a), .36, .1, .12, H);
    top.map = tex(256, 256, g => { g.fillStyle = '#3f7d3a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { g.save(); g.translate(rand(256), rand(256)); g.rotate(rand(TAU)); g.fillStyle = pick(['#6fbf55', '#2c5c2a', '#a7d86a']); g.beginPath(); g.ellipse(0, 0, 18, 7, 0, 0, TAU); g.fill(); g.strokeStyle = '#2c5c2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.stroke(); g.restore(); } }, { repeat: [2, 1] }); top.color.set(0xffffff); sph(.06, mat(0xd3262f), 0, .5, .17, T, 1.7, .8, .6);
    const sp = M(glue([tint(stemGeo(V(0, 0, 0), V(.01, .09, 0), V(0, .17, 0), .013), 0x4c9a3a), ...[-1, 1].map(s => leafGeo(V(0, .165, 0), V(s, .45, 0), .19, .06, .7, 0x4ea83a, 0x8fdc66))]), LEAF(), 0, .38, 0, H); c.sprout = sp; const pt = potted(.62); pt.position.set(0, -.12, .06); c.hold(pt, 'L');
    const mu = mat(0x4a3222); for (const s of [-1, 1]) { const o = cap(.028, .1, mu, s * .065, -.12, r * .95, H); o.rotation.z = Math.PI / 2 + s * .35; }
  }
  if (kind === 'lisa') { hair.roughness = .42; const bob = mono(LINE.bob); hairShell(H, r, hair, bob, (a, y, d) => .05 + .11 * sstep(.35, .9, y) + .07 * sstep(-.1, -.4, y) * sstep(.9, 1.3, a) + .05 * sstep(.3, .8, d.z) * sstep(.4, .7, y) * (d.x > -.25 ? 1 : .2) + .008 * strand(d, 24)); lapels(mat(0x17181d, { roughness: .35 }), mat(0xf4f4f4)); for (const s of [-1, 1]) sph(.022, mat(0xffffff, { roughness: .1 }), s * r * 1.04, -.09, .06, H); const pn = rbox(.075, .035, .01, .004, mat(0xff6a1a), -.16, .42, .185, T); pn.rotation.y = -.35; }
  if (kind === 'earl') { // grey fringe below the hat band only, and a proper beard
    hairShell(H, r, hair, short, (a, y, d) => (.07 + .02 * Math.sin(a * 34 + y * 5)) * (1 - sstep(.3, .5, y)) - .05 * sstep(.36, .55, y));
    hairShell(H, r, hair, beard, (a, y, d) => .07 + .42 * sstep(-.5, -.98, y) * (1 - sstep(.5, 1.2, a)) + .022 * Math.sin(a * 30 + Math.sin(y * 8) * 1.5), true); for (const s of [-1, 1]) { const o = cap(.034, .11, hair, s * .068, -.104, r * .985, H); o.rotation.z = Math.PI / 2 + s * .38; }
    const cw = mat(0x5a3a1e, { roughness: .85 }), bz = [[.27, 0], [.36, -.012], [.45, .006], [.525, .045], [.528, .056], [.45, .022], [.36, .008], [.27, .02]].map(q => new THREE.Vector2(...q)); const br = M(new THREE.LatheGeometry(bz, 48), cw, 0, .185, 0, H); cw.side = 2; br.scale.x = .94; const p = br.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + .55 * p.getX(i) ** 2 - .12 * p.getZ(i) ** 2); br.geometry.computeVertexNormals();
    M(new THREE.LatheGeometry([[.302, 0], [.292, .1], [.262, .21], [.215, .262], [.1, .25], [.001, .235]].map(q => new THREE.Vector2(...q)), 40), cw, 0, .185, 0, H).scale.x = .92; const bd = M(new THREE.CylinderGeometry(.299, .306, .045, 40, 1, true), mat(0x24150b, { roughness: .5 }), 0, .215, 0, H); bd.scale.x = .92;
    // one-piece checked shirt that meets the jeans, a belt, and a leather vest hugging the belly
    const ck = tex(256, 256, g => { g.fillStyle = '#7d2b26'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(20,10,10,.5)'; for (let i = 0; i < 256; i += 64) { g.fillRect(i, 0, 28, 256); g.fillRect(0, i, 256, 28); } g.fillStyle = 'rgba(255,230,190,.35)'; for (let i = 46; i < 256; i += 64) { g.fillRect(i, 0, 4, 256); g.fillRect(0, i, 256, 4); } }, { repeat: [3, 2] }); top.map = ck; top.color.set(0xffffff);
    const P1 = [[.02, -.13], [.25, -.12], [.285, -.03], [.31, .08], [.308, .2], [.285, .33], [.24, .45], [.17, .54], [.09, .585]]; shell(P1, top, 1.2, 1.03, 0, .035); const vs = mat(0x4a2e1a, { roughness: .5 }); shell(P1.slice(2).map(([a, b]) => [a + .018, b]), vs, 1.2, 1.05, .42, .035); const bl = M(new THREE.TorusGeometry(.262, .03, 10, 40), mat(0x1d120a, { roughness: .4 }), 0, -.09, .035, T); bl.rotation.x = Math.PI / 2; bl.scale.set(1.2, 1.03, 1); rbox(.13, .09, .03, .014, mat(0xd9a932, { metalness: 1, roughness: .25 }), 0, -.09, .325, T);
  }
  if (kind === 'jensen') { // silver hair combed from the side, and the leather jacket
    hair.roughness = .42; hairShell(H, r, hair, short, (a, y, d) => .03 + .12 * sstep(.42, .92, y) + .07 * sstep(.35, .85, d.z) * sstep(.5, .72, y) * (1 + d.x * .7) + .011 * sstep(.2, .6, y) * Math.sin(d.x * 30 - d.z * 11 + Math.sin(d.z * 5) * .8)); sph(.19, mat(0x050506, { roughness: 1 }), 0, .32, .05, T, .78, 1.3, .78); cyl(.1, .115, .07, mat(0x050506, { roughness: 1 }), 0, .575, 0, T);
    const lj = mat(0x0d0d10, { roughness: .25, envMapIntensity: 2.6 }); shell([[.262, -.12], [.27, .0], [.262, .12], [.268, .24], [.282, .36], [.268, .46], [.215, .54], [.135, .59]], lj, 1.09, .84, .3); const cl = M(new THREE.TorusGeometry(.135, .03, 10, 30, TAU - 1.3), lj, 0, .575, -.005, T); cl.rotation.set(Math.PI / 2, 0, Math.PI / 2 + .65 + Math.PI / 2 - Math.PI / 2); for (const s of [-1, 1]) { const f = rbox(.1, .2, .022, .009, lj, s * .115, .45, .185, T); f.rotation.set(-.22, s * .42, s * .42); const zp = box(.007, .42, .007, chrome(), s * .088, .14, .222, T); zp.rotation.z = s * .03; const pk = box(.09, .007, .007, chrome(), s * .185, .1, .186, T); pk.rotation.set(0, s * .5, s * .5); }
  }
  if (kind === 'suit') { hairShell(H, r, hair, short, (a, y, d) => .035 + .1 * sstep(.4, .9, y) + .05 * sstep(.3, .8, d.z) * sstep(.5, .75, y) + .01 * strand(d, 24, 4)); lapels(top, mat(0xf4f4f4), mat(pick([0x9a1b1b, 0x1b3f9a, 0x1f7a3f]))); }
  if (kind === 'pilot') { hairShell(H, r, hair, short, (a, y) => .03 * (1 - sstep(.35, .55, y))); const n = mat(0x14203a); cyl(.38, .34, .1, n, 0, .28, 0, H); cyl(.352, .352, .07, n, 0, .2, 0, H); const v = cyl(.27, .27, .02, mat(0x050505, { roughness: .1 }), 0, .18, .2, H); v.rotation.x = .25; box(.05, .25, .02, n, 0, .34, .185, T); const g = mat(0x050507, { roughness: .1 }); for (const s of [-1, 1]) sph(.09, g, s * .11, .03, r * .92, H, 1.1, .8, .4); }
  return c;
}

// ---------- plants: every leaf hangs on its own stalk ----------
let leafM = null; const LEAF = () => leafM || (leafM = mat(0xffffff, { vertexColors: true, roughness: .55, side: 2 }));
const stemGeo = (a, b, c, r = .008) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), 8, r, 6);
function leafGeo(p, dir, L, W, droop, dark, light, shape = 1) { // a folded blade that starts at p, heads along dir and droops
  const f = dir.clone().normalize(), side = V(0, 1, 0).cross(f); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const up = f.clone().cross(side).normalize(), pos = [], uv = [], idx = [], n = 9; const q = p.clone(), h = f.clone(); for (let i = 0; i <= n; i++) { const t = i / n, w = W * Math.pow(Math.sin(Math.PI * Math.pow(t, shape === 1 ? .72 : .9) * .985 + .012), shape === 1 ? .85 : .6) * (shape === 2 ? 1 - t * .3 : 1); for (const k of [-1, -.5, 0, .5, 1]) { const o = q.clone().addScaledVector(side, k * w).addScaledVector(up, Math.abs(k) * w * .32); pos.push(o.x, o.y, o.z); uv.push(.5 + k / 2, k ? .15 + t * .55 : 1); } h.applyAxisAngle(side, droop / n); q.addScaledVector(h, L / n); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return tint(g, dark, light);
}
const PLANT = new Map();
function plantGeo(kind, v) {
  const id = kind * 10 + v; if (PLANT.has(id)) return PLANT.get(id); const L = [], [dk, lt] = [[0x2c7a30, 0x86cf5a], [0x1f6636, 0x63b85c], [0x4a8f2c, 0xb6e06a]][v], S = 0x5f9a3e;
  if (kind === 1) { // cactus with jointed arms and a flower
    const b = 0x3f8f45; L.push(tint(at3(new THREE.CapsuleGeometry(.085, .3, 8, 18), 0, .42, 0), b)); for (const s of [-1, 1]) { const y = .4 + s * .06; L.push(tint(stemGeo(V(s * .06, y, 0), V(s * .19, y - .01, 0), V(s * .19, y + .15, 0), .042), b), tint(at3(new THREE.SphereGeometry(.042, 12, 10), s * .19, y + .15, 0), b)); } for (let i = 0; i < 60; i++) { const a = i * 2.4, y = .24 + (i % 15) * .026; L.push(tint(at3(at3(new THREE.ConeGeometry(.004, .03, 4), 0, 0, 0, Math.PI / 2), Math.sin(a) * .094, y, Math.cos(a) * .094, 0, a, 0), 0xf5f0d8)); } for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; L.push(leafGeo(V(0, .65, 0), V(Math.sin(a), .9, Math.cos(a)), .075, .022, .8, 0xff5fa8, 0xffc0dc)); } L.push(tint(at3(new THREE.SphereGeometry(.018, 8, 8), 0, .67, 0), 0xffd84a));
  } else if (kind === 2) for (let i = 0; i < 9; i++) { const a = i * 2.4 + v, k = .3 + (i % 3) * .3; L.push(leafGeo(V(Math.sin(a) * .06 * k * 2, .2, Math.cos(a) * .06 * k * 2), V(Math.sin(a) * .22 * k, 1, Math.cos(a) * .22 * k), .5 - k * .16, .034, .12, 0x2a6a3a, 0xd8e08a, 2)); } // snake plant
  else if (kind === 3) { // daisies on long stalks
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + v, R = .05 + (i % 3) * .06, h = .52 + (i % 4) * .07, t = V(Math.sin(a) * R * 1.7, h, Math.cos(a) * R * 1.7); L.push(tint(stemGeo(V(Math.sin(a) * .03, .2, Math.cos(a) * .03), V(Math.sin(a) * R * .7, h * .7, Math.cos(a) * R * .7), t, .0075), S)); const pc = [[0xffffff, 0xf2f2ff], [0xff9ac2, 0xffd6e6], [0xffc93a, 0xffee9a]][(i + v) % 3]; for (let j = 0; j < 9; j++) { const b = j / 9 * TAU; L.push(leafGeo(t.clone(), V(Math.sin(b), .45, Math.cos(b)), .075, .017, .6, pc[0], pc[1])); } L.push(tint(at3(new THREE.SphereGeometry(.02, 10, 8), t.x, t.y + .012, t.z), 0xd98a1a)); const m = V(Math.sin(a) * R * .8, h * .55, Math.cos(a) * R * .8); L.push(leafGeo(m, V(Math.sin(a + 1), .5, Math.cos(a + 1)), .13, .026, .9, dk, lt)); }
  } else { // leafy: petioles arch out of the soil, one broad leaf on each
    for (let i = 0; i < 13; i++) { const a = i * 2.4 + v * .8, k = (i % 4) / 3, R = .07 + k * .13, h = .62 - k * .2 + (i % 3) * .03, d = V(Math.sin(a), 0, Math.cos(a)), t = V(d.x * R, h, d.z * R); L.push(tint(stemGeo(V(d.x * .03, .2, d.z * .03), V(d.x * R * .5, h * .82, d.z * R * .5), t, .0085), S)); L.push(leafGeo(t, V(d.x, .75 - k * .5, d.z), .2 + (i % 3) * .02, .062, 1.2 + k * .5, dk, lt)); }
  }
  const g = glue(L); PLANT.set(id, g); return g;
}
export function potted(k = 1, kind = pick([0, 0, 2, 3])) { // a loved houseplant
  const g = grp(), pot = mat(pick([0xb8582e, 0xe9e0cf, 0x2f6f8a, 0x8a3f5a]), { roughness: .75 }); M(new THREE.LatheGeometry([[.001, 0], [.105, 0], [.145, .18], [.166, .182], [.168, .222], [.146, .224], [.14, .2], [.001, .2]].map(q => new THREE.Vector2(...q)), 28), pot, 0, 0, 0, g); cyl(.143, .143, .012, mat(0x2a1a10, { roughness: 1 }), 0, .2, 0, g); cyl(.15, .13, .018, pot, 0, .009, 0, g);
  const p = M(plantGeo(kind, Math.floor(rand(3))), LEAF(), 0, 0, 0, g); p.rotation.y = rand(TAU); g.leaves = p; g.scale.setScalar(k); return g;
}
export function vine(len = 1.4) { // hanging stalk with leaves on stems
  const L = [], n = Math.round(len / .13), P = i => V(Math.sin(i * .55) * .05, -i * .13, Math.cos(i * .4) * .04); L.push(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => P(i))), n * 3, .009, 6), 0x5f7f34)); for (let i = 1; i <= n; i++) { const a = i * 2.4, p = P(i), d = V(Math.sin(a), .1, Math.cos(a)), t = p.clone().addScaledVector(d, .06); L.push(tint(stemGeo(p, p.clone().addScaledVector(d, .035).add(V(0, .02, 0)), t, .0045), 0x7f9a44), leafGeo(t, V(d.x, -.2, d.z), .13, .045, .9, 0x2f7d33, 0x8fd062)); } return M(glue(L), LEAF());
}
export function makeTuna() {
  const root = grp(), c = { root, wag: 1, t: 0, happy: 0 }; const fur = mat(0xe0a765, { roughness: .95 }), wh = mat(0xfff3dd, { roughness: .95 }), dk = mat(0x8a5528, { roughness: .95 }), blk = mat(0x0c0a0a, { roughness: .15 });
  // markings are painted into the coat, so nothing sticks out of the head
  const coat = draw => mat(0xffffff, { roughness: .95, map: tex(1024, 512, (g, W, H) => { g.fillStyle = '#e0a765'; g.fillRect(0, 0, W, H); draw(g, W, H); for (let i = 0; i < 5200; i++) { g.strokeStyle = pick(['rgba(120,70,25,.10)', 'rgba(255,240,210,.12)']); g.lineWidth = 1.4; const x = rand(W), y = rand(H); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3), y + rand(4, 11)); g.stroke(); } }) }), soft = (g, col, b) => { g.fillStyle = col; g.shadowColor = col; g.shadowBlur = b; };
  const face = coat((g, W, H) => { const x = W * .25; soft(g, '#a96a34', 30); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 74, H * .4, 44, 50, 0, 0, TAU); g.fill(); } soft(g, '#fff3dd', 14); g.beginPath(); g.moveTo(x - 10, H * .17); g.quadraticCurveTo(x, H * .13, x + 10, H * .17); g.bezierCurveTo(x + 20, H * .34, x + 34, H * .44, x + 92, H * .62); g.lineTo(x + 80, H * .84); g.lineTo(x - 80, H * .84); g.lineTo(x - 92, H * .62); g.bezierCurveTo(x - 34, H * .44, x - 20, H * .34, x - 10, H * .17); g.fill(); g.shadowBlur = 0; });
  c.body = grp(0, .42, 0, root); { const b = M(new THREE.SphereGeometry(1, 40, 30), coat((g, W, H) => { soft(g, '#fff3dd', 26); g.beginPath(); g.ellipse(W * .25, H * .66, W * .1, H * .27, 0, 0, TAU); g.fill(); g.fillRect(0, H * .84, W, H * .2); g.shadowBlur = 0; }), 0, 0, 0, c.body), p = b.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .1 * Math.sin(z * 2.2 + .3); p.setXYZ(i, x * .255 * k, y * .25 * k + z * .03, z * .47); } b.geometry.computeVertexNormals(); }
  c.legs = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = grp(x * .135, -.07, z * .25, c.body); if (z < 0) sph(.115, fur, 0, 0, .01, l, .8, 1.15, 1.15); else sph(.085, fur, 0, .02, 0, l, .9, 1.2, 1); cyl(.072, .054, .24, fur, 0, -.13, 0, l, 16); sph(.074, wh, 0, -.275, .03, l, .95, .66, 1.3); for (const k of [-1, 0, 1]) sph(.026, wh, k * .034, -.288, .115, l, 1, .85, 1); c.legs.push(l); }
  c.neck = cyl(.165, .2, .2, fur, 0, .17, .33, c.body); c.neck.rotation.x = .75;
  c.head = grp(0, .31, .45, c.body); sph(.25, face, 0, 0, 0, c.head, 1, .96, .94); sph(.125, wh, 0, -.07, .185, c.head, 1, .76, 1.12); for (const s of [-1, 1]) sph(.07, wh, s * .045, -.082, .262, c.head, 1, .82, .9); sph(.047, blk, 0, -.012, .322, c.head, 1.25, .85, .85); box(.008, .05, .008, blk, 0, -.06, .328, c.head); tube([[-.075, -.095, .3], [-.03, -.118, .322], [0, -.094, .33], [.03, -.118, .322], [.075, -.095, .3]], .0055, blk, c.head, false, 20);
  c.eyes = []; for (const s of [-1, 1]) { sph(.047, mat(0x4a2a12, { roughness: .2 }), s * .102, .052, .2, c.head, 1, 1.05, .7); const e = sph(.04, blk, s * .102, .052, .211, c.head, 1, 1.05, .7); c.eyes.push(e); sph(.013, glow(0xffffff, 1), s * .102 + .014, .07, .238, c.head); sph(.007, glow(0xffffff, .8), s * .102 - .012, .038, .238, c.head); const br = cap(.011, .04, dk, s * .105, .125, .2, c.head); br.rotation.z = Math.PI / 2 - s * .25;
    const er = M(new THREE.SphereGeometry(1, 24, 18), dk, s * .205, .1, -.015, c.head), p = er.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * .035 + s * .055 * (y < 0 ? -y * 1.1 : 0), y * .15 - .1, p.getZ(i) * (.085 + .025 * -y)); } er.geometry.computeVertexNormals(); er.rotation.z = s * .24; }
  c.tongue = rbox(.066, .018, .12, .009, mat(0xff7d8c), 0, -.142, .27, c.head); c.tongue.rotation.x = .62;
  c.tail = grp(0, .1, -.42, c.body); tube([[0, 0, 0], [0, .11, -.08], [0, .22, -.07], [0, .27, .0]], .045, fur, c.tail, false, 24); sph(.052, wh, 0, .275, .01, c.tail);
  const col = M(new THREE.TorusGeometry(.19, .024, 12, 40), mat(0xd3262f), 0, .15, .335, c.body); col.rotation.x = .8; const tag = cyl(.052, .052, .013, mat(0xffcc33, { metalness: 1, roughness: .25 }), 0, -.005, .47, c.body); tag.rotation.x = Math.PI / 2 - .2; const tl = sign('T', { w: .07, h: .07, fg: '#7a4a00', size: 800, px: 128 }); tl.position.set(0, -.005, .478); tl.rotation.x = -.2; c.body.add(tl);
  c.setFace = () => { }; c.update = dt => { c.t += dt; c.tail.rotation.z = Math.sin(c.t * (8 + c.happy * 16)) * (.35 + c.happy * .6) * c.wag; c.head.rotation.x = Math.sin(c.t * 2) * .04 + (c.headX || 0); c.head.rotation.z = Math.sin(c.t * 1.1) * .08 + (c.happy ? Math.sin(c.t * 9) * .1 * c.happy : 0) + (c.talking ? Math.sin(c.t * 20) * .06 : 0); c.tongue.position.y = -.142 + Math.sin(c.t * 10) * .008; c.body.position.y = .42 + Math.abs(Math.sin(c.t * 7)) * .05 * c.happy; if (c.walk) c.legs.forEach((l, i) => { l.rotation.x = Math.sin(c.t * 12 + (i % 3 ? Math.PI : 0)) * .6; }); else c.legs.forEach((l, i) => { l.rotation.x = c.sit ? (i % 2 ? 0 : -1.1) : i === 3 && c.happy > .75 ? Math.sin(c.t * 38) * .5 : 0; }); };
  return c;
}

// ---------- furniture & rig ----------
export function makeChair() { // sculpted white-frame ergonomic gaming chair, exposed spine and ribs
  const g = grp(), wh = mat(0x131418, { roughness: .38, metalness: .25 }), bl = mat(0x2f7fae, { roughness: .82 }), bk = mat(0x0a0b0d, { roughness: .5 }); // black frame, blue back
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
  // Wheel arches and panel gaps are cut in the body's shader from its own shape, so they stay perfectly crisp and flush at any distance.
  const bodyPaint = paint.clone(); bodyPaint.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    const side = [[.74, 1.2, .79, .9], [.79, .9, .79, .62], [.79, .62, .73, .435], [.73, .435, -.97, .435], [-.46, 1.2, -.46, .435], [-1.37, 1.2, -1.27, .94], [-1.27, .94, -1.03, .72], [-1.03, .72, -.97, .435], [1.93, .6, 2.28, .7], [-1.93, .6, -2.3, .72]], top = [[.745, .96, .665, 2.3], [.665, 2.3, .55, 2.345], [.55, 2.345, 0, 2.36]], f = q => q.map(v => v.toFixed(4)).join(',');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO; float gapV; float sg(vec2 p,vec4 s){vec2 a=s.xy,b=s.zw-a;p-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if(abs(vO.x)>.52&&min(length(vO.zy-vec2(1.47,.385)),length(vO.zy-vec2(-1.47,.385)))<.45)discard;
float dS=9.;if(abs(vO.x)>.62&&vO.y<1.13){${side.map(q => `dS=min(dS,sg(vO.zy,vec4(${f(q)})));`).join('')} if(vO.x<0.){vec2 q=abs(vO.zy-vec2(-1.86,.955))-vec2(.075,.055);dS=min(dS,abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.02));}}
if(vO.y>.9&&vO.z>.95){vec2 h=vec2(abs(vO.x),vO.z);${top.map(q => `dS=min(dS,sg(h,vec4(${f(q)})));`).join('')}}
float fw=length(fwidth(vO))*.6;gapV=1.-smoothstep(.0045-fw*.3,.0045+fw,dS);`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=1.-gapV*.97;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-gapV;material.specularColor*=1.-gapV;');
  };
  const Zr = -2.46, Zf = 2.47, WY = .385, WZ = 1.47, WR = .45, E = .28;
  const HW = mono([[-2.46, .8], [-2.42, .875], [-2.3, .925], [-2, .96], [-1.4, .985], [0, .985], [1.4, .985], [1.9, .965], [2.2, .92], [2.36, .865], [2.44, .8], [2.47, .75]]);
  const TOP = mono([[-2.46, 1.04], [-2.42, 1.1], [-2.3, 1.15], [-1, 1.155], [.6, 1.145], [.95, 1.14], [1.4, 1.125], [2, 1.085], [2.3, 1.035], [2.42, .985], [2.47, .945]]), /* sills */ BOT = mono([[-2.46, .42], [-2.35, .36], [-2, .32], [0, .28], [1.8, .28], [2.3, .25], [2.47, .3]]);
  const kx = y => 1 - .3 * Math.max(0, .42 - y) - .018 * Math.exp(-(((y - .62) / .13) ** 2)) + .008 * Math.exp(-(((y - .98) / .05) ** 2));
  const secX = (z, y) => { const a = TOP(z), b = BOT(z), t = Math.min(1, Math.abs((y - (a + b) / 2) / ((a - b) / 2))); return HW(z) * Math.pow(1 - Math.pow(t, 2 / E), E / 2) * kx(y); };
  const hoodY = (z, x) => { const a = TOP(z), b = BOT(z), t = Math.min(.999, Math.abs(x) / HW(z)); return (a + b) / 2 + (a - b) / 2 * Math.pow(1 - Math.pow(t, 2 / E), E / 2) + .03 * (1 - t * t) * clamp((z - .9) * 2, 0, 1); };
  const resample = (P, n) => { const L = [0]; for (let i = 1; i < P.length; i++) L[i] = L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const o = []; let j = 1; for (let i = 0; i <= n; i++) { const l = L[L.length - 1] * i / n; while (j < P.length - 1 && L[j] < l) j++; const t = (l - L[j - 1]) / (L[j] - L[j - 1] || 1); o.push([lerp(P[j - 1][0], P[j][0], t), lerp(P[j - 1][1], P[j][1], t)]); } return o; };
  const mesh = (pos, idx, m) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); return M(q, m, 0, 0, 0, g); };
  const loft = (zs, sec, n, m, caps) => { const pos = [], idx = [], N = n + 1; for (const z of zs) for (const [x, y] of resample(sec(z), n)) { pos.push(x, y, z); } for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * N + i, b = a + N; idx.push(a, a + 1, b, a + 1, b + 1, b); } if (caps) for (const j of [0, zs.length - 1]) { const c = pos.length / 3; for (let i = 0; i <= n; i++) { const q = (j * N + i) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); } const m0 = pos.length / 3; pos.push(0, .65, zs[j]); for (let i = 0; i < n; i++) j ? idx.push(m0, c + i, c + i + 1) : idx.push(m0, c + i + 1, c + i); } return mesh(pos, idx, m); };
  const skin = (f, nu, nv, m) => { const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const o = mesh(pos, idx, m); o.castShadow = false; return o; };
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  // lower body
  loft([...range(Zr, -2.3, 10), ...range(-2.27, 2.27, 150), ...range(2.3, Zf, 12)], z => { const a = TOP(z), b = BOT(z), P = []; for (let i = 0; i <= 360; i++) { const q = i / 360 * TAU, c = Math.cos(q), s = Math.sin(q), y = (a + b) / 2 + (a - b) / 2 * Math.sign(s) * Math.pow(Math.abs(s), E), x = Math.sign(c) * Math.pow(Math.abs(c), E) * HW(z) * kx(y); P.push([x, y + (s > 0 ? .03 * (1 - Math.min(1, Math.abs(x) / HW(z)) ** 2) * clamp((z - .9) * 2, 0, 1) * Math.pow(s, .3) : 0)]); } return P; }, 130, bodyPaint, true);
  box(1.08, .2, 4.1, bk, 0, .46, 0, g);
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
  g.lamps = glow(0xf4f9ff, 3); g.tails = glow(0xff0610, 1.25); g.lamps.side = g.tails.side = 2; const lens = new THREE.MeshPhysicalMaterial({ color: 0x42040a, roughness: .08, metalness: .2, clearcoat: 1, envMapIntensity: 1.6, side: 2 });
  for (const s of [-1, 1]) {
    // side glass, pillars, chrome surround
    skin((u, v) => { const z = lerp(z0, z1, u), y = lerp(Yb(z), Math.max(Yb(z) + .002, Yt(z)), v); return [s * (gx(z, y) + .005), y, z]; }, 60, 10, glass); for (const [a, b] of [[-.52, -.4], [-1.36, -1.28]]) skin((u, v) => { const z = lerp(a, b, u) - v * .03, y = lerp(Yb(z), Yt(z), v); return [s * (gx(z, y) + .009), y, z]; }, 2, 10, bk);
    const lp = []; for (let i = 0; i <= 26; i++) { const z = lerp(z1, z0, i / 26); lp.push([s * (gx(z, Yb(z)) + .008), Yb(z) - .004, z]); } for (let i = 0; i <= 30; i++) { const z = lerp(z0, z1 - .02, i / 30), y = Math.max(Yb(z) + .01, Yt(z)); lp.push([s * (gx(z, y) + .008), y + .004, z]); } tube(lp, .0105, cr, g, true, 180);
    const rl = []; for (let i = 0; i <= 14; i++) { const k = i / 14, z = lerp(.12, -1.98, k), x = lerp(.6, .57, k); rl.push([s * x, gy(z, x) + (i === 0 || i === 14 ? .0 : .055), z]); } tube(rl, .016, cr, g, false, 70);
    // doors, handles, trims
    for (const z of [-.24, -1.1]) { rbox(.02, .06, .19, .009, line, s * (secX(z, .99) - .002), .985, z, g); rbox(.028, .03, .2, .012, paint, s * (secX(z, .99) + .018), .995, z, g); }
    skin((u, v) => { const z = lerp(.66, -.9, u), y = lerp(.49, .512, v); return [s * (secX(z, y) + .012), y, z]; }, 20, 2, cr); skin((u, v) => { const z = lerp(1.005, -1.005, u), y = lerp(.285, .385, v); return [s * (secX(z, y) + .006), y, z]; }, 30, 5, bk);
    const mr = rbox(.235, .155, .13, .055, paint, s * 1.085, 1.225, .66, g); mr.rotation.y = s * .18; rbox(.195, .12, .02, .008, cr, s * 1.075, 1.225, .596, g).rotation.y = s * .18; rbox(.14, .016, .02, .006, g.lamps, s * 1.12, 1.195, .722, g).rotation.y = s * .25; const am = box(.17, .035, .06, bk, s * .96, 1.155, .68, g); am.rotation.z = s * .25;
    // rolled arch lips and dark wells
    for (const w of [WZ, -WZ]) { const LP = [[-.03, -.05], [-.012, -.004], [0, .009], [.013, .011], [.026, .005], [.034, -.002]]; skin((u, v) => { const a = lerp(-.21, Math.PI + .21, u), q = v * (LP.length - 1), i = Math.min(LP.length - 2, Math.floor(q)), r = WR + lerp(LP[i][0], LP[i + 1][0], q - i), z = w + Math.cos(a) * r, y = Math.max(.27, WY + Math.sin(a) * r); return [s * (secX(z, y) + lerp(LP[i][1], LP[i + 1][1], q - i)), y, z]; }, 72, 10, paint);
      const dk2 = new THREE.MeshBasicMaterial({ color: 0x030304, side: 2 }), wl = M(new THREE.CylinderGeometry(WR - .008, WR - .008, .37, 48, 1, true, -.2, Math.PI + .4), dk2, s * .75, WY, w, g); wl.rotation.z = Math.PI / 2; const bkp = M(new THREE.CircleGeometry(WR, 40, -.2, Math.PI + .4), dk2, s * .566, WY, w, g); bkp.rotation.y = Math.PI / 2; }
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
  // wheels: five twin-spoke alloys cut from one plate, dark barrel, real disc and caliper behind
  g.wheels = []; const ty = mat(0x0c0c0e, { roughness: .9 }), dk = mat(0x15171b, { metalness: .8, roughness: .35, side: 2 }), cut = mat(0xc9d0d8, { metalness: 1, roughness: .24 }), tp = [[.296, -.112], [.312, -.124], [.345, -.13], [.374, -.12], [.385, -.096], [.386, 0], [.385, .096], [.374, .12], [.345, .13], [.312, .124], [.296, .112]].map(q => new THREE.Vector2(...q)); cut.envMapIntensity = 1.9;
  const alloy = (w, depth) => { const S = new THREE.Shape(); S.absarc(0, 0, .293, 0, TAU); const off = r => lerp(.022, .052, (r - .08) / .19), th = (r, k) => Math.asin(Math.min(.95, Math.max(.0005, off(r) + k * w / 2) / r)); const win = (r0, r1, lo, hi) => { const h = new THREE.Path(), P = []; for (let i = 0; i <= 8; i++) { const r = lerp(r0, r1, i / 8); P.push([r, lo(r)]); } for (let i = 1; i < 10; i++) P.push([r1, lerp(lo(r1), hi(r1), i / 10)]); for (let i = 8; i >= 0; i--) { const r = lerp(r0, r1, i / 8); P.push([r, hi(r)]); } P.forEach(([r, a], i) => i ? h.lineTo(Math.cos(a) * r, Math.sin(a) * r) : h.moveTo(Math.cos(a) * r, Math.sin(a) * r)); h.closePath(); S.holes.push(h); };
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; win(.092, .272, r => a + th(r, 1), r => a + TAU / 5 - th(r, 1)); win(.12, .268, r => a - th(r, -1), r => a + th(r, -1)); } const G = new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: true, bevelSize: .0025, bevelThickness: .004, bevelSegments: 2, curveSegments: 60 }), p = G.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - .038 * (1 - Math.min(1, Math.hypot(p.getX(i), p.getY(i)) / .29) ** 1.6)); G.computeVertexNormals(); return G; };
  const backG = alloy(.036, .045), faceG = alloy(.021, .006), rotor = mat(0x7a8088, { metalness: 1, roughness: .32 }), calM = mat(0x9a1a1e, { roughness: .35 });
  for (const s of [-1, 1]) for (const z of [WZ, -WZ]) { const w = grp(s * .862, WY, z, g), T = M(new THREE.LatheGeometry(tp, 64), ty, 0, 0, 0, w); T.rotation.z = Math.PI / 2; const bar = M(new THREE.CylinderGeometry(.297, .297, .22, 56, 1, true), dk, 0, 0, 0, w); bar.rotation.z = Math.PI / 2; const f = grp(0, 0, 0, w); f.rotation.y = s * Math.PI / 2; M(backG, dk, 0, 0, .056, f); M(faceG, cut, 0, 0, .104, f); M(new THREE.TorusGeometry(.293, .0085, 10, 72), cut, 0, 0, .112, f); const hb = cyl(.034, .036, .02, dk, 0, 0, .078, f, 28); hb.rotation.x = Math.PI / 2; M(new THREE.TorusGeometry(.031, .003, 8, 28), cut, 0, 0, .089, f); for (let i = 0; i < 5; i++) { const a = (i + .5) * TAU / 5, n = cyl(.008, .008, .02, cut, Math.cos(a) * .058, Math.sin(a) * .058, .076, f, 6); n.rotation.x = Math.PI / 2; }
    const dc = cyl(.215, .215, .022, rotor, s * .87, WY, z, g, 48); dc.rotation.z = Math.PI / 2; const hat = cyl(.09, .09, .03, dk, s * .875, WY, z, g, 32); hat.rotation.z = Math.PI / 2; const ca = M(new THREE.TorusGeometry(.18, .034, 10, 20, 1), calM, s * .885, WY, z, g); ca.rotation.set(0, Math.PI / 2, 0); ca.rotation.x = z > 0 ? 0 : 0; g.wheels.push(w); }
  g.roll = d => g.wheels.forEach(w => { w.rotation.x += d / .385; }); g.paint = paint; return g;
}
export function makeCar(color) { const g = grp(), p = mat(color, { roughness: .3, metalness: .4 }), gl = mat(0x0a0f16, { roughness: .1 }); rbox(1.8, .62, 4.2, .2, p, 0, .62, 0, g); rbox(1.5, .55, 2.1, .22, gl, 0, 1.12, -.2, g); for (const s of [-1, 1]) { for (const z of [1.3, -1.3]) { const w = cyl(.34, .34, .24, mat(0x0c0c0e), s * .82, .34, z, g); w.rotation.z = Math.PI / 2; } box(.3, .12, .05, glow(0xff1525, 2.5), s * .65, .75, -2.1, g); box(.3, .12, .05, glow(0xfff2cc, 2.5), s * .65, .68, 2.1, g); } return g; }
export function makeJet() { // long-range business jet: swept wings behind the name, T-tail, rear engines
  const g = grp(), wh = new THREE.MeshPhysicalMaterial({ color: 0xf4f5f7, roughness: .24, metalness: .15, clearcoat: 1, side: 2 }), gr = new THREE.MeshPhysicalMaterial({ color: 0x137a3e, roughness: .25, metalness: .4, clearcoat: 1, side: 2 }), au = mat(0xd9a932, { metalness: 1, roughness: .25, side: 2 }), gl = mat(0x070b12, { roughness: .06, metalness: .5, side: 2 }), al = mat(0xb9c0c8, { metalness: 1, roughness: .28, side: 2 }), sm = mat(0x9aa1aa, { roughness: .6, side: 2 });
  const R = mono([[-8.6, .1], [-7.6, .36], [-6, .74], [-4.6, .99], [-3, 1.1], [0, 1.12], [4, 1.12], [5.2, 1.08], [6.1, .93], [6.9, .7], [7.5, .45], [7.85, .24], [8, .03]]), Y = z => (z > 5 ? -.24 * ((z - 5) / 3) ** 2 : z < -3.5 ? .5 * ((-3.5 - z) / 5.1) ** 1.8 : 0), S = (z, a, o = 0) => [Math.sin(a) * (R(z) + o), Math.cos(a) * (R(z) + o) + Y(z), z];
  const skin = (f, nu, nv, m) => { const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return M(q, m, 0, 0, 0, g); };
  const patch = (z0, z1, a0, a1, o, m, nu = 16, nv = 8) => { const f = (q, v) => typeof q === 'function' ? q(v) : q; const p = skin((u, v) => S(lerp(f(z0, v), f(z1, v), u), lerp(a0, a1, v), o), nu, nv, m); p.castShadow = false; return p; };
  skin((u, v) => S(lerp(-8.6, 8, 1 - (1 - v) ** 1.15), u * TAU), 56, 110, wh); sph(.1, al, 0, .5, -8.62, g);
  // aerofoil lofted through a list of sections: leading edge, chord, thickness, up vector
  const foil = (secs, m) => { const N = 28, A = []; for (let i = 0; i <= N; i++) { const q = i / N * TAU, c = (1 - Math.cos(q)) / 2, t = 2.97 * Math.sqrt(c) - 1.26 * c - 3.516 * c * c + 2.843 * c ** 3 - 1.036 * c ** 4; A.push([c, t * (q > Math.PI ? -.62 : 1) / 1.2]); } const o = skin((u, v) => { const q = v * (secs.length - 1), i = Math.min(secs.length - 2, Math.floor(q)), k = q - i, a = secs[i], b = secs[i + 1], e = A[Math.round(u * N)], c = lerp(a.c, b.c, k), t = lerp(a.t, b.t, k), n = a.n.clone().lerp(b.n, k).normalize(), p = a.p.clone().lerp(b.p, k); return [p.x + n.x * e[1] * t, p.y + n.y * e[1] * t, p.z - e[0] * c + n.z * e[1] * t]; }, N, (secs.length - 1) * 8, m); return o; };
  const sec = (x, y, z, c, t, n = V(0, 1, 0)) => ({ p: V(x, y, z), c, t, n }), fanT = tex(256, 256, c => { c.fillStyle = '#0a0c10'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); for (let i = 0; i < 22; i++) { c.rotate(TAU / 22); const q = c.createLinearGradient(-8, 0, 10, 0); q.addColorStop(0, '#20252c'); q.addColorStop(1, '#8f99a6'); c.fillStyle = q; c.beginPath(); c.moveTo(-3, -28); c.quadraticCurveTo(16, -80, 2, -126); c.lineTo(-13, -124); c.quadraticCurveTo(2, -80, -9, -28); c.fill(); } c.fillStyle = '#c9d0d8'; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill(); c.strokeStyle = '#15181d'; c.lineWidth = 5; c.beginPath(); for (let a = 0; a < 7; a += .2) c.lineTo(Math.cos(a) * a * 3.8, Math.sin(a) * a * 3.8); c.stroke(); }); g.fans = [];
  const belly = 1.98; patch(-8.2, 7.6, belly, TAU - belly, .004, gr, 90, 24); const nameT = sign('ZEK FORCE ONE', { w: 4.3, h: .46, fg: '#0f5e30', size: 118 }).material;
  for (const s of [-1, 1]) {
    foil([sec(s * .5, -.62, -.75, 4.0, .3), sec(s * 1.15, -.56, -1.15, 3.35, .24), sec(s * 2.9, -.38, -2.25, 2.1, .15), sec(s * 5.9, -.06, -4.05, 1.15, .08), sec(s * 6.4, .06, -4.4, .95, .065, V(-s * .5, 1, 0))], wh); foil([sec(s * 6.4, .06, -4.4, .95, .065, V(-s * .5, 1, 0)), sec(s * 6.62, .3, -4.62, .82, .055, V(-s, .35, 0)), sec(s * 6.84, 1.15, -5.15, .42, .035, V(-s, .2, 0))], gr);
    for (const [a, b] of [[1.5, 2.9], [3.05, 4.4]]) { const q = box(b - a, .012, .02, sm, 0, 0, 0, g), k = x => x < 2.9 ? [lerp(-4.35, -4.2, (x - 1.15) / 1.75), lerp(-.5, -.33, (x - 1.15) / 1.75)] : [lerp(-4.2, -5.02, (x - 2.9) / 3), lerp(-.33, -.03, (x - 2.9) / 3)], m0 = k(a), m1 = k(b); q.position.set(s * (a + b) / 2, (m0[1] + m1[1]) / 2 + .015, (m0[0] + m1[0]) / 2 + .32); q.rotation.y = s * Math.atan2(m0[0] - m1[0], b - a); q.rotation.z = s * .1; }
    const e = grp(s * 1.72, .62, -5.0, g), nc = M(new THREE.LatheGeometry([[.4, 1.28], [.455, 1.33], [.5, 1.25], [.55, .8], [.555, .1], [.5, -.7], [.4, -1.35], [.36, -1.38], [.35, -1.2]].map(q => new THREE.Vector2(...q)), 44), wh, 0, 0, 0, e); nc.rotation.x = Math.PI / 2; const lip = M(new THREE.TorusGeometry(.445, .045, 14, 48), al, 0, 0, 1.27, e); lip.scale.z = 1.3; const inl = cyl(.41, .41, .5, sm, 0, 0, 1.02, e, 40); inl.rotation.x = Math.PI / 2; inl.geometry = new THREE.CylinderGeometry(.41, .4, .5, 40, 1, true); const fn = M(new THREE.CircleGeometry(.41, 48), mat(0xffffff, { map: fanT, metalness: .6, roughness: .35 }), 0, 0, .86, e); g.fans.push(fn); const ex = cyl(.3, .22, .7, mat(0x4a4f57, { metalness: 1, roughness: .4 }), 0, 0, -1.4, e, 32); ex.rotation.x = Math.PI / 2; const band = M(new THREE.CylinderGeometry(.556, .556, .16, 44, 1, true), gr, 0, 0, .45, e); band.rotation.x = Math.PI / 2; foil([sec(s * .75, .55, -4.0, 1.7, .13), sec(s * 1.4, .6, -4.1, 1.6, .13)], wh);
    for (let k = 0; k < 11; k++) { const z = 4.05 - k * .62, a = 1.2; const rim = skin((u, v) => { const q = u * TAU; return S(z + Math.cos(q) * .15 * v, s * (a + Math.sin(q) * .185 * v), .006); }, 24, 3, al), w = skin((u, v) => { const q = u * TAU; return S(z + Math.cos(q) * .122 * v, s * (a + Math.sin(q) * .155 * v), .011); }, 24, 3, gl); rim.castShadow = w.castShadow = false; }
    patch(-8.0, 7.2, s * (belly - .055), s * (belly - .02), .007, au, 80, 1);
    const nm = skin((u, v) => { const z = s > 0 ? lerp(4.4, .1, u) : lerp(.1, 4.4, u); return S(z, s * lerp(1.89, 1.47, v), .008); }, 50, 8, nameT); nm.castShadow = false;
    for (const [z0, z1, a0, a1] of [[4.72, 4.74, .95, 1.86], [5.36, 5.38, .95, 1.86], [4.72, 5.38, .95, .966], [4.72, 5.38, 1.844, 1.86]]) if (s < 0) patch(z0, z1, s * a0, s * a1, .006, sm, 12, 12); // cabin door
    // cockpit glazing with body-coloured posts
    patch(v => 6.0 + .06 * v, v => 6.86 - .1 * v, s * .035, s * .56, .012, gl, 14, 10); patch(v => 5.96 + .02 * v, v => 6.72 - .2 * v, s * .62, s * 1.02, .012, gl, 14, 8); patch(v => 5.62 + .03 * v, v => 5.88 + .02 * v, s * .68, s * 1.0, .012, gl, 8, 6);
    foil([sec(0, 3.42, -7.55, 1.5, .11), sec(s * 1.4, 3.46, -8.05, 1.1, .08), sec(s * 2.7, 3.5, -8.55, .62, .05)], gr); sph(.05, glow(s > 0 ? 0xff2020 : 0x20ff50, 4), s * 6.5, .1, -4.45, g);
  }
  foil([sec(0, .55, -4.7, 3.6, .2, V(1, 0, 0)), sec(0, 1.1, -5.6, 2.8, .17, V(1, 0, 0)), sec(0, 3.45, -7.4, 1.65, .13, V(1, 0, 0))], gr); sph(.13, gr, 0, 3.45, -7.5, g, 1, .8, 2.2); for (const s of [-1, 1]) { const zt = sign('Z', { w: 1.1, h: 1.1, fg: '#ffd35a', size: 760 }); zt.position.set(s * .14, 2.1, -7.35); zt.rotation.y = s * Math.PI / 2; g.add(zt); } sph(.05, glow(0xff3030, 4), 0, 1.16, 1, g); box(.02, .25, .3, wh, 0, 1.2, 2.4, g);
  g.gear = grp(0, 0, 0, g); for (const [x, z, n] of [[0, 5.0, 1], [-1.25, -2.9, 2], [1.25, -2.9, 2]]) { cyl(.055, .055, 1.1, chrome(), x, -1.3, z, g.gear); const b = cyl(.03, .03, .8, al, x, -1.25, z + .22, g.gear); b.rotation.x = .5; for (let i = 0; i < 2; i++) { const w = cyl(.25, .25, .12, mat(0x0c0c0e), x + (i ? 1 : -1) * .1, -1.86, z, g.gear, 28); w.rotation.z = Math.PI / 2; const h = cyl(.12, .12, .125, al, x + (i ? 1 : -1) * .1, -1.86, z, g.gear, 20); h.rotation.z = Math.PI / 2; } }
  g.update = dt => g.fans.forEach(f => { f.rotation.z += dt * 9; }); return g;
}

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
