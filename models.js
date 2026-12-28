// Procedural models. Characters face +Z, feet at y=0.
import { THREE, renderer, V, rand, TAU, damp, clamp, lerp, pick, tween, wait, ease, sfx, shake, hitstop } from './core.js';
import { coolingBank } from './cooling.js';
import { cockpit } from './xc90.js';
import { parts, pcHardware, wheelTrim, mouldings, manorStonework } from './model-detail.js';
import { paintMap } from './gloss.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: 0, ...o });
export const glow = (color, i = 2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: i });
export const chrome = () => mat(0xdfe4ea, { metalness: 1, roughness: .16 });
export const M = (geo, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; };
export const box = (w, h, d, m, x, y, z, p) => M(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
export const rbox = (w, h, d, r, m, x, y, z, p) => M(new RoundedBoxGeometry(w, h, d, r < .04 ? 2 : r < .11 ? 3 : 4, r), m, x, y, z, p);
export const cyl = (r0, r1, h, m, x, y, z, p, seg = 24) => M(new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z, p);
export const sph = (r,m,x,y,z,p,sx=1,sy=1,sz=1) => {
  // Preserve smooth silhouettes on faces and other close-up forms.
  const size=r*Math.max(sx,sy,sz), n=size<.035?12:size<.105?18:28;
  const o=M(new THREE.SphereGeometry(r,n,Math.round(n*.71)),m,x,y,z,p);
  o.scale.set(sx,sy,sz);
  return o;
};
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
// Weld parts that never move on their own into one mesh per material. `keep`: objects (and everything under them) left alone.
export function fuse(root, keep = [], shallow = false) {
  const by = new Map(), skip = new Set(keep), plain = THREE.Material.prototype.onBeforeCompile;
  const visit = (o, m) => { if (skip.has(o) || !o.visible) return; const k = o.material; if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.children.length && !Array.isArray(k) && !k.transparent && k.onBeforeCompile === plain && !o.renderOrder && m.determinant() > 0) { const id = [k.uuid, o.castShadow, o.receiveShadow, Object.keys(o.geometry.attributes).sort()].join(); by.has(id) ? by.get(id).push([o, m]) : by.set(id, [[o, m]]); } if (!shallow || o === root) for (const c of o.children) { c.updateMatrix(); visit(c, m.clone().multiply(c.matrix)); } };
  visit(root, new THREE.Matrix4());
  for (const L of by.values()) { if (L.length < 2) continue; const g = mergeGeometries(L.map(([o, m]) => { const q = o.geometry.clone().applyMatrix4(m); if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); q.morphAttributes = {}; return q; })); if (!g) continue; const a = L[0][0], n = new THREE.Mesh(g, a.material); n.castShadow = a.castShadow; n.receiveShadow = a.receiveShadow; for (const [o] of L) o.removeFromParent(); root.add(n); }
  return root;
}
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
  const mood = e.split('+')[0], talk = e.endsWith('+');
  // eyes
  for (const [i, x] of [L, R].entries()) {
    const s = i ? 1 : -1;
    const flat = style.shut && mood !== 'shock'; if (flat) px(x - 7, Y + 1, 15, 3); // two straight lines, until something shocks her
    else if (blink===2 && !['happy', 'dead', 'smug', 'shock'].includes(mood)) { line(x - 5, Y + 2, x + 5, Y + 2, 2); continue; }
    if (flat) { /* already drawn */ } else if (mood === 'happy') { line(x - 6, Y + 4, x, Y - 3, 3); line(x, Y - 3, x + 6, Y + 4, 3); }
    else if (mood === 'dead') { line(x - 5, Y - 5, x + 5, Y + 5, 3); line(x + 5, Y - 5, x - 5, Y + 5, 3); }
    else if (mood === 'smug') { oval(x, Y + 2, 6, 5); px(x - 7, Y - 5, 15, 5, style.skin); line(x - 7, Y - 1, x + 7, Y - 1, 2); px(x + 1, Y + 2, 3, 3, '#fff'); }
    else if (mood === 'shock') { oval(x, Y, 8, 10, '#0a0a0a'); oval(x, Y, 6, 8, '#fff'); oval(x, Y, 2, 2); }
    else {
      const half=blink===1;
      oval(x,Y+(half?2:0),z?6:4,half?3:z?10:6);
      if (half) { px(x+1,Y+1,2,2,'#fff'); continue; }
      if (z) { oval(x + 2, Y - 4, 2, 3, '#fff'); px(x - 3, Y + 3, 2, 3, '#fff'); px(x - 1, Y + 6, 3, 1, '#cfcfcf'); }
      else { px(x, Y - 4, 3, 3, '#fff'); }
    }
    if (mood === 'rage' || mood === 'angry') line(x + s * 9, Y - 16, x - s * 5, Y - 9, 4, z ? '#0a0a0a' : style.brow);
    else if (mood === 'worry') line(x + s * 8, Y - 9, x - s * 4, Y - 14, 3, style.brow || '#0a0a0a');
    else if (!z) line(x - 5, Y - (style.shut && !flat ? 16 : 11), x + 5, Y - (style.shut && !flat ? 16 : 11), style.browT || 2, style.brow);
  }
  if (style.glasses) for (const x of [L, R]) { g.strokeStyle = style.glasses; g.lineWidth = 2; g.beginPath(); g.arc(x + .5, Y + .5, 10, 0, TAU); g.stroke(); line(L + 11, Y - 1, R - 11, Y - 1, 2, style.glasses); }
  // cheeks
  if (z || style.blush) for (const [i, x] of [12, 59].entries()) {
    if (z) { let ox, oy; for (let a = 0; a < 13; a += .22) { const r = .5 + a * .52, X = x + Math.cos(a * (i ? -1 : 1)) * r, Yy = Y + 21 + Math.sin(a) * r; if (ox !== undefined) line(ox, oy, X, Yy, 1, mood === 'rage' ? '#d61f1f' : '#e07a72'); ox = X; oy = Yy; } }
    else oval(x, Y + 18, 4, 2, 'rgba(230,110,100,.6)');
  }
  // mouth
  const m = Y + 20;
  if (talk) {
    const open=e.endsWith('++'), h=open?6:3;
    oval(35,m+5,open?6:8,h);
    if (open) px(31,m,9,2,'#fff');
    oval(35,m+4+h,open?4:3,open?2:1,'#e0605e');
  }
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
  podium: { aL: [-.75, 0, .3], aR: [-.75, 0, -.3], eL: -.75, eR: -.75, lL: 0, lR: 0, kL: 0, kR: 0 },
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
    c.joints['l' + k] = l; c.joints['k' + k] = n; for (const q of [a, e, h, l, n, f]) fuse(q, [], true);
  }
  c.head = grp(0, hip + torso + headR * .84 - hip, 0, c.torso); c.headR = headR;
  // face
  const cv = document.createElement('canvas'); cv.width = cv.height = PX; const fg = cv.getContext('2d'), ft = new THREE.CanvasTexture(cv);
  ft.magFilter = THREE.NearestFilter; ft.minFilter = THREE.LinearFilter; ft.generateMipmaps = false; ft.colorSpace = THREE.SRGBColorSpace;
  c.faceMat = new THREE.MeshStandardMaterial({ map: ft, transparent: true, roughness: .75, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -2 });
  // Put a hand on a world-space point: c.reach.R = { p: Vector3, w: 0..1 }. Two-bone solve, elbows down and out.
  c.reach = { L: null, R: null }; const tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), tv = V(), te = V(), tp = V(), th = V();
  const solveArm = (s, g) => {
    const a = c.joints['a' + s], e = c.joints['e' + s]; c.torso.updateWorldMatrix(true, false); c.torso.worldToLocal(tv.copy(g.p)).sub(a.position); // Lock the palm center to the handlebar. Other reaches target the knuckles.
    const grip = g === c.hands[s], forearm = grip ? .98 : 1.02;
    const reach = arm * (grip ? (1 + forearm) * .998 : 2);
    const st = 1 + (clamp(tv.length() / reach, 1, 1.55) - 1) * g.w, la = arm * st, lb = arm * forearm * st;
    a.scale.setScalar(st); const d = clamp(tv.length(), .06, (la + lb) * .998), bend = Math.acos(clamp((d * d - la * la - lb * lb) / (2 * la * lb), -1, 1)); tv.normalize();
    th.set(0, -la - lb * Math.cos(bend), lb * Math.sin(bend)).normalize(); tq.setFromUnitVectors(th, tv); te.set(0, -1, 0).applyQuaternion(tq); te.addScaledVector(tv, -te.dot(tv)); tp.set(s === 'L' ? .7 : -.7, -1, -.4); tp.addScaledVector(tv, -tp.dot(tv)); const ang = Math.atan2(tv.dot(te.clone().cross(tp)), te.dot(tp)); tq2.setFromAxisAngle(tv, ang); tq.premultiply(tq2); a.quaternion.slerp(tq, g.w); e.rotation.x = lerp(e.rotation.x, -bend, g.w);
  };
  c.hands = { L: { p: V(), w: 0, fresh: true }, R: { p: V(), w: 0, fresh: true } }; let shown = ''; c.expr = 'w';
  c.setFace = e => { c.expr = e; };
  const pose = { ...structuredClone(POSES.stand) };
  c.pose = (n, snap) => { c.poseName = n; if (snap) { const p = structuredClone(POSES[n]); Object.assign(pose, p); } };
  let speech = 0, stride = c.t, lift = 0;
  let articulation=0, wasWalking=false;
  c.update = dt => {
    // Keep the stride phase continuous when the actor changes speed.
    stride += dt * 10 * c.walk;
    lift = damp(lift, c.walk ? 1 : 0, 18, dt);
    speech = damp(speech, c.talking ? 1 : 0, c.talking ? 18 : 10, dt);
    c.t += dt; const P = POSES[c.poseName], k = 1 - Math.exp(-c.speed * dt), J = c.joints, w = Math.sin(stride) * .6 * lift;
    for (const s of ['aL', 'aR']) for (let i = 0; i < 3; i++) pose[s][i] = lerp(pose[s][i], P[s][i], k);
    for (const s of ['eL', 'eR', 'lL', 'lR', 'kL', 'kR']) pose[s] = lerp(pose[s], P[s], k);
    const tk = speech * (.043 * Math.sin(c.t * 8.7) + .021 * Math.sin(c.t * 13));
    J.aL.rotation.set(pose.aL[0] - w + tk, pose.aL[1], pose.aL[2]); J.aR.rotation.set(pose.aR[0] + w - tk, pose.aR[1], pose.aR[2]);
    J.eL.rotation.x = pose.eL; J.eR.rotation.x = pose.eR; J.lL.rotation.x = pose.lL + w; J.lR.rotation.x = pose.lR - w;
    J.kL.rotation.x = pose.kL; J.kR.rotation.x = pose.kR;
    // Lift the trailing heel on the forward swing. Release the ankles for
    // scripted stairs, seated poses and the Segway's inverse kinematics.
    const walking=c.walk && c.poseName==='stand';
    if (walking) {
      const phase=Math.cos(stride)*lift;
      const plant=(leg,knee,foot,s)=>{
        const flex=Math.max(0,-phase*s);
        leg.rotation.x-=.37*flex;
        knee.rotation.x+=.84*flex;
        foot.rotation.x=-leg.rotation.x-knee.rotation.x+.48*flex;
      };
      plant(J.lL,J.kL,c.footL,1);
      plant(J.lR,J.kR,c.footR,-1);
      c.torso.rotation.y=.12*w;
      c.body.position.x=.024*phase;
    } else if (wasWalking) {
      c.torso.rotation.y=c.body.position.x=c.footL.rotation.x=c.footR.rotation.x=0;
    }
    wasWalking=walking;
    if (c.rides && c.poseName === 'ride') {
      // Equal leg lengths. Flex both knees without sliding or pitching the feet.
      const a = .12 + (c.compression || 0);
      c.pelvis.position.y = hip - (thigh + shin) * (1 - Math.cos(a));
      for (const s of ['L', 'R']) {
        J['l' + s].rotation.x = -a;
        J['k' + s].rotation.x = 2 * a;
        c['foot' + s].rotation.x = -a;
      }
    } else if (c.rides) {
      c.pelvis.position.y = hip;
      c.footL.rotation.x = c.footR.rotation.x = 0;
    }
    c.torso.scale.y=1+Math.sin(c.t*2.2)*.012;
    // Lower the hips at full extension to keep the planted sole down.
    c.body.position.y=walking ? (thigh+shin)*(Math.cos(w)-1)+.009*lift : 0;
    if (c.rides) { c.rides.updateWorldMatrix(true, false); tv.setFromMatrixPosition(c.rides.matrixWorld); c.root.updateWorldMatrix(true, false); th.setFromMatrixPosition(c.root.matrixWorld); const on = Math.hypot(tv.x - th.x, tv.z - th.z) < .12 && Math.abs(tv.y - th.y) < .4; for (const s of ['L', 'R']) { const q = c.hands[s], to = on && (c.poseName === 'ride' || (s === 'L' && /phone/i.test(c.poseName))) ? 1 : 0; q.w = dt > 0 && !q.fresh ? lerp(q.w, to, 1 - Math.exp(-14 * dt)) : to; q.fresh = false; if (q.w > .01) { c.rides.grips[s].getWorldPosition(q.p); solveArm(s, q); } else J['a' + s].scale.setScalar(1); } } // hands on the Segway
    for (const s of ['L', 'R']) if (c.reach[s] && c.reach[s].w > 0) solveArm(s, c.reach[s]); else if (c.rides) continue; else c.joints['a' + s].scale.setScalar(1);
    const nod = Math.sin(c.t * 8.6) * .038 + Math.sin(c.t * 5.15) * .022;
    c.head.rotation.x = (c.headX || 0) + lerp(Math.sin(c.t * 1.3) * .015, nod, speech);
    c.head.rotation.z = (c.headZ || 0) + (walking ? .034*Math.cos(stride)*lift : 0) + speech * Math.sin(c.t * 4.3) * .039;
    c.head.rotation.y = c.headY || 0;
    // Dialogue supplies the actual syllable timing. Scripted background
    // conversations can still animate without an active dialogue box.
    const speaking = c.talking && (c.syllable == null ? Math.sin(c.t * 22) > 0 : c.syllable > 0);
    articulation=damp(articulation,speaking?1:0,speaking?34:23,dt);
    const mouth=articulation>.62? '++':articulation>.19? '+':'';
    const blinkTime=c.t%3.7;
    const e=c.expr+mouth, b=blinkTime<.055?2:blinkTime<.1||blinkTime>3.66?1:0, id=e+b;
    if(c.peak) c.peak.rotation.x=damp(c.peak.rotation.x,
      .012*Math.sin(c.t*2.2)+.35*tk+(walking ? .07*Math.cos(stride-.6)*lift : 0),12,dt);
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
  const skin = mat(0xf3cfaa, { roughness: .62 }), hoodCol = outfit === 'jiggly' ? 0xffa3c7 : outfit === 'dad' ? 0x4d6b3c : 0x1f8f4b, hood = mat(hoodCol, { roughness: .69, side: 2 });
  const top = mat(O[0], { roughness: .7 });
  // A fine two-tone knit. Mipmaps average the fibres in wide shots.
  const weave=tex(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#f7f7f7';ctx.fillRect(0,0,w,h);
    for(let y=-4;y<h;y+=4)for(let x=0;x<w;x+=4){
      ctx.fillStyle='#e6e6e6';ctx.fillRect(x,y,1,2);ctx.fillRect(x+2,y+2,1,2);
      ctx.fillStyle='#fff';ctx.fillRect(x+1,y,1,2);
    }
  },{repeat:[3,2]});
  // Keep the albedo free for scene-specific wardrobe textures.
  top.bumpMap=weave;
  top.bumpScale=.0016;
  const c = rig({ thigh: .19, shin: .19, torso: .5, headR: .47, sw: .25, arm: .21, armR: .072, legR: .095, skinM: skin, sleeve: top, pants: mat(O[1], { roughness: .75 }), bare: outfit !== 'exec' && outfit !== 'dad', footM: mat(0xf8c873, { roughness: .55 }), shoe: mat(outfit === 'dad' ? 0xf2f2f0 : 0x0b0b0e, { roughness: outfit === 'dad' ? .6 : .15 }), face: { zek: true, skin: '#f3cfaa' } });
  const T = c.torso; const belly = sph(.27, top, 0, .22, 0, T, 1, 1.05, .88); c.belly = belly;
  if (outfit === 'suit' || outfit === 'chef') { const b = M(new THREE.TorusGeometry(.245, .03, 10, 30), mat(0x6b3a1a), 0, .1, 0, T); b.rotation.x = Math.PI / 2; b.scale.y = .9; rbox(.1, .08, .03, .012, mat(0xf0c040, { metalness: 1, roughness: .25 }), 0, .1, .235, T); }
  // gold ticker chain
  if (outfit !== 'exec' && outfit !== 'dad') { const ch = M(new THREE.TorusGeometry(.17, .017, 8, 30), mat(0xffcc33, { metalness: 1, roughness: .2 }), 0, .4, .07, T); ch.rotation.x = 1.1; cyl(.05, .05, .02, mat(0xffcc33, { metalness: 1, roughness: .2 }), 0, .3, .25, T).rotation.x = Math.PI / 2; }
  if (outfit === 'exec') { sph(.2, mat(0xf5f5f5), 0, .26, .055, T, .55, 1.1, 1); 
    // cloth cut to the chest: every point sits just off whichever is further out, jacket or shirt, so nothing sinks in
    const surf = (x, y) => Math.max(.2376 * Math.sqrt(Math.max(0, 1 - (x / .27) ** 2 - ((y - .22) / .2835) ** 2)), .055 + .2 * Math.sqrt(Math.max(0, 1 - (x / .11) ** 2 - ((y - .26) / .22) ** 2)));
    const drape = (rows, m, lo, hi) => { const P = [], I = [], N = 28, B = 10; for (let j = 0; j <= N; j++) { const u = j / N * (rows.length - 1), a = Math.min(rows.length - 2, Math.floor(u)), k = u - a, [cx, y, w] = [0, 1, 2].map(q => lerp(rows[a][q], rows[a + 1][q], k)); for (let i = 0; i <= B; i++) { const e = i / B * 2 - 1, x = cx + e * w; P.push(x, y, surf(x, y) + lerp(hi, lo, e * e)); } } for (let j = 0; j < N; j++) for (let i = 0; i < B; i++) { const a = j * (B + 1) + i, b = a + B + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return M(g, m, 0, 0, 0, T); };
    const silk = mat(0xff6a1a, { roughness: .45, side: 2 }); drape([[0, .385, .017], [0, .3, .026], [0, .2, .036], [0, .115, .044], [0, .06, .001]], silk, .007, .015); drape([[0, .425, .03], [0, .4, .029], [0, .375, .018]], silk, .012, .03);
    for (const s of [-1, 1]) drape([[s * .118, .4, .03], [s * .1, .32, .036], [s * .078, .22, .03], [s * .056, .12, .008]], mat(0x14171f, { side: 2, roughness: .5 }), .004, .008); }
  if(outfit==='chef'){
    const jacket=parts();
    for(const side of [-1,1]){
      const seam=[];
      for(let i=0;i<=10;i++){
        const y=.14+i*.024,x=.101*side;
        const z=.2376*Math.sqrt(1-(x/.27)**2-((y-.22)/.2835)**2);
        seam.push([x,y,z+.001]);
        if(i%5===0)jacket.drum(0x282733,.016,.016,.014,12,x,y,z+.004,Math.PI/2);
      }
      jacket.line(0xb8b3aa,.004,seam);
    }
    jacket.mount(T,'Double-breasted jacket');
  }
  if(outfit==='suit'||outfit==='chef'||outfit==='jiggly'){
    const p=parts();
    p.ring(0xffdf78,.044,.004,26,0,.3,.261);
    p.line(0x96561e,.005,[[-.022,.283,.262],[-.006,.302,.262],[.005,.293,.262],[.023,.318,.262]],6);
    p.box(0x96561e,.018,.007,.004,.018,.317,.262);
    if(outfit!=='jiggly'){
      p.box(0x663816,.067,.046,.011,0,.1,.25);
      p.box(0xffdf78,.047,.009,.009,.016,.1,.259);
    }
    p.mount(T,'Engraved ticker and buckle',.46,.32);
  }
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
  tube(rp, r * .062, hood, H, true, 72);
  const peak = (h, rad, x, y, z, lx, lz, rz) => {
    const sides = 26, g = new THREE.ConeGeometry(rad, h, sides, 14, true);
    const { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + h / 2) / h, bulge = 1 + Math.sin(t * Math.PI) * .25;
      p.setX(i, p.getX(i) * bulge + lx * t * t);
      p.setZ(i, p.getZ(i) * bulge + lz * t * t);
    }
    g.computeVertexNormals();
    // Fade into the round hood where each point emerges from the shell.
    const axis = V(0, 0, 1), offset = V(x, y, z + r * .1).applyAxisAngle(axis, -rz);
    const radial = V(), normal = V();
    for (let i = 0; i < p.count; i++) {
      radial.fromBufferAttribute(p, i).add(offset);
      const blend = THREE.MathUtils.smoothstep(radial.length() / r, 1.08, 1.26);
      normal.fromBufferAttribute(n, i);
      radial.normalize().lerp(normal, blend).normalize();
      n.setXYZ(i, radial.x, radial.y, radial.z);
    }
    // ConeGeometry duplicates the first vertex of each ring at the UV wrap.
    for (let i = 0; i < n.count; i += sides + 1) {
      normal.fromBufferAttribute(n, i).add(radial.fromBufferAttribute(n, i + sides)).normalize();
      n.setXYZ(i, normal.x, normal.y, normal.z);
      n.setXYZ(i + sides, normal.x, normal.y, normal.z);
    }
    const o = M(g, hood, x, y, z, H);
    o.rotation.z = rz;
    return o;
  };
  c.peak = peak(r * 1.25, r * .78, 0, r * 1.05, -r * .12, -r * .55, -r * .18, .06);
  peak(r * .85, r * .4, -r * .83, r * .62, -r * .16, -r * .1, 0, .62); peak(r * .85, r * .4, r * .83, r * .62, -r * .16, r * .1, 0, -.62);
  sph(r * .8, hood, 0, -r * .62, -r * .1, H, 1, .55, .9);
  if (outfit === 'chef') { const w = mat(0xffffff, { roughness: .9 }); c.peak.visible = false; cyl(.24, .23, .24, w, 0, r * 1.2, -.05, H); for (let i = 0; i < 7; i++) sph(.145, w, Math.cos(i / 7 * TAU) * .17, r * 1.53, -.05 + Math.sin(i / 7 * TAU) * .17, H); sph(.18, w, 0, r * 1.65, -.05, H); }
  // Flat-top shades: black frame, black bar, black lenses. One glint, for business.
  c.shades = grp(0, 0, 0, H); { const fr = mat(0x07070a, { roughness: .14, metalness: .35 }), au = mat(0x0b0b0e, { metalness: .8, roughness: .12, envMapIntensity: 1.6 }), Zs = (x, y, o) => r * .2 + r * .962 * Math.sqrt(Math.max(.02, 1 - (x / (r * .893)) ** 2 - (y / (r * .998)) ** 2)) + o; fr.envMapIntensity = 1.8;
    const PG = [[.03, .196], [.336, .232], [.352, .15], [.272, -.012], [.112, -.03], [.036, .085]], RD = [.022, .03, .04, .055, .055, .035], OL = (() => { const P = [], n = PG.length; PG.forEach((p, i) => { const a = PG[(i + n - 1) % n], b = PG[(i + 1) % n], f = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(.48, RD[i] / d); return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]; }, A = f(a), B = f(b); for (let j = 0; j <= 7; j++) { const t = j / 7, u = 1 - t; P.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); } }); return P; })(), CX = .195, CY = .108;
    const ln = new THREE.MeshPhysicalMaterial({ color: 0x020203, roughness: .06, metalness: .1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .8, side: 2 }), gt = tex(512, 64, (g, W) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, 64); const q = g.createLinearGradient(200, 0, 312, 0); q.addColorStop(0, '#000'); q.addColorStop(.5, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(200, 0, 112, 64); }); gt.wrapS = THREE.ClampToEdgeWrapping; const gm = new THREE.MeshBasicMaterial({ map: gt, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: 2 });
    const lens = (s, off, m, sk) => { const pos = [], uv = [], idx = [], A = OL.length, B = 8; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const [px, py] = OL[i % A], k = j / B, x = CX + (px - CX) * k, y = CY + (py - CY) * k; pos.push(s * x, y, Zs(x, y, off + .014 * (1 - k * k))); uv.push((s * x + .36) / .72 + sk * (y - CY) * 1.3, (y + .035) / .275); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const o = M(g, m, 0, 0, 0, c.shades); o.castShadow = m === ln; return o; };
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, map: tex(128, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); for (const [n, l, w] of [[4, 62, 5], [4, 30, 4]]) { for (let i = 0; i < n; i++) { g.rotate(TAU / 4); const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.lineTo(l, 0); g.lineTo(0, w); g.fill(); } g.rotate(TAU / 8); } }) })); star.position.set(.31, .215, Zs(.31, .215, .075)); c.shades.add(star);
    for (const s of [-1, 1]) { lens(s, .034, ln, 0); const gl = lens(s, .038, gm, .5); if (s > 0) gl.onBeforeRender = () => { const t = (performance.now() / 1000) % 3.4; gt.offset.x = .75 - t * 1.6; const k = Math.max(0, 1 - Math.abs(t - .95) / .32); star.scale.setScalar(.001 + k * .25); star.material.rotation = t * 1.2; };
      const rm = OL.filter((_, i) => i % 2 === 0).map(([x, y]) => { const X = CX + (x - CX) * 1.03, Yy = CY + (y - CY) * 1.03; return [s * X, Yy, Zs(X, Yy, .032)]; }); tube(rm, .0135, fr, c.shades, true, 130);
      const x = .345, y = .19, z0 = Zs(x, y, .03); tube([[s * x, y, z0], [s * (x + .034), y + .002, z0 - .04], [s * r * .82, y - .004, r * .64]], .017, fr, c.shades, false, 18); const pl = rbox(.012, .03, .075, .004, au, s * (x + .047), y, z0 - .07, c.shades); pl.rotation.y = s * .28; }
    const top = []; for (let i = -9; i <= 9; i++) { const x = i / 9 * .338, a = Math.abs(x), y = a < .03 ? .2 : lerp(.2, .24, (a - .03) / .308); top.push([x, y + .006, Zs(a, y, .042)]); } tube(top, .0085, au, c.shades, false, 90); tube([[-.045, .128, Zs(.045, .128, .036)], [0, .142, Zs(0, .142, .046)], [.045, .128, Zs(.045, .128, .036)]], .0095, au, c.shades, false, 14); } c.shades.visible = false;
  // The hood shell and side peaks move together. Leave the soft tip independent.
  fuse(H,[c.peak,c.shades],true);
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
export { rig, hairShell, mono, LINE, sstep, strand }; // for characters that live in their own files
export function makePerson(kind) {
  const P = {
    ben: { skin: 0xe9b48c, top: 0x17181c, pants: 0x34486b, shoe: 0xf0f0f0, brow: '#4a2a14', hair: 0x5c3519, browT: 2, glasses: '#15100c' },
    doc: { skin: 0xc48a5c, top: 0xe9edf0, pants: 0x2b2f38, shoe: 0x111111, brow: '#08080a', hair: 0x0a0a0d, browT: 4 },
    plan: { skin: 0xd9a27a, top: 0x3f7d3a, pants: 0x4a3a2a, shoe: 0x3a2314, brow: '#3a2a20', hair: 0x4a3222, glasses: '#caa23a' },
    lisa: { skin: 0xf0c8a4, top: 0x17181d, pants: 0x17181d, shoe: 0x0a0a0a, brow: '#1a1412', hair: 0x191413, blush: true, shut: true },
    earl: { skin: 0xd99a78, top: 0x3d3a34, pants: 0x283247, shoe: 0x3a2314, brow: '#7a7468', hair: 0x9a948a, browT: 4, wide: 1.35 },
    caleb: { skin: 0xe5ac81, top: 0xfaf7ed, pants: 0x192e49, shoe: 0x2181b8, brow: '#442a19', hair: 0x492d1a },
    suit: { skin: pick([0xe9b48c, 0xb97f56, 0x8a5a3a, 0xf0c8a4]), top: 0x2b3140, pants: 0x2b3140, shoe: 0x0a0a0a, brow: '#2a1c12', hair: pick([0x2a1c12, 0x8a8a8a, 0x5a3a1c]) },
    jensen: { skin: 0xe6b98e, top: 0x0b0b0d, pants: 0x0e0e11, shoe: 0x0a0a0a, brow: '#6d6f73', hair: 0xb7babf, glasses: '#2a2c30' },
    soldier: { skin: pick([0xd9a878, 0xcf9a68, 0xc48c5a]), top: 0x5b6539, pants: 0x4b5531, shoe: 0x1a1510, brow: '#17110d', hair: 0x100d0c, browT: 3 },
    pilot: { skin: 0xc98d62, top: 0xf4f4f4, pants: 0x14203a, shoe: 0x0a0a0a, brow: '#20140c', hair: 0x20140c },
  }[kind];
  const w = P.wide || (kind === 'doc' ? 1.13 : 1), skin = mat(P.skin, { roughness: .62 }), top = mat(P.top, kind === 'lisa' ? { roughness: .38 } : kind === 'jensen' ? { roughness: .27, envMapIntensity: 2.4 } : {}), hair = mat(P.hair, { roughness: .62 });
  const c = rig({ thigh: .36, shin: .36, torso: .56, headR: .33, sw: .27 * w, arm: .29, armR: kind === 'doc' ? .082 : .075, legR: .1, skinM: skin, sleeve: kind === 'caleb' ? skin : top, cuff: ['suit', 'lisa'].includes(kind) ? mat(0xf4f4f4) : 0, pants: kind === 'caleb' ? skin : mat(P.pants), shoe: mat(P.shoe, { roughness: .4 }), sole: mat(['ben', 'caleb'].includes(kind) ? 0xffffff : 0x17120e), face: { skin: '#' + P.skin.toString(16).padStart(6, '0'), brow: P.brow, browT: P.browT, glasses: P.glasses, blush: P.blush, shut: P.shut } });
  const T = c.torso, H = c.head, r = c.headR, short = mono(LINE.short), beard = mono(LINE.beard);
  // a chest with shoulders and a waist rather than a pill
  if (kind !== 'doc') { const t = M(new THREE.LatheGeometry([[.001, -.11], [.2, -.1], [.222, -.03], [.214, .1], [.224, .24], [.245, .36], [.24, .44], [.19, .52], [.1, .575], [.001, .585]].map(q => new THREE.Vector2(...q)), 40), top, 0, 0, 0, T); t.scale.set(w * 1.13, 1, .76 * (P.wide || 1)); } cyl(kind === 'doc' ? .1 : .082, kind === 'doc' ? .115 : .095, .16, skin, 0, .56, 0, T);
  sph(r, skin, 0, 0, 0, H, .95, 1.05, .95); c.facePatch(r * .965, r * 1.066, r * .967, 0);
  sph(.05, skin, 0, -.02, r * .97, H, .8, .8, 1); for (const s of [-1, 1]) { sph(.062, skin, s * r * .955, 0, -.01, H, .45, 1.05, .8); sph(.034, mat(new THREE.Color(P.skin).multiplyScalar(.75)), s * r * 1.02, 0, .005, H, .3, 1, .7); }
  // open-front shell that wraps the torso (vests, jackets)
  const shell = (prof, m, sx, sz, gap, z = 0) => { m.side = 2; const o = M(new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), 40, gap, TAU - gap * 2), m, 0, 0, z, T); o.scale.set(sx, 1, sz); return o; };
  const lapels = (m, shirt, tie) => { sph(.2, shirt, 0, .32, .045, T, .52, 1.12, .74); if (tie) { const t = M(new THREE.ConeGeometry(.042, .3, 4), tie, 0, .3, .2, T); t.rotation.x = .08; t.scale.z = .5; sph(.026, tie, 0, .455, .178, T); } for (const s of [-1, 1]) { const lp = rbox(.085, .3, .02, .008, m, s * .085, .34, .18, T); lp.rotation.set(-.12, s * .32, -s * .26); } sph(.012, m, 0, .13, .184, T); };
  if (kind === 'caleb') {
    hairShell(H, r, hair, short, (a, y, d) => .03 + .11 * sstep(.48, .92, y) + .012 * strand(d, 24, 4));
    const navy = mat(P.pants), trim = mat(0xff6a32), sock = mat(0xf5f4ee);
    // Scoop neck with a bound edge, cut away under the arms.
    sph(.145, skin, 0, .507, .09, T, .88, 1.06, .58);
    tube([[-.123,.51,.119],[-.09,.418,.17],[0,.365,.191],[.09,.418,.17],[.123,.51,.119]], .012, sock, T);
    shell([[.224,-.083],[.233,-.024],[.222,.045]], navy, 1.14, .8, 0);
    for (const [k, side] of [['L', 1], ['R', -1]]) {
      sph(.108, skin, side * .218, .447, 0, T, .85, 1.03, 1.06);
      tube([[side*.16,.39,.153],[side*.164,.507,.105],[side*.155,.543,0],[side*.15,.49,-.12]], .04, top, T);
      const leg = c.joints['l' + k], calf = c.joints['k' + k], foot = c['foot' + k];
      cyl(.12, .134, .285, navy, 0, -.132, 0, leg);
      cyl(.136, .136, .016, trim, 0, -.257, 0, leg);
      box(.017, .246, .036, trim, side*.121, -.128, .024, leg);
      cyl(.095,.086,.155,sock,0,-.263,0,calf);
      for (const y of [-.207,-.23]) cyl(.096,.095,.009,navy,0,y,0,calf);
      rbox(.18,.034,.324,.016,sock,0,-.04,.057,foot);
      rbox(.16,.045,.094,.02,trim,0,.023,-.062,foot);
      for (const sign of [-1,1]) tube([[sign*.081,.045,-.03],[sign*.084,.004,.04],[sign*.083,.02,.135]],.012,trim,foot);
      for (let i=0;i<4;i++) box(.094,.012,.012,sock,0,.07,.045+i*.026,foot).rotation.y = i%2 ? .14 : -.14;
    }
  }
  if (kind === 'ben') {
    top.roughness = .92; hairShell(H, r, hair, short, (a, y, d) => .05 + .17 * sstep(.45, .95, y) + .07 * sstep(.35, .8, d.z) * sstep(.4, .7, y) + .014 * strand(d, 22, 5));
    // black hoodie, hood down
    const trim=parts();
    for(const k of [-1,1]){
      trim.ring(0x888784,.014,.003,14,k*.06,.44,.192);
      trim.drum(0xa98450,.009,.009,.031,10,k*.06,.281,.194);
      trim.line(0x43444b,.003,[[k*.143,.048,.177],[k*.113,.09,.177],[k*.092,.15,.177]],8);
    }
    trim.mount(T,'Eyelets and pocket seams');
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
    let hem = -.52; const gap = y => gapAt(y) + .3 * bump * sstep(-.5, -.1, y) * (1 - sstep(.28, .5, y));
    sheet(sc, 64, 44, (u, v) => at(0, (u - .5) * TAU, lerp(.585, -.17, v))); // scrubs
    sheet(skin, 10, 8, (u, v) => { const y = lerp(.585, .43, v); return at(0, (u - .5) * 1.15 * (1 - v), y, .005); }); // open neck
    sheet(cm, 72, 52, (u, v) => { const y = lerp(.585, hem, v), g = gap(y); return at(1, lerp(g, TAU - g, u), y); }); // coat
    for (const s of [-1, 1]) { sheet(cm, 6, 22, (u, v) => { const y = lerp(.575, .14, v), g = gap(y); return at(1, s * (g - .02 + u * .34 * Math.sin(Math.min(1, v * 1.7 + .25) * Math.PI / 2) * (1 - sstep(.45, 1, v))), y, .016 - .012 * u); }); sheet(mat(0xcdd4d9, { side: 2 }), 1, 30, (u, v) => { const y = lerp(.14, hem + .01, v), g = gap(y); return at(1, s * (g + .012 + u * .03), y, .004); }); }
    const pins = [], pin = (o, th, y, off) => { T.add(o); pins.push(() => { const q = at(1, th, y, off), a = at(1, th - .06, y), b = at(1, th + .06, y); o.position.set(...q); o.rotation.y = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); }); return o; };
    { const p = pin(grp(), .98, .3, .008); rbox(.1, .11, .012, .005, cm, 0, 0, 0, p); for (const [i, q] of [0xd3262f, 0x2a5fd0].entries()) cyl(.007, .007, .08, mat(q), -.02 + i * .03, .055, -.002, p, 8); const d = pin(grp(), -.98, .3, .01); rbox(.075, .1, .01, .004, mat(0xffffff), 0, 0, 0, d); box(.05, .035, .004, mat(0x2a5fd0), 0, .018, .006, d); }
    const st = mat(0x1a1a1a), yoke = M(new THREE.BufferGeometry(), st, 0, 0, 0, T), disc = cyl(.045, .045, .024, chrome(), 0, 0, 0, T); disc.rotation.x = Math.PI / 2; yoke.frustumCulled = false;
    c.pregnant = (k, sat) => { bump = k; hem = sat ? -.1 : -.52; /* seated, the coat gathers in the lap */ sheets.forEach(f => f()); pins.forEach(f => f()); yoke.geometry.dispose(); const h = lerp(.2, .24, k), low = at(0, 0, h, .03), on = (th, y) => V(...at(1, th, y, .024)); yoke.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([on(-1.5, .57), on(-.72, .47), V(...at(0, -.3, .33, .05)), V(...low), V(...at(0, .3, .33, .05)), on(.72, .47), on(1.5, .57)]), 48, .013, 8); disc.position.set(low[0], low[1] - .02, low[2] + .004); }; c.pregnant(0);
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
  if(kind==='suit'||kind==='lisa'||kind==='jensen'||kind==='pilot'){
    const trim=parts(),leather=kind==='jensen';
    if(leather){
      for(const k of [-1,1])trim.line(0x747579,.004,[[k*.083,-.06,.22],[k*.079,.17,.216],[k*.086,.357,.228],[k*.075,.45,.214]],12);
      trim.box(0xabb1bb,.015,.041,.011,.083,.23,.222);
    }else{
      const x=.149;
      trim.box(0x11141b,.106,.017,.018,x,.335,.167,0,.42,.062);
      trim.box(0xe7e6de,.065,.026,.012,x,.354,.167,0,.42,-.21);
      for(const y of [.026,.109])trim.drum(0x746145,.013,.013,.011,10,0,y,.174,Math.PI/2);
    }
    trim.mount(T,'Jacket trim',.25);
  }
  if (kind === 'soldier') { // round steel helmet with a net band, webbing, pouches
    hairShell(H, r, hair, short, (a, y) => .025 * (1 - sstep(.3, .5, y))); const ol = mat(0x47502c, { roughness: .8, side: 2 }), wb = mat(0x7a7448, { roughness: .95 });
    M(new THREE.LatheGeometry([[.425, -.03], [.408, .0], [.392, .08], [.352, .2], [.27, .3], [.15, .355], [.001, .37]].map(q => new THREE.Vector2(...q)), 44), ol, 0, .09, -.01, H); const bd = M(new THREE.CylinderGeometry(.394, .404, .055, 44, 1, true), mat(0x6e6a3e, { side: 2 }), 0, .165, -.01, H); bd.scale.set(1.012, 1, 1.012); for (const s of [-1, 1]) tube([[s * .39, .1, 0], [s * .345, -.12, .1], [s * .13, -.335, .19], [0, -.345, .2]], .011, wb, H, false, 14); const lf = M(new THREE.ConeGeometry(.03, .17, 5), mat(0x7fae3e, { side: 2 }), .3, .3, .2, H); lf.rotation.set(.5, 0, -.5); lf.scale.z = .3;
    const v = shell([[.272, -.08], [.276, .1], [.284, .24], [.296, .36], [.25, .47]], mat(0x4c4a2c, { roughness: .95 }), 1.08, .86, .38); v.castShadow = true; const bl = M(new THREE.TorusGeometry(.262, .026, 8, 40), wb, 0, -.08, 0, T); bl.rotation.x = Math.PI / 2; bl.scale.set(1.12, .86, 1); for (const s of [-1, 1]) { rbox(.12, .13, .06, .015, wb, s * .16, .02, .215, T).rotation.y = s * .4; rbox(.1, .1, .05, .012, wb, s * .17, .26, .215, T).rotation.y = s * .45; }
  }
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
  const p = M(plantGeo(kind, Math.floor(rand(3))), LEAF(), 0, 0, 0, g); p.rotation.y = rand(TAU); g.leaves = p; g.scale.setScalar(k); return fuse(g,[p]);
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
  c.legs = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = grp(x * .135, -.07, z * .25, c.body); if (z < 0) sph(.115, fur, 0, 0, .01, l, .8, 1.15, 1.15); else sph(.085, fur, 0, .02, 0, l, .9, 1.2, 1); cyl(.072, .054, .24, fur, 0, -.13, 0, l, 16); const f = l.foot = grp(0, -.275, 0, l); sph(.074, wh, 0, 0, .03, f, .95, .66, 1.3); for (const k of [-1, 0, 1]) sph(.026, wh, k * .034, -.013, .115, f, 1, .85, 1); c.legs.push(l); }
  c.neck = cyl(.165, .2, .2, fur, 0, .17, .33, c.body); c.neck.rotation.x = .75;
  c.head = grp(0, .31, .45, c.body); sph(.25, face, 0, 0, 0, c.head, 1, .96, .94); sph(.125, wh, 0, -.07, .185, c.head, 1, .76, 1.12); for (const s of [-1, 1]) sph(.07, wh, s * .045, -.082, .262, c.head, 1, .82, .9); sph(.047, blk, 0, -.012, .322, c.head, 1.25, .85, .85); box(.008, .05, .008, blk, 0, -.06, .328, c.head); tube([[-.075, -.095, .3], [-.03, -.118, .322], [0, -.094, .33], [.03, -.118, .322], [.075, -.095, .3]], .0055, blk, c.head, false, 20);
  c.eyes = []; const ears=[]; for (const s of [-1, 1]) { sph(.047, mat(0x4a2a12, { roughness: .2 }), s * .102, .052, .2, c.head, 1, 1.05, .7); const e = sph(.04, blk, s * .102, .052, .211, c.head, 1, 1.05, .7); c.eyes.push(e); sph(.013, glow(0xffffff, 1), s * .102 + .014, .07, .238, c.head); sph(.007, glow(0xffffff, .8), s * .102 - .012, .038, .238, c.head); const br = cap(.011, .04, dk, s * .105, .125, .2, c.head); br.rotation.z = Math.PI / 2 - s * .25;
    const er = M(new THREE.SphereGeometry(1, 24, 18), dk, s * .205, .1, -.015, c.head), p = er.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * .035 + s * .055 * (y < 0 ? -y * 1.1 : 0), y * .15 - .1, p.getZ(i) * (.085 + .025 * -y)); } er.geometry.computeVertexNormals(); er.rotation.z = s * .24; ears.push(er); }
  // an open mouth: chin, dark inside, and a soft tongue that rolls over the lip with a crease down the middle
  sph(.056, wh, 0, -.146, .243, c.head, 1, .62, 1.05); sph(.042, mat(0x5e1420, { roughness: .6 }), 0, -.122, .278, c.head, 1.05, .62, 1); c.tongue = grp(0, -.118, .29, c.head); {
    const P = new THREE.CatmullRomCurve3([V(0, .0, -.05), V(0, .001, .012), V(0, -.012, .046), V(0, -.046, .062), V(0, -.082, .06), V(0, -.112, .05)]), pos = [], idx = [], nu = 26, nv = 20, q = V(), d = V(); for (let i = 0; i <= nu; i++) { const u = i / nu; P.getPoint(u, q); P.getTangent(u, d); const w = .034 * (1 + .14 * Math.sin(u * Math.PI)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .76) / .24) ** 2)), h = .0085 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .85) / .15) ** 2)); for (let j = 0; j <= nv; j++) { const a = j / nv * TAU, x = Math.cos(a), y = Math.sin(a), o = y * h - (y > 0 ? .0058 * Math.exp(-((x / .2) ** 2)) * Math.min(1, (1 - u) * 5) : 0) + .004 * x * x; pos.push(x * w, q.y + d.z * o, q.z - d.y * o); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); M(g, mat(0xf2637a, { roughness: .32, side: 2 }), 0, 0, 0, c.tongue); }
  c.tail = grp(0, .1, -.42, c.body); tube([[0, 0, 0], [0, .11, -.08], [0, .22, -.07], [0, .27, .0]], .045, fur, c.tail, false, 24); sph(.052, wh, 0, .275, .01, c.tail);
  const col = M(new THREE.TorusGeometry(.19, .024, 12, 40), mat(0xd3262f), 0, .15, .335, c.body); col.rotation.x = .8; const tag = cyl(.052, .052, .013, mat(0xffcc33, { metalness: 1, roughness: .25 }), 0, -.005, .492, c.body); tag.rotation.x = Math.PI / 2 - .2; const tl = sign('T', { w: .07, h: .07, fg: '#7a4a00', size: 800, px: 128 }); tl.position.set(0, -.005, .5005); tl.rotation.x = -.2; c.body.add(tl);
  let wagPhase=0;
  c.tail.rotation.order = 'XZY'; c.setFace = () => { }; c.update = dt => { c.t += dt; wagPhase+=dt*(8+c.happy*16);
    const bounce=.035*Math.sin(c.t*3.1)+.105*c.happy*Math.sin(c.t*9-.6);
    for(let i=0;i<2;i++) ears[i].rotation.z=(i?1:-1)*(.24+bounce);
    const wg = Math.sin(wagPhase) * (.35 + c.happy * .6) * c.wag, A = c.sit ? .72 : 0; /* sitting: haunches down, chest up, tail round the side */ c.body.rotation.x = -A; c.tail.position.z = A ? -.35 : -.42; c.tail.rotation.set(A, A ? Math.PI : 0, A ? -1.32 + wg * .25 : wg); c.head.rotation.x = A + Math.sin(c.t * 2) * .04 + (c.headX || 0); c.head.rotation.z = Math.sin(c.t * 1.1) * .08 + (c.happy ? Math.sin(c.t * 9) * .1 * c.happy : 0) + (c.talking ? Math.sin(c.t * 20) * .06 : 0); c.tongue.rotation.x = Math.sin(c.t * 10) * .09; c.tongue.scale.y = 1 + Math.sin(c.t * 10) * .06; c.body.position.y = (A ? .34 : .42) + (A ? .4 : 1) * Math.abs(Math.sin(c.t * 7)) * .05 * c.happy; if (c.walk) c.legs.forEach((l, i) => { l.rotation.x = Math.sin(c.t * 12 + (i % 3 ? Math.PI : 0)) * .6; }); else c.legs.forEach((l, i) => { l.scale.y = A && i % 2 ? 1.27 + Math.abs(Math.sin(c.t * 7)) * .06 * c.happy : 1; l.foot.rotation.x = A && !(i % 2) ? 1.3 : 0; l.rotation.z = A && !(i % 2) ? (i ? .22 : -.22) : 0; l.rotation.x = A ? (i % 2 ? A : A - 1.3) : i === 3 && c.happy > .75 ? Math.sin(c.t * 38) * .5 : 0; }); };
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
  return fuse(g);
}
export function makePC() {
  const g = grp(), bk = mat(0x0d0f14, { metalness: .5, roughness: .4 }), W = .62, H = 1.12, D = 1.05;
  box(W, .05, D, bk, 0, .03, 0, g); box(W, .05, D, bk, 0, H, 0, g); box(.04, H, D, bk, -W / 2 + .02, H / 2, 0, g); box(W, H, .04, bk, 0, H / 2, -D / 2, g); for (const z of [-1, 1]) box(.04, H, .04, bk, W / 2, H / 2, z * D / 2, g);
  const gl = new THREE.MeshStandardMaterial({ color: 0x9fb6d0, transparent: true, opacity: .073, depthWrite: false, roughness: .03, metalness: 0 }); for (const [w, d, x, z] of [[.015, D, W / 2, 0], [W, .015, 0, D / 2]]) { const o = box(w, H, d, gl, x, H / 2, z, g); o.castShadow = false; }
  box(.02, .92, .92, mat(0x14181c, { roughness: .4 }), -W / 2 + .06, .56, 0, g);
  const fans=[0,1,2].map(i=>[0,.24+i*.32,.475,.141,0]);
  fans.push([0,.9,-.465,.141,0]);
  // Underside fans sit below the fins and clear the lower card and PSU.
  const gpu = (y, label, col, fc) => { rbox(.34, .13, .76, .02, mat(0x20242b, { metalness: .8, roughness: .3 }), -.06, y, -.05, g); const s = sign(label, { w: .7, h: .115, fg: '#fff', bg: col, size: 120, em: 1.1 }); s.position.set(.12, y, -.05); s.rotation.y = Math.PI / 2; g.add(s);
    for(let i=0;i<3;i++)fans.push([-.112,y-.122,-.29+i*.24,.076,Math.PI/2,fc]);
  };
  gpu(.56, 'NVIDIA GEFORCE RTX', '#3f7d00', 0x76ff03); gpu(.3, 'AMD RADEON', '#c41414', 0xff3a1a);
  const tm = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9, transparent: true, opacity: .8, roughness: .1 });
  tube([[-.148,.855,-.118],[.014,.955,-.145],[.135,.918,-.126],[.176,.715,-.136],[.107,.634,-.152]],.014,tm(0x18e0ff),g);
  tube([[-.14,.789,-.072],[.012,.84,.04],[.112,.817,.288],[.134,.687,.354],[.137,.47,.348],[.092,.378,.295]],.014,tm(0xff2ea6),g);
  cyl(.07, .07, .24, tm(0x18e0ff), -.05, .87, .3, g); rbox(.05, .17, .17, .02, mat(0x222222, { metalness: 1, roughness: .2 }), -.2, .84, -.12, g); const o = cyl(.055, .055, .02, glow(0xff8a1f, 1.6), -.165, .84, -.12, g); o.rotation.z = Math.PI / 2;
  pcHardware(g);
  // The case casts the shadow for the enclosed parts.
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.material===bk;});
  fuse(g);
  g.name='Desktop PC';
  g.update=coolingBank(g,fans);
  return g;
}
export function makeMonitor(w, h, texture, curve = 0) {
  const g = grp(), bk = mat(0x0b0c10, { roughness: .35, metalness: .4 }); rbox(w + .05, h + .05, .05, .02, bk, 0, 0, -.03, g);
  g.screen = plane(w, h, new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: .95, roughness: .85 }), 0, 0, .002, g); g.screen.castShadow = false;
  box(.06, h * .8, .05, bk, 0, -h * .5, -.08, g); rbox(.5, .03, .28, .012, bk, 0, -h * .5 - h * .4 + .01, -.06, g); box(w+.024,.025,.012,bk,0,-h/2-.012,0,g);
  const led=box(.029,.005,.004,glow(0x4ceec2,.9),w*.43,-h/2-.011,.007,g);
  led.castShadow=false;
  return fuse(g,[g.screen]);
}
export function makeSegway() {
  // the pole stands ahead of the rider and leans away; g.grips are where the hands go (rig: c.rides)
  const g = grp(), bk = mat(0x15171c, { roughness: .5 }), ru = mat(0x0c0d10, { roughness: .9 }), sv = mat(0xb9c0c8, { metalness: .95, roughness: .22 }), gn = new THREE.MeshPhysicalMaterial({ color: 0x178a48, roughness: .3, clearcoat: 1, clearcoatRoughness: .1 }), pad = mat(0x2fbf6b, { roughness: .8 }); g.wheels = [];
  rbox(.5, .1, .52, .045, bk, 0, .25, .03, g); rbox(.43, .02, .43, .01, pad, 0, .303, .0, g); for (let i = 0; i < 7; i++) rbox(.39, .012, .018, .005, gn, 0, .313, -.17 + i * .056, g); for (const s of [-1, 1]) rbox(.02, .035, .46, .01, sv, s * .252, .262, .03, g);
  for (const s of [-1, 1]) {
    const w = grp(s * .36, .245, 0, g), t = M(new THREE.TorusGeometry(.185, .06, 16, 44), ru, 0, 0, 0, w); t.rotation.y = Math.PI / 2; const rim = M(new THREE.TorusGeometry(.137, .016, 10, 40), sv, s * .03, 0, 0, w); rim.rotation.y = Math.PI / 2; const back = cyl(.135, .135, .03, bk, 0, 0, 0, w, 32); back.rotation.z = Math.PI / 2;
    for (let i = 0; i < 5; i++) { const q = grp(s * .028, 0, 0, w); q.rotation.x = i / 5 * TAU; rbox(.022, .12, .034, .009, sv, 0, .075, 0, q); } const hub = cyl(.04, .046, .03, gn, s * .04, 0, 0, w, 24); hub.rotation.z = Math.PI / 2; wheelTrim(w,s); fuse(w); g.wheels.push(w);
    const sh = new THREE.Shape(), a0 = .32, a1 = Math.PI - .5; sh.absarc(0, 0, .292, a0, a1, false); sh.absarc(0, 0, .274, a1, a0, true); const fg = new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelSize: .007, bevelThickness: .012, bevelSegments: 3, curveSegments: 26 }); fg.translate(0, 0, -.06); fg.rotateY(-Math.PI / 2); M(fg, gn, s * .36, .245, 0, g); // mudguards that follow the wheel
    tube([[s * .22, .27, -.05], [s * .27, .36, -.05], [s * .285, .5, -.05]], .012, sv, g, false, 12); const tl = rbox(.07, .03, .012, .005, glow(0xff2a1a, 2.4), s * .15, .262, -.232, g); tl.castShadow = false;
  }
  // the nose: a painted shell with the headlight set into it
  rbox(.31, .17, .17, .07, gn, 0, .285, .3, g); rbox(.36, .045, .08, .022, ru, 0, .215, .355, g); { const r = M(new THREE.TorusGeometry(.05, .011, 12, 32), sv, 0, .295, .386, g); r.castShadow = false; const b = cyl(.05, .042, .02, bk, 0, .295, .38, g, 28); b.rotation.x = Math.PI / 2; const l = sph(.041, glow(0xfff6e0, 2.2), 0, .295, .384, g, 1, 1, .42); l.castShadow = false; for (const s of [-1, 1]) rbox(.045, .018, .012, .005, glow(0xffa62a, 1.8), s * .1, .3, .383, g).castShadow = false; }
  const st = grp(0, .3, .28, g); st.rotation.x = .2; cyl(.05, .066, .1, ru, 0, .05, 0, st, 22); for (const y of [.03, .055, .08]) { const q = M(new THREE.TorusGeometry(.058 - (y - .03) * .16, .008, 8, 24), bk, 0, y, 0, st); q.rotation.x = Math.PI / 2; } cyl(.031, .036, .34, bk, 0, .25, 0, st, 20); cyl(.022, .022, .36, sv, 0, .55, 0, st, 20); const cl = cyl(.037, .037, .045, sv, 0, .42, 0, st, 20); cl.castShadow = false; rbox(.035, .022, .02, .006, gn, .04, .42, 0, st); { const b = sign('Z', { w: .05, h: .07, fg: '#ffcf4a', bg: '#0f6a35', size: 700, px: 128 }); b.position.set(0, .27, .0365); st.add(b); }
  const Y = .715; rbox(.09, .06, .07, .02, bk, 0, Y, 0, st); tube([[-.31, Y - .008, -.03], [-.2, Y, -.018], [-.1, Y + .002, 0], [.1, Y + .002, 0], [.2, Y, -.018], [.31, Y - .008, -.03]], .015, sv, st, false, 40); g.grips = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) { const h = grp(s * .245, Y - .004, -.024, st); h.rotation.y = s * .11; const q = cyl(.025, .025, .13, ru, 0, 0, 0, h, 18); q.rotation.z = Math.PI / 2; for (let i = 0; i < 6; i++) { const r = M(new THREE.TorusGeometry(.0255, .0035, 6, 18), bk, -.05 + i * .02, 0, 0, h); r.rotation.y = Math.PI / 2; } for (const e of [-1, 1]) { const c = cyl(.031, .031, .014, gn, e * .07, 0, 0, h, 18); c.rotation.z = Math.PI / 2; } tube([[-s * .085, 0, .012], [-s * .06, -.004, .05], [s * .05, -.01, .058]], .0065, sv, h, false, 14); tube([[-s * .09, -.005, .01], [-s * .16, -.06, .045], [-s * .205, -.17, .035], [-s * .232, -.27, .025]], .005, ru, h, false, 14); g.grips[k] = h; }
  { const d = grp(0, Y + .045, -.012, st); d.rotation.x = .95; rbox(.125, .085, .022, .012, bk, 0, 0, 0, d); const t = tex(128, 80, (c, W, H) => { c.fillStyle = '#04140c'; c.fillRect(0, 0, W, H); c.fillStyle = '#3dff8b'; c.font = '700 46px Bungee'; c.textAlign = 'center'; c.fillText('12', W / 2, 50); c.font = '700 15px Bungee'; c.fillText('MPH', W / 2, 70); }), q = plane(.104, .065, new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.1, side: 2 }), 0, 0, -.0125, d); q.rotation.y = Math.PI; q.castShadow = false; const be = sph(.02, mat(0xe0a92e, { metalness: 1, roughness: .2 }), -.115, Y + .032, 0, st, 1, .8, 1); be.castShadow = false; }
  // Deck tread is at .319. The soles of Zek's bare feet sit .028 above his root.
  g.stance = V(0, .291, -.062);
  // Spheres in part-local space. The rolling contact patches follow the tread,
  // including during a turn when the two wheels spin in opposite directions.
  g.contacts = [[g, 0, .285, .3, .115]];
  for (const wheel of g.wheels) {
    g.contacts.push([wheel, 0, 0, 0, .12]);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      g.contacts.push([wheel, 0, .18 * Math.cos(a), .18 * Math.sin(a), .076]);
    }
  }
  for (const x of [-.17, 0, .17]) for (const z of [-.14, .03, .2]) g.contacts.push([g, x, .25, z, .1]);
  for (let i = 1; i <= 7; i++) g.contacts.push([g, 0, .3 + i * .098, .28 + i * .02, .055]);
  for (const x of [-.26, -.13, 0, .13, .26]) g.contacts.push([g, x, 1, .405, .066]);
  g.mount = z => {
    z.root.position.copy(g.stance);
    z.pose('ride', true);
    z.rides = g;
  };
  fuse(g, [...g.wheels]); g.roll = d => g.wheels.forEach(w => { w.rotation.x += d / .245; }); return g;
}
export function phoneProp(){
  const g=grp(0,-.05,.06), edge=mat(0x424756,{metalness:.75,roughness:.25});
  g.rotation.x=-1.6;
  rbox(.123,.222,.019,.009,edge,0,0,0,g);
  const face=tex(128,256,c=>{
    const q=c.createLinearGradient(0,0,0,256);
    q.addColorStop(0,'#143646');q.addColorStop(1,'#071624');
    c.fillStyle=q;c.fillRect(0,0,128,256);
    c.fillStyle='#05101a';c.fillRect(43,0,42,10);
    c.fillStyle='#45d593';
    for(let i=0;i<16;i++)c.fillRect(i*8,150,4,-10-18*Math.sin(i*.6)**2);
    c.strokeStyle='#66ffc0';c.lineJoin='round';c.lineWidth=5;
    c.beginPath();c.moveTo(0,108);c.lineTo(34,86);c.lineTo(58,99);c.lineTo(90,59);c.lineTo(130,34);c.stroke();
    for(const x of [31,95]){
      c.fillStyle=x===31?'#27dd91':'#f5505a';
      c.beginPath();c.arc(x,202,17,0,TAU);c.fill();
    }
    c.fillStyle='#e2edff';c.fillRect(42,244,44,3);
  });
  plane(.11,.204,new THREE.MeshBasicMaterial({map:face}),0,0,.01,g).castShadow=false;
  const p=parts();
  p.box(0x171b22,.06,.068,.006,.023,.069,-.011);
  for(const y of [.054,.084]){
    p.drum(0xa9b3c7,.014,.014,.009,14,.035,y,-.014,Math.PI/2);
    p.drum(0x162438,.011,.011,.011,14,.035,y,-.015,Math.PI/2);
  }
  p.drum(0xfff0ac,.007,.007,.006,10,.01,.071,-.013,Math.PI/2);
  p.box(0x929da4,.004,.036,.008,-.062,.032,0);
  p.mount(g,'Camera lenses and rocker',.52,.24);
  return g;
}
export function canProp(label='COLD\nONE'){
  const g=grp(), [line1,line2='']=label.split('\n');
  const print=tex(512,256,c=>{
    c.fillStyle='#dbe7ed'; c.fillRect(0,0,512,256);
    for(const x of [128,384]){
      c.save();c.translate(x,128);c.rotate(-.105);
      c.fillStyle='#114790';c.fillRect(-128,-78,256,156);
      c.fillStyle='#30adcb';c.fillRect(-128,-78,256,8);c.fillRect(-128,67,256,11);
      c.fillStyle='#ffce6c';c.fillRect(-89,84,178,5);
      c.textAlign='center';c.font='61px Bungee';c.fillStyle='#f4faff';
      c.fillText(line1,0,-4,226);c.fillText(line2,0,55,220);
      c.restore();
    }
  });
  M(new THREE.CylinderGeometry(.055,.055,.19,32,1,true),mat(0xffffff,{map:print,metalness:.37,roughness:.32}),0,0,0,g).rotation.y=-Math.PI/2;
  const al=mat(0xd0d9df,{metalness:.83,roughness:.29});
  for(const k of [-1,1]){
    cyl(k>0?.045:.055,k>0?.055:.045,.016,al,0,k*.103,0,g,32);
    M(new THREE.TorusGeometry(.044,.003,6,32),al,0,k*.112,0,g).rotation.x=Math.PI/2;
  }
  const tab=M(new THREE.TorusGeometry(.011,.003,6,18),al,0,.114,-.011,g);
  tab.rotation.x=Math.PI/2;tab.scale.y=1.34;
  cyl(.005,.005,.005,al,0,.114,.002,g,10);
  cyl(.014,.014,.001,mat(0x131a26),0,.112,.023,g,18).scale.z=.84;
  return fuse(g);
}

export const soylent = (empty) => { // lunch, dinner, and any other word for it
  const g = grp(), w = mat(0xc4c2bb, { roughness: .5 }), t = tex(1024, 512, (c, W, H) => { c.fillStyle = '#f6f5f1'; c.fillRect(0, 0, W, H); c.fillStyle = '#15171a'; c.textAlign = 'center'; for (const x of [W * .25, W * .75]) { c.font = '700 74px "Helvetica Neue",Helvetica,Arial,sans-serif'; c.fillText('soylent', x, 190); c.fillRect(x - 128, 222, 256, 5); c.font = '500 30px "Helvetica Neue",Helvetica,Arial,sans-serif'; c.fillText('complete nutrition', x, 272); c.fillText('400 calories', x, 420); c.fillText('zero chewing', x, 458); } }); M(new THREE.LatheGeometry([[.001, 0], [.05, 0], [.058, .008], [.058, .05]].map(q => new THREE.Vector2(...q)), 36), w, 0, 0, 0, g); M(new THREE.CylinderGeometry(.058, .058, .15, 40, 1, true), mat(0xc9c8c3, { map: t, roughness: .5 }), 0, .125, 0, g).rotation.y = -Math.PI / 2; M(new THREE.LatheGeometry([[.058, .2], [.057, .215], [.05, .238], [.036, .258], [.03, .268], [.03, .282]].map(q => new THREE.Vector2(...q)), 36), w, 0, 0, 0, g); if (!empty) { cyl(.034, .034, .034, mat(0x1b1d21, { roughness: .4 }), 0, .296, 0, g, 28); } else cyl(.025, .025, .002, mat(0x2a2620), 0, .282, 0, g, 20); return g;
};

// ---------- vehicles ----------
const mono = P => { // smooth monotone curve through [x, y] keys
  const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => { x = clamp(x, P[0][0], P[n - 1][0]); let i = 0; while (i < n - 2 && x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * P[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * P[i + 1][1] + (b - a) * h * m[i + 1]; };
};
// What shiny things see: a real sky and horizon, a sunset street, or a photo studio. Rendered once, kept for good.
const envs = new Map(); export function shineEnv(kind = 'day') {
  if (envs.has(kind)) return envs.get(kind); const s = new THREE.Scene(), B = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: 2 }), t = tex(2048, 1024, (c, W, H) => {
    const L = { day: [[0, '#1f5fb4'], [.3, '#5a9ade'], [.47, '#d3e8f7'], [.5, '#f0f6fa']], dusk: [[0, '#39488a'], [.25, '#7f86b8'], [.4, '#e8a8a0'], [.5, '#ffe0b0']], high: [[0, '#102653'], [.26, '#204c95'], [.405, '#77b4ee'], [.475, '#deeefa'], [.5, '#fff0cf']], night: [[0, '#05070f'], [.4, '#141a30'], [.5, '#3a3550']], studio: [[0, '#0c0e12'], [.5, '#1c2026']] }[kind], g = c.createLinearGradient(0, 0, 0, H / 2); L.forEach(([o, k]) => g.addColorStop(o * 2 > 1 ? 1 : o * 2, k)); c.fillStyle = g; c.fillRect(0, 0, W, H / 2 + 2);
    const q = c.createLinearGradient(0, H / 2, 0, H); ({ day: ['#7d7a68', '#4c4a40'], dusk: ['#3a2c34', '#141218'], high: ['#dae7f4', '#425778'], night: ['#23232a', '#0c0d10'], studio: ['#24282e', '#0a0b0d'] })[kind].forEach((k, i) => q.addColorStop(i, k)); c.fillStyle = q; c.fillRect(0, H / 2, W, H / 2);
    if (kind === 'day' || kind === 'dusk') { c.fillStyle = kind === 'day' ? 'rgba(255,255,255,.75)' : 'rgba(255,170,150,.45)'; for (let i = 0; i < 70; i++) { c.beginPath(); c.ellipse(rand(W), rand(H * .2, H * .44), rand(30, 130), rand(5, 20), 0, 0, TAU); c.fill(); } c.fillStyle = kind === 'day' ? '#2c4a2c' : '#1a1220'; for (let x = 0; x < W; x += 14) { const h = kind === 'day' ? 14 + Math.sin(x * .013) * 8 + rand(12) : Math.random() < .3 ? rand(20, 95) : rand(8, 20); c.fillRect(x, H / 2 - h, 15, h + 4); } }
    if (kind === 'night') for (let i = 0; i < 1500; i++) { c.fillStyle = pick(['#ffd890', '#ffe9c0', '#cfe0ff']); c.fillRect(rand(W), H / 2 - rand(4, 130), 4, 5); }
    if (kind === 'high') {
      // Cloud banks catch the sun above the darker gaps. Baked once into
      // the filtered sky so highlights move with the aircraft at no per-frame cost.
      for(let i=0;i<64;i++){
        const x=(i*331)%W, y=H*(.54+.18*Math.sin(i*3.73)**2);
        const w=70+(i*57)%142, h=17+(i*11)%46;
        const band=c.createLinearGradient(0,y-h,0,y+h);
        band.addColorStop(0,'#fff8e9'); band.addColorStop(.36,'#e9f4ff');
        band.addColorStop(1,'#5c76a0');
        c.fillStyle=band;
        c.beginPath(); c.ellipse(x,y,w,h,.06*Math.sin(i),0,TAU); c.fill();
      }
    }
  }); s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.MeshBasicMaterial({ map: t, side: 1 })));
  const bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); s.add(o); };
  if (kind === 'studio') { for (const x of [-5, 5]) bx(1.6, .1, 26, x, 9, 0, B(9, 9.4, 10)); bx(5, .1, 9, 0, 11, 0, B(5, 5.2, 5.6)); for (const x of [-16, 16]) bx(.1, 1.1, 34, x, 4.2, 0, B(3.4, 3.7, 4.2)); bx(12, 4, .1, 0, 5, 20, B(1.5, 1.6, 1.8)); bx(12, 1.2, .1, 0, 5, -20, B(1.3, 1.35, 1.5)); } else if (kind === 'night') { for (const [x, z] of [[-18, -9], [9, -20], [20, 12], [-12, 22]]) bx(2.4, 1.4, 2.4, x, 9, z, B(22, 16, 9)); bx(6, .1, 10, 0, 30, 0, B(1.6, 1.9, 2.6)); } else { const o = new THREE.Mesh(new THREE.SphereGeometry(kind === 'dusk' ? 3.4 : 2.2, 20, 14), kind === 'dusk' ? B(26, 13, 6) : B(60, 57, 50)); o.position.set(...(kind === 'dusk' ? [22, 7, -44] : [26, 38, 22])); s.add(o); }
  if(kind==='high') {
    bx(46,1.4,5,-6,1.8,-44,B(4.8,5.7,7.6));
    bx(4,3,32,-41,10,4,B(2.1,3.5,6.5));
    bx(3,2,28,42,3,-8,B(6,4.1,2.35));
  }
  const pm = new THREE.PMREMGenerator(renderer), r = pm.fromScene(s, 0, .1, 200).texture; pm.dispose(); t.dispose(); r.userData = { keep: 1 }; envs.set(kind, r); return r;
}
// The lens artwork: x runs from the tailgate (0) to the side of the car (1), y is real height on the car.
// Coordinates follow the curved lens in metres vertically and from
// tailgate to outer quarter horizontally. Only the optical guides emit.
function tailTex(detailed=false){
  const make=lit=>tex(384,1024,(c,w,h)=>{
    const Y=y=>(1.63-y)*h/.83;
    c.fillStyle=lit?'#000':'#100b12';
    c.fillRect(0,0,w,h);
    if(!lit){
      const tint=c.createLinearGradient(0,0,w,0);
      for(const [x,color] of [[0,'#0b0910'],[.2,'#430613'],[.39,'#210710'],[.86,'#690910'],[1,'#080a0c']])
        tint.addColorStop(x,color);
      c.fillStyle=tint;c.fillRect(.036*w,Y(1.61),.93*w,Y(.805)-Y(1.61));
      // Smoked prismatic reflector and clear reverse strip.
      for(let j=0;j<24;j++){
        const y=1.106-j*.01;
        c.fillStyle=j%2?'#5f1018':'#390611';
        c.fillRect(.085*w,Y(y),.36*w,6);
      }
      c.fillStyle='#16141b';c.fillRect(.04*w,Y(.99),.928*w,50);
      for(let i=0;i<38;i++){
        c.fillStyle=i%2?'#69646b':'#8d8588';
        c.fillRect((.08+.023*i)*w,Y(.978),.021*w,18);
      }
    }
    // Variable-width light pipes sweep around the shoulder and fold
    // under the indicator. Keep the centre smoked even under braking.
    function guides(){
      c.beginPath();
      c.moveTo(.29*w,Y(1.595));c.lineTo(.5*w,Y(1.595));
      c.bezierCurveTo(.49*w,Y(1.37),.54*w,Y(1.215),.76*w,Y(1.15));
      c.bezierCurveTo(.92*w,Y(1.1),.94*w,Y(1.074),.94*w,Y(.994));
      c.lineTo(.55*w,Y(.994));
      c.bezierCurveTo(.54*w,Y(1.088),.32*w,Y(1.105),.265*w,Y(1.21));
      c.quadraticCurveTo(.225*w,Y(1.33),.29*w,Y(1.595));c.closePath();
      c.moveTo(.54*w,Y(.947));c.lineTo(.94*w,Y(.947));
      c.bezierCurveTo(.905*w,Y(.849),.68*w,Y(.825),.09*w,Y(.824));
      c.lineTo(.09*w,Y(.852));
      c.bezierCurveTo(.45*w,Y(.86),.52*w,Y(.887),.54*w,Y(.947));c.closePath();
    }
    guides();
    c.fillStyle=lit?'#ef0511':'#c30a18';c.fill();
    c.save();c.clip();
    c.fillStyle=lit?'#aa010b':'#6e0410';
    for(let y=0;y<h;y+=5)c.fillRect(0,y,w,1);
    c.restore();
    c.strokeStyle=lit?'#ff542a':'#fa3820';c.lineWidth=3.5;c.stroke();
    if(detailed){
      // Redistribute the light across the guides instead of filling
      // the whole lens at one intensity. Blue stores the brake circuit.
      guides();c.save();c.clip();
      const optic=c.createLinearGradient(0,0,w,0);
      for(const [x,r] of [[0,96],[.26,149],[.31,248],[.37,193],[.45,240],[.5,130],[.57,203],[.67,244],[.75,174],[.85,232],[1,110]])
        optic.addColorStop(x,'rgb('+r+',5,0)');
      c.fillStyle=optic;c.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=11){
        c.fillStyle='rgba(54,0,3,.52)';c.fillRect(0,y,w,2);
        c.fillStyle='rgba(255,66,29,.38)';c.fillRect(0,y+2,w,1.5);
      }
      c.restore();
      // Three banks inside each smoked lens, above the reversing strip.
      for(let row=0;row<3;row++)for(let i=0;i<8-row;i++){
        const x=w*(.075+i*.051),y=Y(1.023+.026*row+.003*i);
        c.fillStyle=lit?'#1800ed':'#750916';
        c.beginPath();c.roundRect(x,y,w*.044,17,3);c.fill();
        c.fillStyle=lit?'#2800ff':'#c33935';c.fillRect(x+1,y+2,w*.036,3);
      }
    }
  });
  return {map:make(false),emissiveMap:make(true)};
}
const windowArt = new THREE.TextureLoader().load('./window.webp'); windowArt.colorSpace = THREE.SRGBColorSpace; windowArt.anisotropy = 8; windowArt.userData = { keep: 1 };
// Printed window film: perforated so the driver can still see out, gloss laminate on top, a faint pearl shift, black backing.
const filmMat = (map, envMap, shine) => { const m = new THREE.MeshPhysicalMaterial({ map, transparent: true, roughness: .5, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMap, envMapIntensity: .7 * shine, side: 2, depthWrite: false }); m.onBeforeCompile = sh => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
vec2 pp=vMapUv*vec2(430.,156.); pp.x+=.5*mod(floor(pp.y),2.); float pf=max(fwidth(pp.x),fwidth(pp.y)); float hole=1.-smoothstep(.235-pf*.5,.235+pf*.5,length(fract(pp)-.5)); float seen=1.-smoothstep(.35,.9,pf);
float perf=mix(.13,hole,seen); float ink=diffuseColor.a; diffuseColor.a*=1.-perf*.8;
vec2 px=vec2(.0012,.0033); float ex=texture2D(map,vMapUv+vec2(px.x,0.)).a-texture2D(map,vMapUv-vec2(px.x,0.)).a, ey=texture2D(map,vMapUv+vec2(0.,px.y)).a-texture2D(map,vMapUv-vec2(0.,px.y)).a;
if(!gl_FrontFacing) diffuseColor.rgb=vec3(.012);`).replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
vec3 ft=normalize(dFdx(-vViewPosition)), fb=normalize(cross(normal,ft)); normal=normalize(normal-(ft*ex+fb*ey)*.45); clearcoatNormal=normalize(clearcoatNormal-(ft*ex+fb*ey)*.6);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float nv=abs(dot(normalize(normal),normalize(vViewPosition))); vec3 pearl=.5+.5*cos(6.2832*(nv*1.6+vMapUv.x*1.3-vMapUv.y*.5+vec3(0.,.33,.67))); float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1)); if(gl_FrontFacing) totalEmissiveRadiance+=diffuseColor.rgb*.13+pearl*lum*.05*(1.4-nv)*ink; }`);
}; return m; };
// Rear wiper, built flat (x along the arm, y up the glass, z off the glass) and then laid onto the slope of the window.
const rearWiper = (p, GT) => {
  const zAt = y => { let a = -2.36, b = -2.2; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (GT(m) < y) a = m; else b = m; } return (a + b) / 2; };
  const y0 = 1.192, z0 = zAt(y0), dy = .05, dz = zAt(y0 + dy) - z0, q = Math.hypot(dy, dz), up = V(0, dy / q, dz / q), out = V(0, dz / q, -dy / q);
  const w = grp(.03, y0, z0, p); w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-1, 0, 0), up, out)); w.position.addScaledVector(out, .015);
  const satin = mat(0x1b1d21, { roughness: .4, side: 2 }), grain = mat(0x24262b, { roughness: .62 }), rubber = mat(0x060607, { roughness: .88 }), steel = mat(0xaeb5bd, { metalness: 1, roughness: .28 });
  const sweep = (n, f, m, e = .5) => { const R = 20, pos = [], uv = [], idx = []; for (let j = 0; j <= n + 2; j++) { const u = clamp(j - 1, 0, n) / n, k = j === 0 || j === n + 2 ? 0 : 1, [x, y, z, hw, hh] = f(u); for (let i = 0; i <= R; i++) { const a = i / R * TAU, c = Math.cos(a), s = Math.sin(a); pos.push(x, y + k * hw * Math.sign(c) * Math.abs(c) ** e, z + k * hh * Math.sign(s) * Math.abs(s) ** e); uv.push(i / R, u); } } for (let j = 0; j < n + 2; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i, b = a + R + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); o.computeVertexNormals(); return M(o, m, 0, 0, 0, w); };
  const chip = (a, b, c, r, m, x, y, z, p) => M(new RoundedBoxGeometry(a, b, c, 1, r), m, x, y, z, p); // tiny parts: few triangles
  // One smooth tapered cover hides the arm and the blade: thick at the hinge, slim at the tip, crisp crest along the top.
  const LEN = .43, cy = u => .017 - .024 * u + .0085 * Math.sin(u * Math.PI), hw = u => lerp(.0235, .0115, u ** .85) * (1 - .3 * clamp((u - .95) / .05, 0, 1) ** 2), ht = u => lerp(.04, .0235, u) + .003 * Math.sin(u * Math.PI);
  const at = (u, a, b) => [u * LEN + .006 * a * ease.soft(clamp((u - .84) / .16, 0, 1)), cy(u) + a * hw(u), b * ht(u)];
  const face = (P, m, u0 = 0, u1 = 1, n = 56) => { const pos = [], uv = [], idx = [], K = P.length; for (let j = 0; j <= n; j++) for (let i = 0; i < K; i++) { pos.push(...at(lerp(u0, u1, j / n), P[i][0], P[i][1])); uv.push(i / (K - 1), j / n); } for (let j = 0; j < n; j++) for (let i = 0; i < K - 1; i++) { const a = j * K + i, b = a + K; idx.push(a, a + 1, b, a + 1, b + 1, b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); o.computeVertexNormals(); return M(o, m, 0, 0, 0, w); };
  const bend = (p, q, r, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = 1 - t; return [0, 1].map(e => k * k * p[e] + 2 * k * t * q[e] + t * t * r[e]); });
  const back = bend([1, .1], [.98, .92], [.62, 1]), brow = bend([.62, 1], [.48, 1.02], [.34, .97], 4), front = bend([.34, .97], [-.2, .66], [-.9, .56], 10), edge = bend([-.9, .56], [-1.03, .53], [-1, .34], 5), under = bend([-1, .34], [-.6, .44], [.4, .5], 4);
  for (const f of [back, brow, front, edge, under]) face(f, satin);
  { const P = [...back, ...brow, ...front, ...edge]; for (const u of [0, 1]) { const pos = [], uv = [], idx = [], n = P.length; pos.push(...at(u, 0, .5)); uv.push(.5, .5); P.forEach(q => { pos.push(...at(u, q[0], q[1])); uv.push(q[0] * .5 + .5, q[1]); }); for (let i = 1; i < n; i++) idx.push(0, i, i + 1); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); o.computeVertexNormals(); M(o, satin, 0, 0, 0, w); } }
  // moulding lines: a fine groove under the crest, the seam where the hinge cover meets the arm, a parting line near the tip
  face([[.27, .955], [.235, .94]], rubber, .1, .93); const seam = u => face([...back, ...brow, ...front, ...edge].map(([a, b]) => [a * 1.012, b * 1.012]), rubber, u, u + .0028, 1); seam(.115); seam(.945);
  // hinge block at the thick end: base ring on the glass, stub, folded cover, knuckles, steel pin, washer jet
  { const p = (r0, r1, h, m, x, y, z) => { const o = cyl(r0, r1, h, m, x, y, z, w, 36); o.rotation.x = Math.PI / 2; }; p(.0205, .023, .006, rubber, -.012, .02, .002); p(.0175, .019, .018, grain, -.012, .02, .013); p(.0168, .0168, .0014, rubber, -.012, .02, .0226);
    const h = chip(.034, .031, .017, .005, satin, -.0155, .0235, .0315, w); h.rotation.set(-.1, -.2, .42); const l = chip(.0255, .0225, .002, .0009, grain, -.0172, .0237, .0403, w); l.rotation.set(-.1, -.2, .42);
    for (const k of [-1, 0, 1]) { const o = cyl(.0052, .0052, .0082, k ? satin : grain, .0015, .0165 + k * .0096, .0315, w, 18); o.rotation.z = 0; } cyl(.0021, .0021, .0336, steel, .0015, .0165, .0315, w, 14); for (const k of [-1, 1]) cyl(.0034, .0034, .0013, steel, .0015, .0165 + k * .0165, .0315, w, 6);
    chip(.0095, .0072, .006, .002, grain, -.0235, .0365, .0335, w); for (const k of [-1, 1]) { const o = cyl(.0009, .0009, .0012, steel, -.0235 + k * .0024, .0405, .0345, w, 8); } }
  // the blade tucked under the lower edge: carrier, two spring-steel rails, claws, rubber with a leaning lip, end caps
  const by0 = u => cy(u) - hw(u) * .5, U0 = .045, U1 = .985, run = (dy, z, a, b, m, e = .6) => sweep(46, u => { const k = lerp(U0, U1, u); return [k * LEN, by0(k) + dy, z, a, b]; }, m, e);
  run(0, .0118, .0046, .0024, grain); for (const k of [-1, 1]) run(k * .0044, .0096, .0007, .0006, steel); run(0, .0088, .0036, .0014, rubber); run(0, .0064, .0011, .0014, rubber); run(0, .0048, .0026, .0008, rubber); run(-.0005, .0028, .0008, .0017, rubber); run(-.0012, .0008, .0005, .0011, rubber);
  for (let i = 0; i < 8; i++) { const k = lerp(.1, .93, i / 7); chip(.0072, .0126, .0052, .0012, satin, k * LEN, by0(k), .0112, w); } for (const k of [U0, U1]) chip(.0095, .0118, .0098, .0026, grain, k * LEN, by0(k), .0092, w);
  // a hundred-odd little parts become one mesh per material
  const by = new Map(); for (const o of w.children) { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); by.has(o.material) ? by.get(o.material).push(q) : by.set(o.material, [q]); o.geometry.dispose(); }
  w.clear(); for (const [m, L] of by) M(mergeGeometries(L), m, 0, 0, 0, w); return w;
};
// The braking surface is an annulus. U goes around the disc and V runs
// across the pad track, so individual scoring lines filter down cleanly.
function brakeKit(envMap,barrel){
  let seed=46;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const tracks=tex(512,256,(c,w,h)=>{
    const image=c.createImageData(w,h);
    let stain=0;
    for(let y=0;y<h;y++){
      stain=.93*stain+(random()-.5)*3;
      const line=9*(random()-.5)+stain-(random()<.03?16:0);
      const edge=1-sstep(0,11,Math.min(y,h-1-y));
      for(let x=0;x<w;x++){
        const a=x*TAU/w,i=(y*w+x)*4;
        const tone=170+line+3*Math.cos(a*3+y*.016)+2*Math.sin(a*7-y*.002)+5*(random()-.5);
        image.data[i]=tone-19*edge;image.data[i+1]=tone-3-29*edge;
        image.data[i+2]=tone-6-36*edge;image.data[i+3]=255;
      }
    }
    c.putImageData(image,0,0);
  });
  tracks.wrapS=THREE.RepeatWrapping;
  const steel=mat(0xffffff,{metalness:.76,roughness:.35,envMap,map:tracks});
  steel.name='Swept brake track';
  const cast=mat(0x797a7b,{roughness:.52,metalness:.55,envMap});
  const spring=mat(0xb0aba1,{roughness:.34,metalness:.73,envMap});
  spring.name='Caliper hardware';
  // Local +Z points through the wheel face. The bridge wraps behind the
  // outer lip with clearance for both spinning spokes and friction ring.
  return (wheel,s,front)=>{
    const disc=grp(0,0,0,wheel),mount=grp(0,0,0,wheel.parent);
    disc.rotation.y=mount.rotation.y=s*Math.PI/2;
    const R=front?.189:.174,inner=front?.114:.109;
    const section=(profile,m)=>{
      const geo=new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,-z)),80);
      geo.rotateX(-Math.PI/2);
      return M(geo,m,0,0,0,disc);
    };
    // Stepped hub, unswept shoulders and two cheeks with a vented edge.
    section([[.043,.03],[.086,.03],[.093,.025],[inner-.012,.005],[inner,.005]],barrel);
    section([[inner-.014,.005],[inner,.006],[inner,.007],[R-.004,.007],[R,.005],[R,-.003]],cast);
    section([[R,-.012],[R,-.021],[R-.003,-.023],[inner,-.023]],cast);
    section([[inner,.0074],[R-.004,.0074]],steel);
    // The dark inboard barrel and splash guard block the view of the
    // opposite tyre through the openings in the wheel.
    section([[R+.018,-.102],[.26,-.12],[.292,-.112],[.292,.064]],barrel);
    M(new THREE.CircleGeometry(R+.022,64),barrel,0,0,-.098,mount);
    for(let i=0;i<48;i++){
      const a=TAU*i/48;
      box(.016,.005,.01,cast,(R-.011)*Math.cos(a),(R-.011)*Math.sin(a),-.0075,disc).rotation.z=a+.24;
    }
    // Keep the hub and both cheeks on the rotating carrier. The pad
    // backing, casting and spring stay on the steering knuckle.
    const jaw=grp(0,0,0,mount);
    jaw.rotation.z=(front?-s: s)*Math.PI/2;
    jaw.scale.setScalar(front?1:R/.189);
    const part=(w,h,d,r,m,x,y,z)=>rbox(w,h,d,r,m,x,y,z,jaw);
    part(.125,.054,.008,.004,barrel,0,.15,.012);
    part(.132,.054,.024,.011,cast,0,.158,-.036);
    part(.109,.024,.06,.009,cast,0,.197,-.013);
    part(.132,.033,.014,.006,cast,0,.14,.019);
    for(const k of [-1,1]){
      const ear=grp(k*.053,.168,0,jaw);
      ear.rotation.z=-k*.31;
      rbox(.036,.055,.064,.009,cast,0,.022,-.006,ear);
      rbox(.039,.058,.014,.006,cast,0,-.008,.021,ear);
      cyl(.006,.006,.004,spring,0,-.02,.028,ear,6).rotation.x=Math.PI/2;
      part(.027,.052,.012,.006,cast,k*.019,.159,.019);
    }
    tube([[-.057,.148,.03],[-.047,.137,.03],[-.022,.137,.03],[0,.145,.03],
      [.022,.137,.03],[.047,.137,.03],[.057,.148,.03]],.00145,spring,jaw,false,20);
    fuse(wheel.parent,[wheel]);
  };
}

export function makeVolvo(color = 0x35465f, { env = 'day', shine = 1, interior = false } = {}) { // big three-row Swedish SUV
  const g = grp(), envMap = shineEnv(env), paint = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).multiplyScalar(.6), metalness: .62, roughness: .3, clearcoat: 1, clearcoatRoughness: .012, envMap, envMapIntensity: 1.2 * shine, side: 2 }), glass = new THREE.MeshPhysicalMaterial({ color: 0x05080c, metalness: 0, roughness: .03, clearcoat: 1, clearcoatRoughness: .01, envMap, envMapIntensity: 1.1 * shine, side: 2 }), bk = mat(0x08090b, { roughness: .42, side: 2 }), cr = mat(0xc4cad1, { metalness: .67, roughness: .26, envMap, envMapIntensity: .85 * shine, side: 2 }); const line = mat(0x04060a, { roughness: .8, side: 2 });
  // Wheel arches and panel gaps are cut in the body's shader from its own shape, so they stay perfectly crisp and flush at any distance.
  const bodyPaint = paint.clone(); bodyPaint.onBeforeCompile = sh => {
    sh.uniforms.tPaint = { value: paintMap() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    const side = [[.74, 1.2, .79, .9], [.79, .9, .79, .62], [.79, .62, .73, .435], [.73, .435, -.97, .435], [-.46, 1.2, -.46, .435], [-1.37, 1.2, -1.27, .94], [-1.27, .94, -1.03, .72], [-1.03, .72, -.97, .435], [1.844, .595, 2.025, .814], [2.025, .814, 2.27, .835], [-1.86, .6, -1.98, .845], [-1.98, .845, -2.2, .86]], top = [[.745, .96, .665, 2.3], [.665, 2.3, .55, 2.345], [.55, 2.345, 0, 2.36]], f = q => q.map(v => v.toFixed(4)).join(',');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO; uniform sampler2D tPaint; float gapV; vec3 peelN=vec3(0.); float sg(vec2 p,vec4 s){vec2 a=s.xy,b=s.zw-a;p-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if(abs(vO.x)>.52&&min(length(vO.zy-vec2(1.47,.385)),length(vO.zy-vec2(-1.47,.385)))<.43)discard;
if(vO.y>1.1&&abs(vO.x)<.7&&vO.z<.46&&vO.z>-2.1)discard; /* open above the cabin */
float dS=9.;if(abs(vO.x)>.62&&vO.y<1.13){${side.map(q => `dS=min(dS,sg(vO.zy,vec4(${f(q)})));`).join('')} if(vO.x<0.){vec2 q=abs(vO.zy-vec2(-1.86,.955))-vec2(.075,.055);dS=min(dS,abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.02));}}
// T8 charge door on the left front fender, opposite the filler.
if(vO.x>.87&&vO.z>.87&&vO.z<1.26){
  vec2 q=abs(vO.zy-vec2(1.071,.944))-vec2(.072,.054);
  dS=min(dS,abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.036));
}
if(vO.z< -2.395){
  vec2 h=vec2(abs(vO.x),vO.y);
  dS=min(dS,sg(h,vec4(.637,1.14,.641,.825)));
  dS=min(dS,sg(h,vec4(.641,.825,.603,.633)));
  dS=min(dS,sg(h,vec4(.603,.633,.555,.61)));
  dS=min(dS,sg(h,vec4(.555,.61,0.,.61)));
}
if(vO.y>.9&&vO.z>.95){vec2 h=vec2(abs(vO.x),vO.z);${top.map(q => `dS=min(dS,sg(h,vec4(${f(q)})));`).join('')}}
float fw=length(fwidth(vO))*.6;gapV=1.-smoothstep(.0024-fw*.3,.0024+fw*.84,dS);`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=(1.-gapV*.97)*mix(.45,1.,smoothstep(.27,.62,vO.y));').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 on=abs(normalize(cross(dFdx(vO),dFdy(vO)))); vec2 pq=on.y>.6?vO.xz:(on.x>on.z?vO.zy:vO.xy); vec4 pf=texture2D(tPaint,pq*9.5)*2.-1., pp=texture2D(tPaint,pq*2.6)*2.-1.; vec3 tx=normalize(cross(normal,vec3(.31,.2,.93))), ty=cross(normal,tx); normal=normalize(normal+(tx*pf.x+ty*pf.y)*.15); peelN=(tx*pp.z+ty*pp.w)*.011; }').replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal=normalize(clearcoatNormal+peelN);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-gapV;material.specularColor*=1.-gapV;');
  };
  const Zr = -2.46, Zf = 2.47, WY = .385, WZ = 1.47, WR = .43, E = .25;
  const HW = mono([[-2.46, .8], [-2.42, .875], [-2.3, .925], [-2, .96], [-1.4, .985], [0, .985], [1.4, .985], [1.9, .965], [2.2, .92], [2.36, .865], [2.44, .8], [2.47, .75]]);
  const TOP = mono([[-2.46, 1.04], [-2.42, 1.1], [-2.3, 1.15], [-1, 1.155], [.6, 1.145], [.95, 1.145], [1.4, 1.13], [2, 1.085], [2.3, 1.045], [2.42, 1.005], [2.47, .955]]), /* sills */ BOT = mono([[-2.46, .42], [-2.35, .36], [-2, .32], [0, .28], [1.8, .28], [2.3, .25], [2.47, .3]]);
  const kx = y => .985 - .34 * Math.max(0, .44 - y) - .026 * Math.exp(-(((y - .69) / .13) ** 2)) + .02 * clamp((y - .84) / .11, 0, 1) - .05 * clamp((y - .955) / .15, 0, 1); // tucked waist, crisp shoulder
  const dome = (z, x) => { const k = lerp(.7, .5, clamp((z - .95) / 1.4, 0, 1)), a = Math.abs(x); return (.024 * (1 - sstep(k - .035, k + .05, a)) + .012 * Math.max(0, 1 - (a / k) ** 2)) * clamp((z - .9) * 2, 0, 1) * (1 - .55 * sstep(2.25, 2.46, z)); };
  const secX = (z, y) => { const a = TOP(z), b = BOT(z), t = Math.min(1, Math.abs((y - (a + b) / 2) / ((a - b) / 2))); return HW(z) * Math.pow(1 - Math.pow(t, 2 / E), E / 2) * kx(y); };
  const hoodY = (z, x) => { const a = TOP(z), b = BOT(z), t = Math.min(.999, Math.abs(x) / HW(z)); return (a + b) / 2 + (a - b) / 2 * Math.pow(1 - Math.pow(t, 2 / E), E / 2) + dome(z, x); };
  const resample = (P, n) => { const L = [0]; for (let i = 1; i < P.length; i++) L[i] = L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const o = []; let j = 1; for (let i = 0; i <= n; i++) { const l = L[L.length - 1] * i / n; while (j < P.length - 1 && L[j] < l) j++; const t = (l - L[j - 1]) / (L[j] - L[j - 1] || 1); o.push([lerp(P[j - 1][0], P[j][0], t), lerp(P[j - 1][1], P[j][1], t)]); } return o; };
  const mesh = (pos, idx, m) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); return M(q, m, 0, 0, 0, g); };
  const loft = (zs, sec, n, m, caps) => { const pos = [], idx = [], N = n + 1; for (const z of zs) for (const [x, y] of resample(sec(z), n)) { pos.push(x, y, z); } for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * N + i, b = a + N; idx.push(a, a + 1, b, a + 1, b + 1, b); } if (caps) for (const j of [0, zs.length - 1]) { const c = pos.length / 3; for (let i = 0; i <= n; i++) { const q = (j * N + i) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); } const m0 = pos.length / 3; pos.push(0, .65, zs[j]); for (let i = 0; i < n; i++) j ? idx.push(m0, c + i, c + i + 1) : idx.push(m0, c + i + 1, c + i); } return mesh(pos, idx, m); };
  const skin = (f, nu, nv, m) => { const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const o = mesh(pos, idx, m); o.castShadow = false; return o; };
  const tintS = new THREE.MeshBasicMaterial({ color: 0x050809, transparent: true, opacity: .84, side: 2, depthWrite: false }), tintF = new THREE.MeshBasicMaterial({ color: 0x05080a, transparent: true, opacity: .8, side: 2, depthWrite: false }), tintR = new THREE.MeshBasicMaterial({ color: 0x030405, transparent: true, opacity: .94, side: 2, depthWrite: false }), sheen = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .02, ior: 1.62, envMap, envMapIntensity: .95 * shine, transparent: true, blending: THREE.AdditiveBlending, side: 2, depthWrite: false });
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  // lower body
  const bodySection=z=>{
    const a=TOP(z),b=BOT(z),P=[];
    for(let i=0;i<=360;i++){
      const q=i/360*TAU,c=Math.cos(q),s=Math.sin(q);
      const y=(a+b)/2+(a-b)/2*Math.sign(s)*Math.pow(Math.abs(s),E);
      const x=Math.sign(c)*Math.pow(Math.abs(c),E)*HW(z)*kx(y);
      P.push([x,y+(s>0?dome(z,x)*Math.pow(s,.3):0)]);
    }
    return P;
  };
  // Keep the bumper samples and silhouette. The straight sections of
  // the highway car need fewer rings than the garage close-up.
  const highway=interior && env==='dusk';
  const body=loft([...range(Zr,-2.3,10),...range(-2.27,2.27,highway?88:150),...range(2.3,Zf,12)],bodySection,highway?152:260,bodyPaint,true);
  if(highway){
    // The street shadow map resolves 16 mm per texel. Trace the same
    // silhouette with a coarser loft and leave the visible shell intact.
    body.castShadow=false;
    const mask=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
    const caster=loft([...range(Zr,-2.3,4),...range(-2.24,2.24,28),...range(2.3,Zf,4)],bodySection,56,mask,true);
    caster.name='XC90 shadow hull';
    caster.receiveShadow=false;
  }
  box(1.08, .2, 4.1, bk, 0, .46, 0, g);
  // cabin: the shell is cut out where the glass goes, so you can see the seats
  const GT = mono([[-2.36, 1.16], [-2.3, 1.36], [-2.2, 1.55], [-2.08, 1.67], [-1.8, 1.735], [-1, 1.775], [-.4, 1.785], [.05, 1.765], [.3, 1.7], [.65, 1.46], [1.02, 1.16]]), GW = mono([[-2.36, .77], [-2.2, .835], [-1.8, .88], [-.5, .892], [.4, .875], [1.02, .81]]), B0 = 1.08, EG = .28, tap = y => 1 - .2 * (y - 1.1) / .68;
  const gx = (z, y) => { const t = clamp((y - B0) / (GT(z) - B0), 0, 1); return GW(z) * tap(y) * Math.pow(1 - Math.pow(t, 2 / EG), EG / 2); }, Yt = z => Math.min(1.675, GT(z) - .085) - 1.1 * Math.max(0, -1.72 - z) ** 1.6, Yb = z => 1.165 + .25 * Math.max(0, -1.6 - z) ** 1.4, z0 = -2.0, z1 = .845, gy = (z, x) => { let y = GT(z); for (let i = 0; i < 5; i++) { const r = Math.min(.999, Math.abs(x) / (GW(z) * tap(y))); y = B0 + (GT(z) - B0) * Math.pow(1 - Math.pow(r, 2 / EG), EG / 2); } return y; };
  const holes = sh => { const A = f => Array.from({ length: 41 }, (_, i) => f(lerp(-2.05, .9, i / 40)).toFixed(4)).join(','); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO; const float YT[41]=float[41](${A(Yt)}); const float YB[41]=float[41](${A(Yb)});`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float wq=clamp((vO.z+2.05)/2.95*40.,0.,39.999); int wi=int(wq); float wf=wq-float(wi);
if(vO.z>-1.985&&vO.z<.83&&vO.y>mix(YB[wi],YB[wi+1],wf)+.006&&vO.y<mix(YT[wi],YT[wi+1],wf)-.004)discard;
if(vO.z>.3&&vO.z<.945&&abs(vO.x)<mix(.6,.695,(vO.z-.285)/.67))discard;
if(vO.z<-2.142&&vO.z>-2.327&&vO.y>1.2&&abs(vO.x)<mix(.622,.565,(vO.z+2.335)/.2))discard;`); };
  const shell = paint.clone(), lining = mat(0x24262a, { roughness: 1, side: 1 }); shell.onBeforeCompile = holes; lining.onBeforeCompile = holes;
  { // inside: a real cabin. Low floor, footwells, door panels, console, three rows of light leather
    const le = mat(0xd4bb96, { roughness: .6 }), pf = mat(0xbba284, { roughness: .75 }), dkp = mat(0x15171a, { roughness: .8 }), rug = mat(0x0c0d0f, { roughness: 1 }), oak = mat(0x6e4f30, { roughness: .5 }), I = grp(0, 0, 0, g), FL = .64, RF = .87;
    box(1.42, .02, 1.52, rug, 0, FL, -.27, I); box(1.42, .02, 1.12, rug, 0, RF, -1.57, I); box(1.42, RF - FL, .02, rug, 0, (FL + RF) / 2, -1.02, I); box(1.42, .3, .02, rug, 0, 1.02, -2.12, I); box(1.42, .54, .02, rug, 0, .9, .49, I); box(1.42, .02, .5, dkp, 0, 1.162, .64, I); // floor, step up over the rear axle, tail wall, firewall, cowl
    for (const s of [-1, 1]) { box(.02, .54, 2.62, dkp, s * .705, .9, -.81, I); box(.12, .018, 2.36, dkp, s * .752, 1.164, -.74, I); for (const [z, l] of [[-.1, .72], [-.98, .6]]) { rbox(.07, .06, l, .025, le, s * .675, 1.03, z, I); if (!interior || z < -.5) rbox(.03, .022, l * 1.1, .008, oak, s * .692, 1.105, z, I); rbox(.05, .1, l * .8, .02, dkp, s * .682, .78, z, I); } }
    const seat = (x, z, w, top, sit, r, fl, len = .44) => { const q = grp(x, sit - .05, z, I), h = top - sit + .05; q.rotation.x = r; rbox(w, h, .13, .05, le, 0, h / 2, 0, q); rbox(w * .56, h * .8, .03, .012, pf, 0, h / 2, .062, q); for (const k of [-1, 1]) { cyl(.007, .007, .12, cr, k * .05, h + .03, 0, q, 6); rbox(.055, h * .72, .07, .025, le, k * (w / 2 - .035), h * .46, .07, q); } rbox(w * .56, .14, .09, .035, le, 0, h + .12, .01, q);
      const cz = z + len / 2 + .02; rbox(w, .13, len, .05, le, x, sit - .065, cz, I); rbox(w * .58, .02, len * .84, .008, pf, x, sit + .002, cz, I); for (const k of [-1, 1]) rbox(.06, .06, len * .9, .025, le, x + k * (w / 2 - .035), sit + .008, cz, I); rbox(w * .8, sit - .13 - fl, len * .72, .02, dkp, x, (sit - .13 + fl) / 2, cz, I); };
    seat(.36, -.42, .46, 1.49, .87, -.16, FL); seat(-.36, -.42, .46, 1.49, 1, -.16, FL); for (const x of [-.47, 0, .47]) seat(x, -1.04, .42, 1.45, .98, -.18, FL, .4); for (const x of [-.34, .34]) seat(x, -1.68, .4, 1.41, 1.02, -.16, RF, .36);
    rbox(.21, .32, .86, .04, dkp, 0, .8, -.02, I); rbox(.19, .05, .36, .022, le, 0, .975, -.26, I);
    if (interior) {
      const keep = cockpit(g, I, { dark: dkp, hide: le, rug, metal: cr }, { M, grp, box, cyl, plane, tex, mat, fuse, tube });
      I.traverse(o => { o.castShadow = o.receiveShadow = false; });
      fuse(I, keep);
      g.cabin = I;
    } else {
      rbox(.17, .012, .4, .005, oak, 0, .962, .14, I); for (const z of [.02, .11]) cyl(.034, .034, .012, rug, 0, .966, z, I, 24); cyl(.012, .015, .05, cr, 0, .985, .23, I, 14); rbox(.034, .036, .05, .012, mat(0xcfe0ea, { roughness: .08 }), 0, 1.02, .23, I); // console, cups, crystal shifter
      rbox(1.42, .13, .34, .05, dkp, 0, 1.19, .56, I); rbox(1.4, .3, .2, .05, dkp, 0, 1.0, .6, I); rbox(1.3, .02, .27, .01, le, 0, 1.252, .565, I); rbox(1.2, .006, .025, .002, rug, 0, 1.263, .66, I); rbox(1.36, .02, .02, .006, oak, 0, 1.215, .39, I); rbox(.34, .05, .1, .02, dkp, .36, 1.268, .46, I); cyl(.022, .026, .26, dkp, .36, 1.2, .38, I, 14).rotation.x = 1.15;
      for (const [x, w] of [[.29, .07], [.43, .07]]) rbox(w, .1, .012, .005, cr, x, .8, .44, I).rotation.x = -.5; // pedals
      // seventy-odd parts become one mesh per material
      I.updateMatrixWorld(true); const by = new Map(), inv = I.matrixWorld.clone().invert(); I.traverse(o => { if (!o.isMesh) return; const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); by.has(o.material) ? by.get(o.material).push(q) : by.set(o.material, [q]); o.geometry.dispose(); }); I.clear(); for (const [m, L] of by) M(mergeGeometries(L), m, 0, 0, 0, I).castShadow = false;
      const sw = grp(.36, 1.27, .27, g); sw.rotation.x = -.42; M(new THREE.TorusGeometry(.165, .015, 10, 40), dkp, 0, 0, 0, sw); rbox(.13, .09, .03, .012, dkp, 0, 0, .005, sw); box(.3, .025, .012, dkp, 0, 0, 0, sw); fuse(sw); g.steer = a => { for (const k of g.knuckles) k.rotation.y = a; sw.rotation.z = a * 3.2; }; g.wheelIn = sw; const sc = rbox(.17, .24, .014, .006, mat(0x05070a, { roughness: .1, emissive: 0x24507a, emissiveIntensity: .22 }), 0, 1.31, .4, g); sc.rotation.x = -.2;
    }
  }
  loft([...range(-2.36, -2, 22), ...range(-1.95, .95, 50), 1.02], z => { const P = []; for (let i = 0; i <= 240; i++) { const q = i / 240 * Math.PI, c = Math.cos(q), y = B0 + (GT(z) - B0) * Math.pow(Math.sin(q), EG); P.push([Math.sign(c) * Math.pow(Math.abs(c), EG) * GW(z) * tap(y), y]); } return P; }, 60, shell);
  { const o = g.children[g.children.length - 1], k = new THREE.Mesh(o.geometry, lining); k.scale.set(.985, 1, 1); k.position.y = -.008; g.add(k); }
  const pane = (f, nu, nv, m) => { const a = skin(f, nu, nv, m); a.renderOrder = 2; a.receiveShadow = false; const b = new THREE.Mesh(a.geometry, sheen); b.renderOrder = 3; g.add(b); if (m === tintF && g.windshield) g.windshield.push(a, b); };
  const ws = (u0, u1, v0, v1, n, m, k) => skin((u, v) => { const V = lerp(v0, v1, v), z = lerp(.99, .235, V), x = (lerp(u0, u1, u) * 2 - 1) * lerp(.735, .635, V); return [x, gy(z, x) + k, z + k]; }, n, n, m); ws(0, 1, 0, .075, 24, bk, .006); ws(0, 1, .93, 1, 24, bk, .006); ws(0, .035, 0, 1, 24, bk, .006); ws(.965, 1, 0, 1, 24, bk, .006); ws(.43, .57, .84, .94, 8, bk, .005); pane((u, v) => { const z = lerp(.955, .285, v), x = (u * 2 - 1) * lerp(.7, .605, v); return [x, gy(z, x) + .01, z + .01]; }, 24, 24, tintF);
  pane((u, v) => { const z = lerp(-2.335, -2.13, v), x = (u * 2 - 1) * lerp(.63, .57, v); return [x, gy(z, x) + .004, z - .012]; }, 20, 20, tintR);
  // Two curved glass panels over a recessed gasket. Round the outer ends
  // by pulling in the final few centimetres of each cross section.
  const roofPane=(a,b,width,height,m)=>skin((u,v)=>{
    const z=lerp(a,b,.5-.5*Math.cos(v*Math.PI));
    const r=Math.max(0,.062-Math.min(z-a,b-z));
    const x=(2*u-1)*(width-.062+Math.sqrt(Math.max(0,.062**2-r*r)));
    return [x,gy(z,x)+height,z];
  },20,26,m);
  if(interior){
    roofPane(-1.58,.105,.537,.005,bk);
    roofPane(-1.559,-.717,.518,.011,glass);
    roofPane(-.688,.084,.518,.014,glass);
    for(let j=1;j<9;j++){
      const v=.069+j*.088,z=lerp(-2.335,-2.13,v);
      const pts=Array.from({length:15},(_,i)=>{
        const x=(i/7-1)*lerp(.606,.544,v);
        return [x,gy(z,x)+.005,z-.014];
      });
      tube(pts,.0012,bk,g,false,18);
    }
  }else skin((u,v)=>{
    const z=lerp(-1.55,.08,v),x=(2*u-1)*.52;
    return [x,gy(z,x)+.006,z];
  },12,16,glass);
  // curved strips that follow the nose and tail corners: l is the distance from the centre line
  const path = (y, end, cab) => { const P = [[0, 0]]; if (!cab) { const a = end > 0 ? Zf : Zr; P[0] = [0, a]; for (let i = 0; i <= 90; i++) { const z = a - end * i * .012; P.push([secX(z, y), z]); } } else { let zr = -2.36; while (GT(zr) < y && zr < -1.8) zr += .002; P[0] = [0, zr]; for (let i = 0; i <= 90; i++) { const z = zr + .0006 * i * i; P.push([gx(z, y), z]); } } return P; };
  const along = (P, l, off) => { for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l <= d || i === P.length - 1) { const t = d ? l / d : 0, dx = (P[i][0] - P[i - 1][0]) / (d || 1), dz = (P[i][1] - P[i - 1][1]) / (d || 1), e = P[0][1] > 0 ? 1 : -1; return [lerp(P[i - 1][0], P[i][0], t) - dz * e * off, lerp(P[i - 1][1], P[i][1], t) + dx * e * off]; } l -= d; } };
  const strip = (s, end, l0, l1, yA, yB, off, m, nu = 22, nv = 4, cab = false) => skin((u, v) => { const f = q => typeof q === 'function' ? q(u, v) : q, y = lerp(f(yA), f(yB), v), l = lerp(f(l0), f(l1), u), [x, z] = along(path(y, end, cab), l, off); return [s * x, y, z]; }, nu, nv, m);
  g.lamps = glow(0xf4f9ff, 3); g.tails = new THREE.MeshPhysicalMaterial({ ...tailTex(interior), emissive: 0xffffff, emissiveIntensity: 1.25, roughness: .23, clearcoat: .64, clearcoatRoughness: .14, envMap, envMapIntensity: .43 * shine }); g.lamps.side = g.tails.side = 2; const lens = new THREE.MeshPhysicalMaterial({ color: 0x740710, roughness: .18, metalness: .2, clearcoat: 1, envMapIntensity: 1.6, side: 2 });
  // Reuse the inset screen across the lower intake and both air ducts.
  // Inset the bevel shading into a mipmapped tile so the mesh doesn't
  // flicker as the car pulls away from the camera.
  const screen=interior?mat(0xffffff,{side:2,metalness:.38,roughness:.47,map:tex(128,128,c=>{
    c.fillStyle='#050708';c.fillRect(0,0,128,128);
    c.lineWidth=6;c.lineJoin='round';
    for(let j=-1;j<=3;j++)for(let i=-1;i<=2;i++){
      const x=i*64+(j%2)*32,y=j*32;
      c.strokeStyle='#12171e';c.beginPath();c.moveTo(x-32,y);
      c.lineTo(x-16,y+16);c.lineTo(x+16,y+16);c.lineTo(x+32,y);c.stroke();
      c.strokeStyle='#49515b';c.beginPath();c.moveTo(x-32,y);
      c.lineTo(x-16,y-16);c.lineTo(x+16,y-16);c.lineTo(x+32,y);c.stroke();
    }
  },{repeat:[1,1]})}):null;
  function intake(s,a,b,low,high,off,nu,nv){
    const mesh=strip(s,1,a,b,low,high,off,screen,nu,nv);
    const pos=mesh.geometry.attributes.position,uv=[];
    for(let i=0;i<pos.count;i++)uv.push((pos.getX(i)-s*pos.getZ(i)*.65)/.061,pos.getY(i)/.036);
    mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  }
  for (const s of [-1, 1]) {
    // side glass, pillars, chrome surround
    for (const [a, b, m] of [[z0, -.46, tintR], [-.46, z1, tintS]]) pane((u, v) => { const z = lerp(a, b, u), y = lerp(Yb(z), Math.max(Yb(z) + .002, Yt(z)), v); return [s * (gx(z, y) + .005), y, z]; }, 34, 10, m); for (const [a, b] of [[-.52, -.4], [-1.36, -1.28]]) skin((u, v) => { const z = lerp(a, b, u) - v * .03, y = lerp(Yb(z), Yt(z), v); return [s * (gx(z, y) + .009), y, z]; }, 2, 10, bk);
    const lp = []; for (let i = 0; i <= 26; i++) { const z = lerp(z1, z0, i / 26); lp.push([s * (gx(z, Yb(z)) + .008), Yb(z) - .004, z]); } for (let i = 0; i <= 30; i++) { const z = lerp(z0, z1 - .02, i / 30), y = Math.max(Yb(z) + .01, Yt(z)); lp.push([s * (gx(z, y) + .008), y + .004, z]); } tube(lp, .0088, cr, g, true, 180);
    const rl = []; for (let i = 0; i <= 14; i++) { const k = i / 14, z = lerp(.12, -1.98, k), x = lerp(.6, .57, k); rl.push([s * x, gy(z, x) + (i === 0 || i === 14 ? .0 : .046), z]); } tube(rl, .0145, cr, g, false, 70);
    // doors, handles, trims
    if(interior){
      // Satin handle inlays, keyless sensors and the matte rail feet.
      for(const z of [-.24,-1.1]){
        const x=s*(secX(z,.99)+.032);
        rbox(.003,.008,.169,.0014,cr,x,.998,z,g);
        for(const dz of [.055,.062,.069])box(.002,.009,.002,line,x+s*.002,.998,z+dz,g);
      }
      for(const z of [-1.855,-.93,-.002]){
        const x=s*lerp(.6,.57,(.12-z)/2.1);
        rbox(.043,.047,.124,.013,bk,x,gy(z,x)+.017,z,g);
      }
    }
    for (const z of [-.24, -1.1]) { rbox(.02, .06, .19, .009, line, s * (secX(z, .99) - .002), .985, z, g); rbox(.028, .03, .2, .012, paint, s * (secX(z, .99) + .018), .995, z, g); }
    skin((u, v) => { const z = lerp(.66, -.9, u), y = lerp(.436, .482, v) + .02 * (1 - u) * 0; return [s * (secX(z, y) + .006 + .02 * Math.sin(v * Math.PI)), y, z]; }, 20, 6, cr); skin((u, v) => { const z = lerp(1.005, -1.005, u), y = lerp(.285, .385, v); return [s * (secX(z, y) + .006), y, z]; }, 30, 5, bk);
    const mr = rbox(.222, .132, .12, .05, paint, s * 1.08, 1.222, .66, g); mr.rotation.y = s * .18;
    if (interior) {
      // Reuse the corresponding edge of the panoramic rear camera for each door glass.
      const mirror = plane(.174, .095, g.rearView, s * 1.07, 1.222, .588, g);
      mirror.rotation.y = Math.PI + s * .18;
      const uv = mirror.geometry.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setX(j, (s > 0 ? 1 : .38) - uv.getX(j) * .38);
    }
    rbox(.184, .102, .02, .008, cr, s * 1.07, 1.222, .601, g).rotation.y = s * .18; rbox(.12, .009, .014, .004, mat(0xd98a2a, { roughness: .2, emissive: 0x6a3000, emissiveIntensity: .3 }), s * 1.115, 1.2, .716, g).rotation.y = s * .25; rbox(.2, .05, .11, .02, bk, s * 1.075, 1.166, .657, g).rotation.y = s * .18; const am = box(.17, .035, .06, bk, s * .96, 1.155, .68, g); am.rotation.z = s * .25;
    // rolled arch lips and dark wells
    for (const w of [WZ, -WZ]) { const LP = [[-.03, -.05], [-.01, -.004], [0, .0045], [.02, .0055], [.04, .003], [.052, -.002]]; skin((u, v) => { const a = lerp(-.1, Math.PI + .1, u), q = v * (LP.length - 1), i = Math.min(LP.length - 2, Math.floor(q)), r = WR + lerp(LP[i][0], LP[i + 1][0], q - i), z = w + Math.cos(a) * r, y = Math.max(.27, WY + Math.sin(a) * r); return [s * (secX(z, y) + lerp(LP[i][1], LP[i + 1][1], q - i)), y, z]; }, 72, 10, paint);
      const dk2 = new THREE.MeshBasicMaterial({ color: 0x030304, side: 2 }), wl = M(new THREE.CylinderGeometry(WR - .008, WR - .008, .37, 48, 1, true, -.2, Math.PI + .4), dk2, s * .75, WY, w, g); wl.rotation.z = Math.PI / 2; const bkp = M(new THREE.CircleGeometry(WR, 40, -.2, Math.PI + .4), dk2, s * .566, WY, w, g); bkp.rotation.y = Math.PI / 2; }
    // The DRL runs right into the grille. Recess the individual matrix
    // optics under it in a single dark, wraparound lens.
    const bottom=u=>.847-.056*Math.sin(u*Math.PI*.85)+.038*u**4;
    const top=u=>.899+.056*u-.014*u**4;
    strip(s,1,.5,1.17,bottom,top,.008,glass,42,6);
    strip(s,1,.5,1.17,top,u=>top(u)+.005,.012,cr,36,1);
    for(let j=0;j<6;j++){
      const l=.588+j*.058, y=.849-.017*Math.sin(j*.44);
      strip(s,1,l,l+.053,y-.018,y+.018,.011,bk,4,2);
      strip(s,1,l+.004,l+.049,y-.012,y+.012,.014,cr,4,2);
      strip(s,1,l+.006,l+.047,y-.007,y+.011,.016,glass,4,2);
      strip(s,1,l+.009,l+.043,y+.004,y+.007,.018,cr,3,1);
      if(interior){
        // Recessed projector, reflector lip and a narrow blue lens highlight.
        strip(s,1,l+.011,l+.042,y-.007,y+.003,.018,cr,4,1);
        strip(s,1,l+.014,l+.039,y-.006,y+.003,.019,glass,4,1);
        strip(s,1,l+.016,l+.037,y-.002,y+.001,.020,g.lamps,4,1);
      }
    }
    strip(s,1,.504,.991,u=>.872+.009*u,u=>.89+.01*u,.019,g.lamps,26,2);
    strip(s,1,(u,v)=>.958+.048*v,(u,v)=>.983+.043*v,.817,.935,.019,g.lamps,3,8);
    strip(s,1,.986,1.103,.881,.899,.018,g.lamps,8,2);
    // Black air curtains and the bright folded blade below each cheek.
    const inside=(u,v)=>.678+.091*v-.033*Math.sin(v*Math.PI);
    const outside=(u,v)=>.953-.058*v+.022*Math.sin(v*Math.PI);
    strip(s,1,inside,outside,.37,.751,.009,bk,16,14);
    strip(s,1,(u,v)=>outside(u,v)-.03,outside,.37,.751,.017,cr,3,16);
    const inset=(u,v)=>inside(u,v)+.034,outer=(u,v)=>outside(u,v)-.063;
    if(interior){
      intake(s,inset,outer,.381,.736,.016,10,14);
      for(const y of [.524,.596,.668]){
        const v=(y-.37)/.381;
        strip(s,1,inset(0,v),outer(0,v),y,y+.009,.019,glass,10,1);
      }
    }else strip(s,1,inset,outer,.37,.751,.016,glass,10,14);
    strip(s,1,0,.949,u=>.31+.064*u**6,u=>.332+.087*u**6,.024,cr,38,4);
    strip(s,1,.68,.88,u=>.432+.08*u,u=>.444+.079*u,.023,cr,10,2);
    // tail lights: one lens that runs down the pillar, sweeps out over the shoulder and hooks back under. Rows go up the car, u runs from the tailgate outwards.
    { const lc = y => path(y, -1, true)[34][0] + .03, NU = 16, NV = 64, Y0 = .8, Y1 = 1.63, pos = [], uv = [], idx = []; for (let j = 0; j <= NV; j++) { const y = lerp(Y0, Y1, j / NV), w = sstep(1.07, 1.25, y), A = path(Math.min(y, .99), -1), yc = Math.max(y, 1.16), B = path(yc, -1, true), c = lc(yc), li = .645 + .03 * sstep(.98, .8, y), lo = 1.045 - .03 * sstep(.95, .8, y);
      for (let i = -1; i <= NU + 1; i++) { const u = clamp(i / NU, 0, 1), o = i < 0 || i > NU ? -.05 : .016, q = along(A, lerp(li, lo, u), o), r = along(B, lerp(c - .08, c + .06, u), o); pos.push(s * lerp(q[0], r[0], w), y, lerp(q[1], r[1], w)); uv.push(u, j / NV); } }
      const N = NU + 3; for (let j = 0; j < NV; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + N; idx.push(a, a + 1, b, a + 1, b + 1, b); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); M(q, g.tails, 0, 0, 0, g).castShadow = false;
      strip(s, -1, (u, v) => .585 - .055 * v, (u, v) => lc(lerp(1.17, 1.6, v)) - .07, 1.17, 1.6, .009, glass, 12, 20, true);
      strip(s,-1,0,.64,1.165,interior?1.251:1.2,.009,glass,16,6,true);
    }
    {
      strip(s,-1,0,.935,.589,.6,.012,cr,26,2);
      strip(s,-1,0,.95,.425,u=>.515+.037*u**4,.018,bk,34,6);
      strip(s,-1,0,.893,u=>.429+.052*u**4,u=>.453+.063*u**4,.024,cr,36,3);
      strip(s,-1,.613,.932,u=>.512+.025*u,u=>.539+.022*u,.024,lens,22,2);
      if(interior){
        // Recessed corner reflectors and a shallow folded lower valance.
        for(let j=0;j<22;j++){
          const x=.62+j*.0135,y=.514+.025*j/22;
          strip(s,-1,x,x+.003,y,y+.021,.025,bk,2,1);
        }
        strip(s,-1,0,.605,.464,u=>.508-.036*u**5,.02,glass,20,3);
        strip(s,-1,0,.605,u=>.505-.036*u**5,u=>.509-.036*u**5,.022,cr,20,1);
        for(const x of [.13,.28,.43])
          strip(s,-1,x,x+.013,.462,.5,.024,bk,2,2);
      }
     }
    { // satin frame that thickens behind the last window
      const Q = []; for (let i = 0; i <= 20; i++) { const z = lerp(-1.35, z0, i / 20); Q.push([z, Yb(z) - .004]); } for (let i = 1; i <= 8; i++) Q.push([z0, lerp(Yb(z0), Yt(z0), i / 8)]); for (let i = 1; i <= 20; i++) { const z = lerp(z0, -1.4, i / 20); Q.push([z, Yt(z) + .004]); } const n = Q.length - 1; skin((u, v) => { const k = Math.round(u * n), [z, y] = Q[k], w = .034 * Math.sin(Math.PI * k / n) ** 1.5 * v, dz = z + 1.62, dy = (y - 1.38) * 1.3, d = Math.hypot(dz, dy), Z = z + dz / d * w, Y = y + dy / d * w; return [s * (gx(Z, Y) + .011), Y, Z]; }, n, 3, cr); }
  }
  { // the mural across the rear glass, bent to the same curve as the window under it
    const t = windowArt, NU = 40, NV = 14, pos = [], uv = [], idx = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const v = j / NV, u = i / NU, k = lerp(.02, .985, v), z = lerp(-2.335, -2.13, k), x = (1 - u * 2) * lerp(.622, .562, k); pos.push(x, gy(z, x) + .006, z - .017); uv.push(u, v); } for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); const o = M(q, filmMat(t, envMap, shine), 0, 0, 0, g); o.renderOrder = 4; o.castShadow = false;
    if(interior)o.material.side=THREE.FrontSide;
    if(interior&&env==='studio'){
      // Keep the reflection in the glass and diffuse it on the print.
      sheen.opacity=.44;sheen.roughness=.065;
      o.material.color.setScalar(.38);
      o.material.roughness=.69;
      o.material.clearcoat=.23;o.material.clearcoatRoughness=.28;
    }
  }
  // The diagonal dividing rail passes through the badge. On one side
  // the fins meet the rail, on the other they run parallel to it.
  const yb=.606,yt=.902,mid=(yb+yt)*.5;
  const hw=y=>lerp(.452,.497,(y-yb)/(yt-yb))-.05*Math.max(0,1-(y-yb)/.05)**2;
  const outline=[];
  for(let i=0;i<=18;i++){
    const y=lerp(yb,yt,i/18);
    outline.push([hw(y),y,2.491]);
  }
  const crossbar=(y,d)=>range(-.95,.95,16).map(t=>[d*t*hw(y),y,2.491]);
  const rim=[...outline,...crossbar(yt,-1),...outline.slice().reverse().map(([x,y,z])=>[-x,y,z]),...crossbar(yb,1)];
  const recess=new THREE.Shape(rim.map(([x,y])=>new THREE.Vector2(x,y)));
  M(new THREE.ShapeGeometry(recess),bk,0,0,2.48,g).castShadow=false;
  tube(rim,.009,cr,g,true,144);
  const blade=(x,y,X,Y,width,z,m)=>{
    const o=box(width,Math.hypot(X-x,Y-y),.009,m,(x+X)/2,(y+Y)/2,z,g);
    o.rotation.z=-Math.atan2(X-x,Y-y);
    o.castShadow=false;
  };
  const split=y=>1.27*(y-mid);
  for(const side of [-1,1])for(let i=-15;i<=15;i++){
    const xAt=y=>i*.048+side*split(y);
    let a,b;
    for(let j=0;j<=96;j++){
      const y=lerp(yb,yt,j/96),x=xAt(y);
      if(Math.abs(x)>hw(y)-.004||side*(x-split(y))<.011)continue;
      a??=y;b=y;
    }
    if(a===undefined||b-a<.006)continue;
    blade(xAt(a),a,xAt(b),b,.018,2.486,line);
    blade(xAt(a),a,xAt(b),b,.009,2.492,cr);
  }
  blade(split(yb),yb,split(yt),yt,.025,2.495,bk);
  blade(split(yb),yb,split(yt),yt,.014,2.501,cr);
  const bd = cyl(.076, .076, .03, bk, 0, .754, 2.496, g, 40); bd.rotation.x = Math.PI / 2; M(new THREE.TorusGeometry(.072, .0085, 12, 44), cr, 0, .754, 2.512, g); const vt = sign('VOLVO', { w: .13, h: .034, bg: '#0a0c12', size: 224, font: '"Arial Black",sans-serif' }); vt.position.set(0, .754, 2.514); g.add(vt); const ar = box(.041, .01, .01, cr, .066, .82, 2.512, g); ar.rotation.z = .785;
  for(const k of [-1,1])box(k>0?.026:.008,k>0?.008:.026,.009,cr,.08-(k>0?.009:0),.834-(k>0?0:.009),2.515,g);
  for(const s of [-1,1]){
    strip(s,1,0,(u,v)=>.696-.136*v,.328,.553,.012,bk,25,6);
    if(interior)intake(s,0,(u,v)=>.672-.136*v,.343,.546,.015,30,5);
    for(let i=0;i<5;i++){
      const width=.665-i*.026,y=.355+i*.041;
      strip(s,1,0,width,y,y+.007,.021,glass,14,1);
      if(interior)strip(s,1,0,width,y+.007,y+.009,.021,cr,14,1);
    }
  }
  const plate = (y, z, r) => { const p = grp(0, y, z, g); p.rotation.y = r; rbox(.5, .115, .012, .006, bk, 0, 0, -.004, p); const t = sign('ZEK 10T', { w: .43, h: .1, fg: '#15171c', bg: '#f4f5f7', size: 179, font: '"Arial Black",sans-serif' }); t.position.set(.025, 0, .004); p.add(t); t.material.emissiveIntensity = .06; t.material.roughness = .5; const e = sign('S', { w: .045, h: .1, bg: '#1746b0', size: 700, px: 256 }); e.position.set(-.212, 0, .004); p.add(e); e.material.emissiveIntensity = .06; }; if(!interior){plate(.505, 2.492, 0); plate(.7, -2.478, Math.PI);}
  { // roof spoiler: painted lid, black underside, high brake light
    const e = x => { const k = Math.abs(x) / .62; return [-2.37 + .05 * k * k + .1 * k ** 5, 1.708 - .03 * k * k - .045 * k ** 5]; }, top = (u, v) => { const x = lerp(-.62, .62, u), [ze, ye] = e(x), z = lerp(-1.76, ze, v); return [x, lerp(gy(-1.76, x) + .003, ye, v) + .012 * Math.sin(v * Math.PI), z]; }; skin(top, 30, 10, paint).castShadow = true; skin((u, v) => { const x = lerp(-.62, .62, u), [ze, ye] = e(x); return v < .34 ? [x, ye - .03 * v / .34, ze + .004 * v] : [x, lerp(ye - .03, gy(-2.06, x) - .004, (v - .34) / .66), lerp(ze, -2.06, (v - .34) / .66)]; }, 30, 9, bk);
    for (const s of [-1, 1]) skin((u, v) => { const x = s * .62, [ze, ye] = e(x), z = lerp(-1.76, ze, u); return [x, lerp(lerp(gy(-1.76, x) + .003, ye, u) + .012 * Math.sin(u * Math.PI), lerp(gy(-1.76, x) - .02, ye - .03, u), v), z]; }, 10, 2, paint);
    g.stopLamp=glow(0xff0712, interior?.085:.9);
    rbox(.5, .014, .012, .004, g.stopLamp, 0, 1.69, -2.371, g).castShadow=false;
  }
  // tail
  if(!interior){
    const vl=sign('V  O  L  V  O',{w:.59,h:.075,fg:'#e3e9ef',size:124,font:'"Arial Black",sans-serif'});
    vl.position.set(0,.96,-2.474);vl.rotation.y=Math.PI;g.add(vl);
  }
  // The lip shades the plate recess. Inset camera and twin plate lamps.
  rbox(.594,.025,.034,.011,paint,0,.8,-2.468,g);
  rbox(.547,.012,.023,.005,bk,0,.785,-2.468,g);
  for(const s of [-1,1])box(.054,.004,.016,cr,s*.159,.778,-2.472,g);
  cyl(.009,.009,.012,glass,0,.782,-2.481,g,16).rotation.x=Math.PI/2;
  g.wiper=rearWiper(g,GT);
  // wheels: five twin-spoke alloys cut from one plate, dark barrel, real disc and caliper behind
  g.wheels = []; g.knuckles = []; const TB = q => tex(4096, 512, (c, W, H) => { c.fillStyle = q ? '#8a8a8a' : '#161618'; c.fillRect(0, 0, W, H); const a = H * .37, b = H * .63; c.fillStyle = q ? '#d0d0d0' : '#1b1b1d'; c.fillRect(0, a, W, b - a); c.fillStyle = q ? '#000' : '#050506'; for (const y of [.42, .475, .525, .58]) c.fillRect(0, H * y - 4, W, 8); for (let x = 0; x < W; x += 32) { for (const [y0, y1, k] of [[a, H * .42, 12], [H * .42, H * .475, -10], [H * .525, H * .58, 10], [H * .58, b, -12]]) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 7, y0); c.lineTo(x + 7 + k, y1); c.lineTo(x + k, y1); c.fill(); } } for (const [y, f] of [[H * .2, 1], [H * .8, -1]]) for (let i = 0; i < 2; i++) { c.save(); c.translate(W * (.25 + i * .5), y); c.scale(f, -f); c.scale(-1, 1); c.fillStyle = q ? '#fff' : '#5a5b60'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 74px Arial,sans-serif'; c.fillText('ZEKELLI', -330, 0); c.font = '700 44px Arial,sans-serif'; c.fillText('10T SPORT   275/45 R21', 260, 0); c.restore(); } for (const y of [.1, .3, .7, .9]) { c.fillStyle = q ? '#c8c8c8' : '#202023'; c.fillRect(0, H * y, W, 3); } });
  const tcol = TB(0), tbmp = TB(1); tbmp.colorSpace = ''; const ty = mat(0xffffff, { map: tcol, bumpMap: tbmp, bumpScale: 2.2, roughness: .88 }), dk = mat(0x15171b, { metalness: .8, roughness: .35, side: 2 }), cut = mat(0x9ea5ae, { metalness: 1, roughness: .24, envMap }), tp = [[.296, -.112], [.312, -.124], [.345, -.13], [.374, -.12], [.385, -.096], [.386, 0], [.385, .096], [.374, .12], [.345, .13], [.312, .124], [.296, .112]].map(q => new THREE.Vector2(...q)); cut.envMapIntensity = shine;
  const alloy = (w, depth) => { const S = new THREE.Shape(); S.absarc(0, 0, .293, 0, TAU); const off = r => lerp(.022, .052, (r - .08) / .19), th = (r, k) => Math.asin(Math.min(.95, Math.max(.0005, off(r) + k * w / 2) / r)); const win = (r0, r1, lo, hi) => { const h = new THREE.Path(), P = []; for (let i = 0; i <= 8; i++) { const r = lerp(r0, r1, i / 8); P.push([r, lo(r)]); } for (let i = 1; i < 10; i++) P.push([r1, lerp(lo(r1), hi(r1), i / 10)]); for (let i = 8; i >= 0; i--) { const r = lerp(r0, r1, i / 8); P.push([r, hi(r)]); } P.forEach(([r, a], i) => i ? h.lineTo(Math.cos(a) * r, Math.sin(a) * r) : h.moveTo(Math.cos(a) * r, Math.sin(a) * r)); h.closePath(); S.holes.push(h); };
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; win(.092, .272, r => a + th(r, 1), r => a + TAU / 5 - th(r, 1)); win(.12, .268, r => a - th(r, -1), r => a + th(r, -1)); } const G = new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: true, bevelSize: .0025, bevelThickness: .004, bevelSegments: 2, curveSegments: 60 }), p = G.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - .038 * (1 - Math.min(1, Math.hypot(p.getX(i), p.getY(i)) / .29) ** 1.6)); G.computeVertexNormals(); return G; };
  const backG = alloy(.036, .045), faceG = alloy(.021, .006), rotor = mat(0x7a8088, { metalness: 1, roughness: .32 }), calM = mat(0x4a4e55, { roughness: .45, metalness: .6 });
  const brakes=interior?brakeKit(envMap,dk):null;
  for (const s of [-1, 1]) for (const z of [WZ, -WZ]) { const kn = grp(s * .84, WY, z, g), w = grp(0, 0, 0, kn), T = M(new THREE.LatheGeometry(tp, 64), ty, 0, 0, 0, w); T.rotation.z = Math.PI / 2; const bar = M(new THREE.CylinderGeometry(.297, .297, .22, 56, 1, true), dk, 0, 0, 0, w); bar.rotation.z = Math.PI / 2; const f = grp(0, 0, 0, w); f.rotation.y = s * Math.PI / 2; M(backG, dk, 0, 0, .056, f); M(faceG, cut, 0, 0, .104, f); M(new THREE.TorusGeometry(.293, .0085, 10, 72), cut, 0, 0, .112, f); const hb = cyl(.034, .036, .02, dk, 0, 0, .078, f, 28); hb.rotation.x = Math.PI / 2; M(new THREE.TorusGeometry(.031, .003, 8, 28), cut, 0, 0, .089, f); if(!interior)for (let i = 0; i < 5; i++) { const a = (i + .5) * TAU / 5, n = cyl(.008, .008, .02, cut, Math.cos(a) * .058, Math.sin(a) * .058, .076, f, 6); n.rotation.x = Math.PI / 2; }
    T.name='Tyre';
    if(brakes)brakes(w,s,z>0);
    else{
      cyl(.215,.215,.022,rotor,s*.008,0,0,kn,48).rotation.z=Math.PI/2;
      cyl(.09,.09,.03,dk,s*.013,0,0,kn,32).rotation.z=Math.PI/2;
      M(new THREE.TorusGeometry(.18,.034,10,20,1),calM,s*.023,0,0,kn).rotation.y=Math.PI/2;
    }
    g.wheels.push(w);if(z>0)g.knuckles.push(kn);
  }
  // wipers, aerial, badges, parking sensors, and the shadow it stands in
  for (const x of [.3, -.26]) {
    const blade = [];
    for (let i = 0; i <= 8; i++) {
      const X = x + lerp(-.34, .3, i / 8), z = .963 - .02 * i / 8;
      blade.push([X, gy(z, X) + .012, z + .01]);
    }
    tube(blade, .006, bk, g, false, 16);
    tube([[x - .18, 1.16, .99], [x - .12, 1.204, .983], blade[4]], .006, bk, g, false, 8);
  }
  { const S = new THREE.Shape(); S.moveTo(-.1, 0); S.lineTo(.11, 0); S.quadraticCurveTo(.03, .03, -.05, .062); S.quadraticCurveTo(-.085, .066, -.085, .04); S.closePath(); const f = M(new THREE.ExtrudeGeometry(S, { depth: .012, bevelEnabled: true, bevelSize: .008, bevelThickness: .012, bevelSegments: 4 }), paint, .006, 1.728, -1.78, g); f.rotation.y = -Math.PI / 2; } const bdg = (t, w, x) => { const o = sign(t, { w, h: .055, fg: '#e3e9ef', size: 188, font: '"Arial Black",sans-serif' }); o.position.set(x, .83, -2.478); o.rotation.y = Math.PI; g.add(o); }; bdg('XC90', .19, .515); bdg('T8 AWD', .212, -.505); for (const [z, y] of [[2.478, .4], [-2.468, .56]]) for (const x of [-.6, .6]) { const o = cyl(.013, .013, .006, line, x, y, z, g, 16); o.rotation.x = Math.PI / 2; }
  const ct=tex(256,512,(c,W,H)=>{
    c.fillStyle='#000';c.filter='blur(18px)';
    c.beginPath();c.roundRect(48,52,W-96,H-104,36);c.fill();
    // Project the four tyre patches onto the 3.05 by 6.05 m shadow.
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=W*(.5+sx*.84/3.05),y=H*(.5+sz*WZ/6.05);
      c.filter='blur(8px)';c.beginPath();c.ellipse(x,y,19,27,0,0,TAU);c.fill();
      c.filter='blur(2px)';c.beginPath();c.ellipse(x,y,12,9,0,0,TAU);c.fill();
    }
  });
  const cs=g.groundShadow=plane(3.05,6.05,new THREE.MeshBasicMaterial({map:ct,transparent:true,
    opacity:.89,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),0,.006,0,g);
  cs.rotation.x=-Math.PI/2;cs.castShadow=cs.receiveShadow=false;cs.renderOrder=1;
  g.roll = d => { g.wheels.forEach(w => { w.rotation.x += d / .385; }); cs.rotation.y = -g.rotation.z; }; g.paint = paint; { // brushed metal: highlights stretch along the grain on the trim and wheels
    const done = new Map(); g.traverse(o => { const m = o.material, uv = o.geometry && o.geometry.attributes.uv; if (!m || !uv || Array.isArray(m) || !(m.metalness >= .8) || m === paint || m === bodyPaint || m === cr) return; if (!done.has(m)) { const q = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(q, m); q.defines = { STANDARD: '', PHYSICAL: '' }; q.anisotropy = .3; q.roughness = Math.max(.28, q.roughness); q.color.multiplyScalar(.42); done.set(m, q); } o.material = done.get(m); });
  }
  { // four hundred parts down to a few dozen. Whatever the inside camera has to look past (windshield frame, dash screen) stays separate.
    const keep = [...g.knuckles, g.cabin || g.wheelIn], b = new THREE.Box3(), q = V(), z = V(); g.wheels.forEach(w => { fuse(w); if (!keep.includes(w.parent)) keep.push(w.parent); }); g.updateMatrixWorld(true);
    g.traverse(o => { if (!o.isMesh) return; b.setFromObject(o).getCenter(q); b.getSize(z); if (q.z > .3 && q.z < 1.05 && q.y > 1.26 && z.z < 1 && Math.abs(q.x) < .8) keep.push(o); }); fuse(g, keep); g.traverse(o => { if (o.material === lining) o.castShadow = false; });
  }
  // Attach the welcome sweep after merging the stationary LED strips
  // so all the projector highlights draw together in the studio too.
  if(interior && env==='studio'){
    const reveal=g.welcome={value:0};
    g.lamps.onBeforeCompile=sh=>{
      sh.uniforms.reveal=reveal;
      sh.vertexShader='varying float wing;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nwing=abs(position.x);');
      sh.fragmentShader='varying float wing; uniform float reveal;\n'+sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance*=smoothstep(.99,1.10,wing+reveal*.65);');
    };
  }
  return g;
}
export function makeCar(color) {
  const g = grp(), p = mat(color, { roughness: .3, metalness: .4 });
  p.name = 'Traffic paint';
  const gl = mat(0x0a1521, { roughness: .13 }), tire = mat(0x101014), rim = mat(0x85909b, { metalness: .7 });
  const tail = glow(0xff1525, 2.5), head = glow(0xfff2cc, 2.5);
  rbox(1.8, .62, 4.2, .2, p, 0, .62, 0, g);
  rbox(1.53, .55, 2.3, .21, gl, 0, 1.12, -.2, g);
  rbox(1.37, .1, 1.65, .046, p, 0, 1.39, -.23, g);
  box(1.4, .14, 3.58, tire, 0, .295, 0, g);
  for (const z of [-1.3, 1.3]) box(1.66, .105, .15, rim, 0, .23, z, g);
  box(.13, .1, 3.12, rim, .48, .205, -.18, g);
  box(1.61, .11, .11, tire, 0, .52, -2.06, g);
  box(.41, .13, .025, rim, 0, .69, -2.105, g);
  box(1.2, .15, .03, tire, 0, .65, 2.09, g);
  for (const side of [-1, 1]) {
    for (const z of [1.3, -1.3]) {
      cyl(.34, .34, .24, tire, side * .82, .34, z, g, 14).rotation.z = Math.PI / 2;
      cyl(.19, .19, .03, rim, side * .94, .34, z, g, 12).rotation.z = Math.PI / 2;
    }
    box(.07, .48, .08, p, side * .745, 1.12, -.31, g);
    box(.2, .115, .13, p, side * .89, 1.01, .65, g);
    box(.34, .12, .05, tail, side * .65, .75, -2.09, g);
    box(.31, .035, .05, tail, side * .65, .62, -2.09, g);
    box(.3, .12, .05, head, side * .65, .68, 2.1, g);
  }
  return fuse(g);
}
export function makeJet({ env = 'high', shine = 1, lit = .02, boarding = false } = {}) { // long-range business jet: swept wings behind the name, T-tail, rear engines
  const g = grp(), envMap = shineEnv(env), EI = { envMap, envMapIntensity: shine, side: 2 }, wh = new THREE.MeshPhysicalMaterial({ color: 0xf1f3f6, roughness: .42, clearcoat: 1, clearcoatRoughness: .06, ...EI, envMapIntensity: .62 * shine }), gr = new THREE.MeshPhysicalMaterial({ color: 0x0f6a35, roughness: .4, metalness: .3, clearcoat: 1, clearcoatRoughness: .04, ...EI }), gl = new THREE.MeshPhysicalMaterial({ color: 0x06090e, roughness: .03, clearcoat: 1, emissive: 0x5f9fc0, emissiveIntensity: lit * .1, ...EI, envMapIntensity: 1.25 * shine }), wg = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: .06, clearcoat: 1, emissive: 0xffc98a, emissiveIntensity: lit, ...EI }), al = mat(0xc3c9d0, { metalness: 1, roughness: .2, ...EI }), sm = mat(0x9aa1aa, { roughness: .6, side: 2 });
  const R = mono([[-8.6, .1], [-7.6, .36], [-6, .74], [-4.6, .99], [-3, 1.1], [0, 1.12], [4, 1.12], [5, 1.085], [5.7, .985], [6.3, .84], [6.9, .645], [7.4, .455], [7.75, .285], [7.93, .15], [8, .03]]), Y = z => (z > 5 ? -.3 * ((z - 5) / 3) ** 2 - .06 * sstep(6.1, 6.9, z) : z < -3.5 ? .5 * ((-3.5 - z) / 5.1) ** 1.8 : 0), S = (z, a, o = 0) => [Math.sin(a) * (R(z) + o), Math.cos(a) * (R(z) + o) + Y(z), z];
  const skin = (f, nu, nv, m) => { const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return M(q, m, 0, 0, 0, g); };
  const patch = (z0, z1, a0, a1, o, m, nu = 16, nv = 8) => { const f = (q, v) => typeof q === 'function' ? q(v) : q; const p = skin((u, v) => S(lerp(f(z0, v), f(z1, v), u), lerp(a0, a1, v), o), nu, nv, m); p.castShadow = false; return p; };
  // the paint job: canvas x runs tail to nose, y runs once round the body from the top
  const skinT = bump => tex(4096, 2048, (c, W, H) => {
    const X = z => (z + 8.6) / 16.6 * W, A = a => a / TAU * H, both = f => { f(a => A(a)); f(a => A(TAU - a)); }; c.fillStyle = bump ? '#808080' : '#fff'; c.fillRect(0, 0, W, H);
    const edge = mono([[-8.6, .0], [-7.4, .05], [-6, .5], [-4.6, 1.2], [-3, 1.75], [-1, 2.0], [4, 2.06], [6.2, 2.2], [7.2, 2.5], [7.9, 3.14]]);
    if (!bump) { both(Y => { const band = (d0, d1, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 200; i++) { const z = lerp(-8.6, 7.9, i / 200); c.lineTo(X(z), Y(Math.min(Math.PI, edge(z) + d0))); } for (let i = 200; i >= 0; i--) { const z = lerp(-8.6, 7.9, i / 200); c.lineTo(X(z), Y(Math.min(Math.PI, d1 === null ? Math.PI : edge(z) + d1))); } c.fill(); }; band(0, null, '#0f6a35'); band(-.115, -.045, '#d7a531'); band(-.18, -.155, '#0f6a35'); });
      const g0 = c.createLinearGradient(0, A(2.4), 0, A(3.9)); g0.addColorStop(0, 'rgba(0,0,0,0)'); g0.addColorStop(.5, 'rgba(0,0,0,.28)'); g0.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g0; c.fillRect(0, A(2.4), W, A(1.5)); for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(40,40,40,.03)'; c.fillRect(rand(W), A(rand(2.5, 3.8)), rand(80, 420), rand(2, 7)); } }
    const ln = bump ? 'rgba(0,0,0,.85)' : 'rgba(30,40,55,.3)', rv = bump ? 'rgba(255,255,255,.5)' : 'rgba(30,40,55,.16)', L = (x0, y0, x1, y1) => { c.strokeStyle = ln; c.lineWidth = bump ? 4 : 2.5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.fillStyle = rv; const n = Math.hypot(x1 - x0, y1 - y0) / 14, v = Math.abs(x1 - x0) > Math.abs(y1 - y0); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); for (const k of [-8, 8]) { c.beginPath(); c.arc(x + (v ? 0 : k), y + (v ? k : 0), 1.7, 0, TAU); c.fill(); } } };
    for (const z of [-7.4, -6.2, -5, -3.7, -2.4, -1.1, .3, 1.7, 3.1, 4.55, 5.55, 7.05]) L(X(z), 0, X(z), H); for (const a of [.32, .86, 1.42, 1.98, 2.55]) for (const q of [a, TAU - a]) L(X(-7.4), A(q), X(5.55), A(q));
    const box2 = (z0, z1, a0, a1, r, w = 3) => both(Y => { c.strokeStyle = bump ? '#000' : 'rgba(25,32,45,.6)'; c.lineWidth = w; const y0 = Math.min(Y(a0), Y(a1)), h = Math.abs(Y(a1) - Y(a0)); c.beginPath(); c.roundRect(X(z0), y0, X(z1) - X(z0), h, r); c.stroke(); }); box2(4.72, 5.38, .95, 1.9, 26, 5); box2(-3.3, -2.75, .95, 1.4, 16); box2(-6.9, -6.45, 1.5, 1.9, 10); box2(2.2, 2.7, 2.3, 2.6, 8); box2(6.95, 7.0, 0, 3.1, 0, 2);
    if (!bump) { for (const s of [1, -1]) { const t = (q, z, a, px, col = '#1d2a3a') => { c.save(); c.translate(X(z), A(s > 0 ? a : TAU - a)); c.scale(s > 0 ? -1 : 1, s > 0 ? 1 : -1); c.font = `700 ${px}px Arial,sans-serif`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q, 0, 0); c.restore(); }; t('N10TZEK', -5.2, 1.78, 84, '#fff'); t('RESCUE  ►', 5.05, 2.0, 15, '#c22'); t('UNITED STATES OF ZEK', -.95, .74, 58, '#0f5e30'); t('NO STEP', -3.05, 1.5, 15, '#c22'); } c.fillStyle = '#5d6670'; for (const [z, a] of [[6.5, 1.75], [6.35, 1.95], [6.7, 1.9]]) both(Y => { c.beginPath(); c.arc(X(z), Y(a), 9, 0, TAU); c.fill(); c.fillStyle = '#23282e'; c.beginPath(); c.arc(X(z), Y(a), 4, 0, TAU); c.fill(); c.fillStyle = '#5d6670'; }); }
  }), fm = skinT(0), fb = skinT(1); fm.anisotropy = 8; fb.colorSpace = ''; const hull = wh.clone(); hull.color.set(0xe4e7ec); hull.envMapIntensity = .8 * shine; hull.map = fm; hull.bumpMap = fb; hull.bumpScale = 1.1;
  const door = boarding ? grp(0, 0, 0, g) : null;
  { const o = skin((u, v) => S(lerp(-8.6, 8, 1 - (1 - v) ** 1.15), u * TAU), 72, 130, hull), q = o.geometry, P = q.attributes.position, U = q.attributes.uv, N = q.attributes.normal; for (let j = 0; j <= 130; j++) { for (let i = 0; i <= 72; i++) U.setXY(j * 73 + i, (P.getZ(j * 73 + i) + 8.6) / 16.6, 1 - i / 72); const a = j * 73, b = a + 72, n = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); }
    if (door) {
      // Split the existing hull along its panel grid so the closed plug matches the paint and normals.
      const frame = [], panel = [], index = q.index.array;
      for (let i = 0; i < index.length; i += 6) {
        const v = index[i], a = v % 73, z = P.getZ(v);
        const dest = a >= 44 && a < 66 && z >= 4.44 && z < 5.5 ? panel : frame;
        dest.push(...index.subarray(i, i + 6));
      }
      const plug = q.clone();
      plug.setIndex(panel); q.setIndex(frame);
      M(plug, hull, 0, 0, 0, door);
      const liner = mat(0x222c34), carpet = mat(0x184336);
      box(1.5,.05,1.06,carpet,-.09,-.785,4.98,g);
      box(.06,1.45,1.16,liner,.65,.02,4.98,g);
      for (const z of [4.45, 5.5]) {
        box(.24,1.46,.024,liner,-.52,.02,z,g);
        const jamb = Array.from({length:23}, (_,i) => S(z, -(6+i)*TAU/72, .003));
        tube(jamb, .023, al, g, false, 34);
      }
      box(.045,.032,1.16,glow(0xffcf83,2),-.47,.831,4.97,g);
      const light = lamp(g,0xffc98a,3,-.62,.62,4.98,3);
      g.openDoor = k => {
        door.position.x = -.19 * sstep(0,.26,k);
        door.position.z = -1.18 * sstep(.18,1,k);
        light.intensity = 3 * k;
      };
      g.openDoor(0);
    }
  }
  { const o = cyl(.1, .13, .34, al, 0, .52, -8.62, g, 24); o.rotation.x = -Math.PI / 2; const i = cyl(.075, .075, .02, mat(0x0a0a0c), 0, .52, -8.8, g, 20); i.rotation.x = Math.PI / 2; const f = sph(1, wh, 0, -.66, -1.75, g, 1.02, .52, 3.1); f.castShadow = false; f.material = gr.clone(); f.material.envMapIntensity = .3 * shine; }
  // control surfaces, spoilers and rivets for anything with an aerofoil (canvas x goes round the section, y along the span)
  const foilT = bump => tex(1024, 2048, (c, W, H) => { const C = k => Math.acos(1 - 2 * k) / TAU * W; c.fillStyle = bump ? '#808080' : '#fff'; c.fillRect(0, 0, W, H); if (!bump) { c.fillStyle = '#aeb6bf'; c.fillRect(0, 0, C(.05), H); c.fillRect(W - C(.05), 0, C(.05), H); } const ln = bump ? '#000' : 'rgba(25,32,45,.5)', l = (x0, y0, x1, y1, w = 3) => { c.strokeStyle = ln; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }; for (const m of [0, 1]) { const x = k => m ? W - C(k) : C(k); l(x(.05), 0, x(.05), H); l(x(.72), H * .06, x(.72), H * .97, 5); l(x(.2), 0, x(.2), H, 1.6); l(x(.5), 0, x(.5), H, 1.6); for (const y of [.06, .36, .66, .97]) l(x(.72), H * y, x(1), H * y, 5); for (let i = 1; i < 14; i++) l(x(.05), H * i / 14, x(.72), H * i / 14, 1.4); if (!m) for (const [a, b] of [[.4, .5], [.51, .61], [.62, .7]]) { c.strokeRect(x(.56), H * a, x(.7) - x(.56), H * (b - a)); } c.fillStyle = bump ? 'rgba(255,255,255,.4)' : 'rgba(25,32,45,.2)'; for (let i = 0; i < 260; i++) for (const k of [.055, .2, .5]) { c.beginPath(); c.arc(x(k) + 7 * (m ? -1 : 1), H * i / 260, 1.6, 0, TAU); c.fill(); } } }), wT = foilT(0), wB = foilT(1); wT.anisotropy = 8; wB.colorSpace = ''; const wing = wh.clone(); wing.color.set(0xdde1e7); wing.map = wT; wing.bumpMap = wB; wing.bumpScale = .8; const tail = gr.clone(); tail.map = wT; tail.bumpMap = wB; tail.bumpScale = .8;
  // aerofoil lofted through a list of sections: leading edge, chord, thickness, up vector
  const foil = (secs, m) => { const N = 28, A = []; for (let i = 0; i <= N; i++) { const q = i / N * TAU, c = (1 - Math.cos(q)) / 2, t = 2.97 * Math.sqrt(c) - 1.26 * c - 3.516 * c * c + 2.843 * c ** 3 - 1.036 * c ** 4; A.push([c, t * (q > Math.PI ? -.62 : 1) / 1.2]); } const o = skin((u, v) => { const q = v * (secs.length - 1), i = Math.min(secs.length - 2, Math.floor(q)), k = q - i, a = secs[i], b = secs[i + 1], e = A[Math.round(u * N)], c = lerp(a.c, b.c, k), t = lerp(a.t, b.t, k), n = a.n.clone().lerp(b.n, k).normalize(), p = a.p.clone().lerp(b.p, k); return [p.x + n.x * e[1] * t, p.y + n.y * e[1] * t, p.z - e[0] * c + n.z * e[1] * t]; }, N, (secs.length - 1) * 8, m); return o; };
  const sec = (x, y, z, c, t, n = V(0, 1, 0)) => ({ p: V(x, y, z), c, t, n }), fanT = tex(256, 256, c => { c.fillStyle = '#0a0c10'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); for (let i = 0; i < 22; i++) { c.rotate(TAU / 22); const q = c.createLinearGradient(-8, 0, 10, 0); q.addColorStop(0, '#20252c'); q.addColorStop(1, '#8f99a6'); c.fillStyle = q; c.beginPath(); c.moveTo(-3, -28); c.quadraticCurveTo(16, -80, 2, -126); c.lineTo(-13, -124); c.quadraticCurveTo(2, -80, -9, -28); c.fill(); } c.fillStyle = '#c9d0d8'; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill(); c.strokeStyle = '#15181d'; c.lineWidth = 5; c.beginPath(); for (let a = 0; a < 7; a += .2) c.lineTo(Math.cos(a) * a * 3.8, Math.sin(a) * a * 3.8); c.stroke(); }); g.fans = [];
  const nameT = sign('ZEK FORCE ONE', { w: 4.3, h: .46, fg: '#0f5e30', size: 118 }).material; nameT.roughness = .3; nameT.envMap = envMap; nameT.envMapIntensity = .5 * shine; g.strobe = [];
  const seal = mat(0x14171c, { roughness: .7, side: 2 }), pane = (z0, z1, a0, a1, s) => { const f = (q, v) => typeof q === 'function' ? q(v) : q, d = .035, e = .03; patch(v => f(z0, v) - d, v => f(z1, v) + d, s * (a0 - e), s * (a1 + e), .008, seal, 16, 12); patch(z0, z1, s * a0, s * a1, .015, gl, 16, 12); }; // six separate panes in rubber seals, painted metal between
  for (const s of [-1, 1]) {
    foil([sec(s * .5, -.62, -.75, 4.0, .3), sec(s * 1.15, -.56, -1.15, 3.35, .24), sec(s * 2.9, -.38, -2.25, 2.1, .15), sec(s * 5.9, -.06, -4.05, 1.15, .08), sec(s * 6.4, .06, -4.4, .95, .065, V(-s * .5, 1, 0))], wing); foil([sec(s * 6.4, .06, -4.4, .95, .065, V(-s * .5, 1, 0)), sec(s * 6.62, .3, -4.62, .82, .055, V(-s, .35, 0)), sec(s * 6.84, 1.15, -5.15, .42, .035, V(-s, .2, 0))], gr);
    const e = grp(s * 1.72, .62, -5.0, g), nc = M(new THREE.LatheGeometry([[.4, 1.28], [.455, 1.33], [.5, 1.25], [.55, .8], [.555, .1], [.5, -.7], [.4, -1.35], [.36, -1.38], [.35, -1.2]].map(q => new THREE.Vector2(...q)), 44), wh, 0, 0, 0, e); nc.rotation.x = Math.PI / 2; const lip = M(new THREE.TorusGeometry(.445, .045, 14, 48), al, 0, 0, 1.27, e); lip.scale.z = 1.3; const inl = cyl(.41, .41, .5, sm, 0, 0, 1.02, e, 40); inl.rotation.x = Math.PI / 2; inl.geometry = new THREE.CylinderGeometry(.41, .4, .5, 40, 1, true); const fn = M(new THREE.CircleGeometry(.41, 48), mat(0xffffff, { map: fanT, metalness: .6, roughness: .35 }), 0, 0, .86, e); g.fans.push(fn); const spn = M(new THREE.ConeGeometry(.115, .26, 28), mat(0x2a2e34, { metalness: .7, roughness: .3, ...EI }), 0, 0, .98, e); spn.rotation.x = Math.PI / 2; const cone = M(new THREE.ConeGeometry(.17, .6, 28), mat(0x6b5a4a, { metalness: 1, roughness: .35, ...EI }), 0, 0, -1.75, e); cone.rotation.x = -Math.PI / 2; for (const [zz, rr] of [[.98, .548], [-.35, .533], [-.95, .468]]) M(new THREE.TorusGeometry(rr, .004, 6, 56), sm, 0, 0, zz, e); const et = sign('ZOLLS-ROYCE', { w: .9, h: .12, fg: '#0f5e30', size: 170 }); et.position.set(s * .552, .1, -.05); et.rotation.y = s * Math.PI / 2; e.add(et); const ex = cyl(.3, .22, .7, mat(0x4a4f57, { metalness: 1, roughness: .4 }), 0, 0, -1.4, e, 32); ex.rotation.x = Math.PI / 2; const band = M(new THREE.CylinderGeometry(.556, .556, .16, 44, 1, true), gr, 0, 0, .45, e); band.rotation.x = Math.PI / 2; foil([sec(s * .75, .55, -4.0, 1.7, .13), sec(s * 1.4, .6, -4.1, 1.6, .13)], wh);
    // Inlet guide vanes, turbine fasteners and heat-tinted tailpipe lips.
    const nacelle=parts();
    for(let j=0;j<18;j++){
      const a=TAU*j/18;
      nacelle.box(0x69717e,.016,.029,.146,.396*Math.cos(a),.396*Math.sin(a),.951,0,0,a);
      nacelle.drum(0xabb3bc,.013,.013,.018,6,.448*Math.cos(a),.448*Math.sin(a),1.313,Math.PI/2);
    }
    nacelle.ring(0x8f8480,.297,.015,38,0,0,-1.744);
    nacelle.ring(0x636e7f,.355,.024,40,0,0,-1.383);
    nacelle.mount(e,'Intake and exhaust hardware',.66,.32);
    for (let k = 0; k < 8; k++) { const z = 3.95 - k * .86, a = 1.18, O = (o, rz, ra) => (u, v) => { const q = u * TAU, c = Math.cos(q), n = Math.sin(q); return S(z + Math.sign(c) * Math.abs(c) ** .82 * rz * v, s * (a + Math.sign(n) * Math.abs(n) ** .82 * ra * v), o); }; const rim = skin(O(.006, .245, .2), 40, 3, al), w = skin(O(.011, .215, .17), 40, 3, wg); rim.castShadow = w.castShadow = false; }
    for (const [x, y, z] of [[2.0, -.6, -3.95], [3.3, -.45, -4.35], [4.6, -.3, -4.75]]) sph(1, wh, s * x, y + .02, z, g, .055, .075, .5); for (let i = 0; i < 3; i++) cyl(.006, .002, .24, al, s * (5.2 + i * .4), .0 + i * .02, -5.0 - i * .2, g, 6).rotation.x = -Math.PI / 2;
    g.strobe.push(sph(.05, glow(0xffffff, 8), s * 6.86, 1.17, -5.45, g)); const ll = sph(.12, glow(0xfff6dc, lit > .3 ? 7 : 1.2), s * 1.35, -.52, -1.22, g, 1, .7, .5); ll.castShadow = false;
    const nm = skin((u, v) => { const z = s > 0 ? lerp(4.4, .1, u) : lerp(.1, 4.4, u); return S(z, s * lerp(1.89, 1.47, v), .008); }, 50, 8, nameT); nm.castShadow = false;
    { const w = skin((u, v) => { const q = u * TAU; return S(5.05 + Math.cos(q) * .1 * v, s * (1.2 + Math.sin(q) * .13 * v), .011); }, 24, 3, wg); w.castShadow = false;
      const handle = patch(4.8, 4.92, s * 1.52, s * 1.56, .012, al, 4, 2);
      if (door && s < 0) door.add(w, handle); } // cabin door window and handle
    // cockpit glazing with body-coloured posts
    pane(v => 5.98 + .05 * v, v => 6.72 - .1 * v, .06, .6, s); pane(v => 5.92 + .02 * v, v => 6.56 - .2 * v, .74, 1.12, s); pane(v => 5.5 + .06 * v, v => 5.8 + .01 * v, .8, 1.14, s); { const P = []; for (let i = 0; i <= 8; i++) { const q = S(lerp(6.74, 6.12, i / 8), s * lerp(.12, .42, i / 8), .03); P.push(q); } tube(P, .008, seal, g, false, 16); } for (const [z, a] of [[6.75, 1.55], [6.62, 1.72]]) { const p0 = S(z, s * a, 0), p1 = S(z, s * a, .1); tube([p0, p1, [p1[0], p1[1], p1[2] + .2]], .012, al, g, false, 10); }
    foil([sec(0, 3.42, -7.55, 1.5, .11), sec(s * 1.4, 3.46, -8.05, 1.1, .08), sec(s * 2.7, 3.5, -8.55, .62, .05)], tail); sph(.05, glow(s > 0 ? 0xff2020 : 0x20ff50, 4), s * 6.5, .1, -4.45, g);
  }
  foil([sec(0, .55, -4.7, 3.6, .2, V(1, 0, 0)), sec(0, 1.1, -5.6, 2.8, .17, V(1, 0, 0)), sec(0, 3.45, -7.4, 1.65, .13, V(1, 0, 0))], tail); sph(.13, gr, 0, 3.45, -7.5, g, 1, .8, 2.2); for (const s of [-1, 1]) { const zt = sign('Z', { w: 1.1, h: 1.1, fg: '#ffd35a', size: 760 }); zt.position.set(s * .14, 2.1, -7.35); zt.rotation.y = s * Math.PI / 2; g.add(zt); } g.beacon = [sph(.055, glow(0xff2020, 6), 0, 1.15, 1, g), sph(.055, glow(0xff2020, 6), 0, -1.2, -.6, g)]; for (const [z, h] of [[2.6, .2], [-1.4, .24]]) { const S2 = new THREE.Shape(); S2.moveTo(0, 0); S2.lineTo(-.26, 0); S2.lineTo(-.2, h); S2.lineTo(-.11, h); S2.closePath(); const b = M(new THREE.ExtrudeGeometry(S2, { depth: .014, bevelEnabled: false }), wh, .007, 1.1, z, g); b.rotation.y = -Math.PI / 2; }
  const struts = [];
  g.scale.z = 1.16; g.gear = grp(0, 0, 0, g); g.gear.scale.z = 1 / 1.16; for (const [x, z, n] of [[0, 5.8, 1], [-1.25, -3.36, 2], [1.25, -3.36, 2]]) {
    const pivot = grp(x, -.83, z, g.gear);
    const leg = grp(-x, .83, -z, pivot);
    struts.push(pivot);
    cyl(.055, .055, 1.1, chrome(), x, -1.3, z, leg); const b = cyl(.03, .03, .8, al, x, -1.25, z + .22, leg); b.rotation.x = .5; for (let i = 0; i < 2; i++) { const X = x + (i ? 1 : -1) * .13, w = M(new THREE.LatheGeometry([[.13, -.07], [.17, -.082], [.225, -.075], [.25, -.045], [.253, -.03], [.249, -.027], [.253, -.024], [.253, .024], [.249, .027], [.253, .03], [.25, .045], [.225, .075], [.17, .082], [.13, .07]].map(q => new THREE.Vector2(...q)), 40), mat(0x101012, { roughness: .85 }), X, -1.865, z, leg); w.rotation.z = Math.PI / 2; const h = cyl(.13, .13, .11, al, X, -1.865, z, leg, 28); h.rotation.z = Math.PI / 2; for (let q = 0; q < 6; q++) { const a = q / 6 * TAU, b = cyl(.022, .022, .13, mat(0x2a2d33), X, -1.865 + Math.cos(a) * .078, z + Math.sin(a) * .078, leg, 8); b.rotation.z = Math.PI / 2; } } const ax = cyl(.032, .032, .3, al, x, -1.865, z, leg); ax.rotation.z = Math.PI / 2; cyl(.075, .075, .55, wh, x, -1.12, z, leg); for (const [y, rr] of [[-1.5, .5], [-1.68, -.5]]) { const t = box(.05, .24, .02, al, x, y, z - .1, leg); t.rotation.x = rr; } for (const k of n > 1 ? [Math.sign(x)] : [-1, 1]) { const d = rbox(.02, .46, n > 1 ? .8 : .95, .008, n > 1 ? wh : gr, x + k * (n > 1 ? .2 : .24), -1.24, z, leg); d.rotation.z = k * .16; } if (n < 2) for (const k of [-1, 1]) { const q = sph(.065, glow(0xfff6dc, lit > .3 ? 9 : 1.5), k * .1, -1.33, z + .1, leg); q.castShadow = false; }
    fuse(leg);
  }
  g.retract = fraction => {
    const angle = clamp(fraction, 0, 1) * Math.PI * .5;
    struts[0].rotation.x = angle;
    struts[1].rotation.z = angle;
    struts[2].rotation.z = -angle;
    g.gear.visible = fraction < 1;
  };
  let bt = 0; g.update = dt => { bt += dt; g.fans.forEach((f,i) => { f.rotation.z += dt*(5.2+i*.24+Math.sin(bt*1.6)*.24); }); const f = bt % 1.2, on = f < .06 || (f > .16 && f < .22); g.strobe.forEach(o => { o.scale.setScalar(on ? 1.5 : .001); }); const b = .3 + Math.max(0, Math.sin(bt * 5)) ** 6 * 8; g.beacon.forEach(o => { o.material.emissiveIntensity = b; }); }; return g;
}

// ---------- set dressing ----------
export function room(s, w, h, d, { wall = 0x2b3140, floor, ceil = 0x15171f, open = '' } = {}) {
  const W = wall.isMaterial ? wall : mat(wall, { roughness: .95 }); const f = plane(w, d, floor.isMaterial ? floor : mat(floor), 0, 0, 0, s); f.rotation.x = -Math.PI / 2; f.castShadow = false;
  if (!open.includes('c')) { const c = plane(w, d, mat(ceil, { roughness: 1 }), 0, h, 0, s); c.rotation.x = Math.PI / 2; c.castShadow = false; }
  mouldings(s,w,h,d,open,W);
  const wl = (W1, x, z, ry) => { const o = plane(W1, h, W, x, h / 2, z, s); o.rotation.y = ry; o.castShadow = false; return o; };
  if (!open.includes('b')) wl(w, 0, -d / 2, 0); if (!open.includes('f')) wl(w, 0, d / 2, Math.PI); if (!open.includes('l')) wl(d, -w / 2, 0, Math.PI / 2); if (!open.includes('r')) wl(d, w / 2, 0, -Math.PI / 2); return f;
}
export const lamp = (s, c, i, x, y, z, dist = 12) => { const l = new THREE.PointLight(c, i, dist, 1.6); l.position.set(x, y, z); s.add(l); return l; };
export function tree(x,z,k=1,p,col=0x2f7a3c){
  const g=grp(x,0,z,p), leaves=[], wood=0x69422b;
  const stem=(a,b,r,t)=>{
    const dir=V(...b).sub(V(...a)), geo=new THREE.CylinderGeometry(t,r,dir.length(),7);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
    leaves.push(tint(geo.translate(...a.map((v,i)=>(v+b[i])/2)),wood,0x876549));
  };
  stem([0,0,0],[.055,2.16,0],.214,.083);
  for(let i=0;i<6;i++){
    const a=i*TAU/6+x*.27, dx=Math.sin(a),dz=Math.cos(a);
    stem([0,1.01+i*.088,0],[dx*.74,1.9+i*.128,dz*.74],.1,.037);
    stem([0,.52,0],[.34*dx,.018,.34*dz],.116,.07);
  }
  const base=new THREE.Color(col);
  for(let i=0;i<10;i++){
    const a=x*.24+i*2.4, y=1.89+i*.126, d=.76-i*.061;
    const shape=new THREE.IcosahedronGeometry(.67+.1*Math.sin(a*3),1);
    shape.scale(1,.95,1).rotateY(a).translate(d*Math.cos(a),y,d*Math.sin(a));
    const color=base.clone().multiplyScalar(.59+.069*i);
    tint(shape,color);
    const {position,color:rgb}=shape.attributes;
    for(let j=0;j<position.count;j++){
      const shade=1+.38*(position.getY(j)-y);
      rgb.setXYZ(j,color.r*shade,color.g*shade,color.b*shade);
    }
    leaves.push(shape);
  }
  M(glue(leaves).scale(k,k,k),mat(0xffffff,{vertexColors:true,flatShading:true,roughness:.93}),0,0,0,g);
  return g;
}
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
  manorStonework(g);
  fuse(g);
  return g;
}
