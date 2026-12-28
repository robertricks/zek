// Who Zek Force One is up against: the raiders' jets, the men inside them, their parachutes, and Headwinds.
// Everything faces +z.
import { THREE, V, TAU, rand, pick, clamp, lerp, damp } from './core.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as K from './models.js';
import { skull, foil, loft as makeSkin } from './jets.js';
export { fighter } from './jets.js';
const { mat, glow, box, cyl, sph, plane, tex, grp, sign, tube, M, fuse } = K, RED = 0xc81e1e;
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .4, metalness: .4, clearcoat: .7, clearcoatRoughness: .2, envMap: K.shineEnv('high'), envMapIntensity: .75, ...o });
const quiet = g => { g.traverse(o => { o.castShadow = false; }); return g; };

// Nose-first station lists run along -Z. Build from the tail so the
// outside of the skin faces the light and receives surface hits.
const loft=(sections,...args)=>makeSkin(sections.slice().reverse(),...args);

// ---------- shapes ----------
const block = (P, t, b, m, p) => { const s = new THREE.Shape(); P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 }); g.translate(0, 0, -t / 2); return M(g, m, 0, 0, 0, p); };
const jetFlame = (p, x, y, z, r, len, down, col = 0xffa04a, op = .55) => {
  const material=new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:op,
    blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide});
  // Additive front and back faces can be submitted together in either order.
  material.forceSinglePass=true;
  const f=M(new THREE.ConeGeometry(r,len,18,1,true),material,x,y,z,p);
  f.rotation.x=down?Math.PI:-Math.PI/2;
  f.castShadow=false;
  return f;
};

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

// Two ranks of swept fins and a recessed seeker. The bright dart in the
// nozzle stays narrow even at full thrust so silhouettes read against cloud.
export function warhead() {
  const g=grp(), casing=phys(0xf3ecda,{metalness:.28}), carbon=phys(0x111c2b),
    band=phys(0xe32117), seeker=glow(0xff4511,4);
  const collar=(z,r,len,m)=>{
    cyl(r,r,len,m,0,0,z,g,16).rotation.x=Math.PI/2;
  };
  loft([[2.22,.16,.16,.16,1,0],[1.86,.27,.27,.27,1,0],
    [1.34,.36,.36,.36,1,0],[-1.66,.36,.36,.36,1,0],
    [-1.96,.27,.27,.27,1,0]],casing,g,{N:10,seg:16});
  for(const [z,r,len,m] of [[2.13,.216,.15,carbon],[1.69,.32,.12,band],
    [1.11,.37,.12,carbon],[.87,.375,.23,band],[-.86,.37,.09,carbon],
    [-1.52,.37,.51,band],[-1.89,.33,.25,carbon],[-2.04,.29,.14,seeker]])
    collar(z,r,len,m);
  sph(.165,seeker,0,0,2.25,g);
  for(let i=0;i<4;i++) {
    const mount=grp(0,0,0,g);
    mount.rotation.z=i*TAU/4+Math.PI/4;
    // Local +Y rotates towards the exhaust (-Z).
    block([[.31,.46],[.95,1.53],[.95,1.96],[.31,1.77]],.07,.012,carbon,mount).rotation.x=-Math.PI/2;
    block([[.74,1.2],[.97,1.53],[.97,1.97],[.74,1.91]],.079,.012,band,mount).rotation.x=-Math.PI/2;
    block([[.32,-.81],[.64,-.12],[.32,-.22]],.045,.009,carbon,mount).rotation.x=-Math.PI/2;
    box(.094,.09,1.71,carbon,.345,0,-.16,mount);
    box(.064,.065,.57,seeker,.4,0,-.51,mount);
  }
  const plume=grp(0,0,-2.03,g);
  plume.name='exhaust';
  jetFlame(plume,0,0,-2.17,.37,4.43,false,0xff5912,.79);
  jetFlame(plume,0,0,-1.23,.24,2.56,false,0xffefbc,1);
  fuse(g,[plume]);
  return quiet(g);
}

// The inner light rolls across the reactor surface. Keep a dark edge
// between the incandescent filaments and the rotating mechanical rings.
function reactorMaterial(){
  return new THREE.ShaderMaterial({
    uniforms:{time:{value:0},charge:{value:0},heat:{value:0}},
    vertexShader:`
      varying vec3 eye, n;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float time,charge,heat;
      varying vec3 eye,n;
      void main(){
        vec3 N=normalize(n);
        float f=clamp(dot(N,normalize(eye)),0.,1.);
        float r=sqrt(max(0.,1.-f*f));
        float a=atan(N.y,N.x+.0001);
        float swirl=cos(5.*a+r*13.-time*6.+sin(r*10.+time*3.));
        float filaments=pow(.5+.5*swirl,4.);
        float shell=1.-smoothstep(.018,.10,abs(r-.82));
        float center=1.-smoothstep(.17,.51+charge*.16,r);
        vec3 arc=mix(vec3(1.,.27,.018),vec3(1.,.032,.009),heat);
        vec3 color=arc*(.16+1.7*filaments+2.5*shell)+vec3(3.,2.2,1.35)*center;
        gl_FragColor=vec4(color*(1.+charge*1.2),1.);
      }`
  });
}
// Keep the hot filament visible even looking almost straight into the shot.
// Project a ribbon between the reactor and the actual point of impact.
function laser(){
  const group=grp();
  group.name='Reactor beam';
  const uniforms={age:{value:0},power:{value:0}};
  const stream=M(new THREE.PlaneGeometry(2,1),new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec3 coord;
      uniform float power,age;
      void main(){
        vec3 a=(modelViewMatrix*vec4(0.,0.,-.5,1.)).xyz;
        vec3 b=(modelViewMatrix*vec4(0.,0., .5,1.)).xyz;
        vec2 axis=b.xy/(-b.z)-a.xy/(-a.z);
        vec2 normal=vec2(-axis.y,axis.x)/max(length(axis),.00001);
        vec4 clip=projectionMatrix*vec4(mix(a,b,uv.y),1.);
        // Interpolate the signed offset and width separately in screen
        // space. Ordinary UVs kink across the diagonal of a tapered quad.
        float width=mix(.105,.241+.078*smoothstep(.0,.09,age),uv.y)*power;
        coord=vec3(position.x*width,uv.y,width);
        gl_Position=clip/clip.w;
        gl_Position.xy+=normal*coord.x*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
      }`,
    fragmentShader:`
      varying vec3 coord;
      uniform float age,power;
      void main(){
        float t=coord.y-age*3.8;
        float wave=sin(22.*t)+.4*sin(57.*t);
        float d=abs(coord.x)/max(.00001,coord.z);
        float thread=pow(.5+.5*cos(56.*d+.22*wave+4.*t),8.);
        float filament=1.-smoothstep(.24,.32,d);
        vec3 heat=mix(vec3(1.,.006,.002),vec3(1.9,.29,.012),1.-smoothstep(.29,.47,d));
        heat+=vec3(2.4,2.,1.55)*filament+vec3(.67,.24,.02)*thread*(.72+.16*wave);
        float a=(1.-smoothstep(.49,.98,d))*(1.-smoothstep(.82,1.,coord.y+.35*d*d));
        a*=smoothstep(.0,.068,coord.y-.11*d*d);
        gl_FragColor=vec4(heat,a*a*min(1.,power*3.));
      }`
  }),0,0,0,group);
  stream.material.forceSinglePass=true;
  stream.frustumCulled=false;
  stream.renderOrder=2;
  const corona=tex(768,768,c=>{
    c.scale(3,3);
    const falloff=c.createRadialGradient(128,128,2,128,128,127);
    falloff.addColorStop(0,'#ffffff');
    falloff.addColorStop(.17,'#fffadb');
    falloff.addColorStop(.31,'#ffb649d0');
    falloff.addColorStop(.58,'#ff490d52');
    falloff.addColorStop(1,'#ff311100');
    c.fillStyle=falloff; c.fillRect(0,0,256,256);
    c.translate(128,128);
    for(let i=0;i<16;i++){
      c.rotate(TAU/16);
      c.beginPath(); c.moveTo(-5,0); c.lineTo(0,i%4?68:126); c.lineTo(5,0);
      c.fillStyle=i%4?'#ffd26c90':'#fff6d8f0'; c.fill();
    }
    for(let i=0;i<37;i++){
      c.rotate(2.4);
      c.beginPath(); c.moveTo(-2,9); c.lineTo(0,61+36*Math.sin(17*i)); c.lineTo(2,9);
      c.fillStyle='#fff2b4ad'; c.fill();
    }
  });
  const flare=new THREE.Sprite(new THREE.SpriteMaterial({map:corona,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending}));
  flare.position.z=.5;
  group.add(flare);
  flare.renderOrder=3;
  const source=flare.clone();
  source.material=flare.material.clone();
  source.position.z=-.5;
  group.add(source);
  group.pulse=(age,power,blocked)=>{
    uniforms.age.value=age;
    uniforms.power.value=power;
    // Rush through the last few units, then hold just outside the lens.
    // Scale the corona with depth so only the impact fills the view.
    const rush=Math.min(1,age/.09);
    group.reach=.82+2.3*(1-rush)**2;
    const kick=Math.max(0,1-Math.abs(age-.09)/.105);
    const size=group.reach*power*(.7+.45*kick+.022*Math.sin(age*65));
    flare.scale.set(size*1.28,size,1);
    if(blocked) flare.material.color.setRGB(.22,1.48,2.5);
    else flare.material.color.setRGB(1.8,1.05,.68);
    flare.material.rotation=age*.52;
    source.scale.setScalar(power*(24+4*kick));
  };
  group.visible=false;
  return quiet(group);
}

// Bend every layer in the plate's own frame. Individual bolts, vents and
// painted insets can have different offsets and rotations within that frame.
function buckle(panel, amount, hit) {
  const a=panel.userData.armor;
  if(panel.userData.free || a.bend>=1) return;
  const next=Math.min(1,a.bend+amount), delta=next-a.bend;
  a.bend=next;
  a.jolt=1;
  const v=V(), toPanel=new THREE.Matrix4(), toMesh=new THREE.Matrix4();
  const inverse=panel.matrixWorld.clone().invert();
  const strike=hit ? hit.clone().applyMatrix4(inverse) : null;
  const offset=V();
  function fold() {
    const u=clamp(((a.vertical?-v.y:v.x*a.sign)-a.hinge)/a.width,0,1);
    // Fixed rivet line, a sharp crease, then the loose edge curls outward.
    const lip=Math.max(0,u-.57);
    const bite=strike ? Math.max(0,1-((v.x-strike.x)**2+(v.y-strike.y)**2)/.65) : 0;
    offset.set(-a.sign*.11*u*u,-.24*u,
      a.curl*(u*u*.7+lip*1.4)-.36*bite*u).multiplyScalar(delta);
    return v.add(offset).applyMatrix4(toMesh);
  }
  panel.traverse(o=>{
    if(!o.isMesh || o.material.transparent) return;
    toPanel.multiplyMatrices(inverse,o.matrixWorld);
    toMesh.copy(toPanel).invert();
    const g=o.geometry, pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(toPanel);
      fold();
      pos.setXYZ(i,v.x,v.y,v.z);
    }
    pos.needsUpdate=true;
    g.computeVertexNormals(); g.computeBoundingSphere();
    if(g.boundingBox) g.computeBoundingBox();
    for(const scar of o.children) if(scar.userData.scar){
      v.copy(scar.position).applyMatrix4(toPanel);
      scar.position.copy(fold());
    }
  });
}

// Bullet scars live in the struck mesh's local coordinates. Repeated hits
// deepen the same gouge, including when the armour subsequently tumbles.
function armorWear(root,scene) {
  const map=tex(128,128,c=>{
    const soot=c.createRadialGradient(64,64,4,64,64,62);
    soot.addColorStop(0,'#090915fc'); soot.addColorStop(.42,'#261b20da');
    soot.addColorStop(1,'#241a1900');
    c.fillStyle=soot; c.fillRect(0,0,128,128);
    c.translate(64,64);
    for(let j=0;j<20;j++) {
      c.rotate(rand(.12,.7)); c.fillStyle=j%3?'#c3cad4':'#42322a';
      c.fillRect(rand(6,22),rand(-10,10),rand(4,39),rand(.6,3.4));
    }
    for(const [r,col] of [[24,'#e7e3da'],[18,'#55505b'],[13,'#100f16']]){
      c.beginPath();
      for(let i=0;i<17;i++){
        const a=i*TAU/17, d=r*rand(.72,1.23);
        c.lineTo(d*Math.cos(a),d*Math.sin(a));
      }
      c.fillStyle=col; c.fill();
    }
  });
  const metal=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
  const spots=[], cast=new THREE.Raycaster(), surfaces=[], hits=[];
  const sphere=new THREE.Sphere(), inverse=new THREE.Matrix4(), localRay=new THREE.Ray(), entry=V();
  const candidates=[];
  // Reject rays against tight local bounds before testing the individual
  // triangles of a fused part. buckle() refreshes these bounds after dents.
  root.traverse(o=>{
    if(!o.isMesh || o.material.transparent) return;
    o.geometry.computeBoundingBox();
    o.geometry.computeBoundingSphere();
    // Armor deforms under sustained fire. Let the driver stream its new
    // vertices without treating every dent as a rewrite of static data.
    for(let parent=o;parent!==root;parent=parent.parent){
      if(!parent.userData.armor) continue;
      o.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
      o.geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
      break;
    }
    candidates.push({mesh:null,near:0});
  });
  // Keep a lightweight transform on each moving surface. Submit all scars
  // in one draw after Three has updated both the rig and ejected plates.
  const limit=52, batch=new THREE.InstancedMesh(new THREE.PlaneGeometry(),metal,limit);
  batch.frustumCulled=false;
  batch.count=0;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(batch);
  const before=scene.onBeforeRender;
  scene.onBeforeRender=function(...args) {
    before.apply(this,args);
    batch.count=0;
    for(const mark of spots) {
      let o=mark.parent;
      while(o && o.visible && o!==scene) o=o.parent;
      if(o===scene) batch.setMatrixAt(batch.count++,mark.matrixWorld);
    }
    if(batch.count) batch.instanceMatrix.needsUpdate=true;
  };
  const axis=V(0,0,1);
  let cursor=0;
  // Sort only meshes crossed by the shot, using their box entry in world
  // units. A folded wing can overlap the torso, so box order alone cannot
  // decide the hit. Stop only once the next box is beyond the nearest face.
  function consider(o){
    if(o!==root) o.updateWorldMatrix(false,false);
    if(!o.isMesh || o.material.transparent) return;
    const g=o.geometry;
    sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
    if(!cast.ray.intersectsSphere(sphere)) return;
    inverse.copy(o.matrixWorld).invert();
    localRay.copy(cast.ray).applyMatrix4(inverse);
    if(!localRay.intersectBox(g.boundingBox,entry)) return;
    const slot=candidates[surfaces.length];
    slot.mesh=o;
    slot.near=g.boundingBox.containsPoint(localRay.origin)?0:entry.applyMatrix4(o.matrixWorld).distanceTo(cast.ray.origin);
    surfaces.push(slot);
  }
  const byDistance=(a,b)=>a.near-b.near;
  return (origin,dir)=>{
    cast.set(origin,dir);
    surfaces.length=0;
    root.updateWorldMatrix(true,false);
    root.traverseVisible(consider);
    surfaces.sort(byDistance);
    let hit;
    for(const surface of surfaces){
      if(hit && surface.near>hit.distance+.0001) break;
      hits.length=0;
      surface.mesh.raycast(cast,hits);
      for(const face of hits) if(!hit || face.distance<hit.distance) hit=face;
    }
    if(!hit) return;
    const {object,point,face}=hit;
    const p=object.worldToLocal(point.clone());
    let mark=spots.find(o=>o.parent===object && o.position.distanceToSquared(p)<.11);
    if(!mark){
      if(spots.length<limit){
        mark=new THREE.Object3D();
        mark.userData.scar=true;
        spots.push(mark);
      }else mark=spots[cursor++%spots.length];
      object.add(mark);
      mark.position.copy(p).addScaledVector(face.normal,.012);
      mark.quaternion.setFromUnitVectors(axis,face.normal);
      mark.rotateZ(rand(TAU));
      mark.scale.setScalar(.62);
    }else mark.scale.setScalar(Math.min(1.6,mark.scale.x+.11));
    let panel=object;
    while(panel!==root && !panel.userData.armor) panel=panel.parent;
    if(panel!==root) {
      const armor=panel.userData.armor;
      armor.hits++;
      buckle(panel,1/armor.limit,point);
    }
    return {point,panel:panel===root?null:panel};
  };
}

// A delta interceptor that breaks open into a biped. All of the flight
// hardware stays on the same hinges through the change of silhouette.
export function makeHeadwinds(scene) {
  const root = grp(), body = grp(0,0,0,root);
  // At gunner distance one bevel segment captures a rounded corner. Keep
  // two on the gauntlets, which can fill the screen during the punch.
  const rbox=(w,h,d,r,m,x,y,z,parent,segments=1)=>M(
    new RoundedBoxGeometry(w,h,d,segments,r),m,x,y,z,parent);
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
  const grain=paint.clone();
  grain.colorSpace=THREE.NoColorSpace;
  const finish={map:paint,roughnessMap:grain,roughness:.31,bumpMap:grain,bumpScale:.065,
    metalness:.48,clearcoat:.93,clearcoatRoughness:.13,envMapIntensity:1.15};
  const red = phys(0xd32334,finish), navy = phys(0x293454,finish), graphite = mat(0x0a101e,{roughness:.58,metalness:.3}),
    steel = phys(0x8498ae), gold = phys(0xffac34), white = phys(0xe1ecf8),
    glass = phys(0x05243a, { roughness:.1, clearcoat:1 }), blue = glow(0x1bceff, 4),
    hot = glow(0xff2041, 5), plasma = glow(0xff681d, 3);
  // Bake the alloy tint into the vertices and merge only within each
  // moving part. The painted shells, glass and powered lights stay separate.
  const alloys=new Set([steel,gold,white,graphite]);
  const hardware=new THREE.MeshStandardMaterial({vertexColors:true,
    envMap:K.shineEnv('high'),envMapIntensity:1.06,metalness:.68,roughness:.27});
  function fuse(part,keep=[]) {
    part.traverse(o=>{
      if(!alloys.has(o.material)) return;
      const count=o.geometry.attributes.position.count, rgb=new Float32Array(count*3);
      for(let i=0;i<count;i++) o.material.color.toArray(rgb,i*3);
      o.geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
      o.material=hardware;
    });
    return K.fuse(part,keep);
  }
  const face = (p, x, y, z, r, depth, m, sides = 16) => {
    const o = cyl(r,r,depth,m,x,y,z,p,sides);
    o.rotation.x = Math.PI/2;
    return o;
  };
  const ring = (p,r,w,m,z=0) => M(new THREE.TorusGeometry(r,w,6,r<.5?24:32),m,0,0,z,p);
  const plate = (p,side,pts,depth,m,z) => {
    const o = block(pts.map(([x,y]) => [x*side,y]),depth,.035,m,p);
    o.position.z = z;
    return o;
  };
  // Each skin rides on its actual joint. Keep the load-bearing parts and
  // the newly exposed hardware attached when the skin tears away.
  const skins=[], sockets=new Map();
  function skin(parent,part,s,hits,hinge,width,curl,vertical=false) {
    const p=grp(0,0,0,parent);
    p.name=part==='Belt' || part==='Face guard'?part:part+(s>0?' L':' R');
    p.userData.armor={sign:s,hits:0,limit:hits,hinge,width,curl,vertical,bend:0};
    skins.push(p);
    return p;
  }
  function socket(p,x,y,z,w,h) {
    const g=grp(x,y,z,p.parent);
    // Tall limbs expose twin rams. The broad chest and wrist pieces
    // cover round drives, while smaller guards hide cooling fins.
    if(h>w*1.2){
      box(w,h,.08,graphite,0,0,0,g);
      for(const k of [-1,1]){
        cyl(.095,.095,h*.94,steel,k*w*.26,0,.09,g,8);
        cyl(.14,.14,h*.49,k>0?navy:gold,k*w*.26,k*h*.19,.09,g,8);
        cyl(.15,.15,.07,hot,k*w*.26,-k*h*.052,.09,g,8);
      }
      tube([[-.09,h*.48,.12],[.09,h*.11,.24],[-.09,-h*.33,.17],[-.08,-h*.49,.08]],.046,graphite,g,false,8);
    } else if(w>=1 && h>.55){
      const r=Math.min(w,h)*.47;
      face(g,0,0,0,r,.16,graphite,10);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        box(r*.32,r*.26,.13,i%2?steel:gold,r*.79*Math.sin(a),r*.79*Math.cos(a),.12,g).rotation.z=-a;
      }
      face(g,0,0,.13,r*.5,.09,hot,8);
      face(g,0,0,.19,r*.33,.08,graphite,8);
    } else {
      box(w,h,.08,graphite,0,0,0,g);
      for(let i=-2;i<=2;i++) box(w*.81,h*.097,.08,i%2?hot:steel,0,i*h*.16,.065,g);
    }
    fuse(g);
    g.visible=false;
    sockets.set(p,g);
  }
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
    box(.31,.26,.18,graphite,0,.96,0,strut);
    for(const k of [-1,1]) box(.052,.22,.23,gold,k*.115,.96,0,strut);
    box(.08,.14,.21,blue,0,.96,0,strut);
  }
  fuse(cage);
  const shutters=[-1,1].map(s=>{
    const gate=grp(0,0,2.07,hull);
    // Sight glass remains visible while the heavy doors are shut.
    plate(gate,s,[[.03,1],[.62,.94],[1,.44],[1,-.47],[.56,-.94],[.03,-1],
      [.03,-.49],[.36,-.34],[.51,0],[.36,.34],[.03,.49]],.14,navy,0);
    plate(gate,s,[[.12,-.72],[.7,-.42],[.72,-.29],[.12,-.58]],.045,steel,.1);
    for(const k of [-1,1]) face(gate,s*.83,k*.26,.115,.065,.09,gold,6);
    plate(gate,s,[[.12,.72],[.72,.38],[.72,.2],[.12,.51]],.045,hot,.1);
    return fuse(gate);
  });
  ring(core,.63,.07,graphite,.26);
  ring(core,.57,.024,plasma,.3);
  const orb=M(new THREE.SphereGeometry(.535,28,18),reactorMaterial(),0,0,.13,core);
  for (let i=0; i<12; i++) {
    const rib=grp(0,0,0,core);
    rib.rotation.z=i*TAU/12;
    box(.22,.29,.21,i%3 ? steel : gold,0,.76,.17,rib).rotation.z=.36;
    box(.075,.18,.035,graphite,0,.76,.29,rib).rotation.z=.36;
    if(i%3===0) box(.096,.22,.08,blue,0,.78,.33,rib).rotation.z=.36;
  }
  fuse(core,[orb]);
  const waist = grp(0,1.45,0,body);
  cyl(1.01,1.15,1.6,graphite,0,-.7,0,waist,12);
  for (let j=0;j<3;j++) plate(waist,1,[[-1,.15],[0,-.16],[1,.15],[.86,-.2],[0,-.52],[-.86,-.2]],.22,j===1?steel:navy,1).position.y=-j*.4;
  const belt=skin(waist,'Belt',1,11,-1,2.15,.59);
  rbox(2.44,.72,1.4,.1,graphite,0,-1.65,0,waist);
  rbox(2.69,.84,.24,.09,red,0,-1.65,.69,belt);
  face(belt,0,-1.58,.92,.47,.18,gold,6);
  socket(belt,0,-1.65,.73,1.92,.61);
  fuse(waist,[belt]);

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
    const cheek=skin(head,'Helmet',s,7,.48,.91,.57);
    plate(cheek,s,[[.86,.32],[1.34,1.88],[1.42,1.74],[1.24,-.52],[.77,-1.06]],.59,red,.15);
    plate(cheek,s,[[.94,.31],[1.35,1.89],[1.19,.27]],.09,steel,.56);
    plate(cheek,s,[[.74,-.15],[1.2,.23],[1.03,-.64],[.49,-1.07],[.42,-.51]],.32,steel,.88);
    plate(cheek,s,[[1,-.2],[1.62,.15],[1.46,-.34],[.77,-.88]],.27,navy,.54);
    for(let j=0;j<3;j++) box(.24,.047,.08,graphite,s*(.87-j*.05),-.32-j*.122,1.07,cheek).rotation.z=.44*s;
    // Inset comms pod, brow edge and a dark recess beneath the cheek.
    face(cheek,s*1.12,.29,.62,.26,.27,graphite,8);
    face(cheek,s*1.12,.29,.77,.18,.08,gold,8);
    face(cheek,s*1.12,.29,.83,.104,.054,steel,6);
    plate(cheek,s,[[.48,-.47],[1.05,-.29],[.87,-.77],[.53,-.97]],.08,graphite,1.01);
    fuse(cheek); socket(cheek,s*.82,-.38,.84,.43,.62);
  }
  plate(head,1,[[0,1.58],[.21,1.12],[.12,.36],[0,.22],[-.12,.36],[-.21,1.12]],.33,red,1.05);
  const jaw=skin(head,'Face guard',-1,8,.2,.96,.58,true);
  plate(jaw,1,[[-.62,-.34],[0,-.18],[.62,-.34],[.31,-1.12],[0,-1.24],[-.31,-1.12]],.38,navy,1.05);
  for(let i=0;i<5;i++) {
    for(const s of [-1,1]) box(.39-i*.035,.063,.09,i===0?blue:steel,s*(.19-i*.018),-.42-i*.128,1.27,jaw).rotation.z=s*.35;
  }
  fuse(jaw); socket(jaw,0,-.69,.83,.75,.62);
  fuse(head,[scan,...skins]);

  // A single continuous radome, canopy and spine folds down behind the
  // reactor. The engine nacelles and wing roots remain on their hinges.
  const lacquer=phys(0xdb101f,{roughness:.29,metalness:.28,clearcoat:.93,
    clearcoatRoughness:.13,envMapIntensity:.95,map:paint});
  const spine=grp(0,3.15,0,body);
  const jetSkin=loft([[12.6,.02,.02,.02,1,-.36],[11,.51,.41,.44,1,-.27],
    [8.7,1.02,.85,.75,1,-.12],[6,1.37,1.12,.98,1,0],
    [3,1.69,1.43,1.16,.86,.08],[0,2.47,1.31,1.15,.85,.07],
    [-4,2.57,1.1,1,.87,0],[-8,1.94,.59,.51,1,.11],[-10,.32,.23,.18,1,.06]],lacquer,spine);
  const skinUV=jetSkin.geometry.attributes.uv;
  for(let i=0;i<skinUV.count;i++) skinUV.setX(i,skinUV.getX(i)*1.6);
  loft([[12.77,.01,.01,.01,1,-.37],[12,.26,.22,.22,1,-.33],[10.97,.54,.44,.48,1,-.27]],graphite,spine,{N:12});
  const canopy=[[8.38,.05,.03,.05,1,.81],[7,.73,.84,.27,1,.95],
    [5,.94,1.17,.24,.95,1.23],[3.4,.87,1.03,.23,1,1.37],[1.2,.41,.12,.1,1,1.4]];
  loft(canopy,phys(0x041127,{roughness:.105,metalness:.68,clearcoat:.92,clearcoatRoughness:.08,envMapIntensity:.85}),spine,{half:true,N:36});
  for(const [z,w,h,,,y] of [canopy[1],canopy[3]]) {
    const arch=Array.from({length:17},(_,j)=>[w*Math.cos(j*Math.PI/16),y+h*Math.sin(j*Math.PI/16),z]);
    tube(arch,.066,graphite,spine,false,24);
  }
  for(const s of [-1,1]){
    tube([[.13*s,.8,8.44],[.75*s,1,7],[.97*s,1.22,5],[.88*s,1.38,3.4],[.39*s,1.42,1]],.064,gold,spine,false,22);
    tube([[.99*s,-.22,8.9],[1.37*s,.01,6],[1.74*s,.14,3],[2.25*s,.21,1]],.078,white,spine,false,18);
    // Blended leading edge extensions and canted twin vertical stabilisers.
    foil([[s,.17,7.6,-8,.55],[3.9*s,.03,1,-8,.4],[5*s,.11,-3,-7,.16]],lacquer,spine,(x,z)=>[x/4,z/6]);
    const tail=grp(2.18*s,.36,-4.6,spine);
    tail.rotation.z=-s*.38;
    const fin=(pts,depth,m,x)=>{const panel=block(pts,depth,.033,m,tail);panel.rotation.y=Math.PI/2; panel.position.x=s*x;};
    fin([[-2,0],[1.6,4.47],[3.43,4.4],[3.9,0]],.24,lacquer,0);
    for(const side of [-1,1]) {
      fin([[1.17,3.84],[3.5,3.72],[3.42,4.39],[1.6,4.46]],.04,graphite,side*.132);
      fin([[.43,2.89],[3.58,3.41],[3.56,3.05],[.14,2.49]],.04,white,side*.134);
      fin([[.02,2.29],[3.61,2.96],[3.61,2.79],[-.11,2.14]],.035,gold,side*.136);
    }
    foil([[1.35*s,0,-4.5,-9,.28],[5.42*s,-.32,-7.75,-9.37,.095]],lacquer,spine,(x,z)=>[x/6,z/6]);
    const motor=grp(s*1.43,-.15,-7.36,spine);
    face(motor,0,0,-.67,1.04,2.5,steel,16);
    face(motor,0,0,-1.94,.91,.15,graphite,16);
    face(motor,0,0,-2.04,.74,.13,blue,16);
    for(let j=0;j<14;j++){
      const phi=j*TAU/14;
      box(.38,.1,1.7,j%2?navy:graphite,1.02*Math.sin(phi),1.02*Math.cos(phi),-1.35,motor).rotation.z=-phi;
    }
    jetFlame(motor,0,0,-4.17,.71,4.45,false,0xff8836);
  }
  fuse(spine);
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
    // Machined rim at the outboard edge of each breakaway collar.
    plate(shoulder,s,[[1.89,1.69],[2.55,1.09],[2.44,.97],[1.82,1.49]],.08,steel,1.8);
    for(let j=0;j<3;j++) box(.096,.24,.06,j===0?gold:graphite,s*(1.94+j*.115),1.33-j*.106,1.89,shoulder).rotation.z=s*.52;
    fuse(trim); fuse(shoulder);

    const rib=skin(hull,'Chest',s,12,.91,1.48,.94);
    plate(rib,s,[[.96,.42],[2.46,1.19],[2.03,-.45],[1.06,-1.32]],.52,red,1);
    for(let j=0;j<4;j++) box(.72,.095,.16,j===0?blue:graphite,s*1.56,.32-j*.22,1.33,rib).rotation.z=s*.39;
    fuse(rib); socket(rib,s*1.56,-.15,1,1.02,1.13);
    const wing=grp(s*1.45,3.14,-1,body);
    const surface=tex(768,512,(c,w,h)=>{
      c.fillStyle='#df1323'; c.fillRect(0,0,w,h);
      c.fillStyle='#a61021'; c.fillRect(0,0,w,64);
      for(const [x,width,ink] of [[572,21,'#fcdf9d'],[604,55,'#fff9ea'],[722,46,'#242742']]){
        c.fillStyle=ink; c.fillRect(x,0,width,h);
      }
      c.strokeStyle='#4e10248a'; c.lineWidth=2;
      for(const y of [118,194,367]){
        c.beginPath(); c.moveTo(0,y); c.lineTo(w,y); c.stroke();
        for(let x=0;x<w;x+=10) { c.fillStyle='#380919a0'; c.fillRect(x,y+4,2,2); }
      }
      for(let x=90;x<720;x+=119)c.strokeRect(x,65,117,304);
      c.translate(405,234); c.rotate(Math.PI/2);
      c.fillStyle='#fff4dc'; c.font='900 86px Arial'; c.fillText('07',-57,27);
    });
    const enamel=phys(0xffffff,{map:surface,roughness:.295,metalness:.28,clearcoat:.85,clearcoatRoughness:.14});
    foil([[0,0,5.7,-5.9,.81],[s*2.6,0,2.92,-5.7,.62],[s*6.7,.04,-1.33,-5.17,.32],
      [s*9.23,.21,-3.94,-5.25,.11]],enamel,wing,(x,z)=>[Math.abs(x)/9.23,(z+6)/11.75]);
    tube([[s*2.6,0,2.92],[s*6.7,.04,-1.33],[s*9.23,.21,-3.94]],.072,lacquer,wing,false,14);
    box(.21,.17,2.87,graphite,s*9.23,.21,-4.62,wing);
    box(.19,.14,.45,s>0?hot:blue,s*9.23,.21,-3.12,wing);
    fuse(wing);

    // Recessed rail pods travel forward on pylons when they lock on.
    const rail=grp(s*4.67,3.16,-.16,body);
    plate(rail,s,[[1.69,.22],[2.36,.22],[2.28,-.84],[1.84,-.84]],2.45,steel,-1.03);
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
    loft([[1.48,1.39,1.39,1.39,1,0],[.4,1.52,1.56,1.43,.84,.06],[-2.7,1.42,1.38,1.21,.9,.1],[-5.8,.89,.89,.89,1,0]],lacquer,ok,{N:26,seg:28});
    face(pod,0,0,-.6,1.25,2.32,navy,12);
    face(pod,0,0,-.49,1.29,.34,red,12);
    const shroud=grp(0,0,0,ok);
    const lip=lacquer.clone();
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
    const intake=plasma.clone();
    ring(ok,.99,.064,intake,1.57);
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
    face(fan,0,0,.25,.21,.06,intake);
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
    const exhaust=jetFlame(pod,0,0,-7.63,.75,4.1,false,0x37e3ff);

    const arm=grp(s*3.12,3.4,0,body);
    const pauldron=grp(0,0,0,pod);
    plate(pauldron,s,[[-1.44,.56],[-.69,1.54],[1.29,1.74],[2.16,.51],[1.69,-.5],[1.13,.62]],.94,navy,0);
    plate(pauldron,s,[[-.96,1.38],[1.32,1.79],[2.17,.6],[1.89,.37],[1,1.21]],.42,white,.51);
    plate(pauldron,s,[[1.41,.7],[2.24,.52],[2,-.72],[1.41,-1.14]],.46,red,.52);
    for(let j=0;j<3;j++) box(.51,.11,.12,j===0?blue:graphite,s*1.78,.26-.24*j,.8,pauldron).rotation.z=-s*.2;
    plate(pauldron,s,[[-1,1.39],[-.52,1.77],[1.34,1.85],[1.61,1.51],[-.42,1.58]],.18,red,.78);
    for(let j=0;j<4;j++) box(.21,.11,.14,j===0?gold:graphite,s*(.12+.25*j),1.61,.92,pauldron);
    fuse(pauldron);
    // Hydraulic lines and rotating cuff.
    tube([[s*.38,-.3,-.1],[s*.83,-.95,0],[s*.71,-1.61,.2],[s*.38,-1.95,0]],.11,graphite,arm,false,12);
    cyl(.77,.65,.38,steel,0,-1.54,0,arm,10);
    cyl(.66,.65,.1,blue,0,-1.73,0,arm,10);
    cyl(.54,.43,2.18,graphite,0,-1.08,0,arm,10);
    for(const k of [-1,1]) cyl(.13,.13,1.56,k===1?gold:steel,k*.39,-1.1,.37,arm,10);
    const bicep=skin(arm,'Upper arm',s,8,.19,1.26,.67,true);
    plate(bicep,s,[[-.61,-.21],[.65,-.14],[.71,-1.14],[.16,-1.57],[-.51,-1.18]],.23,red,.66);
    plate(bicep,s,[[-.61,-.3],[.65,-.21],[.59,-.55],[-.6,-.67]],.09,white,.84);
    box(.64,.11,.08,navy,0,-.88,.84,bicep);
    const elbow=grp(0,-2,0,arm);
    face(elbow,0,0,0,.56,1.13,steel,10);
    rbox(1.27,1.86,1.32,.15,navy,0,-1.14,0,elbow);
    const bracer=skin(elbow,'Forearm',s,10,.18,1.69,.87,true);
    plate(bracer,s,[[-.55,-.34],[.84,-.11],[.71,-1.93],[-.46,-1.75]],.33,red,.62);
    for(let i=0;i<3;i++) box(.81,.088,.15,i===0?blue:graphite,0,-.68-i*.29,.83,bracer).rotation.z=.25*s;
    plate(bracer,s,[[.62,.04],[1.04,.74],[1.02,-1.53],[.65,-1.95]],.56,steel,.21);
    plate(bracer,s,[[-.52,-.34],[.81,-.12],[.79,-.32],[-.51,-.56]],.06,white,.86);
    for(const k of [-1,1])face(bracer,k*.4,-1.56,.82,.064,.09,gold,6);
    fuse(bracer); socket(bracer,0,-1.13,.68,.92,1.32);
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
    // Four curled, individually sprung fingers. The brass striking
    // edges close around a recessed driver when the fist winds up.
    rbox(1.65,1.06,1.47,.16,graphite,0,-.4,0,hand,2);
    const fingers=[];
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.419, kn=grp(x,-.51,.58,hand);
      fingers.push(kn);
      const length=(i===0 || i===3) ? .88 : 1;
      kn.scale.y=length;
      rbox(.383,.81,.53,.072,steel,0,-.23,.095,kn,2);
      rbox(.39,.41,.65,.06,navy,0,-.73,-.012,kn,2);
      box(.307,.14,.06,graphite,0,-.34,.365,kn);
      box(.25,.053,.065,gold,0,-.32,.39,kn);
      box(.36,.09,.43,gold,0,-.93,.032,kn);
      face(kn,0,-.71,.322,.11,.052,steel,8);
      face(kn,0,-.71,.358,.056,.035,graphite,6);
      fuse(kn);
    }
    // The inside of the palm faces the cockpit during the backswing.
    plate(hand,s,[[-.74,-.04],[.58,-.04],[.78,-.51],[.41,-.94],[-.66,-.92]],.13,steel,-.72);
    for(let j=0;j<3;j++) box(.92,.094,.065,graphite,0,-.29-j*.19,-.82,hand);
    for(const k of [-1,1]) face(hand,.58*k,-.31,-.82,.072,.09,gold,6);
    const thumb=grp(-s*.8,-.46,-.08,hand);
    thumb.rotation.z=-s*.48;
    rbox(.53,.82,.8,.12,steel,0,0,0,thumb,2);
    rbox(.48,.47,.74,.07,navy,0,-.55,0,thumb,2);
    face(thumb,0,0,.42,.168,.095,gold,10);
    face(thumb,0,0,.48,.104,.07,graphite,6);
    const glove=skin(hand,'Gauntlet',s,7,-.72,1.56,.65);
    plate(glove,s,[[-.88,.22],[.88,.22],[.7,-.69],[0,-.84],[-.75,-.68]],.25,red,.78);
    const knuckle=plasma.clone();
    face(glove,0,-.33,.94,.43,.14,graphite,12);
    face(glove,0,-.33,1.02,.35,.08,gold,12);
    face(glove,0,-.33,1.07,.26,.06,knuckle,8);
    for(const k of [-1,1]){
      box(.09,.6,.1,white,k*.62,-.21,.95,glove).rotation.z=-k*.17;
      face(glove,k*.48,-.56,.94,.062,.11,steel,6);
    }
    fuse(glove);
    socket(glove,0,-.32,.84,1.02,.67);
    // The business end points down the local arm axis, towards the
    // gunner during a punch. Alternate insulated pads with contact rails.
    const driver=grp(0,-1.23,-.227,hand);
    driver.rotation.x=Math.PI/2;
    face(driver,0,0,0,.79,.23,graphite,12);
    face(driver,0,0,.11,.66,.12,steel,12);
    face(driver,0,0,.19,.54,.09,graphite,12);
    ring(driver,.442,.046,knuckle,.247);
    face(driver,0,0,.25,.31,.08,gold,8);
    face(driver,0,0,.30,.245,.06,knuckle,8);
    face(driver,0,0,.36,.147,.08,graphite,8);
    face(driver,0,0,.42,.096,.05,knuckle,8);
    for(let i=0;i<8;i++){
      const pad=grp(0,0,0,driver);
      pad.rotation.z=i*TAU/8;
      box(.37,.29,.22,i%2?navy:steel,0,.68,.16,pad);
      box(.225,.09,.035,i%2?gold:graphite,0,.682,.293,pad);
    }
    fuse(driver);
    fuse(hand,[glove,driver,...fingers]); fuse(elbow,[piston,hand,bracer]); fuse(arm,[elbow,bicep]);
    // Telescoping leg spar. The knee and the boot retain their own
    // pivots so the extra reach never stretches the foot or its exhaust.
    const thigh=grp(s*.84,-1.47,0,waist), shin=grp(0,-2.64,0,thigh);
    cyl(.51,.48,1.24,graphite,0,-2.04,0,thigh,10);
    cyl(.54,.52,.24,gold,0,-2.17,0,thigh,10);
    const tasset=skin(thigh,'Thigh',s,9,.1,1.7,.72,true);
    plate(tasset,s,[[-.57,-.15],[.72,.15],[.72,-1.64],[.13,-2.01],[-.56,-1.41]],.17,white,.76);
    plate(tasset,s,[[-.52,-.46],[.69,-.11],[.63,-.6],[.02,-.98]],.08,navy,.91);
    box(.11,1.61,.33,red,s*.66,-.78,.54,tasset);
    for(let j=0;j<3;j++) box(.59,.066,.09,graphite,s*.13,-1.05-j*.16,.9,tasset).rotation.z=-s*.3;
    box(.74,.1,.08,gold,s*.09,-.49,1,tasset).rotation.z=s*.3;
    fuse(tasset); socket(tasset,0,-.86,.74,.93,1.15);
    rbox(1.25,1.92,1.44,.13,steel,0,-.91,0,thigh);
    box(1.28,.28,1.46,graphite,0,-1.33,0,thigh);
    cyl(.58,.58,1.44,graphite,0,0,0,shin,12).rotation.z=Math.PI/2;
    rbox(1.45,2.62,1.42,.15,navy,0,-1.42,0,shin);
    const greave=skin(shin,'Shin',s,9,-.21,2.35,.83,true);
    plate(greave,s,[[-.56,.3],[.64,.46],[.91,-.78],[.52,-2.3],[-.61,-1.9]],.19,red,.74);
    for(let i=0;i<3;i++) box(.74,.08,.11,steel,0,-.4-i*.27,.89,greave);
    socket(greave,0,-1.32,.72,1,1.55);
    const knee=skin(shin,'Knee',s,6,-.54,1.31,.56);
    plate(knee,s,[[-.61,.42],[.4,.58],[.84,-.14],[.1,-.46],[-.51,-.27]],.17,steel,.88);
    box(.54,.09,.04,blue,0,.06,1,knee);
    fuse(knee);
    for(const k of [-1,1]) cyl(.12,.12,1.62,gold,k*.73,-1.3,.14,shin,8);
    const calf=skin(shin,'Calf',s,6,.02,2,.67,true);
    plate(calf,s,[[.62,-.18],[1.06,.26],[1.03,-1.42],[.64,-2.23]],.55,steel,.41);
    fuse(calf);
    plate(greave,s,[[-.56,-1.38],[.69,-1.65],[.67,-2.16],[-.52,-1.89]],.14,navy,.95);
    box(1.14,.095,.09,gold,0,-1.69,1.04,greave).rotation.z=-s*.21;
    face(thigh,0,-1.74,.74,.4,.15,graphite,12);
    cyl(.59,.44,1.44,graphite,0,-2.66,0,shin,10);
    plate(shin,s,[[-.53,-1.91],[.68,-2.27],[.4,-3.25],[-.38,-3.01]],.17,steel,.65);
    box(.84,.095,.16,blue,0,-2.73,.76,shin);
    const boot=grp(0,-3.39,0,shin);
    rbox(1.65,.86,2.33,.14,graphite,0,0,.4,boot);
    const toe=skin(boot,'Boot',s,6,-.71,1.43,.6);
    rbox(1.59,.46,1,.11,steel,0,.23,1.06,toe);
    box(1.17,.1,.13,blue,0,.17,1.56,toe);
    fuse(toe); socket(toe,0,.14,1.56,1.18,.39);
    const jet=jetFlame(boot,0,-1.72,0,.61,2.86,true,0x37e3ff);
    plate(greave,s,[[.51,-.58],[.78,-.76],[.58,-1.53],[.41,-1.48]],.09,white,.92);
    fuse(greave); fuse(boot,[toe]); fuse(shin,[boot,knee,greave,calf]); fuse(thigh,[shin,tasset]);
    elbow.scale.set(1.16,1.02,1.15);
    hand.scale.setScalar(1.23);
    return {s,wing,rail,gun,coil,pod,ok,bad,fan,intake,impeller,exhaust,arm,elbow,piston,hand,thigh,shin,boot,jet,
      shoulder,trim,pauldron,lip,shroud,backup,knuckle,driver,fingers,kick:0,loss:0};

  });
  fuse(hull,[core,cage,...skins,...shutters,...sides.flatMap(a=>[a.shoulder,a.trim])]);
  hull.scale.set(1.12,1.07,1);
  head.scale.setScalar(.92);
  const beam=laser();
  const ease=(v,a,b)=>{const k=clamp((v-a)/(b-a),0,1); return k*k*(3-2*k);};
  const plates=[sides[0].shoulder,sides[1].shoulder,sides[0].pauldron,sides[1].pauldron];
  plates.forEach((p,i)=>{
    p.name=(i<2?'Collar':'Pauldron')+(i%2?' R':' L');
    p.userData.armor={sign:i%2?-1:1,hits:0,limit:16,hinge:i<2?.68:.06,width:1.84,bend:0,curl:1.08};
  });
  plates.push(...skins);
  plates.forEach((p,index)=>{p.userData.armor.index=index;});
  for(const a of sides) {
    a.wing.userData.armor={sign:a.s,hits:0,limit:16,hinge:4.4,width:4.88,curl:.86,bend:0};
  }
  const rollPivot=V(), down=V(0,-1,0), destination=V(), aimArm=new THREE.Quaternion();
  const rig={
    target:V(0,.4,4), windup:0, coil:0, thrust:0, surge:0, discharge:0, cast:0,
    scar:armorWear(root,scene), plates, buckle,
    root, beam, spine, yaw:0, pitch:.2, railPower:0, volley:0, wind:0, eng:sides, form:0, open:0, charge:0, hurt:0, lean:0, clock:0, strike:0, hand:0,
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
    release(panel) {
      this.flinch=1;
      this.impulse=-panel.userData.armor.sign*.26;
      const mount=sockets.get(panel);
      if(mount) mount.visible=true;
      return mount;
    },
    at(i,v){
      if(i>=4) return sides[i-4].gun.localToWorld(v.set(0,0,2.2));
      if(i<2) return sides[i].pod.localToWorld(v.set(0,0,1.57));
      if(i===3) return sides[this.hand].hand.localToWorld(v.set(0,-.62,.35));
      return core.getWorldPosition(v);
    },
    launch(i,v){
      const a=sides[i%2];
      return this.form ? a.pod.localToWorld(v.set(0,.21,1.6)) : a.wing.localToWorld(v.set(a.s*6.45,-.7,-1.2));
    },
    update(dt){
      this.clock+=dt;
      for(const p of skins){
        const a=p.userData.armor;
        if(!a.bend || p.userData.free) continue;
        // Torn edges shudder under fire, then settle in the damaged pose.
        a.jolt=damp(a.jolt,0,11,dt);
        const loose=clamp((a.bend-.35)/.65,0,1);
        p.position.z=.18*loose+a.jolt*.09*Math.sin(this.clock*53);
        p.rotation.z=-a.sign*loose*(.095+.046*Math.sin(this.clock*18+a.index));
      }
      scan.position.x=.64*Math.sin(this.clock*2.5)*(1-this.charge);
      scan.position.y=.02+.15*Math.abs(scan.position.x);
      const t=this.clock, f=this.form, split=ease(f,.02,.46), unfold=ease(f,.17,.73),
        spread=ease(f,.3,.79), lift=ease(f,.54,.94), lock=Math.sin(Math.PI*ease(f,.81,1));
      this.kick=damp(this.kick,0,21,dt);
      this.discharge=damp(this.discharge,0,8,dt);
      this.cast=damp(this.cast,0,8,dt);
      this.flinch=damp(this.flinch,0,5.5,dt);
      this.sway=damp(this.sway,this.impulse,16,dt);
      this.impulse=damp(this.impulse,0,6,dt);
      const lunge=this.strike, drive=this.wind, strain=this.charge, stagger=this.flinch;
      // Positive yaw pulls the +X shoulder away from the player (+Z).
      // Brace the hips, keep the visor on target and drive through the hit.
      const idle=Math.sin(t*2.3), firingSide=sides[this.hand].s, coil=this.coil;
      const twist=firingSide*(.67*coil-.39*lunge);
      const attack=Math.max(lunge,this.windup);
      body.rotation.set(this.pitch*(1-unfold)+.045*Math.cos(t)*unfold+lift*(.085+.14*drive-.15*strain)
        +.14*this.thrust-.21*coil+.15*lunge-.27*stagger-.045*this.kick-.16*this.death,
        .09*Math.sin(t)*unfold+this.sway+twist+this.yaw*(1-unfold),
        this.lean+.1*firingSide*coil+.055*idle*lift+.31*this.sway,'YXZ');
      body.position.y=.29*idle-.48*lock+lift*(strain*.63-.47*lunge-.42*stagger);
      body.position.z=lift*(1.65*lunge-1.18*coil-.52*strain-.42*stagger-.095*this.kick-.94*this.discharge);
      // Roll around the jet spine, not the hip pivot of the folded mech.
      body.position.x=0;
      if(split<1) {
        rollPivot.set(0,3.15,0).applyQuaternion(body.quaternion);
        rollPivot.y-=3.15;
        body.position.addScaledVector(rollPivot,split-1);
      }
      hull.position.z=-.14*this.kick;
      cage.rotation.z-=dt*(1.5+strain*5+this.loss*4);
      head.position.y=2.67+lift*3.29;
      head.rotation.y=.13*Math.sin(t*1.5)-.67*twist-this.sway*.6;
      head.rotation.x=.13*(1-strain)+stagger*.23+.15*this.death;
      head.rotation.z=-this.lean*.42;
      waist.rotation.y=-.63*twist;
      waist.position.y=lerp(4.19,.99,unfold);
      waist.scale.y=1+.12*lift;
      hull.scale.y=1.07+.14*lift;
      waist.position.z=-1.42*(1-unfold);
      spine.rotation.x=split*1.46;
      spine.position.set(0,3.15-split,-4.2*split);
      spine.scale.set(1-.48*split,1-.4*split,1-.55*split);
      hull.visible=head.visible=waist.visible=split>.015;
      hull.scale.x=1.12*split;
      hull.scale.y*=split;
      head.scale.setScalar(.92*split);
      waist.scale.x=split;
      waist.scale.y*=split;
      shutters.forEach((g,i)=>{
        g.position.x=(i?1:-1)*1.14*this.open;
        g.visible=split>.17;
      });
      core.rotation.z+=dt*(1.8+this.charge*3);
      orb.material.uniforms.time.value=t+strain*2;
      orb.material.uniforms.charge.value=strain+this.kick*.43;
      orb.material.uniforms.heat.value=this.loss;
      orb.scale.setScalar(.84+.23*this.open+.27*strain+.06*this.kick);
      plasma.emissiveIntensity=2+this.open*2+strain*6+.6*Math.sin(6*t)+this.kick*5;
      if (this.loss>.55) plasma.emissive.setRGB(1,.12+.12*Math.sin(t*28),.025);
      this.hurt=Math.max(0,this.hurt-dt*5);
      red.emissive.setRGB(this.hurt*.53,this.hurt*.08,.015);
      for(const a of sides){
        const {s}=a;
        const active=this.hand===sides.indexOf(a), punch=active?lunge:0;
        const cocked=active?attack:0, guard=active?0:coil;
        a.knuckle.emissiveIntensity=1.5+(active?coil*3.5+punch*3.7:0);
        a.driver.rotation.z+=dt*s*(.74+cocked*8+this.surge*16);
        a.driver.position.y=-1.23-.29*punch;
        for(let i=0;i<4;i++){
          const grip=ease(cocked,.075*i,.68+.075*i);
          a.fingers[i].rotation.x=lerp(-.21,.4,grip);
          a.fingers[i].position.x=(i-1.5)*lerp(.451,.411,grip);
        }
        a.knuckle.emissive.setRGB(.04+cocked*.96,.56-.3*cocked,.98-.97*cocked);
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
          a.wing.rotation.set(.02+.72*split,s*.06*spread,
            s*(.018+.76*spread-.42*drive*lift+.18*drive*(1-split)+.025*swing),'ZYX');
          a.wing.scale.x=1-.24*spread;
        }
        if(a.rail.parent===body) {
          a.rail.position.set(s*(4.63-2.6*split),3.16-.53*split,-1.62-.2*split);
          a.rail.rotation.set(-1.19*split,s*.24*split,-s*(.98*split+.1*brace),'ZYX');
          a.gun.position.z=.17+1.38*brace-.91*this.volley;
          a.gun.scale.setScalar(.72+.28*brace);
          a.coil.emissiveIntensity=1+brace*6+this.volley*8;
        }
        a.arm.visible=split>.015;
        a.arm.scale.x=a.arm.scale.z=split;
        a.pod.position.set(s*(3.1+.46*spread),2.61+1.69*spread+.16*lift*swing,
          1.67-1.79*spread-.19*a.kick+.5*drive);
        a.pod.rotation.y=s*.43*spread*(1-this.wind);
        a.fan.rotation.z+=s*dt*(4.3+drive*26)*(1-a.loss*.65);
        a.intake.emissive.setRGB(1-drive,.16+.61*drive,.018+.98*drive);
        a.intake.emissiveIntensity=2.4+drive*6;
        a.fan.position.z=1.55+drive*.33;
        a.fan.scale.setScalar(1+.13*drive);
        a.fan.rotation.y=a.loss*.19*Math.sin(t*19);
        a.backup.emissiveIntensity=(4+drive*6)*split;
        a.backup.color.setRGB(.01,.04+.55*split,.08+.92*split);
        a.impeller.rotation.z+=dt*(2+this.wind*21)*s*split; a.exhaust.visible=a.ok.visible;
        a.exhaust.scale.y=.96+.13*Math.sin(t*41);
        a.arm.rotation.set(lerp(Math.PI/2,-.16-.56*strain-.61*guard+.15*swing+.22*drive-.52*this.cast,unfold),
          -.28*twist,s*(.2+.26*spread+.34*strain+.33*drive+.15*stagger+.055*swing+1.48*this.surge-.87*this.cast),'YXZ');
        a.arm.position.set(s*(3.12+.27*spread),2.49+.88*spread+.13*swing*lift+cocked*1.26+.48*guard,.6*guard-.86*coil*Number(active)-.25*a.kick);
        a.arm.scale.y=(1+.15*lift)*split;
        a.hand.rotation.y=s*(.45+.19*swing)*(1-cocked);
        a.hand.rotation.x=-.35*strain+.16*drive;
        a.elbow.rotation.x=unfold*(-.44+.09*Math.sin(t*1.8+s)-.42*strain-.9*guard)*(1-cocked);
        let reach=.36;
        if(cocked>.0001) {
          // Retract above the shoulder, then aim down the actual shoulder-
          // to-jet line in body space, including the pilot's lateral movement.
          body.worldToLocal(destination.copy(this.target)).sub(a.arm.position);
          const full=destination.length()/a.arm.scale.y-6.38;
          destination.normalize();
          const arc=(1-punch)**2;
          destination.x+=s*.46*arc;
          destination.y+=.87*arc;
          aimArm.setFromUnitVectors(down,destination.normalize());
          a.arm.quaternion.slerp(aimArm,cocked);
          reach=lerp(.36,Math.max(.36,full),punch*punch);
        }
        a.piston.scale.y=reach; a.piston.position.y=-2-.5*reach;
        a.hand.position.y=-2-reach;
        a.thigh.rotation.set(lerp(1.57,-.27+.24*s+.17*swing+.2*drive,unfold),s*.13*unfold,s*(.32+.17*strain)*unfold,'ZXY');
        a.shin.rotation.x=(.59-.21*s-.17*swing+.23*stagger+.39*coil)*unfold;
        a.boot.rotation.x=(-.32+.13*swing)*unfold;
        a.jet.rotation.x=Math.PI+this.thrust*.85;
        a.jet.scale.y=(1+.62*Math.abs(this.thrust)+.23*Math.sin(37*t+s)+lock*.68+drive*.84+strain*.61+.72*coil)*Math.max(0,1-this.death);
        // Anchor the base of each cone to the boot as thrust vectors.
        const plume=1.43*a.jet.scale.y;
        a.jet.position.y=-.29+plume*Math.cos(a.jet.rotation.x);
        a.jet.position.z=plume*Math.sin(a.jet.rotation.x);
      }
    }
  };
  rig.update(0);
  quiet(root);
  return rig;
}
