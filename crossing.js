// Elevated commuter line perpendicular to the highway. Dimensions in metres.
import { THREE } from './core.js';
import { tex } from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The corridor in the repeating city blocks stays clear of buildings.
// The second block carries the only bridge. The opening shots use
// about 144 m of the highway, leaving 896 m of gameplay before it.
export const trackZ=464;
const crossingMetres=576+trackZ;

// Bake dusk lighting and strip lights into one vertex-coloured mesh. The
// hangers, stiffeners, rails and cross members share the same draw call.
function steelwork(){
  const unit=new THREE.BoxGeometry(),p=unit.attributes.position,n=unit.attributes.normal;
  const pos=[],rgb=[],indices=[],c=new THREE.Color();
  function box(x,y,z,w,h,d,paint,angle=0,light=0){
    const a=Math.cos(angle),b=Math.sin(angle),base=pos.length/3;
    c.setHex(paint);
    for(let i=0;i<p.count;i++){
      const dx=p.getX(i)*w,dy=p.getY(i)*h;
      pos.push(x+a*dx-b*dy,y+b*dx+a*dy,z+p.getZ(i)*d);
      const up=b*n.getX(i)+a*n.getY(i);
      const k=light||(.46+.26*up+.43*Math.max(n.getZ(i),0)+.13*p.getY(i));
      rgb.push(c.r*k,c.g*k,c.b*k*(light?1:1.17));
    }
    for(const i of unit.index.array)indices.push(base+i);
  }
  function beam(x,y,X,Y,z,w,d,color,light){
    box((x+X)/2,(y+Y)/2,z,Math.hypot(X-x,Y-y)+.04,w,d,color,Math.atan2(Y-y,X-x),light);
  }
  // A diagonal between the arches or under the deck. The local Y axis
  // stays upright so the flanges pick up the same light as the crossbeams.
  function brace(x,y,z,X,Y,Z,size,paint){
    const length=Math.hypot(X-x,Y-y,Z-z),start=pos.length;
    box(0,0,0,length,size,size,paint,Math.asin((Y-y)/length));
    const a=Math.atan2(Z-z,X-x),c=Math.cos(a),s=Math.sin(a);
    for(let i=start;i<pos.length;i+=3){
      const dx=pos[i],dz=pos[i+2];
      pos[i]=(x+X)*.5+c*dx-s*dz;
      pos[i+1]+=(y+Y)*.5;
      pos[i+2]=(z+Z)*.5+s*dx+c*dz;
    }
  }
  // Fixed-height axle centres and a turned running surface. Rotate only
  // the wheel vertices in the hardware shader, with no per-axle uploads.
  const axles=[];
  function wheel(x,s){
    const start=pos.length/3,segments=18;
    const profile=[[.05,.834],[.318,.825],[.38,.839],[.4,.825],[.4,.70],[.425,.68]];
    for(let i=0;i<=segments;i++){
      const phase=i*Math.PI*2/segments;
      for(let j=0;j<profile.length;j++){
        const [r,z]=profile[j],v=pos.length/3;
        pos.push(x+r*Math.cos(phase),10.4+r*Math.sin(phase),z*s);
        const value=j<2?.048:j===2?.22:j===3?.31:.095;
        const k=value*(i%6===0&&j===1?.28:1);
        rgb.push(k*.84,k*.92,k);
        if(i&&j){
          const a=v-profile.length;
          if(s>0)indices.push(a-1,a,v,v,v-1,a-1);
          else indices.push(a-1,v,a,v,a-1,v-1);
        }
      }
    }
    axles.push([start,pos.length/3,x]);
  }
  // Loft the driving cab in horizontal bands. A narrower upper section
  // gives the windscreen a rake and wraps it around both cab corners.
  function cab(s,faces){
    const x=s*46;
    const rings=[
      [10.55,1.94,1.17],[10.79,2.67,1.39],[11.06,2.88,1.48],
      [11.39,2.9,1.48],[11.63,2.86,1.48],[11.78,2.79,1.48],
      [12.84,2.04,1.42],[13.21,1.67,1.34],[13.43,1.24,1.21]
    ];
    const paint=[0x172136,0x9faaba,0xee5d1a,0xb0c2cd,0x253449,0x101d31,0x273850,0x899cac];
    const strip=([y,len,r])=>[[0,-r],[len*.68,-r],[len*.91,-r*.94],[len,-r*.7],
      [len,r*.7],[len*.91,r*.94],[len*.68,r],[0,r]].map(([a,z])=>[x+s*a,y,z]);
    const quad=(a,b,d,e,col,k)=>{
      const i=pos.length/3;
      c.setHex(col).multiplyScalar(k);
      for(const point of [a,b,d,e]){pos.push(...point);rgb.push(c.r,c.g,c.b);}
      if(s===1)indices.push(i,i+1,i+2,i,i+2,i+3);
      else indices.push(i,i+2,i+1,i,i+3,i+2);
    };
    const sections=rings.map(strip);
    for(let j=1;j<sections.length;j++){
      const a=sections[j-1],b=sections[j];
      if(j===6||j===7)continue; // continuous glazing below
      for(let i=0;i<7;i++)
        quad(a[i],b[i],b[i+1],a[i+1],paint[j-1],.42+.078*i+(j===6?.3:0));
    }
    const glass=new THREE.BufferGeometry(),points=[],uv=[],idx=[];
    const arc=[0,.213,.291,.36,.64,.709,.787,1];
    for(let j=5;j<=7;j++)for(let i=0;i<8;i++){
      const v=points.length/3,u=arc[i];
      points.push(...sections[j][i]);
      uv.push(.002+.996*(s>0?1-u:u),[.001,.185,.249][j-5]);
      if(i&&j>5){
        if(s>0)idx.push(v-9,v-1,v,v-9,v,v-8);
        else idx.push(v-9,v,v-1,v-9,v-8,v);
      }
    }
    glass.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    glass.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    glass.setIndex(idx);glass.computeVertexNormals();
    faces.push(glass);
    const top=sections.at(-1);
    for(let i=0;i<3;i++)quad(top[i],top[7-i],top[6-i],top[i+1],0x91a6b9,.76);
    for(const side of [-1,1]){
      box(x+s*2.66,11.38,side*1.30,.42,.28,.26,0x17202c);
      box(x+s*2.68,11.39,side*1.44,.32,.13,.068,s>0?0xfff2de:0xff2312,0,6);
      box(x+s*2.89,11.4,side*.8,.09,.265,.49,0x0e1723);
      for(let j=-1;j<=1;j++)
        box(x+s*2.947,11.4,side*(.8+.125*j),.05,.115,.089,s>0?0xfff2de:0xff2312,0,7);
      for(let j=0;j<4;j++)box(x+s*2.89,11.022+.039*j,side*.68,.045,.02,.58,0x242637);
      box(x+s*1.36,11.64,side*1.487,.15,.043,.045,0x191e2a);
      for(let j=0;j<3;j++)box(x+s*.68,11.14+.05*j,side*1.485,1.28,.025,.021,0x2c3445);
      box(x+s*2.922,11.34,side*.433,.022,.52,.015,0x3c3841);
      // Wiper pivots and wing mirrors on short folded brackets.
      box(x+s*2.827,11.76,side*.61,.063,.088,.092,0x121622);
      box(x+s*1.72,12.55,side*1.554,.09,.057,.26,0x222532);
      box(x+s*1.7,12.43,side*1.69,.13,.34,.14,0x353746);
    }
    box(x+s*2.57,10.72,0,.57,.27,.84,0x191d26);
    box(x+s*2.91,10.74,0,.21,.17,.32,0x57565a);
    box(x+s*3.036,10.74,0,.06,.12,.18,0x0b0e14);
    box(x+s*2.915,11.49,0,.035,.039,.69,0x27222d);
  }
  function finish(parent,name,material){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    if(axles.length){
      const centers=new Float32Array(pos.length/3);
      for(const [start,end,x] of axles)centers.fill(x,start,end);
      geo.setAttribute('axle',new THREE.BufferAttribute(centers,1));
    }
    geo.setIndex(indices);
    const mesh=new THREE.Mesh(geo,material);
    mesh.name=name;
    parent.add(mesh);
    return geo;
  }
  return {box,beam,brace,wheel,cab,finish};
}

// The two fascia panels share one texture and the existing bridge draw.
function bridgeSigns(){
  return tex(1024,256,g=>{
    const painted=g.createLinearGradient(0,0,0,160);
    painted.addColorStop(0,'#375363');painted.addColorStop(.16,'#182d40');
    painted.addColorStop(1,'#111c2e');g.fillStyle=painted;g.fillRect(0,0,1024,161);
    g.strokeStyle='#a0bfbb';g.lineWidth=3;g.strokeRect(10,10,1004,139);
    for(const x of [24,1000])for(const y of [24,134]){
      g.fillStyle='#889398';g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fill();
    }
    // River Line mark repeated on the train and the bridge.
    for(let i=0;i<3;i++){
      g.fillStyle='#ff8f48';g.fillRect(80+12*i,43+28*i,114-16*i,16);
    }
    g.fillStyle='#e2f4f6';g.font='bold 102px sans-serif';
    g.textAlign='center';g.fillText('R I V E R   L I N E',590,116,730);
    g.fillStyle='#151c24';g.fillRect(0,160,1024,96);
    g.fillStyle='#f6b74d';
    for(let x=-96;x<1120;x+=128){
      g.beginPath();g.moveTo(x,165);g.lineTo(x+63,165);
      g.lineTo(x+148,251);g.lineTo(x+85,251);g.fill();
    }
  });
}

function viaduct(root,material){
  const {box,beam,brace,finish}=steelwork();
  const steel=0x365769,trim=0x93a6ae,shadow=0x202635,concrete=0x9c8e86;
  box(0,9.42,0,440,.68,5.84,concrete);
  // Ballast bed, concrete sleepers and the dark maintenance walkways.
  box(0,9.775,0,440,.038,3.52,0x332f35);
  for(let i=-45;i<=45;i++)box(i*.68,9.817,0,.208,.08,2.52,0x736d69);
  for(const side of [-1,1]){
    for(const x of [17,48,79,110,141,172,203]){
      box(x*side,4.27,0,2.15,8.54,4.1,concrete);
      box(x*side,8.44,0,4.8,.86,6.43,concrete);
      box(x*side,8.94,0,3.7,.25,5.03,shadow);
      box(x*side,.43,0,2.65,.86,4.6,shadow);
      if(x===17){
        // Pier cap bearings, chamfered shoulders and recessed light wells.
        for(const k of [-1,1]){
          box(x*side,8.2,k*3.23,4.66,.13,.11,shadow);
          box(x*side,8.55,k*3.22,4.8,.073,.09,trim);
          box(x*side,4.26,k*2.068,.63,7.34,.052,0x474758);
          box(x*side,4.26,k*2.10,.085,7.15,.034,0xffc77c,0,1.56);
          box(x*side,8.06,k*2.59,1.74,.15,.46,shadow);
          box(x*side,7.94,k*2.56,1.43,.09,.27,0xffe0aa,0,2.2);
        }
      }
      for(const k of [-1,1]){
        beam(x*side,5.7,x*side+k*1.92,8.18,0,.94,3.96,concrete);
        box(x*side+k*.58,4.2,-2.065,.08,7.65,.05,0x635957);
      }
    }
    const z=side*3.06;
    box(0,9.37,z,440,1.59,.39,steel);
    for(const y of [8.58,10.13])box(0,y,z,440,.13,.59,trim);
    box(0,9.86,z+side*.22,102,.062,.084,shadow);
    box(0,9.01,z+side*.22,102,.054,.09,trim);
    box(0,9.96,side*2.35,102,.096,1.11,0x48535d);
    box(0,8.71,z+.21*side,102,.071,.05,0xffb76a,0,2.45);
    box(0,10.76,z,108,.062,.08,trim);
    for(let i=-32;i<=32;i++){
      box(i*1.6,9.32,z,.078,1.42,.52,0x54707d);
      box(i*1.6,10.46,z,.062,.69,.075,trim);
      if(i%3===0){
        box(i*1.6,9.36,z+side*.273,.29,1.48,.061,0x465560);
        for(const y of [8.86,9.76])box(i*1.6,y,z+side*.32,.105,.106,.057,trim);
      }
    }
    // Through arches with illuminated channels and paired inclined hangers.
    const rise=x=>10.04+9.5*(1-x*x/289);
    for(let i=-24;i<24;i++){
      const x=i*17/24,X=(i+1)*17/24;
      beam(x,rise(x),X,rise(X),z,.74,.64,steel);
      beam(x,rise(x)+.38,X,rise(X)+.38,z,.11,.77,trim);
      beam(x,rise(x)-.36,X,rise(X)-.36,z,.088,.72,shadow);
      beam(x,rise(x),X,rise(X),z+side*.325,.09,.041,0x80e0ff,2.45);
      if(i%4===0){
        const pin=x+17/12,top=rise(pin)-.25;
        for(const dir of [-1,1]){
          const foot=pin+dir*17/12;
          beam(foot,10.1,pin,top,z,.084,.084,trim);
          beam(foot,10.1,foot+(pin-foot)*.14,10.1+(top-10.1)*.14,z,.144,.15,steel);
        }
        box(x,10.27,z,.38,.33,.29,shadow);
        box(pin,top,z,.38,.62,.46,steel);
        box(pin,top-.17,z+.24*side,.164,.164,.082,trim);
        box(x,10.29,z+.16*side,.146,.135,.056,trim);
      }
    }
    box(0,20,z,.28,.2,.26,0xff3915,0,4);
    box(0,9.92,side*.76,440,.16,.16,trim);
    for(let i=-3;i<=3;i++)if(i)box(i*4.55,9.31,z+.34*side,.65,.14,.12,0xffe0ac,0,2.95);
    // Recessed, backlit steel nameboard proud of the welded stiffeners.
    box(0,9.38,z+side*.4,6.6,1.12,.18,shadow);
    for(const y of [8.82,9.94])box(0,y,z+side*.5,6.65,.068,.09,trim);
    for(const x of [-11,11])box(x,9.36,z+side*.4,2.51,.83,.18,shadow);
  }
  for(let i=-5;i<=5;i++){
    box(i*3.08,8.88,0,.38,.68,6.06,shadow);
    box(i*3.08,8.53,0,.52,.075,6.06,trim);
    if(i<5){
      const x=i*3.08;
      brace(x,8.64,-2.95,x+3.08,8.64,2.95,.109,steel);
      brace(x,8.76,2.95,x+3.08,8.76,-2.95,.109,steel);
    }
    if(i%2===0)box(i*3.08,8.47,0,.19,.061,1.6,0xffe1ae,0,2.6);
  }
  for(let i=-2;i<=2;i++){
    const x=i*4.25,h=19.44-.594*i*i;
    box(x,h,0,.26,.35,6.12,steel);
    if(i<2){
      const next=19.44-.594*(i+1)**2;
      brace(x,h,-3.06,x+4.25,next,3.06,.143,steel);
      brace(x,h+.13,3.06,x+4.25,next+.13,-3.06,.143,trim);
    }
  }
  // Contact wire, messenger cable and droppers above the track centre.
  box(0,15.32,0,440,.044,.041,shadow);
  for(let x=-208;x<=208;x+=32){
    for(const s of [-1,1]){
      box(x,13.02,s*2.66,.135,6.62,.125,steel);
      beam(x,16.16,x+s*1.86,16.16,s*2.66,.14,.14,steel);
      beam(x,15.09,x+s*1.72,16.16,s*2.66,.095,.09,steel);
    }
    box(x,16.16,0,.17,.17,5.54,steel);
    for(let j=-4;j<4;j++){
      const h=k=>15.58+.036*k*k;
      beam(x+16+4*j,h(j),x+20+4*j,h(j+1),0,.037,.037,shadow);
      box(x+16+4*j,(h(j)+15.32)*.5,0,.031,h(j)-15.32,.031,shadow);
    }
  }
  return finish(root,'River line viaduct',material);
}

// Front glazing occupies the last row of the same colour/mask atlas.
function cabGlass(g,random){
  g.save();g.translate(0,960);
  g.fillStyle='#101720';g.fillRect(0,0,2048,320);
  const glass=g.createLinearGradient(0,20,0,305);
  for(const [k,c] of [[0,'#1d2532'],[.29,'#586781'],[.55,'#363f52'],[.88,'#141e26'],[1,'#10141d']])
    glass.addColorStop(k,c);
  function pane(x,y,w,h,r){
    g.save();g.fillStyle=glass;
    g.beginPath();g.roundRect(x,y,w,h,r);
    g.fill();g.strokeStyle='#637187';g.lineWidth=3;g.stroke();g.clip();
    g.fillStyle='#15192088';
    for(let i=0;i<12;i++)g.fillRect(x+i*w/12,y+h*(.32+random()*.39),w/12+1,h);
    g.fillStyle='#b0cce922';
    g.beginPath();g.moveTo(x+45,y);g.lineTo(x+w*.57,y);g.lineTo(x+w*.56-105,y+h);g.lineTo(x-60,y+h);g.fill();
    g.globalCompositeOperation='destination-out';g.fillStyle='#000000a0';g.fillRect(x,y,w,h);
    g.restore();
  }
  pane(681,75,686,220,25);
  for(const side of [-1,1]){
    g.save();g.translate(1024,0);g.scale(side,1);
    pane(366,75,312,219,19);
    pane(697,79,280,215,12);
    g.fillStyle='#131c26';g.fillRect(762,79,10,217);
    g.fillStyle='#8296a3';g.fillRect(987,6,9,304);
    g.fillStyle='#2d3743';g.fillRect(956,158,14,118);
    g.fillStyle='#151c25';
    for(let j=0;j<5;j++)g.fillRect(439,19+j*8,184,5);
    g.strokeStyle='#0b1017';g.lineWidth=7;g.lineCap='round';
    g.beginPath();g.moveTo(211,314);g.lineTo(82,183);g.lineTo(47,168);g.stroke();
    g.lineWidth=9;g.beginPath();g.moveTo(14,108);g.lineTo(124,256);g.stroke();
    g.restore();
  }
  g.fillStyle='#040810';g.fillRect(788,11,472,55);
  g.textAlign='center';g.fillStyle='#ffba51';g.font='bold 42px monospace';g.fillText('R2  RIVER MARKET',1024,52);
  g.fillStyle='#1d25386b';
  for(let i=0;i<13;i++)g.fillRect(788,11+4*i,472,1);
  g.restore();
}

// Stainless cladding, painted belt line, gaskets and door hardware. The
// translucent part of the atlas marks glass for the reflection shader.
// A separate interior plane in the shader gives seated passengers and grab
// rails parallax behind the fixed seals. Rows align with the carriage atlas.
function interiorMap(random){
  return tex(2048,512,g=>{
    for(let car=0;car<3;car++){
      g.save();g.scale(1,.4);g.translate(0,car*320);
      const rect=(x,y,w,h,c,r=0)=>{
        g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
      };
      for(let bay=0;bay<13;bay++){
        const x=24+bay*155,y=53;
        if(bay===2||bay===10){
          for(const dx of [18,119])rect(x+dx,31,3,163,'#cca46b');
          rect(x+2,138,140,41,'#242f3c');
          continue;
        }
        for(let i=0;i<125;i+=47){
          const a=x+i+18;
          if(random()<.52){
            const h=y+55+random()*21,r=8+random()*3;
            g.fillStyle=['#202332','#39323b','#312631','#514138'][random()*4|0];
            const lean=random()*12-6;
            g.beginPath();g.ellipse(a+lean,h,r,r*1.29,random()*.56-.28,0,Math.PI*2);g.fill();
            if(random()<.4)rect(a-r,h,r*1.62,19,g.fillStyle,7);
            rect(a-5+lean*.45,h+7,10,10,g.fillStyle,2);
            if(random()<.36)g.fillStyle='#6c5856';
            g.beginPath();g.ellipse(a,h+35,21,22,0,0,Math.PI*2);g.fill();
          }
          rect(a-21,y+92,36,34,'#151f2d',8);
          rect(a-17,y+94,28,3,'#8b725e',2);
        }
        if(bay%2===0){
          rect(x+121,y-5,3,125,'#352e2f');rect(x+122,y-5,1,125,'#ffd793');
          for(const dx of [36,92]){
            rect(x+dx,y-6,2,25,'#312936');
            g.strokeStyle='#d8baa5';g.lineWidth=2;g.beginPath();
            g.arc(x+dx+1,y+24,6,0,Math.PI*2);g.stroke();
          }
        }
      }
      g.restore();
    }
  });
}

function carriageMap(random){
  return tex(2048,1280,(g,w)=>{
    for(let car=0;car<3;car++){
      g.save();g.translate(0,320*car);
      const shell=g.createLinearGradient(0,0,0,320);
      for(const [k,color] of [[0,'#263346'],[.04,'#58677e'],[.09,'#d9dce1'],[.22,'#acb9c6'],
        [.59,'#758293'],[.67,'#d8dcdf'],[.78,'#899099'],[.95,'#4b5662'],[1,'#192533']])
        shell.addColorStop(k,color);
      g.fillStyle=shell;g.fillRect(0,0,w,320);
      for(let i=0;i<3000;i++){
        g.fillStyle=i%2?'#ebf9ff11':'#0f1c2513';
        g.fillRect(random()*w,random()*320,random()*300,.6);
      }
      const rect=(x,y,width,height,color,r=0)=>{
        g.fillStyle=color;g.beginPath();g.roundRect(x,y,width,height,r);g.fill();
      };
      rect(0,40,w,149,'#0b1626');
      rect(0,189,w,7,'#edd8b4');
      rect(0,196,w,13,'#f06322');
      rect(0,209,w,4,'#a32712');
      for(let i=0;i<6;i++){
        rect(0,257+i*7,w,2,'#1b2333aa');rect(0,259+i*7,w,1,'#fff7d697');
      }
      // Vary the seating and overhead lighting in each bay. Keep the
      // proportions of heads, shoulders and seat backs in metres.
      function window(x,y,width,height,door){
        rect(x-5,y-5,width+10,height+10,'#687281',13);
        rect(x-4,y-4,width+8,height+8,'#070f1b',12);
        g.save();rect(x,y,width,height,'#18212c',9);g.clip();
        const warm=random()>.23;
        const lit=g.createLinearGradient(x,y,x,y+height);
        for(const [k,c] of [[0,'#4b3934'],[.16,warm?'#fff1bf':'#e8f2ff'],[.25,warm?'#e2b582':'#b4c6d9'],
          [.63,warm?'#82634f':'#5f676f'],[1,'#191c26']])lit.addColorStop(k,c);
        g.fillStyle=lit;g.fillRect(x,y,width,height);
        const shade=random();
        rect(x+4,y+10,width-8,5,'#fffcdb',2);
        rect(x+3,y+26,width-6,3,'#50464695');
        rect(x+3,y+32,width-6,1,'#ffefcb');
        rect(x+8,y+41,width-16,40,'#3839497a',6);
        if(!door){
          rect(x+width*.77,y,3,height,'#54443a');
          rect(x+width*.77,y,1,height,'#ffdea5');
          if(shade<.4)rect(x,y,width,5+shade*63,'#443c3dda');
        }
        rect(x,y,width,height,'#141e382c');
        g.globalCompositeOperation='destination-out';
        g.fillStyle='#000000b0';g.fillRect(x,y,width,height);
        g.restore();
      }
      for(let i=0;i<13;i++){
        const x=24+155*i;
        if(i===2||i===10){
          rect(x-13,24,166,282,'#293344',3);
          rect(x-9,28,158,274,'#e25b1b',3);
          for(let j=0;j<2;j++){
            const a=x+j*79;
            rect(a-7,29,74,265,'#ff8c442b');
            window(a+3,52,53,113,true);
            rect(a+6,177,47,4,'#ffeebc');rect(a+19,192,19,3,'#423637');
            rect(a+7,275,47,5,'#722b1d');
          }
          rect(x+68,28,5,274,'#202735');rect(x-7,304,155,5,'#c9d2d7');
          rect(x+59,12,24,8,'#e5e9cb',3);
        }else{
          window(x,53,140,122,false);
          rect(x-7,15,1,293,'#0a1e2452');
          for(const y of [21,231,285])rect(x-9,y,4,4,'#444753',2);
        }
      }
      // Amber LED destination panel, fleet markings and recessed emergency releases.
      rect(1120,54,128,38,'#070f1b',3);
      g.font='bold 15px monospace';g.fillStyle='#ffae44';
      g.fillText('R2  DOWNTOWN',1128,79);
      for(let y=57;y<90;y+=3)rect(1123,y,121,1,'#17171b44');
      g.font='bold 27px sans-serif';g.fillStyle='#1a3144';g.fillText('RIVER LINE',952,242);
      for(let i=0;i<3;i++)rect(914+i*4,220+i*7,30-i*4,4,'#d64416',2);
      for(const x of [45,1844]){
        g.font='bold 18px monospace';g.fillStyle='#152137';g.fillText('RL  40'+(7+car),x,239);
      }
      for(const x of [505,1530]){
        rect(x,221,21,25,'#293442',2);rect(x+4,225,13,8,'#e64218',2);
      }
      // Runoff collects below the belt moulding and at the lower seams.
      for(let i=0;i<580;i++){
        const x=random()*w,y=212+random()*68;
        g.fillStyle=i%2?'#19162317':'#eadcb91c';
        g.fillRect(x,y,.5+random()*2.5,random()*(310-y));
      }
      g.restore();
    }
    cabGlass(g,random);
  });
}

// Each car has rolled shoulders, a recessed window band and a folded sill.
// The side texture follows the actual profile, including on the reverse face.
function coachSide(x,side,row){
  const profile=[[10.55,1.24,1],[10.71,1.43,.948],[11.46,1.51,.69],
    [11.61,1.51,.59],[11.64,1.485,.585],[12.93,1.485,.129],[12.95,1.51,.123],
    [13.17,1.47,.069],[13.38,1.28,.012],[13.44,1.12,0]];
  const pos=[],uv=[],indices=[];
  for(const [y,r,f] of profile){
    const i=pos.length/3;
    for(const k of [-1,1]){
      pos.push(x+k*side*9,y,r*side);
      uv.push((k+1)*.499+.001,1-(row+.003+.994*f)/4);
    }
    if(i)indices.push(i-2,i-1,i,i,i-1,i+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function equipment(parts,x,index){
  const {box,beam}=parts;
  box(x,11.96,0,18,2.73,2.2,0x707b8b);
  box(x,13.39,0,17.95,.105,2.32,0x69778a);
  box(x,10.39,0,16.8,.52,2.42,0x202434);
  for(const s of [-1,1]){
    const bogie=x+s*6.26;
    box(bogie,10.56,0,2.97,.34,2.68,0x161c24);
    for(const dx of [-.92,.92]){
      box(bogie+dx,10.4,0,.16,.16,2.61,0x25262a);
      for(const side of [-1,1])parts.wheel(bogie+dx,side);
    }
    box(x+s*3.96,13.59,0,3.76,.34,2.02,0x626c78);
    box(x+s*3.96,13.78,0,3.68,.068,2.08,0x8d9aac);
    for(const k of [-1,1]){
      for(let j=0;j<3;j++)
        box(x+s*3.96,13.52+j*.073,k*1.02,2.94,.04,.04,0x212636);
      box(bogie,10.43,k*1.36,2.71,.16,.095,0x46505a);
      for(const dx of [-.92,.92]){
        box(bogie+dx,10.39,k*1.395,.33,.32,.13,0x242a37);
        box(bogie+dx,10.39,k*1.479,.185,.188,.042,0x726d67);
        beam(bogie+dx,10.37,bogie+dx*.51,10.59,k*1.41,.075,.091,0x8a7968);
      }
      box(x+s*1.64,10.44,k*1.22,2.48,.48,.19,0x4a5262);
      for(let j=0;j<4;j++)
        box(x+s*(.78+j*.54),10.45,k*1.326,.41,.28,.035,0x222830);
    }
  }
  if(index<2){
    box(x+9.25,11.84,0,.52,2.59,2.6,0x212230);
    for(let j=0;j<5;j++)box(x+9.05+.1*j,11.88,0,.038,2.61,2.68,0x454854);
  }
  if(Math.abs(index)===1){
    box(x,13.54,0,2.16,.18,1.53,0x313844);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)box(x+s*.73,13.69+j*.082,0,.18,.057,1.23,0x7f4631);
      beam(x-.77,13.88,x+1.1,14.48,s*.45,.091,.074,0xdc6432);
      beam(x+1.1,14.48,x-.36,15.25,s*.45,.058,.069,0x242939);
    }
    box(x-.36,15.273,0,.21,.094,1.85,0x171c22);
  }
}

// Orthographically project the actual front truss onto a small mask once.
// The carriages sample it along the sun and reflected eye rays as they pass.
function trussMask(geo){
  const p=geo.attributes.position;
  const mask=tex(2048,512,(ctx,w,h)=>{
    ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#fff';ctx.beginPath();
    for(let i=0;i<geo.index.count;i+=3){
      const a=geo.index.getX(i),b=geo.index.getX(i+1),c=geo.index.getX(i+2);
      if(Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<2.4)continue;
      const x=j=>w/2+p.getX(j)*32,y=j=>h-(p.getY(j)-6)*32;
      if((x(b)-x(a))*(y(c)-y(a))<=(y(b)-y(a))*(x(c)-x(a)))continue;
      ctx.moveTo(x(a),y(a));ctx.lineTo(x(b),y(b));ctx.lineTo(x(c),y(c));ctx.closePath();
    }
    ctx.fill();
  });
  mask.colorSpace=THREE.NoColorSpace;
  return mask;
}

// Deflect the suspended body at the same rail joints for each carriage,
// leaving axles and the pantograph contact strip on their running surfaces.
function suspension(material,offset,truss,wheels=false){
  const install=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-rail';
  material.onBeforeCompile=shader=>{
    install(shader);
    shader.uniforms.trainX=offset;
    shader.uniforms.truss=truss;
    shader.fragmentShader='uniform sampler2D truss;\n'+shader.fragmentShader;
    const header=wheels?'attribute float axle;\n':'';
    shader.vertexShader=header+'uniform float trainX;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float center=18.5*clamp(floor(position.x/18.5+.5),-2.,2.);
      float joint=(center+trainX)*.62;
      float sprung=smoothstep(10.42,10.78,position.y)*(1.-smoothstep(13.88,15.24,position.y));
      transformed.y+=sprung*(.012*sin(joint)+.0013*(position.x-center)*sin(joint*.69));
      transformed.z+=sprung*.009*(position.y-10.5)*sin(joint*.57);
      ${wheels?`
      if(axle!=0.){
        vec2 hub=vec2(axle,10.4);
        float a=trainX/.4;
        transformed.xy=hub+mat2(cos(a),-sin(a),sin(a),cos(a))*(position.xy-hub);
      }`:''}
    `);
  };
}

export function railCrossing(scene,atmosphere,random,uniforms){
  const root=new THREE.Group();
  scene.add(root);
  const train=new THREE.Group(),faces=[],parts=steelwork(),offset={value:0};
  uniforms.railX=offset;
  const signs=bridgeSigns();
  const bridge=atmosphere(new THREE.MeshBasicMaterial({vertexColors:true}),uniforms,`
    vec3 q=worldPos-vec3(0.,0.,crossingZ);
    // Vertical mineral streaks, aggregate, expansion joints and damp pier feet.
    vec2 uv=vec2(q.x+q.z*.82,q.y);
    vec3 patina=texture2D(fields,uv*vec2(.49,.027)).rgb;
    float finish=.64+.38*patina.b+.21*patina.g;
    if(q.y<8.45){
      float form=smoothstep(0.,.036,abs(mod(q.y,1.25)-.625));
      finish*=(.67+.33*form)*(.42+.58*smoothstep(.04,1.7,q.y));
    }else if(q.y<10.16){
      // Occlusion beneath the flange and beside each welded stiffener.
      float edge=abs(mod(q.x+.8,1.6)-.8);
      finish*=(.49+.51*smoothstep(.02,.26,edge))*(.53+.47*smoothstep(0.,.38,10.12-q.y));
      float stain=(1.-smoothstep(.05,.22,edge))*(1.-smoothstep(8.6,9.48,q.y));
      outgoingLight+=vec3(.067,.018,.004)*stain*patina.b;
    }
    float nose=q.x-railX-48.8;
    float contact=(1.-smoothstep(47.,50.,abs(q.x-railX)))*(1.-smoothstep(1.2,3.,abs(q.z)));
    finish*=1.-.72*contact*smoothstep(9.3,10.,q.y)*(1.-smoothstep(10.,11.,q.y));
    outgoingLight*=mix(finish,1.,step(1.,max(outgoingLight.r,outgoingLight.b)));
    outgoingLight+=vec3(.8,.68,.45)*smoothstep(-.6,1.,nose)*exp(-.17*abs(nose)-abs(q.y-10.56)*1.32);
    outgoingLight+=vec3(.15,.074,.024)*exp(-4.*abs(q.y-8.71));
    if(abs(abs(q.z)-3.55)<.006){
      vec2 label=vec2(.5+sign(q.z)*q.x/6.6,.6875+(q.y-9.38)*.54);
      if(abs(q.x)<3.31){
        vec3 ink=texture2D(bridgeSigns,label).rgb;
        outgoingLight=ink*(.68+1.3*smoothstep(.32,.81,ink.g));
      }else{
        vec2 warning=vec2((abs(q.x)-9.75)/2.5,.188+(q.y-9.36)*.44);
        outgoingLight=texture2D(bridgeSigns,warning).rgb*(.78+.32*patina.b);
      }
    }
    if(q.y>19.87&&abs(q.x)<.16)
      outgoingLight*=.22+1.48*pow(.5+.5*cos(railClock*4.8),12.);
  `);
  const applyBridge=bridge.onBeforeCompile;
  bridge.onBeforeCompile=shader=>{
    applyBridge(shader);
    shader.uniforms.bridgeSigns={value:signs};
    shader.fragmentShader='uniform sampler2D bridgeSigns;\n'+shader.fragmentShader;
  };
  const truss={value:trussMask(viaduct(root,bridge))};
  uniforms.railShadow=truss;
  bridge.addEventListener('dispose',()=>{truss.value.dispose();signs.dispose();});
  const shade=`
    float railZ=worldPos.z-crossingZ;
    vec2 uvRail=worldPos.xy+sunDir.xy*(3.06-railZ)/sunDir.z;
    float outside=1.-smoothstep(28.,32.,abs(uvRail.x));
    float occluded=texture2D(truss,vec2(.5,.0)+(uvRail-vec2(0.,6.))/vec2(64.,16.),1.3).r;
    outgoingLight*=1.-.49*outside*occluded;
  `;
  root.add(train);
  for(let i=-2;i<=2;i++){
    const x=i*18.5;
    equipment(parts,x,i);
    for(const s of [-1,1])faces.push(coachSide(x,s,(i+2)%3));
  }
  parts.cab(1,faces);parts.cab(-1,faces);
  const hardware=atmosphere(new THREE.MeshBasicMaterial({vertexColors:true}),uniforms,shade+`
    vec3 wear=texture2D(fields,vec2(worldPos.x-railX,worldPos.y)*vec2(.22,.38)).rgb;
    outgoingLight*=.86+.14*wear.b+.09*wear.g;
    outgoingLight*=.54+.46*smoothstep(10.2,11.18,worldPos.y);
  `);
  suspension(hardware,offset,truss,true);
  parts.finish(train,'River line train',hardware);
  const interior=interiorMap(random);
  const windows=atmosphere(new THREE.MeshStandardMaterial({
    map:carriageMap(random),roughness:.32,metalness:.48,envMapIntensity:.65
  }),uniforms,`
    // Reflected skyline slides across the glass in world space. Glazing
    // masks are packed in the atlas alpha to avoid a transparent pass.
    float glass=clamp((1.-diffuseColor.a)*1.5,0.,1.);
    vec3 v=normalize(worldPos-cameraPosition);
    vec3 wn=inverseTransformDirection(normal,viewMatrix);
    vec3 reflectedRay=reflect(v,wn);
    float angle=1.-abs(dot(v,wn));
    float u=worldPos.x+16.*v.x/max(.25,abs(v.z));
    float skyline=smoothstep(.05,.26,abs(fract(u*.046)-.5));
    float post=1.-smoothstep(.05,.12,abs(fract(u*.38)-.5));
    vec2 slope=v.xy/max(.32,abs(v.z));
    vec2 cabinUv=vMapUv+vec2(sign(wn.z)*slope.x/18.,slope.y/11.56)*.37;
    vec4 cabin=texture2D(interiorMap,cabinUv);
    float sideGlass=step(.25,vMapUv.y);
    vec3 passenger=mix(diffuseColor.rgb,cabin.rgb,cabin.a*sideGlass);
    passenger*=1.11+.51*smoothstep(.6,.92,passenger.r);
    vec3 skyTint=vec3(.25,.29,.46)*(.19+skyline*.48-.12*post);
    skyTint+=air(reflectedRay)*.19;
    vec2 mirror=worldPos.xy+reflectedRay.xy*(3.06-abs(worldPos.z-crossingZ))/max(.14,abs(reflectedRay.z));
    float reflectedFrame=texture2D(truss,(mirror-vec2(-32.,6.))/vec2(64.,16.),1.1).r;
    skyTint*=1.-.91*reflectedFrame*(1.-smoothstep(28.,32.,abs(mirror.x)));
    // Fine moisture and a thin specular edge along the rolled shoulders.
    vec2 metalUv=vec2(worldPos.x-railX,worldPos.y);
    float bead=texture2D(fields,metalUv*.24).r;
    float catchLight=pow(max(.0,dot(reflectedRay,sunDir)),32.);
    skyTint+=vec3(.52,.31,.17)*(catchLight+.18*smoothstep(.78,.96,bead));
    vec3 reflected=mix(passenger,skyTint,.19+.52*angle);
    outgoingLight=mix(outgoingLight*.67+diffuseColor.rgb*(.36+.24*skyline),reflected,glass);
    outgoingLight+=vec3(.54,.32,.14)*catchLight*(1.-glass)*(.68+.32*bead);
    outgoingLight+=vec3(.1,.071,.031)*smoothstep(.78,1.,diffuseColor.r);
  `+shade);
  const applyGlass=windows.onBeforeCompile;
  windows.onBeforeCompile=shader=>{
    applyGlass(shader);
    shader.uniforms.interiorMap={value:interior};
    shader.fragmentShader='uniform sampler2D interiorMap;\n'+shader.fragmentShader;
  };
  windows.addEventListener('dispose',()=>interior.dispose());
  suspension(windows,offset,truss);
  const skin=new THREE.Mesh(mergeGeometries(faces),windows);
  skin.name='River line carriages';
  train.add(skin);
  // Release the train on approach. After departure the wheels and the
  // carriages follow simulation time even when the player brakes.
  let departure;
  return (distance,time)=>{
    const gap=crossingMetres-distance;
    root.position.z=gap;
    root.visible=gap<420&&gap> -210;
    if(gap<=214)departure??=time;
    offset.value=train.position.x=-87.5+15*(time-(departure??time));
    train.visible=offset.value<165;
    return gap;
  };
}
