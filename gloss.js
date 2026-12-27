// Car-showroom rendering: screen space reflections + ambient occlusion, soft PCSS shadows, flake and orange-peel maps.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const COMMON = `
varying vec2 u; uniform sampler2D tDepth; uniform mat4 P, PI, VM; uniform vec2 px;
float vz(vec2 q){ return -P[3][2]/(texture2D(tDepth,q).r*2.-1.+P[2][2]); }
vec3 vp(vec2 q){ float z=vz(q); return vec3(-z*(q*2.-1.)/vec2(P[0][0],P[1][1]),z); }`;
// Half resolution: rgb = reflected colour, a = occlusion (whole part) + reflection weight (fraction)
const TRACE = `${COMMON}
uniform sampler2D tColor; uniform float floorY, strength, jit; uniform mat4 CW;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  float d0=texture2D(tDepth,u).r; if(d0>=.99999){ gl_FragColor=vec4(0.,0.,0.,64.); return; }
  vec3 p=vp(u); vec2 h=px;
  vec3 r1=vp(u+vec2(h.x,0.))-p, l1=p-vp(u-vec2(h.x,0.)), t1=vp(u+vec2(0.,h.y))-p, b1=p-vp(u-vec2(0.,h.y));
  vec3 n=normalize(cross(abs(r1.z)<abs(l1.z)?r1:l1, abs(t1.z)<abs(b1.z)?t1:b1));
  float noise=ign(gl_FragCoord.xy), ao=0., R=.42, sr=clamp(R*P[1][1]*.5/-p.z,.004,.22);
  for(int i=0;i<AO_N;i++){ float k=(float(i)+.5)/float(AO_N), a=(float(i)+noise)*2.39996; vec2 o=vec2(cos(a)*P[0][0]/P[1][1],sin(a))*sqrt(k)*sr; vec3 v=vp(u+o)-p; float vv=dot(v,v), vn=dot(v,n); float f=max(0.,R*R-vv)/(R*R); ao+=f*f*max(0.,(vn-.012-.002*-p.z)/(sqrt(vv)+.02)); }
  ao=clamp(1.-ao*2.1/float(AO_N),0.,1.);
  vec3 col=vec3(0.); float w=0.; vec3 wp=(CW*vec4(p,1.)).xyz, wn=mat3(CW)*n;
  if(wn.y>.9&&abs(wp.y-floorY)<.05&&-p.z<40.){
    vec3 V=normalize(p), up=normalize((VM*vec4(0.,1.,0.,0.)).xyz), rd=reflect(V,up); float t=.02, dt=.05, hit=-1.;
    t+=dt*noise;
    for(int i=0;i<SSR_N;i++){ vec3 q=p+rd*t; vec4 c=P*vec4(q,1.); if(c.w<=0.) break; vec2 s=c.xy/c.w*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) break; float z=vz(s), df=z-q.z; if(df>0.&&df<.12+dt*1.6){ float a=t-dt,b=t; for(int j=0;j<5;j++){ float m=(a+b)*.5; vec3 qm=p+rd*m; vec4 cm=P*vec4(qm,1.); vec2 sm=cm.xy/cm.w*.5+.5; if(vz(sm)>qm.z) b=m; else a=m; } hit=b; break; } dt*=1.13; t+=dt; }
    if(hit>0.){ vec4 c=P*vec4(p+rd*hit,1.); vec2 s=c.xy/c.w*.5+.5; vec2 e=smoothstep(vec2(0.),vec2(.1),s)*smoothstep(vec2(0.),vec2(.1),1.-s); float F=.04+.96*pow(1.-max(dot(-V,up),0.),5.);
      vec2 bl=px*(1.+hit*5.)*2.; col=(texture2D(tColor,s).rgb*2.+texture2D(tColor,s+bl*vec2(1.,.4)).rgb+texture2D(tColor,s-bl*vec2(1.,.4)).rgb+texture2D(tColor,s+bl*vec2(-.4,1.)).rgb+texture2D(tColor,s-bl*vec2(-.4,1.)).rgb)/6.;
      col=min(col,vec3(2.5)); w=e.x*e.y*clamp(strength*(.35+F),0.,.9)*exp(-hit*.32); }
  }
  gl_FragColor=vec4(col,floor(ao*64.)+min(w,.98));
}`;
const JOIN = `${COMMON}
uniform sampler2D tColor, tFx; uniform vec2 hp; uniform float ao; uniform bool on;
void main(){
  vec4 c=texture2D(tColor,u); float d=texture2D(tDepth,u).r; if(d>=.99999){ gl_FragColor=c; return; }
  float z=-P[3][2]/(d*2.-1.+P[2][2]), kz=9./(1.+.3*-z), sw=0., A=0., W=0., H=0.; vec3 R=vec3(0.); vec2 b=(floor(u/hp-.5)-1.+.5)*hp;
  for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 q=b+vec2(float(x),float(y))*hp; vec4 f=texture2D(tFx,q); float k=exp(-abs(vz(q)-z)*kz)+1e-4, w=fract(f.a); A+=floor(f.a)/64.*k; R+=f.rgb*w*k; W+=w*k; H+=step(.02,w)*k; sw+=k; }
  A=mix(1.,A/sw,ao); H=smoothstep(.25,.7,H/sw); W*=H/sw; R*=H/sw; /* lone hits are noise */ float l=dot(c.rgb,vec3(.3,.6,.1)); A=mix(A,1.,smoothstep(.8,2.,l));
  gl_FragColor=vec4(c.rgb*A*(1.-W)+R,c.a);
}`;

export class GlossPass extends Pass {
  constructor(cam, phone) {
    super(); this.cam = cam; this.enabled = false; this.scale = phone ? .4 : .5;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    const base = () => ({ tDepth: { value: null }, tColor: { value: null }, P: { value: cam.projectionMatrix }, PI: { value: cam.projectionMatrixInverse }, VM: { value: cam.matrixWorldInverse }, CW: { value: cam.matrixWorld }, px: { value: new THREE.Vector2() } });
    const mk = (fs, extra, defines) => new THREE.ShaderMaterial({ uniforms: { ...base(), ...extra }, vertexShader: VS, fragmentShader: fs, defines, depthTest: false, depthWrite: false, toneMapped: false });
    this.trace = mk(TRACE, { floorY: { value: 0 }, strength: { value: .5 } }, { AO_N: phone ? 8 : 11, SSR_N: phone ? 20 : 27 });
    this.join = mk(JOIN, { tFx: { value: this.rt.texture }, hp: { value: new THREE.Vector2() }, ao: { value: 1 } }, {});
    this.quad = new FullScreenQuad(this.trace);
  }
  set({ floorY = 0, reflect = .5, ao = 1 }) { this.trace.uniforms.floorY.value = floorY; this.trace.uniforms.strength.value = reflect; this.join.uniforms.ao.value = ao; }
  setSize(w, h) { this.trace.uniforms.px.value.set(1 / w, 1 / h); this.join.uniforms.px.value.set(1 / w, 1 / h); const a = Math.max(1, Math.round(w * this.scale)), b = Math.max(1, Math.round(h * this.scale)); this.rt.setSize(a, b); this.join.uniforms.hp.value.set(1 / a, 1 / b); }
  render(r, write, read) {
    for (const m of [this.trace, this.join]) { m.uniforms.tDepth.value = read.depthTexture; m.uniforms.tColor.value = read.texture; }
    this.quad.material = this.trace; r.setRenderTarget(this.rt); this.quad.render(r);
    this.quad.material = this.join; r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r);
  }
}

// Percentage-closer soft shadows: crisp where things touch the ground, softer the further away the caster is.
export const softShadow = (mat, size = .02) => {
  mat.onBeforeCompile = sh => {
    const src = THREE.ShaderChunk.shadowmap_pars_fragment, at = src.indexOf('float getShadow('); if (at < 0) return;
    const pcss = `float pcss(sampler2D m, vec3 c){ float n=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0., k=0.;
for(int i=0;i<10;i++){ float a=float(i)*2.39996+n; vec2 o=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/10.)*${size.toFixed(4)}; float z=unpackRGBAToDepth(texture2D(m,c.xy+o)); if(z<c.z){ s+=z; k++; } } if(k<.5) return 1.;
float w=clamp((c.z-s/k)*${(size * 26).toFixed(4)},.0009,${size.toFixed(4)}), l=0.; for(int i=0;i<18;i++){ float a=float(i)*2.39996+n; l+=step(c.z,unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/18.)*w))); } return l/18.; }
`;
    const end = src.indexOf('{', at), sig = src.slice(at, end + 1), arg = n => (sig.match(new RegExp(`(\\w*${n}\\w*)\\s*[,)]`, 'i')) || [])[1];
    const map = arg('shadowMap'), co = arg('shadowCoord'), bias = arg('shadowBias'); if (!map || !co || !bias) return;
    const out = `${src.slice(0, at)}${pcss}${sig} vec3 pc=${co}.xyz/${co}.w; pc.z+=${bias}; if(pc.x<=0.||pc.x>=1.||pc.y<=0.||pc.y>=1.||pc.z>1.) return 1.; return pcss(${map},pc);${src.slice(end + 1)}`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', () => out);
  }; return mat;
};

// One tiling map: RG = metallic flake tilt (each flake is a tiny flat mirror), BA = orange peel (soft ripples in the clearcoat).
let maps; export const paintMap = () => {
  if (maps) return maps; const N = 512, d = new Uint8Array(N * N * 4), G = 128, cell = N / G, fx = [], hs = new Float32Array(N * N);
  for (let i = 0; i < G * G; i++) { const a = Math.random() * 6.2832, t = Math.random() ** 2; fx.push([Math.random(), Math.random(), Math.cos(a) * t, Math.sin(a) * t]); }
  const waves = []; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.2832, f = 9 + Math.random() * 13; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), Math.random() * 6.2832]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let h = 0; for (const [a, b, p] of waves) h += Math.sin((a * x + b * y) / N * 6.2832 + p); hs[y * N + x] = h; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell); let m = 9, b = fx[0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const f = fx[((cy + j + G) % G) * G + (cx + i + G) % G], q = Math.hypot(cx + i + f[0] - x / cell, cy + j + f[1] - y / cell); if (q < m) { m = q; b = f; } }
    const o = (y * N + x) * 4, gx = hs[y * N + (x + 1) % N] - hs[y * N + (x + N - 1) % N], gy = hs[((y + 1) % N) * N + x] - hs[((y + N - 1) % N) * N + x];
    d[o] = 127.5 + b[2] * 127; d[o + 1] = 127.5 + b[3] * 127; d[o + 2] = Math.max(0, Math.min(255, 127.5 + gx * 26)); d[o + 3] = Math.max(0, Math.min(255, 127.5 + gy * 26));
  }
  maps = new THREE.DataTexture(d, N, N); maps.wrapS = maps.wrapT = THREE.RepeatWrapping; maps.generateMipmaps = true; maps.minFilter = THREE.LinearMipmapLinearFilter; maps.magFilter = THREE.LinearFilter; maps.anisotropy = 8; maps.needsUpdate = true; return maps;
};
