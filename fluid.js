// Liquids: a wave-equation surface, a ballistic pouring stream, and drinks that stay level and slosh in a moving glass.
import { THREE, V, TAU, clamp, lerp, rand } from './core.js';
import * as K from './models.js';

// ---------- a round pool with real waves ----------
export function pool(parent, { r0, r1, H, color = 0x1583d8, deep = 0x0a4f98 }) {
  const N = 44, a = new Float32Array(N * N), b = new Float32Array(N * N), mask = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) mask[j * N + i] = Math.hypot(i / (N - 1) * 2 - 1, j / (N - 1) * 2 - 1) < .97 ? 1 : 0;
  const S = 56, RG = 16, g = new THREE.BufferGeometry(), n = 1 + S * RG + S * 2, P = new Float32Array(n * 3), C = new Float32Array(n * 3), ix = []; for (let s = 0; s < S; s++) { const q = (s + 1) % S; ix.push(0, 1 + q, 1 + s); for (let r = 0; r < RG - 1; r++) { const o = 1 + r * S, p = o + S; ix.push(o + s, o + q, p + s, o + q, p + q, p + s); } const t = 1 + RG * S, u = t + S; ix.push(t + s, t + q, u + s, t + q, u + q, u + s); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(ix);
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: .86, roughness: .09, metalness: 0, clearcoat: .7, clearcoatRoughness: .04, envMapIntensity: 1.15, side: 2 }), mesh = K.M(g, m, 0, 0, 0, parent); mesh.castShadow = false; mesh.frustumCulled = false; const c0 = new THREE.Color(color), c1 = new THREE.Color(deep), c2 = new THREE.Color(0xe8f8ff);
  const at = (x, z) => { const u = clamp((x + 1) / 2 * (N - 1), 0, N - 1.001), v = clamp((z + 1) / 2 * (N - 1), 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * N + i; return lerp(lerp(a[k], a[k + 1], fu), lerp(a[k + N], a[k + N + 1], fu), fv); };
  let acc = 0; const o = { mesh, level: 0, get y() { return o.level * H; }, get r() { return lerp(r0, r1, o.level); } };
  o.drop = (x, z, amp, rad = .16) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (!mask[k]) continue; const d = Math.hypot(i / (N - 1) * 2 - 1 - x, j / (N - 1) * 2 - 1 - z) / rad; if (d < 1) a[k] += amp * (Math.cos(d * Math.PI) + 1) * .5; } };
  o.height = (x, z) => o.y + at(x / o.r, z / o.r);
  o.update = dt => {
    acc += Math.min(dt, .05); while (acc >= 1 / 120) { acc -= 1 / 120; let sum = 0, cnt = 0; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (!mask[k]) continue; const h = a[k], l = mask[k - 1] ? a[k - 1] : h, r = mask[k + 1] ? a[k + 1] : h, u = mask[k - N] ? a[k - N] : h, d = mask[k + N] ? a[k + N] : h; b[k] = (b[k] + (l + r + u + d - 4 * h) * .2) * .991; } for (let k = 0; k < N * N; k++) if (mask[k]) { a[k] = clamp(a[k] + b[k], -.09, .09); sum += a[k]; cnt++; } sum /= cnt; for (let k = 0; k < N * N; k++) if (mask[k]) a[k] -= sum; }
    mesh.visible = o.level > .004; if (!mesh.visible) return; const y = o.y, R = o.r - .004; let q = 0; const put = (i, x, h, z, c, k) => { P[i * 3] = x; P[i * 3 + 1] = h; P[i * 3 + 2] = z; C[i * 3] = lerp(c.r, c2.r, k); C[i * 3 + 1] = lerp(c.g, c2.g, k); C[i * 3 + 2] = lerp(c.b, c2.b, k); }, W = h => clamp(h * 26 - .12, 0, .85);
    const h0 = at(0, 0); put(q++, 0, y + h0, 0, c0, W(h0)); for (let r = 0; r < RG; r++) { const k = (r + 1) / RG; for (let s = 0; s < S; s++) { const t = s / S * TAU, x = Math.sin(t) * k, z = Math.cos(t) * k, h = at(x * .95, z * .95); put(q++, x * R, Math.max(.004, y + h), z * R, c0, W(h)); } } for (let s = 0; s < S; s++) { const t = s / S * TAU, x = Math.sin(t), z = Math.cos(t); put(q++, x * R, Math.max(.004, y + at(x * .95, z * .95)), z * R, c0, 0); } for (let s = 0; s < S; s++) { const t = s / S * TAU; put(q++, Math.sin(t) * (r0 - .004), .002, Math.cos(t) * (r0 - .004), c1, 0); }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals();
  }; return o;
}

// ---------- the stream ----------
// Each bit of water remembers how hard the jug was pouring when it left, so the stream starts with a head, thins as it speeds up, and ends with a tail.
export function stream(scene, { r = .05, color = 0x9fdcff, opacity = .72, G = 9.8 } = {}) {
  const SEG = 34, RAD = 12, g = new THREE.CylinderGeometry(1, 1, 1, RAD, SEG, true), P = g.attributes.position, m = new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: .03, clearcoat: 1, envMapIntensity: 2.6, side: 2, depthWrite: false }), mesh = K.M(g, m, 0, 0, 0, scene); mesh.frustumCulled = false; mesh.castShadow = false; mesh.renderOrder = 3; const past = []; let T = 0;
  const o = { mesh, hit: 0, end: V() }; o.update = (dt, from, vel, flow, yEnd) => {
    T += dt; past.unshift([T, flow]); while (past.length > 2 && T - past[past.length - 1][0] > 1.2) past.pop(); const fl = t => { const w = T - t; for (let i = 0; i < past.length - 1; i++) if (past[i + 1][0] <= w) { const [a, x] = past[i + 1], [b, y] = past[i]; return lerp(x, y, clamp((w - a) / Math.max(1e-5, b - a), 0, 1)); } return past.length ? past[past.length - 1][1] : 0; };
    const drop = Math.max(.01, from.y - yEnd), tf = (vel.y + Math.sqrt(vel.y * vel.y + 2 * G * drop)) / G; o.hit = fl(tf); let any = 0;
    for (let j = 0; j <= SEG; j++) { const t = j / SEG * tf, x = from.x + vel.x * t, y = from.y + vel.y * t - G * t * t / 2, z = from.z + vel.z * t, f = fl(t), sp = Math.hypot(vel.x, vel.y - G * t, vel.z), s0 = Math.hypot(vel.x, vel.y, vel.z) + .35; const rr = f < .03 ? 0 : r * Math.sqrt(f * s0 / (sp + .35)) * (1 + .13 * Math.sin(j * 1.15 - T * 34) * (j / SEG)); any = Math.max(any, rr); const nx = vel.y - G * t, l = Math.hypot(nx, vel.x) || 1, ax = -nx / l, ay = vel.x / l; for (let i = 0; i <= RAD; i++) { const a = i / RAD * TAU, c = Math.cos(a) * rr * (1 + .1 * Math.sin(a * 2 + j * .5 + T * 9)), s = Math.sin(a) * rr; P.setXYZ(j * (RAD + 1) + i, x + ax * c, y + ay * c, z + s); } if (j === SEG) o.end.set(x, y, z); }
    mesh.visible = any > .001; P.needsUpdate = true; g.computeVertexNormals();
  }; return o;
}

// ---------- a drink in a glass ----------
// Solid of revolution, cut by a world-level plane in the shader. Seen through the cut, back faces are painted as the liquid's surface, so it is always level.
export function drink(parent, prof, { color, top, foam = 0, foamCol = 0xfffaf0, opacity = .9 }) {
  const H = prof[prof.length - 1][1], rT = prof[prof.length - 1][0], U = { uH: { value: 0 }, uS: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2() }, uF: { value: foam }, uT: { value: 0 }, uTop: { value: new THREE.Color(top) }, uFoam: { value: new THREE.Color(foamCol) } };
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .12, transparent: opacity < 1, opacity, clearcoat: .6, envMapIntensity: 1.5, side: 2 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform float uH,uF,uT;uniform vec2 uS,uC;uniform vec3 uTop,uFoam;float hsh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat lv=uH+dot(uS,vWp.xz-uC)+sin((vWp.x+vWp.z)*46.+uT*7.)*.0016;if(vWp.y>lv)discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat fo=uF>.001?smoothstep(lv-uF-.012,lv-uF+.006,vWp.y+(hsh(floor(vWp.xz*150.))-.5)*.02):0.;if(!gl_FrontFacing){diffuseColor=vec4(uF>.001?uFoam*(.9+.1*hsh(floor(vWp.xy*210.))):uTop,1.);}else{diffuseColor.rgb=mix(diffuseColor.rgb*(.72+.5*smoothstep(lv-.28,lv,vWp.y)),uFoam,fo);diffuseColor.a=mix(diffuseColor.a,1.,fo);vec2 bp=vec2(vWp.x*90.,vWp.y*70.-uT*9.);float bb=hsh(floor(bp));diffuseColor.rgb+=step(.975,bb)*(1.-fo)*step(.0015,uF)*.35*smoothstep(.5,.2,length(fract(bp)-.5));}')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=normalize((viewMatrix*vec4(-uS.x,1.,-uS.y,0.)).xyz);');
  }; m.customProgramCacheKey = () => 'drink';
  const mesh = K.M(new THREE.LatheGeometry([[.0005, prof[0][1]], ...prof, [.0005, H]].map(q => new THREE.Vector2(...q)), 40), m, 0, 0, 0, parent); mesh.castShadow = false; const c = V(), ax = V(), up = V(0, 1, 0), e = V(), last = V(), vel = V(), ov = V(), s = new THREE.Vector2(), sv = new THREE.Vector2(); let init = false;
  const o = { mesh, f: 0, foam, spill: false, lip: V(), kick: (x, z) => { sv.x += x; sv.y += z; } };
  o.update = dt => { // the glass's own acceleration tips the surface; it swings back like a pendulum
    mesh.updateWorldMatrix(true, false); mesh.localToWorld(c.set(0, o.f * H, 0)); const y0 = c.y; mesh.localToWorld(e.set(0, H, 0)); ax.copy(e).sub(mesh.localToWorld(ov.set(0, 0, 0))); const sc = ax.length() / H; ax.normalize(); const d = up.dot(ax), k = Math.sqrt(Math.max(0, 1 - d * d)); o.lip.copy(e); if (k > .02) o.lip.addScaledVector(up.clone().addScaledVector(ax, -d), -rT * sc / k);
    if (!init) { last.copy(c); init = true; } if (dt > 0) { const vx = (c.x - last.x) / dt, vz = (c.z - last.z) / dt, aX = clamp((vx - vel.x) / dt, -30, 30), aZ = clamp((vz - vel.z) / dt, -30, 30); vel.set(vx, 0, vz); last.copy(c); sv.x += (-(s.x) * 190 - aX * 9 - sv.x * 3.4) * dt; sv.y += (-(s.y) * 190 - aZ * 9 - sv.y * 3.4) * dt; s.x = clamp(s.x + sv.x * dt, -.55, .55); s.y = clamp(s.y + sv.y * dt, -.55, .55); }
    o.spill = y0 > o.lip.y + .001; U.uH.value = Math.min(y0, o.lip.y - .001); U.uC.value.set(c.x, c.z); U.uS.value.copy(s); U.uF.value = o.foam; U.uT.value += dt; mesh.visible = o.f > .004;
  }; return o;
}

// ---------- vessels ----------
export function pitcher() { // glass jug; the lip is at local (-.19, .3)
  const g = K.grp(), gl = new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, transparent: true, opacity: .26, roughness: .03, clearcoat: 1, envMapIntensity: 2.2, side: 2, depthWrite: false }), P = [[.001, 0], [.13, .0], [.165, .05], [.175, .14], [.145, .28], [.135, .34], [.155, .42]]; const b = K.M(new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), 40), gl, 0, 0, 0, g), p = b.geometry.attributes.position; b.castShadow = false; b.renderOrder = 4;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), k = Math.max(0, (y - .3) / .12) * Math.max(0, -x / .155) ** 6; p.setX(i, x - k * .06); p.setY(i, y + k * .012); p.setZ(i, z * (1 - k * .3)); } b.geometry.computeVertexNormals(); const hd = K.tube([[.14, .37, 0], [.25, .36, 0], [.285, .24, 0], [.24, .12, 0], [.165, .09, 0]], .02, gl, g, false, 30); hd.castShadow = false; hd.renderOrder = 4;
  g.water = drink(g, [[.12, .008], [.155, .05], [.165, .14], [.136, .28], [.128, .36]], { color: 0x4fb4ee, top: 0x9fdcff, opacity: .72 }); g.lip = V(-.205, .425, 0); return g;
}
export function mug() { // frosted pint with a handle on +x; origin at the base
  const g = K.grp(), gl = new THREE.MeshPhysicalMaterial({ color: 0xbfd6e2, transparent: true, opacity: .1, roughness: .1, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.1, side: 2, depthWrite: false }), H = .34, R = .125;
  const b = K.M(new THREE.LatheGeometry([[R * .96, .001], [R, .02], [R, H], [R - .012, H + .004], [R - .014, H - .01], [R - .016, .035]].map(q => new THREE.Vector2(...q)), 40), gl, 0, 0, 0, g); b.castShadow = false; b.renderOrder = 4; const h = K.tube([[R - .01, .28, 0], [R + .085, .275, 0], [R + .1, .17, 0], [R + .08, .075, 0], [R - .01, .07, 0]], .02, gl, g, false, 30); h.castShadow = false; h.renderOrder = 4;
  g.beer = drink(g, [[R - .019, .034], [R - .017, H - .006]], { color: 0xe88a04, top: 0xffb52e, foam: .055, opacity: .97 }); g.H = H; g.R = R; g.grip = V(R + .075, .17, 0); return g;
}
export const crown = (FX, p, k = 1, color = 0xbfeaff) => { FX.emit(p, { n: Math.ceil(5 * k), color, speed: .75 * k, up: 1.15 * k, life: .42, size: .04, g: 8, glow: false, alpha: .85, spread: .025, grow: .8, drag: .2 }); };
