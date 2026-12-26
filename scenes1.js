// Earth -> Arkansas -> mansion -> gaming room -> rage -> Segway + 0DTE calls
import { THREE, V, G, C, FX, $, TAU, ease, rand, pick, clamp, lerp, damp, newScene, shot, camTo, fly, orbit, onUpdate, tween, wait, fade, cine, hint, say, reveal, ui, minigame, setMoney, fmt, pop, shake, music, sfx, setBloom } from './core.js';
import * as K from './models.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, sign, lamp } = K;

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

function earth(s) {
  const g = grp(0, 0, 0, s); const X = (l, w) => (l + 180) / 360 * w, Y = (l, h) => (90 - l) / 180 * h;
  const rm = tex(2048, 1024, (c, W, H) => { c.fillStyle = '#555'; c.fillRect(0, 0, W, H); });
  const map = tex(4096, 2048, (c, W, H) => {
    const o = c.createLinearGradient(0, 0, 0, H); o.addColorStop(0, '#0d3d63'); o.addColorStop(.5, '#0b5488'); o.addColorStop(1, '#0a3357'); c.fillStyle = o; c.fillRect(0, 0, W, H);
    LAND.forEach(p => {
      const r = rough(p, 1.1); const path = () => { c.beginPath(); r.forEach(q => c.lineTo(X(q[0], W), Y(q[1], H))); c.closePath(); };
      path(); c.strokeStyle = 'rgba(70,190,210,.32)'; c.lineWidth = 22; c.lineJoin = 'round'; c.stroke(); c.save(); path(); c.clip();
      const l = c.createLinearGradient(0, 0, 0, H); [[0, '#f2f5f7'], [.1, '#e9eef0'], [.17, '#6d8258'], [.27, '#3f7a3c'], [.34, '#7c8f45'], [.4, '#c2a263'], [.46, '#6f8f3c'], [.52, '#2c7a36'], [.6, '#5b8f3f'], [.68, '#b08f55'], [.76, '#5f7f45'], [1, '#fff']].forEach(q => l.addColorStop(...q)); c.fillStyle = l; c.fillRect(0, 0, W, H);
      const xs = r.map(q => X(q[0], W)), ys = r.map(q => Y(q[1], H)), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (let i = 0; i < 1100; i++) { c.fillStyle = pick(['rgba(20,70,25,.17)', 'rgba(150,125,70,.15)', 'rgba(90,130,60,.17)', 'rgba(60,50,30,.12)']); c.beginPath(); c.ellipse(rand(x0, x1), rand(y0, y1), rand(3, 17), rand(3, 9), rand(3), 0, TAU); c.fill(); } c.restore();
    });
    c.fillStyle = '#f4f8fa'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 40) c.lineTo(x, Y(-72 + Math.sin(x * .01) * 3 + rand(-1.5, 1.5), H)); c.lineTo(W, H); c.fill();
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(10, 96, 64), new THREE.MeshStandardMaterial({ map, roughness: .62 })));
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
  const ct = tex(2048, 1024, (c, W, H) => { for (let i = 0; i < 420; i++) { const x = rand(W), y = H * (.5 + rand(-.42, .42)); if (x > W * .2 && x < W * .3 && y > H * .24 && y < H * .38) continue; for (let k = 0; k < 9; k++) { const X1 = x + rand(-75, 75), Y1 = y + rand(-13, 13), r = rand(6, 30); const q = c.createRadialGradient(X1, Y1, 0, X1, Y1, r); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(X1 - r, Y1 - r, r * 2, r * 2); } } });
  g.clouds = new THREE.Mesh(new THREE.SphereGeometry(10.13, 64, 48), new THREE.MeshStandardMaterial({ map: ct, transparent: true, depthWrite: false })); g.add(g.clouds);
  const at = new THREE.Mesh(new THREE.SphereGeometry(10.9, 64, 48), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n;varying vec3 p;void main(){float f=pow(clamp(dot(n,normalize(p)),0.,1.),2.6);gl_FragColor=vec4(.25,.6,1.,1.)*f*1.7;}' })); s.add(at);
  const pin = grp(0, 0, 0, g); pin.position.copy(dir(...LR).multiplyScalar(10.01)); pin.quaternion.setFromUnitVectors(V(0, 1, 0), dir(...LR)); const pm = glow(0x3dff8b, 2.4); const cone = K.M(new THREE.ConeGeometry(.022, .07, 16), pm, 0, .035, 0, pin); cone.rotation.x = Math.PI; sph(.03, pm, 0, .09, 0, pin); g.pin = pin; pin.visible = false;
  return g;
}
export function stars(s, n = 1800, r = 900) { const p = []; for (let i = 0; i < n; i++) { const v = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(r); p.push(v.x, v.y, v.z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false })); s.add(m); return m; }

export async function titleScene(onChapters) {
  const s = newScene({ bg: 0x03040a, amb: .16, env: .05, sun: 3.4, sunPos: [-40, 18, 40], area: 1 }); stars(s); setBloom(.3, .95);
  const e = earth(s); let spin = 1; e.rotation.y = -1.2; onUpdate(dt => { e.rotation.y += dt * .03 * spin; e.clouds.rotation.y += dt * .006; }); music('space');
  shot([-8, 3, 33], [-9, 0, 0], 40); fade(0, 1.4); document.body.classList.add('nohud');
  const t = ui(`<h1>ZEK</h1><h2>The Oracle of<br>Little Rock</h2><p>A regular day.</p><div class="row"><button class="btn green" id="go">Start the day</button><button class="btn alt" id="ch">Pick a scene</button></div>`, 'title');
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
  const st = mat(0xd9cfba, { roughness: 1 }); const dr = plane(4, 44, st, 0, .1, 30, s); dr.rotation.x = -Math.PI / 2; const ci = plane(1, 1, st, 0, .16, 15, s); ci.geometry = new THREE.RingGeometry(3.4, 7, 48); ci.rotation.x = -Math.PI / 2;
  cyl(3, 3.2, .7, mat(0xefe8d8), 0, .35, 15, s, 48); cyl(2.7, 2.7, .1, mat(0x3aa7d8, { roughness: .05 }), 0, .7, 15, s, 48); cyl(.8, 1, 1.5, mat(0xefe8d8), 0, 1.1, 15, s);
  const au = K.makeZek(); au.pose('cheer', true); au.update(0); au.root.traverse(o => { if (o.isMesh && o.material !== au.faceMat) o.material = mat(0xf0b92c, { metalness: 1, roughness: .22 }); }); au.root.scale.setScalar(1.7); au.root.position.set(0, 1.8, 15); s.add(au.root);
  for (let i = 0; i < 46; i++) { const a = rand(TAU), r = rand(27, 85), x = Math.cos(a) * r, z = Math.sin(a) * r; if ((Math.abs(x) < 7 && z > 0) || (z > 6 && x > -26 && x < 30)) continue; /* keep the flight path clear */ K.tree(x, z, rand(1.3, 2.9), s, pick([0x2f7a3c, 0x3f8a3a, 0x276b3a])); } for (let i = 0; i < 9; i++) for (const k of [-1, 1]) rbox(1.4, 1.1, 1.4, .3, mat(0x2c6e37, { roughness: 1 }), k * 3, .55, 23 + i * 2.6, s);
  for (let i = 0; i < 9; i++) { const h = sph(rand(24, 46), mat(0x5d9560, { roughness: 1 }), Math.cos(i / 9 * TAU) * 190, -8, Math.sin(i / 9 * TAU) * 190, s, 1.8, .7, 1); h.castShadow = false; }
  const po = rbox(9, .3, 5, .09, mat(0x35b7e8, { roughness: .04 }), 21, .22, 13, s); rbox(10.4, .3, 6.4, .06, mat(0xf0eadb), 21, .1, 13, s); const car = K.makeVolvo(); car.position.set(-7.5, 0, 13); car.rotation.y = .6; s.add(car);
  for (const k of [-1, 1]) { rbox(1.1, 3.4, 1.1, .08, mat(0xb8a98d), k * 3.2, 1.7, 47, s); sph(.5, mat(0xf0b92c, { metalness: 1, roughness: .25 }), k * 3.2, 3.8, 47, s); } const sg = sign('ORACLE MANOR\nLITTLE ROCK, AR', { w: 6.2, h: 1.7, fg: '#f0c64a', bg: '#143a25', size: 130 }); sg.position.set(7.4, 1.6, 47); s.add(sg);
  onUpdate(() => { for (let i = 0; i < 2; i++) FX.emit(V(0, 4.9, 15), { n: 2, color: 0xbfeaff, speed: 1.2, up: 3.4, g: 9, life: 1.1, size: .16, drag: .1, alpha: .6, glow: false, floor: .7 }); });
  const ct = tex(256, 256, (c, W) => { for (let i = 0; i < 30; i++) { const x = rand(60, 196), y = rand(90, 166), r = rand(20, 56), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } }); for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false })), a = i * 2.4, r = 16 + (i % 7) * 11, k = rand(34, 70); m.scale.set(k, k * .6, 1); m.position.set(8 + Math.cos(a) * r, rand(120, 200), 78 + Math.sin(a) * r); s.add(m); }
  music('chill'); cine(true); shot([12, 250, 120], [2, 0, 24], 42); fade(0, 1.1); hint('Oracle Manor'); sfx.whoosh();
  await fly([[12, 250, 120], [15, 120, 98], [12, 32, 74], [7, 8.5, 54], [-6, 5.4, 40], [-14, 4.6, 28]], [[2, 0, 24], [1, 1, 16], [0, 4, 6], [0, 5, 3], [0, 4.6, 2]], 46, 7.6); hint(''); sfx.whoosh();
  fade(1, 1.1, '#fff'); await fly([[-14, 4.6, 28], [-4, 6.4, 24], [3.6, 6.4, 15], [4.8, 5.3, 7]], [[0, 4.6, 2], [3, 5.2, 3], [4.8, 5.2, 0]], 40, 1.8, ease.in);
}

export function gamingRoom(s, screenDraw) {
  K.room(s, 13, 5, 11, { wall: 0x272b45, floor: mat(0xffffff, { map: K.plankTex([3, 3], [74, 48, 36]), roughness: .45 }), ceil: 0x141624 });
  const wt = K.woodTex([112, 62, 28]), wd = mat(0xffffff, { map: wt, roughness: .38 }), dk = mat(0x4a2712, { roughness: .5 }); const D = grp(0, 0, -2.1, s);
  rbox(5.6, .14, 1.55, .05, wd, 0, .95, 0, D); for (const k of [-1, 1]) { rbox(1.0, .88, 1.3, .03, wd, k * 2.15, .45, 0, D); for (let i = 0; i < 3; i++) { rbox(.86, .24, .04, .015, dk, k * 2.15, .2 + i * .27, .66, D); sph(.03, mat(0xe0b040, { metalness: 1, roughness: .2 }), k * 2.15, .2 + i * .27, .7, D); } } box(5.5, .03, .03, glow(0x9b4dff, 3), 0, .86, .74, D);
  const T = tex(1024, 460, () => { }); const drawT = () => { screenDraw(T.g, 1024, 460, G.time); T.needsUpdate = true; }; drawT();
  const main = K.makeMonitor(1.75, .8, T); main.position.set(0, 1.62, -.5); D.add(main);
  const side = (kind) => tex(512, 320, (c, W, H) => { c.fillStyle = '#0a0f18'; c.fillRect(0, 0, W, H); if (kind) { c.strokeStyle = '#28324a'; for (let i = 0; i < 9; i++) c.strokeRect(0, i * 40, W, 40); let y = 230; for (let i = 0; i < 42; i++) { const n = clamp(y + rand(-26, 24), 30, 280), u = n < y; c.fillStyle = u ? '#2fe07a' : '#ff4b4b'; c.fillRect(8 + i * 12, Math.min(y, n), 8, Math.abs(y - n) + 3); y = n; } c.fillStyle = '#fff'; c.font = '34px Bungee'; c.fillText('AMD 0DTE', 16, 42); } else { c.fillStyle = '#2b2d42'; c.fillRect(0, 0, 130, H); for (let i = 0; i < 8; i++) { c.fillStyle = pick(['#5865f2', '#2fbf6b', '#ff7a45', '#5aa9ff']); c.beginPath(); c.arc(28, 28 + i * 38, 13, 0, TAU); c.fill(); c.fillStyle = '#c9cfe0'; c.fillRect(48, 22 + i * 38, rand(30, 70), 10); c.fillRect(160, 20 + i * 38, rand(80, 310), 12); } } });
  for (const k of [-1, 1]) { const m = K.makeMonitor(1.05, .66, side(k > 0)); m.position.set(k * 1.42, 1.56, -.36); m.rotation.y = -k * .42; D.add(m); }
  const pc = K.makePC(); pc.position.set(2.28, 1.02, -.12); pc.rotation.y = -1.2; D.add(pc); const pc2 = K.makePC(); pc2.position.set(-3.55, 0, .1); pc2.rotation.y = .1; D.add(pc2);
  const kb = rbox(.62, .035, .22, .012, mat(0x101218), -.1, 1.045, .42, D); const keys = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) { const m = glow(0xffffff, 1.6); keys.push([m, i, r]); box(.032, .015, .034, m, -.375 + i * .042, 1.068, .345 + r * .047, D); } rbox(.09, .04, .14, .02, mat(0x15171c), .42, 1.045, .44, D); box(.02, .005, .06, glow(0x2fff8a, 3), .42, 1.068, .43, D); const mp = rbox(1.5, .012, .5, .005, mat(0x14432a), .1, 1.026, .42, D); mp.castShadow = false;
  K.tube([[-1.9, 1.02, -.3], [-1.75, 1.6, -.1], [-1.1, 1.75, .25]], .016, mat(0x111111), D); cyl(.05, .05, .17, mat(0x24262e), -1.05, 1.72, .27, D); const can = K.canProp(); can.position.set(.95, 1.12, .45); D.add(can); const mug = cyl(.06, .05, .13, mat(0xc62f2f), -1.35, 1.09, .4, D);
  const nz = tex(1024, 256, (c, W, H) => { c.textAlign = 'center'; c.font = '104px Bungee'; c.fillStyle = '#ff5fc0'; c.shadowColor = '#ff2ea6'; c.shadowBlur = 24; c.fillText('ORACLE MODE', W / 2, 160); }); const ne = plane(4.4, 1.1, new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: nz, emissiveIntensity: 2.2, map: nz, transparent: true }), 0, 3.35, -5.42, s); ne.castShadow = false;
  for (const [i, k] of ['king', 'space'].entries()) { const p = K.portrait(k); p.position.set(i ? 4.6 : -4.6, 2.9, -5.4); s.add(p); }
  const bd = grp(4.7, 0, 1.9, s); rbox(2.6, .4, 3.4, .08, dk, 0, .3, 0, bd); rbox(2.5, .35, 3.2, .15, mat(0xe9e4f5), 0, .62, 0, bd); rbox(2.55, .22, 2.3, .1, mat(0x1f8f4b, { roughness: 1 }), 0, .76, -.45, bd); rbox(1.0, .22, .6, .1, mat(0xffffff), -.55, .88, 1.2, bd); rbox(1.0, .22, .6, .1, mat(0xffffff), .55, .88, 1.2, bd); rbox(2.7, 1.5, .16, .06, dk, 0, .9, 1.72, bd);
  const rg = K.M(new THREE.CircleGeometry(2, 48), mat(0x3a2a6a, { roughness: 1 }), 0, .012, .2, s); rg.rotation.x = -Math.PI / 2; const wn = plane(2.2, 2.2, glow(0xbfe2ff, 1.3), -6.46, 2.6, .6, s); wn.rotation.y = Math.PI / 2; for (const a of [[.06, 2.3, 0, 0], [.06, .06, 0, 0]]) { box(.05, 2.3, .07, mat(0xffffff), -6.44, 2.6, .6, s); box(.05, .07, 2.3, mat(0xffffff), -6.44, 2.6, .6, s); }
  lamp(s, 0xff4fc3, 9, -3.5, 3, -3.6, 11); lamp(s, 0x3f7bff, 16, 3.8, 3, -3.4, 11); lamp(s, 0xffd9b0, 15, 0, 4.3, 2.4, 12); lamp(s, 0xfff0dd, 3.4, 0, 1.7, -1.7, 4);
  let last = 0; onUpdate((dt, t) => { pc.update(dt, t); pc2.update(dt, t); keys.forEach(([m, i, r]) => m.emissive.setHSL((t * .25 + i * .05 + r * .03) % 1, 1, .5)); if (t - last > .08 || t < last) { last = t; drawT(); } });
  const seat = grp(0, 0, .02, s); seat.rotation.y = Math.PI; const chair = K.makeChair(); seat.add(chair); return { seat, chair, desk: D, main };
}
export function poeScreen(c, W, H, t) { // attract screen for the in-game game
  const g = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W / 2); g.addColorStop(0, '#4a3426'); g.addColorStop(1, '#090607'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { const a = i * 2.4 + t * .4, r = 90 + (i * 53 % 220), x = W / 2 + Math.cos(a) * r * 1.6, y = H / 2 + Math.sin(a) * r * .7; c.fillStyle = '#5d6b3a'; c.beginPath(); c.arc(x, y, 13, 0, TAU); c.fill(); c.fillStyle = '#ff3b1a'; c.fillRect(x - 5, y - 3, 3, 3); c.fillRect(x + 3, y - 3, 3, 3); }
  for (let i = 0; i < 9; i++) { const a = t * 3 + i * .7; c.fillStyle = `rgba(255,${140 + i * 10},40,.85)`; c.beginPath(); c.arc(W / 2 + Math.cos(a) * (40 + i * 18), H / 2 + Math.sin(a) * (24 + i * 10), 9, 0, TAU); c.fill(); }
  c.fillStyle = '#1f8f4b'; c.beginPath(); c.arc(W / 2, H / 2, 23, 0, TAU); c.fill(); c.fillStyle = '#f3cfaa'; c.beginPath(); c.arc(W / 2, H / 2 + 3, 16, 0, TAU); c.fill(); c.fillStyle = '#b3100f'; c.beginPath(); c.arc(70, H - 66, 54, 0, TAU); c.fill(); c.fillStyle = '#1b45c9'; c.beginPath(); c.arc(W - 70, H - 66, 54, 0, TAU); c.fill(); for (let i = 0; i < 8; i++) { c.fillStyle = '#2a2015'; c.fillRect(W / 2 - 230 + i * 58, H - 62, 50, 50); }
  c.fillStyle = '#e8c878'; c.font = '800 30px Cinzel'; c.textAlign = 'center'; c.fillText('PATH OF EXILE', W / 2, 44);
}

export async function bedroomScene() {
  const s = newScene({ bg: 0x0b0d18, amb: .45, env: .28, sun: .55, sunPos: [-5, 6, 5], area: 8 }); const R = gamingRoom(s, poeScreen); setBloom(.5, .95);
  const z = K.makeZek(); z.pose('sit', true); z.root.position.set(0, .14, .02); R.seat.add(z.root); onUpdate(dt => { z.update(dt); z.joints.eR.rotation.z = Math.sin(G.time * 17) * .07; z.joints.eL.rotation.z = Math.sin(G.time * 21) * .05; });
  const cl = grp(-1.62, 1.03, .34, R.desk); cl.rotation.y = .35; rbox(.44, .24, .16, .05, mat(0x15171c, { roughness: .3 }), 0, .13, 0, cl); const face = sign('8:59', { w: .38, h: .18, fg: '#ff3b2a', bg: '#140302', size: 330, em: 1.6 }); face.position.set(0, .13, .083); cl.add(face); const bell = sph(.045, glow(0xff3b2a, 2), 0, .27, 0, cl); const stk = sign('BEDTIME', { w: .3, h: .09, fg: '#111', bg: '#ffe27a', size: 200 }); stk.position.set(.05, .035, .095); stk.rotation.z = .06; cl.add(stk);
  for (let i = 0; i < 9; i++) { const c = K.canProp(); c.position.set(-2.62 + (i % 3) * .14, 1.12 + Math.floor(i / 3) * .2, .3 + (i % 2) * .05); R.desk.add(c); } let ring = 0; onUpdate((dt, t) => { cl.position.x = -1.62 + (ring ? rand(-.012, .012) : 0); cl.rotation.z = ring ? Math.sin(t * 60) * .07 : 0; bell.visible = !ring || Math.sin(t * 24) > 0; });
  music('chill'); cine(true); shot([-4.6, 3.6, 4.4], [0, 1.2, -1], 48); fade(0, .9);
  await camTo([-2.6, 1.7, 1.9], [.2, 1.35, -1.4], 46, 2.4); await camTo([1.75, 1.75, .4], [2.2, 1.55, -2.3], 40, 2.2); hint('NVIDIA + AMD'); await wait(1.4); hint('');
  await camTo([-1.15, 1.85, -1.5], [.1, 1.4, .1], 44, 1.6);
  await reveal(z, 'ZEK', 'The Oracle of Little Rock', '#2fbf6b', { dist: 1.95, side: .42, up: .12 });
  shot([-1.0, 1.55, -.75], [-1.62, 1.17, -1.8], 38); ring = 1; sfx.alarm(); camTo([-1.2, 1.4, -1.05], [-1.62, 1.17, -1.8], 34, 1.6); await wait(1.5); await say('zek', "9 AM. That's my bedtime alarm."); ring = 0; sfx.thunk(); shake(.05); await wait(.3);
  shot([1.6, 2.1, .9], [4.7, .7, 1.9], 44); hint('Bed: never used'); await camTo([2.3, 1.8, .8], [4.7, .7, 1.9], 42, 1.9, ease.soft); hint('');
  shot([-1.0, 1.8, -1.45], [.05, 1.45, .1], 40); z.setFace('smug'); await say('zek', "I've been up since Tuesday. One map before the market opens.", { char: z }); z.setFace('w');
  await camTo([-.75, 1.85, .95], [0, 1.62, -2.5], 44, 1.3); sfx.whoosh(); fade(1, .9, '#000'); await camTo([0, 1.63, -2.05], [0, 1.62, -2.6], 40, 1, ease.in);
}

export async function rageScene() {
  const s = newScene({ bg: 0x0b0d18, amb: .45, env: .28, sun: .55, sunPos: [-5, 6, 5], area: 8 }); const R = gamingRoom(s, (c, W, H) => { c.fillStyle = '#160404'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.fillStyle = '#c61d1d'; c.font = '800 92px Cinzel'; c.fillText('YOU HAVE DIED', W / 2, H / 2); c.fillStyle = '#d9c79b'; c.font = '500 30px Cinzel'; c.fillText('You have lost 10% of your experience', W / 2, H / 2 + 58); }); setBloom(.5, .95);
  const z = K.makeZek(); z.pose('sit', true); z.root.position.set(0, .14, .02); R.seat.add(z.root); let steam = 0; const w = V();
  onUpdate(dt => { z.update(dt); if (steam) { z.head.getWorldPosition(w); const q = z.root.getWorldQuaternion(new THREE.Quaternion()); for (const k of [-1, 1]) { const d = V(k, .25, 0).applyQuaternion(q); FX.emit(w.clone().addScaledVector(d, .52), { n: 1, color: 0xf4f4f4, speed: .2, life: .8, size: .22, grow: 3, glow: false, alpha: .5 * steam, dir: d.multiplyScalar(2.4), spread: .03 }); } z.head.position.x = rand(-.012, .012) * steam; } });
  music(null); cine(true); z.setFace('shock'); shot([-.35, 1.7, -1.75], [0, 1.5, .1], 34); await fade(0, .3); await camTo([-.25, 1.62, -1.35], [0, 1.5, .1], 30, 2.1, ease.lin);
  await say('zek', '...', { char: z }); z.setFace('angry'); steam = .5; sfx.steam(); tween(1.4, k => z.red(k)); const ch = ui('', 'chat ragechat'), says = [['LeagueStartLarry', 'skill issue'], ['xX_RNGesus_Xx', 'lmao'], ['HardcoreHank', 'uninstall'], ['TouchedGrassOnce', 'cap your res'], ['MirrorMike', 'L2P'], ['LeagueStartLarry', 'skill issue'], ['UberCarryBot', 'WTS carry 5 div']]; const post = async n => { for (let i = 0; i < n && says.length; i++) { const [a, b] = says.shift(), d = document.createElement('div'); d.innerHTML = `<b>${a}:</b> ${b}`; ch.appendChild(d); sfx.tick(); await wait(.32); } }; await post(2); await say('zek', 'That was lag.', { char: z }); await post(2);
  z.setFace('rage'); steam = 1.4; sfx.steam(); music('boss'); shake(.12); C.pos.set(.42, 1.28, -1.72); C.look.set(0, 1.45, .1); C.fov = 38; await say('zek', 'THAT WAS LAAAAAG!', { char: z, shout: true }); post(3); z.setFace('angry'); await say('zek', 'Worst game ever made. Uninstalled.', { char: z }); hint('4,000 hours played'); z.setFace('rage'); await wait(.6); hint('');
  z.pose('rage'); for (let i = 0; i < 3; i++) { z.speed = 26; z.pose('hold'); await wait(.16); sfx.boom(); shake(.16); FX.emit(V(0, 1.1, -1.4), { n: 12, color: 0xffd27a, speed: 3, life: .5, size: .1, g: 6 }); z.pose('rage'); await wait(.2); } z.speed = 10;
  // hop off the chair
  const wp = z.root.getWorldPosition(V()); s.add(z.root); z.root.position.copy(wp); z.root.rotation.y = Math.PI; z.pose('jump'); sfx.dash(); camTo([3.6, 2, 4.4], [0, 1, 1.2], 48, .5, ease.expo);
  tween(1.6, k => { R.seat.rotation.y = Math.PI + k * 13; R.seat.position.z = .02 - k * .3; }, ease.out);
  const sg = K.makeSegway(); sg.position.set(-1.6, 0, 2.7); sg.rotation.y = Math.PI * .5; s.add(sg); const p0 = z.root.position.clone(), p1 = V(-1.6, .31, 2.7); await tween(.75, k => { z.root.position.lerpVectors(p0, p1, k); z.root.position.y += Math.sin(k * Math.PI) * 1.3; z.root.rotation.y = lerp(Math.PI, Math.PI * .5, k) + k * TAU; }, ease.lin);
  sfx.slam(); shake(.1); z.pose('ride'); FX.emit(p1, { n: 14, color: 0xcccccc, speed: 2, life: .5, size: .2, glow: false, alpha: .5 }); await wait(.3); steam = .6; ch.remove(); await say('zek', "I'm going to the kitchen.", { char: z });
  sfx.dash(); tween(1.3, k => { sg.position.x = -1.6 + k * 8; z.root.position.x = sg.position.x; sg.roll(.1); }, ease.in); await wait(.55); await fade(1, .6, '#000');
}

// ---------- hallway ----------
export function hallway(s) {
  const len = 40, seg = grp(0, 0, 0, s), wall = mat(0x6b1f2a, { roughness: .9 }), wh = mat(0xf0e9da, { roughness: .6 }), au = mat(0xd9a932, { metalness: .9, roughness: .3 }), fl = mat(0xffffff, { map: K.marbleTex([1, 8]), roughness: .16 });
  for (let n = -1; n < 2; n++) {
    const g = grp(0, 0, n * len, seg); const f = plane(5.4, len, fl, 0, 0, 0, g); f.rotation.x = -Math.PI / 2; f.castShadow = false; const cp = plane(1.9, len, mat(0x8a1626, { roughness: 1 }), 0, .012, 0, g); cp.rotation.x = -Math.PI / 2; cp.castShadow = false; for (const k of [-1, 1]) { const e = plane(.07, len, au, k * .9, .018, 0, g); e.rotation.x = -Math.PI / 2; e.castShadow = false; const w = plane(len, 4.6, wall, k * 2.7, 2.3, 0, g); w.rotation.y = -k * Math.PI / 2; w.castShadow = false; box(.06, 1, len, wh, k * 2.68, .5, 0, g); box(.1, .1, len, au, k * 2.66, 1.03, 0, g); box(.16, .2, len, wh, k * 2.62, 4.5, 0, g); } const c = plane(5.4, len, wh, 0, 4.6, 0, g); c.rotation.x = Math.PI / 2; c.castShadow = false;
    for (let i = 0; i < 5; i++) { const z = -16 + i * 8; for (const k of [-1, 1]) { cyl(.17, .2, 4.4, wh, k * 2.5, 2.2, z + 4, g, 16); rbox(.5, .16, .5, .03, au, k * 2.5, 4.4, z + 4, g); const p = K.portrait(['mona', 'king', 'space', 'chart'][(i + (k > 0 ? 2 : 0)) % 4]); p.scale.setScalar(1.25); p.position.set(k * 2.63, 2.55, z); p.rotation.y = -k * Math.PI / 2; g.add(p); if (i % 2) { cyl(.18, .22, .9, wh, k * 2.25, .45, z + 1.9, g, 14); const v = K.M(new THREE.LatheGeometry([[0, 0], [.1, 0], [.19, .17], [.15, .34], [.07, .42], [.1, .5]].map(q => new THREE.Vector2(...q)), 20), mat(pick([0x2f6fc0, 0xe9e4d6, 0x2f9a68]), { roughness: .15, side: 2 }), k * 2.25, .9, z + 1.9, g); } } const ch = grp(0, 3.75, z, g); cyl(.02, .02, .8, au, 0, .45, 0, ch, 6); const r = K.M(new THREE.TorusGeometry(.42, .025, 8, 28), au, 0, 0, 0, ch); r.rotation.x = Math.PI / 2; for (let q = 0; q < 7; q++) sph(.05, glow(0xffd9a0, 4), Math.cos(q / 7 * TAU) * .42, .09, Math.sin(q / 7 * TAU) * .42, ch); }
  }
  lamp(s, 0xffd3a0, 14, 0, 3.4, 3, 13); lamp(s, 0xffd3a0, 18, 0, 3.4, -5, 13); lamp(s, 0xffe6c4, 2.5, 0, 2, 3.4, 7); let off = 0; return { seg, roll: d => { off = (off + d) % len; seg.position.z = -off; } };
}

export async function tradeScene() {
  const s = newScene({ bg: 0x1a0d10, fog: [0x1a0d10, 18, 46], amb: .75, env: .4, sun: .5, sunPos: [2, 8, 4], area: 6 }); const H = hallway(s); setBloom(.35, 1);
  for (let n = -1; n < 2; n++) for (const [q, zz] of [['KITCHEN 2 MI', -6], ['KITCHEN 1 MI', 14]]) { const b = grp(-1.15, 3.35, n * 40 + zz, H.seg); rbox(1.9, .5, .06, .02, mat(0x0f6b3a), 0, 0, 0, b); const t = sign(q, { w: 1.7, h: .36, size: 170 }); t.position.z = .036; b.add(t); for (const k of [-1, 1]) cyl(.015, .015, 1, mat(0xd9a932, { metalness: 1, roughness: .3 }), k * .8, .72, 0, b, 6); }
  const z = K.makeZek(), sg = K.makeSegway(), rider = grp(0, 0, 0, s); rider.add(sg, z.root); z.root.position.set(0, .31, -.02); z.pose('ride', true); z.setFace('angry'); z.red(.7); let sp = 7; const ph = K.phoneProp(); ph.visible = false; z.hold(ph);
  onUpdate((dt, t) => { z.update(dt); H.roll(sp * dt); sg.roll(sp * dt); rider.position.x = Math.sin(t * .8) * .35; rider.rotation.z = -Math.cos(t * .8) * .06; rider.rotation.x = .05; });
  cine(true); music('trade'); shot([2, .5, 6.4], [0, 1.2, 0], 44); fade(0, .6); await camTo([-1.9, 1.5, 3.5], [0, 1.25, 0], 44, 3, ease.soft); z.pose('phoneRide'); ph.visible = true; z.headX = .12; z.red(0); z.setFace('smug'); await say('zek', "Long way to the kitchen. Time to trade.", { char: z });
  camTo(innerWidth > innerHeight ? [1.25, 1.55, 3.4] : [0, 2.1, 4.2], innerWidth > innerHeight ? [1.0, 1.15, 0] : [0, .7, 0], 46, 1.2); const mood = m => { z.setFace(m); };
  await tradeGame(mood); setMoney(1e13); G.stats.trade = 'Up $10,000,000,000,000'; ph.visible = false; z.headX = 0; z.pose('cheer'); z.setFace('happy'); cine(true); sfx.cheer(); FX.emit(V(0, 2.5, 0), { n: 70, color: [0x2fff8a, 0xffd34a], speed: 4, life: 2.2, size: .16, g: 2 });
  await orbit([0, 1.2, 0], 3.3, .5, -.6, .7, 2.8, 42); z.pose('ride'); z.setFace('smug'); await say('zek', 'Regular day.', { char: z }); hint('Regular day of profit for Zek.'); await camTo([0, .7, 2.1], [0, 1.5, 0], 38, 1.9, ease.soft); hint("That's why they call him the Oracle of Little Rock."); await wait(2.2); hint(''); await fade(1, .5, '#000');
}

// Read the chart, call it or put it. Every correct trade compounds; the last one lands exactly on ten trillion at the bell.
function tradeGame(mood) {
  return minigame({ title: 'PUTS & CALLS', how: 'Up? Call. Down? Put.', art: 'trade' }, (mg, done) => {
    const d = mg.ui(`<div class="t"><span id="ck">9:30 AM</span><span>AMD 0DTE</span><span>5G</span></div><div class="bal up" id="bl"></div><canvas width="640" height="620"></canvas><div class="sig" id="sg"></div><div class="row"><button class="btn green" id="b">&#9650; Call</button><button class="btn red" id="s">&#9660; Put</button></div>`, 'phone');
    const q = i => d.querySelector(i), c = q('canvas'), g = c.getContext('2d'), N = 16, FAST = 11, A = Math.log10(25000), P = [210], marks = []; let k = 0, cash = 25000, shown = 25000, price = 210, dir = 1, st = 'read', w = 0, tick = 0, run = 0, last = 0, end = 0;
    const UP = ['&#128640; Chips sold out', '&#128002; Bulls', '&#128200; Earnings beat', '&#129297; NVIDIA buys AMD chips', '&#128154; Lisa smiled'], DN = ['&#128059; Bears', '&#127974; The Fed spoke', '&#128201; Rate hike', '&#129319; NVIDIA sneezed', '&#128561; Tariffs'];
    const next = () => { dir = run >= 2 ? -last : pick([-1, 1]); run = dir === last ? run + 1 : 1; last = dir; st = 'read'; w = k < FAST ? 3.6 : 2.2; q('#sg').innerHTML = pick(dir > 0 ? UP : DN); q('#sg').style.color = dir > 0 ? '#4dff94' : '#ff8a8a'; };
    const clock = () => { if (k < FAST) { const m = 570 + k / FAST * 385, h = Math.floor(m / 60); q('#ck').textContent = `${(h - 1) % 12 + 1}:${String(Math.floor(m % 60)).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; } else { const sec = Math.round((k - FAST) / (N - FAST) * 300); q('#ck').textContent = sec >= 300 ? '4:00 PM' : `3:${55 + Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} PM`; } };
    const trade = (side, auto) => {
      if (st !== 'read') return; const ok = side === dir; st = 'move'; w = k < FAST ? .75 : .42; marks.push([P.length - 1, side]);
      if (!ok) { sfx.tick(); mood('angry'); pop('HEDGED', '#9fd0ff', mg); q('#sg').textContent = 'Zek hedged. Still flat.'; return; }
      k++; const was = cash; cash = k >= N ? 1e13 : Math.round(Math.pow(10, lerp(A, 13, k / N)) * rand(.93, 1.07)); clock(); mood(k > 8 ? 'happy' : 'smug'); sfx.cash(); shake(.015 + k * .003); pop('+' + fmt(cash - was), '#4dff94', mg); FX.emit(V(0, 1.6, .4), { n: 4 + k, color: [0x2fff8a, 0xffd34a], speed: 3, life: 1, size: .12, g: 3 });
      if (k === FAST) { q('#sg').textContent = 'LAST 5 MINUTES'; sfx.alarm(); w = 1; } if (auto) q('#sg').textContent = 'Zek saw it coming.';
      if (k >= N) { st = 'end'; end = 2.8; shown = cash = 1e13; q('#bl').textContent = '$10,000,000,000,000'; setMoney(1e13); q('#sg').innerHTML = '&#128276; CLOSING BELL'; q('#b').disabled = q('#s').disabled = true; sfx.bell(); sfx.fanfare(); pop('$10,000,000,000,000', '#4dff94', mg); }
    };
    q('#b').onclick = () => trade(1); q('#s').onclick = () => trade(-1); mg.key({ KeyC: () => trade(1), ArrowUp: () => trade(1), KeyP: () => trade(-1), ArrowDown: () => trade(-1) }); next();
    mg.update(dt => {
      if (st === 'end') { if ((end -= dt) <= 0) return done(); } else if ((w -= dt) <= 0) { if (st === 'read') trade(dir, true); else next(); }
      if (st !== 'end') { shown = Math.abs(cash - shown) < 1 ? cash : damp(shown, cash, 9, dt); q('#bl').textContent = fmt(shown); setMoney(shown); }
      if ((tick += dt) > .05) { tick = 0; const v = st === 'move' ? 5.5 : st === 'read' ? 1.1 : 0; price = Math.max(60, price + (210 - price) * .012 + dir * v + rand(-1.5, 1.5)); P.push(price); }
      const W = 640, H = 620, st0 = Math.max(0, P.length - 96), D = P.slice(st0), lo = Math.min(...D) - 6, hi = Math.max(...D) + 6, X = i => i / 95 * (W - 60), Y = v => H - 40 - (v - lo) / (hi - lo) * (H - 90); g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * H / 6); g.lineTo(W, i * H / 6); g.stroke(); }
      const col = dir > 0 ? '#4dff94' : '#ff5b5b'; g.strokeStyle = col; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); D.forEach((v, i) => g.lineTo(X(i), Y(v))); g.stroke(); g.lineTo(X(D.length - 1), H); g.lineTo(0, H); g.globalAlpha = .14; g.fillStyle = col; g.fill(); g.globalAlpha = 1; const ex = X(D.length - 1), ey = Y(price); g.beginPath(); g.arc(ex, ey, 12, 0, TAU); g.fill();
      for (const [i, sd] of marks) if (i >= st0) { const x = X(i - st0), y = Y(P[i]) + sd * 34; g.fillStyle = sd > 0 ? '#2fbf6b' : '#ff4b4b'; g.beginPath(); g.moveTo(x, y - sd * 20); g.lineTo(x - 15, y + sd * 6); g.lineTo(x + 15, y + sd * 6); g.fill(); }
      if (st === 'read') { const b = 1 + Math.sin(G.time * 10) * .1, x = W / 2, y = H / 2; g.save(); g.translate(x, y); g.scale(b, b * dir); g.globalAlpha = .3; g.fillStyle = col; g.beginPath(); g.moveTo(0, -120); g.lineTo(105, 0); g.lineTo(45, 0); g.lineTo(45, 115); g.lineTo(-45, 115); g.lineTo(-45, 0); g.lineTo(-105, 0); g.fill(); g.restore(); }
    });
  });
}
