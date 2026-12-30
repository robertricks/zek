// Earth -> Arkansas -> mansion -> gaming room -> rage -> Segway + 0DTE calls
import { poeScreen, monitorBattle } from './desk-game.js';
export { poeScreen };
import { deepSky, poolside } from './outdoor-life.js';
import { alarmTrim, ticker, gameShelves, sconces } from "./interiors.js";
import { studio, gardens, runner, rugBorder } from './set-detail.js';
import { THREE, V, G, C, FX, $, TAU, ease, rand, pick, clamp, lerp, damp, newScene, shot, camTo, fly, orbit, onUpdate, tween, wait, fade, cine, hint, say, reveal, ui, minigame, setMoney, fmt, pop, shake, music, sfx, setBloom, clockAlarm, onEnd } from './core.js';
import * as K from './models.js';
import { hoard, ROOMS } from './props.js';
import { orbitISS, holidayWall } from './decor.js';
import { megaComputer } from './mega.js';
import { meetButtons } from './buttons.js';
import { makeLab, meetLissaaa } from './lab.js';
import { makeLampGuy, backflip } from './lampguy.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, sign, lamp, glue, at3 } = K;

const NA = [[-168, 66], [-156, 71], [-130, 70], [-110, 68], [-95, 69], [-86, 67], [-94, 60], [-92, 57], [-82, 55], [-79, 52], [-77, 56], [-78, 62], [-70, 61], [-64, 58], [-57, 53], [-60, 47], [-65, 45], [-70, 43], [-74, 40], [-76, 35], [-81, 31], [-80, 26], [-82, 28], [-84, 30], [-90, 29.4], [-94, 29.6], [-97, 27], [-97, 21], [-91, 18.5], [-87, 21], [-88, 16], [-83, 14], [-83, 9.5], [-78, 8.5], [-83, 8], [-92, 14.5], [-105, 20], [-109, 26], [-113, 31], [-110, 23], [-117, 33], [-124, 40], [-124, 48], [-133, 56], [-150, 60], [-160, 56], [-165, 61]];
const LAND = [NA,
  [[-78, 8], [-72, 12], [-60, 9], [-50, 1], [-35, -6], [-39, -16], [-48, -27], [-57, -37], [-65, -43], [-69, -53], [-74, -50], [-72, -35], [-70, -18], [-81, -5], [-79, 1]],
  [[-17, 15], [-10, 31], [-5, 36], [10, 37], [20, 32], [32, 31], [43, 12], [51, 11], [40, -4], [40, -16], [33, -26], [27, -34], [18, -34], [12, -17], [13, -5], [9, 4], [-8, 4.5]],
  [[-10, 37], [-9, 43], [-1, 45], [-4, 48], [5, 52], [9, 57], [5, 60], [12, 66], [25, 71], [42, 67], [60, 69], [75, 73], [105, 77], [140, 73], [170, 70], [180, 67], [178, 63], [163, 58], [156, 51], [155, 58], [140, 55], [135, 44], [127, 39], [129, 35], [126, 34], [125, 40], [118, 39], [122, 31], [117, 23], [108, 21], [109, 12], [105, 9], [100, 13], [104, 1], [98, 8], [97, 17], [90, 22], [80, 15], [77, 8], [73, 17], [67, 25], [57, 26], [50, 30], [56, 25], [59, 22], [45, 13], [39, 21], [34, 29], [36, 36], [27, 37], [23, 38], [19, 41], [13, 45], [18, 40], [16, 38], [10, 44], [3, 43], [-1, 37]],
  [[114, -22], [122, -17], [131, -12], [137, -12], [140, -17], [143, -11], [153, -26], [150, -37], [140, -38], [130, -32], [115, -34]],
  [[-55, 82], [-20, 81], [-22, 70], [-43, 60], [-53, 67], [-70, 77]], [[-5, 50], [1, 51], [-2, 57], [-6, 58]], [[131, 32], [140, 36], [142, 43], [139, 40]], [[44, -25], [50, -15], [47, -25]], [[96, 5], [105, -5], [103, 0]], [[109, 1], [117, 6], [117, -3], [110, -3]], [[131, -1], [147, -6], [150, -10], [138, -8]], [[167, -45], [178, -38], [173, -42]], [[-85, 22], [-75, 20], [-78, 22]]];
const AR = [[-94.62, 36.5], [-90.15, 36.5], [-90.38, 36], [-89.7, 36], [-89.95, 35.5], [-90.1, 35.1], [-90.3, 35], [-90.6, 34.7], [-90.6, 34.4], [-90.95, 34.1], [-91.15, 33.7], [-91.2, 33.3], [-91.17, 33], [-94.04, 33], [-94.04, 33.55], [-94.48, 33.64], [-94.43, 35.4]];
const LR = [-92.29, 34.75];
const dir = (lon, lat) => { const p = (lon + 180) / 180 * Math.PI, t = (90 - lat) / 180 * Math.PI; return V(-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)); };
function rough(pts, j, sub = 5) { const o = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; for (let k = 0; k < sub; k++) { const t = k / sub; o.push([lerp(a[0], b[0], t) + (k ? rand(-j, j) : 0), lerp(a[1], b[1], t) + (k ? rand(-j, j) : 0)]); } }); return o; }

const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+17.1;a*=.5;}return s;}`;
// Land, coasts, weather and clouds are worked out per pixel from the direction on the globe, so there is no map edge and no pinching at the poles.
function globe(m, frag, extra = '') { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=position;vNw=normalize(mat3(modelMatrix)*normal);'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;varying vec3 vNw;uniform sampler2D uMask;' + NOISE + extra).replace('#include <color_fragment>', '#include <color_fragment>\n' + frag); if (m.userData.mask) sh.uniforms.uMask = { value: m.userData.mask }; m.userData.fix && m.userData.fix(sh); }; return m; }
function earth(s) {
  const g = grp(0, 0, 0, s);
  // red: land, green: desert, blue: shallow water. Drawn three times across so shapes over the date line wrap round.
  const mask = tex(2048, 1024, (c, W, H) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'; const X = l => (l + 180) / 360 * W, Y = l => (90 - l) / 180 * H; c.lineJoin = 'round';
    for (const w of [-W, 0, W]) { for (const p of LAND) { const path = () => { c.beginPath(); p.forEach(q => c.lineTo(X(q[0]) + w, Y(q[1]))); c.closePath(); }; path(); c.fillStyle = '#f00'; c.fill(); for (const [l, a] of [[26, .13], [17, .2], [9, .28]]) { c.strokeStyle = `rgba(0,0,255,${a})`; c.lineWidth = l; c.stroke(); } }
      for (const [x, y, rx, ry, a] of [[8, 23, 30, 11, 1], [28, 23, 12, 10, 1], [47, 23, 13, 10, 1], [58, 31, 10, 6, .8], [70, 27, 6, 5, .7], [62, 42, 14, 6, .7], [103, 42, 14, 6, .85], [84, 40, 9, 4, .9], [133, -25, 14, 8, 1], [22, -23, 7, 6, .75], [-111, 34, 9, 8, .8], [-104, 27, 6, 6, .7], [-70, -23, 3, 9, .8], [-69, -44, 4, 8, .6], [45, 6, 6, 6, .6]]) { c.save(); c.translate(X(x) + w, Y(y)); c.scale(rx / 360 * W, ry / 180 * H); const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(0,255,0,${a})`); q.addColorStop(.6, `rgba(0,255,0,${a * .75})`); q.addColorStop(1, 'rgba(0,255,0,0)'); c.fillStyle = q; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore(); } }
  }); mask.wrapS = THREE.RepeatWrapping; mask.generateMipmaps = false; mask.minFilter = THREE.LinearFilter; mask.colorSpace = THREE.NoColorSpace;
  const land = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }); land.userData.mask = mask; land.userData.fix = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.34,.96,max(eL,eI));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=eE;'); };
  globe(land, `
vec3 d=normalize(vD),wv=vec3(fbm(d*9.),fbm(d*9.+31.),fbm(d*9.+67.))-.48;vec3 q=normalize(d+wv*.05+(vec3(n3(d*70.),n3(d*70.+9.),n3(d*70.+21.))-.5)*.008);
vec2 uvE=vec2(fract(atan(q.z,-q.x)/6.2831853),acos(clamp(-q.y,-1.,1.))/3.14159265);vec4 mk=texture2D(uMask,uvE);
float lat=asin(clamp(d.y,-1.,1.))*57.2958,al=abs(lat),big=fbm(d*4.+3.),fine=fbm(d*24.),tiny=fbm(d*70.);
eL=smoothstep(.42,.56,mk.r);float dry=clamp(mk.g*1.25+(big-.5)*.5,0.,1.);
vec3 forest=mix(vec3(.022,.085,.026),vec3(.06,.15,.035),fine),grass=mix(vec3(.12,.2,.05),vec3(.24,.27,.09),fine),sand=mix(vec3(.5,.34,.17),vec3(.68,.52,.31),fine),taiga=mix(vec3(.04,.09,.045),vec3(.12,.15,.08),fine);
vec3 L=mix(forest,grass,smoothstep(.36,.62,big+al*.004));L=mix(L,taiga,smoothstep(46.,60.,al+(big-.5)*20.));L=mix(L,sand,smoothstep(.3,.75,dry));L*=.72+tiny*.62;L=mix(L,vec3(.3,.26,.2)*(.6+tiny),smoothstep(.62,.74,fbm(d*13.+50.))*.6);
float gl=smoothstep(.945,.965,dot(d,normalize(vec3(-cos(2.4260)*.3090,.9511,sin(2.4260)*.3090)))+(fine-.5)*.02);
eI=max(smoothstep(66.,74.,al+(fine-.5)*13.)*eL,gl*eL);eI=max(eI,smoothstep(-66.,-73.,lat+(fine-.5)*9.));eI=max(eI,smoothstep(79.,84.,lat+(fine-.5)*9.));
vec3 sea=mix(vec3(.006,.035,.105),vec3(.012,.075,.17),big);sea=mix(sea,vec3(.03,.27,.33),smoothstep(.12,.62,mk.b)*.62);
vec3 col=mix(sea,L,eL);col=mix(col,vec3(.86,.91,.95)*(.86+tiny*.22),eI);diffuseColor.rgb=col;
vec3 sunW=normalize(vec3(-40.,18.,40.));float nl=dot(normalize(vNw),sunW),city=smoothstep(.63,.74,fbm(d*42.+7.))*smoothstep(.46,.6,fbm(d*6.+90.))*eL*(1.-eI)*(1.-dry);
eE=vec3(1.,.66,.28)*city*1.5*smoothstep(.08,-.16,nl);vec3 vw=normalize(vViewPosition);float rimE=pow(1.-clamp(dot(normalize(vNormal),vw),0.,1.),3.2);eE+=vec3(.16,.42,.95)*rimE*.75*smoothstep(-.25,.35,nl);`, '\nfloat eL,eI;vec3 eE;');
  g.add(new THREE.Mesh(new THREE.SphereGeometry(10, 128, 96), land));
  // detailed patch of the south, so the zoom holds up
  const L0 = -108, L1 = -78, B0 = 25, B1 = 45; const pX = (l, W) => (l - L0) / (L1 - L0) * W, pY = (l, H) => (B1 - l) / (B1 - B0) * H;
  const pt = tex(2048, 1600, (c, W, H) => {
    c.fillStyle = '#0b5184'; c.fillRect(0, 0, W, H); c.save(); c.beginPath(); rough(NA, .25, 14).forEach(q => c.lineTo(pX(q[0], W), pY(q[1], H))); c.closePath(); c.fillStyle = '#5e8a41'; c.fill(); c.clip();
    for (let i = 0; i < 2600; i++) { const x = rand(W), y = rand(H); c.fillStyle = x < W * .35 ? pick(['rgba(190,160,95,.13)', 'rgba(110,125,60,.13)']) : pick(['rgba(30,85,30,.15)', 'rgba(120,150,70,.13)', 'rgba(40,70,30,.12)']); c.beginPath(); c.ellipse(x, y, rand(8, 60), rand(5, 30), rand(3), 0, TAU); c.fill(); } c.restore();
    c.strokeStyle = '#2d78a8'; c.lineWidth = 6; c.beginPath(); [[-91.5, 45], [-91, 41], [-90.2, 38.6], [-89.3, 37], [-89.7, 35.9], [-90.1, 35.1], [-91.1, 33.7], [-91.2, 32], [-91.5, 31], [-90, 29.4]].forEach(q => c.lineTo(pX(q[0], W), pY(q[1], H))); c.stroke(); c.lineWidth = 4; c.beginPath(); [[-99, 38], [-95.5, 36], [-94.4, 35.4], [-93, 35.2], [-92.3, 34.75], [-91.4, 34], [-91.1, 33.7]].forEach(q => c.lineTo(pX(q[0], W), pY(q[1], H))); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; for (const l of [[[-103, 37], [-94.6, 37], [-94.6, 40.6]], [[-103, 45], [-103, 32], [-106.5, 32]], [[-103, 36.5], [-100, 36.5], [-100, 34.5], [-94.5, 33.7]], [[-90, 36.5], [-78, 36.5]], [[-90.1, 35], [-81, 35]], [[-94.04, 33], [-93.8, 31], [-93.8, 29.7]], [[-91.6, 31], [-85, 31]], [[-88.3, 35], [-88.4, 30.3]], [[-85.5, 35], [-85, 31]], [[-95.8, 40.6], [-91.5, 40.6]], [[-91.2, 33], [-91.6, 31]]]) { c.beginPath(); l.forEach(q => c.lineTo(pX(q[0], W), pY(q[1], H))); c.stroke(); }
    c.beginPath(); AR.forEach(q => c.lineTo(pX(q[0], W), pY(q[1], H))); c.closePath(); c.fillStyle = 'rgba(200,30,50,.62)'; c.fill(); c.strokeStyle = '#ffe27a'; c.lineWidth = 9; c.stroke();
    c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.78)'; c.font = '34px Bungee'; for (const [t, x, y] of [['TEXAS', -98.6, 31.4], ['OKLAHOMA', -97.3, 35.5], ['MISSOURI', -92.5, 38.4], ['TENNESSEE', -86.8, 35.8], ['MISS.', -89.8, 32.7], ['LOUISIANA', -92.6, 31.3], ['KANSAS', -98.4, 38.4], ['ALABAMA', -86.8, 32.8], ['GULF', -90, 27.4]]) c.fillText(t, pX(x, W), pY(y, H));
    c.fillStyle = '#fff'; c.font = '44px Bungee'; c.lineWidth = 9; c.strokeStyle = '#5a0a16'; c.strokeText('ARKANSAS', pX(-92.4, W), pY(35.55, H)); c.fillText('ARKANSAS', pX(-92.4, W), pY(35.55, H));
    c.globalCompositeOperation = 'destination-in'; const m = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .56); m.addColorStop(0, '#fff'); m.addColorStop(1, 'transparent'); c.fillStyle = m; c.fillRect(0, 0, W, H);
  });
  const pi = Math.PI, pg = new THREE.SphereGeometry(10.008, 64, 64, (L0 + 180) / 180 * pi, (L1 - L0) / 180 * pi, (90 - B1) / 180 * pi, (B1 - B0) / 180 * pi);
  g.patch = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: pt, transparent: true, roughness: .75, opacity: 0 })); g.add(g.patch);
  const cl = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, depthWrite: false }); globe(cl, `
vec3 d=normalize(vD);float la=d.y;vec3 w=vec3(fbm(d*3.1),fbm(d*3.1+11.),fbm(d*3.1+23.))-.48;vec3 e=d*vec3(3.4,5.2,3.4)+w*2.6;float f=fbm(e)+.2*(fbm(d*21.+w*4.)-.5);f+=.05*cos(la*17.)-.02;
float a=smoothstep(.49,.71,f);float ndv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);diffuseColor.a*=a*.92*smoothstep(.0,.24,ndv);`);
  g.clouds = new THREE.Mesh(new THREE.SphereGeometry(10.07, 96, 64), cl); g.add(g.clouds);
  // air glow: brightness falls with how far the line of sight passes above the ground
  const at = new THREE.Mesh(new THREE.SphereGeometry(12.6, 64, 48), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 w;void main(){vec3 r=normalize(w-cameraPosition);float t=-dot(cameraPosition,r);vec3 c=cameraPosition+r*t;float h=max(0.,length(c)-9.96);float s=smoothstep(-.35,.6,dot(normalize(c),normalize(vec3(-40.,18.,40.))));float a=(exp(-h*5.5)*1.15+exp(-h*1.7)*.28)*s*smoothstep(2.55,1.4,h);gl_FragColor=vec4(vec3(.22,.52,1.)*a,1.);}' })); s.add(at);
  const pin = grp(0, 0, 0, g); pin.position.copy(dir(...LR).multiplyScalar(10.01)); pin.quaternion.setFromUnitVectors(V(0, 1, 0), dir(...LR)); const pm = glow(0x3dff8b, 2.4); const cone = K.M(new THREE.ConeGeometry(.022, .07, 16), pm, 0, .035, 0, pin); cone.rotation.x = Math.PI; sph(.03, pm, 0, .09, 0, pin); g.pin = pin; pin.visible = false;
  return g;
}
export function stars(s, n = 1800, r = 900) { const p = []; for (let i = 0; i < n; i++) { const v = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(r); p.push(v.x, v.y, v.z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false })); s.add(m); return m; }

export async function titleScene(onChapters) {
  const s = newScene({ bg: 0x03040a, amb: .16, env: .05, sun: 3.4, sunPos: [-40, 18, 40], area: 1 }); stars(s); setBloom(.3, .95);
  deepSky(s);
  const e = earth(s); let spin = 1; e.rotation.y = -1.2; onUpdate(dt => { e.rotation.y += dt * .03 * spin; e.clouds.rotation.y += dt * .006; }); orbitISS(s, { k: .74 }); music('space');
  innerWidth < innerHeight ? shot([0, 3, 34], [0, -16.5, 0], 40) : shot([-8, 3, 33], [-9, 0, 0], 40); fade(0, 1.4); document.body.classList.add('nohud');
  const t = ui(`<h1>ZEK</h1><h2>The Oracle of<br>Little Rock</h2><div class="row"><button class="btn green" id="go">Start the day</button><button class="btn alt" id="ch">Pick a scene</button></div>`, 'title');
  await new Promise(r => { t.querySelector('#go').onclick = () => { sfx.go(); r(); }; t.querySelector('#ch').onclick = () => { sfx.tick(); onChapters(); }; });
  t.remove(); cine(true); spin = 0; music('space');
  const hd = dir(...LR), want = V(0, .42, 1).normalize(); // face Arkansas to camera by yaw
  const a0 = e.rotation.y, yaw = Math.atan2(want.x, want.z) - Math.atan2(hd.x, hd.z); let d = (yaw - a0) % TAU; if (d < -Math.PI) d += TAU; if (d > Math.PI) d -= TAU;
  tween(3.2, k => { e.rotation.y = a0 + d * k; }); const up = V(0, hd.y, Math.hypot(hd.x, hd.z));
  hint('Planet Earth'); await camTo(up.clone().multiplyScalar(29), [0, 0, 0], 38, 3.4);
  hint('Arkansas'); e.pin.visible = true; tween(1.6, k => { e.patch.material.opacity = k; e.clouds.material.opacity = 1 - k * .75; }); sfx.whoosh();
  await camTo(up.clone().multiplyScalar(14.2), up.clone().multiplyScalar(10), 34, 3, ease.inOut); await wait(.7);
  hint('Little Rock'); sfx.whoosh(); C.hand = 0; fade(1, 2.2, '#fff'); await camTo(up.clone().multiplyScalar(10.35), up.clone().multiplyScalar(10), 34, 2.3, ease.in); hint('');
  document.body.classList.remove('nohud');
}

export function outdoors(s, { grass = 0x5a9a48, size = 500 } = {}) { const t = tex(512, 512, (c, W, H) => { c.fillStyle = '#' + grass.toString(16).padStart(6, '0'); c.fillRect(0, 0, W, H); for (let i = 0; i < 5000; i++) { c.fillStyle = pick(['rgba(20,60,10,.17)', 'rgba(200,230,120,.12)', 'rgba(60,110,40,.2)']); c.fillRect(rand(W), rand(H), 2, rand(2, 7)); } }, { repeat: [size / 9, size / 9] }); const f = plane(size, size, mat(0xffffff, { map: t, roughness: 1 }), 0, 0, 0, s); f.rotation.x = -Math.PI / 2; f.castShadow = false; return f; }
export const skyTex = (a, b, c2) => { const t = tex(16, 512, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(.55, b); g.addColorStop(1, c2 || b); c.fillStyle = g; c.fillRect(0, 0, W, H); }); return t; };

export async function mansionScene() {
  const s = newScene({ bg: skyTex('#3f8fe0', '#bfe3fb', '#e8f4ff'), fog: [0xcfe6f7, 130, 480], amb: .65, env: .25, sun: 2.9, sunPos: [24, 34, 28], area: 30, near: .6 }); outdoors(s, { size: 1600 }); K.makeMansion && s.add(K.makeMansion()); setBloom(.18, 1);
  const pave = (w, l, col = '#d3c8b2') => tex(256, 256, (c, W, H) => { c.fillStyle = '#a89c86'; c.fillRect(0, 0, W, H); for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { const k = rand(-9, 9) | 0; c.fillStyle = `rgb(${209 + k},${198 + k},${176 + k})`; c.fillRect(i * 64 + (j % 2) * 32 + 2, j * 64 + 2, 60, 60); for (let q = 0; q < 10; q++) { c.fillStyle = 'rgba(90,75,50,.1)'; c.fillRect(i * 64 + rand(60), j * 64 + rand(60), 3, 3); } } }, { repeat: [w / 2, l / 2] }), slab = (w, l, x, z, y = .06, ry = 0) => { const o = plane(w, l, mat(0xffffff, { map: pave(w, l), roughness: 1 }), x, y, z, s); o.rotation.x = -Math.PI / 2; o.rotation.z = ry; o.castShadow = false; return o; }, kerb = mat(0xe6dfcf, { roughness: .9 });
  // the drive runs from the front steps, round the fountain, through the gates and out to a real street
  const pd = slab(1, 1, 0, 15, .1); pd.geometry = new THREE.CircleGeometry(7.4, 64); { const u = pd.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14.8, u.getY(i) * 14.8); } pd.material.map.repeat.set(.5, .5); const pk = K.M(new THREE.RingGeometry(7.4, 7.7, 64), kerb, 0, .12, 15, s); pk.rotation.x = -Math.PI / 2; slab(5, 34.6, 0, 38.4, .09); slab(6, 5, 0, 7.4, .08); slab(8, 6.4, -9.6, 12.6, .125); slab(10, 1.8, 11.4, 13, .07); for (const k of [-1, 1]) box(.22, .16, 32.5, kerb, k * 2.6, .08, 38.2, s);
  const ZR = 61, rt = tex(512, 256, (c, W, H) => { c.fillStyle = '#3a3c42'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { c.fillStyle = pick(['rgba(255,255,255,.055)', 'rgba(0,0,0,.17)']); c.fillRect(rand(W), rand(H), 2, 2); } c.fillStyle = '#f0b93a'; c.fillRect(40, H / 2 - 9, 250, 5); c.fillRect(40, H / 2 + 5, 250, 5); c.fillStyle = '#e6e6e2'; c.fillRect(0, 9, W, 5); c.fillRect(0, H - 14, W, 5); }, { repeat: [90, 1] }); const road = plane(1400, 9, mat(0xffffff, { map: rt, roughness: .9 }), 0, .05, ZR, s); road.rotation.x = -Math.PI / 2; road.castShadow = false;
  const walkT = tex(256, 256, (c, W, H) => { c.fillStyle = '#c9c6be'; c.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { c.fillStyle = pick(['rgba(0,0,0,.06)', 'rgba(255,255,255,.12)']); c.fillRect(rand(W), rand(H), 3, 3); } c.fillStyle = '#9a968c'; c.fillRect(0, 0, 5, H); }, { repeat: [560, 1] }); for (const z of [ZR - 6.4, ZR + 6.4]) { const w = plane(1400, 2.5, mat(0xffffff, { map: walkT, roughness: 1 }), 0, .1, z, s); w.rotation.x = -Math.PI / 2; w.castShadow = false; } for (const [a, b] of [[-700, -3.4], [3.4, 700]]) box(b - a, .2, .3, kerb, (a + b) / 2, .1, ZR - 4.75, s); box(1400, .2, .3, kerb, 0, .1, ZR + 4.75, s); slab(6.8, 2.6, 0, ZR - 5.7, .11);
  { // front wall and iron railings either side of the gates, street lamps, letter box
    const st2 = mat(0xcfc3a8, { roughness: .95 }), ir = mat(0x15181c, { roughness: .45, metalness: .5 }), P = []; for (const k of [-1, 1]) { box(56, .7, .5, st2, k * 32, .35, 47, s); box(56, .1, .62, kerb, k * 32, .74, 47, s); for (const y of [1.0, 2.0]) P.push(at3(new THREE.BoxGeometry(56, .05, .05), k * 32, y, 47)); for (let i = 0; i < 140; i++) { const x = k * (4.2 + i * .4); P.push(at3(new THREE.CylinderGeometry(.018, .018, 1.5, 5), x, 1.45, 47), at3(new THREE.ConeGeometry(.045, .14, 5), x, 2.26, 47)); } for (let i = 1; i < 8; i++) { box(.7, 2.4, .7, st2, k * (4 + i * 8), 1.2, 47, s); box(.86, .14, .86, kerb, k * (4 + i * 8), 2.45, 47, s); } const gt = grp(k * 2.65, 0, 47, s); gt.rotation.y = k * 1.15; for (let i = 0; i < 9; i++) { const h = 2 + Math.sin(i / 8 * 1.5) * .8, o = cyl(.025, .025, h, ir, -k * i * .29, h / 2 + .1, 0, gt, 6); o.castShadow = true; } for (const y of [.4, 1.6]) box(2.4, .06, .05, ir, -k * 1.18, y, 0, gt); }
    const rl = K.M(glue(P), ir, 0, 0, 0, s); rl.frustumCulled = false; for (let i = -4; i < 5; i++) if (i) for (const z of [ZR - 5.6, ZR + 5.6]) { cyl(.07, .11, 4.6, ir, i * 17, 2.3, z, s, 8); sph(.26, mat(0xffffff, { emissive: 0xfff2d0, emissiveIntensity: .5 }), i * 17, 4.75, z, s); } const mb = grp(-4.9, 0, 54.0, s); box(.12, 1.1, .12, mat(0xffffff), 0, .55, 0, mb); rbox(.42, .34, .62, .12, mat(0x1f8f4b, { roughness: .3 }), 0, 1.2, 0, mb); box(.03, .3, .1, mat(0xd3262f), .23, 1.4, .1, mb);
    for (const [x, c, d] of [[-34, 0xc62828, -2.3], [27, 0xe0e0e0, 2.3], [58, 0x2a5aa8, -2.3]]) { const q = K.makeCar(c); q.position.set(x, .05, ZR + d); q.rotation.y = d > 0 ? Math.PI / 2 : -Math.PI / 2; s.add(q); onUpdate(dt => { q.position.x += Math.sign(d) * 9 * dt; if (Math.abs(q.position.x) > 130) q.position.x *= -1; }); }
    for (let i = -3; i < 4; i++) { const x = i * 30 + 12, h = grp(x, 0, ZR + 24, s), wl = mat(pick([0xd8c9a8, 0xb9c6cf, 0xc99a7a, 0xe6e2d6]), { roughness: .95 }); box(11, 4.2, 8, wl, 0, 2.1, 0, h); const rf = K.M(new THREE.CylinderGeometry(.01, .7071, 1, 4, 1), mat(0x59453a, { roughness: 1 }), 0, 0, 0, grp(0, 5.4, 0, h)); rf.rotation.y = Math.PI / 4; rf.parent.scale.set(12.4, 2.5, 9.4); box(1.1, 2.1, .1, mat(0x5a2d14), 0, 1.05, -4.03, h); for (const k of [-1, 1]) box(1.8, 1.3, .1, mat(0x9fc4dc, { roughness: .1 }), k * 3.2, 2.3, -4.03, h); const pth = slab(1.5, 12, x, ZR + 14, .07); pth.castShadow = false; K.tree(x + 9, ZR + 17, rand(1.4, 2.2), s); }
  }
  cyl(3, 3.2, .7, mat(0xefe8d8), 0, .35, 15, s, 48); cyl(2.7, 2.7, .1, mat(0x3aa7d8, { roughness: .05 }), 0, .7, 15, s, 48); cyl(.8, 1, 1.5, mat(0xefe8d8), 0, 1.1, 15, s);
  const water=gardens(s);
  onUpdate((dt,t)=>{water.scale.y=1+.022*Math.sin(t*4.2);});
  const au = K.makeZek(); au.pose('cheer', true); au.update(0); au.root.traverse(o => { if (o.isMesh && o.material !== au.faceMat) o.material = mat(0xf0b92c, { metalness: 1, roughness: .22 }); }); au.root.scale.setScalar(1.7); au.root.position.set(0, 1.8, 15); s.add(au.root);
  for (let i = 0; i < 46; i++) { const a = rand(TAU), r = rand(27, 85), x = Math.cos(a) * r, z = Math.sin(a) * r; if ((Math.abs(x) < 7 && z > 0) || (z > 6 && x > -26 && x < 30) || (z > 44 && z < 94)) continue; /* keep the flight path clear */ K.tree(x, z, rand(1.3, 2.9), s, pick([0x2f7a3c, 0x3f8a3a, 0x276b3a])); } for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { rbox(1.5, 1.1, 1.5, .34, mat(0x2c6e37, { roughness: 1 }), k * 3.7, .55, 24 + i * 2.45, s); for (let j = 0; j < 5; j++) sph(.13, mat(pick([0xff5f8a, 0xffffff, 0xffcf4a])), k * 3.7 + rand(-.6, .6), 1.1 + rand(.08), 24 + i * 2.45 + rand(-.6, .6), s); }
  for (let i = 0; i < 9; i++) { if (Math.abs(Math.sin(i / 9 * TAU) * 190 - 61) < 75) continue; const h = sph(rand(24, 46), mat(0x5d9560, { roughness: 1 }), Math.cos(i / 9 * TAU) * 190, -8, Math.sin(i / 9 * TAU) * 190, s, 1.8, .7, 1); h.castShadow = false; }
  const po = rbox(9, .3, 5, .09, mat(0x35b7e8, { roughness: .04 }), 21, .22, 13, s); rbox(10.4, .3, 6.4, .06, mat(0xf0eadb), 21, .1, 13, s); const car = K.makeVolvo(); car.position.set(-7.5, .125, 13); car.rotation.y = .6; s.add(car);
  poolside(s,po);
  for (const k of [-1, 1]) { rbox(1.1, 3.4, 1.1, .08, mat(0xb8a98d), k * 3.3, 1.7, 47, s); sph(.5, mat(0xf0b92c, { metalness: 1, roughness: .25 }), k * 3.3, 3.8, 47, s); } const sg = sign('ORACLE MANOR\nLITTLE ROCK, AR', { w: 6.2, h: 1.7, fg: '#f0c64a', bg: '#143a25', size: 130 }); sg.position.set(8, 1.75, 47.4); s.add(sg);
  onUpdate(() => { for (let i = 0; i < 2; i++) FX.emit(V(0, 4.9, 15), { n: 2, color: 0xbfeaff, speed: 1.2, up: 3.4, g: 9, life: 1.1, size: .16, drag: .1, alpha: .6, glow: false, floor: .7 }); });
  const ct = tex(256, 256, (c, W) => { for (let i = 0; i < 30; i++) { const x = rand(60, 196), y = rand(90, 166), r = rand(20, 56), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } }); for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false })), a = i * 2.4, r = 16 + (i % 7) * 11, k = rand(34, 70); m.scale.set(k, k * .6, 1); m.position.set(8 + Math.cos(a) * r, rand(120, 200), 78 + Math.sin(a) * r); s.add(m); }
  music('manor'); cine(true); shot([12, 250, 120], [2, 0, 24], 42); fade(0, 1.1); hint('Oracle Manor'); sfx.whoosh();
  await fly([[12, 250, 120], [15, 120, 98], [12, 32, 74], [7, 8.5, 54], [-6, 5.4, 40], [-14, 4.6, 28]], [[2, 0, 24], [1, 1, 16], [0, 4, 6], [0, 5, 3], [0, 4.6, 2]], 46, 7.6); hint(''); sfx.whoosh();
  fade(1, 1.1, '#fff'); await fly([[-14, 4.6, 28], [-4, 6.4, 24], [3.6, 6.4, 15], [4.8, 5.3, 7]], [[0, 4.6, 2], [3, 5.2, 3], [4.8, 5.2, 0]], 40, 1.8, ease.in);
}

export function gamingRoom(s, screenDraw, fill = 0) {
  // Keep the full-resolution shadow texture, refreshing it at 30 Hz.
  // Paused introduction cards can keep using the last completed shadow.
  const shadow=s.userData.sun.shadow;
  shadow.autoUpdate=false;
  shadow.needsUpdate=true;
  let shadowTime=0;
  onUpdate(dt=>{
    shadowTime+=dt;
    if(shadowTime>=1/30){
      shadow.needsUpdate=true;
      shadowTime%=1/30;
    }
  });
  K.room(s, 13, 5, 11, { wall: 0x272b45, floor: mat(0xffffff, { map: K.plankTex([3, 3], [74, 48, 36]), roughness: .82 }), ceil: 0x141624 });
  const wt = K.woodTex([112, 62, 28]), wd = mat(0xffffff, { map: wt, roughness: .38 }), dk = mat(0x4a2712, { roughness: .5 }); const D = grp(0, 0, -2.1, s);
  const handle=mat(0xe0b040,{metalness:1,roughness:.2});
  rbox(5.6, .14, 1.55, .05, wd, 0, .95, 0, D); for (const k of [-1, 1]) { rbox(1.0, .88, 1.3, .03, wd, k * 2.15, .45, 0, D); for (let i = 0; i < 3; i++) { rbox(.86, .24, .04, .015, dk, k * 2.15, .2 + i * .27, .66, D); sph(.03, handle, k * 2.15, .2 + i * .27, .7, D); } } box(5.5, .03, .03, glow(0x9b4dff, 3), 0, .86, .74, D);
  const T=tex(1024,460,(c,w,h)=>screenDraw(c,w,h,G.time));
  const main = K.makeMonitor(1.75, .8, T); main.position.set(0, 1.62, -.5); D.add(main);
  if(screenDraw===poeScreen)monitorBattle(main);
  const side = (kind) => tex(512, 320, (c, W, H) => { c.fillStyle = '#0a0f18'; c.fillRect(0, 0, W, H); if (kind) { c.strokeStyle = '#28324a'; for (let i = 0; i < 9; i++) c.strokeRect(0, i * 40, W, 40); let y = 230; for (let i = 0; i < 42; i++) { const n = clamp(y + rand(-26, 24), 30, 280), u = n < y; c.fillStyle = u ? '#2fe07a' : '#ff4b4b'; c.fillRect(8 + i * 12, Math.min(y, n), 8, Math.abs(y - n) + 3); y = n; } c.fillStyle = '#fff'; c.font = '34px Bungee'; c.fillText('AMD 0DTE', 16, 42); } else { c.fillStyle = '#2b2d42'; c.fillRect(0, 0, 130, H); for (let i = 0; i < 8; i++) { c.fillStyle = pick(['#5865f2', '#2fbf6b', '#ff7a45', '#5aa9ff']); c.beginPath(); c.arc(28, 28 + i * 38, 13, 0, TAU); c.fill(); c.fillStyle = '#c9cfe0'; c.fillRect(48, 22 + i * 38, rand(30, 70), 10); c.fillRect(160, 20 + i * 38, rand(80, 310), 12); } } });
  for (const k of [-1, 1]) { const display=side(k>0); if(k>0)ticker(display); const m = K.makeMonitor(1.05, .66, display); m.position.set(k * 1.42, 1.56, -.36); m.rotation.y = -k * .42; D.add(m); }
  const pc = K.makePC(); pc.position.set(2.28, 1.02, -.12); pc.rotation.y = -1.2; D.add(pc); const loot = hoard(); loot.position.set(-4.75, 0, -.5); D.add(loot); lamp(s, 0xffb85a, 7, -4.2, 1.6, -1.6, 5);
  const kb = rbox(.62, .035, .22, .012, mat(0x101218), -.1, 1.045, .56, D); const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(.032, .015, .034), new THREE.MeshBasicMaterial(), 56), kc = new THREE.Color(), km = new THREE.Matrix4();  for (let n = 0; n < 56; n++) { keys.setMatrixAt(n, km.makeTranslation(-.375 + (n % 14) * .042, 1.068, .485 + Math.floor(n / 14) * .047)); keys.setColorAt(n, kc); } D.add(keys); rbox(.09, .04, .14, .02, mat(0x15171c), .34, 1.045, .56, D); box(.02, .005, .06, glow(0x2fff8a, 3), .34, 1.068, .55, D); const mp = rbox(1.5, .012, .5, .005, mat(0x14432a), .1, 1.026, .5, D); mp.castShadow = false;
  const mic=grp(0,0,0,D);
  const can = K.canProp(); can.position.set(.95, 1.12, .45); D.add(can); for (const [x, z, r] of [[.66, .24, .15], [.84, .16, -.3], [-.62, .3, .25]]) { const b = K.soylent(); b.position.set(x, 1.02, z); b.rotation.y = r; b.scale.setScalar(1.15); D.add(b); } { const b = K.soylent(true); b.scale.setScalar(1.15); b.position.set(.56, 1.088, .56); b.rotation.set(0, .5, -Math.PI / 2); D.add(b); } const mug = grp(-1.2, 1.02, .3, D), mm = mat(0xc62f2f, { roughness: .3, side: 2 }); K.M(new THREE.CylinderGeometry(.06, .052, .13, 28, 1, true), mm, 0, .065, 0, mug); cyl(.052, .052, .01, mm, 0, .006, 0, mug); cyl(.056, .056, .004, mat(0x1a0d06, { roughness: .1 }), 0, .1, 0, mug); K.M(new THREE.TorusGeometry(.035, .011, 8, 20), mm, .07, .065, 0, mug);
  const nz = tex(1024, 256, (c, W, H) => { c.textAlign = 'center'; c.font = '104px Bungee'; c.fillStyle = '#ff5fc0'; c.shadowColor = '#ff2ea6'; c.shadowBlur = 24; c.fillText('ORACLE MODE', W / 2, 160); }); const ne = plane(4.4, 1.1, new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: nz, emissiveIntensity: 2.2, map: nz, transparent: true }), 0, 3.35, -5.42, s); ne.castShadow = false;
  for (const [i, k] of ['king', 'space'].entries()) { const p = K.fuse(K.portrait(k)); p.position.set(i ? 4.6 : -4.6, 2.9, -5.4); s.add(p); }
  const bd = grp(4.7, 0, 1.9, s); rbox(2.6, .4, 3.4, .08, dk, 0, .3, 0, bd); rbox(2.5, .35, 3.2, .15, mat(0xe9e4f5), 0, .62, 0, bd); rbox(2.55, .22, 2.3, .1, mat(0x1f8f4b, { roughness: 1 }), 0, .76, -.45, bd); rbox(1.0, .22, .6, .1, mat(0xffffff), -.55, .88, 1.2, bd); rbox(1.0, .22, .6, .1, mat(0xffffff), .55, .88, 1.2, bd); rbox(2.7, 1.5, .16, .06, dk, 0, .9, 1.72, bd);
  const rg = K.M(new THREE.CircleGeometry(2, 48), mat(0x3a2a6a, { roughness: 1 }), 0, .012, .2, s); rg.rotation.x = -Math.PI / 2; const wn = plane(2.2, 2.2, glow(0xbfe2ff, 1.3), -6.46, 2.6, .6, s); wn.rotation.y = Math.PI / 2;
  wn.castShadow=false;
  const frame=mat(0xe5e7ef);
  box(.05,2.3,.07,frame,-6.44,2.6,.6,s).castShadow=false;
  box(.05,.07,2.3,frame,-6.44,2.6,.6,s).castShadow=false;
  studio(D,bd,mic);
  gameShelves(s,D,ne);
  rugBorder(rg,2,0x6f54a7,0xa88ece);
  holidayWall(s, 5.5); const mega = megaComputer(s, { fill }); lamp(s, 0xff4fc3, 9, -3.5, 3, -3.6, 11); lamp(s, 0x3f7bff, 16, 3.8, 3, -3.4, 11); lamp(s, 0xffd9b0, 15, 0, 4.3, 2.4, 12); lamp(s, 0xfff0dd, 3.4, 0, 1.7, -1.7, 4);
  onUpdate((dt,t)=>{
    if(!dt)return;
    pc.update(dt);
    loot.update(dt,t);
    for(let n=0;n<56;n++)keys.setColorAt(n,kc.setHSL((t*.25+(n%14)*.05+Math.floor(n/14)*.03)%1,1,.5).multiplyScalar(1.6));
    keys.instanceColor.needsUpdate=true;
  });
  const seat = grp(0, 0, .02, s); seat.rotation.y = Math.PI; onUpdate(() => { mega.seat.z = seat.position.z; }); const chair = K.makeChair(); seat.add(chair); K.fuse(D, [mic, pc, loot]); return { seat, chair, mic, mega, desk: D, main, keys: V(-.1, 1.1, -1.5) };
}
export async function bedroomScene() {
  const s = newScene({ bg: 0x0b0d18, amb: .45, env: .28, sun: .55, sunPos: [-5, 6, 5], area: 8 }); const R = gamingRoom(s, poeScreen); setBloom(.5, .95);
  const z = K.makeZek(); z.pose('sit', true); z.root.position.set(0, .14, .22); R.seat.add(z.root); R.seat.position.z = -.84; let typing = 1; z.reach = { L: { p: V(), w: 1 }, R: { p: V(), w: 1 } }; onUpdate((dt, t) => { z.reach.L.p.set(-.26 + Math.sin(t * 9) * .05, 1.13 + Math.max(0, Math.sin(t * 21)) * .035, -1.47); z.reach.R.p.set(.12 + Math.sin(t * 7) * .05, 1.13 + Math.max(0, Math.sin(t * 17 + 1)) * .035, -1.47); for (const k of ['L', 'R']) z.reach[k].w = damp(z.reach[k].w, typing, 9, dt); z.update(dt); });
  const cl = grp(-1.62, 1.03, .34, R.desk); cl.rotation.y = .35; rbox(.44, .24, .16, .05, mat(0x15171c, { roughness: .3 }), 0, .13, 0, cl); const face = sign('8:59', { w: .38, h: .18, fg: '#ff3b2a', bg: '#140302', size: 330, em: 1.6 }); face.position.set(0, .13, .083); cl.add(face); const face9 = sign('9:00', { w: .38, h: .18, fg: '#ff3b2a', bg: '#140302', size: 330, em: 2.4 }); face9.position.copy(face.position); cl.add(face9); face9.visible = false; let hush = null; onEnd(() => hush && hush()); const bell = sph(.045, glow(0xff3b2a, 2), 0, .27, 0, cl); const stk = sign('BEDTIME', { w: .3, h: .09, fg: '#111', bg: '#ffe27a', size: 200 }); stk.position.set(.05, .035, .095); stk.rotation.z = .06; cl.add(stk);
  alarmTrim(cl);
  // One label texture and one geometry batch per material for the stack.
  const stack=grp(-2.62,1.135,.3,R.desk), can=K.canProp();
  for(let i=0;i<9;i++){
    const c=i?can.clone():can;
    c.position.set(i%3*.137,Math.floor(i/3)*.228,(i%2)*.029);
    c.rotation.y=.12*Math.sin(i*4);
    stack.add(c);
  }
  K.fuse(stack);
  let ring = 0; onUpdate((dt, t) => { cl.position.x = -1.62 + (ring ? rand(-.012, .012) : 0); cl.rotation.z = ring ? Math.sin(t * 60) * .07 : 0; bell.visible = !ring || Math.sin(t * 24) > 0; });
  music('chill'); cine(true); shot([-5.2, 3.9, 1.6], [0, 1.1, .2], 54); fade(0, .9);
  await camTo([-3.3, 1.95, -.1], [.2, 1.3, -1.35], 46, 2.4); await camTo([1.75, 1.75, .4], [2.2, 1.55, -2.3], 40, 2.2); hint('NVIDIA + AMD'); await wait(1.2); hint(''); shot([-2.4, 2.1, 1.1], [-4.8, .7, -2.5], 42); hint('Petty cash'); await camTo([-3.0, 1.45, -.2], [-4.75, .75, -2.6], 38, 2.5, ease.soft); hint('');
  shot([1.9, 1.9, -.4], [0, 1.35, -1], 44); typing = 0; tween(1.1, k => { R.seat.position.z = lerp(-.84, .02, k); }, ease.inOut); await camTo([-1.15, 1.85, -1.5], [.1, 1.4, .1], 44, 1.6);
  await reveal(z, 'ZEK', 'The Oracle of Little Rock', '#2fbf6b', { dist: 1.95, side: .42, up: .12 });
  shot([-1.0, 1.55, -.75], [-1.62, 1.17, -1.8], 38); camTo([-1.2, 1.4, -1.05], [-1.62, 1.17, -1.8], 34, 1.8); await wait(.7); face.visible = false; face9.visible = true; ring = 1; hush = clockAlarm(); await wait(1.7); await say('zek', "9 AM. That's my bedtime alarm."); hush(); hush = null; ring = 0; sfx.table(); shake(.05); await wait(.3);
  // the other thing in here that never sleeps
  const MG = R.mega, tall = innerWidth < innerHeight; z.headY = .55; z.setFace('w'); shot(tall ? [-.5, 3.1, -3.5] : [-1.25, 2, -1.95], tall ? [-.1, 1.7, 2] : [.05, 1.9, 1.6], 58); camTo(tall ? [-.45, 3.0, -3.1] : [-1.1, 1.95, -1.8], tall ? [-.1, 1.75, 2] : [.0, 1.95, 1.6], 56, 3, ease.soft); await wait(1.3); await reveal(MG, 'CLAUDE', 'Makes video games 24/7', '#e08a5f', { dist: tall ? 5.6 : 6, side: 1.05, up: .25, ty: tall ? .3 : 1.5 });
  await say('zek', 'Claude. How many games today?', { char: z }); shot([-1.4, 2.2, 1.68], [-.25, 2.6, 4.28], tall ? 62 : 48); camTo([-1.1, 2.3, 2.08], [-.25, 2.6, 4.28], tall ? 62 : 48, 4, ease.lin); await say('claude', `${MG.n.toLocaleString('en-US')} so far. One of them is good.`);
  shot([-1.95, 1.8, 2.03], [-.3, .7, 3.13], 50); camTo([-1.75, 1.65, 2.18], [-.3, .68, 3.13], 46, 3.4, ease.soft); await say('zek', 'Ship them all.', { char: z }); await wait(.7); z.headY = 0;
  shot([1.6, 2.1, .9], [4.7, .7, 1.9], 44); hint('Bed: never used'); await camTo([2.3, 1.8, .8], [4.7, .7, 1.9], 42, 1.9, ease.soft); hint('');
  shot([-.62, 1.8, -1.95], [-.5, 1.56, .1], 51); camTo([-.66, 1.8, -1.95], [-.58, 1.58, .1], 50, 5, ease.lin); z.setFace('smug'); await say('zek', "I've been up since Tuesday. One map before the market opens.", { char: z }); z.setFace('w'); typing = 1; tween(1, k => { R.seat.position.z = lerp(.02, -.84, k); });
  await camTo([-.75, 1.95, .75], [0, 1.62, -2.5], 44, 1.5); sfx.whoosh(); fade(1, .9, '#000'); await camTo([0, 1.63, -2.05], [0, 1.62, -2.6], 40, 1, ease.in);
}

// The breakup: 40,000 hours, one click.
async function uninstall() {
  const d = ui(`<div class="win"><div class="bar1"><b>STEAM</b><span>STORE</span><u>LIBRARY</u><span>ZEK</span></div><div class="side"><div class="sel">Path of Exile</div><div>Nugget Tycoon</div><div>League of Regrets</div><div>Farming, But Taxes</div><div>Volvo Simulator 26</div><div>Go Outside (0.1 hrs)</div><div>Dark Mode Souls</div></div><div class="main"><div class="hero"><h4>PATH OF EXILE</h4></div><div class="play"><button>PLAY</button><div class="hrs">PLAY TIME<b>40,000 hours</b></div><div class="hrs">LAST PLAYED<b>Today</b></div><div class="gear">&#9881;</div></div><div class="rev"><b>Your review:</b> Not recommended. (40,000 hrs on record)<br>Friends who play this: 0</div></div><svg class="cur" viewBox="0 0 24 24"><path d="M4 2l15 12-7 .6L16 22l-3.4 1.4-3.6-7.6L4 20z" fill="#fff" stroke="#000" stroke-width="1.6"/></svg></div>`, 'lib');
  const q = x => d.querySelector(x), win = q('.win'), cur = q('.cur'); let x = 300, y = 420; const put = () => { cur.style.left = x + 'px'; cur.style.top = y + 'px'; }; put(); const go = async (el, t = .6) => { const a = el.getBoundingClientRect(), b = win.getBoundingClientRect(), x0 = x, y0 = y, x1 = a.left - b.left + Math.min(a.width / 2, 60), y1 = a.top - b.top + a.height / 2; await tween(t, k => { x = lerp(x0, x1, k); y = lerp(y0, y1, k) - Math.sin(k * Math.PI) * 22; put(); }, ease.inOut); el.classList.add('h'); sfx.tick(); await wait(.22); }, add = (h, c) => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; win.appendChild(e); return e; };
  sfx.whoosh(); await wait(1.5); const g = q('.gear'); await go(g); const r = g.getBoundingClientRect(), w = win.getBoundingClientRect(), m = add('<div>Add to favorites</div><div class="mg">Manage &#9656;</div><div>Properties</div>', 'mn'); m.style.right = w.right - r.right + 'px'; m.style.top = r.bottom - w.top + 'px'; await go(m.querySelector('.mg'), .4); m.innerHTML = '<div>Browse local files</div><div>Set custom artwork</div><div class="un">Uninstall</div>'; await wait(.2); await go(m.querySelector('.un'), .45); m.remove();
  const a = add('<div><b>Uninstall Path of Exile?</b>40,000 hours played.<div class="row"><span>Cancel</span><span class="y">Uninstall</span></div></div>', 'ask'); await wait(1.5); await go(a.querySelector('.y'), .5); sfx.slam(); shake(.12); a.innerHTML = '<div><b class="tt">Uninstalling...</b><span class="wh">Deleting 38 stash tabs</span><div class="pg"><i></i></div></div>'; const steps = ['Deleting 38 stash tabs', 'Deleting 40,000 Scrolls of Wisdom', 'Deleting excuses', 'Goodbye, exile']; let n = -1; await tween(2.1, k => { const i = Math.min(3, Math.floor(k * 4)); if (i !== n) { n = i; a.querySelector('.wh').textContent = steps[i]; sfx.tick(); } a.querySelector('.pg i').style.width = k * 100 + '%'; }, ease.lin); q('.sel').className = 'gone'; a.querySelector('.tt').textContent = 'Uninstalled.'; a.querySelector('.wh').textContent = 'See you tomorrow.'; sfx.good(); await wait(1.5); d.remove();
}
export async function rageScene() {
  const s = newScene({ bg: 0x0b0d18, amb: .45, env: .28, sun: .55, sunPos: [-5, 6, 5], area: 8 }); const R = gamingRoom(s, (c, W, H) => { c.fillStyle = '#160404'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.fillStyle = '#c61d1d'; c.font = '800 92px Cinzel'; c.fillText('YOU HAVE DIED', W / 2, H / 2); c.fillStyle = '#d9c79b'; c.font = '500 30px Cinzel'; c.fillText('You have lost 10% of your experience', W / 2, H / 2 + 58); }, .46); setBloom(.5, .95);
  const z = K.makeZek(); z.pose('sit', true); z.root.position.set(0, .14, .22); R.seat.add(z.root); let steam = 0; const w = V();
  onUpdate(dt => { z.update(dt); if (steam) { z.head.getWorldPosition(w); const q = z.root.getWorldQuaternion(new THREE.Quaternion()); for (const k of [-1, 1]) { const d = V(k, .25, 0).applyQuaternion(q); FX.emit(w.clone().addScaledVector(d, .52), { n: 1, color: 0xf4f4f4, speed: .2, life: .8, size: .22, grow: 3, glow: false, alpha: .5 * steam, dir: d.multiplyScalar(2.4), spread: .03 }); } z.head.position.x = rand(-.012, .012) * steam; } });
  music(null); cine(true); z.setFace('shock'); shot([-.35, 1.7, -1.75], [0, 1.5, .1], 34); await fade(0, .3); await camTo([-.25, 1.62, -1.35], [0, 1.5, .1], 30, 2.1, ease.lin);
  await say('zek', '...', { char: z }); z.setFace('angry'); steam = .5; sfx.steam(); tween(1.4, k => z.red(k)); const ch = ui('', 'chat ragechat'), says = [['LeagueStartLarry', 'skill issue'], ['xX_RNGesus_Xx', 'lmao'], ['HardcoreHank', 'uninstall'], ['TouchedGrassOnce', 'cap your res'], ['MirrorMike', 'L2P'], ['LeagueStartLarry', 'skill issue'], ['UberCarryBot', 'WTS carry 5 div']]; const post = async n => { for (let i = 0; i < n && says.length; i++) { const [a, b] = says.shift(), d = document.createElement('div'); d.innerHTML = `<b>${a}:</b> ${b}`; ch.appendChild(d); sfx.tick(); await wait(.32); } }; await post(2); await say('zek', 'That was lag.', { char: z }); await post(2);
  z.setFace('rage'); steam = 1.4; sfx.steam(); music('rage'); shake(.12); C.pos.set(.42, 1.28, -1.72); C.look.set(0, 1.45, .1); C.fov = 38; await say('zek', 'THAT WAS LAAAAAG!', { char: z, shout: true }); post(3); z.setFace('angry');
  // roll in and beat the desk: both fists land on the wood
  z.setFace('rage'); steam = .35; ch.hidden = true; R.mic.visible = false; shot([.35, 1.5, -2.5], [0, 1.27, -1.1], 62); await tween(.5, k => { R.seat.position.z = lerp(.02, -.84, k); }, ease.out); await K.slam(z, [V(-.46, 1.11, -1.5), V(.46, 1.11, -1.5)], .5, 3, p => { FX.emit(p, { n: 9, color: 0xffd27a, speed: 3, life: .5, size: .08, g: 6 }); }); await say('zek', 'Worst game ever made.', { char: z }); z.setFace('angry'); R.mega.aim = -1;
  // Park before cutting away so the loose cartridges settle against the tires.
  const sg = K.makeSegway(), rider = grp(-1.6, 0, 1.5, s);
  rider.add(sg);
  rider.rotation.y = -.54;
  const pile = R.mega.flood;
  // The tires run on packed games, biting into the loose top layer.
  const runningHeight = x => Math.max(0, (pile.height(x, 1.14) + pile.height(x, 1.86)) * .5 - .14);
  const bed = runningHeight(rider.position.x);
  rider.position.y = bed;
  pile.track(sg.contacts, true);
  await uninstall(); tween(.6, k => { R.seat.position.z = lerp(-.84, .02, k); }); shot([-.95, 1.7, -1.75], [0, 1.45, .1], 38); z.setFace('smug'); steam = .2; z.red(.45); await wait(.9);
  // Follow the rider's joints through the jump, landing and turn.
  for (const side of ['L', 'R']) {
    const foot = z['foot' + side];
    pile.track([[foot, 0, .02, .02, .09], [foot, 0, .02, .16, .09],
      [z.joints['k' + side], 0, 0, 0, .11], [z['hand' + side], 0, 0, 0, .085]]);
  }
  pile.track([[z.pelvis, 0, .05, 0, .23], [z.torso, 0, .3, 0, .24], [z.head, 0, 0, 0, .49]]);
  const p0 = z.root.getWorldPosition(V()), p1 = rider.localToWorld(sg.stance.clone());
  s.attach(z.root);
  const takeoff = [-.75, 2.4, 3.21], chair = [-.75, 1.46, .7];
  shot(takeoff, chair, 85);
  fly([takeoff, [-.72, 2.55, 3.33], [-.68, 2.28 + bed, 3.33]],
      [chair, [-1.12, 1.85 + bed * .6, 1.1], [-1.6, 1.22 + bed, 1.5]], 79, 1.32);
  z.pose('crouch');
  await wait(.18);
  z.pose('jump');
  sfx.dash();
  tween(1.6, k => { R.seat.rotation.y = Math.PI + k * 8; R.seat.position.z = .02 - k * .3; }, ease.out);
  await tween(.92, k => {
    z.root.position.lerpVectors(p0, p1, ease.soft(Math.min(1, k / .89)));
    z.root.position.y = lerp(p0.y, p1.y, k) + 3.6 * k * (1 - k);
    z.root.rotation.y = lerp(Math.PI, TAU + rider.rotation.y, ease.soft(Math.min(1, k / .76)));
    if (k > .45) z.pose('ride');
  }, ease.lin);
  rider.add(z.root);
  z.root.rotation.set(0, 0, 0);
  sg.mount(z);
  z.update(0);
  sfx.slam(); shake(.055); FX.emit(p1, { n: 14, color: 0xcccccc, speed: 2, life: .5, size: .2, glow: false, alpha: .5 }); await tween(.32, k => { z.compression = .55 * Math.sin(Math.PI * Math.sqrt(k)); }, ease.lin);
  z.compression = 0;
  await tween(.58, k => {
    const yaw = lerp(-.54, Math.PI / 2, k);
    sg.wheels.forEach((wheel, i) => wheel.rotation.x += (i ? -1 : 1) * (yaw - rider.rotation.y) * .36 / .245);
    rider.rotation.y = yaw;
  }, ease.soft);
  steam = .6; ch.remove(); await say('zek', "I'm going to the kitchen.", { char: z });
  sfx.dash();
  tween(1.5, k => {
    const x = -1.6 + 4.7 * k * k;
    const distance = x - rider.position.x;
    sg.roll(distance);
    rider.position.x = x;
    rider.position.y = lerp(rider.position.y, runningHeight(Math.min(3.1, x + .48)), 1 - Math.exp(-distance * 3));
    // Track the wheels through the first bank of games before he outruns the camera.
    const pan = 1.65 * (1 - Math.exp(-.6 * (x + 1.6)));
    C.pos.x = -.68 + pan * 1.2;
    C.look.x = -1.6 + pan;
    C.look.y = 1.22 + rider.position.y;
    C.fov = 79 + pan * 6;
  }, ease.lin);
  await wait(1.04);
  await fade(1, .46, '#000');
}

// ---------- hallway ----------
// Forty metres of shell repeat for ever; the rooms behind the doorways are all different and come round once every 64 metres.
export function hallway(s) {
  const len = 40, seg = grp(0, 0, 0, s), wall = mat(0x6b1f2a, { roughness: .9 }), wh = mat(0xf0e9da, { roughness: .6 }), au = mat(0xd9a932, { metalness: .9, roughness: .3 }), fl = mat(0xffffff, { map: K.marbleTex([1, 8]), roughness: .16 }), wl = [], ww = [], gg = [], lt = [], DW = 3.3, DH = 3.05;
  const b = (L, w, h, d, x, y, z) => L.push(at3(new THREE.BoxGeometry(w, h, d), x, y, z));
  for (let i = 0; i < 5; i++) { const z = -16 + i * 8; for (const k of [-1, 1]) { sconces(gg,lt,k,z+5.32); b(wl, .1, 4.6, 8 - DW, k * 2.75, 2.3, z + 4); b(wl, .1, 4.6 - DH, DW, k * 2.75, (4.6 + DH) / 2, z); b(ww, .06, 1, 8 - DW, k * 2.68, .5, z + 4); b(gg, .1, .08, 8 - DW, k * 2.66, 1.03, z + 4); b(ww, .16, .2, 8, k * 2.62, 4.5, z); for (const q of [-1, 1]) b(gg, .2, DH + .12, .14, k * 2.69, DH / 2 + .06, z + q * (DW / 2 + .02)); b(gg, .2, .16, DW + .3, k * 2.69, DH + .1, z); ww.push(at3(new THREE.CylinderGeometry(.17, .2, 4.4, 16), k * 2.5, 2.2, z + 4)); b(gg, .5, .16, .5, k * 2.5, 4.4, z + 4); b(ww, .5, .16, .5, k * 2.5, .08, z + 4); }
    gg.push(at3(new THREE.CylinderGeometry(.02, .02, .8, 6), 0, 4.2, z), at3(new THREE.TorusGeometry(.42, .025, 8, 28), 0, 3.75, z, Math.PI / 2)); for (let q = 0; q < 7; q++) lt.push(at3(new THREE.SphereGeometry(.05, 10, 8), Math.cos(q / 7 * TAU) * .42, 3.84, z + Math.sin(q / 7 * TAU) * .42)); }
  const flames=glow(0xffd9a0, 4);
  const sideOf = q => { q.computeBoundingBox(); const x = (q.boundingBox.min.x + q.boundingBox.max.x) / 2; return x > .6 ? 1 : x < -.6 ? -1 : 0; }, Gs = [[wl, wall], [ww, wh], [gg, au], [lt, flames]].flatMap(([L, m]) => [-1, 0, 1].map(k => [L.filter(q => sideOf(q) === k), m, k]).filter(q => q[0].length).map(([Q, m2, k]) => [glue(Q), m2, k])), sides = { '-1': [], 0: [], 1: [] }, edge = mat(0x3a1a14, { roughness: .8 }), ports = ['mona', 'king', 'space', 'chart'].map(k => K.fuse(K.portrait(k)));
  const runnerMat=runner();
  // The chandelier and both runs of sconces share the same material.
  onUpdate((dt,t)=>{flames.emissiveIntensity=3.55+.19*Math.sin(6*t)+.17*Math.sin(9.5*t);});
  for (let n = -1; n < 3; n++) { const g = grp(0, 0, n * len, seg); const f = plane(5.4, len, fl, 0, 0, 0, g); f.rotation.x = -Math.PI / 2; f.castShadow = false; const cp = plane(1.9, len, runnerMat, 0, .012, 0, g); cp.rotation.x = -Math.PI / 2; cp.castShadow = false; for (const k of [-1, 1]) { const e = plane(.07, len, au, k * .9, .018, 0, g); e.rotation.x = -Math.PI / 2; e.castShadow = false; } const c = plane(5.4, len, wh, 0, 4.6, 0, g); c.rotation.x = Math.PI / 2; c.castShadow = false; for (const [q, m, k] of Gs) { const o = K.M(q, m, 0, 0, 0, g); o.castShadow = false; if(m===flames)o.name='Hall lighting'; sides[k].push(o); } for (const k of [-1, 1]) for (const [y, h, m] of [[-.02, .04, au], [-.3, .52, edge], [4.62, .04, au], [4.86, .44, edge]]) box(.08, h, len, m, k * 2.74, y, 0, g).castShadow = false; for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const p = ports[(i + (k > 0 ? 2 : 0)) % 4].clone(); p.position.set(k * 2.64, 2.45, -16 + i * 8 + 2.75); p.rotation.y = -k * Math.PI / 2; g.add(p); sides[k].push(p); } }
  // rooms: dealt left and right, one pair every eight metres
  const LOOP = 64, rooms = ROOMS.map(([name, make], i) => { const [g, up] = make(), o = grp(0, 0, 0, s), k = i % 2 ? -1 : 1; g.position.x = 2.78; o.rotation.y = k > 0 ? 0 : Math.PI; o.add(g); const t = sign(name, { w: 3.1, h: .5, fg: '#ffe9b0', bg: '#2a1210', size: 130, em: .5 }); t.position.set(2.62, DH + .52, 0); t.rotation.y = -Math.PI / 2; o.add(t); g.traverse(q => { if (q.isMesh) q.castShadow = false; }); return { o, up, k, z: Math.floor(i / 2) * 8 - 32 }; });
  const lamps = [lamp(s, 0xffd3a0, 14, 0, 3.4, 3, 13), lamp(s, 0xffd3a0, 18, 0, 3.4, -5, 13), lamp(s, 0xffe6c4, 2.5, 0, 2, 3.4, 7)]; let off = 0, run = 0, gone = 0, front = 10; const place = () => { seg.position.z = -off; for (const r of rooms) { const q = r.z - run + 44; r.o.position.z = ((q % LOOP) + LOOP) % LOOP - 44; r.o.visible = gone ? r.k !== gone && Math.abs(r.o.position.z) < 19 : r.o.position.z > -40 && r.o.position.z < front; } }; place();
  onUpdate((dt, t) => { if (!s.visible) return; for (const r of rooms) if (r.up && r.o.visible && r.o.position.z > -22) r.up(dt, t); });
  // Swap the next room on the right that is still out of sight for a special one.
  const host = (lab, name) => { const r = rooms.filter(q => q.k > 0 && q.o.position.z > 10.5).sort((a, b) => a.o.position.z - b.o.position.z)[0], t = sign(name, { w: 3.1, h: .5, fg: '#aef7c4', bg: '#10291a', size: 120, em: .6 }); t.position.set(2.62, DH + .52, 0); t.rotation.y = -Math.PI / 2; r.o.clear(); r.o.add(lab.g, t); r.up = lab.update; return r; };
  return { seg, rooms, lamps, host, ahead: d => { front = d; place(); }, cut: k => { gone = k; for (const q of [-1, 1]) for (const o of sides[q]) o.visible = q !== k; place(); }, roll: d => { off = (off + d) % len; run = (run + d) % LOOP; place(); } };
}

export async function tradeScene() {
  const s = newScene({ bg: 0x1a0d10, fog: [0x1a0d10, 18, 46], amb: .75, env: .4, sun: .5, sunPos: [2, 8, 4], area: 6 }); const H = hallway(s); setBloom(.35, 1);
  for (let n = -1; n < 2; n++) for (const [q, zz] of [['KITCHEN 2 MI', -6], ['KITCHEN 1 MI', 14]]) { const b = grp(-1.15, 3.35, n * 40 + zz, H.seg); rbox(1.9, .5, .06, .02, mat(0x0f6b3a), 0, 0, 0, b); const t = sign(q, { w: 1.7, h: .36, size: 170 }); t.position.z = .036; b.add(t); for (const k of [-1, 1]) cyl(.015, .015, 1, mat(0xd9a932, { metalness: 1, roughness: .3 }), k * .8, .72, 0, b, 6); }
  const z = K.makeZek(), sg = K.makeSegway(), rider = grp(0, 0, 0, s); rider.add(sg, z.root); sg.mount(z); z.setFace('angry'); z.red(.7); const ride = { sp: 3.2, lane: 0, amp: 1, turn: 0 }, lab = makeLab(), lampGuy = makeLampGuy(s); const ph = K.phoneProp(); ph.visible = false; z.hold(ph);
  onUpdate((dt, t) => { z.update(dt); H.roll(ride.sp * dt); sg.roll(ride.sp * dt); rider.position.x = ride.lane + Math.sin(t * .8) * .3 * ride.amp; rider.rotation.z = -Math.cos(t * .8) * .06 * ride.amp; rider.rotation.x = .05 * Math.min(1, ride.sp / 3); rider.rotation.y = ride.turn; });
  cine(true); music('trade'); shot([2, .5, 6.4], [0, 1.2, 0], 44); fade(0, .6); await camTo([-1.9, 1.5, 3.5], [0, 1.25, 0], 44, 2.4, ease.soft); // the camera slides out through one wall, watches the rooms go by, comes back in round the front and does the other side
  const wide = innerWidth > innerHeight, OUT = wide ? 8.6 : 4.6, FV = wide ? 44 : 40; for (const [k, t] of [[-1, 'Oracle Manor has 212 rooms'], [1, 'Zek has been in four of them']]) { await camTo([k * 2.2, 1.55, 1.2], [-k * 2.4, 1.4, -.4], 60, 1.3, ease.soft); H.cut(k); hint(t); ride.sp = 4; await camTo([k * OUT, 2.2, 1.2], [-k * 3, 1.75, 0], FV, 1.7, ease.soft); await camTo([k * OUT, 2.2, -1.2], [-k * 3, 1.75, 0], FV, 12, ease.lin); hint(''); ride.sp = 3.4; await camTo([k * 2.2, 1.55, 1.2], [-k * 2.4, 1.4, -.2], 60, 1.4, ease.soft); H.cut(0); await camTo([0, 1.5, 3.6], [0, 1.25, 0], 46, 1, ease.soft); } await meetButtons(s, { hall: H, zek: z, ride }); await backflip(s, { hall: H, zek: z, seg: sg, ride, rider, guy: lampGuy }); await meetLissaaa(s, { hall: H, zek: z, seg: sg, ride, lab }); ride.sp = 3.6; shot([-1.9, 1.5, 3.5], [0, 1.25, 0], 44); z.pose('phoneRide'); ph.visible = true; z.headX = .12; z.red(0); z.setFace('smug'); await say('zek', "Long way to the kitchen. Time to trade.", { char: z });
  camTo(innerWidth > innerHeight ? [1.25, 1.55, 3.4] : [0, 2.1, 4.2], innerWidth > innerHeight ? [1.0, 1.15, 0] : [0, .7, 0], 46, 1.2); const mood = m => { z.setFace(m); };
  await tradeGame(mood); setMoney(1e13); G.stats.trade = 'Up $10,000,000,000,000'; ph.visible = false; z.headX = 0; z.pose('ride'); z.setFace('w'); cine(true); // ten trillion, and not a flicker
  await orbit([0, 1.2, 0], 3.3, .5, -.6, .7, 2.8, 42); await say('zek', 'Regular day.', { char: z }); hint('Regular day of profit for Zek.'); await camTo([0, .7, 2.1], [0, 1.5, 0], 38, 1.9, ease.soft); hint("That's why they call him the Oracle of Little Rock."); await wait(2.2); hint(''); await fade(1, .5, '#000');
}

// Read the chart, call it or put it. Every correct trade compounds; the last one lands exactly on ten trillion at the bell.
function tradeGame(mood) {
  return minigame({ title: 'PUTS & CALLS', how: 'Up? Call. Down? Put.', art: 'trade' }, (mg, done) => {
    const d = mg.ui(`<div class="t"><span id="ck">9:30 AM</span><span id="px">AMD $140</span><span>5G</span></div><div class="bal up" id="bl"></div><canvas width="640" height="620"></canvas><div class="sig" id="sg"></div><div class="row"><button class="btn green" id="b">&#9650; Call</button><button class="btn red" id="s">&#9660; Put</button></div>`, 'phone');
    const q = i => d.querySelector(i), c = q('canvas'), g = c.getContext('2d'), N = 16, FAST = 11, A = Math.log10(25000), P = [140], marks = []; let k = 0, cash = 25000, shown = 25000, price = 140, base = 140, dir = 1, st = 'read', w = 0, tick = 0, run = 0, last = 0, end = 0;
    const UP = ['NVDA is buying AMD chips. Genius.', 'CEO said "AI" 94 times', 'My uncle just sold everything', 'A toaster now ships with a GPU', 'Lisa smiled at a spreadsheet', 'The data center drank another lake', 'TV guy screamed SELL', 'Earnings beat by one nugget', 'Tuna barked twice', 'Analyst had the chart upside down', 'Gamers found five dollars', 'Insider buying (it is Zek)', 'An intern typed BUY in all caps', 'New chip. Same chip. Bigger number.', 'Somebody said "to the moon" at a funeral', 'The robot vacuum wants more RAM', 'Two bears got married. Bulls now.', 'Company pays itself. Revenue doubles.'];
    const DN = ['The Fed cleared its throat', 'My uncle just bought', 'TV guy screamed BUY', 'CEO said "headwinds"', 'Someone actually read the 10-K', 'NVIDIA sneezed', 'An intern unplugged the cloud', 'The AI wrote a poem instead', 'Tariffs on the tariffs', 'A bear. An actual bear. In the lobby.', 'The chips were sour cream flavor', 'Tuna looked away', 'The moon has been postponed', 'Analyst stubbed his toe', 'The CFO is "taking some time"', 'Everybody at the gym is long', 'Mercury is in retrograde and in tech', 'The dip has a dip'];
    const YES = ['Genius.', 'Called it.', 'The hood knows.', 'Not financial advice.', 'He does not even blink.', 'The SEC has questions.', 'Oracle behavior.', 'Ben is calling. Ignore.'], deal = L => { let bag = []; return () => { if (!bag.length) bag = [...L].sort(() => Math.random() - .5); return bag.pop(); }; }, up = deal(UP), dn = deal(DN), yes = deal(YES);
    const next = () => { dir = run >= 2 ? -last : pick([-1, 1]); run = dir === last ? run + 1 : 1; last = dir; st = 'read'; w = k < FAST ? 3.6 : 2.2; q('#sg').innerHTML = (dir > 0 ? '&#9650; ' : '&#9660; ') + (dir > 0 ? up : dn)(); q('#sg').style.color = dir > 0 ? '#4dff94' : '#ff8a8a'; };
    const clock = () => { if (k < FAST) { const m = 570 + k / FAST * 385, h = Math.floor(m / 60); q('#ck').textContent = `${(h - 1) % 12 + 1}:${String(Math.floor(m % 60)).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; } else { const sec = Math.round((k - FAST) / (N - FAST) * 300); q('#ck').textContent = sec >= 300 ? '4:00 PM' : `3:${55 + Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} PM`; } };
    const trade = (side, auto) => {
      if (st !== 'read') return; const ok = side === dir; st = 'move'; w = k < FAST ? .75 : .42; marks.push([P.length - 1, side]);
      if (!ok) { sfx.tick(); mood('angry'); pop('HEDGED', '#9fd0ff', mg); q('#sg').textContent = 'Zek hedged. Still flat.'; return; }
      k++; const was = cash; cash = k >= N ? 1e13 : Math.round(Math.pow(10, lerp(A, 13, k / N)) * rand(.93, 1.07)); base = 140 + Math.sin(k * 1.3) * 16; q('#sg').textContent = yes(); q('#sg').style.color = '#ffcf4a'; clock(); mood(k > 8 ? 'happy' : 'smug'); sfx.cash(); shake(.015 + k * .003); pop('+' + fmt(cash - was), '#4dff94', mg); FX.emit(V(0, 1.6, .4), { n: 4 + k, color: [0x2fff8a, 0xffd34a], speed: 3, life: 1, size: .12, g: 3 });
      if (k === FAST) { q('#sg').textContent = 'LAST 5 MINUTES'; sfx.alarm(); w = 1; } if (auto) q('#sg').textContent = 'Zek saw it coming.';
      if (k >= N) { st = 'end'; end = 2.8; shown = cash = 1e13; q('#bl').textContent = '$10,000,000,000,000'; setMoney(1e13); q('#sg').innerHTML = '&#128276; CLOSING BELL'; q('#b').disabled = q('#s').disabled = true; sfx.bell(); sfx.fanfare(); pop('$10,000,000,000,000', '#4dff94', mg); }
    };
    q('#b').onclick = () => trade(1); q('#s').onclick = () => trade(-1); mg.key({ KeyC: () => trade(1), ArrowUp: () => trade(1), KeyP: () => trade(-1), ArrowDown: () => trade(-1) }); next();
    mg.update(dt => {
      if (st === 'end') { if ((end -= dt) <= 0) return done(); } else if ((w -= dt) <= 0) { if (st === 'read') trade(dir, true); else next(); }
      if (st !== 'end') { shown = Math.abs(cash - shown) < 1 ? cash : damp(shown, cash, 9, dt); q('#bl').textContent = fmt(shown); setMoney(shown); }
      if ((tick += dt) > .05) { tick = 0; const v = st === 'move' ? 5.5 : st === 'read' ? 1.1 : 0; price = marks.length ? Math.max(60, price + (base - price) * .06 + dir * v * .55 + rand(-.9, .9)) : 140 + rand(-.45, .45); /* opens at $140 and waits there for the first trade */ if (st === 'end') price = damp(price, 140, 3, .05); P.push(price); q('#px').textContent = 'AMD $' + Math.round(price); }
      const W = 640, H = 620, st0 = Math.max(0, P.length - 96), D = P.slice(st0), lo = Math.min(...D) - 4, hi = Math.max(...D) + 4, X = i => i / 95 * (W - 60), Y = v => H - 40 - (v - lo) / (hi - lo) * (H - 90); g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * H / 6); g.lineTo(W, i * H / 6); g.stroke(); }
      const col = dir > 0 ? '#4dff94' : '#ff5b5b'; g.strokeStyle = col; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); D.forEach((v, i) => g.lineTo(X(i), Y(v))); g.stroke(); g.lineTo(X(D.length - 1), H); g.lineTo(0, H); g.globalAlpha = .14; g.fillStyle = col; g.fill(); g.globalAlpha = 1; const ex = X(D.length - 1), ey = Y(price); g.beginPath(); g.arc(ex, ey, 12, 0, TAU); g.fill();
      for (const [i, sd] of marks) if (i >= st0) { const x = X(i - st0), y = Y(P[i]) + sd * 34; g.fillStyle = sd > 0 ? '#2fbf6b' : '#ff4b4b'; g.beginPath(); g.moveTo(x, y - sd * 20); g.lineTo(x - 15, y + sd * 6); g.lineTo(x + 15, y + sd * 6); g.fill(); }
      if (st === 'read') { const b = 1 + Math.sin(G.time * 10) * .1, x = W / 2, y = H / 2; g.save(); g.translate(x, y); g.scale(b, b * dir); g.globalAlpha = .3; g.fillStyle = col; g.beginPath(); g.moveTo(0, -120); g.lineTo(105, 0); g.lineTo(45, 0); g.lineTo(45, 115); g.lineTo(-45, 115); g.lineTo(-45, 0); g.lineTo(-105, 0); g.fill(); g.restore(); }
    });
  });
}
