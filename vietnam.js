// Emergency landing: Zek Force One bellies into a rice valley, the local garrison needs a tank driver, and the meeting is still on.
import { watchtowers } from './outdoor-life.js';
import { approachFields } from './set-detail.js';
import { THREE, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, newScene, shot, camTo, orbit, onEnd, onUpdate, tween, wait, fade, cine, hint, say, reveal, shake, music, sfx, setBloom } from './core.js';
import { bellySkid } from './audio.js';
import * as K from './models.js';
import { valleyGround } from './valley-ground.js';
import { skyTex } from './scenes1.js';
import { makeBull, hedgeSuit, makeBattle } from './tank.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, tube, M, fuse } = K, asChar = (o, y, z = 0) => ({ root: o, head: grp(0, y, z, o) });
const lateLight = 0xffb878, FIELD = {
  c: [0,62], r: 66, start: { yaw: 0 },
  // Shallow flooded plots. The centre lane stays clear for the bear charge.
  paddies: [[29,34,18,13],[-26,55,22,15],[-36,88,20,16],[30,96,24,15]]
};

// ---------- the valley ----------
let frondM = null;
const frond = (len, w, lift, drop, m, n = 9) => { const p = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, z = len * (t - .12 * t * t), y = lift * t - drop * t * t, q = w * (.35 + .65 * Math.sin(Math.PI * Math.min(1, t * .9 + .1))); for (const k of [-1, 0, 1]) { p.push(k * q, y - Math.abs(k) * q * .38, z); uv.push(.5 + k * .5, t); } } for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, m); };
const leafMat = () => mat(0xffffff, { side: 2, alphaTest: .45, roughness: .6, map: tex(128, 512, (c, W, H) => { c.clearRect(0, 0, W, H); for (let i = 0; i < 46; i++) { const y = H - 8 - i / 46 * (H - 20); for (const s of [-1, 1]) { c.strokeStyle = pick(['#3f8a34', '#4f9d3a', '#35782f', '#6bb046']); c.lineWidth = rand(8, 11); c.lineCap = 'round'; c.beginPath(); c.moveTo(W / 2, y); c.quadraticCurveTo(W / 2 + s * 34, y - 14, W / 2 + s * 58, y - 6 + rand(-3, 3)); c.stroke(); } } c.fillStyle = '#8fbf5a'; c.fillRect(W / 2 - 4, 0, 8, H); }) });
function palm(h = 7, distant = false) {
  const g = grp(), bx = rand(.5, 1.4), bark = mat(0x8a6f4e, { roughness: .94 }), top = [bx, h, 0];
  const spine = [[0, -.3, 0], [bx * .12, h * .35, 0], [bx * .5, h * .72, 0], top];
  tube(spine, .17, bark, g, false, distant ? 5 : 14);
  // Keep the curved silhouette and leaf cutouts at the edge of the valley.
  // Bark and coconut details only resolve on trees in the playable area.
  if (!distant) {
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      M(new THREE.TorusGeometry(.175, .03, 5, 12), bark, bx * t ** 1.9, h * t, 0, g).rotation.x = Math.PI / 2;
    }
    const shell = mat(0x5b4a26);
    for (let i = 0; i < 4; i++) {
      M(new THREE.SphereGeometry(.15, 9, 6), shell, bx + Math.cos(i * 1.6) * .22, h - .2, Math.sin(i * 1.6) * .22, g);
    }
  }
  for (let i = 0; i < 11; i++) {
    const f = frond(rand(2.9, 3.6), .52, i % 2 ? 1.5 : .55, i % 2 ? 2.6 : 2.5, frondM, distant ? 5 : 9);
    f.position.set(...top); f.rotation.y = i / 11 * TAU + rand(-.15, .15); f.castShadow = true; g.add(f);
  }
  return fuse(g);
}
const bush = () => { const g = grp(); for (let i = 0; i < 12; i++) { const f = frond(rand(1.3, 2.1), .34, rand(1, 1.9), rand(1.2, 1.9), frondM, 5); f.rotation.y = i / 12 * TAU + rand(-.2, .2); f.castShadow = true; g.add(f); } return fuse(g); };
// One model drawn many times in a single go.
// Keep distant scenery in spatial batches. A single belt of palms around
// the whole map would intersect every camera and every shadow pass.
function scatter(scene,source,placements,shadow=true) {
  const tiles=new Map();
  for (const item of placements) {
    const key=Math.floor(item[0]/72)+','+Math.floor((item[2]-FIELD.c[1])/72);
    if (!tiles.has(key)) tiles.set(key,[]);
    tiles.get(key).push(item);
  }
  const matrix=new THREE.Matrix4(), rotation=new THREE.Quaternion(), yaw=new THREE.Euler();
  source.updateMatrixWorld(true);
  source.traverse(part=>{
    if (!part.isMesh) return;
    for (const tile of tiles.values()) {
      const mesh=new THREE.InstancedMesh(part.geometry,part.material,tile.length);
      tile.forEach(([x,y,z,k,ry,ky=k],i)=>{
        matrix.compose(V(x,y,z),rotation.setFromEuler(yaw.set(0,ry,0)),V(k,ky,k));
        mesh.setMatrixAt(i,matrix.multiply(part.matrixWorld));
      });
      mesh.castShadow=shadow;
      scene.add(mesh);
    }
  });
}
// One tile for all the limestone spires in a scene. Vertical streaks run
// down the cliffs. Small clumps of foliage break up the ledges and ridge.
function limestone(){
  let seed=3901;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const map=tex(1024,512,(c,W,H)=>{
    c.fillStyle='#d7d9cd';c.fillRect(0,0,W,H);
    for(let i=0;i<2700;i++){
      const x=roll()*W,y=roll()*H,h=roll()**2*165+5,w=roll()**3*16+1;
      c.fillStyle=i%3?'#32343942':'#fefae366';
      c.beginPath();c.moveTo(x,y-h*.46);c.lineTo(x+w*.52,y-h*.33);
      c.lineTo(x+w,y);c.lineTo(x+w*.41,y+h*.52);c.lineTo(x,y);c.fill();
    }
    for(let i=0;i<780;i++){
      const x=roll()*W,y=roll()*H;
      const ridge=.45+.16*Math.sin(6*TAU*x/W)+.094*Math.cos(13*TAU*x/W);
      if(y/H>ridge && roll()>.12)continue;
      for(let j=0;j<11;j++){
        const u=x+roll()*44-22,v=y+roll()*21,r=roll()*6+3;
        for(const offset of [0,u<40?W:-W]){
          if(offset && u>40 && u<W-40)continue;
          c.fillStyle='#1f4028ab';
          c.beginPath();c.arc(u+offset,v,r,0,TAU);c.fill();
          c.fillStyle=j%2?'#638b3b':'#83a847';
          c.beginPath();c.arc(u+offset-1,v-r*.43,r*.8,0,TAU);c.fill();
        }
      }
    }
  });
  map.wrapS=THREE.RepeatWrapping;
  return mat(0xffffff,{map,vertexColors:true,roughness:1});
}

function karst(seed,stone,S=40,R=26){
  const p=[],col=[],ix=[],uv=[];
  const noise=(a,y)=>Math.sin(a*3+seed+y*2.1)*.5+Math.sin(a*7-seed*2+y*5)*.28+Math.sin(a*13+y*11+seed)*.14;
  const dark=new THREE.Color(0x858a85),light=new THREE.Color(0xc7c9bc),green=new THREE.Color(0x92b075),c=new THREE.Color();
  for(let j=0;j<=R;j++){
    const t=j/R,y=Math.sin(t*Math.PI/2)**.8;
    const w=(t<.72?1-.22*t:.8416*Math.sqrt(Math.max(0,1-((t-.72)/.28)**2)))*(1+.1*Math.sin(y*9+seed));
    for(let i=0;i<=S;i++){
      const a=i/S*TAU,k=w*(1+.2*noise(a,y*2)*(1-t*.5));
      const h=y*2.5+.108*noise(a*2,y)*t*Math.min(1,w*4);
      p.push(Math.sin(a)*k,h,Math.cos(a)*k);
      uv.push(i/S,t);
      const jungle=clamp((t-.52)*3.4+noise(a+1,y*6)*.75,0,1);
      c.copy(dark).lerp(light,.5+.5*noise(a*2,y*.6)).lerp(green,jungle);
      col.push(c.r,c.g,c.b);
    }
  }
  for(let j=0;j<R;j++)for(let i=0;i<S;i++){
    const a=j*(S+1)+i,b=a+S+1;
    ix.push(a,a+1,b,a+1,b+1,b);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();
  return new THREE.Mesh(g,stone);
}

function hut(x,z,ry,s) {
  const g=grp(x,0,z,s);
  g.rotation.y=ry;
  const timber=mat(0x694128), cane=mat(0xb2814c), shadow=mat(0x291c14);
  // Two over, two under, with a thin shadow on the edge of each strip.
  const woven=mat(0xffffff,{roughness:1,map:tex(512,256,(c,W,H)=>{
    c.fillStyle='#805732'; c.fillRect(0,0,W,H);
    for(let i=0;i<64;i++) for(let j=0;j<32;j++) {
      const along=(i+j)%4<2, light=46+3*Math.sin(i*4+j*.7)+(along ? 6 : 0);
      c.fillStyle=`hsl(35 43% ${light}%)`;
      c.fillRect(i*8,j*8,along ? 8 : 7,along ? 7 : 8);
      c.fillStyle='rgba(255,225,172,.3)';
      c.fillRect(i*8,j*8,along ? 8 : 1,along ? 1 : 8);
    }
  })});
  const thatch=mat(0xffffff,{roughness:1,map:tex(512,256,(c,W,H)=>{
    c.fillStyle='#b28747'; c.fillRect(0,0,W,H);
    for(let i=0;i<900;i++) {
      c.strokeStyle=pick(['rgba(69,39,15,.38)','rgba(255,224,152,.44)']);
      c.lineWidth=1.8;
      const u=rand(W), v=rand(H);
      c.beginPath(); c.moveTo(u,v); c.lineTo(u+rand(-3,3),v+54); c.stroke();
    }
  })});
  // Timber piles, knee braces and a planked veranda.
  for(const a of [-2.09,0,2.09]) for(const b of [-1.61,1.66]) {
    cyl(.092,.127,1.84,timber,a,.655,b,g,9);
    for(const h of [.24,1.26,1.343]) cyl(.132,.132,.049,cane,a,h,b,g,9);
    if (a) box(.11,1.23,.104,timber,a*.817,1.051,b,g).rotation.z=Math.sign(a)*.74;
  }
  box(5,.174,4.19,timber,0,1.443,0,g);
  for(let j=-9;j<=9;j++) box(.25,.061,.91,cane,j*.265,1.545,1.657,g);
  box(4.4,2.06,3,woven,0,2.59,-.22,g);
  for(const h of [1.73,3.515]) box(4.57,.1,3.168,timber,0,h,-.22,g);
  for(const k of [-1,1]) {
    for(const a of [-2.19,-.178,2.19]) box(.123,2.12,.142,timber,a,2.595,-.22+1.5*k,g);
    // Framed vents on both gable ends.
    box(.058,.91,1.15,shadow,k*2.208,2.64,-.2,g);
    for(let j=-2;j<=2;j++) box(.086,.88,.06,cane,k*2.254,2.64,-.2+j*.218,g);
    for(const h of [2.18,3.1]) box(.18,.092,1.3,timber,k*2.231,h,-.2,g);
    const end=grp(2.17*k,3.56,-.22,g);
    for(let j=-7;j<=7;j++) {
      const h=1.55-Math.abs(j)*.191;
      box(.082,h,.195,cane,0,h*.5,j*.208,end);
    }
    // Staggered courses of palm thatch with a ragged lower fringe.
    const roof=grp(0,5.15,-.22,g);
    roof.rotation.x=k*.707;
    for(let j=0;j<4;j++) {
      const d=.45+j*.755;
      box(5.71-j*.05,.146,1.05,thatch,0,.13-j*.052,k*d,roof);
    }
    for(let j=-24;j<=24;j++) {
      const h=.22+.068*Math.sin(2.271*j+k)+.057*Math.sin(5.23*j-1.1*k);
      box(.115,.135,h,thatch,j*.113,-.034,k*(3.115+h*.39),roof);
    }
    box(5.75,.156,.152,timber,0,-.129,k*2.916,roof);
    for(const a of [-2.742,2.742]) box(.124,.132,3.286,timber,a,-.134,k*1.606,roof);
  }
  cyl(.121,.121,5.918,timber,0,5.302,-.22,g,10).rotation.z=Math.PI/2;
  box(1.029,1.778,.088,shadow,.661,2.462,1.305,g);
  for(const a of [.097,1.225]) box(.127,1.88,.125,timber,a,2.491,1.382,g);
  box(1.154,.878,.09,shadow,-1.173,2.667,1.31,g);
  for(let j=-2;j<=2;j++) box(.057,.91,.084,cane,-1.17+j*.224,2.68,1.39,g);
  box(1.353,.108,.262,timber,-1.17,2.232,1.384,g);
  for(const x of [-2.275,-1.11,-.06,1.344,2.275])
    cyl(.061,.077,.822,timber,x,1.951,2.015,g,8);
  for(const h of [1.854,2.287]) {
    box(2.284,.069,.083,cane,-1.161,h,2.015,g);
    box(.994,.069,.083,cane,1.8,h,2.015,g);
  }
  for(const a of [.196,1.126]) box(.094,1.999,.105,timber,a,.756,2.535,g).rotation.x=-.591;
  for(let i=0;i<6;i++) box(1.055,.086,.232,cane,.661,.172+i*.24,3.001-i*.168,g);
  return fuse(g);
}
// Farm equipment doubles as light cover. Wheels, rims and paddles are
// welded into the rotating assembly independently of the trestle.
function addFarmProps(drop,wood,bamboo,rope,canvas) {
  const straw = mat(0xe2b64f), husk = mat(0xc69034), rim = mat(0x55351f);
  function wheel(parent, radius, width, paddles) {
    const rotor = grp(0,0,0,parent);
    const count = paddles ? 16 : 10;
    for (const z of [-width/2,width/2]) {
      M(new THREE.TorusGeometry(radius,paddles ? .067 : .05,6,32),rim,0,0,z,rotor);
      for(let i=0;i<count/2;i++) {
        box(radius*2,.054,.055,bamboo,0,0,z,rotor).rotation.z = i*TAU/count;
      }
    }
    if (paddles) for (let i=0;i<count;i++) {
      const a = i*TAU/count, bucket = grp(radius*Math.cos(a),radius*Math.sin(a),0,rotor);
      bucket.rotation.z = a+.29;
      box(.35,.065,width+.12,wood,0,0,0,bucket);
      cyl(.09,.09,width+.15,bamboo,.12,.08,0,bucket,7).rotation.x = Math.PI/2;
    }
    cyl(.115,.115,width+.45,wood,0,0,0,rotor,10).rotation.x = Math.PI/2;
    return fuse(rotor);
  }
  for (const [x,z,angle] of [[21,33,.36],[-36,56,-.5],[20,95,1]]) {
    const frame = grp();
    for(const side of [-1,1]) {
      for(const leg of [-1,1]) {
        cyl(.09,.14,2.75,wood,leg*.59,1.15,side*.7,frame,7).rotation.z=leg*.42;
      }
      box(2.5,.13,.14,bamboo,0,.52,side*.7,frame);
      cyl(.15,.15,.19,rope,0,2.26,side*.7,frame,7);
    }
    fuse(frame);
    const rotor = wheel(frame,2.14,1.05,true);
    rotor.position.y = 2.24;
    drop('wheel',frame,x,z,2.2,angle);
    onUpdate(dt=>{ if (frame.visible) rotor.rotation.z -= dt*.32; });
  }

  // A two-wheeled rice cart with a slatted bed, sacks and a woven conical hat.
  const cart = grp();
  for(const side of [-1,1]) {
    wheel(cart,.72,.09,false).position.set(0,.72,side*.96);
    box(4.8,.11,.1,wood,-.96,.79,side*.61,cart);
    for (const x of [-1.18,0,1.18]) box(.09,.94,.09,wood,x,1.31,side*.78,cart);
    for (const y of [1.08,1.44]) box(2.6,.16,.07,bamboo,0,y,side*.77,cart);
  }
  box(2.55,.14,1.63,wood,0,.86,0,cart);
  box(.1,.83,.1,wood,-2.4,.4,0,cart);
  for(const [x,y,z] of [[-.66,1.19,-.34],[.6,1.2,-.35],[-.67,1.22,.31],[.62,1.19,.27],[-.19,1.66,0]]) {
    const sack=M(new THREE.CapsuleGeometry(.34,.59,3,10),canvas,x,y,z,cart);
    sack.rotation.z=Math.PI/2; sack.scale.z=.88;
  }
  const hat=grp(-.17,2.02,0,cart); hat.rotation.z=.2;
  cyl(.018,.57,.37,straw,0,.18,0,hat,20);
  M(new THREE.TorusGeometry(.57,.025,5,24),rim,0,0,0,hat).rotation.x=Math.PI/2;
  fuse(cart);
  for(const [x,z,ry] of [[-5,24,.31],[34,45,-.7],[-21,67,.7],[16,86,2.55]])
    drop('cart',cart.clone(),x,z,1.73,ry);

  // Bundles of cut rice tied over a bamboo drying rack.
  const rack=grp();
  for(const x of [-1.85,1.85]) for (const side of [-1,1]) {
    cyl(.071,.093,2.65,wood,x,1.17,side*.35,rack,7).rotation.x=-side*.32;
  }
  cyl(.087,.087,4.7,bamboo,0,2.13,0,rack,8).rotation.z=Math.PI/2;
  for(let i=-3;i<=3;i++) {
    const bundle=grp(i*.51,2.14,0,rack);
    bundle.rotation.z=.1*Math.sin(i*3);
    for (const side of [-1,1]) {
      const sheaf=grp(0,0,0,bundle);
      sheaf.rotation.x=side*.3;
      cyl(.1,.255,1.12,i%2 ? straw : husk,0,-.54,0,sheaf,9);
      for(let j=-2;j<=2;j++) {
        cyl(.02,.047,.4,straw,j*.084,-1.07,-side*.08,sheaf,5).rotation.z=j*.095;
      }
    }
    cyl(.16,.14,.1,rope,0,-.09,0,bundle,8);
  }
  fuse(rack);
  for (const [x,z,ry] of [[-18,30,-.32],[-31,65,.38],[34,83,-.23],[-23,87,1.36]])
    drop('rack',rack.clone(),x,z,2,ry);
}

function valley(s,stone) {
  frondM = leafMat();
  const ground = valleyGround(s, FIELD);
  // flooded paddies with banks between them, on both sides of the valley
  const water = mat(0x7fa7a0, { roughness: .08, metalness: .25 }), bank = mat(0x6a7a3a, { roughness: 1 }), rice = [], tuft = grp(), blade = mat(0x8fc24a, { side: 2 }); for (let i = 0; i < 7; i++) { const b = M(new THREE.ConeGeometry(.045, .75, 3, 1, true), blade, Math.cos(i * .9) * .1, .34, Math.sin(i * .9) * .1, tuft); b.rotation.set(rand(-.35, .35), 0, rand(-.35, .35)); } fuse(tuft);
  for (const k of [-1, 1]) for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) { const x = k * (FIELD.r + 24 + j * 31), z = -42 + i * 27, w = plane(29, 25, water, x, .05, z, s); w.rotation.x = -Math.PI / 2; w.castShadow = false; box(31, .5, 1.6, bank, x, .12, z + 13.2, s).castShadow = false; box(1.6, .5, 28, bank, x - k * 15.3, .12, z, s).castShadow = false; if (!j) for (let a = 0; a < 13; a++) for (let b = 0; b < 11; b++) rice.push([x - 13 + a * 2.15 + rand(-.2, .2), .05, z - 11 + b * 2.15 + rand(-.2, .2), rand(.9, 1.4), rand(6)]); } scatter(s, tuft, rice, false);
  const spot = (a, r) => [Math.cos(a) * r, FIELD.c[1] + Math.sin(a) * r], far = [[], [], []], low = [[], []]; for (let i = 0; i < 90; i++) { const a = rand(TAU), r = FIELD.r + rand(7, 20), [x, z] = spot(a, r); if (z < 4 && Math.abs(x) < 17) continue; far[i % 3].push([x, 0, z, rand(.85, 1.35), rand(TAU)]); } for (let i = 0; i < 60; i++) { const k = pick([-1, 1]); far[i % 3].push([k * rand(19, 58), 0, rand(-190, -10), rand(.9, 1.4), rand(TAU)]); } for (let i = 0; i < 210; i++) { const a = rand(TAU), r = FIELD.r + rand(4, 22), [x, z] = spot(a, r); if (z < 6 && Math.abs(x) < 18) continue; low[i % 2].push([x, -.05, z, rand(.8, 1.7), rand(TAU)]); } for (let i = 0; i < 50; i++) low[i % 2].push([pick([-1, 1]) * rand(14, 40), -.05, rand(-120, -6), rand(.8, 1.6), rand(TAU)]);
  [6.4, 7.6, 8.8].forEach((h, i) => scatter(s, palm(h, true), far[i])); low.forEach(L => scatter(s, bush(), L)); const KL = [[], [], []]; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU + rand(-.07, .07), r = rand(175, 300), x = Math.cos(a) * r, z = 46 + Math.sin(a) * r; if (z < 0 && Math.abs(x) < 62) continue; const k = rand(19, 40); KL[i % 3].push([x, -3, z, k, rand(TAU), k * rand(.8, 1.45)]); } KL.forEach((L, i) => scatter(s, karst(i * 2.3 + 1,stone), L, false));
  // palms standing in the arena can be driven over
  const A = palm(6.6), palms = [];
  for (const [x, z] of [[-19,25],[18,44],[-40,54],[28,64],[-15,77],[13,88],[-41,31],
    [44,37],[-22,100],[34,22],[-6,114],[-52,77],[55,60],[26,115]]) { const o = A.clone(); o.position.set(x, 0, z); o.rotation.y = rand(TAU); o.scale.setScalar(rand(.9, 1.2)); s.add(o); palms.push({ o, x, z, up: true }); }
  const bag = mat(0xa8966a, { roughness: 1 }), props = [];
  const drop = (kind, o, x, z, r, ry = rand(TAU)) => {
    o.position.set(x, 0, z);
    o.rotation.y = ry;
    s.add(o);
    props.push({ kind, o, x, z, r, up: true });
  };
  const h0 = hut(0, 0, 0, s);
  s.remove(h0);
  for (const [x,z,ry] of [[-24,-3,.5],[25,0,-.6],[-33,9,.9],[-27,30,.5],[38,51,-1.1],
    [-40,65,1.8],[25,81,2.9],[-19,94,.2]]) drop('hut', h0.clone(), x, z, 2.6, ry);
  const wd = mat(0x6d5236, { roughness: 1 }), th = mat(0x8f7a45, { roughness: 1 }), tw = grp(); for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = cyl(.09, .12, 6, wd, a * 1.05, 3, b * 1.05, tw, 8); q.rotation.set(-b * .05, 0, a * .05); } for (const y of [1.6, 3.4]) for (const k of [0, 1]) { const b = box(2.3, .08, .08, wd, k ? 1 : 0, y, k ? 0 : 1, tw); if (k) b.rotation.y = Math.PI / 2; b.rotation.z = .5; } box(2.6, .14, 2.6, wd, 0, 4.7, 0, tw); for (const k of [-1, 1]) { box(2.6, .6, .07, wd, 0, 5.15, k * 1.25, tw); box(.07, .6, 2.6, wd, k * 1.25, 5.15, 0, tw); } const rf = M(new THREE.ConeGeometry(2.2, 1.2, 4), th, 0, 7, 0, tw); rf.rotation.y = Math.PI / 4; fuse(tw); for (const [x, z] of [[-46, 44], [47, 74], [6, 110]]) drop('tower', tw.clone(), x, z, 1.6);
  const wl = grp(); for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const b = M(new THREE.CapsuleGeometry(.17,.42,3,9), bag, (i - (5 - r) / 2) * .72, .17 + r * .29, 0, wl); b.rotation.z = Math.PI / 2; b.scale.z = 1.25; } fuse(wl); for (const [x, z, ry] of [[-7.5, 5.2, .15], [15.5, 4, -.3], [-17, 42, .3], [22, 73, -.5], [-4, 97, .1]]) drop('bags', wl.clone(), x, z, 1.6, ry);
  const st = mat(0x4b4540, { metalness: .7, roughness: .65 }), hg = grp(); for (const [a, b] of [[.95, 0], [-.6, .95], [-.6, -.95]]) { const q = box(.22, 2.5, .22, st, 0, .8, 0, hg); q.rotation.set(b, 0, a); } fuse(hg); for (const [x, z] of [[-12, 65], [36, 72], [-48, 50]]) drop('hog', hg.clone(), x, z, .9);
  const dm = grp(), red = mat(0xce301c, { roughness:.58, metalness:.23 }), paint = mat(0xffb733);
  for (const [x,z] of [[-.4,0],[.4,.08]]) {
    cyl(.36,.36,1.22,red,x,.61,z,dm,16);
    for (const y of [.06,.39,.83,1.18]) cyl(.375,.375,.045,st,x,y,z,dm,16);
    cyl(.365,.365,.19,paint,x,.61,z,dm,16);
    cyl(.075,.075,.045,st,x+.19,1.23,z,dm,8);
  }
  fuse(dm);
  // Only one linked pair. Leave the other fuel caches isolated on the flanks.
  for (const [x,z] of [[-7,34],[-13,38],[42,59],[-33,73],[15,104]]) drop('drum',dm.clone(),x,z,.86);

  // Independent spans allow a shell to open a lane through a stockade.
  const fence = grp(), cane = mat(0xba894b), cord = mat(0x49311e);
  for (const x of [-1.55,0,1.55]) {
    cyl(.088,.114,2.35,wd,x,1.07,0,fence,7);
    for (const y of [.67,1.65]) cyl(.145,.145,.24,cord,x,y,0,fence,8);
  }
  for (const y of [.67,1.65]) cyl(.085,.085,3.65,cane,0,y,.11,fence,7).rotation.z = Math.PI/2;
  for (let i=-5;i<=5;i++) {
    const h = rand(1.7,2.2);
    cyl(.093,.115,h,cane,i*.295,h*.48,.22,fence,6).rotation.z = rand(-.065,.065);
  }
  fuse(fence);
  for (const [x,z,ry,count] of [[1,20,.12,2],[-29,38,-.35,2],[32,47,1.15,2],
    [-26,74,-.35,2],[20,109,.25,2]]) {
    for(let i=0;i<count;i++) {
      const offset = (i-(count-1)/2)*3.72;
      drop('fence',fence.clone(),x+offset*Math.cos(ry),z-offset*Math.sin(ry),1.78,ry);
    }
  }
  const supply = grp(), green = mat(0x60623a), straps = mat(0xc0aa69);
  for (const [x,y] of [[-.61,.4],[.61,.4],[.1,1.2]]) {
    box(1.18,.78,.98,green,x,y,0,supply);
    for (const side of [-1,1]) box(.09,.82,1.02,straps,x+side*.43,y,0,supply);
    box(1.2,.09,1.01,wd,x,y+.24,0,supply);
  }
  fuse(supply);
  for (const [x,z,ry] of [[-30,32,.2],[46,69,.5],[-45,40,1.6],[5,105,.2],
    [39,57,.4],[-17,91,.3]]) drop('crate',supply.clone(),x,z,1.21,ry);
  const brush = bush();
  addFarmProps(drop,wd,cane,cord,bag);
  for(const [x,z] of [[-24,28],[-26,27],[35,45],[39,43],[37,42],[-37,64],
    [-38,62],[24,77],[22,78],[-20,98],[-42,34],[34,24],[-18,26]]) {
    const o = brush.clone();
    o.scale.setScalar(rand(.94,1.5));
    drop('brush',o,x,z,1.18);
  }
  const sm = tex(128, 128, c => { for (let i = 0; i < 16; i++) { const x = rand(38, 90), y = rand(38, 90), r = rand(18, 38), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } }), puffs = []; for (const [x, z] of [[-95, 130], [70, 165], [-130, 60], [125, 85], [15, 190], [-60, -95]]) for (let i = 0; i < 8; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: sm, color: i < 2 ? 0x6b3a1c : 0x2a2521, transparent: true, depthWrite: false })); s.add(o); puffs.push([o, x, z, i / 8, rand(9)]); } onUpdate((dt, t) => { for (const [o, x, z, k, a] of puffs) { const q = (k + t * .035) % 1; o.position.set(x + q * 34, q * 78, z); o.scale.setScalar(12 + q * 44); o.material.opacity = Math.min(1, q * 8) * (1 - q) * .9; o.material.rotation = a + t * .08; } });
  for (const [x,z,ry] of [[-9.6,3.6,.3],[-10.4,4.3,.8],[18,3.2,.1]]) {
    const o = grp();
    rbox(1,.62,.62,.04,green,0,.31,0,o);
    drop('crate',o,x,z,.55,ry);
  }
  watchtowers(s,props);
  return { palms, props, ground };
}

// The crew and jet stay parked during combat. Cull the entire group when
// both its bounds and its projected ground shadow are outside the camera.
function battleVisibility(scene,jet,soldiers,driver) {
  const bounds=[jet,...soldiers.map(o=>o.root)].map(o=>{
    const box=new THREE.Box3().setFromObject(o).expandByScalar(.65);
    const shadow=box.clone(), h=box.max.y+1.1;
    shadow.max.x+=h*22/24;
    shadow.max.z+=h*14/24;
    shadow.min.y=-1.1;
    shadow.max.y=.4;
    return {o,box,shadow};
  });
  const view=new THREE.Frustum(), matrix=new THREE.Matrix4();
  const previous=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,s,camera,...args) {
    previous.call(this,renderer,s,camera,...args);
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const {o,box,shadow} of bounds) o.visible=view.intersectsBox(box)||view.intersectsBox(shadow);
  };
  // The two armoured legs sit entirely inside the opaque turret.
  const legs=[driver.joints.lL,driver.joints.lR];
  for (const leg of legs) leg.visible=false;
  // Keep large moving silhouettes, skip separate shadow draws for cuffs,
  // fasteners and other small details on the crew during the battle.
  const smallCasters=[];
  for (const actor of [driver,...soldiers]) {
    actor.root.updateWorldMatrix(true,true);
    actor.root.traverseVisible(o=>{
      if (!o.isMesh || !o.castShadow) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()<.15) {
        smallCasters.push(o);
        o.castShadow=false;
      }
    });
  }
  return ()=>{
    scene.onBeforeRender=previous;
    for (const {o} of bounds) o.visible=true;
    for (const leg of legs) leg.visible=true;
    for (const o of smallCasters) o.castShadow=true;
  };
}

// ---------- the scene ----------
export async function landingScene() {
  const s = newScene({ bg: skyTex('#46565f', '#a8957c', '#d98c4a'), fog: [0x9a8468, 70, 380], amb: .5, env: .24, sun: 3, sunPos: [-22, 24, -14], sunColor: lateLight, area: 30, near: .3 }); setBloom(.28, 1); const stone=limestone(), arena = valley(s,stone), sun = s.userData.sun, J = K.makeJet(); J.gear.visible = false; s.add(J);
  const z = K.makeZek('exec'), suit = hedgeSuit(z), bull = makeBull(), sg = K.makePerson('soldier'), S = [sg, K.makePerson('soldier'), K.makePerson('soldier')]; z.root.visible = false; s.add(z.root); S.forEach(o => { o.root.visible = false; s.add(o.root); }); bull.root.position.set(9.5, 0, 3.5); bull.root.rotation.y = -.35; s.add(bull.root); bull.lid.rotation.x = -1.9; const war = makeBattle(s, bull, { ...FIELD, ...arena });
  // Expose the churned soil from the point of contact to the belly.
  // Ragged edges and parallel grooves replace a solid strip of color.
  const track = tex(128, 1024, c => {
    for (let row = 0; row < 1024; row++) {
      const inset = 6 + rand(8) + Math.sin(row * .038) * 4;
      c.fillStyle = 'rgba(57,35,21,.78)';
      c.fillRect(inset, row, 128 - inset - rand(5, 15), 1);
      for (const x of [19, 26, 47, 72, 98, 109]) {
        c.fillStyle = x % 2 ? 'rgba(21,17,12,.5)' : 'rgba(173,127,73,.5)';
        c.fillRect(x + rand(-2, 2), row, rand(1, 5), 1);
      }
    }
  });
  const scar = plane(3.4, 1, mat(0xffffff, { roughness: 1, transparent: true, map: track, depthWrite: false }), 0, .035, -60, s); scar.rotation.x = -Math.PI / 2; scar.castShadow = false; scar.visible = false; let burn = 1, slide = 0, follow = null, dust = 0, flame = 0; const eng = V();
  onUpdate(dt => { J.update(dt); for (const p of [z, ...S]) if (p.root.visible) p.update(dt); suit.update(dt); const f = follow || J.position; sun.target.position.set(f.x, 0, f.z); sun.position.set(f.x - 22, 24, f.z - 14); if (burn) { J.localToWorld(eng.set(-1.72, .7, -5.6)); flame += dt * burn * 54; while (flame >= 1) { flame--; FX.fire(eng.clone(), 1.1); FX.smoke(eng.clone(), 1.6); } } dust += dt * slide * 174; while (dust >= 1) { dust--; FX.emit(V(rand(-1.4, 1.4), .2, J.position.z + rand(-7, 3)), { n: 1, color: pick([0x8a6b40, 0xb59a6a, 0x5e7a3a]), speed: 4, up: 3.5, life: 1.1, size: 1.3, grow: 2.2, g: 6, glow: false, alpha: .6 }); } });
  const z0 = -78, z1 = -21, duration = 3.3;
  function skidPose(z,t,u,height) {
    J.position.set(0,1.12+height,z);
    J.rotation.set(-.05*Math.exp(-t*2)*Math.cos(t*12), Math.sin(u*5)*.057, Math.sin(t*10)*.048*Math.exp(-t*1.6));
    scar.visible = true;
    scar.scale.y = z-z0+4;
    scar.position.z = (z0+z)/2-2;
  }
  const direct = new URLSearchParams(location.search).get('battle') === 'tank';
  if (direct) {
    // Recreate the landing's final pose without queuing any of its dialogue or tweens.
    skidPose(z1,duration,1,0);
    burn = .25;
    follow = bull.root.position;
    suit.wear();
    war.line();
    music('landing');
  } else {
    // down through the clouds with one engine
    const {group:paddies,trees}=approachFields(s);
    scatter(paddies,palm(6.9,true),trees,false);
    const hills=[];
    for(let i=0;i<19;i++){
      const a=TAU*i/19;
      if(Math.abs(Math.sin(a))<.32 && Math.cos(a)>0)continue;
      hills.push([Math.sin(a)*162,-4,-311+Math.cos(a)*192,22+9*Math.sin(i*5),i*2.4,13+8*Math.cos(i*3)]);
    }
    scatter(paddies,karst(1.5,stone),hills,false);
    // A second, lower ridge masks the exposed edge of the approach fields.
    // Batch the silhouette as a single mesh and leave the runway clear.
    const low=karst(4.72,stone,17,10);
    const horizon=new THREE.InstancedMesh(low.geometry,stone,34);
    const pose=new THREE.Object3D();
    horizon.count=0;
    for(let i=0;i<34;i++){
      const a=TAU*i/34;
      pose.position.set(211*Math.sin(a),-8,-308+234*Math.cos(a));
      pose.rotation.y=i*1.83;
      pose.scale.set(38+13*Math.cos(i*6.8),18+8*Math.sin(i*2.8),41);
      if(Math.abs(pose.position.x)<83 && pose.position.z>-250)continue;
      pose.updateMatrix();
      horizon.setMatrixAt(horizon.count++,pose.matrix);
    }
    paddies.add(horizon);
    const fly = k => { J.position.set(Math.sin(k * 7) * 3 * (1 - k), 1.12 + (1 - k) * (42.88 - 26 * k), lerp(-330, -78, k)); J.rotation.set(lerp(.1, -.05, k), 0, Math.sin(k * 11) * .2 * (1 - k)); }; fly(0); music('landing'); cine(true); sfx.jet(); sfx.alarm(); let ride = true; const off = V(-13, 4.5, 17), seen = V(); C.fn = () => { if (!ride) return; C.pos.copy(J.position).add(off); C.look.copy(J.position).add(seen); C.fov = 50; shake(.035); }; fade(0, .5); let failing = false; const drop = tween(7.4, k => { fly(k); if (k > .7 && !failing) { failing = true; sfx.turbineFail(); } }, ease.lin); await wait(.5);
    // Let all three lines finish during the descent even without a click.
    await say('pilot', 'Mayday! They hit an engine! We are landing right now!', { shout: true, auto: 1.65 });
    off.set(11, 3.4, 15);
    await say('zek', 'Is this Santa Clara?', { auto: 1.12 });
    await say('pilot', 'Vietnam, sir.', { auto: .96 });
    off.set(3.5, 6.5, -21); seen.set(0, 1, 10); await drop; ride = false; C.fn = null;
    paddies.visible=false;
    shot([-9, 1.5, -38], [0, 1.6, -72], 52);
    const skid = bellySkid(), impacts = [0, .59, .96, 1.18];
    onEnd(skid.stop);
    let contact = -1;
    camTo([-9, 1.7, -14], [0, 1.5, -24], 50, 2.9, ease.soft);
    await tween(duration, u => {
      const t = u * duration, speed = 1 - u;
      // Constant braking from 34.5 m/s matches the approach at touchdown.
      const z = lerp(z0, z1, 1 - speed * speed);
      while (contact + 1 < impacts.length && t >= impacts[contact + 1]) {
        const force = [1, .67, .45, .27][++contact];
        sfx.bellyHit(force, contact % 2 ? -.24 : .21); shake(force * .48);
        FX.emit(V(0, .26, z), { n: Math.ceil(28 * force), color: [0xffcc65, 0xff7b27, 0xfff5b7], speed: 9, up: 3.6, life: .62, g: 12, dir: V(0, 0, -10), size: .18 });
      }
      const height = contact < 3 ? 4.905 * (t - impacts[contact]) * (impacts[contact + 1] - t) : 0;
      skidPose(z,t,u,height);
      const pressure = 1 - Math.min(.83, height * 2);
      slide = speed * pressure; skid.set(speed, pressure);
      if (t > 1.25) shake(.09 * slide);
    }, ease.lin);
    skid.stop(); slide = 0; burn = .25; sfx.steam(); await wait(.7);
    await reveal(asChar(J, .4, 4), 'EMERGENCY LANDING', 'Vietnam. Not Santa Clara.', '#ffb43a', { dist: 8, side: -.8, up: .6, ty: .3 });
    // the welcome party
    follow = V(3, 0, 0); z.root.visible = true; z.root.position.set(2, 0, -10.5); z.root.rotation.y = .25; z.pose('stand', true); z.setFace('w'); music('exec'); [[7.4, 3], [9.4, 4.6], [5.6, 5]].forEach(([x, zz], i) => { const o = S[i]; o.root.visible = true; o.root.position.set(x, 0, zz); o.walk = 1.5; o.pose('stand', true); }); const goal = [[3.6, -7.2], [5.5, -6.4], [1.6, -6.2]], from = S.map(o => o.root.position.clone()); shot([-1.6, 1.8, -13.2], [3.2, 1.2, -5], 48); camTo([-.9, 1.7, -12.8], [3.1, 1.2, -6.5], 44, 2.4, ease.soft); await tween(2, k => S.forEach((o, i) => { o.root.position.lerpVectors(from[i], V(goal[i][0], 0, goal[i][1]), k); o.root.rotation.y = Math.atan2(goal[i][0] - from[i].x, goal[i][1] - from[i].z); }), ease.lin); S.forEach(o => { o.walk = 0; o.root.rotation.y = Math.atan2(z.root.position.x - o.root.position.x, z.root.position.z - o.root.position.z); o.setFace('shock'); }); z.root.rotation.y = Math.atan2(sg.root.position.x - z.root.position.x, sg.root.position.z - z.root.position.z);
    sg.pose('hold'); await say('sarge', 'Please! Our tank driver ran away! Can you drive a tank?', { char: sg }); shot([3.1, 1.35, -7.9], [2, .98, -10.5], 36); camTo([2.9, 1.3, -8.3], [2, 1, -10.5], 34, 4, ease.lin); await say('zek', 'I have a meeting.', { char: z }); shot([1, 1.6, -9], [3.7, 1.4, -7.1], 40); await say('sarge', 'The bears are coming! Robot bears!', { char: sg, shout: true });
    war.line(); music('landing'); shot([-5, 1.2, 46], [0, 1.6, 60], 46); sfx.farBlast(); camTo([-1.5, 1.7, 48], [0, 1.6, 60], 44, 3, ease.soft); follow = V(0, 0, 58); await wait(.8); await reveal(asChar(war.E[1].o, 2.1, .4), 'THE BEARS', 'They want everything to go down', '#ff4b3a', { dist: 6.4, side: .55, up: .4, ty: .2 });
    follow = V(3, 0, -4); z.setFace('smug'); shot([3.1, 1.2, -8.1], [2, 1.0, -10.5], 34); camTo([2.8, 1.2, -8.6], [2, 1.05, -10.5], 30, 2.6, ease.lin); await say('zek', 'I hate bears. Hold my tie.', { char: z });
    // suit up
    const key = K.lamp(s, 0xffefd0, 8, 3.8, 3, -8.6, 5);
    z.setFace('w'); z.pose('cheer'); z.root.rotation.y = .3; const zp = [2, 0, -10.5]; sfx.gunUp(); await wait(.35); const cut = [[[1.2, .35, -9.1], [2, .25, -10.5], 34], [[3.3, 1, -9.2], [2, .85, -10.5], 32], [[.6, 1.3, -9.4], [2, .95, -10.5], 36]]; for (let i = 0; i < 3; i++) { const [p, l, f] = cut[i]; shot(p, l, f); camTo([lerp(p[0], l[0], .16), p[1], lerp(p[2], l[2], .16)], l, f - 3, .75, ease.lin); if (i === 2) z.pose('stand'); sfx.dash(); await tween(.42, k => suit.on(i, k), ease.in); sfx.clamp(); shake(.05); FX.emit(V(zp[0], l[1], zp[2] + .4), { n: 12, color: [0x2ff0c8, 0xffffff], speed: 3, life: .35, size: .12 }); await wait(.3); }
    shot([2.6, 1.15, -8.5], [2, 1.25, -10.5], 36); camTo([2.5, 1.2, -8.8], [2, 1.2, -10.5], 34, 1, ease.lin); sfx.dash(); await tween(.5, suit.helmet, ease.in); suit.helmet(1); sfx.clamp(); await wait(.15); sfx.power(); FX.emit(V(2, 1.3, -10), { n: 26, color: [0x2ff0c8, 0xb8a4ff], speed: 4, life: .6, size: .14 }); z.pose('podium');
    await wait(.35);
    await camTo([1.65, .92, -6.86], [2, .97, -10.5], 39, .9, ease.soft);
    await reveal(z, 'THE HEDGE SUIT', 'Fully protected against losses', '#87964c', { dist: 3.62, side: .32, up: .04, ty: .165 });
    await wait(.42);
    s.remove(key);
    // all aboard
    follow = bull.root.position; shot([4.6, 2.2, 12.5], [9.2, 1.7, 3.8], 46); sfx.engine(); camTo([3.8, 1.8, 11], [9.2, 1.9, 3.8], 44, 2.2, ease.soft); await wait(1); await reveal(asChar(bull.root, 2.4, 1.2), 'THE BULL', 'Only goes up', '#e2ac3a', { dist: 6.8, side: -.55, up: .5, ty: .1 });
    z.pose('jump'); z.root.position.set(6, 0, -1); const seat = bull.hatch.getWorldPosition(V()).add(V(0, -.62, 0)), p0 = z.root.position.clone(); shot([3.2, 3.2, 9], [8.6, 2.6, 2.6], 46); sfx.dash(); await tween(.85, k => { z.root.position.lerpVectors(p0, seat, k); z.root.position.y += Math.sin(k * Math.PI) * 2.6; z.root.rotation.y = -.35 + k * TAU; }, ease.lin);
  }
  bull.hatch.add(z.root);
  z.root.visible = true;
  z.root.position.set(0,-.62,0);
  z.root.rotation.set(0,0,0);
  z.pose('podium',direct);
  z.setFace('smug');
  S.forEach((o,i) => {
    o.root.visible = true;
    o.root.position.set(-8.6+i*1.3,0,4.1);
    o.root.rotation.y = .5;
    o.pose('cheer',direct);
    o.setFace('happy');
  });
  if (!direct) {
    sfx.clamp(); shake(.08);
    camTo([5.2,3.9,6.6],[9.2,3.5,2.8],38,1.6,ease.soft);
    await say('zek','Buy the dip.',{char:z});
    sfx.engine();
  }
  war.setLive(true);
  war.mine.h = FIELD.start.yaw;
  const [cp,cl,cf] = war.view();
  if (direct) {
    bull.root.rotation.y = war.mine.h;
    // The audio gate can receive a pointer event before the renderer resizes.
    // Start facing the bears regardless of where the player clicked to enter.
    Object.assign(G.mouse, { x:innerWidth/2, y:innerHeight/2, nx:0, ny:0, down:false });
    shot(cp,cl,cf);
    fade(0,.1);
  } else {
    const yaw0 = bull.root.rotation.y;
    camTo(cp,cl,cf,1.5,ease.soft);
    await tween(1.5,k => { bull.root.rotation.y = lerp(yaw0,war.mine.h,k); },ease.inOut);
  }
  const restoreVisibility=battleVisibility(s,J,S,z);
  const r = await war.play(direct);
  restoreVisibility();
  war.end(); G.stats.tank = r.k >= 12 ? `Beat 12 robot bears${r.trees ? `, toppled ${r.trees} palm tree${r.trees > 1 ? 's' : ''}` : ''}${r.razed ? `, wrecked ${r.razed} obstacle${r.razed > 1 ? 's' : ''}` : ''}` : r.k ? `Beat ${r.k} robot bears` : 'Helped a little';
  // late for the meeting
  cine(true); music('exec'); follow = bull.root.position; bull.root.position.set(4, 0, 12); bull.root.rotation.y = 0; bull.yaw = 0; bull.pitch = .04; war.clear(4, 14, 13); const pals = [[.2, 17.6], [-1.4, 16.6], [-.7, 19.2]]; S.forEach((o, i) => { o.root.position.set(pals[i][0], 0, pals[i][1]); o.root.rotation.y = Math.atan2(4 - pals[i][0], 14 - pals[i][1]); o.pose('cheer'); }); sfx.cheer(); shot([-3.4, 1.9, 21.5], [2.6, 2, 13.6], 48); camTo([-2.8, 2.1, 20.6], [2.8, 2.3, 13.6], 44, 3, ease.soft); await say('sarge', 'You saved the valley! Stay for dinner!', { char: sg });
  const eye = bull.hatch.getWorldPosition(V()); shot([eye.x - 1.3, eye.y + .7, eye.z + 3.1], [eye.x, eye.y + .45, eye.z], 38); z.pose('drink'); z.headX = .35; z.setFace('shock'); sfx.alarm(); camTo([eye.x - .8, eye.y + .6, eye.z + 2.2], [eye.x, eye.y + .5, eye.z], 34, .5, ease.expo); await say('zek', "Oh no. I'm almost late for my meeting.", { char: z, shout: true }); z.headX = 0;
  shot([-4.6, 2.6, 18.5], [4, 2.4, 14.4], 46); z.pose('jump'); sfx.dash(); s.attach(z.root); const q0 = z.root.position.clone(), mz = () => bull.P.localToWorld(V(0, 0, 3.2)), at = mz(); await tween(.8, k => { z.root.position.lerpVectors(q0, at, k); z.root.position.y += Math.sin(k * Math.PI) * 2.2; z.root.rotation.set(k * Math.PI, 0, 0); z.root.scale.setScalar(lerp(1, .62, k)); }, ease.lin); sfx.plug(); bull.P.add(z.root); z.pose('stand', true); z.root.rotation.set(Math.PI / 2, 0, 0); z.root.position.set(0, 0, 2.6); // feet first down the barrel, head out of the end
  z.setFace('w'); shot([1.6, 2.7, 19.4], [4, 2.45, 15.9], 38); camTo([2.2, 2.6, 18.8], [4, 2.45, 15.9], 34, 2.2, ease.lin); await say('zek', 'Sergeant. Aim for California.', { char: z }); S.forEach(o => { o.pose('rage'); o.setFace('shock'); }); shot([-7.5, 1.4, 20], [3.6, 3.6, 13.6], 52); sfx.gunUp(); await tween(1.3, k => { bull.pitch = lerp(.04, .82, k); }, ease.inOut); sfx.lock(); await wait(.75);
  s.attach(z.root); const a0 = z.root.position.clone(), dirv = V(0, Math.sin(.82), Math.cos(.82)); z.root.scale.setScalar(.62); z.pose('cheer', true); bull.fire(); sfx.cannon(); sfx.blast(1.2); shake(.6); const mp = bull.muzzle(); FX.boom(mp, 1.3); FX.emit(mp, { n: 26, color: [0xffffff, 0xd8cfbd], speed: 9, life: 1.4, size: 1.8, grow: 2.5, glow: false, alpha: .6, dir: dirv.clone().multiplyScalar(9) }); S.forEach(o => o.pose('crouch'));
  let on = true; const trail = onUpdate(() => { if (on) FX.emit(z.root.position, { n: 2, color: [0x2ff0c8, 0xb8a4ff, 0xffffff], speed: .8, life: 1.2, size: .8, grow: .4, spread: .3 }); }); const go = tween(3, k => { const d = k * 210; z.root.position.copy(a0).addScaledVector(dirv, d); z.root.position.y -= k * k * 34; z.root.rotation.set(Math.PI / 2 - .82 + k * .35, Math.sin(k * 30) * .25, 0); }, ease.lin); C.fn = null; z.setFace('happy'); await wait(.4); C.tok++; let ct = 0; const wind = onUpdate(dt => { ct += dt; if (ct < 1.75) for (let i = 0; i < 3; i++) FX.emit(z.root.position.clone().addScaledVector(dirv, 9).add(V(rand(-4, 4), rand(-4, 4), rand(-4, 4))), { n: 1, color: 0xffffff, speed: .1, life: .35, size: .16, dir: dirv.clone().multiplyScalar(-26) }); }); C.fn = () => { if (ct < 1.75) { C.pos.copy(z.root.position).addScaledVector(dirv, .9 + ct * .3).add(V(2.5, .1, .5)); C.look.copy(z.root.position).addScaledVector(dirv, .5); C.fov = 46; C.roll = Math.sin(ct * 3) * .12; shake(.03); } else { C.pos.set(-6.5, 1.7, 9); C.look.copy(z.root.position); C.fov = 15; C.roll = 0; } }; await go; wind(); on = false; trail(); z.root.visible = false; sfx.star(); const tw = sph(1, glow(0xffffff, 9), z.root.position.x, z.root.position.y, z.root.position.z, s); await tween(.55, k => { tw.scale.set(3.4 * Math.sin(k * Math.PI) + .01, .35 * Math.sin(k * Math.PI) + .01, .3); }, ease.lin); tw.visible = false; hint('Vietnam to Santa Clara, nonstop'); await wait(1.3); await fade(1, .5, '#fff'); hint('');
}
