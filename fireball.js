// Rolling fireballs. Every puff is one camera-facing card whose shader boils a noise picture from white heat, through
// orange, down to black smoke. All of them live in a single mesh and are sorted far to near each frame.
import { THREE, V, TAU, rand, clamp, cam } from './core.js';

let NOISE = null;
function noise() { // tileable cloud noise, two channels
  if (NOISE) return NOISE; const N = 128, d = new Uint8Array(N * N * 4), oct = [4, 8, 16, 32].map(n => [n, [...Array(n * n * 2)].map(() => Math.random())]), s = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 2; c++) { let v = 0, a = .5; for (const [n, G] of oct) { const u = x / N * n, w = y / N * n, i = u | 0, j = w | 0, fx = s(u - i), fy = s(w - j), g = (p, q) => G[((q % n) * n + p % n) * 2 + c]; v += a * ((g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy); a *= .55; } d[(y * N + x) * 4 + c] = clamp(v / 1.03, 0, 1) * 255; d[(y * N + x) * 4 + 3] = 255; }
  NOISE = new THREE.DataTexture(d, N, N); NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping; NOISE.magFilter = THREE.LinearFilter; NOISE.minFilter = THREE.LinearMipmapLinearFilter; NOISE.generateMipmaps = true; NOISE.needsUpdate = true; return NOISE;
}

export function makeFire(s, max = 190) {
  const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(max * 4), B = new Float32Array(max * 4), at = [A, B].map(a => { const q = new THREE.InstancedBufferAttribute(a, 4); q.setUsage(THREE.DynamicDrawUsage); return q; });
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', at[0]); g.setAttribute('aT', at[1]);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: 2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { N: { value: noise() } },
    vertexShader: `attribute vec4 aP;attribute vec4 aT;varying vec2 u;varying vec4 t;varying float h;void main(){u=position.xy;t=aT;float a=aT.y*6.283;vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*u;vec4 c=viewMatrix*vec4(aP.xyz,1.);c.xy+=u*aP.w;h=(inverse(viewMatrix)*c).y;u=r;gl_Position=projectionMatrix*c;}`,
    // t: age 0..1, seed, heat, strength
    fragmentShader: `uniform sampler2D N;varying vec2 u;varying vec4 t;varying float h;
void main(){float r=length(u);if(r>1.)discard;vec2 o=vec2(t.y*7.3,t.y*3.1);float a=t.x;
vec2 w=texture2D(N,u*.21+o+a*.13).rg-.5;float n=texture2D(N,u*.34+o.yx+w*.42-a*.2).r;float f=texture2D(N,u*.8+w*.7+o*1.7+a*.31).g;
float d=1.-r*r*.92+(n-.5)*1.5+(f-.5)*.5-.32-a*.28;float al=smoothstep(.02,.42,d)*t.w*smoothstep(1.,.86,r);al*=smoothstep(0.,.05,a)*(1.-smoothstep(.62,1.,a))*smoothstep(-.05,.9,h);if(al<.004)discard;
float q=t.z*(1.25-a*2.15)+d*.55+(f-.5)*1.2+(n-.5)*.7-.42;
vec3 c=mix(vec3(.028,.024,.022),vec3(.17,.145,.125),clamp(f*.9+d*.35-.25,0.,1.));
c+=vec3(1.15,.11,.01)*smoothstep(.0,.45,q)+vec3(.85,.42,.03)*smoothstep(.36,.95,q)+vec3(.6,.75,.35)*smoothstep(1.,1.75,q);
gl_FragColor=vec4(c*al,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; s.add(mesh); g.instanceCount = 0;
  const P = [], T = [], f = V();
  const puff = (p, v, size, grow, life, heat = 1, { al = 1, drag = 2.4, lift = 2, wait = 0 } = {}) => { if (P.length >= max) P.splice(0, 1); P.push({ x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, size, grow, life, heat, al, drag, lift, t: -wait, seed: Math.random() }); };
  const F = {
    puff, live: () => P.length,
    // k 1 is a tank shell; everything scales with it
    blast(p, k = 1) {
      const near = clamp((p.distanceTo(cam.position) - 4) / 26, .3, 1), al = .55 + near * .45, z = k * near, q = V(), v = V();
      for (let i = 0; i < 15; i++) { const a = rand(TAU), e = rand(-.15, 1), c = Math.sqrt(Math.max(0, 1 - e * e)), u = rand(9, 21) * z; v.set(Math.cos(a) * c * u, e * u * .85 + 2, Math.sin(a) * c * u); q.copy(p).addScaledVector(v, .02); puff(q, v, rand(1.2, 2) * z, rand(3, 4.6) * z, rand(1, 1.9), 1.12, { al, drag: 3.6, lift: 4.2 * k }); } // the ball
      for (let i = 0; i < 8; i++) { v.set(rand(-1.6, 1.6), rand(9, 17), rand(-1.6, 1.6)).multiplyScalar(z); q.copy(p); q.x += rand(-1, 1) * z; q.z += rand(-1, 1) * z; puff(q, v, rand(1.3, 2) * z, rand(3.6, 5.6) * z, rand(1.9, 3.1), 1, { al, drag: 1.7, lift: 4.5 * k, wait: i * .035 }); } // the column that climbs out of it
      for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rand(.4), u = rand(16, 24) * z; v.set(Math.cos(a) * u, 1, Math.sin(a) * u); q.set(p.x, Math.max(.6, p.y * .4), p.z); puff(q, v, .9 * z, rand(2, 3) * z, rand(.8, 1.3), .62, { al: al * .8, drag: 3.4, lift: .8 }); } // rolling out along the ground
      for (let i = 0; i < 5 + k * 2; i++) { const a = rand(TAU), u = rand(9, 19) * Math.sqrt(k); T.push({ p: p.clone(), v: V(Math.cos(a) * u, rand(11, 21), Math.sin(a) * u), t: 0, k: z, n: 0 }); } // burning lumps, each dragging its own fire
    },
    step(dt) {
      for (let i = T.length - 1; i >= 0; i--) { const q = T[i]; q.t += dt; q.v.y -= 24 * dt; q.p.addScaledVector(q.v, dt); if ((q.n -= dt) <= 0) { q.n = .055; puff(q.p, f.copy(q.v).multiplyScalar(.12), .42 * q.k, 1.1 * q.k, rand(.5, .85), .95, { al: .8, lift: 1 }); } if (q.t > 1.5 || q.p.y < .2) T.splice(i, 1); }
      for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; q.t += dt; if (q.t >= q.life) { P.splice(i, 1); continue; } if (q.t < 0) continue; const e = Math.exp(-q.drag * dt); q.vx *= e; q.vz *= e; q.vy = q.vy * e + q.lift * (1 - e) * 1.2; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
      cam.getWorldDirection(f); const c = cam.position; for (const q of P) q.d = (q.x - c.x) * f.x + (q.y - c.y) * f.y + (q.z - c.z) * f.z; P.sort((a, b) => b.d - a.d);
      let n = 0; for (const q of P) { if (q.t < 0 || q.d < .2) continue; const k = q.t / q.life, o = n * 4; A[o] = q.x; A[o + 1] = q.y; A[o + 2] = q.z; A[o + 3] = q.size + (q.grow - q.size) * (1 - (1 - k) ** 3); B[o] = k; B[o + 1] = q.seed; B[o + 2] = q.heat; B[o + 3] = q.al * clamp((q.d - 7 - A[o + 3] * .5) / 7, 0, 1); n++; }
      g.instanceCount = n; at[0].needsUpdate = at[1].needsUpdate = true;
    },
  }; return F;
}
