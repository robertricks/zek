// The Bull (a tank with horns), the Hedge Suit, the robot bears, and the battle between them.
// Everything faces +z. Speeds are metres per second.
import { THREE, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, damp, cam, toScreen, onUpdate, tween, onEnd, minigame, pop, shake, hitstop, sfx } from './core.js';
import { loadGuns, tankMotor } from './audio.js';
import { body, contact, resolve } from './tank-contact.js';
import { startFarmers } from './valley-farmers.js';
import { makeFire } from './fireball.js';
import * as K from './models.js';
const { mat, glow, box, rbox, cyl, sph, tex, grp, sign, tube, M, fuse } = K;
const COARSE = matchMedia('(pointer:coarse)').matches;

// ---------- parts ----------
// A side profile [z, y] given a width.
const side = (P, w, m, x, p, bev = .06) => { const s = new THREE.Shape(); P.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3 }); g.translate(0, 0, -(w - bev * 2) / 2); const o = M(g, m, x, 0, 0, p); o.rotation.y = -Math.PI / 2; return o; };
// A tube that thins out toward its end: horns.
function taper(pts, r0, r1, m, p) { const c = new THREE.CatmullRomCurve3(pts.map(q => V(...q))), S = 26, R = 14, g = new THREE.TubeGeometry(c, S, 1, R), a = g.attributes.position, q = V(), o = V(); for (let j = 0; j <= S; j++) { c.getPointAt(j / S, o); const k = lerp(r0, r1, (j / S) ** 1.25); for (let i = 0; i <= R; i++) { const n = j * (R + 1) + i; q.fromBufferAttribute(a, n).sub(o).multiplyScalar(k).add(o); a.setXYZ(n, q.x, q.y, q.z); } } g.computeVertexNormals(); return M(g, m, 0, 0, 0, p); }
// Track shoes follow the whole loop, including the grouser on the outside
// of each link. Opposite runs have opposite orientations.
function loop(u,L,R) {
  let d=((u%1)+1)%1*(2*L+TAU*R);
  if (d<L) return [L/2-d,0,0];
  d-=L;
  if (d<Math.PI*R) return [-L/2-Math.sin(d/R)*R,R-Math.cos(d/R)*R,d/R];
  d-=Math.PI*R;
  if (d<L) return [-L/2+d,2*R,Math.PI];
  const t=(d-L)/R;
  return [L/2+Math.sin(t)*R,R+Math.cos(t)*R,Math.PI+t];
}
function track(p,x,L,R,w,n) {
  const rubber=mat(0x181a1e), steel=mat(0x515c66), rim=mat(0x909aa2), hub=mat(L>4 ? 0xb87936 : 0x353e4c);
  const wheel=(radius,width,z,m,sides=16)=> {
    cyl(radius,radius,width,m,x,R,z,p,sides).rotation.z=Math.PI/2;
  };
  for (let i=0;i<5;i++) {
    const z=lerp(-L/2,L/2,i/4);
    wheel(R*.82,w*.8,z,rubber,20);
    wheel(R*.61,w*.84,z,steel);
    wheel(R*.48,w*.88,z,rim);
    wheel(R*.3,w*.92,z,hub,8);
    wheel(R*.12,w*.97,z,steel,6);
  }
  box(w*.57,R*.99,L,rubber,x,R,0,p);
  const pitch=(2*L+TAU*R)/n;
  const plate=(width,h,l,y,color)=>K.tint(new THREE.BoxGeometry(width,h,l).translate(0,y,0),color);
  const pad=K.glue([plate(w,.085,pitch*.93,0,0x56606a),plate(w*.76,.045,pitch*.76,-.056,0x222529),
    plate(w*.94,.035,pitch*.17,-.084,0x83817c)]);
  const belt=new THREE.InstancedMesh(pad,mat(0xffffff,{vertexColors:true,metalness:.48,roughness:.64}),n);
  belt.position.x=x;
  belt.name=x>0 ? 'Port track' : 'Starboard track';
  belt.userData={L,R,phase:0};
  belt.castShadow=belt.receiveShadow=true;
  belt.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  p.add(belt);
  rollTrack(belt,0);
  return belt;
}
const linkMatrix=new THREE.Matrix4();
function rollTrack(belt,distance) {
  if (!distance && belt.instanceMatrix.version>0) return;
  const {L,R}=belt.userData;
  const phase=belt.userData.phase=(belt.userData.phase+distance/(2*L+TAU*R))%1;
  for(let i=0;i<belt.count;i++) {
    const [z,y,a]=loop(phase+i/belt.count,L,R);
    belt.setMatrixAt(i,linkMatrix.makeRotationX(a).setPosition(0,y,z));
  }
  belt.instanceMatrix.needsUpdate=true;
}

const muzzleFlash = () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, map: tex(128, 128, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); const g = c.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffe08a'); g.addColorStop(.6, '#a83c08'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) })); o.visible = false; return o; };

// ---------- ruin ----------
// Rubble, craters, tread marks and shockwaves. Nothing here is ever cleaned up: the field remembers.
// Return the first intersection of this frame's shell path with an
// upright target. Segment fractions keep cover, ground and enemy hits ordered.
function shellEntry(q, x, z, radius, top) {
  const a = q.prev, dx = q.p.x - a.x, dz = q.p.z - a.z, dy = q.p.y - a.y;
  const ox = x - a.x, oz = z - a.z, d2 = dx * dx + dz * dz;
  const proj = dx * ox + dz * oz, c = ox * ox + oz * oz - radius * radius;
  if (d2 < 1e-10 && c > 0) return Infinity;
  const disc = proj * proj - d2 * c;
  if (disc < 0) return Infinity;
  const half = Math.sqrt(disc);
  let entry = d2 < 1e-10 ? 0 : Math.max(0, (proj - half) / d2);
  const exit = d2 < 1e-10 ? 1 : Math.min(1, (proj + half) / d2);
  if (a.y + dy * entry > top) {
    if (dy >= 0) return Infinity;
    entry = (top - a.y) / dy;
  }
  return entry <= exit ? entry : Infinity;
}

// Sweep in the armor's local frame, including the pitch and roll on crater lips.
// Each row gives the center and half-extents of a plate or track.
const bullArmor = [[0,1.16,0,1.25,.66,3.19], [0,1.61,-.25,2.06,.23,2.78],
  [-1.62,.61,0,.4,.59,2.86],[1.62,.61,0,.4,.59,2.86]];
const bearArmor = [[0,.98,0,1.04,.52,2.2],
  [-1.32,.56,0,.35,.56,1.96],[1.32,.56,0,.35,.56,1.96]];
const bullTurret = [[0,.52,-.1,1.39,.72,1.56],[0,1.23,-.62,.48,.14,.48]];
const bearTurret = [[0,.51,.08,1.01,.79,1.05]];
const shellStart = V(), shellDelta = V(), inverse = new THREE.Quaternion();
function armorEntry(q,root,turret,player) {
  const scale=root.scale.x;
  if (q.p.distanceToSquared(root.position)>(5*scale+q.p.distanceTo(q.prev))**2) return Infinity;
  inverse.copy(root.quaternion).invert();
  const a=shellStart.copy(q.prev).sub(root.position).applyQuaternion(inverse).divideScalar(scale);
  const d=shellDelta.copy(q.p).sub(q.prev).applyQuaternion(inverse).divideScalar(scale);
  const radius=(player ? .11 : q.heavy ? .26 : .17)/scale;
  let first=Infinity;
  function test(parts) {
    for (const [x,y,z,w,h,l] of parts) {
      let lo=0, hi=1;
      for (const [p,v,r] of [[a.x-x,d.x,w+radius],[a.y-y,d.y,h+radius],[a.z-z,d.z,l+radius]]) {
        if (Math.abs(v)<1e-8) { if (Math.abs(p)>r) lo=Infinity; continue; }
        const enter=(-r-p)/v, exit=(r-p)/v;
        lo=Math.max(lo,Math.min(enter,exit));
        hi=Math.min(hi,Math.max(enter,exit));
      }
      if (lo<=hi) first=Math.min(first,lo);
    }
  }
  test(player ? bullArmor : bearArmor);
  inverse.copy(turret.quaternion).invert();
  a.sub(turret.position).applyQuaternion(inverse);
  d.applyQuaternion(inverse);
  test(player ? bullTurret : bearTurret);
  return first;
}

// Sample along the swept segment so even a fast shot can hit the near
// lip of a crater before it reaches a target on the far side.
function groundEntry(q, height) {
  const {prev:a, p:b} = q;
  if (Math.min(a.y,b.y) > .78) return Infinity;
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.2));
  let last = a.y - height(a.x,a.z) - .11;
  if (last <= 0) return 0;
  for (let i=1;i<=steps;i++) {
    const t = i/steps;
    const gap = lerp(a.y,b.y,t) - height(lerp(a.x,b.x,t),lerp(a.z,b.z,t)) - .11;
    if (gap <= 0) return (i - 1 + last/(last-gap))/steps;
    last = gap;
  }
  return Infinity;
}

// The stockade is thin. A circular collider here would stop rounds well
// in front of the bamboo, including shots travelling along the fence.
function fenceEntry(q,o) {
  const s = Math.sin(o.o.rotation.y), c = Math.cos(o.o.rotation.y);
  const dx = q.prev.x-o.x, dz = q.prev.z-o.z, vx = q.p.x-q.prev.x, vz = q.p.z-q.prev.z;
  let lo = 0, hi = 1;
  for (const [p,v,r] of [[dx*c-dz*s,vx*c-vz*s,2],[dx*s+dz*c,vx*s+vz*c,.42],
    [q.prev.y-1.05,q.p.y-q.prev.y,1.23]]) {
    if (Math.abs(v)<1e-8) { if (Math.abs(p)>r) return Infinity; continue; }
    const a = (-r-p)/v, b = (r-p)/v;
    lo = Math.max(lo,Math.min(a,b));
    hi = Math.min(hi,Math.max(a,b));
    if (lo>hi) return Infinity;
  }
  return lo;
}

export function makeRuin(p, floor = 0, ground = null) {
  const N = 300, I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff, { roughness: .85 }), N), L = [...Array(N)].map(() => ({ p: V(0, -99, 0), v: V(), e: new THREE.Euler(), w: V(), s: V(.01, .01, .01), on: false })), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), one = V(1, 1, 1), at = V(); let n = 0, live = 0;
  const put = i => I.setMatrixAt(i, m4.compose(L[i].p, q.setFromEuler(L[i].e), L[i].s));
  I.setColorAt(0,col); // Allocate the full colour buffer before limiting the draw count.
  I.count=0;
  I.castShadow = true; I.frustumCulled = false; p.add(I);
  const decal = (n, w, h, draw, o) => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, mat(0xffffff, { map: tex(w, h, draw), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); m.renderOrder = o; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, m4.makeTranslation(0, -99, 0)); p.add(m); let k = 0; return (x, z, sx, sz, ry) => { m.setMatrixAt(k % n, m4.compose(at.set(x, floor + .05 + (k % n) * .0002, z), q.setFromAxisAngle(V(0, 1, 0), ry), one.set(sx, 1, sz))); one.set(1, 1, 1); k++; m.instanceMatrix.needsUpdate = true; }; };
  const pit = ground ? null : decal(56, 256, 256, (c, W) => { c.clearRect(0, 0, W, W); const g = c.createRadialGradient(128, 128, 8, 128, 128, 124); g.addColorStop(0, 'rgba(8,6,4,.96)'); g.addColorStop(.42, 'rgba(26,18,11,.92)'); g.addColorStop(.6, 'rgba(92,68,40,.8)'); g.addColorStop(1, 'rgba(40,28,16,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); c.strokeStyle = 'rgba(12,9,6,.6)'; c.lineCap = 'round'; for (let i = 0; i < 44; i++) { const a = rand(TAU), r = rand(50, 70), l = rand(20, 56); c.lineWidth = rand(2, 8); c.beginPath(); c.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.lineTo(128 + Math.cos(a) * (r + l), 128 + Math.sin(a) * (r + l)); c.stroke(); } }, 2), print = ground ? null : decal(420, 64, 64, (c, W) => { c.clearRect(0, 0, W, W); c.fillStyle = 'rgba(24,17,9,.5)'; c.fillRect(6, 0, 52, W); c.fillStyle = 'rgba(12,8,4,.75)'; for (let i = 0; i < 4; i++) c.fillRect(6, i * 16 + 2, 52, 7); }, 1);
  const RG = new THREE.RingGeometry(.86, 1, 56); RG.rotateX(-Math.PI / 2); const W = [...Array(5)].map(() => { const o = new THREE.Mesh(RG, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 })); o.visible = false; p.add(o); return { o, k: 1, r: 1 }; }); let wi = 0;
  return {
    chunks(o, cols, count, speed, size, dir, timber = false) { for (let i = 0; i < count; i++) { const k = n++ % N, c = L[k], a = rand(TAU), s = size * rand(.35, 1); c.on = true; c.p.copy(o).add(V(rand(-1, 1) * size, rand(0, 1.6) * size, rand(-1, 1) * size)); c.v.set(Math.cos(a) * speed * rand(.2, 1), speed * rand(.35, 1.1), Math.sin(a) * speed * rand(.2, 1)); if (dir) c.v.add(dir); c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); c.s.set(s * rand(.5, 1.9), s * rand(.2, .6), s * rand(.4, 1)); if (timber && i%2===0) c.s.set(s*3.1,s*.22,s*.32);
      I.setColorAt(k, col.set(pick(cols)).multiplyScalar(rand(.55, 1.05)));
      put(k);
    }
      I.count=Math.min(n,N);
      live = 1; I.instanceColor.needsUpdate = true; I.instanceMatrix.needsUpdate=true;
    },
    crater: ground?.crater ?? ((x, z, r) => pit(x, z, r * 2, r * 2, rand(TAU))), tread: ground?.tread ?? ((x, z, h, l) => print(x, z, .86, l, h)),
    wave(o, r) { const w = W[wi++ % 5]; w.k = 0; w.r = r; w.o.position.set(o.x, floor + .3, o.z); w.o.visible = true; },
    step(dt) { for (const w of W) if (w.k < 1) { w.k = Math.min(1, w.k + dt * 2.6); w.o.scale.setScalar(.5 + w.r * (1 - (1 - w.k) ** 2.4)); w.o.material.opacity = (1 - w.k) ** 1.6 * .8; w.o.visible = w.k < 1; } if (!live) return; live = 0; for (let i = 0; i < N; i++) { const c = L[i]; if (!c.on) continue; live = 1; c.v.y -= 22 * dt; c.p.addScaledVector(c.v, dt); c.e.x += c.w.x * dt; c.e.y += c.w.y * dt; c.e.z += c.w.z * dt; const f = (ground ? ground.height(c.p.x,c.p.z) : floor) + c.s.y * .5 + .03; if (c.p.y < f) { c.p.y = f; if (c.v.y < -3) { c.v.y *= -.32; c.v.x *= .6; c.v.z *= .6; c.w.multiplyScalar(.5); } else { c.on = false; c.e.x = c.e.z = 0; } } put(i); } I.instanceMatrix.needsUpdate = true; },
  };
}

// ---------- The Bull ----------
export function makeBull() {
  const g = grp(), hide = mat(0x7c1f22, { roughness: .42, metalness: .35 }), dk = mat(0x4a1216, { roughness: .5, metalness: .35 }), br = mat(0xe2ac3a, { metalness: 1, roughness: .24 }), st = mat(0x33363d, { metalness: .8, roughness: .4 }), iv = mat(0xf3ead2, { roughness: .35 }), bk = mat(0x0a0b0d, { roughness: .6 });
  const H = grp(0, 0, 0, g); side([[3.25, 1.12], [2.35, 1.72], [-2.7, 1.8], [-3.25, 1.35], [-2.95, .62], [2.75, .55]], 2.5, hide, 0, H); side([[3.05, 1.42], [2.35, 1.86], [-2.9, 1.92], [-3.2, 1.62], [-3.1, 1.52], [2.3, 1.55], [2.95, 1.2]], 4.15, dk, 0, H, .05);
  const lamp=glow(0xfff1c8,3), stop=glow(0xff3316,2.4);
  const soot=new THREE.MeshBasicMaterial({color:0x0c0b0b});
  const crimson=mat(0xb0362b,{metalness:.36,roughness:.4});
  const brass=mat(0xf4bc56,{metalness:.48,roughness:.39});
  for (const k of [-1,1]) {
    const x=k*1.72;
    // Front headlamp cages and the stepped brass line on each track skirt.
    rbox(.56,.33,.24,.06,st,k*1.55,1.45,3,H);
    rbox(.4,.19,.09,.04,lamp,k*1.55,1.456,3.111,H);
    for (const dx of [-.12,.12]) box(.028,.24,.046,brass,k*1.55+dx,1.46,3.16,H);
    for (let i=-2;i<=2;i++) {
      const z=i*1.006-.26;
      box(.105,.43,.972,hide,k*2.053,1.54,z,H);
      box(.126,.042,.973,brass,k*2.058,1.393,z,H);
      for (const d of [-.351,.351]) cyl(.042,.042,.043,st,k*2.115,1.665,z+d,H,6).rotation.z=Math.PI/2;
    }
    box(.194,.038,3.42,brass,k*1.78,1.938,.39,H);
    box(.055,.04,3.42,crimson,k*1.59,1.94,.39,H);
    // Strapped tool lockers and angled open exhausts.
    rbox(.606,.313,1.068,.057,hide,x,2.078,-1.866,H);
    box(.62,.069,1.091,st,x,2.239,-1.866,H);
    for (const z of [-2.215,-1.528]) box(.644,.083,.067,brass,x,2.257,z,H);
    box(.121,.142,.057,brass,x,2.141,-2.414,H);
    for (let i=0;i<7;i++) cyl(.033,.033,.04,brass,k*1.284,1.97,-2.69+i*.191,H,6);
    const pipe=grp(k*.944,1.92,-2.94,H);
    pipe.rotation.x=-.702;
    cyl(.189,.231,.27,st,0,-.046,0,pipe,20);
    M(new THREE.CylinderGeometry(.172,.172,.42,24,1,true),st,0,.226,0,pipe);
    M(new THREE.CylinderGeometry(.179,.179,.068,24,1,true),brass,0,.281,0,pipe);
    cyl(.17,.17,.02,soot,0,.402,0,pipe,24);
    M(new THREE.TorusGeometry(.154,.026,6,24),st,0,.437,0,pipe).rotation.x=Math.PI/2;
    // Recessed rear marker bars and towing eyes.
    rbox(.69,.292,.213,.056,st,k*1.613,1.639,-3.206,H);
    for(const dx of [-.144,.144]) box(.247,.121,.04,stop,k*1.613+dx,1.637,-3.317,H);
    box(.4,.295,.124,st,k*.981,1.17,-3.237,H);
    M(new THREE.TorusGeometry(.128,.034,6,18),brass,k*.981,1.109,-3.327,H);
  }
  // Raise the mesh grille above the sloping deck and bevel.
  rbox(1.394,.103,.662,.04,st,0,1.979,-2.496,H);
  box(1.273,.043,.552,bk,0,2.036,-2.496,H);
  for (let i=-6;i<=6;i++) box(.042,.055,.493,st,i*.095,2.069,-2.496,H).rotation.z=.34;
  box(1.445,.467,.107,bk,0,1.116,-3.302,H);
  box(1.426,.431,.065,bk,0,1.004,3.286,H);
  const pl = sign('BUY', { w: 1.25, h: .42, fg: '#1c1407', bg: '#f0c04a', size: 300 }); pl.position.set(0, 1.004, 3.324); pl.rotation.x = 0; H.add(pl); const pb = sign('ONLY UP', { w: 1.3, h: .36, fg: '#1c1407', bg: '#f0c04a', size: 210 }); pb.position.set(0, 1.116, -3.362); pb.rotation.y = Math.PI; H.add(pb);
  const RL = track(H, 1.62, 4.6, .56, .78, 40), RR = track(H, -1.62, 4.6, .56, .78, 40); fuse(H);
  // the turret is the bull's head: brow, ears, horns, and a nose you can load
  const Y = grp(0, 1.86, -.35, g); cyl(1.16, 1.24, .14, st, 0, .02, 0, Y, 48); const hd = sph(1, hide, 0, .52, -.1, Y, 1.42, .72, 1.62); hd.castShadow = true; sph(1, dk, 0, .86, .62, Y, 1.02, .34, .72); rbox(1.5, .5, .9, .2, dk, 0, .55, -1.45, Y);
  for (const s of [-1, 1]) { taper([[s * .85, .9, .35], [s * 1.55, 1.0, .5], [s * 2.05, 1.32, .85], [s * 2.12, 1.95, 1.25]], .23, .03, iv, Y); const c = M(new THREE.TorusGeometry(.22, .06, 10, 26), br, s * 1.02, .92, .39, Y); c.rotation.y = Math.PI / 2 - s * .2; const er = sph(1, hide, s * 1.5, .62, .02, Y, .42, .13, .24); er.rotation.z = -s * .35; const ey = sph(.17, glow(0xffb02e, 3), s * .62, .74, 1.2, Y, 1, .62, .5); ey.castShadow = false; const bw = rbox(.55, .12, .2, .04, dk, s * .6, .9, 1.24, Y); bw.rotation.set(.2, s * .35, s * .42); }
  const ht = grp(0, 1.12, -.62, Y), ring = M(new THREE.TorusGeometry(.5, .07, 10, 40), st, 0, .06, 0, ht); ring.rotation.x = Math.PI / 2; const pit = cyl(.48, .48, .02, bk, 0, .03, 0, ht, 30); pit.receiveShadow = false; const lid = grp(0, .1, -.52, ht); cyl(.52, .52, .08, hide, 0, 0, .5, lid, 36); cyl(.3, .3, .03, br, 0, .05, .5, lid, 30); fuse(lid);
  // A matching chevron on the bustle and the inside of the open hatch.
  rbox(1.47,.424,.135,.061,st,0,.569,-1.902,Y);
  for (const k of [-1,1]) {
    box(.447,.086,.056,brass,k*.18,.551,-1.981,Y).rotation.z=-k*.44;
    cyl(.05,.05,.046,brass,k*.58,.57,-1.985,Y,6).rotation.x=Math.PI/2;
    for (let j=0;j<3;j++) {
      const q=box(.045,.237,.072,st,k*1.393,.52,-.174+j*.169,Y);
      q.rotation.x=.34;
    }
  }
  M(new THREE.TorusGeometry(.456,.027,6,32),brass,0,.078,.5,lid).rotation.x=Math.PI/2;
  for (let j=0;j<8;j++) {
    const a=j*TAU/8;
    cyl(.034,.034,.043,brass,Math.cos(a)*.402,.071,.5+Math.sin(a)*.402,lid,6);
  }
  fuse(lid);
  const fp = cyl(.025, .025, 2.4, st, -1.05, 1.9, -1.3, Y, 8), ft = tex(256, 160, (c, W, h) => { c.fillStyle = '#0f8f4c'; c.fillRect(0, 0, W, h); c.strokeStyle = '#fff'; c.lineWidth = 16; c.lineJoin = 'round'; c.beginPath(); c.moveTo(22, 128); c.lineTo(84, 78); c.lineTo(126, 104); c.lineTo(216, 30); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(240, 12); c.lineTo(190, 22); c.lineTo(228, 60); c.fill(); }), fg = new THREE.PlaneGeometry(1.3, .8, 16, 4), flag = M(fg, mat(0xffffff, { map: ft, side: 2, roughness: .9 }), 0, .78, 0, fp); fg.translate(-.65, 0, 0); flag.rotation.y = 0;
  const P = grp(0, .5, 1.25, Y); sph(.72, dk, 0, 0, .05, P, 1.05, .85, .9); const tb = (r, l, m, z) => { const o = M(new THREE.CylinderGeometry(r, r, l, 40, 1, true), m, 0, 0, z, P); o.rotation.x = Math.PI / 2; m.side = 2; return o; }; tb(.45, 2.5, hide, 1.75); tb(.375, 2.5, mat(0x08080a, { roughness: .9 }), 1.75); tb(.56, .62, dk, 2.85); for (const z of [2.54, 3.16]) M(new THREE.TorusGeometry(.5, .065, 12, 44), br, 0, 0, z, P); { const o = M(new THREE.RingGeometry(.37, .55, 44), dk, 0, 0, 3.165, P); o.castShadow = false; } const end = cyl(.38, .38, .02, bk, 0, 0, 1.2, P, 30); end.rotation.x = Math.PI / 2; for (const s of [-1, 1]) sph(.1, bk, s * .3, .28, 3.05, P, 1, .7, .7); const nr = M(new THREE.TorusGeometry(.3, .055, 12, 36), br, 0, -.72, 2.95, P); nr.rotation.y = .0;
  fuse(P); fuse(Y, [P, fp, lid]); const fl = muzzleFlash(); fl.position.set(0, 0, 3.7); P.add(fl); const li = new THREE.PointLight(0xffb060, 0, 22, 1.4); li.position.set(0, 0, 3.8); P.add(li);
  const T = { travel: 0, lean: 0, root: g, H, Y, P, hatch: ht, lid, yaw: 0, pitch: 0, kick: 0, flash: 0, muzzle: () => P.localToWorld(V(0, 0, 3.4)), t: 0, sway: 0 };
  T.roll = (l, r) => {
    rollTrack(RL,l); rollTrack(RR,r);
    T.travel += (l + r) * .5;
    T.lean = clamp((r - l) / (Math.abs(l) + Math.abs(r) + .04), -1, 1);
  };
  T.fire = () => { T.kick = 1; T.flash = 1; };
  T.update = dt => { T.t += dt; T.kick = damp(T.kick, 0, 5.5, dt); T.flash = Math.max(0, T.flash - dt * 7); Y.rotation.y = T.yaw; P.rotation.x = -T.pitch; P.position.z = 1.25 - T.kick * .55; H.rotation.x = Y.rotation.x = -T.kick * .035 * Math.cos(T.yaw) + .005 * Math.sin(T.travel * 3);
    H.rotation.z = Y.rotation.z = damp(H.rotation.z, T.lean * .024 + T.kick * Math.sin(T.yaw) * .034, 7, dt); fl.visible = T.flash > .05; fl.scale.setScalar(2 + T.flash * 4.2); fl.material.rotation = T.t * 9; li.intensity = T.flash * 70; const a = fg.attributes.position; for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), phase = x * 5 + T.t * 9 + a.getY(i) * 1.6;
      a.setZ(i, -x * (.094 * Math.sin(phase) + .024 * Math.sin(phase * 1.86)));
    }
    a.needsUpdate = true; fg.computeVertexNormals(); }; return T;
}

// ---------- the Hedge Suit ----------
// Bolts onto an ordinary Zek. on(i, k): plate group i slides into place as k goes 0 to 1.
export function hedgeSuit(z) {
  // painted steel that has been through something: chips down to bare metal on the edges, gouges, soot
  const worn = (base, dark, words) => tex(512, 512, (c, W, H) => { c.fillStyle = base; c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { c.fillStyle = pick(['rgba(0,0,0,.1)', 'rgba(255,255,255,.04)']); c.beginPath(); c.ellipse(rand(W), rand(H), rand(20, 90), rand(8, 40), rand(3), 0, TAU); c.fill(); } c.strokeStyle = dark; c.lineWidth = 7; c.strokeRect(34, 34, W - 68, H - 68); for (let i = 0; i < 90; i++) { c.fillStyle = pick(['#8d939d', '#6c727c', '#a4aab3']); const e = pick([0, 1, 2, 3]), a = rand(W), b = Math.random() ** 2.4 * 26, x = e < 2 ? a : e === 2 ? b : W - b, y = e < 2 ? e ? b : H - b : a; c.beginPath(); c.ellipse(x, y, rand(4, 20), rand(3, 9), e < 2 ? 0 : Math.PI / 2, 0, TAU); c.fill(); } c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = rand(W), y = rand(H), a = rand(-.9, -.3), l = rand(60, 190); c.strokeStyle = pick(['rgba(170,176,186,.6)', 'rgba(8,6,12,.55)']); c.lineWidth = rand(2, 5); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } for (let i = 0; i < 3; i++) { const x = rand(W), y = rand(H), g = c.createRadialGradient(x, y, 2, x, y, 130); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); } if (words) { c.font = '46px Bungee'; c.fillStyle = 'rgba(240,238,250,.7)'; c.textAlign = 'center'; for (const x of [128, 384]) c.fillText(words, x, 214); } });
  const vi = mat(0xffffff, { map: worn('#69713e', '#303b23'), roughness: .46, metalness: .55 }), wh = mat(0xffffff, { map: worn('#a1a46c', '#484c31'), roughness: .5, metalness: .4 }), dk = mat(0x17151c, { roughness: .6, metalness: .5 }), gm = mat(0x565b66, { roughness: .38, metalness: .9 }), rb = mat(0x0c0c0f, { roughness: .95 }), tl = glow(0x98efd6, 1.45), up = glow(0x35e07a, 2.4), dn = glow(0xff4a5a, 2.2), J = z.joints, T = z.torso, S = [], part = (p, from, f) => { const o = grp(0, 0, 0, p); f(o); fuse(o); o.visible = false; S.push({ o, from: V(...from) }); return S.length - 1; }, sets = [];
  const plate = (w, h, d, m, x, y, z2, o, rx = 0, ry = 0, rz = 0) => { const q = rbox(w, h, d, Math.min(w, h, d) * .32, m, x, y, z2, o); q.rotation.set(rx, ry, rz); return q; }, bolt = (x, y, z2, o) => { const b = cyl(.012, .012, .012, gm, x, y, z2, o, 6); b.rotation.x = Math.PI / 2; };
  // legs: slabs over the thighs, reinforced knees, greaves, and boots like small cars
  sets.push(['L', 'R'].flatMap((s, i) => { const k = i ? -1 : 1; return [part(J['l' + s], [k * 1.4, 0, .3], o => { cyl(.125, .12, .17, rb, 0, -.09, 0, o); plate(.2, .17, .09, vi, k * .01, -.085, .105, o, -.06); plate(.08, .18, .2, vi, k * .125, -.085, .0, o, 0, 0, k * .07); plate(.12, .035, .1, wh, 0, -.02, .115, o); plate(.06, .1, .11, dk, k * .165, -.1, 0, o); bolt(-.06, -.14, .152, o); bolt(.06, -.14, .152, o); }), part(J['k' + s], [k * 1.4, 0, .4], o => { cyl(.12, .13, .17, rb, 0, -.09, 0, o); plate(.2, .13, .11, wh, 0, .0, .1, o, .18); plate(.14,.085,.045,vi,0,0,.162,o,.18); plate(.22, .2, .1, vi, 0, -.125, .115, o, -.1); plate(.05, .17, .05, wh, 0, -.12, .17, o, -.1); for (const q of [-1, 1]) { plate(.06, .19, .2, vi, q * .125, -.12, 0, o); box(.012, .08, .03, tl, q * .157, -.12, .03, o); } plate(.2, .18, .09, dk, 0, -.12, -.1, o); }), part(z['foot' + s], [k * 1.4, 0, .6], o => { plate(.28, .17, .3, vi, 0, .03, -.01, o); plate(.27, .12, .2, wh, 0, .0, .22, o, .16); plate(.31, .07, .5, rb, 0, -.045, .065, o); for (let q = 0; q < 4; q++) box(.312, .03, .035, gm, 0, -.06, -.12 + q * .12, o); plate(.24, .04, .06, gm, 0, .075, .16, o, .3); })]; }));
  // body: a barrel of plate, a belt that carries things, a pack that hums
  sets.push([part(T, [0, .2, 1.8], o => { const a = sph(.318, dk, 0, .235, 0, o, 1.04, 1.02, .95); a.castShadow = true; for (const k of [-1, 1]) { plate(.27, .2, .12, vi, k * .142, .36, .235, o, -.3, k * .34, -k * .06); plate(.2, .035, .05, wh, k * .145, .455, .215, o, -.4, k * .34); plate(.13, .25, .22, vi, k * .285, .2, .06, o, 0, k * .3, k * .1); for (let i = 0; i < 3; i++) plate(.2, .058, .08, i % 2 ? gm : wh, k * .11, .2 - i * .072, .295 - i * .012, o, .1 + i * .06, k * .3); bolt(k * .22, .42, .29, o); bolt(k * .06, .3, .352, o); } plate(.1, .1, .05, gm, 0, .33, .325, o, -.2); const cr = sph(.034, tl, 0, .33, .355, o); cr.scale.z = .5; cyl(.29, .275, .09, rb, 0, -.03, 0, o, 32); for (let i = 0; i < 9; i++) { const q = (i - 4) * .4; if (i === 4) continue; plate(.09, .1, .055, i % 2 ? gm : dk, Math.sin(q) * .3, -.035, Math.cos(q) * .3, o, 0, q); } plate(.13, .1, .05, wh, 0, -.03, .3, o); tube([[-.045, -.05, .33], [-.015, -.02, .332], [.01, -.035, .332], [.045, .0, .33]], .008, up, o, false, 14); const gg = M(new THREE.TorusGeometry(.215, .05, 10, 40), vi, 0, .475, .01, o); gg.rotation.x = Math.PI / 2 + .12; }), part(T, [0, .4, -1.8], o => { plate(.44, .42, .2, vi, 0, .28, -.33, o); plate(.3, .3, .1, dk, 0, .28, -.45, o); for (let i = 0; i < 4; i++) plate(.24, .025, .03, gm, 0, .19 + i * .06, -.505, o); for (const s of [-1, 1]) { cyl(.085, .1, .34, wh, s * .2, .22, -.42, o, 20); cyl(.07, .07, .02, tl, s * .2, .045, -.42, o, 16); cyl(.03, .035, .16, gm, s * .2, .47, -.42, o, 12); plate(.1, .08, .16, gm, s * .15, .48, -.24, o, -.3); } cyl(.006, .006, .5, gm, .17, .7, -.36, o, 6); sph(.016, dn, .17, .96, -.36, o); })]);
  // arms: layered shoulders carrying a price chart, elbow cops, gauntlets with knuckles
  sets.push(['L', 'R'].flatMap((s, i) => { const k = i ? -1 : 1; return [part(J['a' + s], [k * 1.6, .6, 0], o => { sph(.13, rb, k * .01, .0, 0, o); plate(.29, .115, .34, vi, k * .085, .102, 0, o, 0, 0, -k * .32);
    plate(.19, .054, .32, wh, k * .115, .151, 0, o, 0, 0, -k * .32); plate(.075, .17, .28, vi, k * .15, .015, 0, o, 0, 0, k * .16); plate(.065, .13, .24, vi, k * .168, -.09, 0, o, 0, 0, k * .1); plate(.03, .05, .24, gm, k * .19, -.05, 0, o, 0, 0, k * .1); cyl(.1, .095, .13, rb, 0, -.11, 0, o, 20); for (const [j, [h, y]] of [[.1, .18], [.16, .21], [.22, .24]].entries()) { const q = i ? 2 - j : j, m = i ? dn : up; box(.024, h * .62, .04, m, k * .07, y, -.075 + q * .075, o); box(.007, h, .007, m, k * .07, y, -.075 + q * .075, o); } }), part(J['e' + s], [k * 1.6, -.3, .3], o => { cyl(.1, .092, .15, rb, 0, -.085, 0, o, 22); sph(.085, gm, 0, .0, -.05, o, 1, .9, .8); plate(.1, .17, .2, vi, k * .075, -.09, 0, o, 0, 0, k * .05); plate(.19, .16, .07, vi, 0, -.095, .085, o); plate(.04, .15, .04, wh, 0, -.095, .125, o); box(.014, .1, .05, tl, k * .13, -.09, 0, o); plate(.21, .035, .21, gm, 0, -.165, 0, o); sph(.09, rb, 0, -.212, .005, o, 1, .95, 1.05);
    for (let n=-1.5;n<=1.5;n++) plate(.039,.077,.048,gm,n*.043,-.224,.072-Math.abs(n)*.009,o,-.25);
    plate(.065,.094,.066,dk,-k*.082,-.201,.045,o,-.38,k*.32); })]; }));
  // Armoured trading helmet. The amber lens follows a curved polygonal gasket.
  const he = grp(0, 0, 0, z.head), amber = new THREE.MeshPhysicalMaterial({
    color: 0xff940a, metalness: .85, roughness: .13, clearcoat: .72,
    envMap: K.shineEnv('day'), envMapIntensity: 1.55, emissive: 0x552100, emissiveIntensity: .45
  });
  plate(.98, .91, .88, vi, 0, .025, -.055, he);
  // Folded armour plates. All outlines use head-local metres, with +Z out of the visor.
  const olive = mat(0x788653,{roughness:.55,metalness:.32});
  const highlight = mat(0x99a474,{roughness:.5,metalness:.28});
  const faceplate = (outline, depth, front, material, parent=he) => {
    const shape = new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelThickness:.008, bevelSize:.008, bevelSegments:1
    });
    return M(geo, material, 0, 0, front-depth, parent);
  };
  faceplate([[-.43,.32],[-.29,.49],[-.22,.527],[.22,.527],[.29,.49],[.43,.32],[.39,.245],[-.39,.245]],.62,.299,olive);
  faceplate([[-.235,.488],[-.19,.516],[.19,.516],[.235,.488],[.26,.377],[.157,.346],[-.157,.346],[-.26,.377]],.22,.381,highlight).rotation.x=.15;
  plate(.94, .68, .49, dk, 0, -.032, .19, he);
  const lens = (scale, depth, material) => {
    // Continuous normals across the visor with a tighter wrap at the temples.
    const positions = [], indices = [];
    for (let i = 0; i <= 40; i++) {
      const u = (i-20)/20, v = Math.abs(u);
      const top = .196-.018*v-.061*Math.max(0,(v-.80)/.20);
      const bottom = -.168+.032*v+.182*Math.max(0,(v-.53)/.47);
      for (let j=0; j<=8; j++) {
        const y = lerp(bottom,top,j/8)*scale, x = .45*u*scale;
        positions.push(x,.044+y,depth-.68*x*x-.44*y*y);
        if (i && j) {
          const b = positions.length/3 - 1;
          indices.push(b-10,b-1,b, b-10,b,b-9);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
    geo.setIndex(indices); geo.computeVertexNormals(); material.side = THREE.DoubleSide;
    M(geo, material, 0, 0, 0, he);
  };
  lens(1.09,.547,rb); lens(1,.56,amber);
  // Fine protective seam on the inner layer of the lens.
  const seam = mat(0x783f17,{metalness:.45,roughness:.3});
  for (const k of [-1,1]) {
    const edge = [[0,.136],[.072,.165],[.23,.151],[.275,.116],[.33,.103],[.35,.044],[.279,-.034],[.231,-.003],[.104,.006],[0,.006]];
    tube(edge.map(([x,y])=>[k*x,y,.565-.68*x*x-.44*(y-.044)**2]),.004,seam,he,false,50);
  }
  // Raised brow ridge above a shadowed inner rim.
  faceplate([[-.447,.245],[-.34,.347],[-.15,.38],[.15,.38],[.34,.347],[.447,.245],[.365,.209],[.26,.247],[-.26,.247],[-.365,.209]],.26,.497,olive);
  faceplate([[-.342,.282],[-.28,.34],[.28,.34],[.342,.282],[.27,.259],[-.27,.259]],.065,.57,highlight);
  faceplate([[-.295,.246],[-.21,.267],[.21,.267],[.295,.246],[.26,.236],[-.26,.236]],.065,.575,dk);
  const radio = glow(0xffaa34,1.2);
  for (const k of [-1,1]) {
    const temple = grp(k*.406,0,.325,he);
    temple.rotation.y=k*.68;
    const panel = (pts,d,f,m) => faceplate(pts.map(([x,y])=>[k*x,y]),d,f,m,temple);
    panel([[-.07,.302],[.11,.29],[.21,.184],[.23,-.16],[.12,-.23],[.08,.121],[-.07,.186]],.22,.147,olive);
    panel([[-.09,.28],[.052,.302],[.132,.27],[.084,.226],[-.072,.217]],.17,.172,highlight);
    panel([[.12,.074],[.206,.102],[.253,.018],[.248,-.168],[.169,-.194],[.124,-.13]],.2,.17,olive);
    panel([[.15,.042],[.211,.055],[.215,-.114],[.18,-.148],[.151,-.112]],.035,.187,dk);
    for(const y of [0,-.079]) {
      cyl(.026,.026,.021,gm,k*.182,y,.198,temple,12).rotation.x=Math.PI/2;
      cyl(.014,.014,.026,rb,k*.182,y,.201,temple,6).rotation.x=Math.PI/2;
    }
    const cheek = grp(k*.30,-.158,.451,he);
    cheek.rotation.y = k*.51;
    faceplate([[-.216,-.035],[-.09,.026],[.184,.203],[.207,.014],[.155,-.123],[-.124,-.281],[-.216,-.165]].map(([x,y])=>[k*x,y]),.213,.049,olive,cheek);
    const vent = grp(.045*k,-.037,.06,cheek);
    vent.rotation.z=-k*.49;
    plate(.202,.088,.032,rb,0,0,0,vent);
    for(let i=-2;i<=2;i++) plate(.03,.063,.024,gm,i*.034,0,.017,vent);
    box(.044,.014,.022,radio,k*.063,.258,.573,he);
  }
  faceplate([[-.2,-.137],[0,-.18],[.2,-.137],[.217,-.309],[.103,-.445],[-.103,-.445],[-.217,-.309]],.227,.531,olive);
  faceplate([[-.159,-.14],[-.095,-.061],[.095,-.061],[.159,-.14],[.091,-.201],[-.091,-.201]],.06,.563,rb);
  faceplate([[-.116,-.141],[-.079,-.089],[.079,-.089],[.116,-.141],[.054,-.18],[-.054,-.18]],.032,.577,gm);
  faceplate([[-.097,-.18],[.097,-.18],[.066,-.269],[-.066,-.269]],.03,.571,highlight);
  for (const y of [-.228,-.251]) box(.135,.011,.012,rb,0,y,.579,he);
  const badge = sign('Z / 41', {w:.142,h:.042,fg:'#f6efc6',size:74,px:256});
  badge.position.set(0,.311,.58); he.add(badge);
  fuse(he); he.visible = false; const bare = z.head.children.filter(o => o !== he).map(o => [o, o.visible]), A = { sets, S, he };
  A.on = (i, k) => { for (const j of sets[i]) { const { o, from } = S[j]; o.visible = k > .01; o.position.copy(from).multiplyScalar((1 - k) ** 2); o.rotation.set((1 - k) * 2.4, (1 - k) * 1.6, 0); o.scale.setScalar(lerp(.6, 1, k)); } };
  A.helmet = k => { he.visible = k > .01; he.position.y = (1 - k) * 1.5; he.scale.setScalar(1 + .15 * (1 - k)); bare.forEach(([o, v]) => { o.visible = v && k < 1; }); };
  A.wear = () => { sets.forEach((_, i) => A.on(i, 1)); A.helmet(1); };
  let tk = 0;
  A.update = dt => {
    tk += dt;
    radio.emissiveIntensity = z.talking ? 2.6 + Math.sin(tk * 29) * 1.8 : .55;
  }; return A;
}

// ---------- the bears ----------
// Bake the painted metal colors into a single mesh per moving assembly.
// Cloned bears share geometry, but not their track positions or recoil.
function enamel(group,keep=[]) {
  const pieces=[];
  for (const part of [...group.children]) {
    if (!part.isMesh || part.isInstancedMesh || keep.includes(part)) continue;
    part.updateMatrix();
    pieces.push(K.tint(part.geometry.clone().applyMatrix4(part.matrix),part.material.color));
    group.remove(part);
  }
  const paint=mat(0xffffff,{vertexColors:true,metalness:.32,roughness:.49});
  M(K.glue(pieces),paint,0,0,0,group);
}
export function makeBear(boss) {
  const g=grp(), hull=grp(0,0,0,g), head=grp(0,1.5,-.1,g);
  g.name=boss ? 'The Big Bear' : 'Bear tank';
  head.name='Bear turret';
  const paint=mat(boss ? 0x323745 : 0x607892), shade=mat(boss ? 0x201f29 : 0x374759);
  const trim=mat(boss ? 0xf5b547 : 0xb1bdc6), steel=mat(0x67727e), carbon=mat(0x181e28);
  const signal=mat(boss ? 0xa8212a : 0xd44730), black=mat(0x090d13), ivory=mat(0xf1dfba);
  const bolt=(x,y,z,m,parent)=>cyl(.041,.041,.039,m,x,y,z,parent,6).rotation.x=Math.PI/2;
  const disc=(r,l,m,x,y,z,parent,n=18)=>cyl(r,r,l,m,x,y,z,parent,n).rotation.x=Math.PI/2;
  const dome=(m,x,y,z,w,h,d,n=16)=>M(new THREE.SphereGeometry(1,n,Math.ceil(n*.67)),m,x,y,z,head).scale.set(w,h,d);

  side([[2.13,.92],[1.67,1.39],[-1.85,1.43],[-2.14,1.06],[-1.9,.5],[1.87,.46]],2.08,paint,0,hull,.075);
  cyl(.94,1,.17,carbon,0,1.46,-.1,hull,32);
  cyl(.94,.94,.045,trim,0,1.535,-.1,hull,32);
  // The badge sits proud of the front plate, clear of its bevel.
  rbox(1.26,.47,.15,.055,carbon,0,.875,2.18,hull);
  const badge=sign('SELL',{w:1.06,h:.32,fg:'#fff5db',bg:'#b92323',size:71,px:256});
  badge.position.set(0,.875,2.26);
  hull.add(badge);
  for(const k of [-1,1]) {
    track(hull,k*1.32,3,.46,.62,28);
    side([[1.96,1.03],[1.64,1.32],[-1.57,1.32],[-1.96,1.08],[-1.9,1.01],[1.83,1.01]],.74,shade,1.32*k,hull,.034);
    // Three skirt plates, service latches and a warning stripe.
    for (let j=-1;j<=1;j++) {
      const z=j*1.025;
      box(.1,.48,.98,paint,k*1.662,1.04,z,hull);
      box(.115,.072,.98,trim,k*1.676,.869,z,hull);
      box(.125,.105,.29,carbon,k*1.674,1.23,z,hull);
      box(.13,.055,.21,steel,k*1.688,1.23,z,hull);
      for(const v of [-1,1]) cyl(.038,.038,.05,trim,k*1.718,1.16,z+v*.36,hull,6).rotation.z=Math.PI/2;
    }
    for(const z of [.86,1.15]) box(.72,.046,.14,signal,1.32*k,1.35,z,hull);
    for(let j=0;j<5;j++) box(.49,.055,.072,carbon,k*1.32,1.35,-.82-j*.135,hull);
    // Chunky paw guards wrap the front of the tracks.
    rbox(.72,.3,.32,.072,paint,1.31*k,1.11,1.824,hull);
    for(let j=-1;j<=1;j++) {
      const x=k*1.31+j*.202;
      disc(.093,.066,carbon,x,1.12,1.986,hull,10);
      M(new THREE.ConeGeometry(.088,.35,8),trim,x,1.046,2.12,hull).rotation.x=2.01;
    }
    const x=k*.817;
    disc(.153,.132,carbon,x,.94,2.14,hull);
    disc(.112,.045,trim,x,.94,2.217,hull);
    disc(.079,.025,ivory,x,.94,2.245,hull);
    box(.21,.035,.78,signal,k*.73,1.25,1.935,hull).rotation.x=.79;
    for (const z of [1.34,1.57]) cyl(.048,.048,.043,trim,k*.77,1.468,z,hull,6);
    disc(.153,.28,carbon,k*.67,1.09,-2.118,hull);
    disc(.108,.022,black,k*.67,1.09,-2.26,hull);
    box(.45,.094,.07,signal,k*1.31,1.085,-1.99,hull);
  }
  if (boss) for (const k of [-1,1]) {
    const guard=grp(1.334*k,1.32,.45,hull);
    guard.name=k>0 ? 'Port guard' : 'Starboard guard';
    rbox(.694,.308,1.381,.075,shade,0,.138,0,guard);
    box(.724,.057,1.39,trim,0,.242,0,guard);
    for(const z of [-.39,0,.39]) {
      cyl(.147,.162,.097,carbon,0,.323,z,guard,10);
      M(new THREE.ConeGeometry(.126,.352,8),trim,0,.505,z,guard);
    }
    enamel(guard);
  }
  enamel(hull,[badge]);

  // Low, broad bear head with recessed ears, a lit visor and armored cheeks.
  dome(paint,0,.53,-.018,1.066,.801,1.025,28);
  cyl(.91,.87,.145,shade,0,.113,0,head,28);
  for(const k of [-1,1]) {
    const x=k*.757;
    dome(shade,x,1.116,-.09,.365,.365,.197);
    disc(.305,.109,trim,x,1.116,.047,head,24);
    disc(.246,.104,carbon,x,1.116,.091,head,24);
    disc(.174,.042,signal,x,1.116,.13,head);
    disc(.111,.037,shade,x,1.116,.145,head);
    for(const a of [-.62,.62]) bolt(x+k*.222,1.116+.277*a,.112,carbon,head);

    // Side armor caps and vents are visible while circling.
    cyl(.36,.36,.22,shade,k*.967,.54,-.093,head,12).rotation.z=Math.PI/2;
    cyl(.261,.261,.08,steel,k*1.065,.54,-.093,head,12).rotation.z=Math.PI/2;
    for(let j=-1;j<=1;j++) box(.035,.052,.313,carbon,k*1.104,.54+j*.101,-.093,head).rotation.x=-.23;
    for(let j=0;j<3;j++) {
      const vent=box(.04,.064,.23,carbon,k*(.902-j*.049),.525-j*.105,.51+j*.025,head);
      vent.rotation.y=-k*.567;
    }
    const eye=rbox(.54,.235,.174,.079,carbon,k*.446,.771,.866,head);
    eye.rotation.set(.086,.41*k,.33*k);
    const brow=rbox(.657,.136,.212,.048,shade,k*.442,.909,.861,head);
    brow.rotation.set(.14,.4*k,.373*k);
    bolt(k*.673,1.005,.885,trim,head);
    dome(trim,k*.209,.414,.904,.332,.278,.311);
    for (const [dx,dy] of [[.318,.462],[.393,.41],[.328,.361]])
      dome(shade,k*dx,dy,1.185-(dx-.318)*.48,.022,.022,.016,8);
  }
  dome(black,0,.61,1.144,.214,.122,.138);
  dome(steel,0,.682,1.235,.087,.018,.018,10);
  for(let j=-2;j<=2;j++) box(.07,.28,.055,carbon,j*.147,.604,-1.018+.021*j*j,head);

  if (boss) {
    // Scalloped brass crown with a dark inset band and a central ruby.
    cyl(.505,.55,.225,signal,0,1.357,-.05,head,24);
    for (const y of [1.257,1.448]) cyl(.567,.567,.066,trim,0,y,-.05,head,24);
    for (let j=0;j<8;j++) {
      const a=j*TAU/8, x=.471*Math.sin(a), z=-.05+.471*Math.cos(a);
      const h=j%2 ? .26 : .425;
      const spike=M(new THREE.ConeGeometry(.203,h,4),trim,x,1.438+h/2,z,head);
      spike.rotation.y=a;
      dome(trim,x,1.438+h,z,.05,.05,.05,8);
    }
    M(new THREE.OctahedronGeometry(.142),trim,0,1.39,.51,head);
    M(new THREE.OctahedronGeometry(.097),signal,0,1.39,.572,head);
    for(const k of [-1,1]) {
      const guard=rbox(.26,.5,.39,.058,trim,k*.731,.41,.667,head);
      guard.rotation.set(.17,k*.67,k*.32);
      bolt(k*.793,.47,.817,carbon,head);
    }
  }
  enamel(head);
  const eyes=grp(0,0,0,head), light=glow(0xff3016,2);
  for(const k of [-1,1]) {
    const lens=M(new THREE.SphereGeometry(1,14,8),light,k*.474,.756,.951,eyes);
    lens.scale.set(.177,.066,.054);
    lens.rotation.set(.086,.41*k,.35*k);
  }
  fuse(eyes);
  eyes.children[0].name='Optics';

  const gun=grp(0,.267,1.06,head);
  gun.name='Bear cannon';
  disc(.249,.345,shade,0,0,.127,gun);
  disc(.186,.09,trim,0,0,.336,gun);
  disc(.14,1.22,steel,0,0,.941,gun);
  for(const z of [.5,.61,1.148]) disc(.158,.058,carbon,0,0,z,gun);
  disc(.186,.148,signal,0,0,1.27,gun);
  disc(.236,.394,carbon,0,0,1.53,gun);
  for(const z of [1.369,1.683]) disc(.248,.064,trim,0,0,z,gun);
  for(const k of [-1,1]) for (const z of [1.453,1.544,1.635])
    box(.036,.156,.046,black,k*.222,0,z,gun);
  disc(.17,.015,black,0,0,1.731,gun);
  M(new THREE.TorusGeometry(.184,.023,6,20),steel,0,0,1.739,gun);
  enamel(gun);
  if (boss) g.scale.setScalar(1.75);
  return g;
}

function animateBear(e,dt) {
  const scale=e.o.scale.x;
  const distance=(Math.sin(e.yaw)*e.v.x+Math.cos(e.yaw)*e.v.z)*dt/scale;
  const turn=Math.sin(e.yaw-e.lastYaw)*1.32;
  e.lastYaw=e.yaw;
  if (Math.abs(distance)+Math.abs(turn)>.0001) {
    rollTrack(e.left,distance-turn);
    rollTrack(e.right,distance+turn);
  }
  // Slide the guards into the skirts before the gun swings across either side.
  if (e.guards) for (const guard of e.guards) {
    const side=Math.sign(guard.position.x);
    const angle=side*e.Y.rotation.y-1.2;
    const clearance=clamp((Math.cos(angle)-.48)/.27,0,1);
    guard.position.y=1.32-.71*clearance*clearance*(3-2*clearance);
  }
  e.kick*=Math.exp(-10*dt);
  e.gun.position.z=1.06-e.kick*.35;
  e.optics.material.emissiveIntensity=e.ch>0 ? 2.1+4.7*(1-Math.min(1,e.ch)) : 1.35;
}

// ---------- the battle ----------
// field: { c: centre [x, z], r: radius, palms: [{ o, x, z, up }], start: { p, yaw } }
export function makeBattle(s, bull, field) {
  const all = grp(0, 0, 0, s), proto = makeBear(false), boss = makeBear(true), E = [], N = 12, tmp = V(), dir = V();
  for (let i=0;i<N;i++) {
    const ace=i===N-1, o=ace ? boss : i ? proto.clone() : proto;
    const Y=o.getObjectByName('Bear turret'), optics=o.getObjectByName('Optics');
    optics.material=optics.material.clone();
    o.visible=false;
    all.add(o);
    E.push({o,Y,optics,gun:o.getObjectByName('Bear cannon'),kick:0,
      left:o.getObjectByName('Port track'),right:o.getObjectByName('Starboard track'),
      guards:ace ? [o.getObjectByName('Port guard'),o.getObjectByName('Starboard guard')] : null,
      ace,st:'off',hp:1,max:ace ? 11 : 2,p:V(),v:V(),yaw:0,ty:0,a:0,r:26,da:.2,ch:0,t:0,hurt:0});
  }
  const shellG = new THREE.CapsuleGeometry(.14, .5, 4, 12); shellG.rotateX(Math.PI / 2); const orb = (col, k) => { const m = new THREE.Mesh(shellG, glow(col, 7)); m.scale.setScalar(k); m.visible = false; all.add(m); return { o: m, on: false, p: V(), prev: V(), v: V(), t: 0 }; }, MY = [...Array(5)].map(() => orb(0xffd070, 1.5)), TH = [...Array(10)].map(() => orb(0xff3a1a, 2.1));
  for (const q of TH) {
    q.o.scale.set(.48,.48,2.55);
    q.o.material.emissiveIntensity = 2;
  }
  const { ground, palms } = field, { height } = ground;
  const ruin = makeRuin(all, 0, ground), blaze = makeFire(all), props = field.props || [], burnt = mat(0x14110e, { roughness: 1 }), BC = [0x54606e, 0x2f3741, 0x14151a, 0x9aa7b4], lamp = new THREE.PointLight(0xffa050, 0, 110, 1.2), late = []; all.add(lamp); let hitAll = null, razed = 0, shellT = 2, walk = 0;
  const STUFF = { cart:[0xb8864c,0x674021,0xbca27b], wheel:[0x6d5236,0xba894b], rack:[0xe9b842,0x916630,0xc79032], fence: [0x94602f,0xd3a456,0x664522], brush: [0x58873a,0x7ca549], hut: [0xb08a55, 0x7a5a38, 0xa58a4e, 0x5b4326], tower: [0x7a5a38, 0xa58a4e, 0x5b4326], bags: [0xa8966a, 0x8a7750], crate: [0x5a5b36, 0x7a6a44], hog: [0x5b626c, 0x3a3f47], drum: [0x8a2a1a, 0x33363d, 0x5b626c] };
  // One explosion with everything: flash, two fireballs, sparks, dirt, a column of smoke, a shockwave, a hole and a shove.
  const big = (p, k = 1, cols = BC) => {
    // Reduce the visual footprint without changing how far a chain reaction reaches.
    const scale = k * .83, g = V(p.x,.3,p.z), d = p.distanceTo(cam.position);
    FX.emit(p,{ n:1, color:0xffe9c4, speed:0, life:.16, size:26*scale, grow:1.8 });
    blaze.blast(p,1.3*scale);
    FX.emit(p,{ n:38, color:[0xffe08a,0xff8a1f,0xfff3c8], speed:34*scale,
      up:6, life:1.6, size:.36, g:17, grow:0, floor:.05 });
    FX.emit(g,{ n:16, color:[0x4a3520,0x6b5130,0x2e2114], speed:9*scale,
      up:12*scale, life:1.3, size:1, g:19, grow:1.4, glow:false });
    FX.emit(p,{ n:d<19 ? 2 : 6, color:[0x1f1b18,0x35302a], speed:1.6, up:d<19 ? 9 : 5.5,
      life:d<19 ? 1.2 : 3, size:(d<19 ? 1.6 : 2.7)*scale, grow:2.7, glow:false,
      alpha:d<19 ? .26 : .56, drag:.5, spread:1.2*scale });
    ruin.wave(g,19*scale);
    ruin.crater(p.x,p.z,3.5*k);
    ruin.chunks(g,cols,13*k | 0,12,.62*k);
    lamp.position.copy(p).y += 2;
    lamp.intensity = 950*scale;
    shake(clamp(15*scale/(d+9),.07,.7));
    sfx.valleyBlast(k,pan(p),d);
    demolish(p,4.35*k,true);
  };
  // Hostile fire and incoming artillery never start the fireball effect,
  // even if they set off a chain of fuel drums.
  const dirt = (p, r) => {
    ground.crater(p.x,p.z,r);
    ruin.chunks(p,[0x562e1b,0x8a5633,0xa26d46],12,5,.4);
    FX.emit(p,{n:8,color:[0x70452c,0x986440],speed:3,up:2,g:10,life:.52,size:.5,grow:1.2,glow:false,alpha:.38});
    sfx.clayHit(pan(p),p.distanceTo(pos));
  };
  let charge = 0, trees = 0;
  const reward = () => { charge = Math.min(4,charge+1); };
  const smash = (q, dx = 0, dz = 0, ours = false) => {
    if (!q.up) return;
    q.up = q.o.visible = false;
    if (ours && q.kind !== 'brush') { razed++; reward(); }
    const heavy = q.kind === 'hut' || q.kind === 'tower' || q.kind === 'wheel';
    const p = V(q.x,heavy ? 2 : .7,q.z), impulse = V(dx,0,dz).multiplyScalar(5);
    if (q.kind === 'drum') {
      if (ours) big(p,1.15,STUFF.drum);
      else dirt(p,3.8);
      late.push({ t:.17, p, r:9.5, ours });
      return;
    }
    const foliage = q.kind === 'brush';
    ruin.chunks(p,STUFF[q.kind],heavy ? 46 : 12,heavy ? 9 : 5,heavy ? .95 : foliage ? .24 : .55,impulse,heavy || q.kind==='fence' || q.kind==='rack' || q.kind==='cart');
    FX.emit(p,{n:heavy ? 14 : 6,color:foliage ? STUFF.brush : [0xa89878,0x7d6c50],
      speed:4,up:1.6,life:heavy ? 1.3 : .7,size:heavy ? 1.6 : .65,grow:1.5,glow:false,
      alpha:.38,spread:q.r*.6,dir:impulse.multiplyScalar(.5)});
    if (!foliage) {
      const side = pan(p), distance = p.distanceTo(pos);
      if (q.kind==='bags') sfx.clayHit(side,distance);
      else if (q.kind==='hog') sfx.bearHit(side,distance);
      else sfx.woodBreak(side,distance,heavy);
      shake(heavy ? .2 : .07);
    }
  };
  function demolish(p, radius, ours) {
    for (const q of props) {
      if (!q.up) continue;
      const x = q.x-p.x, z = q.z-p.z, d = Math.hypot(x,z);
      if (d < radius + q.r*.55) smash(q,x/(d||1),z/(d||1),ours);
    }
    for (const q of palms) if (q.up && Math.hypot(q.x-p.x,q.z-p.z)<radius+1)
      topple(q,q.x-p.x,q.z-p.z,ours);
  }
  const tops = { wheel:4.55, cart:2.3, rack:2.3, hut:5.1, tower:7.4, crate:1.65, drum:1.4, bags:1, hog:1.85, brush:1.05 };
  function firstHit(q, enemy) {
    let t = groundEntry(q,height), target = null, wall = null;
    if (enemy) {
      const u = armorEntry(q,bull.root,bull.Y,true);
      if (u<t) { t=u; target=bull; }
    } else for (const e of E) if (e.st==='fly') {
      const u = armorEntry(q,e.o,e.Y,false);
      if (u<t) { t=u; target=e; }
    }
    for (const o of cover) if (o.up) {
      const u = !o.kind ? shellEntry(q,o.x,o.z,.43,6.6*o.o.scale.y)
        : o.kind==='fence' ? fenceEntry(q,o) : shellEntry(q,o.x,o.z,o.r+.18,tops[o.kind]);
      if (u<t) { t=u; wall=o; target=null; }
    }
    if (t===Infinity) return null;
    q.on = q.o.visible = false;
    q.p.lerpVectors(q.prev,q.p,t);
    return {target,wall};
  }
  const cover = [...props,...palms];
  const pos = bull.root.position, mine = { v: 0, h: field.start.yaw, slip: 0, spin: 0 }; let motor = null, live = false, puff = 0; onEnd(() => motor && motor.stop());
  s.userData.dog = { E, RK: [], T: bull, ground, props, palms, incoming: TH, shots: MY, blaze, mine };
  const spawn = (e, a, r) => { e.st = 'fly'; e.t = 0; e.spin = 0; e.hp = e.max; e.hurt = 0; e.ch = 0; const R = Math.min(r, 62); e.p.set(pos.x + Math.sin(a) * R, 0, pos.z + Math.cos(a) * R); const dx = e.p.x - field.c[0], dz = e.p.z - field.c[1], d = Math.hypot(dx, dz), lim = field.r + 8; if (d > lim) { e.p.x = field.c[0] + dx / d * lim; e.p.z = field.c[1] + dz / d * lim; } e.a = Math.atan2(e.p.x - pos.x, e.p.z - pos.z); e.r = rand(20, 32); e.da = rand(.1, .2) * pick([-1, 1]); e.lastYaw = e.yaw = e.ty = e.a + Math.PI; e.o.visible = true; e.Y.position.set(0, 1.5, -.1); e.Y.rotation.set(0, 0, 0); e.o.rotation.set(0, e.yaw, 0); e.v.set(0, 0, 0); };
  const pan = p => tmp.copy(p).applyMatrix4(cam.matrixWorldInverse).normalize().x;
  const kill = e => { e.st = 'dead'; e.t = 0; const q = e.p.clone().add(V(0, 1.8, 0)); big(q, e.ace ? 2 : 1.25); if (e.ace) for (let i = 1; i < 6; i++) late.push({ t: i * .24, p: q.clone().add(V(rand(-5, 5), rand(0, 3), rand(-5, 5))), k: rand(.8, 1.3) }); e.o.traverse(o => { if (o.isMesh) o.material = burnt; }); ejectTurret(e); };
  const topple = (q, dx, dz, ours = false) => { if (!q.up) return; q.up = false; if (ours) { trees++; reward(); } if (!dx && !dz) dz=1; sfx.woodBreak(pan(q.o.position),q.o.position.distanceTo(pos)); const ax = V(dz, 0, -dx).normalize(), from = q.o.quaternion.clone(), to = new THREE.Quaternion().setFromAxisAngle(ax, 1.5).multiply(from); FX.emit(V(q.x, .4, q.z), { n: 10, color: [0x8a7550, 0x5e8a3a], speed: 4, life: .8, size: .5, glow: false, g: 6 }); tween(.75, k => { q.o.quaternion.slerpQuaternions(from, to, k); }, ease.in); };
  // Long tracks bridge a narrow hole. Use the contact points under both
  // tracks, also for burnt hulls as the blast excavates the soil under them.
  function settle(o, p, yaw, halfWidth, halfLength, dt, bounce = 0) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const pad = (x,z) => height(p.x + cos*x + sin*z, p.z - sin*x + cos*z);
    const fl = pad(-halfWidth,halfLength), fr = pad(halfWidth,halfLength);
    const bl = pad(-halfWidth,-halfLength), br = pad(halfWidth,-halfLength);
    const pitch = clamp((bl+br-fl-fr)/(4*halfLength),-.21,.21);
    const roll = clamp((fr+br-fl-bl)/(4*halfWidth),-.19,.19);
    p.y = damp(p.y,(fl+fr+bl+br)*.25 + bounce,12,dt);
    o.position.y = p.y;
    const rot = o.rotation;
    rot.set(damp(rot.x,pitch,9,dt),yaw,damp(rot.z,roll,9,dt),'YXZ');
  }
  function ejectTurret(e) {
    // Preserve the world transform so the loose turret cannot follow its hull.
    all.attach(e.Y);
    const angle=rand(TAU), scale=e.o.scale.x;
    e.fly=V(Math.sin(angle)*3.1*scale,e.ace ? 19 : 14,Math.cos(angle)*3.1*scale);
    e.bounced=false;
    e.Y.rotation.reorder('YXZ');
    e.Y.rotation.x=0;
    e.Y.rotation.z=0;
  }
  function updateWreck(e,dt) {
    // Ground drag brings both translation and spin to a definite stop.
    const speed=e.v.length();
    if (speed>0) {
      const next=Math.max(0,speed-11*dt);
      e.p.addScaledVector(e.v,dt*(speed+next)/(2*speed));
      e.v.multiplyScalar(next/speed);
    }
    e.yaw+=e.spin*dt;
    e.spin=Math.sign(e.spin)*Math.max(0,Math.abs(e.spin)-3*dt);
    e.o.position.copy(e.p);
    settle(e.o,e.p,e.yaw,1.32*e.o.scale.x,1.3*e.o.scale.x,dt);
    if (!e.fly) return;
    const p=e.Y.position, scale=e.o.scale.x;
    e.fly.y-=24*dt;
    p.addScaledVector(e.fly,dt);
    e.Y.rotation.y+=dt*(e.bounced ? .65 : 3);
    // Roll over once in flight, ending with the flat turret base down.
    const phase=Math.min(1,e.t/(e.ace ? 1.42 : 1.08));
    e.Y.rotation.z=TAU*phase;
    const floor=height(p.x,p.z)+.29*scale;
    if (p.y>floor || e.fly.y>0) return;
    p.y=floor;
    e.Y.rotation.z=0;
    if (!e.bounced) {
      e.bounced=true;
      e.fly.multiplyScalar(.24);
      e.fly.y=2.3;
    } else e.fly=null;
  }
  const step = dt => {
    ruin.step(dt); blaze.step(dt); lamp.intensity *= Math.exp(-5*dt);
    for (let i=late.length-1;i>=0;i--) {
      const j=late[i];
      if ((j.t-=dt)>0) continue;
      late.splice(i,1);
      if (j.k) { big(j.p,j.k); continue; }
      if (j.artillery) dirt(j.p,3.2);
      demolish(j.p,j.r,j.ours);
      if (hitAll && j.ours) hitAll(j.p,j.r);
    }
    bull.update(dt); if (live && !motor) motor = tankMotor(); if (motor) motor.set(Math.min(1, Math.abs(mine.v) / 13));
    for (const e of E) {
      if (e.st === 'off') continue; e.t += dt; e.hurt = Math.max(0, e.hurt - dt * 5);
      if (e.st === 'dead') {
        updateWreck(e,dt);
        if (Math.random() < dt * (e.t < 4 ? 13 : 2.5)) FX.smoke(e.p.clone().add(V(0, 1.4, 0)), 1.7); if (Math.random() < dt * (e.t < 3 ? 40 : 7)) FX.fire(e.p.clone().add(V(rand(-.8, .8), 1.3, rand(-.8, .8))), 1.2); continue; }
      if (e.live) for (const q of palms) if (q.up && Math.hypot(q.x-e.p.x,q.z-e.p.z)<1.7*e.o.scale.x) topple(q,e.v.x,e.v.z);
      if (e.live) for (const q of props) if (q.up && (q.kind!=='drum' || e.v.lengthSq()>100) && Math.hypot(q.x - e.p.x, q.z - e.p.z) < q.r + 1.5 * e.o.scale.x) smash(q, e.v.x * .1, e.v.z * .1);
      e.a += e.da * dt; const tx = pos.x + Math.sin(e.a) * e.r - e.p.x, tz = pos.z + Math.cos(e.a) * e.r - e.p.z, d = Math.hypot(tx, tz) || 1, sp = e.live === false ? 0 : Math.min(e.ace ? 6 : 8.5, d * .8); dir.set(tx / d * sp, 0, tz / d * sp); for (const q of E) if (q !== e && q.st === 'fly') { const ax = e.p.x - q.p.x, az = e.p.z - q.p.z, m = ax * ax + az * az; if (m < 49 && m > .01) { dir.x += ax / m * 22; dir.z += az / m * 22; } }
      // Bears steer around fuel. A hard ram can still send one through it.
      if (e.live) for (const o of props) if (o.up && o.kind==='drum') {
        const dx=e.p.x-o.x, dz=e.p.z-o.z, distance=Math.hypot(dx,dz);
        const clearance=3.4+1.5*e.o.scale.x;
        if (distance>=clearance || distance<.001) continue;
        const push=(clearance-distance)*4.6/distance;
        dir.x+=dx*push; dir.z+=dz*push;
      }
      e.v.lerp(dir, 1 - Math.exp(-2 * dt)); e.p.addScaledVector(e.v, dt);
      const fx = e.p.x - field.c[0], fz = e.p.z - field.c[1], fd = Math.hypot(fx, fz); if (fd > field.r + 9) { e.p.x = field.c[0] + fx / fd * (field.r + 9); e.p.z = field.c[1] + fz / fd * (field.r + 9); if (!e.boundary) e.da *= -1; e.boundary = true; } else if (fd < field.r + 8) e.boundary = false;
      e.yaw+=e.spin*dt;
      e.spin*=Math.exp(-4*dt);
      if (e.v.lengthSq() > .6) { const w = Math.atan2(e.v.x, e.v.z); e.yaw += Math.atan2(Math.sin(w - e.yaw), Math.cos(w - e.yaw)) * (1 - Math.exp(-3.4 * dt)); } const focus = e.ch > 0 && e.ch <= .48 ? e.lock : pos, aim = Math.atan2(focus.x - e.p.x, focus.z - e.p.z); e.ty += Math.atan2(Math.sin(aim - e.ty), Math.cos(aim - e.ty)) * (1 - Math.exp(-5 * dt)); settle(e.o,e.p,e.yaw,1.32*e.o.scale.x,1.3*e.o.scale.x,dt); e.o.position.set(e.p.x + rand(-.08, .08) * e.hurt, e.p.y + Math.sin(e.t * 13) * .025, e.p.z + rand(-.08, .08) * e.hurt); e.o.rotation.y = e.yaw; e.Y.rotation.y = e.ty - e.yaw; animateBear(e,dt); if (e.v.lengthSq() > 9 && (e.cropTimer = (e.cropTimer||0)-dt)<=0) {
        e.cropTimer=.14;
        ground.rice.flatten(e.p.x,e.p.z,1.7*e.o.scale.x,false);
      }
      if (!ground.rice.submerged(e.p.x,e.p.z) && e.v.lengthSq() > 9 && Math.random() < dt * 7) FX.emit(tmp.set(e.p.x, .3, e.p.z).clone(), { n: 1, color: 0xb59a6a, speed: .8, up: .8, life: 1, size: 1, grow: 2, glow: false, alpha: .35 });
    }
    for (const L of [MY, TH]) for (const q of L) if (q.on) { q.t += dt; q.prev.copy(q.p); if (L===TH && q.t>q.drop) q.v.y-=14*dt; q.p.addScaledVector(q.v, dt); q.o.position.copy(q.p); if (L===MY) FX.emit(q.p, { n: 1, color: 0xffd9a0, speed: .3, life: .22, size: .6 }); if (q.t > 3) q.on = q.o.visible = false; }
  }; onUpdate(step);
  const load = (L, from, v) => { const q = L.find(o => !o.on) || L[0]; q.on = q.o.visible = true; q.t = 0; q.prev.copy(from); q.p.copy(from); q.v.copy(v); q.o.position.copy(from); q.o.lookAt(tmp.copy(from).add(v)); return q; };
  const footprints = { fence:[1.8,.19], bags:[2.15,.22], drum:[.78,.43],
    rack:[2,.5], cart:[1.35,1], wheel:[2.2,.72], tower:[1.17,1.17], hut:[2.5,2] };
  function confine() {
    const x=pos.x-field.c[0], z=pos.z-field.c[1], d=Math.hypot(x,z);
    if (d>field.r) {
      pos.x=field.c[0]+x/d*field.r;
      pos.z=field.c[1]+z/d*field.r;
    }
  }
  function collide(player,ram,throttle) {
    const nearby=[];
    for (const q of cover) {
      if (!q.up || Math.abs(q.x-pos.x)>9 || Math.abs(q.z-pos.z)>9) continue;
      const size=footprints[q.kind], w=size ? size[0] : q.r ?? .2;
      const l=size ? size[1] : q.kind==='crate' ? .52 : w;
      nearby.push({q, obstacle:body(q,q.o.rotation.y,w,l,Infinity)});
    }
    const tanks=[];
    for (const e of E) if (e.st!=='off') {
      const scale=e.o.scale.x;
      const hull=body(e.p,e.yaw,1.65*scale,2.2*scale,scale**3,e.v.x,e.v.z,e.spin);
      tanks.push({e,hull});
    }
    // Revisit contacts so a wreck can push another wreck or pin against cover.
    for (let pass=0;pass<4;pass++) {
      let touching=false;
      // Evaluate the whole leading edge before a side correction can move it.
      const driveSpeed=player.vx*player.s+player.vz*player.c;
      for (const {q,obstacle} of nearby) {
        if (!q.up) continue;
        const hit=contact(player,obstacle);
        if (!hit || hit.front<=.35 || player.vx*hit.nx+player.vz*hit.nz<=0) continue;
        if (driveSpeed<=(q.kind ? 1.5 : 2) && !(throttle && driveSpeed>.05)) continue;
        if (q.kind) smash(q,player.s,player.c,true);
        else topple(q,player.s,player.c,true);
        if (q.kind!=='brush') { player.vx*=.9; player.vz*=.9; }
      }
      for (const {q,obstacle} of nearby) {
        if (!q.up || q.kind==='brush') continue;
        const hit=contact(player,obstacle);
        if (hit) { resolve(player,obstacle,hit); touching=true; }
      }
      for (let i=0;i<tanks.length;i++) {
        const {e,hull}=tanks[i];
        for (let j=0;j<i;j++) {
          const other=tanks[j].hull, pair=contact(hull,other);
          if (pair) { resolve(hull,other,pair); touching=true; }
        }
        const hit=contact(player,hull);
        if (!hit) continue;
        touching=true;
        const drive=player.vx*player.s+player.vz*player.c;
        const closing=resolve(player,hull,hit);
        if (pass || closing<1.8) continue;
        const hard=ram && e.st==='fly' && drive>7 && drive*hit.front>6 && closing>6
          && e.t-(e.ram ?? -9)>1;
        if (hard) { e.ram=e.t; ram(e); }
        if (G.time-(e.scr ?? -9)>.4) {
          e.scr=G.time;
          FX.emit(V(hit.x,pos.y+.85,hit.z),{n:Math.min(12,Math.ceil(closing)),
            color:[0xfff2c0,0xffb03a],speed:6,life:.26,size:.17,g:12});
          if (hard) sfx.bullHit(pan(e.p));
          else sfx.bearHit(pan(e.p),Math.max(3,16-closing));
          shake(Math.min(.3,.019*closing));
        }
      }
      confine();
      if (!touching) break;
    }
    for (const {e,hull} of tanks) {
      e.v.set(hull.vx,0,hull.vz);
      e.spin=clamp(hull.spin,-3,3);
      e.o.position.x=e.p.x;
      e.o.position.z=e.p.z;
    }
  }
  const drive = (dt, wx, wz, ram) => {
    if (!dt) return;
    const m=Math.min(1,Math.hypot(wx,wz));
    let steer=0, target=0;
    if (m>.1) {
      const angle=Math.atan2(wx,wz)-mine.h;
      let dy=Math.atan2(Math.sin(angle),Math.cos(angle));
      const back=Math.abs(dy)>2.1;
      if (back) dy=Math.atan2(Math.sin(dy+Math.PI),Math.cos(dy+Math.PI));
      steer=clamp(dy*5,-2.3,2.3);
      target=(back ? -9 : 13)*m*Math.max(.25,Math.cos(dy));
    }
    // Track grip damps a sideways skid faster than forward momentum.
    mine.v=damp(mine.v,target,m>.1 ? 2.6 : 3.5,dt);
    mine.slip*=Math.exp(-6*dt);
    mine.spin*=Math.exp(-5*dt);
    const turn=(steer+mine.spin)*dt;
    mine.h+=turn;
    const sx=Math.sin(mine.h), sz=Math.cos(mine.h);
    const oldX=pos.x, oldZ=pos.z;
    pos.x+=(sx*mine.v+sz*mine.slip)*dt;
    pos.z+=(sz*mine.v-sx*mine.slip)*dt;
    confine();
    const player=body(pos,mine.h,2,3.2,1.85,(pos.x-oldX)/dt,(pos.z-oldZ)/dt,turn/dt);
    collide(player,ram,target>2);
    mine.v=player.vx*sx+player.vz*sz;
    mine.slip=player.vx*sz-player.vz*sx;
    mine.spin=clamp(player.spin-steer,-1.6,1.6);
    const travel=(pos.x-oldX)*sx+(pos.z-oldZ)*sz;
    const bounce=.012*Math.sin(G.time*17)*Math.min(1,Math.abs(mine.v)/5);
    settle(bull.root,pos,mine.h,1.55,1.92,dt,bounce);
    bull.roll(travel-turn*1.6,travel+turn*1.6);
    if (!ground.rice.submerged(pos.x,pos.z) && Math.abs(mine.v)>3 && (puff-=dt)<=0) {
      puff=.07;
      for (const k of [-1.6,1.6]) FX.emit(V(pos.x-sx*2.8+sz*k,.3,pos.z-sz*2.8-sx*k),
        { n:1,color:0xb59a6a,speed:.8,up:1,life:1.1,size:1,grow:2.2,glow:false,alpha:.4 });
    }
    if ((walk+=Math.abs(travel)+Math.abs(turn)*1.6)>.8) {
      for (const k of [-1.62,1.62]) ruin.tread(pos.x+sz*k,pos.z-sx*k,mine.h,walk+.12);
      walk=0;
    }
  };
  let vy = field.start.yaw, vp = -.05; const fwd = V(), sh = () => { fwd.set(Math.sin(vy) * Math.cos(vp), Math.sin(vp), Math.cos(vy) * Math.cos(vp)); C.pos.set(pos.x - Math.sin(vy) * 13, 7.9 + pos.y*.42, pos.z - Math.cos(vy) * 13); C.look.copy(C.pos).addScaledVector(fwd, 20); C.look.y -= 3.42; C.fov = 56 + bull.kick * 5; }; const view = () => { vy = field.start.yaw; sh(); return [C.pos.toArray(), C.look.toArray(), C.fov]; };

  const play = (immediate = false) => minigame({ immediate, title: 'THE BULL', how: (COARSE ? 'Drive with the stick. Hold to fire.' : 'WASD to drive. Aim and hold to fire.') + ' Smash 4 obstacles for a heavy shell. Shoot drums for chain reactions.', art: 'tank', fallback: { k: 0, bail: 0, trees: 0 } }, (mg, done) => {
    loadGuns(); live = true; const bx = mg.ui('<div style="display:flex;justify-content:space-between"><b>The Bull</b><span id="nn">12 bears</span></div><div class="meter"><i style="width:100%"></i></div><div data-charge style="display:flex;justify-content:space-between;color:#ffd17a"><span>Heavy shell</span><strong></strong></div>', 'topbox combat pass'), hud = mg.ui('<canvas></canvas>', 'pass').firstChild, c = hud.getContext('2d'); hud.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none';
    const ammo = bx.querySelector('[data-charge]'), pips = ammo.lastChild;
    let lastCharge = -1;
    const yell = (t, col) => { pop(t, col, mg); }, stick = { x: 0, y: 0 }; if (COARSE) { const el = mg.ui('<i></i>', 'stick'), nb = el.firstChild; let id = null; const mv = e => { if (e.pointerId !== id) return; e.stopPropagation(); const r = el.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = -y; nb.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, off = e => { if (e.pointerId !== id) return; e.stopPropagation(); id = null; stick.x = stick.y = 0; nb.style.transform = ''; }; el.addEventListener('pointerdown', e => { e.stopPropagation(); id = e.pointerId; try { el.setPointerCapture(id); } catch { } mv(e); }); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); }
    let hp = 100, k = 0, bail = 0, cool = 0, wave = 0, atk = 3, over = 0, hurt = 0, mark = 0, safe = 0; const aim = V(0, 1, 40), ray = V(), foes = () => E.filter(e => e.st === 'fly'), send = L => L.forEach(([i, a, r]) => spawn(E[i], vy + a, r)); E.forEach(e => { e.live = true; }); foes().forEach(e => { e.a = Math.atan2(e.p.x - pos.x, e.p.z - pos.z); }); sh();
    const next = () => { wave++; if (wave === 1) { yell('MORE BEARS', '#ff6a4a'); sfx.bearWave(); send([[4, -.6, 50], [5, .55, 52], [6, 1.5, 46], [7, -1.6, 48]]); } else if (wave === 2) { yell('THE BIG BEAR', '#ff3b2a'); sfx.bearWave(true); send([[11, .05, 54], [8, -.8, 48], [9, .85, 48], [10, 2.4, 44]]); } else if (!over) { over = 2.6; tween(.35, q => { G.ts = lerp(.35, 1, q); }, ease.lin, true); yell('BULL MARKET', '#3dff8b'); sfx.fanfare(); } };
    hitAll = (p, r) => { for (const e of foes()) if (e.p.distanceTo(p) < r) hitBear(e, 3); }; razed = 0;
    // Indirect fire churns the field without filling the chase camera with flames.
    const barrage = () => {
      const a = vy + pick([-1,1])*rand(.42,1.15), d = rand(19,39);
      const x=pos.x+Math.sin(a)*d, z=pos.z+Math.cos(a)*d;
      if (Math.hypot(x-field.c[0],z-field.c[1]) > field.r) { sfx.bearGun(-Math.sin(a-vy),70); return; }
      sfx.valleyIncoming(-Math.sin(a-vy));
      late.push({ t:1.05, p:V(x,height(x,z)+.18,z), r:3.6, artillery:true, ours:false });
    };
    const hitBear = (e, n) => { e.hp -= n; e.hurt = 1; mark = 1; if (e.hp <= 0) { kill(e); k++; hitstop(.06); if (e.ace) yell('MARKET CORRECTED', '#ffcf4a'); else if (k % 2) yell(pick(['BEAR DOWN', 'SHORT SQUEEZED', 'LIQUIDATED', 'STOPPED OUT', 'BOUGHT THE DIP']), '#ffcf4a'); bx.querySelector('#nn').textContent = N - k ? `${N - k} bear${N - k > 1 ? 's' : ''}` : 'All clear'; } else { sfx.bearHit(pan(e.p),e.p.distanceTo(pos)); } };
    const ram = e => {
      hitBear(e,2);
      if (e.hp>0 || !e.ace) yell('HORNED', '#ffcf4a');
    };
    mg.update(dt => {
      const f = G.mouse, Q = G.keys, on = !COARSE || f.down, down = f.down || Q.has('Space'), kx = (Q.has('KeyD') || Q.has('ArrowRight') ? 1 : 0) - (Q.has('KeyA') || Q.has('ArrowLeft') ? 1 : 0) + stick.x, ky = (Q.has('KeyW') || Q.has('ArrowUp') ? 1 : 0) - (Q.has('KeyS') || Q.has('ArrowDown') ? 1 : 0) + stick.y;
      const nx = f.nx, ny = clamp(f.ny + (COARSE ? .14 : 0), -1, 1), e0 = Math.max(0, Math.abs(nx) - .34) / .66; vy += (on ? -Math.sign(nx) * e0 ** 1.4 * 2.3 : 0) * dt; if (COARSE && !on) vy -= stick.x * 1.1 * dt; vp = damp(vp, clamp((on ? ny * .14 : 0) - .05, -.16, .06), 4, dt); drive(dt, Math.sin(vy) * ky - Math.cos(vy) * kx, Math.cos(vy) * ky + Math.sin(vy) * kx,ram); sh();
      ray.set(on ? nx : 0, on ? ny : 0, .5).unproject(cam).sub(cam.position).normalize(); let best = null, bd = 9; for (const e of E) if (e.st === 'fly') { tmp.copy(e.p); tmp.y += e.ace ? 3 : 1.7; tmp.sub(cam.position); const d = tmp.length(), a = Math.acos(clamp(tmp.dot(ray) / d, -1, 1)); if (a < Math.max(COARSE ? .075 : .05, (e.ace ? 4.2 : 2.7) / d) && a < bd) { bd = a; best = e; } }
      // Give a directly sighted drum priority over a bear behind it.
      let drum = null, nearest = best ? best.p.distanceTo(cam.position) : 90;
      for (const o of props) if (o.up && o.kind==='drum') {
        tmp.set(o.x,.7,o.z).sub(cam.position);
        const d = tmp.length();
        if (d < nearest && tmp.dot(ray) > 0 && tmp.cross(ray).lengthSq() < (COARSE ? 2.25 : 1.2)) {
          nearest=d; drum=o;
        }
      }
      if (drum) aim.set(drum.x,.65,drum.z);
      else if (best) { const d = Math.max(0,best.p.distanceTo(pos)-4) / 92; aim.copy(best.p).addScaledVector(best.v, d); aim.y = best.p.y + (best.ace ? 2.8 : 1.5); } else {
        // Aimed dirt shots should land under the sight. Previously they
        // passed through a point above the floor and burst well beyond it.
        const distance = ray.y < -.02 ? cam.position.y / -ray.y : 90;
        aim.copy(cam.position).addScaledVector(ray,clamp(distance,19.5,90));
        if (distance < 90) aim.y = height(aim.x,aim.z)+.1;
        else aim.y = Math.min(aim.y,9);
      }
      const bs = bull.Y.getWorldPosition(V()), ax = aim.x - bs.x, az = aim.z - bs.z, want = Math.atan2(ax, az) - mine.h; bull.yaw += Math.atan2(Math.sin(want - bull.yaw), Math.cos(want - bull.yaw)) * (1 - Math.exp(-13 * dt)); bull.pitch = damp(bull.pitch, clamp(Math.atan2(aim.y - bs.y - .5, Math.hypot(ax, az)), -.14, .35), 13, dt); cool = Math.max(0, cool - dt); mark = Math.max(0, mark - dt * 4); safe = Math.max(0, safe - dt); hurt = Math.max(0, hurt - dt * 2);
      if (down && !cool && !over) { cool = .62; const m = bull.muzzle(); dir.copy(aim).sub(m).normalize(); const shot = load(MY, m, dir.clone().multiplyScalar(92));
        shot.heavy = charge===4;
        if (shot.heavy) charge=0;
        shot.o.scale.setScalar(shot.heavy ? 2.25 : 1.5);
        bull.fire(); sfx.bullGun(shot.heavy); shake(.27); mine.v -= 1.6 * Math.cos(bull.yaw); FX.emit(m, { n: 1, color: 0xffe0a8, speed: 0, life: .1, size: 8, grow: 1.4 }); FX.emit(m, { n: 12, color: [0xd8cfbd, 0x9a9184], speed: 5, life: .9, size: 1.1, grow: 2.4, glow: false, alpha: .45, dir: dir.clone().multiplyScalar(7) }); FX.emit(V(pos.x, .2, pos.z), { n: 22, color: [0x8a7048, 0x5f4a2c], speed: 11, life: .9, size: 1.5, grow: 2.2, glow: false, alpha: .45, spread: 2.4 }); }
      if (!over && (shellT -= dt) <= 0) { shellT = rand(1.7, 3.4); barrage(); } if (Math.random() < dt * 26) FX.emit(V(cam.position.x + rand(-16, 16), rand(.5, 9), cam.position.z + rand(-16, 16)).addScaledVector(fwd, 14), { n: 1, color: pick([0xff7a2a, 0xffb04a, 0x8a8078]), speed: .7, up: .8, life: 2.2, size: .13, grow: .6 });
      for (const q of MY) if (q.on) {
        const hit = firstHit(q,false);
        if (!hit) continue;
        const { target, wall } = hit;
        if (wall?.kind) smash(wall,q.v.x/92,q.v.z/92,true);
        else if (wall) topple(wall,q.v.x,q.v.z,true);
        if (target) {
          FX.emit(q.p,{n:16,color:[0xfff2c0,0xffb03a,0xff6a1f],speed:13,life:.45,size:.6,g:9});
          hitBear(target,q.heavy ? 3 : 1);
        }
        if (q.heavy || (!target && wall?.kind!=='drum')) {
          if (!target || target.hp>0) big(q.p,q.heavy ? 1.42 : .88,STUFF[wall?.kind] || [0x4a3520,0x6b5130]);
          const radius = q.heavy ? 8 : 5;
          for (const e of foes()) if (e!==target && e.p.distanceTo(q.p)<radius)
            hitBear(e,q.heavy ? 2 : 1);
        }
      }
      if (!over) atk -= dt; if (atk <= 0) { const L = foes().filter(e => e.ch <= 0 && e.p.distanceTo(pos) < 60); if (L.length) { const shooter = pick(L); shooter.ch = 1.05; shooter.lock = pos.clone(); sfx.bearAim(pan(shooter.p)); } atk = rand(1.2, 2) - wave * .22; }
      for (const e of E) if (e.st === 'fly') {
        // Lock before firing. Moving during the last part of the warning dodges the salvo.
        if (e.ch > .48) e.lock.copy(pos);
        if (e.ch > 0 && (e.ch -= dt) <= 0) {
          const m=e.gun.localToWorld(V(0,0,1.76));
          const d = Math.hypot(e.lock.x-m.x,e.lock.z-m.z), travel = Math.max(.25,d/28);
          for (const off of e.ace ? [-.16,0,.16] : [0]) {
            const a = Math.atan2(e.lock.x-m.x,e.lock.z-m.z) + off;
            load(TH,m,V(Math.sin(a)*28,(e.lock.y+1.45-m.y)/travel,Math.cos(a)*28)).drop = travel;
          }
          e.kick=1;
          sfx.bearGun(pan(m),d,e.ace);
        }
      }
      for (const q of TH) if (q.on) {
        const hit = firstHit(q,true);
        if (!hit || over) continue;
        const { wall, target } = hit;
        if (target) {
          // A tight shower of steel chips at the contact point, no flash or smoke.
          FX.emit(q.p,{n:10,color:[0xffdf91,0xfff4cc],speed:6,life:.22,size:.15,g:15,grow:0});
          if (safe) continue;
          hp -= 13; hurt = 1; sfx.bullHit(pan(q.p)); shake(.19);
          if (hp <= 0) {
            hp=100; bail++; safe=2.5; yell('BAILED OUT','#5fe0ff'); sfx.bearWave();
          }
        } else {
          if (wall?.kind) smash(wall,q.v.x/28,q.v.z/28);
          else if (wall) topple(wall,q.v.x,q.v.z);
          if (wall?.kind!=='drum') {
            const p = V(q.p.x,height(q.p.x,q.p.z)+.18,q.p.z);
            dirt(p,2.5);
            demolish(p,2.3,false);
          }
        }
      }
      if (charge !== lastCharge) {
        pips.textContent = charge===4 ? 'READY' : '◆'.repeat(charge)+'◇'.repeat(4-charge);
        ammo.style.color = charge===4 ? '#85ffbd' : '#ffd17a';
        lastCharge = charge;
      }
      const bar = bx.querySelector('i'); bar.style.width = hp + '%'; bar.style.background = safe ? '#5fe0ff' : hp < 40 ? '#ff4b3a' : ''; if (!over && !foes().length) next(); if (over && (over -= dt) <= 0) { done({ k, bail, razed, trees }); return; }
      // brackets, arrows to whoever is behind you, and the gunsight with its reload ring
      const W = innerWidth, H = innerHeight; if (hud.width !== W || hud.height !== H) { hud.width = W; hud.height = H; } c.clearRect(0, 0, W, H); if (hurt) { const g = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(255,30,10,0)'); g.addColorStop(1, `rgba(255,30,10,${hurt * .6})`); c.fillStyle = g; c.fillRect(0, 0, W, H); } c.lineCap = 'round'; const blink = G.time % .24 < .14;
      // Share the projection for the bracket and the closing warning arc.
      // Stack offscreen threats so a second bear cannot hide a warning.
      const sides = [[],[]];
      for (const e of E) if (e.st === 'fly') {
        const col = e.ch > 0 ? blink ? '#fff' : '#ff2a1a' : '#ff6a4a';
        tmp.copy(e.p); tmp.y += e.ace ? 3.2 : 1.9;
        const q = toScreen(tmp), v = tmp.applyMatrix4(cam.matrixWorldInverse);
        if (v.z >= 0 || q.x <= 26 || q.x >= W-26) {
          sides[v.x>0 ? 1 : 0].push(col);
          continue;
        }
        const r = clamp((e.ace ? 5 : 2.9)*H*cam.projectionMatrix.elements[5]/1.96/-v.z,12,H*.24);
        const l = r*.3;
        if (e.ch > 0) {
          c.beginPath();
          c.arc(q.x,q.y,r*1.14,-Math.PI/2-Math.PI*e.ch/2,-Math.PI/2+Math.PI*e.ch/2);
          c.lineWidth=6; c.strokeStyle='#291609'; c.stroke();
          c.lineWidth=3; c.strokeStyle=e.ch<.48 ? '#ff4531' : '#ffda68'; c.stroke();
        }
        c.strokeStyle=col; c.lineWidth=e.ch>0 ? 3.5 : 2; c.beginPath();
        for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
          c.moveTo(q.x+a*r,q.y+b*(r-l)); c.lineTo(q.x+a*r,q.y+b*r); c.lineTo(q.x+a*(r-l),q.y+b*r);
        }
        c.stroke();
        if (e.hp < e.max) {
          const y = q.y-r-(e.ch>0 ? r*.14 : 0)-13;
          c.fillStyle='rgba(0,0,0,.6)'; c.fillRect(q.x-r,y,r*2,6);
          c.fillStyle='#ff6a4a'; c.fillRect(q.x-r,y,r*2*e.hp/e.max,6);
        }
      }
      const size = clamp(H*.023,9,15);
      sides.forEach((colors,side)=>colors.forEach((col,i)=>{
        const step = side ? size : -size, x = side ? W-25 : 25;
        const y = H*.46 + (i-(colors.length-1)/2)*size*2.55;
        c.fillStyle=col; c.strokeStyle='#251409'; c.lineWidth=3; c.beginPath();
        c.moveTo(x+step,y); c.lineTo(x-step*.82,y-size); c.lineTo(x-step*.82,y+size);
        c.closePath(); c.stroke(); c.fill();
      }));
      if (on || down) { const x = on ? (nx + 1) / 2 * W : W / 2, y = on ? (1 - ny) / 2 * H : H / 2, col = mark > .1 ? '#ff4b3a' : drum || charge===4 ? '#ffd36a' : best ? '#3dff8b' : '#fff', r = 19 - mark * 5; for (const [w, s2] of [[7, 'rgba(0,0,0,.6)'], [3.5, col]]) { c.lineWidth = w; c.strokeStyle = s2; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - cool / .62)); c.stroke(); c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3)); c.lineTo(x + Math.cos(a) * (r + 13), y + Math.sin(a) * (r + 13)); } c.stroke(); } c.fillStyle = col; c.fillRect(x - 2.5, y - 2.5, 5, 5); }
    });
    startFarmers(mg,s,field,bull,mine,E);
  });
  const line = () => { for (const [i, x, z] of [[0, -9, 58], [1, -3, 62], [2, 4, 61], [3, 10, 57]]) { const e = E[i]; spawn(e, 0, 40); e.p.set(x, 0, z); e.live = false; e.lastYaw = e.yaw = e.ty = Math.PI; } };
  const clear = (x, z, r) => {
    for (const e of E) if (e.st==='dead' && Math.hypot(e.Y.position.x-x,e.Y.position.z-z)<r+2)
      e.Y.visible=false;
    ground.clear(x,z,r); for (const q of [...field.palms, ...props]) if (Math.hypot(q.x - x, q.z - z) < r) q.o.visible = q.up = false; for (const e of E) if (e.st === 'dead' && Math.hypot(e.p.x - x, e.p.z - z) < r + 2) { const a = Math.atan2(e.p.x - x, e.p.z - z); e.p.set(x + Math.sin(a) * (r + 5), 0, z + Math.cos(a) * (r + 5)); e.o.position.set(e.p.x, 0, e.p.z); } };
  const end = () => { live = false; hitAll = null; late.length = 0; if (motor) { motor.stop(); motor = null; } mine.v = 0; bull.root.rotation.set(0,mine.h,0); C.fn = null; for (const q of [...MY, ...TH]) q.on = q.o.visible = false; E.forEach(e => { if (e.st === 'fly') { e.st = 'off'; e.o.visible = false; } }); };
  return { play, line, view, end, clear, big, ruin, E, drive, mine, setLive: v => { live = v; } };
}
