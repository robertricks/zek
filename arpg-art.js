// The audit chamber. All meshes, including inactive effects, belong to the scene
// so the engine disposes them together on a chapter change.
import { THREE, TAU, V, rand, FX } from './core.js';
import { turbulence, animateSurface, sparks } from './arpg-embers.js';
import { tex, lamp } from './models.js';
import { haloMap } from './arpg-stage.js';

// Keep spell artwork inside the exact hit shapes. White masks are tinted by
// each emitter, so recolouring a pooled cast never creates another texture.
function ashMap(){
  // Uneven charcoal footprint left under a fire front.
  const n=512,ash=new ImageData(n,n);
  let seed=2934;
  const field=Float32Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const mix=(a,b,f)=>a+(b-a)*f;
  function noise(x,y){
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    const at=(i,j)=>field[(i&255)+256*(j&255)];
    return mix(mix(at(u,v),at(u+1,v),a),mix(at(u,v+1),at(u+1,v+1),a),b);
  }
  for(let i=0;i<n*n;i++){
    const x=(i%n)/256-1,y=Math.floor(i/n)/256-1,r=Math.hypot(x,y);
    if(r>1)continue;
    const u=x*12+noise(x*9,y*9),v=y*12+noise(x*7,y*7);
    const f=noise(u,v)*.43+noise(u*2,v*2)*.31+noise(u*5,v*5)*.18+noise(u*12,v*12)*.08;
    const k=i*4;
    ash.data[k]=22+38*f;
    ash.data[k+1]=12+22*f;
    ash.data[k+2]=13+13*f;
    ash.data[k+3]=255*Math.max(0,Math.min(1,8*(.83-r)+f*3-1))*(.48+f*.7);
  }
  return tex(n,n,c=>c.putImageData(ash,0,0));
}
function masks(){
  const polar=draw=>tex(512,512,c=>{
    c.translate(256,256);c.strokeStyle=c.fillStyle='white';
    const ring=(r,w)=>{c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();};
    const repeat=(n,d)=>{c.save();for(let i=0;i<n;i++){d(i);c.rotate(TAU/n);}c.restore();};
    draw(c,ring,repeat);
  });
  const seal=polar((c,ring,repeat)=>{
    c.shadowColor='white';c.shadowBlur=8;
    ring(249,3);ring(219,2);ring(176,3);
    repeat(12,()=>{
      c.lineWidth=3;c.stroke(new Path2D('M0 -209L-34 -145 0 -117 34 -145Z'));
      c.fill(new Path2D('M0 -184L-7 -154 0 -117 7 -154Z'));
      c.fill(new Path2D('M0 -254L-9 -234 0 -213 9 -234Z'));
    });
    repeat(72,i=>{if(i%6)c.fillRect(-1,-242,3,i%3?8:18);});
  });
  const nova=polar(c=>{
    // Intersecting ice fractures, beginning at the point of impact.
    let seed=7331;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.shadowColor='#9ce6ff';c.shadowBlur=5;
    for(let i=0;i<106;i++){
      c.rotate(TAU*.38197);
      let x=0,y=-random()*77;
      c.beginPath();c.moveTo(x,y);
      while(y>-212){
        x+=random()*20-10;y-=9+random()*28;
        c.lineTo(x,y);
        if(random()>.61){
          c.lineTo(x+24,y-12);c.lineTo(x+35,y-12-random()*18);c.moveTo(x,y);
        }
      }
      c.globalAlpha=.18+random()*.82;c.lineWidth=.4+random()*1.6;c.stroke();
    }
  });
  const flare=haloMap();
  const spear=tex(128,512,c=>{
    c.shadowBlur=14;c.shadowColor='white';c.lineJoin='round';
    const p=new Path2D('M64 511L52 446 54 389 5 333 45 349 64 99 83 349 123 333 74 389 76 446Z');
    c.strokeStyle='white';c.lineWidth=5;c.stroke(p);
    c.fillStyle='#ffffff6a';c.fill(p);
    c.fillStyle='white';c.fill(new Path2D('M64 509L59 387 64 3 69 387Z'));
  });
  const beam=tex(128,256,c=>{
    const g=c.createLinearGradient(0,0,128,0);
    for(const [x,a] of [[0,0],[.37,.29],[.5,1],[.63,.29],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,256);
  });
  const noise=turbulence();
  return {seal,nova,flare,spear,beam,ash:ashMap(),wind:noise,wake:noise,undertow:noise,fire:noise,slash:noise,comet:noise,fumes:noise,warning:noise};
}

// Reuse a bounded working set of rings, warning zones, ribbons and bolts.
export function spells(s,radius){
  const pool=new Map(), active=[],clock={value:0},flecks=sparks(s);
  // Reuse two transient lights so bursts light nearby figures and stone
  // without changing the number of lights or recompiling shaders mid-fight.
  const lights=[0,1].map(()=>({source:lamp(s,0xff8b39,0,0,1,0,6),energy:0}));
  function illuminate(o,color,energy,range){
    const light=lights[0].energy<lights[1].energy?lights[0]:lights[1];
    if(light.energy>energy)return;
    light.source.position.set(o.x,1.47,o.z);light.source.color.setHex(color);
    light.source.distance=range;light.energy=energy;
  }
  // A tapered blade, with a bright cutting edge and a fading wake.
  const ribbon=new THREE.RingGeometry(.8,1,42,1,0,2.38);
  const position=ribbon.attributes.position;
  const colors=[];
  for(let i=0;i<position.count;i++){
    const t=(i%43)/42,a=t*2.38;
    const r=.78+.22*t+(i<43?-.19*t*t:0);
    position.setXYZ(i,r*Math.cos(a),r*Math.sin(a),0);
    ribbon.attributes.uv.setXY(i,t,i<43?0:1);
    const brightness=t*(i<43?.45:1.94);
    colors.push(brightness,brightness,brightness);
  }
  ribbon.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const maps=masks();
  const shapes={
    ...Object.fromEntries(Object.keys(maps).map(k=>[k,new THREE.PlaneGeometry(2,2)])),
    ring:new THREE.RingGeometry(.981,1,96),
    disc:new THREE.CircleGeometry(1,56),
    donut:new THREE.RingGeometry(.43,1,64),
    lane:new THREE.PlaneGeometry(2,2),
    slash:ribbon,
    ember:new THREE.SphereGeometry(1,10,7),
    shard:new THREE.OctahedronGeometry(1)
  };
  function mesh(shape,color,x,y,z,solid=false){
    if(!pool.has(shape)) pool.set(shape,[]);
    let m=pool.get(shape).pop();
    if(!m){
      const material=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide});
      material.forceSinglePass=true;
      material.vertexColors=shape==='slash';
      if(maps[shape])material.map=maps[shape];
      if(shape==='shard'&&!shapes.shard.attributes.color){
        const a=shapes.shard.attributes.normal, rgb=[];
        for(let i=0;i<a.count;i++){
          const l=1+a.getX(i)*.6+a.getZ(i)*.4;
          rgb.push(l,l,l);
        }
        shapes.shard.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      }
      if(shape==='shard')material.vertexColors=true;
      // Cut floor decals at the circular parapet, even for diagonal beams.
      material.customProgramCacheKey=()=>shape;
      if(shape!=='shard')material.onBeforeCompile=shader=>{
        animateSurface(shape,shader,clock);
        shader.uniforms.arenaRadius={value:radius};
        shader.vertexShader='varying vec2 arenaXZ;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\narenaXZ=(modelMatrix*vec4(position,1.)).xz;'
        );
        shader.fragmentShader='varying vec2 arenaXZ; uniform float arenaRadius;\n'+shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          'if(dot(arenaXZ,arenaXZ)>arenaRadius*arenaRadius)discard;'
        );
      };
      m=new THREE.Mesh(shapes[shape],material); m.userData.shape=shape; s.add(m);
    }
    m.visible=true; m.material.color.setHex(color); m.material.opacity=1;
    m.material.blending=solid?THREE.NormalBlending:THREE.AdditiveBlending;
    m.position.set(x,y,z); m.rotation.set(-Math.PI/2,0,0); m.scale.setScalar(1);
    return m;
  }
  function recycle(m){m.visible=false;pool.get(m.userData.shape).push(m);}
  function fade(m,life,animate){
    active.push({m,life,t:0,animate}); animate(m,0);
  }
  function sigil(o,color,r,life,shape='seal'){
    fade(mesh(shape,color,o.x,.094,o.z),life,(m,k)=>{
      m.scale.setScalar(r*(1-(1-k)**5));m.rotation.z=k*.84;
      m.material.opacity=(shape==='seal'?.46:.76)*(1-k*k);
    });
  }
  function pulse(o,color,r,life=.36){
    fade(mesh('wind',color,o.x,.12,o.z),life,(m,k)=>{
      m.scale.setScalar(r*(1-(1-k)**3)); m.material.opacity=.67*(1-k);
    });
  }
  // With the plane pitched -90° around X, its local -Y is world +Z.
  // A positive local Z rotation therefore follows (sin(a), 0, cos(a)).
  function streak(a,b,color,width=.1,y=.85,life=.21){
    const m=mesh('beam',color,(a.x+b.x)/2,y,(a.z+b.z)/2);
    m.rotation.z=Math.atan2(b.x-a.x,b.z-a.z);
    m.scale.y=Math.hypot(b.x-a.x,b.z-a.z)/2;
    fade(m,life,(q,k)=>{q.scale.x=width*3*(1-k); q.material.opacity=1-k;});
  }
  function burst(o,color,n=14){
    fade(mesh('flare',color,o.x,.41,o.z),.22,(m,k)=>{
      m.scale.setScalar((1.4+k)*Math.min(1.75,n/12));m.material.opacity=.93*(1-k);
    });
    flecks.spray(o,color,n*2,1.15);
    smoke(o,1.04,.61);
  }
  function smoke(o,r,life){
    const dx=.41*Math.sin(o.z*7),dz=.32*Math.cos(o.x*5);
    const x=o.x,z=o.z;
    fade(mesh('fumes',0x28241f,x,.29,z,true),life,(m,k)=>{
      m.position.set(x+dx*k,.22+k*r*.47,z+dz*k);
      m.rotation.z=x+z+.26*k;
      m.scale.setScalar(r*(.38+k));m.material.opacity=.58*(1-k);
    });
  }
  function portal(o){
    sigil(o,0xad917c,1.7,1.1);
    smoke(o,2.4,1.3);flecks.spray(o,0xe6b273,36,.51,1.32);
    fade(mesh('wind',0xeb9a53,o.x,.08,o.z),1.15,(m,k)=>{
      m.scale.setScalar(1.5-.63*k);m.material.opacity=.86;
    });
  }
  function lightning(a,b,color){
    let prev=a;
    for(let i=1;i<=6;i++){
      const x=a.x+(b.x-a.x)*i/6,z=a.z+(b.z-a.z)*i/6;
      const next=i===6?b:{x:x+rand(-.25,.25),z:z+rand(-.25,.25)};
      streak(prev,next,color,.095,1,.26);
      streak(prev,next,0xfaffff,.028,1,.16);
      if(i===2||i===4)streak(next,{x:next.x+.32,z:next.z-.48},color,.041,1,.18);
      prev=next;
    }
    burst(b,color,8);
  }
  function ignite(p,a){
    const o={x:p.x+Math.sin(a)*.8,y:.93,z:p.z+Math.cos(a)*.8};
    illuminate(o,0xff9636,9,4);
    flecks.spray(o,0xff9b41,12,.73);
    fade(mesh('flare',0xffb44a,o.x,o.y,o.z),.145,(m,k)=>{
      m.scale.setScalar(1.25-.88*k);m.material.opacity=.92*(1-k);
    });
  }
  function dashTrail(from,p,t){
    // One moving wake per dash. The leading edge stays under the player at any refresh rate.
    if(!from.wake){
      from.wake=mesh('wake',0x9469fd,from.x,.43,from.z);
      from.wake.rotation.z=Math.atan2(from.end.x-from.x,from.end.z-from.z);
      smoke(from,1.15,.46);flecks.spray(from,0xb7cbff,22,.81);
    }
    const m=from.wake;
    m.position.set((from.x+p.x)/2,.45,(from.z+p.z)/2);
    m.scale.set(1.06,Math.hypot(p.x-from.x,p.z-from.z)/2,1);
    illuminate(p,0x6ba6ff,8,4.5);
    if(t===1){
      fade(m,.26,(q,k)=>{q.scale.x=1.06+k*.45;q.material.opacity=(1-k)**2;});
      flecks.spray(p,0xcaedff,30,.92,.52);
      pulse(p,0xc5a5ff,1.54,.24);
    }
  }
  function inferno(o,r,life){
    illuminate(o,0xff6c21,Math.min(66,r*10),r+3);
    const mark=mesh('ash',0xffffff,o.x,.033,o.z,true);
    mark.renderOrder=-2;
    const angle=o.x*13+o.z;
    fade(mark,life*3.7,(m,k)=>{
      m.rotation.z=angle;m.scale.setScalar(r*Math.min(1,k*10+.31));m.material.opacity=.89*(1-k)**1.5;
    });
    flecks.spray(o,0xff8b2e,Math.min(184,Math.ceil(r*16)),.94,r*.87);
    smoke(o,r*.92,life*1.4);
    for(const dir of [-1,1]){
      fade(mesh('fire',0xffffff,o.x,.16,o.z),life,(m,k)=>{
        m.rotation.z=angle;
        m.position.y=.07+(dir===1?.32:.03)*Math.sin(k*Math.PI);
        const travel=r>6?Math.min(1,k*1.75):1-(1-k)**3;
        m.scale.setScalar(r*travel*(dir===1?1.2:1.09));
        m.material.opacity=(1-k*k)*(dir===1?.46:.83);
      });
    }
  }
  function impactFire(pos,r){
    inferno(pos,r,.49);
    flecks.spray(pos,0xffbe76,9,1.23);
    fade(mesh('flare',0xff6725,pos.x,.12,pos.z),.23,(m,k)=>{
      m.scale.setScalar(r*(.36+.64*k));m.material.opacity=.93*(1-k)**2;
    });
    burst(pos,0xff681d,8);

  }
  function frost(o,r){
    illuminate(o,0x69caff,37,r+3);
    sigil(o,0x8edbff,r,.69,'nova');
    pulse(o,0x92f6ff,r,.44);
    flecks.spray(o,0xaedaff,112,.48,r*.89);
    for(let i=0;i<39;i++){
      const a=TAU*i*.38197,x=Math.sin(a),z=Math.cos(a),len=.2+.87*Math.cos(i*51)**2;
      const shard=mesh('shard',i%2?0x91b2cd:0xd5f9ff,o.x,.1,o.z+z*r);
      shard.rotation.set(z*.96,a*.17,-x*.96);
      fade(shard,.53,(m,k)=>{
        const h=Math.sin(k*Math.PI)**2,dist=r*(1-(1-k)**6)*(.68+.32*Math.sin(i*26)**2);
        m.position.set(o.x+x*dist,.32*h,o.z+z*dist);
        m.scale.set(.063*h,len*h,.082*h);m.material.opacity=.86-k*.47;
      });
    }
  }
  function iceCage(f){
    for(let i=0;i<3;i++){
      const a=TAU*i/3,x=Math.sin(a),z=Math.cos(a);
      const shard=mesh('shard',0x5dbbff,f.x,.54,f.z);
      shard.rotation.set(z*.36,0,-x*.36);
      fade(shard,2,(m,k)=>{
        m.position.set(f.x+x*f.D.r,.54,f.z+z*f.D.r);
        m.scale.set(.116,.95,.127);m.material.opacity=f.hp>0&&f.ice>0?.74*(1-k*k):0;
      });
    }
  }
  function fragments(f){
    FX.emit(V(f.x,1,f.z),{n:10,color:[0xcaffff,0x5acbff],speed:6,g:7,life:.37,size:.27});
  }
  function discharge(o){
    inferno(o,10,.81);
    flecks.spray(o,0xff9643,193,2);
  }
  function collapse(boss){
    inferno(boss,4.6,.78);
    const flash=mesh('flare',0xffbb5c,boss.x,.16,boss.z);
    fade(flash,.74,(m,k)=>{
      m.scale.setScalar(.5+5*k);
      m.material.opacity=.62*(1-k)**2;
      boss.body.rotation.y=k*2.2;
      boss.crown.rotation.z=k*5;
      boss.hands.forEach((arm,i)=>{arm.rotation.z=(i?1:-1)*k*1.45;});
      boss.m.scale.setScalar(1-k*k);
      boss.m.position.y=1.7*k;
      if(k>.92)boss.m.visible=false;
    });
    for(let i=0;i<24;i++){
      const a=TAU*i/24,r=rand(1.1,5.3),h=rand(.8,3);
      fade(mesh('shard',i%3?0xffac45:0xeb70ff,boss.x,h,boss.z),.95,(m,k)=>{
        const travel=r*(1-(1-k)**2);
        m.position.set(boss.x+travel*Math.sin(a),h*(1-k)+Math.sin(k*Math.PI)*1.8,boss.z+travel*Math.cos(a));
        m.scale.set(.1,.48,.13);m.rotation.set(k*7,a,k*9);m.material.opacity=1-k;
      });
    }
  }
  function warning(zone){
    const {x,z,r,half,angle=0,hole}=zone;
    const shape=half?'lane':hole?'donut':'disc';
    const base=mesh(shape,0xb0180b,x,.065,z,true);
    base.material.opacity=.41; base.scale.set(r,half||r,1); base.rotation.z=angle;
    const fill=mesh(shape,0xff3919,x,.08,z); fill.rotation.z=angle;
    const edges=[];
    const glyph=mesh('warning',0xff8128,x,.091,z);
    glyph.rotation.z=angle;glyph.scale.set(r,half||r,1);
    glyph.material.opacity=.58;glyph.geometry=shapes[shape];
    if(half){
      for(const k of [-1,1]){
        const m=mesh('lane',0xff8255,x+k*r*Math.cos(angle),.1,z-k*r*Math.sin(angle));
        m.rotation.z=angle; m.scale.set(.046,half,1); edges.push(m);
      }
    }else{
      for(const radius of hole?[r,r*.43]:[r]){
        const m=mesh('ring',0xff6b46,x,.1,z); m.scale.setScalar(radius); edges.push(m);
      }
    }
    return {
      update(k){
        glyph.material.opacity=.21+.31*k;
        if(!half)glyph.rotation.z=0;
        fill.material.opacity=.08+.266*k*k;
        fill.scale.set(hole?r:r*k,half||r*(hole?1:k),1);
        for(const m of edges)m.material.opacity=.82+.18*Math.cos(k*21);
      },
      remove(){for(const m of [base,fill,glyph,...edges]) recycle(m);}
    };
  }
  function impact(zone){
    const {x,z,r,half,angle=0,hole}=zone;
    if(half){
      for(const [height,width] of [[.15,r],[.72,r*.32]]){
        const m=mesh('beam',0xff622a,x,height,z);
        m.rotation.z=angle;
        fade(m,.32,(q,k)=>{q.scale.set(width*(1-k),half,1); q.material.opacity=1-k;});
      }
      for(let i=-half;i<=half;i+=.65) FX.emit(V(x+i*Math.sin(angle),.3,z+i*Math.cos(angle)),{n:3,color:0xff5d28,up:3,life:.4,size:.28});
    }else{
      inferno(zone,r,.74);
      pulse(zone,0xff5522,r);
      if(hole) pulse(zone,0xffd287,r*.43);
      for(let i=0;i<32;i++){
        const a=i*TAU/32;
        FX.emit(V(x+Math.sin(a)*r*.88,.15,z+Math.cos(a)*r*.88),{n:2,color:[0xff6a2e,0xffbc48],up:4,life:.53,size:.4});
      }
    }
  }
  function projectile(x,z,a,r,color,foe,blast){
    const shaft=foe?0xffba82:0xedfff5;
    if(foe)color=0xff5021;
    const core=mesh(blast||foe?'ember':'shard',blast?0xffefb3:shaft,x,.87,z,foe);
    core.rotation.set(0,a,0);
    if(foe||blast)core.scale.set(r*.63,r*.57,r*.91);
    else core.scale.set(r*.18,r*.19,r*2.42);
    const tail=mesh(blast||foe?'comet':'spear',color,x,.86,z);
    tail.rotation.z=a;tail.material.opacity=.96;
    tail.scale.set(r*(blast?2.24:1.58),r*(foe?4.9:6.2),1);
    const glow=mesh('flare',color,x,.88,z);
    glow.scale.setScalar(r*(blast?3.8:foe?4:3.3));
    return {m:core,tail,glow,originX:x,originZ:z,wakeLength:tail.scale.y*2};
  }
  function fly(b,pos){
    const {m,tail,glow}=b;
    m.position.set(pos.x,.87,pos.z);
    glow.position.copy(m.position);
    // Grow out from the launch point. The bright end of the trail follows
    // the head, including when only part of a simulation step was travelled.
    const length=Math.min(b.wakeLength,Math.hypot(pos.x-b.originX,pos.z-b.originZ));
    tail.scale.y=length*.5;
    const back=tail.scale.y*(b.blast||b.foe ? .74 : 1);
    tail.position.set(pos.x-Math.sin(tail.rotation.z)*back,.86,pos.z-Math.cos(tail.rotation.z)*back);
  }
  function contact(b,pos){
    // Transfer the last visible stretch of flight to the impact. Collapse
    // it toward the collision, without advancing beyond the target.
    fly(b,pos);
    const {m,tail,glow}=b;
    const x=tail.position.x,z=tail.position.z,w=tail.scale.x,h=tail.scale.y;
    const size=glow.scale.x;
    recycle(m);
    fade(tail,.126,(q,k)=>{
      const t=k*k;
      q.position.set(x+(pos.x-x)*t,.86,z+(pos.z-z)*t);
      q.scale.set(w*(1-k*.62),h*(1-t),1);
      q.material.opacity=1-k;
    });
    glow.material.color.setHex(b.blast?0xffc45f:0x8fffd2);
    fade(glow,.16,(q,k)=>{
      q.scale.setScalar(size*(1.3+1.6*k));
      q.position.y=.87-.56*k;
      q.material.opacity=1-k*k;
    });
    flecks.spray({x:pos.x,y:.87,z:pos.z},b.color,9,.85,0,tail.rotation.z);
  }
  function tick(dt){
    clock.value+=dt;flecks.tick(dt);
    for(const l of lights)l.source.intensity=l.energy*=Math.exp(-dt*9);
    for(let i=active.length-1;i>=0;i--){
      const q=active[i]; q.t+=dt;
      if(q.t>=q.life){q.animate(q.m,1);recycle(q.m);active.splice(i,1);}
      else q.animate(q.m,q.t/q.life);
    }
  }
  return {mesh,spray:flecks.spray,projectile,fly,contact,recycle,warning,impact,pulse,streak,burst,tick,portal,lightning,ignite,dashTrail,impactFire,frost,iceCage,fragments,discharge,collapse};
}
