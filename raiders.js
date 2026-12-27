// Who Zek Force One is up against: the raiders' jets, the men inside them, their parachutes, and Headwinds.
// Everything faces +z.
import { THREE, V, TAU, rand, pick, clamp, lerp, damp } from './core.js';
import * as K from './models.js';
import { skull } from './jets.js';
export { fighter } from './jets.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, sign, tube, M, fuse } = K, RED = 0xc81e1e;
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .4, metalness: .4, clearcoat: .7, clearcoatRoughness: .2, envMap: K.shineEnv('high'), envMapIntensity: .75, ...o });
const quiet = g => { g.traverse(o => { o.castShadow = false; }); return g; };

// ---------- shapes ----------
const block = (P, t, b, m, p) => { const s = new THREE.Shape(); P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 }); g.translate(0, 0, -t / 2); return M(g, m, 0, 0, 0, p); };
const jetFlame = (p, x, y, z, r, len, down, col = 0xffa04a, op = .55) => { const f = M(new THREE.ConeGeometry(r, len, 18, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 }), x, y, z, p); f.rotation.x = down ? Math.PI : -Math.PI / 2; f.castShadow = false; return f; };

// ---------- the way out ----------
export function chute() { // a ribbed canopy and its lines; the man underneath is a ragdoll (pilots.js)
  const g = grp(), web = mat(0x4b4f45, { roughness: .9 }), N = 16, R = 2.4, RW = 16, P = [], U = [], I = [], SG = N * 6, t0 = .1, t1 = 1.4;
  const at = (a, th) => { const b = Math.abs(Math.sin(a * N / 2)), r = R * Math.sin(th) * (1 + .055 * b * Math.sin(th)); return [Math.cos(a) * r, R * Math.cos(th) + .3 * b * (th / t1) ** 5, Math.sin(a) * r]; };
  for (let j = 0; j <= RW; j++) for (let i = 0; i <= SG; i++) { P.push(...at(i / SG * TAU, lerp(t0, t1, j / RW))); U.push(i / SG, 1 - j / RW); } for (let j = 0; j < RW; j++) for (let i = 0; i < SG; i++) { const a = j * (SG + 1) + i, b = a + SG + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); ge.setIndex(I); ge.computeVertexNormals();
  const t = tex(2048, 512, (c, W, H) => { for (let i = 0; i < N; i++) { c.fillStyle = i % 4 === 0 ? '#c81e1e' : i % 2 ? '#1c1e24' : '#e9e4d6'; c.fillRect(i * W / N, 0, W / N + 1, H); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(i * W / N - 3, 0, 6, H); } for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(0, i * H / 26, W, 3); } c.fillStyle = '#c81e1e'; c.fillRect(0, H - 34, W, 34); c.font = '150px Bungee'; c.textAlign = 'center'; c.lineWidth = 24; c.lineJoin = 'round'; c.strokeStyle = '#0c0d10'; c.fillStyle = '#ffcf4a'; for (const x of [.125, .375, .625, .875]) { c.save(); c.translate(x * W, 400); c.scale(-1, 1); c.strokeText('OOPS', 0, 0); c.fillText('OOPS', 0, 0); c.restore(); } for (const x of [0, .25, .5, .75, 1]) skull(c, x * W, 330, 1.2); });
  const top = M(ge, mat(0xffffff, { map: t, side: 2, roughness: .75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 }), 0, 2.9, 0, g); top.name = 'top'; top.scale.y = .75;
  const body = grp(0, 0, 0, g); for (const s of [-1, 1]) for (const z of [-.05, .05]) tube([[s * .24, -.3, z], [s * .32, .25, z], [s * .42, .85, 0]], .02, web, body, false, 10);
  const ln = mat(0xd8d4c6, { roughness: .8 }); for (let i = 0; i < N; i++) { const a = i / N * TAU, e = at(a, t1), s = Math.sign(Math.cos(a + .01)); tube([[s * .42, .85, 0], [e[0], e[1] * .75 + 2.9, e[2]]], .011, ln, body, false, 1); } fuse(body);
  g.visible = false; return quiet(g);
}

// Tracking warheads double as debris in the reactor rupture.
export function warhead() {
  const pod=grp(), shell=mat(0x901d33), dark=mat(0x152039), light=glow(0xff6025,4);
  cyl(.36,.41,1.13,shell,0,0,0,pod,8);
  cyl(.035,.36,.52,dark,0,.82,0,pod,8);
  cyl(.38,.38,.14,light,0,.47,0,pod,8);
  for (let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    box(.42,.44,.075,dark,.43*Math.cos(a),-.4,.43*Math.sin(a),pod).rotation.y=-a;
  }
  fuse(pod);
  const g=grp();
  pod.rotation.x=Math.PI/2;
  g.add(pod);
  return quiet(g);
}

// A delta interceptor that breaks open into a biped. All of the flight
// hardware stays on the same hinges through the change of silhouette.
export function makeHeadwinds() {
  const root = grp(), body = grp(0,0,0,root);
  root.scale.setScalar(2.3);
  // Panels share a sheet of worn paint, inset seams and dark fasteners.
  const paint=tex(512,512,c=>{
    c.fillStyle='#f1f4f7'; c.fillRect(0,0,512,512);
    for(let i=0;i<2100;i++){
      c.fillStyle=i%2?'#FFFFFF33':'#14182412';
      c.fillRect(rand(512),rand(512),rand(3,34),rand(1,3));
    }
    for(const [x,y,w,h] of [[0,0,512,328],[0,328,172,184],[172,328,340,184]]){
      c.strokeStyle='#59647a'; c.lineWidth=4; c.strokeRect(x,y,w,h);
      c.strokeStyle='#ffffff'; c.lineWidth=3; c.strokeRect(x+4,y+4,w-8,h-8);
      for(const k of [x+14,x+w-14]) for(const j of [y+14,y+h-14]){
        c.fillStyle='#465264'; c.beginPath(); c.arc(k,j,5,0,TAU); c.fill();
      }
    }
    c.fillStyle='#7d8592';
    for(let i=0;i<5;i++) c.fillRect(396,212+i*17,74,9);
  });
  paint.wrapS=paint.wrapT=THREE.RepeatWrapping;
  const red = phys(0xc92537,{map:paint}), navy = phys(0x293454,{map:paint}), graphite = mat(0x0a101e),
    steel = phys(0x8498ae), gold = phys(0xffac34), white = phys(0xe1ecf8),
    glass = phys(0x05243a, { roughness:.1, clearcoat:1 }), blue = glow(0x1bceff, 4),
    hot = glow(0xff2041, 5), plasma = glow(0xff681d, 3);
  const face = (p, x, y, z, r, depth, m, sides = 16) => {
    const o = cyl(r,r,depth,m,x,y,z,p,sides);
    o.rotation.x = Math.PI/2;
    return o;
  };
  const ring = (p,r,w,m,z=0) => M(new THREE.TorusGeometry(r,w,8,40),m,0,0,z,p);
  const plate = (p,side,pts,depth,m,z) => {
    const o = block(pts.map(([x,y]) => [x*side,y]),depth,.035,m,p);
    o.position.z = z;
    return o;
  };
  const hull = grp(0,2.85,0,body);
  plate(hull,1,[[-2.25,.78],[-1.2,1.54],[1.2,1.54],[2.25,.78],[1.2,-1.43],[-1.2,-1.43]],1.94,navy,0);
  face(hull,0,0,1.07,1.03,.25,graphite,12);
  face(hull,0,0,1.22,.94,.18,gold,12);
  face(hull,0,0,1.36,.83,.23,graphite);
  const core = grp(0,0,1.48,hull);
  // Two counter-rotating containment rings, visible through the iris.
  const cage=grp(0,0,1.77,hull);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    const strut=grp(0,0,0,cage);
    strut.rotation.z=a;
    box(.24,.22,.19,graphite,0,.96,0,strut);
    box(.08,.14,.21,blue,0,.96,0,strut);
  }
  fuse(cage);
  const shutters=[-1,1].map(s=>{
    const gate=grp(0,0,2.07,hull);
    plate(gate,s,[[.03,1],[.62,.94],[1,.44],[1,-.47],[.56,-.94],[.03,-1]],.14,navy,0);
    plate(gate,s,[[.12,.72],[.72,.38],[.72,.2],[.12,.51]],.045,hot,.1);
    return fuse(gate);
  });
  ring(core,.68,.048,plasma);
  const orb = M(new THREE.IcosahedronGeometry(.47,1),plasma,0,0,0,core);
  for (let i=0; i<12; i++) {
    const a=i*TAU/12;
    box(.21,.16,.21,i%3 ? steel : white, .79*Math.sin(a),.79*Math.cos(a),0,core).rotation.z=-a;
  }
  fuse(core,[orb]);
  const waist = grp(0,1.45,0,body);
  cyl(1.01,1.15,1.6,graphite,0,-.7,0,waist,12);
  for (let j=0;j<3;j++) plate(waist,1,[[-1,.15],[0,-.16],[1,.15],[.86,-.2],[0,-.52],[-.86,-.2]],.22,j===1?steel:navy,1).position.y=-j*.4;
  rbox(2.69,.84,1.6,.11,red,0,-1.65,0,waist);
  face(waist,0,-1.58,.92,.47,.18,gold,6);
  fuse(waist);

  // The flight computer unfolds into a swept, louvred helmet. Its
  // tracking light travels on a smoked glass rail below the prow.
  const head=grp(0,5.6,.23,body);
  cyl(.64,.79,1.1,graphite,0,-1.25,0,head,10);
  for(const y of [-1.32,-1.12]) cyl(.69,.69,.07,steel,0,y,0,head,12);
  plate(head,1,[[-1.15,.45],[-.71,1.15],[.71,1.15],[1.15,.45],[.97,-.5],[.42,-1],[-.42,-1],[-.97,-.5]],1.52,navy,0);
  plate(head,1,[[-1.12,.51],[0,.29],[1.12,.51],[.97,-.18],[0,-.5],[-.97,-.18]],.18,glass,.84);
  const scan=grp(0,.02,1.15,head);
  face(scan,0,0,0,.157,.12,hot,10);
  face(scan,0,0,.08,.068,.08,white,8);
  for(const s of [-1,1]){
    plate(head,s,[[.03,.26],[.23,1.3],[.93,.83],[1.31,.58],[.65,.49]],.23,steel,.8);
    plate(head,s,[[.03,.27],[1.44,.71],[1.01,.36],[.08,.16]],.15,gold,1.02);
    plate(head,s,[[0,.04],[.97,.23],[.72,.02],[0,-.11]],.08,hot,.99);
    plate(head,s,[[.86,.32],[1.34,1.88],[1.42,1.74],[1.24,-.52],[.77,-1.06]],.59,red,.15);
    plate(head,s,[[.94,.31],[1.35,1.89],[1.19,.27]],.09,steel,.56);
    plate(head,s,[[.74,-.15],[1.2,.23],[1.03,-.64],[.49,-1.07],[.42,-.51]],.32,steel,.88);
    plate(head,s,[[1,-.2],[1.62,.15],[1.46,-.34],[.77,-.88]],.27,navy,.54);
    for(let j=0;j<3;j++) box(.24,.047,.08,graphite,s*(.87-j*.05),-.32-j*.122,1.07,head).rotation.z=.44*s;
  }
  plate(head,1,[[0,1.58],[.21,1.12],[.12,.36],[0,.22],[-.12,.36],[-.21,1.12]],.33,red,1.05);
  plate(head,1,[[-.62,-.34],[0,-.18],[.62,-.34],[.31,-1.12],[0,-1.24],[-.31,-1.12]],.38,navy,1.05);
  for(let i=0;i<5;i++) {
    for(const s of [-1,1]) box(.39-i*.035,.063,.09,i===0?blue:steel,s*(.19-i*.018),-.42-i*.128,1.27,head).rotation.z=s*.35;
  }
  fuse(head,[scan]);

  const sides=[1,-1].map(s=>{
    // Separate shoulder armour sits over a recessed heat exchanger. The
    // plates are real pieces that can be torn away during the last phase.
    const trim=grp(0,0,0,hull);
    const shoulder=grp(0,0,0,hull);
    plate(trim,s,[[.34,1.48],[1.93,1.64],[2.68,.92],[1.56,.38]],.41,graphite,1.06);
    for(let j=0;j<6;j++) box(.13,.5,.12,j%2?steel:hot,s*(1.07+j*.17),1.19-.04*j,1.35,trim).rotation.z=s*.38;
    plate(shoulder,s,[[.22,1.58],[1.91,1.77],[2.52,1.07],[1.55,.41],[.74,.86]],.39,red,1.52);
    plate(shoulder,s,[[.33,1.58],[1.91,1.73],[2.36,1.19],[1.62,1.34],[.66,1.23]],.1,white,1.79);
    plate(shoulder,s,[[.78,1.07],[2.12,1.16],[1.57,.66]],.12,navy,1.8);
    box(.64,.068,.1,gold,s*1.53,1.03,1.88,shoulder).rotation.z=s*.055;
    for(const j of [-1,1]) face(shoulder,s*(1.52+j*.3),1.49,1.86,.057,.06,graphite,8);
    fuse(trim); fuse(shoulder);

    plate(hull,s,[[.96,.42],[2.46,1.19],[2.03,-.45],[1.06,-1.32]],.52,red,1);
    for(let j=0;j<4;j++) box(.72,.095,.16,j===0?blue:graphite,s*1.56,.32-j*.22,1.33,hull).rotation.z=s*.39;
    // Twin nose shells split outwards and become breastplates.
    const nose=grp(s*.86,2.93,1.64,body);
    plate(nose,s,[[-.86,-.48],[.95,-1.02],[1.5,.43],[.46,1.12],[-.86,1.17]],.36,red,0);
    const beak=plate(nose,s,[[-.84,0],[.88,0],[.22,2.42],[-.82,5.4]],.68,navy,0);
    beak.rotation.x=Math.PI/2;
    const edge=plate(nose,s,[[.58,.06],[.91,0],[.24,2.48],[-.8,5.43]],.09,steel,0);
    edge.rotation.x=Math.PI/2; edge.position.y=.38;
    // Each half of the canopy follows its shell. A common center rib
    // joins the halves into one shallow, faceted windscreen in flight.
    const points=[[-.84,.41,3.62],[-.21,.41,2.05],[.01,.41,.24],
      [-.84,.41,.06],[-.84,1.15,.39],[-.19,.92,.44],[-.84,.74,2.14]];
    const panes=[[0,1,6],[6,1,5],[1,2,5],[6,5,4],[0,6,4],[4,5,2],[2,3,4]];
    const win=new THREE.BufferGeometry();
    win.setAttribute('position',new THREE.Float32BufferAttribute(
      panes.flatMap(face=>face.flatMap(i=>{const [x,y,z]=points[i];return [s*x,y,z];})),3));
    win.computeVertexNormals();
    glass.side=THREE.DoubleSide;
    M(win,glass,0,0,0,nose);
    for (const [i,j] of [[0,1],[1,2],[2,5],[5,4],[5,6],[0,6],[6,4]]) {
      const points3=[points[i],points[j]].map(([x,y,z])=>[x*s,y,z]);
      tube(points3,i===1?.046:.033,i===1?blue:steel,nose,false,6);
    }
    for (let j=0;j<4;j++) box(.14,.054,.4,gold,s*(.53-j*.067),.43,.37+j*.45,nose).rotation.y=-s*.27;
    box(.09,.11,3.32,blue,s*.37,-.31,1.74,nose).rotation.y=-s*.32;
    // Armoured chines wrap around a single red tracking slit. The two
    // halves fold back with the cockpit, exposing the reactor underneath.
    plate(nose,s,[[-.85,.34],[.06,.88],[1.69,.53],[1.06,-.31],[-.85,-.94]],.56,navy,.51);
    plate(nose,s,[[-.85,.02],[1.46,.54],[1.21,.04],[-.85,-.67]],.16,graphite,.88);
    plate(nose,s,[[-.83,-.15],[1.28,.43],[.95,.1],[-.83,-.42]],.09,hot,1);
    plate(nose,s,[[-.85,-.52],[.96,.01],[.39,-.72],[-.83,-1.09]],.24,red,.88);
    plate(nose,s,[[.24,.75],[1.74,1.39],[1.33,.6],[.02,.32]],.24,white,.84);
    for(let i=0;i<3;i++)
      box(.08,.34,.16,gold,s*(.57+i*.19),-.37+i*.07,1.04,nose).rotation.z=-s*.39;
    // Long bevels down the prow catch the light when banking.
    tube([[s*.57,.32,.65],[s*.18,.31,2.6],[-s*.8,.2,5.39]],.078,red,nose,false,10);
    tube([[s*.77,-.21,.35],[s*.22,-.24,2.41],[-s*.82,-.12,5.36]],.064,blue,nose,false,10);
    fuse(nose);
    const wing=grp(s*1.45,3.14,-1,body);
    const foil=(pts,h,m,y)=>{
      const w=plate(wing,s,pts,h,m,0); w.rotation.x=Math.PI/2; w.position.y=y;
    };
    foil([[0,2],[7.8,-2.9],[7.32,-3.57],[.45,-2.4]],.31,navy,0);
    foil([[0,2],[7.8,-2.9],[7.48,-3.1],[0,1.44]],.12,white,.17);
    foil([[2.8,-.28],[7.61,-3.02],[6.86,-3.29],[2.8,-2.09]],.14,red,.24);
    foil([[3.44,-1.27],[6.32,-2.96],[3.48,-2.35]],.1,gold,.35);
    box(3.12,.1,.12,blue,s*5.78,.04,-3.12,wing).rotation.y=s*.14;
    plate(wing,s,[[4.6,.04],[6.62,2.19],[7.16,2.11],[6.7,0]],.21,red,-2.84).rotation.x=-.3;
    box(.17,.17,1.38,hot,s*7.42,0,-2.94,wing);
    for (let j=0;j<5;j++) {
      box(.43,.064,.32,steel,s*(1.28+.52*j),.22,-2.16-.091*j,wing).rotation.y=.15*s;
      box(.32,.073,.067,graphite,s*(1.28+.52*j),.25,-2.16-.091*j,wing).rotation.y=.15*s;
    }
    // Swept upper blade, stabiliser and split control surfaces. The
    // vertical profile carries the markings even in a head-on pass.
    plate(wing,s,[[1,.19],[5.9,.16],[9.37,1.22],[7.24,-.45],[4.61,-.78],[1,-.41]],.51,navy,-1.79);
    plate(wing,s,[[3.76,.18],[6.36,.22],[9.56,1.32],[7.7,.28],[5.24,-.29]],.19,red,-1.36);
    plate(wing,s,[[4.07,-.22],[6.77,-.06],[8.78,.83],[7.13,-.31],[4.42,-.52]],.11,blue,-1.48);
    plate(wing,s,[[3.24,.56],[4.9,3.68],[5.5,3.85],[5.77,.79],[7.06,0],[3.1,-.23]],.33,graphite,-3.21);
    plate(wing,s,[[3.5,.61],[4.98,3.54],[5.33,3.63],[5.58,.91],[4.65,.17]],.15,red,-2.98);
    plate(wing,s,[[4,1.52],[5.42,2.72],[5.43,2.23],[3.82,.97]],.07,white,-2.84);
    plate(wing,s,[[4.22,.83],[5.34,1.85],[5.24,1.39],[4.36,.58]],.06,gold,-2.84);
    for(let i=0;i<4;i++){
      const x=s*(4.39+.37*i);
      box(.23,.48,.65,steel,x,.03,-1.36,wing).rotation.z=-s*.43;
      box(.13,.36,.08,graphite,x,.03,-1,wing).rotation.z=-s*.43;
    }
    fuse(wing);
    // Independent lower wing with an extending twin-rail accelerator.
    const rail=grp(s*4.67,3.16,-.16,body);
    plate(rail,s,[[-.23,.17],[1.41,.38],[3.72,-.37],[6.07,-1.8],[2.11,-1.04],[.04,-.76]],1.47,navy,-.54);
    plate(rail,s,[[.37,.04],[1.43,.26],[4.86,-1.28],[2.71,-1.13],[.92,-.67]],.34,red,.27);
    plate(rail,s,[[.94,-.46],[3.24,-1.16],[5.8,-1.76],[3.6,-1.55],[1.03,-.92]],.17,white,.27);
    plate(rail,s,[[2.42,-.75],[4.62,-1.34],[3.08,-2.42]],.28,navy,.12);
    plate(rail,s,[[2.81,-1.31],[4.29,-1.44],[3.2,-2.08]],.14,gold,.3);
    const gun=grp(s*2.02,-.85,.17,rail), coil=glow(0xff3922,1);
    face(gun,0,0,.08,.78,2.95,navy,8);
    face(gun,0,0,1.05,.79,.44,steel,8);
    face(gun,0,0,1.65,.6,.85,graphite,12);
    ring(gun,.47,.079,coil,2.13);
    face(gun,0,0,2.1,.26,.1,coil,10);
    for(const k of [-1,1]){
      box(.34,.54,2.17,red,k*.65,0,1.5,gun);
      box(.097,.31,1.6,coil,k*.48,0,1.82,gun);
      for(let j=0;j<4;j++) box(.49,.095,.18,graphite,k*.67,.26,.43*j+.64,gun);
    }
    fuse(gun); fuse(rail,[gun]);

    const pod=grp(s*3.21,3.18,0,body), ok=grp(0,0,0,pod), bad=grp(0,0,0,pod);
    face(pod,0,0,-.6,1.25,2.32,navy,12);
    face(pod,0,0,-.49,1.29,.34,red,12);
    const shroud=grp(0,0,0,ok);
    const lip=steel.clone();
    const sleeve=new THREE.CylinderGeometry(1.36,1.36,.95,24,1,true);
    lip.side=THREE.DoubleSide;
    M(sleeve,lip,0,0,.87,shroud).rotation.x=Math.PI/2;
    ring(shroud,1.28,.085,steel,1.35);
    ring(shroud,1.28,.085,graphite,.42);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      box(.37,.16,.74,j%3?navy:red,1.32*Math.sin(a),1.32*Math.cos(a),.98,shroud).rotation.z=-a;
    }
    fuse(shroud);
    face(ok,0,0,1.4,1.21,.18,graphite,36);
    ring(ok,1.15,.088,gold,1.54);
    ring(ok,.99,.04,plasma,1.57);
    // Segmented intake lip and rotating spinner.
    for(let j=0;j<16;j++){
      const phi=j*TAU/16;
      box(.31,.15,.2,j%4?navy:white,1.26*Math.sin(phi),1.26*Math.cos(phi),1.44,ok).rotation.z=-phi;
    }
    const fan=grp(0,0,1.55,ok);
    for(let j=0;j<16;j++){
      const a=j*TAU/16;
      const blade=box(.17,.72,.062,steel,.61*Math.sin(a),.61*Math.cos(a),0,fan);
      blade.rotation.set(.18,.3,-a,'ZXY');
    }
    face(fan,0,0,.08,.35,.3,red);
    face(fan,0,0,.25,.21,.06,plasma);
    ring(fan,.3,.037,steel,.25);
    for(let j=0;j<3;j++) {
      const phi=j*TAU/3;
      box(.09,.49,.09,white,.64*Math.sin(phi),.64*Math.cos(phi),.16,fan).rotation.z=-phi+.38;
    }
    fuse(fan); fuse(ok,[fan,shroud]);
    // Damaged nacelles turn over to expose reinforced shoulder caps.
    face(bad,0,0,.78,1.31,.62,red,8);
    face(bad,0,0,1.14,1.06,.17,graphite,8);
    ring(bad,.75,.14,steel,1.25);
    face(bad,0,0,1.28,.53,.14,navy,8);
    const impeller=grp(0,0,1.44,bad);
    const backup=blue.clone();
    ring(impeller,.58,.035,backup);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      box(.11,.39,.08,white,.38*Math.sin(a),.38*Math.cos(a),0,impeller).rotation.z=.45-a;
    }
    face(impeller,0,0,.07,.22,.16,backup);
    fuse(impeller);

    for (let j=0;j<8;j++){
      const a=j*Math.PI/4;
      box(.19,.31,.11,j%2?gold:steel,.94*Math.sin(a),.94*Math.cos(a),1.24,bad).rotation.z=-a;
    }
    plate(bad,s,[[.4,.9],[1.5,1.52],[1.34,.19],[1.02,.06]],.48,red,.37);
    plate(bad,s,[[.46,1.02],[1.5,1.55],[1.45,1.26]],.18,gold,.69);
    fuse(bad,[impeller]); bad.visible=false;
    const exhaust=jetFlame(pod,0,0,-3,.78,3,false,0x37e3ff);

    const arm=grp(s*3.12,3.4,0,body);
    const pauldron=grp(0,0,0,pod);
    plate(pauldron,s,[[-1.44,.56],[-.69,1.54],[1.29,1.74],[2.16,.51],[1.69,-.5],[1.13,.62]],.94,navy,0);
    plate(pauldron,s,[[-.96,1.38],[1.32,1.79],[2.17,.6],[1.89,.37],[1,1.21]],.42,white,.51);
    plate(pauldron,s,[[1.41,.7],[2.24,.52],[2,-.72],[1.41,-1.14]],.46,red,.52);
    for(let j=0;j<3;j++) box(.51,.11,.12,j===0?blue:graphite,s*1.78,.26-.24*j,.8,pauldron).rotation.z=-s*.2;
    fuse(pauldron);
    // Hydraulic lines and rotating cuff.
    tube([[s*.38,-.3,-.1],[s*.83,-.95,0],[s*.71,-1.61,.2],[s*.38,-1.95,0]],.11,graphite,arm,false,12);
    cyl(.77,.65,.38,steel,0,-1.54,0,arm,10);
    cyl(.66,.65,.1,blue,0,-1.73,0,arm,10);
    cyl(.54,.43,2.18,graphite,0,-1.08,0,arm,10);
    for(const k of [-1,1]) cyl(.13,.13,1.56,k===1?gold:steel,k*.39,-1.1,.37,arm,10);
    const elbow=grp(0,-2,0,arm);
    face(elbow,0,0,0,.56,1.13,steel,10);
    rbox(1.27,1.86,1.32,.15,navy,0,-1.14,0,elbow);
    plate(elbow,s,[[-.55,-.34],[.84,-.11],[.71,-1.93],[-.46,-1.75]],.33,red,.62);
    for(let i=0;i<3;i++) box(.81,.088,.15,i===0?blue:graphite,0,-.68-i*.29,.83,elbow).rotation.z=.25*s;
    plate(elbow,s,[[.62,.04],[1.04,.74],[1.02,-1.53],[.65,-1.95]],.56,steel,.21);
    face(elbow,0,0,.74,.33,.11,gold,10);
    face(elbow,0,0,.82,.23,.14,navy,8);
    const piston=cyl(.38,.47,1,steel,0,-2.1,0,elbow,10);
    // Sliding hydraulic collars surround the extending piston.
    for(let j=0;j<7;j++) {
      const radius=.55-j*.025;
      cyl(radius,radius,.018,j%2?graphite:gold,0,.42-j*.14,0,piston,10);
    }
    fuse(piston);
    const hand=grp(0,-2.43,0,elbow);
    rbox(1.59,1.16,1.32,.16,graphite,0,-.4,0,hand);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.39;
      rbox(.34,.81,.55,.069,steel,x,-.68,.54,hand);
      cyl(.17,.01,.82,gold,x,-1.43,.49,hand,5).rotation.x=.31;
    }
    face(hand,0,-.51,.85,.33,.15,plasma,8);
    cyl(.65,.6,.22,red,0,-.99,-.14,hand,8);
    cyl(.51,.51,.24,steel,0,-1.07,-.14,hand,8);
    cyl(.36,.36,.28,hot,0,-1.11,-.14,hand,8);
    fuse(hand); fuse(elbow,[piston,hand]); fuse(arm,[elbow]);
    // Telescoping leg spar. The knee and the boot retain their own
    // pivots so the extra reach never stretches the foot or its exhaust.
    const thigh=grp(s*.84,-1.47,0,waist), shin=grp(0,-2.64,0,thigh);
    cyl(.51,.48,1.24,graphite,0,-2.04,0,thigh,10);
    cyl(.54,.52,.24,gold,0,-2.17,0,thigh,10);
    plate(thigh,s,[[-.57,-.15],[.72,.15],[.72,-1.64],[.13,-2.01],[-.56,-1.41]],.17,white,.76);
    plate(thigh,s,[[-.52,-.46],[.69,-.11],[.63,-.6],[.02,-.98]],.08,navy,.91);
    box(.11,1.61,.33,red,s*.66,-.78,.54,thigh);
    rbox(1.25,1.92,1.44,.13,steel,0,-.91,0,thigh);
    box(1.28,.28,1.46,graphite,0,-1.33,0,thigh);
    cyl(.58,.58,1.44,graphite,0,0,0,shin,12).rotation.z=Math.PI/2;
    rbox(1.45,2.62,1.42,.15,navy,0,-1.42,0,shin);
    plate(shin,s,[[-.56,.3],[.64,.46],[.91,-.78],[.52,-2.3],[-.61,-1.9]],.19,red,.74);
    for(let i=0;i<3;i++) box(.74,.08,.11,steel,0,-.4-i*.27,.89,shin);
    plate(shin,s,[[-.61,.42],[.4,.58],[.84,-.14],[.1,-.46],[-.51,-.27]],.17,steel,.88);
    box(.54,.09,.04,blue,0,.06,1,shin);
    for(const k of [-1,1]) cyl(.12,.12,1.62,gold,k*.73,-1.3,.14,shin,8);
    plate(shin,s,[[.62,-.18],[1.06,.26],[1.03,-1.42],[.64,-2.23]],.55,steel,.41);
    plate(shin,s,[[-.56,-1.38],[.69,-1.65],[.67,-2.16],[-.52,-1.89]],.14,navy,.95);
    box(1.14,.095,.09,gold,0,-1.69,1.04,shin).rotation.z=-s*.21;
    face(thigh,0,-1.74,.74,.4,.15,graphite,12);
    cyl(.59,.44,1.44,graphite,0,-2.66,0,shin,10);
    plate(shin,s,[[-.53,-1.91],[.68,-2.27],[.4,-3.25],[-.38,-3.01]],.17,steel,.65);
    box(.84,.095,.16,blue,0,-2.73,.76,shin);
    const boot=grp(0,-3.39,0,shin);
    rbox(1.65,.86,2.33,.14,graphite,0,0,.4,boot);
    rbox(1.59,.46,1,.11,steel,0,.23,1.06,boot);
    box(1.17,.1,.13,blue,0,.17,1.56,boot);
    const jet=jetFlame(boot,0,-1.72,0,.61,2.86,true,0x37e3ff);
    fuse(boot); fuse(shin,[boot]); fuse(thigh,[shin]);
    elbow.scale.set(1.16,1.02,1.15);
    hand.scale.setScalar(1.12);
    return {s,nose,wing,rail,gun,coil,pod,ok,bad,fan,impeller,exhaust,arm,elbow,piston,hand,thigh,shin,boot,jet,
      shoulder,trim,pauldron,lip,shroud,backup,kick:0,loss:0};

  });
  fuse(hull,[core,cage,...shutters,...sides.flatMap(a=>[a.shoulder,a.trim])]);
  hull.scale.set(1.12,1.07,1);
  head.scale.setScalar(.92);
  const beam = M(new THREE.CylinderGeometry(1,1,1,20,1,true),new THREE.MeshBasicMaterial({
    color:0xff3a25,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,side:2
  }));
  beam.geometry.rotateX(Math.PI/2); beam.visible=false;
  const ease=(v,a,b)=>{const k=clamp((v-a)/(b-a),0,1); return k*k*(3-2*k);};
  const rig={
    root, beam, railPower:0, volley:0, wind:0, eng:sides, form:0, open:0, charge:0, hurt:0, lean:0, clock:0, strike:0, hand:0,
    loss:0, kick:0, death:0, flinch:0, sway:0, impulse:0,
    hit(part,loss){
      if(part<2){
        const a=sides[part];
        a.kick=1; a.loss=loss;
        a.lip.color.setRGB(1,.92-.79*loss,.87-.79*loss);
        this.impulse=a.s*.065;
      } else if(part===2) {
        this.loss=loss;
        this.kick=1;
      } else if(part===3) sides[this.hand].kick=1;
      this.hurt=.45;
    },
    wreck(i){ sides[i].ok.visible=false; sides[i].bad.visible=true; },
    release(stage) {
      this.flinch=1;
      this.impulse=(stage%2?1:-1)*.26;
      return [sides[0].shoulder,sides[1].shoulder,sides[0].pauldron,sides[1].pauldron][stage];
    },
    at(i,v){
      if(i>=4) return sides[i-4].gun.localToWorld(v.set(0,0,2.2));
      if(i<2) return sides[i].pod.localToWorld(v.set(0,0,1.57));
      if(i===3) return sides[this.hand].hand.localToWorld(v.set(0,-.62,.35));
      return core.getWorldPosition(v);
    },
    launch(i,v){ sides[i%2].pod.getWorldPosition(v); },
    update(dt){
      this.clock+=dt;
      scan.position.x=.64*Math.sin(this.clock*2.5)*(1-this.charge);
      scan.position.y=.02+.15*Math.abs(scan.position.x);
      const t=this.clock, f=this.form, split=ease(f,.02,.46), unfold=ease(f,.17,.73),
        spread=ease(f,.3,.79), lift=ease(f,.54,.94), lock=Math.sin(Math.PI*ease(f,.81,1));
      this.kick=damp(this.kick,0,21,dt);
      this.flinch=damp(this.flinch,0,5.5,dt);
      this.sway=damp(this.sway,this.impulse,16,dt);
      this.impulse=damp(this.impulse,0,6,dt);
      const lunge=this.strike, drive=this.wind, strain=this.charge, stagger=this.flinch;
      const idle=Math.sin(t*2.3), twist=(this.hand?1:-1)*lunge;
      body.rotation.set((.24+.082*Math.sin(t*1.41))*(1-unfold)+.045*Math.cos(t)+lift*(.085+.14*drive-.15*strain)
        -.27*stagger-.045*this.kick-.16*this.death,
        .09*Math.sin(t)+this.sway+.24*twist+.72*this.lean*(1-unfold),this.lean+.055*idle*lift+.31*this.sway);
      body.position.y=.29*idle-.48*lock+lift*(strain*.63-.47*lunge-.42*stagger);
      body.position.z=lift*(1.2*lunge-.52*strain-.42*stagger-.095*this.kick);
      hull.position.z=-.14*this.kick;
      cage.rotation.z-=dt*(1.5+strain*5+this.loss*4);
      head.position.y=2.67+lift*3.29;
      head.rotation.y=.13*Math.sin(t*1.5)-.36*twist-this.sway*.6;
      head.rotation.x=.13*(1-strain)+stagger*.23+.15*this.death;
      head.rotation.z=-this.lean*.42;
      waist.position.y=lerp(4.19,.99,unfold);
      waist.scale.y=1+.12*lift;
      hull.scale.y=1.07+.14*lift;
      waist.position.z=-1.42*(1-unfold);
      const aperture=split*(.86+.14*this.open);
      shutters.forEach((g,i)=>{
        g.position.x=(i?1:-1)*1.14*this.open;
        g.visible=split>.17;
      });
      core.rotation.z+=dt*(1.8+this.charge*3);
      orb.rotation.y=t*2;
      orb.scale.setScalar(.85+.24*this.open+.54*this.charge);
      plasma.emissiveIntensity=2+this.open*2+strain*6+.6*Math.sin(6*t)+this.kick*5;
      if (this.loss>.55) plasma.emissive.setRGB(1,.12+.12*Math.sin(t*28),.025);
      this.hurt=Math.max(0,this.hurt-dt*5);
      red.emissive.setRGB(this.hurt*.53,this.hurt*.08,.015);
      for(const a of sides){
        const {s}=a;
        const punch=this.hand===sides.indexOf(a)?this.strike:0;
        a.kick=damp(a.kick,0,16,dt);
        const swing=s*Math.sin(t*2.25+.4);
        const extend=ease(f,.17,.39);
        a.trim.visible=extend>0;
        a.trim.scale.y=extend;
        if(a.shoulder.parent===hull){
          a.shoulder.visible=extend>0;
          a.shoulder.scale.y=extend;
          a.shoulder.position.z=.15*strain+.032*this.kick;
        }
        if(a.pauldron.parent===a.pod){
          a.pauldron.visible=unfold>0;
          a.pauldron.scale.y=ease(unfold,0,.55);
          a.pauldron.rotation.z=s*(.08+.35*(1-spread)+.13*drive);
        }
        const brace=this.railPower;
        if(a.wing.parent===body){
          a.wing.rotation.set(.08+.84*split,s*.06*spread,
            s*(.17+.47*spread-.42*drive*lift+.18*brace+.035*swing),'ZYX');
          a.wing.scale.x=1-.24*spread;
        }
        if(a.rail.parent===body) {
          a.rail.position.set(s*(4.63-2.6*split),3.16-.53*split,-.16-1.66*split);
          a.rail.rotation.set(-.12-1.07*split,s*.24*split,-s*(.14+.84*split+.14*brace),'ZYX');
          a.gun.position.z=.17+1.38*brace-.91*this.volley;
          a.coil.emissiveIntensity=1+brace*6+this.volley*8;
        }
        a.nose.rotation.set(.78*split,s*2.55*aperture,s*.14*split,'YXZ');
        a.nose.position.x=s*(.86+.48*aperture);
        a.nose.position.z=1.64-1.32*split;
        a.pod.position.set(s*(3.76-.2*spread),3.18+1.12*spread+.16*lift*swing,
          -.12*spread-.19*a.kick+.5*drive);
        a.pod.rotation.y=s*.43*spread*(1-this.wind);
        a.fan.rotation.z+=dt*(4.3+this.wind*13)*(1-a.loss*.81);
        a.fan.rotation.y=a.loss*.19*Math.sin(t*19);
        a.backup.emissiveIntensity=4*split;
        a.backup.color.setRGB(.01,.04+.55*split,.08+.92*split);
        a.impeller.rotation.z+=dt*(2+this.wind*21)*s*split; a.exhaust.visible=a.ok.visible;
        a.exhaust.scale.y=.96+.13*Math.sin(t*41);
        a.arm.rotation.set(lerp(Math.PI/2,-.16-1.12*punch-.56*strain+.15*swing*(1-punch)+.22*drive,unfold),
          -s*.175*punch-.28*twist,
          s*(.2+.26*spread+.34*strain+.33*drive+.15*stagger+.055*swing)*(1-punch),'YXZ');
        a.arm.position.set(s*(3.12+.27*spread),2.49+.88*spread+.13*swing*lift,-.25*a.kick);
        a.arm.scale.y=1+.15*lift;
        a.hand.rotation.y=s*(.45+.19*swing)*(1-punch);
        a.hand.rotation.x=-.35*strain+.16*drive;
        a.elbow.rotation.x=unfold*(-.44+.09*Math.sin(t*1.8+s)*(1-punch)+.44*punch-.42*this.charge);
        a.piston.scale.y=.36+13.9*punch; a.piston.position.y=-2-.5*a.piston.scale.y;
        a.hand.position.y=-2-a.piston.scale.y;
        a.thigh.rotation.set(lerp(1.57,-.27+.24*s+.17*swing+.2*drive,unfold),s*.13*unfold,s*(.32+.17*strain)*unfold,'ZXY');
        a.shin.rotation.x=(.59-.21*s-.17*swing+.23*stagger)*unfold;
        a.boot.rotation.x=(-.32+.13*swing)*unfold;
        a.jet.scale.y=(1+.23*Math.sin(37*t+s)+lock*.68+drive*.84+strain*.61)*Math.max(0,1-this.death);
      }
    }
  };
  rig.update(0);
  quiet(root);
  return rig;
}
