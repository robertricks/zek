// Engine: renderer, camera direction, scripted scenes, dialogue, particles, minigame shell.
import * as THREE from 'three';
import { Post } from './post.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sfx, music, blip, audioTick, setMuted, setVolume, unlock, clockAlarm, liquidLoop } from './audio.js';
import { ART } from './cards.js';

export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v3 = p => Array.isArray(p) ? V(...p) : p.clone();
export const $ = s => document.querySelector(s);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const TAU = Math.PI * 2;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

export const ease = {
  lin: t => t, inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, soft: t => t * t * (3 - 2 * t),
  expo: t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t),
  back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
};

export const G = {
  time: 0, real: 0, ts: 1, scene: null, bloom: true, quality: 1, keys: new Set(),
  mouse: { x: 0, y: 0, nx: 0, ny: 0, down: false }, stats: {}, money: 25000, mgDone: null, skipScene: null,
};

// ---------- renderer ----------
const canvas = $('#gl');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
export const cam = new THREE.PerspectiveCamera(45, 1, .05, 4000);
const pm = new THREE.PMREMGenerator(renderer);
export const envTex = pm.fromScene(new RoomEnvironment(), .04).texture;
const PHONE = matchMedia('(pointer:coarse)').matches, post = new Post(renderer, cam, PHONE), { gloss, smaa } = post; let glossOff = false;
// Showroom reflections and ambient occlusion. Null turns them off.
export const setGloss = o => { gloss.enabled = !!o && !glossOff; smaa.enabled = gloss.enabled && !PHONE; if (o) gloss.set(o); };
export const setBloom = (s, th = .92) => { post.bloom.strength = s; post.bloom.threshold = th; };

let W = 1, H = 1;
// At high resolutions the 4x HDR resolve can stall during the flight battle.
// Keep native pixels and bloom, and smooth the final image in screen space.
function sizePost(){
  // Include 900p and 1080p desktops. At 1080p, 4x MSAA was costing
  // enough time to trigger downscaling even during a normal attack.
  const flightAA=!!G.scene?.userData.dog && canvas.width*canvas.height>=1440000;
  const roadAA=!!G.scene?.userData.driveBudget;
  post.setSize(canvas.width, canvas.height, G.quality < .8 || flightAA || roadAA);
  smaa.enabled=!PHONE && (gloss.enabled || flightAA || roadAA);
}
function sizeBuffer() {
  const budget=G.scene?.userData.driveBudget;
  let pr = Math.min(devicePixelRatio || 1, 1.5) * G.quality;
  if(budget)pr=Math.min(pr,Math.sqrt(budget.pixels/(W*H)));
  if(canvas.width!==Math.floor(W*pr)||canvas.height!==Math.floor(H*pr)||renderer.getPixelRatio()!==pr)
    renderer.setDrawingBufferSize(W,H,pr);
  sizePost();
}
export function resize() {
  W = Math.max(1, innerWidth); H = Math.max(1, innerHeight);
  sizeBuffer();
  cam.aspect = W / H;
  if (G.manual) draw();
}
addEventListener('resize', resize);

// ---------- camera ----------
export const C = { pos: V(0, 2, 6), look: V(), fov: 45, roll: 0, shake: 0, hand: .012, fn: null, tok: 0 };
export function shot(pos, look, fov = 45, roll = 0) { C.tok++; C.fn = null; C.pos = v3(pos); C.look = v3(look); C.fov = fov; C.roll = roll; }
export function camTo(pos, look, fov = C.fov, dur = 2, e = ease.inOut, real = false, roll = 0) {
  C.fn = null; const tok = ++C.tok; // a newer shot cancels this move
  const p0 = C.pos.clone(), l0 = C.look.clone(), f0 = C.fov, r0 = C.roll, p1 = v3(pos), l1 = v3(look);
  return tween(dur, t => { if (tok !== C.tok) return; C.pos.lerpVectors(p0, p1, t); C.look.lerpVectors(l0, l1, t); C.fov = lerp(f0, fov, t); C.roll = lerp(r0, roll, t); }, e, real);
}
export function orbit(c, r, h, a0, a1, dur, fov = 45, e = ease.soft, lookY = 0, r1 = r, h1 = h) {
  c = v3(c); C.fn = null; C.roll = 0; const tok = ++C.tok;
  return tween(dur, t => {
    if (tok !== C.tok) return; const a = lerp(a0, a1, t), R = lerp(r, r1, t);
    C.pos.set(c.x + Math.sin(a) * R, c.y + lerp(h, h1, t), c.z + Math.cos(a) * R);
    C.look.set(c.x, c.y + lookY, c.z); C.fov = fov;
  }, e);
}
// One smooth move through several camera positions.
export function fly(pts, looks, fov, dur, e = ease.soft) {
  C.fn = null; C.roll = 0; const tok = ++C.tok, a = new THREE.CatmullRomCurve3(pts.map(v3), false, 'centripetal'), b = new THREE.CatmullRomCurve3(looks.map(v3), false, 'centripetal'), f0 = C.fov;
  return tween(dur, t => { if (tok !== C.tok) return; a.getPointAt(t, C.pos); b.getPoint(t, C.look); C.fov = lerp(f0, fov, t); }, e);
}
export const hitstop = (s = .06, slow = .03) => { const me = scope; G.ts = slow; wait(s, true).then(() => { if (me === scope) G.ts = 1; }); }; // freeze for a beat on impact
export const shake = a => { C.shake = Math.max(C.shake, a); };

// ---------- scopes, timing ----------
class Scope {
  constructor() { this.late = []; this.ups = []; this.offs = []; this.doms = []; this.tweens = []; this.dead = false; }
  update(f) { this.ups.push(f); return () => { this.ups = this.ups.filter(x => x !== f); }; }
  listen(t, type, f, o) {
    // Keep presses on the mixer or scene picker out of the game. Always
    // deliver release events so a drag cannot leave a trigger held.
    const press = type === 'keydown' || type === 'pointerdown' || type === 'click';
    const listener = press ? e => {
      if (!G.pause && !e.target?.closest?.('#tools, #menu')) f(e);
    } : f;
    t.addEventListener(type, listener, o);
    this.offs.push(() => t.removeEventListener(type, listener, o));
  }
  ui(html, cls = '') {
    const d = document.createElement('div'); d.className = cls; d.innerHTML = html;
    $('#ui').appendChild(d); this.doms.push(d); return d;
  }
  key(map) { this.listen(window, 'keydown', e => { const f = map[e.code]; if (f && !e.repeat) { e.preventDefault(); f(e); } }); }
  dispose() { this.dead = true; this.offs.forEach(f => f()); this.doms.forEach(d => d.remove()); this.ups = []; this.late = []; this.tweens = []; this.doms = []; this.offs = []; }
}
export let scope = new Scope();
let children = [];
export const onUpdate = f => scope.update(f);
// Kinematic contacts must sample this frame's animated transforms, after the tweens.
export const afterMotion = f => scope.late.push(f);
export const clearUpdates = () => { scope.ups = []; scope.late = []; };
export const onEnd = f => scope.offs.push(f); // runs when the scene is left, however it is left
export const ui = (h, c) => scope.ui(h, c);
export function tween(dur, fn, e = ease.inOut, real = false) {
  return new Promise(res => { scope.tweens.push({ t: 0, dur, fn, e, real, res }); });
}
export const wait = (s, real = false) => tween(s, () => { }, ease.lin, real);

export function newScene({ bg = 0x0b0d12, fog = null, amb = .5, env = .35, sun = 2.2, sunPos = [6, 10, 6], sunColor = 0xffffff, area = 9, near = .05 } = {}) {
  slow = frames = sum = before = 0; cappedScene = null;
  if (G.scene) disposeScene(G.scene); cam.near = near; // big outdoor sets need a larger near plane or flat layers flicker
  const s = new THREE.Scene();
  s.background = bg === null ? null : (bg.isTexture ? bg : new THREE.Color(bg));
  if (fog) s.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  s.environment = envTex; s.environmentIntensity = env;
  s.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a3b2e, amb));
  const l = new THREE.DirectionalLight(sunColor, sun); l.position.set(...sunPos); l.castShadow = true;
  l.shadow.mapSize.set(1536, 1536); l.shadow.bias = -.0006; l.shadow.normalBias = .03;
  Object.assign(l.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: .1, far: 80 });
  s.add(l, l.target); s.userData.sun = l;
  G.scene = s; C.fn = null; C.roll = 0; C.shake = 0; C.hand = .012; setBloom(.45);
  FX.attach(s);
  return s;
}
function disposeScene(s) {
  FX.detach(s);
  const released = new Set();
  function release(resource) {
    if (!resource || released.has(resource)) return;
    released.add(resource);
    resource.dispose();
  }
  function material(m) {
    if (released.has(m)) return;
    for (const key of ['map', 'emissiveMap', 'bumpMap', 'normalMap', 'roughnessMap', 'alphaMap']) release(m[key]);
    release(m);
  }
  s.traverse(o => {
    if (o.isInstancedMesh) release(o);
    release(o.geometry);
    if (Array.isArray(o.material)) o.material.forEach(material);
    else if (o.material) material(o.material);
    release(o.shadow?.map);
  });
}

// ---------- particles ----------
class Particles {
  constructor(max, additive) {
    this.max = max; this.p = []; this.replace = 0; const g = new THREE.BufferGeometry();
    this.a = { pos: new Float32Array(max * 3), col: new Float32Array(max * 4), size: new Float32Array(max) };
    g.setAttribute('position', new THREE.BufferAttribute(this.a.pos, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.a.col, 4));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.a.size, 1));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { k: { value: 600 } },
      vertexShader: `attribute vec4 aCol;attribute float aSize;varying vec4 c;uniform float k;void main(){c=aCol;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(aSize*k/max(.1,-m.z),900.);}`,
      fragmentShader: `varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,d)*c.a;if(a<.004)discard;gl_FragColor=vec4(c.rgb,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Points(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; g.setDrawRange(0, 0);
  }
  add(o) {
    if (this.p.length === this.max) {
      this.p[this.replace] = o;
      this.replace = (this.replace + 1) % this.max;
    } else this.p.push(o);
  }
  tick(dt) {
    let n = 0; const { pos, col, size } = this.a;
    if (!this.p.length && !this.mesh.geometry.drawRange.count) return;
    // Compact in place to preserve transparent draw order without allocating
    // a fresh array for both particle systems every frame.
    for (const q of this.p) {
      if ((q.t += dt) >= q.life) continue;
      this.p[n] = q;
      q.vy -= q.g * dt; const dr = Math.exp(-q.drag * dt); q.vx *= dr; q.vy *= dr; q.vz *= dr;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.floor !== undefined && q.y < q.floor) { q.y = q.floor; q.vy *= -.4; }
      const k = q.t / q.life;
      pos[n * 3] = q.x; pos[n * 3 + 1] = q.y; pos[n * 3 + 2] = q.z;
      col[n * 4] = q.r; col[n * 4 + 1] = q.gr; col[n * 4 + 2] = q.b; col[n * 4 + 3] = q.al * (k < .12 ? k / .12 : 1 - (k - .12) / .88);
      size[n] = q.s * lerp(1, q.grow, k); n++;
    }
    this.p.length = n;
    const g = this.mesh.geometry; g.setDrawRange(0, n);
    if (!n) return;
    for (const key in g.attributes) {
      const attr = g.attributes[key];
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * attr.itemSize);
      attr.needsUpdate = true;
    }
    this.m.uniforms.k.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
  }
}
const tmpC = new THREE.Color();
export const FX = {
  add: new Particles(900, true), nor: new Particles(900, false),
  attach(s) { this.add.p = []; this.nor.p = []; s.add(this.add.mesh, this.nor.mesh); },
  detach(s) { s.remove(this.add.mesh, this.nor.mesh); },
  emit(p, { n = 10, color = 0xffffff, speed = 2, life = .8, size = .15, g = 0, grow = .3, drag = 1, spread = .1, up = 0, glow = true, alpha = 1, floor, dir } = {}) {
    const sys = glow ? this.add : this.nor;
    for (let i = 0; i < n; i++) {
      tmpC.set(Array.isArray(color) ? pick(color) : color);
      const a = rand(TAU), z = rand(-1, 1), r = Math.sqrt(1 - z * z), sp = speed * rand(.35, 1);
      sys.add({
        x: p.x + rand(-spread, spread), y: p.y + rand(-spread, spread), z: p.z + rand(-spread, spread),
        vx: Math.cos(a) * r * sp + (dir ? dir.x : 0), vy: z * sp + up + (dir ? dir.y : 0), vz: Math.sin(a) * r * sp + (dir ? dir.z : 0),
        r: tmpC.r, gr: tmpC.g, b: tmpC.b, al: alpha, s: size * rand(.6, 1.3), life: life * rand(.6, 1.2), t: 0, g, grow, drag, floor,
      });
    }
  },
  fire(p, s = 1) {
    this.emit(p, { n: 2, color: [0xff7a1a, 0xffb02e, 0xff3b0a], speed: .4 * s, up: 1.8 * s, life: .75, size: .55 * s, grow: .2, spread: .25 * s, alpha: .7 });
    if (Math.random() < .35) this.smoke(p.clone().add(V(0, .8 * s, 0)), s);
  },
  smoke(p, s = 1, color = 0x2b2826) { this.emit(p, { n: 1, color, speed: .3 * s, up: 1.4 * s, life: 2.6, size: .8 * s, grow: 3, spread: .25 * s, alpha: .45, glow: false, drag: .4 }); },
  boom(p, s = 1) {
    this.emit(p, { n: 34, color: [0xffe08a, 0xff8a1f, 0xff3d0a], speed: 7 * s, life: .7, size: .9 * s, grow: .3, drag: 2.5 });
    this.emit(p, { n: 16, color: [0x2b2826, 0x4a403a], speed: 3 * s, up: 1.5, life: 2.2, size: 1.2 * s, grow: 2.6, glow: false, alpha: .6, drag: 1.5 });
  },
};

// ---------- overlays ----------
let fadeV = 1;
export const fade = (to, dur = .6, color) => {
  const el = $('#fade'); if (color) el.style.background = color; const a = fadeV;
  return tween(dur, t => { fadeV = lerp(a, to, t); el.style.opacity = fadeV; }, ease.lin, true);
};
export const cine = on => document.body.classList.toggle('cine', on);
export const hint = t => { const h = $('#hint'); if (t) h.innerHTML = t; h.classList.toggle('on', !!t); };
export function pop(text, color = '#fff', sc = scope) {
  // One reusable status line per game, even during a burst of hits.
  if (!sc.notice) {
    const d = sc.notice = sc.ui('', 'pop pass');
    d.setAttribute('role', 'status');
    d.addEventListener('animationend', () => d.hidden = true);
  }
  const d = sc.notice;
  d.textContent = String(text).replace(/<br\s*\/?>/gi, ' ');
  d.style.color = color;
  d.hidden = false;
  for (const a of d.getAnimations()) a.currentTime = 0;
}
export const fmt = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export function setMoney(n) { G.money = n; const e = $('#net'); e.querySelector('b').textContent = fmt(n); e.classList.toggle('neg', n < 0); }

// ---------- dialogue ----------
export const CAST = {
  zek: { n: 'Zek', c: '#2fbf6b', p: 330 }, ben: { n: 'Ben', c: '#ff7a45', p: 150 }, doc: { n: 'Doc', c: '#c9d6e8', p: 105 },
  plan: { n: 'Professor Plantlover', c: '#7ddc6a', p: 240 }, tuna: { n: 'Tuna', c: '#e9b872', p: 480 }, lisa: { n: 'Lisa of AMD', c: '#ff6a1a', p: 270 },
  claude: { n: 'Claude', c: '#e08a5f', p: 260 }, earl: { n: 'Big Earl', c: '#d8b24a', p: 90 }, dad: { n: "Zek's Dad", c: '#8fd16a', p: 175 }, jensen: { n: 'Jensen', c: '#76b900', p: 160 }, news: { n: 'Breaking News', c: '#ff4b4b', p: 190 }, board: { n: 'The Board', c: '#aab2c8', p: 130 }, pilot: { n: 'Zek Force One', c: '#9fe3ff', p: 170 }, sarge: { n: 'Sergeant Linh', c: '#b9d46a', p: 205 }, headwinds: { n: 'Headwinds', c: '#ff4656', p: 48 }, buttons: { n: 'Buttons', c: '#ffb43a', p: 82 }, lissa: { n: 'Lissaaa', c: '#5dff86', p: 345 }, lampguy: { n: 'Lamp Guy', c: '#ffd98a', p: 118 },
};
let dlg = null;
export function say(who, text, { char, shout = false, face, auto = 0 } = {}) {
  const c = CAST[who], el = $('#dialog'), line = $('#line');
  el.style.setProperty('--c', c.c); $('#who').textContent = c.n; line.textContent = ''; line.classList.toggle('shout', shout);
  el.classList.add('on'); el.classList.remove('done');
  if (char) { char.syllable = 0; char.talking = true; if (face) char.setFace(face); }
  return new Promise(res => {
    dlg = { text, i: 0, t: 0, hold: 0, auto: auto || 1.7 + text.length * .035, c, char, line, el, res, done: false };
  });
}
function dlgTick(dt) {
  if (!dlg) return; const d = dlg;
  if (!d.done) {
    d.t += dt * 42; const n = Math.min(d.text.length, Math.floor(d.t));
    if (d.char) d.char.syllable -= dt;
    if (n > d.i) {
      const syllable = n - n % 3;
      if (dt && syllable > d.i && /\w/.test(d.text[syllable - 1])) {
        blip(d.c.p);
        if (d.char) d.char.syllable = .048;
      }
      d.i = n;
      d.line.textContent = d.text.slice(0, n);
    }
    if (n >= d.text.length) { d.done = true; d.el.classList.add('done'); if (d.char) d.char.talking = false; }
  } else if ((d.hold += dt) > d.auto) endDlg();
}
function endDlg() { const d = dlg; dlg = null; if (d.char) { d.char.talking = false; d.char.syllable = null; } d.el.classList.remove('on'); d.res(); }
export function advance() {
  if (!dlg) return false;
  if (!dlg.done) { dlg.t = 1e6; dlgTick(0); } else { sfx.tick(); endDlg(); }
  return true;
}
export function choose(options) {
  return new Promise(res => {
    const d = scope.ui(options.map((o, i) => `<button data-i="${i}">${o}</button>`).join(''), 'choices');
    d.onclick = e => { const b = e.target.closest('button'); if (!b) return; sfx.tick(); d.remove(); res(+b.dataset.i); };
  });
}

// ---------- pause-zoom character reveal ----------
export async function reveal(ch, name, sub, color = '#2fbf6b', { dist = 2.1, side = .38, up = .05, ty = .1, face } = {}) {
  dist *= 1.2;
  cine(true);
  const keep = { p: C.pos.clone(), l: C.look.clone(), f: C.fov, fn: C.fn };
  if (face && ch.setFace) ch.setFace(face);
  ch.root.updateWorldMatrix(true, true);
  const h = ch.head.getWorldPosition(V()), q = ch.root.getWorldQuaternion(new THREE.Quaternion());
  const f = V(side, 0, 1).normalize().applyQuaternion(q), rgt = V(1, 0, -side).normalize().applyQuaternion(q);
  const target = h.clone().add(V(0, ty - dist * .12, 0)).addScaledVector(rgt, -dist * .1);
  sfx.whoosh();
  await camTo(h.clone().addScaledVector(f, dist).add(V(0, up, 0)), target, 40, .34, ease.expo, true, .06);
  G.ts = 0; $('#gl').classList.add('frozen');
  const card = $('#card'); card.style.setProperty('--c', color); $('#cardName').textContent = name; $('#cardSub').textContent = sub;
  card.classList.add('on'); sfx.slam(); C.shake = .12;
  await camTo(h.clone().addScaledVector(f, dist * .8).add(V(0, up, 0)), target, 36, 2.3, ease.lin, true, -.02);
  card.classList.remove('on'); $('#gl').classList.remove('frozen'); G.ts = 1; sfx.whoosh();
  await camTo(keep.p, keep.l, keep.f, .5, ease.expo, true); C.fn = keep.fn;
}

// ---------- minigame shell ----------
export function minigame({ title, how, art, fallback = {}, immediate = false }, setup) {
  cine(false); hint('');
  return new Promise(res => {
    const parent = scope, mg = new Scope(); mg.mg = true; children.push(mg);
    const finish = v => {
      if (mg.dead) return; mg.dispose(); children = children.filter(c => c !== mg); G.mgDone = null; $('#btnSkip').hidden = true; hint('');
      G.ts = 1; if (parent === scope) res(v ?? fallback);
    };
    G.mgDone = finish; $('#btnSkip').hidden = false;
    // A continuation shares the same skip and cleanup lifecycle without
    // another ready screen, start sound or keyboard listener.
    if (immediate) {
      G.mgStart = null;
      setup(mg, finish);
      return;
    }
    const r = mg.ui(`<div class="sheet"><h3>${title}</h3><div class="art">${ART[art]()}</div><p>${how}</p><button class="btn">Go</button></div>`, 'ready');
    let started = false;
    const go = () => { if (started) return; started = true; sfx.go(); r.remove(); setup(mg, finish); };
    G.mgStart = go; r.querySelector('button').onclick = go;
    mg.listen(window, 'keydown', e => { if (!started && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); go(); } });
  });
}
// 2D panel used by canvas minigames. Draw space is always w x h.
export function panel(mg, w, h) {
  mg.panel = true;
  const c = document.createElement('canvas'); c.className = 'panel'; $('#ui').appendChild(c); mg.doms.push(c);
  const g = c.getContext('2d');
  const fit = () => {
    const k = Math.min((innerWidth - 20) / w, (innerHeight - 130) / h, 1.6);
    c.style.width = w * k + 'px'; c.style.height = h * k + 'px';
    const scale = clamp(k * (devicePixelRatio || 1), 1, 2);
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
  };
  fit(); mg.listen(window, 'resize', fit);
  const p = { x: w / 2, y: h / 2, down: false, px: w / 2, py: h / 2 };
  const loc = e => { const r = c.getBoundingClientRect(); p.x = (e.clientX - r.left) / r.width * w; p.y = (e.clientY - r.top) / r.height * h; };
  mg.listen(window, 'pointermove', loc);
  mg.listen(c, 'pointerdown', e => { loc(e); p.down = true; p.hit = true; });
  mg.listen(window, 'pointerup', () => { p.down = false; });
  mg.listen(window, 'pointercancel', () => { p.down = false; });
  return { c, g, p, w, h };
}

// ---------- input ----------
const track = e => { const m = G.mouse; m.x = e.clientX; m.y = e.clientY; m.nx = m.x / W * 2 - 1; m.ny = 1 - m.y / H * 2; };
addEventListener('pointermove', track);
addEventListener('pointerdown', e => { unlock(); track(e); if (G.pause) return; if (e.target === canvas) G.mouse.down = true; if (!e.target.closest('button,#vol') && advance()) G.mouse.down = false; });
addEventListener('pointerup', () => { unlock(); G.mouse.down = false; }); // phones only allow sound from the finger lifting
addEventListener('pointercancel', () => { G.mouse.down = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { unlock(); if (G.pause || e.target.closest?.('#tools, #menu')) return; G.keys.add(e.code); if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !e.target.closest?.('button') && advance()) { e.preventDefault(); e.stopImmediatePropagation(); } });
addEventListener('keyup', e => G.keys.delete(e.code));
addEventListener('blur', () => { G.keys.clear(); G.mouse.down = false; });
let muted = false;
const rng = $('#rngVol'), vbox = $('#vol'), small = matchMedia('(max-width:760px)'); let vtime = 0; const showVol = () => { $('#btnMute').setAttribute('aria-pressed', String(muted || +rng.value === 0)); $('#btnMute').innerHTML = muted || +rng.value === 0 ? '&#128263;' : +rng.value < 45 ? '&#128265;' : '&#128266;'; rng.style.setProperty('--v', (muted ? 0 : rng.value) + '%'); }, stay = () => { clearTimeout(vtime); vtime = setTimeout(() => vbox.classList.remove('open'), 3500); };
try { const v = localStorage.getItem('zekVolume'); if (v !== null && +v >= 0 && +v <= 100) rng.value = v; } catch { }
try { muted = localStorage.getItem('zekMuted') === 'true'; } catch { }
const applyVolume = () => {
  setVolume(rng.value / 100); setMuted(muted); showVol();
  try { localStorage.setItem('zekVolume', rng.value); localStorage.setItem('zekMuted', String(muted)); } catch { }
};
applyVolume();
rng.oninput = () => { muted = false; applyVolume(); stay(); }; rng.onchange = () => { sfx.tick(); rng.blur(); };
$('#btnMute').onclick = e => { e.currentTarget.blur(); if (small.matches && !vbox.classList.contains('open')) { vbox.classList.add('open'); return stay(); } muted = +rng.value > 0 && !muted; if (+rng.value === 0) rng.value = 60; applyVolume(); stay(); }; // on a phone the first tap opens the slider
$('#btnSkip').onclick = e => { e.currentTarget.blur(); if (G.mgDone) G.mgDone(); };
const ray = new THREE.Raycaster();
export function mouseOnPlane(y = 0) {
  ray.setFromCamera(new THREE.Vector2(G.mouse.nx, G.mouse.ny), cam);
  const o = ray.ray.origin, d = ray.ray.direction, t = (y - o.y) / d.y; return t > 0 ? o.clone().addScaledVector(d, t) : null;
}
export const mouseHit = objs => { ray.setFromCamera(new THREE.Vector2(G.mouse.nx, G.mouse.ny), cam); return ray.intersectObjects(objs, true)[0]; };
export function toScreen(p) { const q = p.clone().project(cam); return { x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, on: q.z < 1 }; }

// ---------- loop ----------
function runScope(s, dt, rdt) {
  for (const f of [...s.ups]) f(dt, G.time, rdt);
  for (const t of [...s.tweens]) {
    if (s.dead) return;
    t.t += t.real ? rdt : dt; const k = clamp(t.dur ? t.t / t.dur : 1, 0, 1); t.fn(t.e(k));
    if (k >= 1) { s.tweens = s.tweens.filter(x => x !== t); t.res(); }
  }
  for (const f of s.late) f(dt);
}
export function step(rdt) {
  const dt = rdt * G.ts; G.time += dt; G.real += rdt;
  runScope(scope, dt, rdt); for (const c of [...children]) runScope(c, dt, rdt);
  dlgTick(rdt); FX.add.tick(dt); FX.nor.tick(dt); audioTick();
  if (C.fn) C.fn(dt, G.time);
  C.shake *= Math.exp(-5 * rdt);
  const t = G.real, sh = C.shake, hd = C.hand * (G.ts || .3);
  // Continuous kick and recoil, independent of the monitor refresh rate.
  cam.position.copy(C.pos);
  cam.position.x += Math.sin(t * 1.1) * hd + sh * (.52 * Math.sin(t * 55) + .26 * Math.sin(t * 81));
  cam.position.y += Math.sin(t * .8 + 1) * hd + sh * (.64 * Math.cos(t * 69) + .22 * Math.sin(t * 43));
  cam.position.z += Math.cos(t * .7) * hd + sh * .45 * Math.cos(t * 47);
  cam.lookAt(C.look); if (C.roll) cam.rotateZ(C.roll);
  const as = W / H; cam.fov = clamp(2 * Math.atan(Math.tan(C.fov * Math.PI / 360) * Math.max(1, 1.2 / as)) * 180 / Math.PI, 5, 105);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
// First frame of a scene (the screen is still black): prepare everything in it, hidden parts included, so nothing freezes when it first shows up.
let warmed = null; function warm(s) { warmed = s; renderer.setRenderTarget(post.main); renderer.compile(s, cam); renderer.setRenderTarget(null); const seen = new Set(); s.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'emissiveMap', 'bumpMap', 'normalMap', 'roughnessMap']) { const t = m[k]; if (t && t.image && !seen.has(t)) { seen.add(t); renderer.initTexture(t); } } }); }
export function draw() {
  if (!G.scene) return;
  const {driveBudget:budget,sun}=G.scene.userData;
  if (warmed !== G.scene) {
    sizeBuffer();
    warm(G.scene);
  } else if (budget&&budget.renderTier!==budget.tier) {
    sizeBuffer();
  }
  if(budget){
    budget.renderTier=budget.tier;
    // Throttle shadow refresh before dropping bloom. The existing shadow
    // texture still shades every frame and never changes shader variants.
    sun.shadow.autoUpdate=budget.tier<2;
    if(!sun.shadow.autoUpdate&&G.real-(budget.lastShadow??-1)>=1/30){
      sun.shadow.needsUpdate=true;
      budget.lastShadow=G.real;
    }
    gloss.enabled=!glossOff&&budget.tier<3;
  }
  post.useBloom = G.bloom&&!(budget?.tier>=4);
  post.render(G.scene);
}
let last = 0, slow = 0, frames = 0, sum = 0, before = 0, cappedScene = null;
let lastDraw = -Infinity, fast = 0, lastScene = null;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = (now - last) / 1000;
  last = now;
  if (G.manual || G.pause || document.hidden) return;
  step(clamp(raw, .001, .05));
  // Canvas minigames and their input still run at display rate. The room
  // behind them only needs to keep up with the animated TV on its shelf.
  const panel = children.some(c => c.panel);
  const changed = lastScene !== G.scene;
  if (changed || (!panel && G.ts) || now - lastDraw >= 40) {
    if(!changed&&G.ts&&!panel)G.scene?.userData.driveBudget?.sample(raw);
    draw(); lastDraw = now;
  }
  if (changed) {
    lastScene = G.scene; cappedScene = null;
    slow = frames = sum = fast = before = 0;
    return;
  }
  if (G.scene?.userData.driveBudget || raw >= .4 || !G.ts || panel || cappedScene === G.scene) return;
  frames++; sum += raw;
  // At high pixel counts a run of 21–25 ms frames during a volley is
  // already visible. Shed the first tier sooner, leaving bloom and the
  // native-resolution HUD intact. Keep the normal threshold at lower tiers.
  const heavyFlight = G.mgDone && G.scene?.userData.dog?.battle &&
    G.quality === 1 && canvas.width * canvas.height > 2100000;
  if (raw > (heavyFlight ? .020 : .025)) slow++;
  // Respond early to sustained GPU overload. Ignore isolated loading spikes.
  if (frames < 72 && (sum < 1.25 || frames < 12)) return;
  const avg = sum / frames;
  if (slow > frames * (heavyFlight ? .22 : .5)) {
    fast = 0;
    if (before && avg > before * .92 && avg < .037) {
      // A steady 30 Hz frame cap didn't respond to reducing resolution.
      cappedScene = G.scene; G.quality = 1; G.bloom = true; resize();
    } else if (gloss.enabled) {
      glossOff = true; setGloss(null);
    } else {
      before = avg;
      if (G.quality > .8) { G.quality = .78; resize(); }
      else if (G.bloom) G.bloom = false;
      else if (G.quality > .61) { G.quality = .6; resize(); }
    }
  } else {
    before = 0;
    fast = avg < .018 && slow < frames * .05 ? fast + sum : 0;
    // Restore detail after leaving a heavy set. Require several seconds
    // of headroom to avoid oscillating between sizes during combat.
    if (fast > 6) {
      fast = 0;
      if (G.quality < .7) { G.quality = .78; resize(); }
      else if (!G.bloom) G.bloom = true;
      else if (G.quality < 1) { G.quality = 1; resize(); }
    }
  }
  slow = frames = sum = 0;
}
export function start() { resize(); requestAnimationFrame(loop); }

// ---------- scene runner ----------
export function resetScope() {
  setGloss(null);
  children.forEach(c => c.dispose()); children = []; scope.dispose(); scope = new Scope();
  dlg = null; $('#dialog').classList.remove('on'); $('#card').classList.remove('on'); $('#gl').classList.remove('frozen');
  G.mgDone = null; G.ts = 1; G.pause = false; $('#btnSkip').hidden = true; hint(''); cine(false);
}
export async function runScene(fn) {
  resetScope(); G.runId = (G.runId || 0) + 1;
  await fn();
}
// Fixed-step driver for automated tests: await __adv(seconds)
const mc = new MessageChannel(); let mcq = []; mc.port1.onmessage = () => { const q = mcq; mcq = []; q.forEach(f => f()); };
window.__adv = async (sec, dt = 1 / 30) => { G.manual = true; for (let t = 0; t < sec; t += dt) { step(dt); await new Promise(r => { mcq.push(r); mc.port2.postMessage(0); }); } draw(); };
window.__G = G; window.__C = C; window.__advance = advance;
export { sfx, music, clockAlarm, liquidLoop };
