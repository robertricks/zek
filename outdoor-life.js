import {THREE, TAU, onUpdate} from './core.js';
import {grp, M, mat, glow, plane, tex} from './models.js';
import {parts} from './model-detail.js';

const halfPi=Math.PI/2;
function randomSource(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// A faint, uneven star lane. Keep it behind the globe and well away
// from the title lettering. The large stars brighten independently.
export function deepSky(scene){
  const random=randomSource(221), positions=[], colors=[], sparkle=[];
  const color=new THREE.Color();
  for(let i=0;i<2700;i++){
    const x=random()*680-340, spread=random()+random()+random()-1.5;
    const y=x*.54+spread*69+29+13*Math.sin(x*.048);
    positions.push(x,y,-387);
    color.set([0xa6c2fe,0xfad3a3,0xcae0ff][i%3]).multiplyScalar(.05+.69*random()**4);
    colors.push(color.r,color.g,color.b);
    if(i%49===0)sparkle.push(x,y,-386);
  }
  const points=(pos,m)=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    const stars=new THREE.Points(g,m);
    if(m.map)stars.name='Twinkling stars';
    scene.add(stars);
    return g;
  };
  const base=points(positions,new THREE.PointsMaterial({vertexColors:true,transparent:true,opacity:.73,
    size:1.13,sizeAttenuation:false,depthWrite:false,blending:THREE.AdditiveBlending}));
  base.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const map=tex(32,32,c=>{
    const halo=c.createRadialGradient(16,16,0,16,16,16);
    halo.addColorStop(0,'white');halo.addColorStop(.21,'#bbdaff99');halo.addColorStop(1,'#608cfa00');
    c.fillStyle=halo;c.fillRect(0,0,32,32);
  });
  const stars=points(sparkle,new THREE.PointsMaterial({vertexColors:true,map,transparent:true,depthWrite:false,
    size:5.5,sizeAttenuation:false,blending:THREE.AdditiveBlending}));
  const brightness=new THREE.BufferAttribute(new Float32Array(sparkle.length),3);
  stars.setAttribute('color',brightness);
  onUpdate((dt,t)=>{
    for(let j=0;j<brightness.count;j++){
      const f=.22+1.48*(.5+.5*Math.sin(t*(1.6+.12*(j%6))+j*11))**4;
      brightness.setXYZ(j,f,f,f);
    }
    brightness.needsUpdate=true;
  });
}

// All birds use one unlit mesh. Fold each pair of wings about the spine,
// with a delay at the tips and short glides between bursts of flapping.
export function flock(scene,x,y,z,range,speed,size){
  const birds=8, data=new Float32Array(birds*4*9);
  const geo=new THREE.BufferGeometry(), pos=new THREE.BufferAttribute(data,3);
  geo.setAttribute('position',pos.setUsage(THREE.DynamicDrawUsage));
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x403933,side:THREE.DoubleSide}));
  mesh.name='Gliding flock';
  mesh.scale.setScalar(size);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),13);
  scene.add(mesh);
  let elapsed=0;
  onUpdate(dt=>{
    elapsed+=dt;
    const a=elapsed*speed;
    mesh.position.set(x+range*Math.sin(a),y+1.22*Math.sin(2*a),z+range*.32*Math.cos(a));
    mesh.rotation.y=Math.atan2(Math.cos(a),-.32*Math.sin(a));
    mesh.rotation.z=-.24*Math.sin(a);
    for(let i=0;i<birds;i++){
      const f=elapsed*11+i*3.84, phase=.52+.48*Math.cos(elapsed*1.82+i*.76);
      const h=.056+.195*Math.sin(f)*phase,tip=.175+.38*Math.sin(f-.68)*phase;
      const X=(i%2?1:-1)*i*.745,Y=Math.sin(i*8.8+elapsed*2)*.31,Z=-i*.89;
      for(const k of [-1,1]){
        const j=i*12+(k===1?6:0);
        pos.setXYZ(j,X,Y,Z+.18);
        pos.setXYZ(j+1,X+k*.413,Y+h,Z+.1);
        pos.setXYZ(j+2,X,Y,Z-.38);
        pos.setXYZ(j+3,X+k*.413,Y+h,Z+.1);
        pos.setXYZ(j+4,X+k*.899,Y+tip,Z-.186);
        pos.setXYZ(j+5,X,Y,Z-.38);
      }
    }
    pos.needsUpdate=true;
  });
}

export function poolside(s,pool){
  grounds(s);
  const p=parts(), teak=0xa06539;
  // Slatted loungers and folding parasols on the far side of the pool.
  for(const x of [17.9,20,22.1,24.2]){
    for(const k of [-1,1]){
      p.box(teak,.072,.092,2.19,x+k*.442,.311,8.963);
      for(const z of [8.137,9.64])p.box(teak,.079,.351,.072,x+k*.44,.184,z);
    }
    for(let j=0;j<10;j++)p.box(0xffe6ba,.823,.095,.127,x,.37,8.755+j*.139);
    p.box(0xf1e6c8,.874,.142,.956,x,.676,8.348,.655);
    p.box(0x6b9e97,.872,.16,.336,x,.891,8.074,.655);
  }
  for(const x of [18.99,23.17]){
    p.drum(teak,.045,.056,2.32,9,x,1.16,8.228);
    p.drum(0x236959,.178,1.267,.574,10,x,2.231,8.228);
    p.drum(0xffe5b9,1.251,1.273,.144,10,x,1.899,8.228);
    p.drum(0xaf7848,.061,.103,.164,10,x,2.568,8.228);
  }
  for(const dx of [-.323,.323])p.line(0xdce5ed,.04,[[23+dx,.31,15.788],[23+dx,.88,15.757],
    [23+dx,.911,15.284],[23+dx,.269,15.213]],15);
  for(const y of [.395,.628])p.box(0xc0c3c6,.654,.045,.112,23,y,15.212);
  p.mount(s,'Sun terrace').castShadow=true;
  const float=parts();
  float.ring(0xdf532a,.423,.129,36,0,0,0,halfPi);
  for(let i=0;i<4;i++){
    const a=TAU*i/4;
    float.drum(0xffead0,.13,.13,.166,14,.424*Math.cos(a),0,.424*Math.sin(a),-Math.cos(a)*halfPi,0,-Math.sin(a)*halfPi);
  }
  const buoy=float.mount(s,'Pool float',0,.36);
  const ripples=tex(256,256,c=>{
    const rand=randomSource(138);
    c.fillStyle='#98cbea';c.fillRect(0,0,256,256);
    for(let i=0;i<700;i++){
      const x=rand()*256,y=rand()*256;
      c.strokeStyle=i%3?'#407bc828':'#ffffff77';
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+6,y+rand()*6-3,x+14,y+1);c.stroke();
    }
  },{repeat:[5,3]});
  const water=plane(8.8,4.8,mat(0x50bbea,{map:ripples,bumpMap:ripples,bumpScale:.036,roughness:.16}),pool.position.x,.374,pool.position.z,s);
  water.rotation.x=-halfPi;water.castShadow=false;
  onUpdate((dt,t)=>{
    buoy.position.set(19+Math.sin(t*.94)*.35,.449+.029*Math.sin(t*3.5),13+.38*Math.cos(t*.53));
    buoy.rotation.set(.066*Math.sin(t*2.8),t*.17,.044*Math.cos(t*3));
    ripples.offset.set(.038*t,.061*t);
  });
  flock(s,-6,9.3,7,21,.42,.87);
}

export function tavernStreet(s){
  const p=parts();
  // Bottles and passing patrons seen in silhouette through the lit windows.
  const visitors=[];
  for(const x of [-6,0]){
    p.box(0x69371b,2.158,.119,.033,x,1.365,-7.19);
    for(let j=0;j<9;j++){
      const h=.13+.061*Math.sin(j*4)**2;
      p.drum(j%2?0x79552a:0x665332,.038,.046,h,8,x-.9+j*.224,1.415+h*.5,-7.19);
      p.drum(0x704327,.019,.027,.091,8,x-.9+j*.224,1.431+h,-7.19);
    }
    for(const k of [-1,1]){
      const person=parts();
      person.drum(0x794d30,.13,.236,.233,12,0,.115,0);
      person.drum(0x794d30,.131,.12,.21,14,0,.331,0);
      person.drum(0x69422b,.091,.137,.074,14,0,.457,0);
      const silhouette=person.mount(s,'Tavern patrons');
      silhouette.position.set(x+k*.509,1.467,-7.196);
      silhouette.scale.z=.081;
      visitors.push(silhouette);
    }
    p.box(0x34241f,2.521,.216,.192,x,1.025,-7.121);
    for(let i=0;i<13;i++){
      const dx=x-1.09+i*.181;
      p.drum(0x355435,.126,.052,.164,6,dx,1.17,-7.09);
      p.drum(i%2?0xf59967:0xffda94,.069,.061,.082,6,dx,1.269+.047*Math.sin(i*3),-7.086);
    }
  }
  p.box(0x462c21,.26,1.69,.16,1.88,3.46,-7.117);
  p.box(0x302622,.096,.093,1.44,1.88,4.112,-6.486);
  p.mount(s,'Window boxes and backbar');
  const open=tex(384,174,(c,w,h)=>{
    c.fillStyle='#19151d';c.fillRect(0,0,w,h);
    c.lineWidth=6;c.strokeStyle='#78ccdf';c.strokeRect(11,11,w-22,h-22);
    c.font='94px Bungee';c.textAlign='center';c.fillStyle='#ff8b61';c.fillText('OPEN',192,119);
  });
  const placard=plane(.72,.325,new THREE.MeshBasicMaterial({map:open}),-3,1.695,-7.07,s);
  placard.castShadow=false;
  placard.rotation.z=.055;
  const wire=parts();
  wire.line(0x543522,.009,[[-3.29,1.826,-7.09],[-3,2.195,-7.091],[-2.71,1.858,-7.09]],8);
  for(const k of [-1,1]){
    wire.box(0x72412d,.536,.662,.054,-3+k*.328,.598,-7.051);
    wire.box(0x542c22,.463,.61,.046,-3+k*.328,.598,-7.023);
  }
  wire.mount(s,'Door mouldings and placard chain');
  const sign=grp(1.88,4.095,-6.389,s);
  const frame=parts();
  for(const k of [-1,1])frame.line(0x4e3923,.021,[[0,0,k*.301],[0,-.38,k*.301]],3);
  frame.drum(0x331f18,.572,.572,.096,30,0,-.816,0,0,0,halfPi);
  for(const k of [-1,1]){
    frame.ring(0xd79b4b,.493,.028,32,k*.06,-.816,0,0,halfPi);
    for(const r of [.106,.24])frame.ring(0xe7bd76,r,.019,23,k*.067,-.816,0,0,halfPi);
    frame.drum(0xad392d,.068,.068,.012,12,k*.065,-.816,0,0,0,halfPi);
    frame.box(0xe7bd76,.021,.635,.028,k*.067,-.816,0);
    frame.box(0xe7bd76,.021,.028,.635,k*.067,-.816,0);
  }
  frame.mount(sign,'Hanging dartboard sign');
  onUpdate((dt,t)=>{
    sign.rotation.z=.123*Math.sin(3*t)+.035*Math.sin(4.36*t);
    for(let i=0;i<visitors.length;i++)visitors[i].rotation.z=.123*Math.cos(t*(1.52+.31*i)+4*i);
  });
}

export function watchtowers(s,props){
  const towers=props.filter(q=>q.kind==='tower');
  const canvas=tex(128,64,(c,w,h)=>{
    c.fillStyle='#c38d4c';c.fillRect(0,0,w,h);
    c.fillStyle='#f7da96';c.fillRect(12,0,7,h);c.fillRect(27,0,4,h);
    c.fillRect(0,0,w,3);c.fillRect(0,h-3,w,3);
  });
  const fabric=mat(0xffffff,{map:canvas,side:THREE.DoubleSide,roughness:.96});
  const flags=[];
  for(const {o} of towers){
    const p=parts();
    p.drum(0x6e4526,.046,.061,2.54,9,0,7.72,0);
    for(const dx of [-.36,.36])p.box(0x8f5c38,.066,4.81,.071,dx,2.366,1.312,.114);
    for(let i=0;i<12;i++)p.box(0xb78444,.86,.066,.086,0,.25+i*.376,1.063+i*.043);
    p.mount(o,'Watchtower ladder and mast');
    const mesh=M(new THREE.PlaneGeometry(2.12,.808,12,3),fabric,0,8.427,0,o);
    mesh.geometry.translate(1.06,0,0);
    mesh.castShadow=false;
    flags.push(mesh);
  }
  onUpdate((dt,t)=>{
    for(let i=0;i<towers.length;i++){
      const flag=flags[i];
      if(!towers[i].up)continue;
      const {position,uv}=flag.geometry.attributes;
      const a=t*5+i;
      flag.rotation.y=-towers[i].o.rotation.y+.18*Math.sin(a*.37);
      for(let j=0;j<position.count;j++){
        const u=uv.getX(j),v=uv.getY(j), phase=9*u-a+.54*v;
        position.setXYZ(j,2.04*u,(v-.5)*.808-u*.114+.053*u*Math.sin(phase),u*(.288*Math.sin(phase)+.081*Math.sin(1.97*phase)));
      }
      position.needsUpdate=true;
      flag.geometry.computeVertexNormals();
    }
  });
  flock(s,0,15.3,112,48,.17,1.16);
}

// Put these on the individual tower roofs before the skyline is batched.
export function rooftops(s,skyline){
  const p=parts(),lights=parts(),steel=0x556575, zinc=0xadbcc3;
  for(const [i,block] of skyline.children.entries()){
    const {x,z}=block.position;
    const {width:w,depth:d,height}=block.geometry.parameters;
    const y=height-19;
    p.box(zinc,w+.22,.24,d+.22,x,y,z);
    for(const k of [-1,1]){
      p.box(steel,w,.33,.12,x,y+.26,z+k*(d/2-.06));
      p.box(steel,.12,.33,d-.24,x+k*(w/2-.06),y+.26,z);
    }
    p.box(steel,2.7,1.18,2.1,x-.61,y+.64,z+.45);
    p.box(zinc,2.86,.14,2.22,x-.61,y+1.29,z+.45);
    for(let j=0;j<4;j++)p.box(0x2f3c48,2.19,.081,.084,x-.61,y+.45+j*.18,z+1.52);
    if(i%3===0){
      const a=x+1.24,b=z-1.07;
      p.drum(steel,.031,.119,5,6,a,y+2.54,b);
      for(let j=0;j<3;j++)p.box(steel,2.3-j*.54,.07,.081,a,y+2.96+j*.68,b);
      lights.drum(0xff5834,.103,.129,.22,7,a,y+5.1,b);
    }else if(i%3===1){
      p.drum(steel,.68,.99,1.68,9,x+1.18,y+.88,z-1);
      p.drum(0xa3846c,1.1,1.1,1.86,12,x+1.18,y+2.5,z-1);
      for(const h of [1.66,2.52,3.31])p.drum(steel,1.14,1.14,.089,12,x+1.18,y+h,z-1);
      p.drum(steel,.075,1.28,.77,12,x+1.18,y+3.78,z-1);
    }
  }
  p.mount(s,'City water tanks and mechanical rooms');
  const beacon=lights.mount(s,'Antenna lights').material;
  beacon.emissive.setHex(0xff3009);

  const jet=parts();
  jet.drum(0xf1f3f6,.57,.44,6,12,0,0,0,0,0,-halfPi);
  jet.drum(0xacc0ce,.18,.57,1.26,12,3.63,0,0,0,0,-halfPi);
  jet.drum(0xd3dce6,.44,.14,2.55,12,-4.275,.07,0,0,0,-1.62);
  jet.box(0x22688f,1.46,1.78,.19,-4.77,.86,0,0,0,.44);
  jet.box(0xe8edf1,1,.13,3.37,-4.36,.18,0);
  for(const k of [-1,1]){
    jet.box(0xb3c6cf,1.44,.17,4.43,-.4,-.19,k*2.19,0,-k*.4);
    jet.drum(0x285c83,.33,.28,1.48,9,.19,-.48,k*2.1,0,0,-halfPi);
  }
  jet.box(0x304354,5.2,.14,1.054,.1,.14,0);
  const plane=jet.mount(s,'Commuter flight');
  plane.scale.setScalar(.64);
  let time=0;
  onUpdate(dt=>{
    time+=dt;
    plane.position.set(-78+(time*4.2+83)%171,6.4+.8*Math.sin(time*.18),-74);
    plane.rotation.set(.15,-.18,.036*Math.cos(time*.18));
    beacon.emissiveIntensity=Math.pow(Math.max(0,Math.sin(time*4)),10)*2;
  });
}

// Each row is one storey. Inset blind slats and desk silhouettes vary
// from office to office without requiring a material per window.
export function officeWindows(){
  const roll=randomSource(92);
  return tex(1024,960,c=>{
    c.fillStyle='#1a2131';c.fillRect(0,0,1024,960);
    for(let i=0;i<240;i++){
      const x=i%16*64+4,y=Math.floor(i/16)*64+4;
      const tone=roll(),warm=tone<.66;
      const sky=c.createLinearGradient(0,y,0,y+56);
      sky.addColorStop(0,warm?'#ffe6a3':tone>.84?'#354158':'#8ba8cc');
      sky.addColorStop(1,warm?'#dc6934':'#283046');
      c.fillStyle=sky;c.fillRect(x,y,56,56);
      if(warm){
        c.fillStyle='#fff6d8';c.fillRect(x+9,y+3,38,2);
        c.fillStyle='#42202696';c.fillRect(x+32,y+19,15,11);
        c.fillRect(x+38,y+29,3,7);c.fillRect(x+18,y+35,38,4);
        c.fillRect(x+22,y+39,3,17);
        if(roll()>.4){
          c.fillStyle='#492630ac';c.fillRect(x+6,y+26,17,17);
          c.fillRect(x+14,y+40,3,16);c.fillRect(x+7,y+53,18,3);
        }
      }
      const n=roll()**2*9;
      c.fillStyle='#3627368f';
      for(let j=0;j<n;j++)c.fillRect(x,y+5*j,56,4);
      c.fillStyle='#211e2d';c.fillRect(x+11,y,2,56);
      c.fillStyle='#ffeec62b';c.fillRect(x,y,10,56);
    }
  });
}

export function headquarters(floors){
  const roof=parts(),metal=0x42404b,cap=0x94867c;
  for(const k of [-1,1]){
    roof.box(metal,3.6,1.42,3.4,k*3.73,1.6,-.8);
    roof.box(cap,3.86,.19,3.64,k*3.73,2.34,-.8);
    for(let j=0;j<5;j++)roof.box(cap,3.24,.075,.12,k*3.73,1.08+j*.24,.92);
    roof.drum(metal,.044,.123,4.14,8,k*5.2,4.45,-1.43);
  }
  roof.mount(floors.at(-1),'Roof plant and lightning rods');
  const entry=parts();
  entry.box(metal,5.42,1.39,.19,0,0,5.53);
  entry.box(cap,6.22,.173,1.52,0,.722,6.15);
  for(const k of [-1,1]){
    entry.box(metal,.12,1.55,.12,k*2.65,-.088,6.64);
    entry.box(0x936652,1.18,1.279,.1,k*.653,-.03,5.676);
    entry.box(0xf3c795,.041,.39,.09,k*.165,-.09,5.769);
  }
  entry.mount(floors[0],'Lobby canopy and doors');
}

// World-anchored markings stay aligned with the court, posts and paths
// throughout the high fly-in. The outer lawn fades into the grass plane.
function grounds(s){
  const lawn=tex(1536,1536,(c,w,h)=>{
    const roll=randomSource(88);
    c.translate(w/2,h/2-10*16);c.scale(16,16);
    c.fillStyle='#559244';c.fillRect(-48,-38,96,96);
    c.save();c.rotate(-.36);
    for(let i=-22;i<23;i++){
      c.fillStyle=i%2?'#699f4f':'#5f994d';c.fillRect(i*3.7,-85,3.71,170);
    }
    c.restore();
    for(let j=0;j<33000;j++){
      c.fillStyle=j%2?'#12340c13':'#d4ed8d18';
      c.fillRect(roll()*96-48,roll()*96-38,.22,.093);
    }
    c.beginPath();
    for(const side of [-1,1]){
      c.moveTo(side*2.6,34);c.lineTo(side*20,34);
      c.quadraticCurveTo(side*27,34,side*27,27);c.lineTo(side*27,0);
      c.quadraticCurveTo(side*27,-12,side*14,-12);c.lineTo(0,-12);
      c.moveTo(side*27,13);c.lineTo(side*(side<0?19.1:25),13);
    }
    c.moveTo(0,-12);c.lineTo(0,-4);
    for(const [width,color] of [[1.83,'#a69774'],[1.5,'#d1bc96']]){
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    c.save();c.translate(-16.9,26.9);c.rotate(halfPi);c.scale(.71,.71);c.translate(17.5,-18.5);
    c.fillStyle='#386e5d';c.fillRect(-25,5,15,27);
    c.fillStyle='#357a8a';c.fillRect(-22.95,6.65,10.9,23.7);
    c.strokeStyle='#edebd2';c.lineWidth=.12;
    c.strokeRect(-22.95,6.65,10.9,23.7);
    c.strokeRect(-21.6,6.65,8.2,23.7);
    c.strokeRect(-21.6,12.1,8.2,12.8);
    c.fillStyle='#edebd2';c.fillRect(-17.56,12.1,.12,12.8);
    c.restore();
    // Soft boundary for the four sides of the lawn.
    c.globalCompositeOperation='destination-in';
    for(const [x1,y1,x2,y2] of [[-48,0,48,0],[0,-38,0,58]]){
      const fade=c.createLinearGradient(x1,y1,x2,y2);
      fade.addColorStop(0,'#0000');fade.addColorStop(.17,'#000');
      fade.addColorStop(.83,'#000');fade.addColorStop(1,'#0000');
      c.fillStyle=fade;c.fillRect(-48,-38,96,96);
    }
  });
  const pad=plane(96,96,mat(0xffffff,{map:lawn,roughness:1,transparent:true,depthWrite:false}),0,.024,10,s);
  pad.rotation.x=-halfPi;pad.castShadow=false;
  const hedge=parts();
  for(const side of [-1,1]){
    for(let i=0;i<12;i++){
      const x=side*29,z=i*3.56-8;
      hedge.box(0x2b642e,1.35,1.16,3.59,x,.59,z);
      hedge.box(0x407a34,1.22,.27,3.55,x,1.237,z);
      if(i%3===0){
        hedge.drum(0x183e24,.58,1.23,3.05,9,x,1.78,z);
        hedge.drum(0x255b2b,.07,.64,2.18,9,x,4.28,z);
      }
    }
    for(const z of [2.89,22.76])hedge.box(0x407737,.94,.83,17.86,side*25.71,.415,z);
    hedge.box(0x2e6e2e,21.2,1.03,1.09,side*15,.52,36.52);
  }
  hedge.mount(s,'Cypress walk').castShadow=true;
  const posts=parts();
  for(const x of [-23.36,-11.64])posts.drum(0x252e32,.067,.082,1.13,8,x,.57,18.5);
  posts.box(0xe2e6d6,11.8,.071,.05,-17.5,1.04,18.5);
  for(let j=0;j<7;j++)posts.box(0x122723,11.7,.019,.022,-17.5,.18+j*.131,18.5);
  for(let i=0;i<85;i++)posts.box(0x122723,.018,.92,.022,-23.32+i*.138,.57,18.5);
  const net=posts.mount(s,'Court net');
  net.scale.set(.71,1,.71);
  net.rotation.y=-halfPi;
  net.position.set(-16.9+.71*18.5,0,26.9+.71*17.5);
}
