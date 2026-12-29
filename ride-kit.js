// The body shop: what the other four cars on Zek's turntable are built from.
// Metres, +Z is the nose, wheels stand on y=0. Everything stuck to a body (glass, trims, lights) is laid on its real surface.
import { THREE, V, TAU, clamp, lerp } from './core.js';
import * as K from './models.js';
import { paintMap } from './gloss.js';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { M, mat, glow, box, rbox, cyl, tube, plane, tex, grp, shineEnv, mono, fuse } = K;

export const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const straight = P => x => { x = clamp(x, P[0][0], P.at(-1)[0]); let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; return lerp(P[i][1], P[i + 1][1], (x - P[i][0]) / (P[i + 1][0] - P[i][0])); };

// ---------- surfaces ----------
export function grid(f, nu, nv, crease = 0) {
  const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return crease ? toCreasedNormals(g, crease) : g;
}
export const sheet = (p, m, f, nu = 16, nv = 8, crease = 0) => { const o = M(grid(f, nu, nv, crease), m, 0, 0, 0, p); o.castShadow = false; return o; };

// A body is a table of half cross-sections: [z, [[x, y, corner radius], ...]] from the roof's centre line round to the floor's.
// Position on it is (z, k): k runs through the corners, 0 at the centre line, and is negative on the car's right side.
export function hull(table, { sharp = false, crown = .004 } = {}) {
  const n = table[0][1].length, curve = sharp ? straight : mono, F = Array.from({ length: n }, (_, i) => [0, 1, 2].map(c => curve(table.map(([z, p]) => [z, p[i][c] ?? .03])))), z0 = table[0][0], z1 = table.at(-1)[0]; let memo = new Map();
  const ring = z => {
    let E = memo.get(z); if (E) return E; if (memo.size > 3000) memo = new Map(); const P = F.map(f => f.map(g => g(z))); E = P.map((p, i) => {
      if (!i || i === n - 1) return { a: p, b: p, p }; const o = P[i - 1], q = P[i + 1], w = i === 1 ? 2 : 1; let ax = p[0] - o[0], ay = (p[1] - o[1]) * w, bx = q[0] - p[0], by = q[1] - p[1]; const la = Math.hypot(ax, ay) || 1e-6, lb = Math.hypot(bx, by) || 1e-6, r = Math.min(p[2], la * .45, lb * .45); return { a: [p[0] - ax / la * r, p[1] - ay / la * r], b: [p[0] + bx / lb * r, p[1] + by / lb * r], p };
    }); memo.set(z, E); return E;
  };
  const at = (z, k) => {
    const E = ring(z); k = clamp(k, 0, n - 1); const i = Math.round(k), t = k - i;
    if (i > 0 && i < n - 1 && Math.abs(t) <= .25) { const { a, b, p } = E[i], u = t * 2 + .5, w = 1 - u; return [w * w * a[0] + 2 * w * u * p[0] + u * u * b[0], w * w * a[1] + 2 * w * u * p[1] + u * u * b[1]]; }
    const j = clamp(t > 0 ? i : i - 1, 0, n - 2), a = E[j].b, b = E[j + 1].a, s0 = j ? .25 : 0, s1 = j + 1 === n - 1 ? 1 : .75, u = (k - j - s0) / (s1 - s0), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, q = j && j < n - 2 ? crown * Math.min(1, l * 3) * 4 * u * (1 - u) : 0;
    return [a[0] + dx * u - dy / l * q, a[1] + dy * (j ? u : u * u) + dx / l * q];
  };
  const nrm = (z, k) => { const d = .012, e = .006, a = at(z, k - d), b = at(z, k + d), c = at(Math.max(z0, z - e), k), f = at(Math.min(z1, z + e), k), tx = b[0] - a[0], ty = b[1] - a[1], q = Math.min(z1, z + e) - Math.max(z0, z - e), x = -ty * q, y = tx * q, w = ty * (f[0] - c[0]) - tx * (f[1] - c[1]), l = Math.hypot(x, y, w) || 1; return [k < .02 ? 0 : x / l, y / l, w / l]; };
  const on = (z, k, off = 0) => { const s = k < 0 ? -1 : 1, a = Math.abs(k), [x, y] = at(z, a); if (!off) return [s * x, y, z]; const m = nrm(z, a); return [s * (x + m[0] * off), y + m[1] * off, z + m[2] * off]; };
  // where on the flank is this height, and where on the top is this distance from the middle
  const seek = c => (z, v, a, b) => { const up = at(z, b)[c] > at(z, a)[c]; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if ((at(z, m)[c] < v) === up) a = m; else b = m; } return (a + b) / 2; };
  const yk = seek(1), xk = seek(0);
  const h = { at, on, yk, xk, z0, z1, n };
  h.body = (p, m, zs, { fine = 1, crease = 0, caps = null } = {}) => {
    const ks = []; for (let i = 0; i < n - 1; i++) { const a = i ? i + .25 : 0, b = i + 1 === n - 1 ? n - 1 : i + .75, c = Math.max(1, Math.round((i ? 9 : 14) * fine)); for (let j = 0; j < c; j++) ks.push(lerp(a, b, j / c)); if (i + 1 < n - 1) { const f = Math.max(2, Math.round(7 * fine)); for (let j = 0; j < f; j++) ks.push(lerp(b, i + 1.25, j / f)); } } ks.push(n - 1);
    const full = [...ks.slice(1).reverse().map(k => -k), ...ks], N = full.length, pos = [], uv = [], idx = [];
    for (const z of zs) { let L = 0, last = null; const row = full.map(k => on(z, k)); row.forEach((q, i) => { if (last) L += Math.hypot(q[0] - last[0], q[1] - last[1]); last = q; pos.push(...q); uv.push(z, L); }); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + N; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); if (crease) g = toCreasedNormals(g, crease); const o = M(g, m, 0, 0, 0, p);
    // flat ends, or a gently domed one: caps = [rear bulge, front bulge]
    if (caps) [zs[0], zs.at(-1)].forEach((z, e) => { if (caps[e] === null) return; const S = full.map(k => on(z, k)), ym = (at(z, 0)[1] + at(z, n - 1)[1]) / 2, face = grid((u, v) => { const q = S[Math.round(u * (N - 1))], c = 1 - v; return [q[0] * c, lerp(ym, q[1], c), z + (e ? 1 : -1) * caps[e] * (1 - c * c)]; }, N - 1, 6); if (!caps[e]) { const a = face.attributes.normal; for (let i = 0; i < a.count; i++) a.setXYZ(i, 0, 0, e ? 1 : -1); } M(face, m, 0, 0, 0, p).castShadow = false; });
    return o;
  };
  // f(u, v) gives [z, k]; the patch hugs the body `off` above it
  h.patch = (p, m, f, off = .005, nu = 18, nv = 8) => sheet(p, m, (u, v) => { const [z, k] = f(u, v); return on(z, k, off); }, nu, nv);
  h.both = (p, m, f, off, nu, nv) => [-1, 1].map(s => h.patch(p, m, (u, v) => { const [z, k] = f(u, v); return [z, s * k]; }, off, nu, nv));
  h.bead = (p, m, pts, r, off = 0, closed = false, seg = pts.length * 3) => tube(pts.map(([z, k]) => on(z, k, off)), r, m, p, closed, seg);
  // Window glass is one sheet just under the paint; the paint is cut away wherever there is a window. Behind it a dark headlining, cut the same way.
  h.glaze = (p, S, za, zb, kb, cut, { opacity = .8, n = 60 } = {}) => {
    const f = (u, v) => [lerp(za, zb, u), lerp(-kb, kb, v)], tint = new THREE.MeshBasicMaterial({ color: 0x05080a, transparent: true, opacity, side: 2, depthWrite: false }), a = h.patch(p, tint, f, -.008, n, 44); a.renderOrder = 2; a.receiveShadow = false; const b = new THREE.Mesh(a.geometry, S.sheen); b.renderOrder = 3; p.add(b);
    if (cut) h.patch(p, cut(S.lining), f, -.022, n, 44).receiveShadow = false; return [a, b];
  };
  // a horizontal band on both flanks between two heights
  h.band = (p, m, za, zb, ya, yb, ka, kb, off = .006, nu = 40, nv = 3) => { const e = (q, u) => typeof q === 'function' ? q(u) : q; return h.both(p, m, (u, v) => { const z = lerp(za, zb, u); return [z, yk(z, lerp(e(ya, u), e(yb, u), v), ka, kb)]; }, off, nu, nv); };
  return h;
}

// ---------- materials ----------
export function stock(env, shine) {
  const envMap = shineEnv(env), I = k => k * shine;
  return {
    envMap,
    paint: (color, o = {}) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).multiplyScalar(.6), metalness: .55, roughness: .3, clearcoat: 1, clearcoatRoughness: .012, envMap, envMapIntensity: I(1.2), side: 2, ...o }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x05080c, roughness: .03, clearcoat: 1, clearcoatRoughness: .01, envMap, envMapIntensity: I(1.15), side: 2 }),
    clear: new THREE.MeshPhysicalMaterial({ color: 0xcfe4ee, roughness: .02, clearcoat: 1, envMap, envMapIntensity: I(1.3), transparent: true, opacity: .2, side: 2, depthWrite: false }),
    sheen: new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .02, ior: 1.62, envMap, envMapIntensity: I(.95), transparent: true, blending: THREE.AdditiveBlending, side: 2, depthWrite: false }), lining: mat(0x24262a, { roughness: 1, side: 2 }),
    chrome: mat(0xd9dee4, { metalness: 1, roughness: .09, envMap, envMapIntensity: I(1.15), side: 2 }),
    satin: mat(0xaab1b9, { metalness: .9, roughness: .3, envMap, envMapIntensity: I(.95), side: 2 }),
    black: mat(0x090a0c, { roughness: .45, side: 2 }), gloss: new THREE.MeshPhysicalMaterial({ color: 0x08090b, roughness: .16, clearcoat: 1, clearcoatRoughness: .03, envMap, envMapIntensity: I(.8), side: 2 }),
    plastic: mat(0x17191c, { roughness: .78, side: 2 }), rubber: mat(0x070708, { roughness: .92, side: 2 }), hole: new THREE.MeshBasicMaterial({ color: 0x020203, side: 2 }),
    carbon: mat(0xffffff, { map: weave(), roughness: .26, metalness: .35, envMap, envMapIntensity: I(.8), side: 2 }), mesh: mat(0xffffff, { map: honey(), roughness: .5, metalness: .3, side: 2 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0x7a0710, roughness: .12, clearcoat: 1, envMap, envMapIntensity: I(1.1), side: 2 }), amber: mat(0xe07a14, { roughness: .18, emissive: 0x7a3000, emissiveIntensity: .4, envMap }),
    mirror: mat(0xb9c4cf, { metalness: 1, roughness: .03, envMap, envMapIntensity: I(1.1) }),
  };
}
let _weave, _honey, _plate, _tread; // drawn once, shared by every car
const weave = () => _weave ||= tex(64, 64, c => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (x + y) % 4 < 2, g = c.createLinearGradient(a ? x * 8 : 0, a ? 0 : y * 8, a ? x * 8 + 8 : 0, a ? 0 : y * 8 + 8); g.addColorStop(0, '#0a0b0d'); g.addColorStop(.5, a ? '#3a3e45' : '#22252a'); g.addColorStop(1, '#0a0b0d'); c.fillStyle = g; c.fillRect(x * 8, y * 8, 8, 8); } }, { repeat: [14, 14] });
const honey = () => _honey ||= tex(96, 56, c => { c.fillStyle = '#020203'; c.fillRect(0, 0, 96, 56); c.lineWidth = 5; for (const [x, y] of [[0, 0], [96, 0], [0, 56], [96, 56], [48, 28]]) { for (const [col, w] of [['#0e1013', 9], ['#3c4148', 3.4]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU; c.lineTo(x + Math.cos(a) * 31, y + Math.sin(a) * 31 * .94); } c.stroke(); } } }, { repeat: [16, 8] });

// Panel gaps, wheel openings and paint flake live in the paint's shader, so they stay razor sharp at any distance.
// lines: [glsl condition, glsl vec2, [[a, b, c, d] segments]]; holes: glsl that is true where there is no metal.
// windows: [condition, vec2, convex polygon, corner radius, seal width]; zones: [glsl 0..1, colour, metalness, roughness, coat] painted over the base.
export function cutPaint(name, base, { holes = [], lines = [], extra = '', gap = .0024, flake = 1, windows = [], zones = [], seal = [0x050607, 0, .5] } = {}) {
  const rgb = c => `vec3(${new THREE.Color(c).toArray().map(v => v.toFixed(4)).join(',')})`, n4 = v => (+v).toFixed(4);
  const m = base.clone(); m.customProgramCacheKey = () => 'ride-' + name; const f = q => q.map(v => (+v).toFixed(4)).join(',');
  m.onBeforeCompile = sh => {
    sh.uniforms.tPaint = { value: paintMap() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO; uniform sampler2D tPaint; float gapV; vec3 peelN=vec3(0.); float sg(vec2 p,vec4 s){vec2 a=s.xy,b=s.zw-a;p-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
float rr(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return abs(length(max(q,0.))+min(max(q.x,q.y),0.)-r);}
float hp(vec2 p,vec2 n,float c){float q=max(dot(p,n)-c,0.);return q*q;}
float se(vec2 p,float e){return pow(pow(abs(p.x),e)+pow(abs(p.y),e),1./e);}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
vec3 aO=abs(vO);
${holes.map(h => `if(${h})discard;`).join('\n')}
float dS=9.,wS=9.;
${windows.map(([c, v, P, r = .03, w = .011]) => `if(${c}){float t=${poly(v, P, r)}; if(t<0.)discard; wS=min(wS,t*${n4(.011 / w)});}`).join('\n')}
${lines.map(([c, v, S]) => `if(${c}){vec2 q=${v};${S.map(s => `dS=min(dS,sg(q,vec4(${f(s)})));`).join('')}}`).join('\n')}
${extra}
float fw=length(fwidth(vO))*.6; gapV=1.-smoothstep(${gap.toFixed(4)}-fw*.3,${gap.toFixed(4)}+fw*.84,dS); float sealV=1.-smoothstep(.011-fw,.011+fw,wS);
${zones.map(([e], i) => `float zn${i}=clamp(${e},0.,1.);`).join('\n')}`).replace('#include <color_fragment>', `#include <color_fragment>
${zones.map(([, c], i) => `diffuseColor.rgb=mix(diffuseColor.rgb,${rgb(c)},zn${i});`).join('\n')}
diffuseColor.rgb=mix(diffuseColor.rgb,${rgb(seal[0])},sealV);
diffuseColor.rgb*=(1.-gapV*.97)*mix(.5,1.,smoothstep(.2,.55,vO.y));`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
${zones.map(([, , q = .3, r = .4], i) => `metalnessFactor=mix(metalnessFactor,${n4(q)},zn${i}); roughnessFactor=mix(roughnessFactor,${n4(r)},zn${i});`).join('\n')}
metalnessFactor=mix(metalnessFactor,${n4(seal[1])},sealV); roughnessFactor=mix(roughnessFactor,${n4(seal[2])},sealV);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${flake ? `{ vec3 on=abs(normalize(cross(dFdx(vO),dFdy(vO)))); vec2 pq=on.y>.6?vO.xz:(on.x>on.z?vO.zy:vO.xy); vec4 pf=texture2D(tPaint,pq*9.5)*2.-1., pp=texture2D(tPaint,pq*2.6)*2.-1.; vec3 tx=normalize(cross(normal,vec3(.31,.2,.93))), ty=cross(normal,tx); normal=normalize(normal+(tx*pf.x+ty*pf.y)*${(.15 * flake).toFixed(3)}); peelN=(tx*pp.z+ty*pp.w)*.011; }` : ''}`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(clearcoatNormal+peelN);\n#endif').replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${base.isMeshPhysicalMaterial && base.clearcoat ? `material.clearcoat*=1.-max(gapV,sealV);${zones.map(([, , , , k = 1], i) => `material.clearcoat*=mix(1.,${n4(k)},zn${i});`).join('')}` : ''}material.specularColor*=1.-gapV;`);
  };
  return m;
}
// distance to a convex polygon with rounded corners, negative inside
export const poly = (v, P, r = .03) => { let A = 0; P.forEach(([x, y], i) => { const q = P[(i + 1) % P.length]; A += x * q[1] - q[0] * y; }); const s = A > 0 ? 1 : -1, E = P.map(([x, y], i) => { const q = P[(i + 1) % P.length], dx = q[0] - x, dy = q[1] - y, l = Math.hypot(dx, dy), nx = s * dy / l, ny = -s * dx / l, e = `hp(${v},vec2(${nx.toFixed(5)},${ny.toFixed(5)}),${(nx * x + ny * y - r).toFixed(5)})`; return e; }); return `(sqrt(${E.join('+')})-${r.toFixed(4)})`; };
export const arch = (z, y, r, x = .5, e = 2) => `abs(vO.x)>${x.toFixed(3)}&&se(vO.zy-vec2(${z.toFixed(3)},${y.toFixed(3)}),${e.toFixed(1)})<${r.toFixed(3)}`;

// ---------- wheel openings ----------
export function well(p, m, z, y, r, xo, xi = .52) { for (const s of [-1, 1]) { const a = M(new THREE.CylinderGeometry(r + .03, r + .03, xo - xi, 40, 1, true, -.04, Math.PI + .08), m, s * (xo + xi) / 2, y, z, p); a.rotation.z = Math.PI / 2; const b = M(new THREE.CircleGeometry(r + .04, 36, -.04, Math.PI + .08), m, s * xi, y, z, p); b.rotation.y = Math.PI / 2; a.castShadow = b.castShadow = false; } }
// Lip or flare round the opening. prof: [distance out from the edge, x] pairs from the inside of the well to the body.
export function lip(p, m, z, y, r, prof, { e = 2, a0 = -.06, crease = .7, n = 56 } = {}) {
  const J = prof.length - 1; for (const s of [-1, 1]) sheet(p, m, (u, v) => { const a = lerp(a0, Math.PI - a0, u), c = Math.cos(a), q = Math.sin(a), k = 1 / Math.pow(Math.abs(c) ** e + Math.abs(q) ** e, 1 / e), j = Math.min(J - 1, Math.floor(v * J)), t = v * J - j, R = r * k + lerp(prof[j][0], prof[j + 1][0], t), x = lerp(prof[j][1], prof[j + 1][1], t); return [s * x, y + q * R, z + c * R]; }, n, J * 3, crease).castShadow = true;
}

// ---------- wheels ----------
const treadTex = () => _tread ||= [0, 1].map(q => { const t = tex(2048, 256, (c, W, H) => {
  c.fillStyle = q ? '#8a8a8a' : '#151517'; c.fillRect(0, 0, W, H); const a = H * .36, b = H * .64; c.fillStyle = q ? '#d0d0d0' : '#1c1c1e'; c.fillRect(0, a, W, b - a); c.fillStyle = q ? '#000' : '#050506'; for (const y of [.42, .475, .525, .58]) c.fillRect(0, H * y - 2, W, 4);
  for (let x = 0; x < W; x += 16) for (const [y0, y1, k] of [[a, H * .42, 6], [H * .42, H * .475, -5], [H * .525, H * .58, 5], [H * .58, b, -6]]) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 3.5, y0); c.lineTo(x + 3.5 + k, y1); c.lineTo(x + k, y1); c.fill(); }
  for (const [y, f] of [[H * .19, 1], [H * .81, -1]]) for (let i = 0; i < 2; i++) { c.save(); c.translate(W * (.25 + i * .5), y); c.scale(-f, -f); c.fillStyle = q ? '#fff' : '#5a5b60'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 37px Arial,sans-serif'; c.fillText('ZEKELLI', -165, 0); c.font = '700 21px Arial,sans-serif'; c.fillText('10T SPORT', 130, 0); c.restore(); }
  for (const y of [.1, .29, .71, .9]) { c.fillStyle = q ? '#c8c8c8' : '#202023'; c.fillRect(0, H * y, W, 2); }
}); if (q) t.colorSpace = ''; return t; });
// n identical spokes. pts: [radius, half width] from hub to rim; dish pulls the hub inward.
export function spokes(n, pts, depth, { dish = .03, rim = .28, bevel = .003, split = 0, fork = 0, turn = 0 } = {}) {
  const L = [], arms = split ? [-1, 1] : [0];
  for (let i = 0; i < n; i++) for (const s of arms) {
    const S = new THREE.Shape(), mid = r => s * (split + fork * clamp((r - pts[0][0]) / (pts.at(-1)[0] - pts[0][0]), 0, 1)); pts.forEach(([r, w], j) => j ? S.lineTo(mid(r) + w, r) : S.moveTo(mid(r) + w, r)); [...pts].reverse().forEach(([r, w]) => S.lineTo(mid(r) - w, r)); S.closePath();
    const g = new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel * 1.3, bevelSegments: 2, steps: 1 }), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const r = Math.hypot(P.getX(j), P.getY(j)); P.setZ(j, P.getZ(j) - dish * (1 - Math.min(1, r / rim) ** 1.7)); } g.rotateZ(i / n * TAU + turn); g.computeVertexNormals(); L.push(g);
  }
  return mergeGeometries(L);
}
// One corner of the car. face(f, side) dresses the outside; local +Z of f points away from the car and z=0 is the plane of the rim's lip.
export function wheel(p, S, { x, z, R, rim, w, s, front, face, white = 0, disc = .19, caliper = 0x4a4e55, lipM }) {
  const kn = grp(s * x, R, z, p), g = grp(0, 0, 0, kn), h = R - rim, prof = [[rim + .004, -.4], [rim + .02, -.46], [rim + h * .45, -.5], [R - h * .16, -.465], [R - .002, -.37], [R, 0], [R - .002, .37], [R - h * .16, .465], [rim + h * .45, .5], [rim + .02, .46], [rim + .004, .4]].map(([a, b]) => new THREE.Vector2(a, b * w)), [map, bump] = treadTex();
  const T = M(new THREE.LatheGeometry(prof, 64), S.tyre ||= mat(0xffffff, { map, bumpMap: bump, bumpScale: 1.6, roughness: .88 }), 0, 0, 0, g); T.rotation.z = Math.PI / 2; T.name = 'Tyre';
  const bar = M(new THREE.CylinderGeometry(rim, rim * .96, w * .8, 56, 1, true), S.barrel ||= mat(0x1b1d21, { metalness: .7, roughness: .4, side: 2 }), 0, 0, 0, g); bar.rotation.z = -s * Math.PI / 2; const back = M(new THREE.CircleGeometry(rim, 40), S.hole, -s * w * .34, 0, 0, kn); back.rotation.y = Math.PI / 2; back.castShadow = false;
  const f = grp(s * w * .42, 0, 0, g); f.rotation.y = s * Math.PI / 2; M(new THREE.TorusGeometry(rim, .0085, 10, 72), lipM || S.satin, 0, 0, .004, f);
  if (white) { const a = rim + .014, ww = M(grid((u, v) => { const q = u * TAU, r = lerp(a, a + white, v); return [Math.cos(q) * r, Math.sin(q) * r, w * .5 - w * .42 + .006 - .02 * (v - .5) ** 2]; }, 72, 3), S.white ||= mat(0xf3f0e6, { roughness: .6, side: 2 }), 0, 0, 0, f); ww.castShadow = false; }
  if (disc) { // vented, drilled, and gripped by a caliper that stays put while the wheel turns
    const d = grp(s * w * .1, 0, 0, g); d.rotation.y = s * Math.PI / 2; const steel = S.steel ||= mat(0x9a9da1, { metalness: .85, roughness: .34, envMap: S.envMap, side: 2 }); M(new THREE.RingGeometry(disc * .56, disc, 56), steel, 0, 0, .012, d); M(new THREE.CylinderGeometry(disc, disc, .024, 56, 1, true), steel, 0, 0, 0, d).rotation.x = Math.PI / 2; cyl(disc * .56, disc * .5, .05, S.barrel, 0, 0, .01, d, 32).rotation.x = Math.PI / 2;
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, r = disc * lerp(.66, .92, (i * 5 % 9) / 8), o = M(new THREE.CircleGeometry(.0055, 8), S.hole, Math.cos(a) * r, Math.sin(a) * r, .0128, d); o.castShadow = false; }
    const c = grp(s * w * .1, 0, 0, kn), cm = S['cal' + caliper] ||= new THREE.MeshPhysicalMaterial({ color: caliper, roughness: .3, clearcoat: 1, envMap: S.envMap, envMapIntensity: .6 }); c.rotation.y = s * Math.PI / 2; for (let i = -2; i <= 2; i++) { const a = (front ? Math.PI : 0) * (s > 0 ? 1 : 1) + (s > 0 ? 0 : Math.PI) + i * .2, b = rbox(disc * .42, disc * .24, .062, .012, cm, Math.cos(a) * disc * .86, Math.sin(a) * disc * .86, .012, c); b.rotation.z = a; }
    fuse(d); fuse(c);
  }
  face(f, s); fuse(g); return { kn, g };
}

// ---------- small parts every car needs ----------
const plateTex = () => _plate ||= tex(768, 168, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b4b9c2'); g.addColorStop(.25, '#fafbfa'); g.addColorStop(1, '#d5d9dc'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#111821'; c.lineWidth = 5; c.beginPath(); c.roundRect(5, 5, w - 10, h - 10, 12); c.stroke(); c.fillStyle = '#b3202a'; c.font = '700 23px Arial'; c.textAlign = 'center'; c.fillText('ARKANSAS  ·  THE NUGGET STATE', w / 2, 32); c.font = '900 122px Arial'; for (const [d, k] of [[3, '#fff'], [-2, '#8a8e95'], [0, '#101620']]) { c.fillStyle = k; c.fillText('ZEK 10T', w / 2, 146 + d); } });
export function plate(p, S, y, z, back = false, x = 0) { const g = grp(x, y, z, p); if (back) g.rotation.y = Math.PI; rbox(.53, .13, .018, .006, S.black, 0, 0, -.006, g); const t = plateTex(), f = plane(.505, .11, S.enamel ||= mat(0xffffff, { map: t, roughness: .4, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 }), 0, 0, .0045, g); f.castShadow = false; for (const s of [-1, 1]) cyl(.005, .005, .004, S.satin, s * .215, .037, .006, g, 6).rotation.x = Math.PI / 2; return g; }
export function groundShadow(p, w, l, zs, x) { const W = w + 1.1, Lg = l + 1.15, t = tex(256, 512, (c, a, b) => { c.fillStyle = '#000'; c.filter = 'blur(18px)'; const ix = a * .55 / W, iz = b * .55 / Lg; c.beginPath(); c.roundRect(ix, iz, a - ix * 2, b - iz * 2, 34); c.fill(); for (const s of [-1, 1]) for (const z of zs) { const X = a * (.5 + s * x / W), Y = b * (.5 + z / Lg); c.filter = 'blur(8px)'; c.beginPath(); c.ellipse(X, Y, 19, 27, 0, 0, TAU); c.fill(); c.filter = 'blur(2px)'; c.beginPath(); c.ellipse(X, Y, 12, 9, 0, 0, TAU); c.fill(); } }); const o = plane(W, Lg, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .89, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 0, .006, 0, p); o.rotation.x = -Math.PI / 2; o.castShadow = o.receiveShadow = false; o.renderOrder = 1; return o; }
export const flat = (p, m, pts, z, back = false) => { const S = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), o = M(new THREE.ShapeGeometry(S), m, 0, 0, z, p); o.castShadow = false; if (back) m.side = 2; return o; };
export const slab = (p, m, pts, depth, bevel = .004) => M(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }), m, 0, 0, 0, p);

// ---------- putting it on ----------
// Finish a shell: collect the wheels, make them turn, and weld the loose parts together.
export function assemble(g, { wheels, paint, lamps, tails, R, ...rest }) {
  g.wheels = wheels.map(w => w.g); g.knuckles = wheels.filter(w => w.kn.position.z > 0).map(w => w.kn); Object.assign(g, { paint, lamps, tails, ...rest });
  g.steer = a => { for (const k of g.knuckles) k.rotation.y = a; }; const rad = wheels.map(w => w.kn.position.y), rest0 = wheels.map(w => w.kn.position.clone()), q = new THREE.Quaternion(), h = new THREE.Quaternion(), up = V(0, 1, 0), v = V(), sh = g.shade, flat0 = sh.quaternion.clone(), sp = sh.position.clone(); let turn = 0; const st = g.steer; g.steer = a => { turn = a; st(a); };
  g.roll = (d, body) => { // the shell leans, the wheels and the shadow stay flat on the road
    if (body) q.copy(body.quaternion).invert().multiply(h.setFromAxisAngle(up, body.rotation.y)); else q.identity();
    wheels.forEach((w, i) => { w.g.rotation.x += d / rad[i]; w.kn.position.copy(v.copy(rest0[i]).applyQuaternion(q)); w.kn.quaternion.copy(q); if (rest0[i].z > 0) w.kn.rotateY(turn); }); sh.position.copy(v.copy(sp).applyQuaternion(q)); sh.quaternion.copy(q).multiply(flat0);
  };
  const keep = [...wheels.map(w => w.kn), ...(rest.keep || [])]; fuse(g, keep); return g;
}
// Zek's Volvo does the driving whatever he picked: same seats, wheel and dash. The shell goes over it and comes off when the camera climbs inside.
export function wear(car, shell) {
  const hub = tex(256, 256, c => { const q = c.createLinearGradient(0, 0, 110, 256); q.addColorStop(0, '#667583'); q.addColorStop(.56, '#16202b'); q.addColorStop(1, '#0b1117'); c.fillStyle = q; c.fillRect(0, 0, 256, 256); c.fillStyle = '#e8ebef'; c.font = '900 66px Arial'; c.textAlign = 'center'; c.fillText('Z E K', 128, 151); }); M(new THREE.CircleGeometry(.0384, 40), new THREE.MeshBasicMaterial({ map: hub, toneMapped: false }), 0, 0, .0392, car.wheelIn).castShadow = false; // his own badge on the wheel
  const own = [], cabin = new Set(), was = car.paint.color.getHex(); car.cabin.traverse(o => cabin.add(o)); car.traverse(o => { if (o.isMesh) own.push(o); });
  const seen = new Set(); for (const o of own) for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); if (!m.color) continue; const h = m.color.getHex(); if (h === was) m.color.copy(shell.paint.color); else if (shell.hide && cabin.has(o)) { if (h === 0xd4bb96) m.color.set(shell.hide[0]); else if (h === 0xbba284) m.color.set(shell.hide[1]); } }
  car.add(shell); Object.assign(car, { shell, crew: [], lamps: shell.lamps, tails: shell.tails, paint: shell.paint });
  const { steer, roll, setBrake } = car; car.steer = a => { steer(a); shell.steer(a); }; car.roll = d => { roll(d); shell.roll(d, car); }; if (setBrake) car.setBrake = v => { setBrake(v); shell.tails.emissiveIntensity = 1.5 + v * 3.6; };
  car.look = inside => { for (const o of own) o.layers.mask = inside ? 1 : 0; shell.visible = !inside; for (const c of car.crew) { const h = c.userData.home ||= c.position.clone(); c.position.copy(h); if (!inside && shell.seat) c.position.add(shell.seat); c.traverse(o => { o.layers.mask = inside || shell.seat ? 1 : 0; }); } };
  car.look(false); return car;
}
