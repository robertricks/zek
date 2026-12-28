// A vaulted observatory suspended above the void.
import { THREE, V, TAU, onUpdate, FX } from './core.js';
import { mat, glow, M, grp, tex, cyl, lamp, box, tube, fuse } from './models.js';
import { parts } from './model-detail.js';

// Texture detail must never advance the encounter's RNG.
function noiseSource(){
  let state=19241;
  return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
}
function observatory(c,w){
  const random=noiseSource();
  c.translate(w/2,w/2);
  c.scale(w/2400,w/2400);
  function line(path,color,width,fill){
    if(fill){c.fillStyle=fill;c.fill(path);}
    c.lineWidth=width;c.strokeStyle=color;c.stroke(path);
  }
  function ring(r,color,width,x=0,y=0){
    const p=new Path2D(); p.arc(x,y,r,0,TAU);line(p,color,width);
  }
  function radial(n,fn){
    c.save();
    for(let i=0;i<n;i++){fn(i);c.rotate(TAU/n);}
    c.restore();
  }
  const gold='#aa8051', bright='#ead69a', dark='#151321',teal='#57b0b7';
  c.fillStyle=dark;c.fillRect(-1200,-1200,2400,2400);
  // Pitted masonry with uneven courses and recessed, chipped mortar joints.
  c.save();c.rotate(.51);
  c.fillStyle='#13191c';c.fillRect(-1750,-1750,3500,3500);
  for(let y=-1700;y<1700;){
    const h=45+Math.floor(random()*4)*11;
    for(let x=-1890;x<1750;){
      const w=h*(.73+random()*1.66),cut=()=>2+random()**3*12;
      c.save();c.translate(x,y);
      const p=new Path2D();
      p.moveTo(cut(),1);p.lineTo(w-cut(),1);p.lineTo(w-1,cut());p.lineTo(w-1,h-cut());
      p.lineTo(w-cut(),h-1);p.lineTo(cut(),h-1);p.lineTo(1,h-cut());p.lineTo(1,cut());p.closePath();
      const v=33+Math.round(random()*34);
      line(p,'#0c1518',2,'rgb('+v+','+(v+12)+','+(v+16)+')');
      c.clip(p);c.translate(1,1);
      line(p,'#a5bfbd83',2.5);c.translate(-2,-2);line(p,'#151f23ac',2.6);
      if(random()<.4){
        const crack=new Path2D();let y=random()*h;
        crack.moveTo(-2,y);
        for(let i=0;i<13;i++){y+=random()*18-9;crack.lineTo(i*10+random()*8,y);}
        line(crack,'#080b18bc',1+random()*1.7);
      }
      c.restore();x+=w;
    }
    y+=h;
  }
  c.restore();
  // A single sunken brass dial leaves the surrounding stone free of markings.
  c.save();c.scale(.421,.421);
  ring(706,dark,48);
  ring(702,gold,14);ring(725,'#a99670',4);
  for(const r of [70,158,336,513,695]){
    ring(r,dark,15);ring(r,gold,8);ring(r,'#473343',5);ring(r-2,bright,1.2);
    ring(r-11,'#846345',1.4);
  }
  radial(120,i=>{
    for(const r of [344,672]){
      c.fillStyle=i%5?'#a1825b':bright;c.fillRect(r,0,i%5?7:21,i%5?1.8:4);
    }
  });
  // Interlocking pointed arches with a stained-glass compass at the crossing.
  function inlay(d,fill){
    const p=new Path2D(d);
    line(p,'#101322',10,fill);line(p,gold,5);line(p,'#604630',2);
  }
  radial(12,i=>{
    inlay('M66 0 Q140 -89 311 0 Q140 89 66 0Z',i%2?'#1b2c40':'#123341');
    inlay('M44 0 L164 -22 273 0 164 22Z','#1c1a2d');
    line(new Path2D('M152 0 L184 -11 245 0 184 11Z'),bright,1,'#398493');
    inlay('M359 0 Q506 -204 675 0 Q506 204 359 0Z','#0e182950');
    inlay('M413 0 Q506 -105 620 0 Q506 105 413 0Z','#112336');
    for(const r of [47,37,19])ring(r,r===37?teal:gold,3,516,0);
    inlay('M470 0 L516 -24 560 0 516 24Z','#09192a');
    line(new Path2D('M498 0 L516 -8 534 0 516 8Z'),teal,2,'#75ced5');
  });
  radial(48,i=>{
    c.save();c.translate(0,-641);c.scale(1.35,1.35);
    line(new Path2D(['M-8 10L0 -12 8 10M-6 3H6','M-8 -9L8 9V-10L-8 9V-10','M0 12V-13M-9 -3L0 4 9 -3','M-9 11L8 -8H-8L9 11'][i%4]),'#b99564',2);
    c.restore();
  });
  for(const r of [55,43,33,17])ring(r,r===43?teal:gold,4);
  // Several octaves of stone grain. Use the same map for shallow relief.
  c.restore();c.resetTransform();
  // Scattered shale, soot and soil collect in broken patches along the rim.
  c.save();c.translate(w*.5,w*.5);
  for(let i=0;i<190;i++){
    const angle=random()*TAU,d=w*(.1+.38*Math.sqrt(random())),x=d*Math.sin(angle),y=d*Math.cos(angle);
    const r=24+random()**2*153,g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#140f0ce1');g.addColorStop(1,'#130e0800');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    for(let j=0;j<157;j++){
      const px=x+(random()+random()-1)*r,py=y+(random()+random()-1)*r;
      const l=random()**6*6+.33;
      c.fillStyle='#080907b8';c.fillRect(px,py,l*1.53,l);
      c.fillStyle=j%3?'#584e3dae':'#95847581';c.fillRect(px,py,l*.87,l*.57);
    }
  }
  c.restore();
  for(const n of [9,32,128,512,1024,1600]){
    const tile=document.createElement('canvas');tile.width=tile.height=n;
    const g=tile.getContext('2d'),img=g.createImageData(n,n);
    for(let i=0;i<img.data.length;i+=4){
      const v=random()*255;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;
    }
    g.putImageData(img,0,0);c.globalCompositeOperation='overlay';c.globalAlpha=n<20?.42:.32;c.drawImage(tile,0,0,w,w);
  }
}
// Local mottling and edge wear on the masonry and armour.
export function patina(){
  const rnd=noiseSource();
  return tex(384,384,(c,w)=>{
    c.fillStyle='#bdb7ad';c.fillRect(0,0,w,w);
    for(const n of [8,32,96,256]){
      const tile=document.createElement('canvas');tile.width=tile.height=n;
      const g=tile.getContext('2d'),img=g.createImageData(n,n);
      for(let i=0;i<img.data.length;i+=4){
        const v=rnd()*255;
        img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;
      }
      g.putImageData(img,0,0);c.globalCompositeOperation='overlay';c.globalAlpha=.46;c.drawImage(tile,0,0,w,w);
    }
    c.globalCompositeOperation='source-over';c.globalAlpha=.31;
    for(let i=0;i<960;i++){
      c.fillStyle=i%2?'#231e18':'#fff8da';c.fillRect(rnd()*w,rnd()*w,rnd()**6*19+1,rnd()*2);
    }
  });
}
export function haloMap(){
  return tex(128,128,c=>{
    const a=c.createRadialGradient(64,64,0,64,64,64);
    for(const [k,v] of [[0,1],[.1,.75],[.26,.37],[.56,.11],[1,0]])a.addColorStop(k,'rgba(255,255,255,'+v+')');
    c.fillStyle=a;c.fillRect(0,0,128,128);
  });
}
export function aura(parent,map,color,x,y,z,size,opacity=.68){
  const a=new THREE.Sprite(new THREE.SpriteMaterial({map,color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false}));
  a.position.set(x,y,z);a.scale.setScalar(size);parent.add(a);return a;
}
export function chamber(s,R){
  const random=noiseSource(),map=tex(2560,2560,observatory),halo=haloMap();
  const floor=M(new THREE.CircleGeometry(R+1.9,144),mat(0xb3bcb9,{map,bumpMap:map,bumpScale:.101,roughness:.624,metalness:.24}),0,0,0,s);
  floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  const stone=mat(0x465458,{flatShading:true}),iron=mat(0x202731),gold=mat(0x9b754b,{metalness:.55,roughness:.36});
  const fire=glow(0xff8022,3),azure=glow(0x43e4ff,1.7),walls=grp(0,0,0,s);
  const weather=patina();
  for(const m of [stone,iron,gold]){
    m.map=weather;m.bumpMap=weather;m.bumpScale=.14;m.color.multiplyScalar(1.27);
  }
  const fires=[],orbits=[];
  cyl(R+1.9,R+1.1,3,iron,0,-1.53,0,walls,96);
  for(let i=0;i<24;i++){
    const a=i*TAU/24, sin=Math.sin(a),cos=Math.cos(a);
    const p=grp(sin*(R+1),0,cos*(R+1),walls);p.rotation.y=a;
    box(4.7,.48,1.8,stone,0,.19,0,p);
    box(4.66,.08,1.84,gold,0,.45,0,p);
    for(const side of [-1,1]){
      box(1.91,.19,1.48,iron,side*1.22,.54,.05,p);
      box(.11,.24,1.54,gold,side*1.75,.55,.05,p);
    }
    // Ruined piers, scattered blocks and splinters along the boundary.
    for(let j=0;j<26;j++){
      const r=.04+random()**3*.294;
      const chip=M(new THREE.DodecahedronGeometry(r),j%3?stone:iron,random()*4.56-2.28,.02,-.81-random()**3*3.8,p);
      chip.scale.y=.14+random()*.24;chip.rotation.y=random()*TAU;
    }
    for(const k of [-1,1]){
      const h=random()*1.68+.36;
      box(.8,h,1,iron,k*1.69,h/2+.54,.2,p);
      box(.97,.18,1.14,stone,k*1.69,h+.56,.2,p).rotation.z=(random()-.5)*.27;
    }
    if(i%2){
      const plinth=grp(0,.52,0,p);
      for(const [w,h,y,m] of [[1.62,.27,.16,iron],[1.41,.21,.4,stone],[1.18,1.83,1.41,iron],[1.32,.16,2.33,gold],[1.54,.24,2.53,stone]]){
        box(w,h,w,m,0,y,0,plinth);
      }
      for(const k of [-1,1])box(.12,1.62,.14,stone,k*.455,1.427,-.58,plinth);
      if(i===9 || i===15){
        // A brass orrery seated on the pier, with an independently rotating ecliptic.
        cyl(.23,.53,.72,gold,0,3,0,plinth,10);
        const bearing=grp(0,4.89,0,plinth);
        bearing.rotation.y=-a;
        const frame=parts();
        frame.ring(0xad7d40,1.54,.084,48,0,0,0);
        frame.drum(0xf2bc6f,.044,.044,3.56,8,0,0,0);
        for(let j=0;j<32;j++){
          const angle=TAU*j/32;
          frame.box(0xf7ce79,.045,j%4?.14:.31,.054,1.53*Math.sin(angle),1.53*Math.cos(angle),.074,0,0,-angle);
        }
        frame.mount(bearing,'Meridian scale',.45,.32);
        const dial=grp(0,0,0,bearing), brass=parts();
        brass.ring(0xd9a159,1.26,.063,48,0,0,0);
        brass.ring(0xc68947,1.08,.048,44,0,0,0,1.12);
        brass.drum(0xffcf6b,.161,.161,.2,10,1.26,0,0);
        brass.mount(dial,'Ecliptic',.4,.32);
        M(new THREE.IcosahedronGeometry(.286,1),azure,0,0,0,bearing).castShadow=false;
        aura(bearing,halo,0x3bcded,0,0,0,3.2,.59);
        orbits.push(dial);
      }else cyl(.14,.45,1.38,stone,0,3.34,0,plinth,6);
      M(new THREE.OctahedronGeometry(.22),azure,0,1.43,-.66,plinth).scale.y=1.96;
      aura(plinth,halo,0x27ddff,0,1.43,-.73,2.9);
      continue;
    }
    for(const [a,b,h,y,m] of [[.92,1.1,.38,.61,iron],[.88,.92,.14,.87,gold],[.61,.8,1,1.42,stone],[.68,.68,.12,1.97,gold],[.94,.55,.4,2.21,iron],[.98,.94,.12,2.43,gold],[.77,.81,.12,2.52,fire]])
      cyl(a,b,h,m,0,y,0,p,8);
    for(let j=0;j<8;j++){
      const arm=grp(0,0,0,p);arm.rotation.y=j*TAU/8;
      cyl(0,.12,.9,gold,0,2.72,.86,arm,5).rotation.x=.25;
      box(.1,1.17,.12,gold,0,1.37,.66,arm).rotation.x=-.16;
    }
    const pos=V(p.position.x,2.55,p.position.z);
    fires.push({pos,glow:aura(p,halo,0xff6718,0,2.99,0,5)});
    aura(p,halo,0xff7628,0,.18,-1.55,5,.38);
    if(i%6===0)lamp(s,0xff6820,62,pos.x,3,pos.z,12);
    // Broken spires and a sagging bronze chain beyond the rim.
    const h=3+random()*5;
    for(let j=0;j<8;j++){
      const rib=grp(0,0,5,p);rib.rotation.y=(j+.5)*TAU/8;
      box(.21,h+6,.21,stone,0,(h-6)/2,.88,rib);
      cyl(.036,.181,1.87,gold,0,h+.51,.94,rib,5);
    }
    cyl(.85,1.36,h+9,stone,0,(h-9)/2,5,p,8);
    cyl(0,1.13,2.7,iron,0,h+1.35,5,p,8);
    for(const y of [h,h-.52,1])cyl(1.13,1.19,.19,gold,0,y,5,p,8);
    tube([[0,1,5],[5.95,-1.5,4.2],[11.5,1,1.92]],.095,gold,p,false,18);
  }
  fuse(walls);
  const sky=grp(0,0,0,s);
  for(let i=0;i<60;i++){
    const a=TAU*i/60,r=R+5+random()*9;
    aura(sky,halo,i%3?0x176874:0x1383a3,r*Math.sin(a),-3-random()*6,r*Math.cos(a),12+random()*13,.43);
  }
  const stars=[];
  for(let i=0;i<1800;i++){
    const a=random()*TAU,r=R+2+random()*16;
    stars.push(r*Math.sin(a),random()*11-8,r*Math.cos(a));
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));
  sky.add(new THREE.Points(g,new THREE.PointsMaterial({size:.086,color:0xffe7c4,transparent:true,opacity:.84})));
  const rim=new THREE.DirectionalLight(0xaadcf1,.63);rim.position.set(-6,4,-8);s.add(rim);
  lamp(s,0x8acfe2,55,-4,5,-5,19);
  let time=0,tick=0;
  return onUpdate(dt=>{
    for(let i=0;i<orbits.length;i++)orbits[i].rotation.set(.3,(i?1:-1)*(.58+time*.54),time*.21);
    time+=dt;sky.rotation.y=time*.016;tick-=dt;if(tick>0)return;tick=1/30;
    for(const [i,f] of fires.entries()){
      FX.fire(f.pos,.96);f.glow.scale.setScalar(5+Math.sin(time*15+i)*.63);
    }
    FX.emit(V(random()*26-13,.1,random()*26-13),{n:2,color:[0xffb65d,0x9c78ff],speed:.45,up:1,size:.09,life:3});
  });
}
