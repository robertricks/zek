// Close-up details used only in The Volvo. Grip coordinates are in metres,
// relative to the rotating steering wheel. +Z faces the driver.
import { THREE, TAU } from './core.js';
import { M, grp, mat, tex, tube, fuse, cyl, box, rbox, plane } from './models.js';

function knit() {
  const t=tex(512,512,c=>{
    c.scale(2,2);
    c.fillStyle='#989898';c.fillRect(0,0,256,256);
    c.lineCap='round';
    for(let y=-8;y<264;y+=8)for(let x=0;x<256;x+=8){
      for(const k of [-1,1]){
        const tone=Math.round((k<0?172:226)+14*Math.sin(x*4+y*8));
        c.strokeStyle='rgb('+tone+','+tone+','+tone+')';c.lineWidth=3.5;
        c.beginPath();c.moveTo(x+4,y+5);c.lineTo(x+4+k*2.5,y-1);c.stroke();
        c.strokeStyle='#ffffff99';c.lineWidth=.82;c.stroke();
        c.strokeStyle='#46464670';c.lineWidth=.49;
        for(let j=0;j<3;j++){
          const u=x+4+k*j*.74;
          c.beginPath();c.moveTo(u-1.4,y+5-2*j);c.lineTo(u+1.4,y+4-2*j);c.stroke();
        }
      }
    }
  },{repeat:[3,3]});
  t.colorSpace=THREE.NoColorSpace;
  return t;
}

export function tailor(z){
  const weave=knit();
  const cloth=new Set([0x23934f,0x1f8f4b,0x0f5e30]);
  z.root.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||!o.geometry.attributes.uv||m.map)return;
    if(cloth.has(m.color.getHex())){
      m.map=weave;m.bumpMap=weave;m.bumpScale=.0014;m.roughness=.81;
    }
  });
  const edging=mat(0x16482e,{roughness:.84}),thread=mat(0x62bf7d);
  const piping=grp(0,0,0,z.head);
  const points=[];
  for(let j=0;j<112;j++){
    const a=TAU*j/112,u=Math.sin(a);
    points.push([.385*Math.cos(a),.455*u,.323-.121*u*u]);
  }
  tube(points,.004,edging,piping,true,112);
  for(let j=0;j<112;j+=2)tube([points[j],points[j+1]],.0027,thread,piping,false,2);
  fuse(piping);
  for(const side of ['L','R']){
    z.joints['e'+side].scale.set(.69,1,.69);
    const sleeve=grp(0,-.154,0,z.joints['e'+side]);
    const cuff=mat(0x186a40,{map:weave,bumpMap:weave,bumpScale:.0015});
    cyl(.068,.068,.035,cuff,0,0,0,sleeve,40);
    for(let k=0;k<54;k++){
      const a=k*TAU/54;
      cyl(.0015,.0014,.032,cuff,.068*Math.cos(a),0,.068*Math.sin(a),sleeve,5);
    }
    for(const y of [-.016,-.011,.015])M(new THREE.TorusGeometry(.068,.0015,6,48),thread,0,y,0,sleeve).rotation.x=Math.PI/2;
    fuse(sleeve);
  }
}

// Build a single skin from a distance field in millimetres. Each cell that
// crosses the skin gets one vertex, shared by the quads around its edges.
function handGeometry(){
  const n=44,row=n*n,field=new Float32Array(n*row).fill(100),stride=[1,n,row];
  const mm=i=>3*i-57;
  function pad(x,y,z,a,b,c,blend){
    const limit=Math.max(a,b,c)+blend+4,scale=Math.min(a,b,c);
    for(let k=0;k<n;k++){
      if(Math.abs(mm(k)-z)>limit)continue;
      const dz=((mm(k)-z)/c)**2;
      for(let j=0;j<n;j++){
        if(Math.abs(mm(j)-y)>limit)continue;
        const yz=dz+((mm(j)-y)/b)**2;
        for(let i=0;i<n;i++){
          const p=i+n*j+row*k,d=scale*(Math.sqrt(yz+((mm(i)-x)/a)**2)-1);
          field[p]=Math.min(d,field[p])-Math.max(0,blend-Math.abs(field[p]-d))**2/(4*blend);
        }
      }
    }
  }
  pad(9,-6,31,24,39,16,6);
  pad(11,-13,45,26,30,20,10);
  for(let f=0;f<4;f++){
    const y=31-f*20,r=[9.7,10,9.5,8.6][f],dx=f===3?-3:0;
    pad(17+dx,y,25,15,r,14,6);
    pad(25+dx,y,10,10,r,16,4);
    pad(24+dx,y,-5,10,r,14,4);
    pad(13,y,-19,15,r,10,5);
    pad(-3,y,-24,14,r*.93,8,4);
    pad(-16+(f===3?4:0),y,-17,8,r*.88,10,4);
  }
  pad(-9,-3,33,16,24,14,10);
  pad(-19,10,27,12,18,13,7);
  pad(-22,25,19,11,17,11,6);
  pad(-20,37,11,10,13,10,5);
  const pos=[],index=[],color=[],cells=new Uint32Array(field.length);
  const corners=[0,1,n,n+1,row,row+1,row+n,row+n+1];
  for(let k=1;k<n-1;k++)for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
    const p=i+n*j+row*k;
    let mask=0;
    for(let t=0;t<8;t++)if(field[p+corners[t]]<0)mask|=1<<t;
    if(!mask||mask===255)continue;
    const v=[0,0,0];
    let count=0;
    for(let axis=0;axis<3;axis++)for(let t=0;t<8;t++){
      if(t&(1<<axis))continue;
      const a=field[p+corners[t]],b=field[p+corners[t]+stride[axis]];
      if((a<0)===(b<0))continue;
      for(let d=0;d<3;d++)v[d]+=(t>>d)&1;
      v[axis]+=a/(a-b);count++;
    }
    const id=cells[p]=pos.length/3;
    const x=mm(i+v[0]/count),y=mm(j+v[1]/count),z=mm(k+v[2]/count);
    pos.push(x*.001,y*.001,z*.001);
    const fold=.5-.5*Math.cos((y-11)*Math.PI/10);
    const warmth=Math.exp(-((x-23)**2+(z-24)**2)/390)*(1-.64*fold)
      +.68*Math.exp(-((x+21)**2+(y-24)**2+(z-26)**2)/135);
    const between=fold**3*Math.exp(-((x-29)**2+(z-14)**2)/320);
    const shade=Math.min(1,.78+.006*z)*(1-.27*between);
    color.push(shade,shade*(1-.22*warmth),shade*(1-.27*warmth));
    for(let d=0;d<3;d++){
      if((field[p]<0)===(field[p+stride[d]]<0))continue;
      const a=stride[(d+1)%3],b=stride[(d+2)%3],u=cells[p-a],w=cells[p-b],q=cells[p-a-b];
      if(field[p]<0)index.push(id,u,q,id,q,w);
      else index.push(id,w,q,id,q,u);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  const uv=[];
  for(let i=0;i<pos.length;i+=3)uv.push((pos[i]+pos[i+2]*.55)*22,(pos[i+1]+pos[i+2]*.27)*22);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

function grip(s,geometry,skin,nail,crease) {
  const hand=grp(),palm=grp(0,0,-.008,hand);
  palm.rotation.z=-s*.255;palm.scale.x=s;
  M(geometry,skin,0,0,0,palm);
  const thumb=M(new THREE.SphereGeometry(1,16,10),nail,-.021,.04,.0202,palm);
  thumb.scale.set(.0067,.008,.0017);thumb.rotation.x=-.42;
  for(let i=0;i<4;i++){
    const y=.031-i*.02,x=i===3?.0317:.0347;
    tube([[x-.001,y-.005,.011],[x,y,.009],[x-.001,y+.005,.011]],.00046,crease,palm,false,5);
  }
  fuse(palm);
  hand.traverse(o=>{o.castShadow=o.receiveShadow=false;});
  return hand;
}

export function steeringHands(z,car){
  tailor(z);
  // Fold the tip down inside the headliner when Zek is seated.
  z.peak.scale.y=.53;
  z.peak.position.y=.389;
  z.peak.rotation.z=.24;
  const geometry=handGeometry();
  const skin=mat(0xefbd94,{roughness:.59,vertexColors:true}),nail=mat(0xf3c3ad,{roughness:.38}),crease=mat(0xc58e71);
  const pores=tex(128,128,c=>{
    c.fillStyle='#989898';c.fillRect(0,0,128,128);
    let seed=79;
    for(let i=0;i<3600;i++){
      seed=Math.imul(1664525,seed)+1013904223|0;
      c.fillStyle=i%3?'#616161':'#bdbdbd';
      c.fillRect(seed>>>25,(seed>>>15)&127,1,1);
    }
  },{repeat:[1,1]});
  pores.colorSpace=THREE.NoColorSpace;
  skin.bumpMap=pores;skin.bumpScale=.00018;
  const grips=[];
  for(const side of ['L','R']){
    const joint=z['hand'+side],handle=car.grips[side];
    for(const o of joint.children)o.visible=false;
    const hand=grip(side==='L'?-1:1,geometry,skin,nail,crease);
    hand.name='Steering hand '+side;
    joint.add(hand);hand.matrixAutoUpdate=false;
    grips.push({joint,handle,hand});
  }
  // Preserve wrist IK for the sleeves and cancel its stretch on the fingers.
  return ()=>{
    for(const {joint,handle,hand} of grips){
      joint.updateWorldMatrix(true,false);
      hand.matrix.copy(joint.matrixWorld).invert().multiply(handle.matrixWorld);
      hand.matrixWorldNeedsUpdate=true;
    }
  };
}

function registration(shell,dark,chrome){
  // Shared embossed, retroreflective plate. The border and screw heads
  // catch highlights separately from the printed registration.
  const face=tex(1024,224,(c,w,h)=>{
    const fill=c.createLinearGradient(0,0,0,h);
    fill.addColorStop(0,'#adb2bd');fill.addColorStop(.22,'#f9faf9');fill.addColorStop(1,'#d3d7da');
    c.fillStyle=fill;c.fillRect(0,0,w,h);
    c.fillStyle='#113780';c.fillRect(0,0,93,h);
    c.fillStyle='#ffdb45';
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      c.beginPath();
      for(let n=0;n<10;n++){
        const r=n%2?2:4.5,t=n*TAU/10;
        c.lineTo(47+29*Math.sin(a)+r*Math.sin(t),54-29*Math.cos(a)-r*Math.cos(t));
      }
      c.fill();
    }
    c.textAlign='center';c.fillStyle='#fff';c.font='bold 74px Arial';c.fillText('S',47,190);
    c.strokeStyle='#111821';c.lineWidth=6;
    c.beginPath();c.roundRect(6,6,w-12,h-12,12);c.stroke();
    c.font='900 196px Arial';c.save();c.translate(0,180);c.scale(.87,1);
    [...'ZEK10T'].forEach((letter,i)=>{
      const x=(191+137*i+(i>2?39:0))/.87;
      c.fillStyle='#fff';c.fillText(letter,x,4);
      c.fillStyle='#868a91';c.fillText(letter,x,-3);
      c.fillStyle='#101620';c.fillText(letter,x,0);
    });
    c.restore();
  });
  const enamel=mat(0xffffff,{map:face,roughness:.37,metalness:.12,
    emissive:0xffffff,emissiveMap:face,emissiveIntensity:.18});
  for(const end of [-1,1]){
    const mount=grp(0,end>0?.505:.7,end>0?2.492:-2.478,shell);
    if(end<0)mount.rotation.y=Math.PI;
    rbox(.529,.129,.021,.009,dark,0,0,-.008,mount);
    rbox(.514,.116,.006,.002,chrome,0,0,.003,mount);
    plane(.507,.111,enamel,0,0,.0065,mount).castShadow=false;
    for(const k of [-1,1]){
      const x=.023+k*.214;
      cyl(.005,.005,.003,dark,x,0,.007,mount,12).rotation.x=Math.PI/2;
      cyl(.0038,.0038,.003,chrome,x,0,.008,mount,6).rotation.x=Math.PI/2;
    }
  }
}

function tailgate(shell,dark,chrome){
  // Raised letter faces, separate dark adhesive backing and rolled edges.
  const v=new THREE.Shape(),o=new THREE.Shape(),l=new THREE.Shape();
  v.moveTo(-.028,.024);v.lineTo(-.016,.024);v.lineTo(0,-.012);
  v.lineTo(.016,.024);v.lineTo(.028,.024);v.lineTo(.006,-.024);v.lineTo(-.006,-.024);v.closePath();
  o.absellipse(0,0,.027,.025,0,TAU,false);
  const bore=new THREE.Path();bore.absellipse(0,0,.015,.017,0,TAU,true);o.holes.push(bore);
  l.moveTo(-.019,.024);l.lineTo(-.007,.024);l.lineTo(-.007,-.015);
  l.lineTo(.022,-.015);l.lineTo(.022,-.024);l.lineTo(-.019,-.024);l.closePath();
  const letters=grp(0,.957,-2.461,shell);letters.rotation.y=Math.PI;
  const satin=mat(0xdce3ec,{roughness:.24,metalness:.59,envMap:chrome.envMap,emissive:0x191b20});
  for(const [i,s] of [v,o,l,v,o].entries()){
    const geo=new THREE.ExtrudeGeometry(s,{depth:.003,bevelThickness:.0014,
      bevelSize:.0011,bevelSegments:2,curveSegments:12});
    const x=(i-2)*.118;
    M(geo,dark,x,-.001,.001,letters).scale.set(1.06,1.06,1);
    M(geo,satin,x,0,.005,letters);
  }
  // The hatch release sits in shadow above the plate.
  rbox(.568,.012,.021,.005,dark,0,.78,-2.473,shell);
  for(const side of [-1,1]){
    box(.056,.005,.016,satin,side*.159,.774,-2.477,shell);
    cyl(.013,.013,.004,dark,.31*side,.56,-2.467,shell,18).rotation.x=Math.PI/2;
  }
}

// The body pitches and rolls about its origin, but the four wheel
// carriers and their contact shadow follow the road's horizontal plane.
function suspension(car){
  const up=new THREE.Vector3(0,1,0);
  const level=new THREE.Quaternion(),heading=new THREE.Quaternion();
  const mounts=car.wheels.map(w=>({hub:w.parent,rest:w.parent.position.clone()}));
  const shadow=car.groundShadow,flat=shadow.quaternion.clone(),rest=shadow.position.clone();
  let steer=0;
  const turn=car.steer;
  car.steer=angle=>{turn(angle);steer=angle;};
  car.roll=distance=>{
    level.copy(car.quaternion).invert().multiply(heading.setFromAxisAngle(up,car.rotation.y));
    for(const {hub,rest} of mounts){
      hub.position.copy(rest).applyQuaternion(level);
      hub.quaternion.copy(level);
      if(rest.z>0)hub.rotateY(steer);
    }
    for(const wheel of car.wheels)wheel.rotation.x+=distance/.385;
    shadow.position.copy(rest).applyQuaternion(level);
    shadow.quaternion.copy(level).multiply(flat);
  };
}

function brakeLights(car){
  const brake={value:0};
  car.tails.onBeforeCompile=shader=>{
    shader.uniforms.stopLevel=brake;
    shader.fragmentShader='uniform float stopLevel;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
      vec3 lens=texture2D(emissiveMap,vEmissiveMapUv).rgb;
      float cells=smoothstep(.07,.84,lens.b);
      totalEmissiveRadiance*=vec3(lens.r,lens.g*.65,lens.r*.009);
      totalEmissiveRadiance+=vec3(4.4,.027,.012)*cells*stopLevel;
    `);
  };
  car.setBrake=value=>{
    brake.value=value;
    car.stopLamp.emissiveIntensity=.085+value*5.2;
    car.tails.emissiveIntensity=1.42+value*1.65;
  };
}

export function exterior(car,street=false){
  const chrome=mat(0xa4aeb9,{metalness:.86,roughness:.18,envMap:car.paint.envMap});
  const dark=mat(0x0c1015,{metalness:.32,roughness:.4});
  const shell=grp(0,0,0,car);
  registration(shell,dark,chrome);
  tailgate(shell,dark,chrome);
  brakeLights(car);
  for(const k of [-1,1]){
    // Machined valve stems, wheel centres and lug nuts.
    for(const wheel of car.wheels.filter(w=>Math.sign(w.parent.position.x)===k)){
      const hub=grp(k*.123,0,0,wheel);
      hub.rotation.y=k*Math.PI/2;
      cyl(.059,.059,.009,chrome,0,0,0,hub,32).rotation.x=Math.PI/2;
      cyl(.051,.051,.008,dark,0,0,.005,hub,32).rotation.x=Math.PI/2;
      M(new THREE.TorusGeometry(.033,.003,6,32),chrome,0,0,.01,hub);
      box(.079,.006,.004,chrome,0,0,.012,hub).rotation.z=.72;
      for(let i=0;i<5;i++){
        const angle=i*TAU/5;
        const y=.072*Math.cos(angle),x=.072*Math.sin(angle);
        cyl(.016,.016,.015,dark,x,y,-.031,hub,18).rotation.x=Math.PI/2;
        cyl(.0108,.0116,.012,chrome,x,y,-.019,hub,6).rotation.x=Math.PI/2;
        cyl(.0058,.0058,.001,dark,x,y,-.0128,hub,6).rotation.x=Math.PI/2;
      }
      cyl(.004,.005,.023,dark,0,.266,-.012,hub,8).rotation.x=.52;
      fuse(hub);
    }
  }
  fuse(shell);
  if(!street)return;
  suspension(car);
  // Tyres already occlude the spokes, nuts, discs and calipers in the
  // low sun. Keep their full geometry for the colour pass only.
  for(const wheel of car.wheels)wheel.parent.traverse(o=>{
    if(o.isMesh)o.castShadow=o.name==='Tyre';
  });
  shell.traverse(o=>{o.castShadow=false;});
  // Sparse rain beads on the clear coat. Object-space mapping keeps them
  // attached to the body in the rolling side shot.
  const drops=tex(512,512,c=>{
    c.fillStyle='#8080ff';c.fillRect(0,0,512,512);
    let state=17;
    const rng=()=> (state=Math.imul(1664525,state)+1013904223>>>0)/4294967296;
    for(let i=0;i<1170;i++){
      const x=rng()*512,y=rng()*512,r=.8+rng()**5*3.3;
      const grad=c.createRadialGradient(x-r*.35,y-r*.4,0,x,y,r);
      grad.addColorStop(0,'#d6ebc9');grad.addColorStop(.49,'#7782ff');
      grad.addColorStop(.84,'#4743bb');grad.addColorStop(1,'#8080ff');
      c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
    }
  },{repeat:[1,1]});
  drops.colorSpace=THREE.NoColorSpace;
  const materials=new Set();
  car.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshPhysicalMaterial||materials.has(m)||m.color.getHex()!==car.paint.color.getHex())return;
    materials.add(m);
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-wet';
    m.onBeforeCompile=function(shader,r){
      compile.call(this,shader,r);
      shader.uniforms.drops={value:drops};
      shader.vertexShader='varying vec3 coatP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoatP=position;');
      shader.fragmentShader='varying vec3 coatP;uniform sampler2D drops;\n'+shader.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>',`
        #include <clearcoat_normal_fragment_maps>
        vec2 bead=texture2D(drops,vec2(coatP.z+.7*coatP.x,coatP.y+.61*coatP.x)*1.74).rg-.502;
        clearcoatNormal=normalize(clearcoatNormal+vec3(bead*.79,0.));
      `);
    };
  });
  return drops;
}
