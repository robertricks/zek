// Details grouped by the set or moving prop that owns them.
import {parts} from './model-detail.js';
import {THREE,TAU} from './core.js';
import {tex,mat,grp,M,potted} from './models.js';

export function runner(){
  const map=tex(256,1024,(c,w,h)=>{
    c.fillStyle='#8f1c32'; c.fillRect(0,0,w,h);
    for(const x of [6,w-30]){
      c.fillStyle='#581529'; c.fillRect(x,0,24,h);
      c.fillStyle='#dfad61'; c.fillRect(x+2,0,2,h); c.fillRect(x+20,0,2,h);
      for(let y=0;y<h;y+=32) {
        c.save(); c.translate(x+12,y+16);c.rotate(Math.PI/4);
        c.fillStyle='#c79152'; c.fillRect(-4,-4,8,8); c.restore();
      }
    }
    c.strokeStyle='#a1283e';c.lineWidth=3;
    for(let y=0;y<h;y+=256){
      c.beginPath(); c.moveTo(128,y+20); c.lineTo(209,y+128);
      c.lineTo(128,y+236); c.lineTo(47,y+128); c.closePath(); c.stroke();
    }
  },{repeat:[1,5]});
  return mat(0xffffff,{map,roughness:1});
}

export function rugBorder(rug,r,ink,thread){
  const p=parts();
  p.ring(ink,r-.083,.024,80,0,0,0);
  p.ring(thread,r-.202,.013,80,0,0,0);
  for(let i=0;i<60;i++){
    const a=TAU*i/60,d=r-.141;
    p.box(thread,.047,.047,.005,d*Math.cos(a),d*Math.sin(a),.005,0,0,a+Math.PI/4);
  }
  p.mount(rug,'Woven edging',0,1);
}

export function studio(desk,bed,mic){
  const p=parts(), rail=0x141922;
  // Cable loom, microphone shock mount and stitched desk pad.
  p.line(rail,.012,[[-1.4,1.32,-.49],[-1.28,1.06,-.62],[.3,1.036,-.71],[1.92,1.15,-.56]],22);
  p.line(rail,.01,[[.01,1.3,-.56],[.14,1.05,-.62],[1.58,1.04,-.58],[1.98,1.13,-.47]],18);
  // Articulated low-profile boom. Everything follows the microphone when
  // the desk is cleared for the slam in the return to this room.
  const boom=parts();
  const pivot=[[-1.972,1.034,.091],[-1.942,1.43,.089],[-1.155,1.245,.133]];
  boom.drum(rail,.058,.068,.039,14,...pivot[0]);
  for(let j=0;j<2;j++){
    for(const side of [-1,1]){
      const link=pivot.slice(j,j+2).map(([x,y,z])=>[x,y,z+side*.018]);
      boom.line(rail,.01,link,2);
    }
    const [x,y,z]=pivot[j+1];
    boom.drum(rail,.032,.032,.067,12,x,y,z,Math.PI/2);
    boom.drum(0xae8552,.016,.016,.071,10,x,y,z,Math.PI/2);
  }
  boom.line(rail,.005,[[-1.95,1.039,.121],[-1.979,1.454,.118],[-1.594,1.315,.156],[-1.108,1.215,.135]],16);
  boom.drum(0x24262e,.049,.049,.155,20,-1.075,1.276,.133);
  for(let j=0;j<7;j++)boom.ring(0x56606b,.05,.004,18,-1.075,1.28+j*.012,.133,Math.PI/2);
  boom.ring(rail,.084,.008,20,-1.075,1.245,.133,Math.PI/2);
  for(const k of [-1,1])boom.box(0x937253,.046,.008,.009,-1.075+k*.06,1.245,.133);
  boom.mount(mic,'Broadcast microphone',.39,.54);
  p.box(0x16182b,1.31,.005,.416,0,1.023,.543);
  for(const z of [.35,.733])p.box(0x9d709d,1.29,.002,.005,0,1.026,z);
  p.mount(desk,'Desk accessories');
  const quilt=parts();
  // Puffed fabric between the seams, fading down to the rounded hem.
  const cloth=new THREE.PlaneGeometry(2.376,2.128,84,76);
  cloth.rotateX(-Math.PI/2);
  const {position,uv}=cloth.attributes;
  const colors=new Float32Array(position.count*3), dye=new THREE.Color();
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i),a=(u-.5)*7,b=(v-.5)*6;
    const edge=Math.min(u,v,1-u,1-v);
    const stitch=Math.abs(Math.sin((a+b)*Math.PI)*Math.sin((a-b)*Math.PI));
    position.setY(i,.001+.031*stitch*Math.min(1,edge*22));
    const stripe=(v>.051&&v<.064)||(v>.083&&v<.09)||(v>.897&&v<.91);
    dye.setHex(stripe?0xb9e4b1:0x1f8f4b).multiplyScalar(.8+.27*stitch);
    dye.toArray(colors,i*3);
  }
  cloth.setAttribute('color',new THREE.BufferAttribute(colors,3));
  cloth.computeVertexNormals();
  M(cloth,mat(0xffffff,{vertexColors:true,roughness:1}),0,.87,-.45,bed).castShadow=false;
  for(const side of [-1,1]){
    quilt.box(0x8cc896,.016,.005,2.04,side*1.18,.872,-.46);
    for(const dx of [.29,.33])quilt.box(0x7e99ad,.019,.004,.421,side*(.55+dx),.991,1.2);
  }
  quilt.box(0x59311f,2.61,.07,.14,0,1.643,1.7);
  for(let i=0;i<8;i++) quilt.box(0x996038,.204,.509,.055,-1.08+i*.31,1.278,1.62);
  const night=parts();
  night.box(0x4e2c24,.84,.67,.73,.63,.346,2.29);
  night.box(0x935639,.89,.07,.78,.63,.708,2.29);
  for(const y of [.214,.505]){
    night.box(0x78452f,.037,.265,.669,.197,y,2.29);
    night.drum(0xc09455,.032,.029,.046,12,.156,y,2.29,0,0,Math.PI/2);
  }
  night.drum(0x283348,.169,.181,.041,20,.74,.762,2.36);
  night.drum(0xb8864a,.026,.035,.53,12,.74,1.045,2.36);
  night.drum(0xead1a9,.182,.269,.299,16,.74,1.322,2.36);
  night.drum(0x927041,.273,.273,.018,16,.74,1.177,2.36);
  for(let j=0;j<2;j++){
    night.box(j?0x32406b:0x6c272b,.25,.073,.354,.379,.783+j*.075,2.188);
    night.box(0xf2debd,.243,.046,.347,.373,.783+j*.075,2.188);
  }
  night.mount(bed,'Bedside reading lamp and books');
  quilt.mount(bed,'Blanket hem and carved headboard');
}

export function printerHardware(frame,spool,accent){
  const p=parts(), q=parts(), steel=0xabb2b9;
  for(let i=0;i<15;i++)p.box(0x657182,.012,.042,.006,-.47+i*.026,.073,.462);
  for(const k of [-1,1]){
    p.box(0x42454a,.013,1.13,.017,k*.536,.73,-.077);
    for(const y of [.168,1.36])p.drum(steel,.014,.014,.015,8,k*.528,y,-.065,Math.PI/2);
  }
  p.mount(frame,'Belt guides and controller vents',.38,.42);
  q.ring(accent,.163,.011,28,0,0,.058);
  q.drum(steel,.058,.058,.02,20,0,0,.062,Math.PI/2);
  q.drum(0x1b1b22,.032,.032,.023,18,0,0,.064,Math.PI/2);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    q.box(accent,.02,.108,.009,.106*Math.sin(a),.106*Math.cos(a),.059,0,0,-a);
  }
  q.mount(spool,'Filament reel spokes');
}

export function kitchenJoinery(s){
  const p=parts(),edge=0x31654e,shade=0x13352c,gold=0xe4b566;
  const panel=(x,z,w,side)=>{
    p.box(shade,w,.81,.017,x,.48,z);
    p.box(0x214f3c,w-.031,.768,.026,x,.48,z+side*.006);
    for(const k of [-1,1]){
      p.box(edge,.046,.716,.031,x+k*(w/2-.049),.48,z+side*.017);
      p.box(edge,w-.079,.041,.032,x,.48+k*.339,z+side*.017);
    }
    p.box(gold,.25,.024,.032,x,.727,z+side*.066);
    for(const k of [-1,1])p.box(gold,.02,.025,.068,x+k*.1,.727,z+side*.036);
  };
  for(const side of [-1,1]){
    for(let i=-2;i<=2;i++)panel(i*.8,side*.605,.798,side);
    p.box(shade,4.08,.085,.028,0,.048,side*.606);
    p.box(gold,4.12,.021,.038,0,.905,side*.607);
  }
  for(let i=0;i<9;i++) if(i!==4)panel(-5+1.05*i,-4.09,1.008,1);
  // Recessed oven and a tiled backsplash below the range hood.
  p.box(0x191f24,1.5,.57,.024,-.8,.411,-3.929);
  p.box(0x333d42,1.31,.37,.013,-.8,.374,-3.91);
  p.box(0xc5c7cd,1.29,.043,.064,-.8,.659,-3.875);
  for(let i=0;i<4;i++) for(let j=0;j<10;j++)
    p.box((i+j)%3?0xc3cfc4:0xd2dad0,.397,.19,.033,-2.89+j*.411+.2*(i%2),1.16+i*.205,-4.979);
  // Open oak shelves in the space between the refrigerator and side TV.
  for(const y of [1.46,2.34]){
    p.box(0x905b34,1.83,.083,.383,5.12,y,-4.8);
    for(const k of [-1,1])p.box(gold,.043,.252,.093,5.12+k*.68,y-.117,-4.932);
    for(let i=0;i<5;i++){
      const x=4.46+i*.332, h=.235+.063*((i+(y>2?1:0))%3);
      p.drum([0x29766d,0xffe9bd,0xa44928][i%3],.123,.12,h,16,x,y+.042+h/2,-4.81);
      p.drum(0x764527,.122,.129,.034,16,x,y+.059+h,-4.81);
      p.drum(gold,.03,.03,.039,10,x,y+.093+h,-4.81);
      p.box(0xe8dbc7,.131,.079,.009,x,y+.046+h*.5,-4.691);
    }
  }
  // Herb shelf on the return wall, above the rider's entrance.
  for(const h of [2.32,3.42]){
    p.box(0x88502f,.42,.092,2.83,6.279,h,2.28);
    for(const k of [-1,1]){
      p.box(0x293834,.074,.39,.049,6.444,h-.21,2.28+k*1.09);
      p.box(0x293834,.39,.053,.049,6.275,h-.195,2.28+k*1.09,0,0,.56);
    }
  }
  for(let j=0;j<4;j++){
    const plant=potted(1.1+(j%2)*.22,j);
    plant.position.set(6.235,3.467,1.25+j*.675);
    s.add(plant);
  }
  for(let j=0;j<6;j++){
    const z=1.22+.406*j,h=.37+.1*(j%3);
    p.drum(j%2?0xfce6c5:0x327267,.15,.133,h,20,6.247,2.367+h/2,z);
    p.drum(0x643c29,.155,.155,.048,20,6.247,2.385+h,z);
    p.drum(gold,.036,.036,.037,10,6.247,2.427+h,z);
    p.box(0xcaa057,.014,.111,.149,6.103,2.367+h*.48,z);
  }
  p.mount(s,'Painted joinery and range',.19,.47);
}

export function taproom(s,center){
  const p=parts();
  for(const r of [.794,.839,.907]) p.ring(0xc1904e,r,.012,72,center.x,center.y,center.z-.105);
  p.drum(0x452620,.926,.926,.39,64,center.x,center.y,center.z-.326,Math.PI/2);
  for(let j=0;j<20;j++){
    const a=j*TAU/20;
    p.drum(0xe1bd81,.016,.016,.019,7,.872*Math.cos(a),center.y+.872*Math.sin(a),center.z-.115,Math.PI/2);
  }
  p.box(0x5b3323,11.9,.15,.15,0,1.11,-4.41);
  for(let i=-10;i<=10;i++)p.box(0x431f16,.47,1.01,.084,i*.55,.521,-4.454);
  for (let i=0;i<3;i++){
    const z=-2.5+i*2;
    p.drum(0xb07d47,.014,.014,1.46,8,4.38,3.87,z);
    p.drum(0x285137,.089,.39,.29,24,4.38,3.04,z);
    p.ring(0xe7b45f,.389,.016,32,4.38,2.902,z,Math.PI/2);
  }
  p.mount(s,'Dartboard surround and brass fixtures',.28,.44);
}

export function tavernFront(s){
  const p=parts(), oak=0x4a271c, gold=0xb78a4b;
  p.box(0x392624,11.34,.23,5.36,-3,4.99,-9.8);
  p.box(gold,11.3,.077,.179,-3,4.761,-7.15);
  p.box(0x3a2422,11.04,.53,.16,-3,.42,-7.23);
  for(const x of [-6,-3,0]){
    const door=x===-3,h=door?2.68:1.62,w=door?1.54:2.32, y=door?1.48:1.9;
    for(const k of [-1,1]){
      p.box(oak,.133,h+.16,.19,x+k*w/2,y,-7.161);
      p.box(oak,w+.2,.105,.18,x,y+k*h/2,-7.16);
      p.box(gold,.046,h,.072,x+k*w*.3,y,-7.153);
    }
    p.box(oak,w,.07,.1,x,y+.32,-7.15);
    if(door){
      p.box(oak,1.46,.88,.15,x,.61,-7.15);
      p.box(gold,.056,.43,.08,x+.516,1.43,-7.018);
    }
    for(let i=0;i<9;i++)p.box(i%2?0xd7bf99:0x732e2d,.326,.112,.886,x+(i-4)*.325,3.03,-6.945,.32);
  }
  for(let i=-6;i<7;i++)p.box(0x48494b,.021,.009,3.86,i*1.8,.163,-5.4);
  p.mount(s,'Tavern awnings, cornice and window frames').castShadow=true;
}

export function facade(night){
  // Tinted glazing, spandrels and reflections behind the window mullions.
  const map=tex(256,512,c=>{
    c.fillStyle=night?'#342630':'#a6afba'; c.fillRect(0,0,256,512);
    for(let row=0;row<14;row++)for(let col=0;col<7;col++){
      const y=row*37,x=col*37,v=Math.cos(col*378+row*53);
      c.fillStyle=night?(v>.7?'#ec9856':'#211d29'):(v>.6?'#cce1ea':'#7a95ad');
      c.fillRect(x+2,y+3,33,26);
      c.fillStyle=night?'#7d695c':'#e6eced'; c.fillRect(x,y+31,37,3);
      if(v<-.3){c.fillStyle='#ffffff2b'; c.fillRect(x+2,y+3,33,11);}
    }
  });
  return map;
}

export function conference(s){
  const p=parts(), gunmetal=0x242932,steel=0x919db1;
  for(const y of [.16,3.85]){
    p.box(gunmetal,16,.093,.18,0,y,-5.99);
    p.box(gunmetal,.18,.093,12,-7.99,y,0);
  }
  for(const z of [-1.97,.2,2.37]){
    p.box(gunmetal,.466,.014,.272,0,1.047,z);
    p.box(steel,.39,.008,.184,0,1.057,z);
    for(let i=0;i<6;i++)p.box(gunmetal,.028,.005,.096,-.125+i*.05,1.062,z);
  }
  for(const k of [-1,1]){
    p.box(steel,.028,.008,6.84,1.403*k,1.041,.2);
    for(const z of [-2,.1,2.2]){
      const x=1.12*k;
      p.box(0x2a2627,.495,.002,.56,x,1.0415,z);
      p.box(0xab7841,.014,.009,.48,x+.211*k,1.047,z);
      p.box(0x485064,.016,.016,.27,x-.18*k,1.052,z);
      p.box(steel,.018,.018,.052,x-.18*k,1.052,z+.091);
    }
  }
  p.mount(s,'Boardroom inlays and conference ports',.26,.39);
}

export function plaza(s){
  const p=parts(),curb=0x998d80;
  for(let i=-9;i<=9;i++)p.box(0x3d3834,7,.005,.023,0,.021,i*2.45);
  for(const k of [-1,1]){
    p.box(curb,.19,.14,47,k*3.58,.07,0);
    p.box(0x443930,.026,.006,47,k*1.81,.022,0);
    for(let i=0;i<5;i++){
      const x=k*5.4,z=-9+i*4.6;
      p.drum(0x493c32,1.03,1.03,.064,18,x,.036,z);
      p.ring(curb,1.1,.081,20,x,.089,z,Math.PI/2);
      p.drum(0x2a2b31,.084,.113,.7,10,k*3.86,.35,z+1);
      p.drum(0xffdba3,.081,.085,.113,10,k*3.86,.75,z+1);
      p.drum(0x363841,.097,.103,.058,10,k*3.86,.834,z+1);
    }
  }
  p.mount(s,'Plaza pavers and tree surrounds').castShadow=true;
}

export function gardens(scene){
  const beds=parts();
  for(const k of [-1,1]){
    for(let j=0;j<3;j++){
      if(k>0 && j===1)continue; // Keep the path to the pool clear.
      const z=9.8+j*4.67,x=k*(k<0?16.9:13.22);
      beds.box(0xc2b69b,4.92,.23,3.97,x,.121,z);
      beds.box(0x473729,4.64,.238,3.65,x,.125,z);
      for(const side of [-1,1]){
        beds.box(0x346732,4.52,.52,.47,x,.39,z+side*1.57);
        beds.box(0x447639,.47,.53,2.76,x+side*2,.395,z);
      }
      for(let i=0;i<12;i++){
        const a=i*TAU/12;
        beds.drum(i%2?0xc35457:0xffcb68,.32,.16,.275,8,x+Math.cos(a)*1.28,.37,z+.82*Math.sin(a));
      }
      beds.drum(0x285c34,.37,.84,1.15,12,x,.842,z);
      beds.drum(0x40844a,.08,.45,.69,12,x,1.71,z);
    }
    for(let i=0;i<6;i++){
      const x=k*6.18,z=22+4.4*i;
      beds.drum(0x354c37,.085,.14,1.12,10,x,.56,z);
      beds.drum(0xf3dab5,.17,.145,.32,8,x,1.24,z);
      beds.drum(0x354c37,.05,.234,.178,8,x,1.484,z);
    }
  }
  beds.ring(0xe7dac2,2.86,.105,64,0,.718,15,Math.PI/2);
  beds.ring(0xbcad93,3.12,.08,64,0,.245,15,Math.PI/2);
  beds.mount(scene,'Parterre beds and fountain coping').castShadow=true;
  const jets=parts();
  for(let i=0;i<8;i++){
    const a=i*TAU/8, stream=[];
    for(let j=0;j<=10;j++){
      const t=j/10,r=2.45-1.49*t;
      stream.push([Math.sin(a)*r,.75+4.36*t*(1-t),15+Math.cos(a)*r]);
    }
    jets.line(0x94ddff,.033,stream,16);
  }
  const water=jets.mount(scene,'Fountain arcs',.24,.14);
  water.material.transparent=true;
  water.material.opacity=.72;
  return water;
}

export function approachFields(s){
  // Beyond the landing strip. Bend the field boundaries, paths and their
  // occupants together, leaving an unobstructed corridor below the jet.
  const group=grp(0,0,0,s), trees=[], buildings=parts();
  let seed=427;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const X=(x,z)=>x+11*Math.sin(.032*z)+6*Math.sin(.019*x+.026*z);
  const Z=(x,z)=>z+8*Math.sin(.023*x)+4*Math.sin(.037*x+.022*z);
  const field=tex(2048,2048,(c,w,h)=>{
    c.fillStyle='#76673d';c.fillRect(0,0,w,h);
    const palette=['#878f41','#929847','#688043','#a8a454','#979d55','#94a994'];
    for(let y=0;y<h;){
      const dy=53+Math.floor(rand()*69);
      for(let x=-Math.floor(rand()*103);x<w;){
        const dx=42+Math.floor(rand()*126),flood=rand()<.17;
        c.fillStyle=flood?'#839e99':palette[Math.floor(rand()*5)];
        c.fillRect(x+2,y+2,dx-4,dy-4);
        c.fillStyle='rgba(39,58,17,.36)';c.fillRect(x+2,y+2,dx-4,3);
        c.fillStyle='rgba(236,218,135,.4)';c.fillRect(x,y,dx,1.5);
        if(!flood){
          c.fillStyle='rgba(50,69,28,.23)';
          if(rand()<.5)for(let k=6;k<dx-3;k+=4)c.fillRect(x+k,y+4,1.7,dy-6);
          else for(let k=6;k<dy-3;k+=4)c.fillRect(x+4,y+k,dx-6,1.7);
        }
        const a=x/4-256,b=y/4-602;
        if(Math.abs(a)>13 && b<-110 && rand()<.27){
          const px=X(a,b), pz=Z(a,b);
          for(let j=0;j<3;j++){
            const tx=px+rand()*7-3,tz=pz+rand()*7-3;
            trees.push([tx,.08,tz,.64+.42*rand(),rand()*TAU]);
          }
          c.fillStyle='#28371975'; c.beginPath();c.ellipse(x+6,y+5,22,14,.44,0,TAU);c.fill();
          if(rand()<.24){
            buildings.box(0x98592d,4.1,2.42,3.45,px+5,1.27,pz);
            for(const k of [-1,1])buildings.box(0xbf955d,5.1,.22,2.64,px+5,3,pz+k*1.03,k*.55);
            buildings.box(0x392618,1.14,1.8,.08,px+5,.98,pz+1.74);
          }
        }
        x+=dx;
      }
      y+=dy;
    }
    for(let j=0;j<45000;j++){
      c.fillStyle=j%2?'#fffbc210':'#101d0710';c.fillRect(rand()*w,rand()*h,3,3);
    }
  });
  const land=M(new THREE.PlaneGeometry(512,512,76,76),mat(0xffffff,{map:field,roughness:.8}),0,.09,-346,group);
  land.rotation.x=-Math.PI/2;
  land.castShadow=false;
  land.name='Valley approach';
  const pos=land.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=-pos.getY(i)-346;
    pos.setXY(i,X(x,z),-Z(x,z)-346);
  }
  if(trees.length)buildings.mount(group,'Farmhouses');
  return {group,trees};
}
