// Background props live under their own room or furniture, so cuts, moving
// doors and scrolling rooms carry their details with them.
import {THREE, TAU, onUpdate} from './core.js';
import {grp, M, plane, tex, mat, glow, box} from './models.js';
import {parts} from './model-detail.js';

const quarter=Math.PI/2, brass=0xc4914c, walnut=0x644029, iron=0x2b3039;

// A moving detail on the right monitor. Update only the last candle and
// the tape, and keep the chart the scene already drew.
export function ticker(map){
  const c=map.g, background=c.getImageData(0,0,512,320);
  let last=-1;
  onUpdate((dt,t)=>{
    const frame=Math.floor(t*5);
    if(frame===last)return;
    last=frame;
    c.putImageData(background,0,0);
    c.fillStyle='#0b1827';c.fillRect(0,283,512,37);
    for(let i=0;i<42;i++){
      const n=i+frame,h=3+Math.pow(Math.sin(n*4.99),6)*25+5*Math.sin(n*.34)**2;
      c.fillStyle=Math.sin(n*.38)>0?'#4dc997':'#e66471';
      c.fillRect(8+i*12,318-h,8,h);
    }
    const y=155+38*Math.sin(.76*t)+14*Math.sin(t*4);
    c.fillStyle='#66e3aa';c.fillRect(0,y,512,1);
    c.fillStyle='#174c44';c.fillRect(405,y-13,107,26);
    c.fillStyle='#e1ffe7';c.font='bold 20px monospace';c.textAlign='center';
    c.fillText((148-y*.035).toFixed(2),459,y+7);
    map.needsUpdate=true;
  });
}

export function gameShelves(scene,desk,neon){
  const p=parts(), colors=[0x8263ad,0xc96b56,0x306b8a,0xd2a745,0x39806c];
  for(const side of [-1,1]){
    const x=side*3.04;
    for(const y of [2.14,3.24]){
      p.box(walnut,1.42,.082,.42,x,y,-5.27);
      for(const k of [-1,1])p.box(iron,.07,.28,.22,x+k*.514,y-.166,-5.37);
      for(let i=0;i<8;i++){
        const h=.282+.096*Math.sin(i*8+y)**2, dx=x+side*(i*.084-.58);
        p.box(colors[(i+(y>3?2:0))%5],.079,h,.28,dx,y+.041+h*.5,-5.272);
        p.box(0xffe1ba,.047,.032,.009,dx,y+.123,-5.128);
      }
      const cx=x+side*.34;
      p.box(0x171c21,.33,.398,.29,cx,y+.24,-5.27);
      for(const [r,h] of [[.099,.177],[.05,.355]]){
        p.drum(0x40435a,r,r,.024,16,cx,y+h,-5.117,quarter);
        p.ring(brass,r,.006,22,cx,y+h,-5.106);
        p.drum(0x131824,r*.44,r*.44,.035,14,cx,y+h,-5.109,quarter);
      }
    }
  }
  p.mount(scene,'Game cases and bookshelf speakers');
  // Honeycomb of acoustic panels with inset LED edging over the bed.
  const trim=parts(),leds=parts();
  for(let i=0;i<9;i++){
    const z=-2.61+i*.595,y=2.58+(i%2)*.343;
    trim.drum(0x101425,.379,.379,.108,6,6.405,y,z,0,0,quarter);
    trim.drum(i%3?0x333956:0x434364,.303,.303,.046,6,6.338,y,z,0,0,quarter);
    leds.drum(i%3?0x68b6db:0x71579c,.331,.331,.017,6,6.351,y,z,0,0,quarter);
  }
  const panel=leds.mount(scene,'Accent light');
  panel.material.emissive.setHex(0x505297);
  onUpdate((dt,t)=>{panel.material.emissiveIntensity=.82+.45*Math.sin(2*t);});
  trim.mount(scene,'Acoustic wall');
  // The headphones hang from a weighted stand next to the PC.
  const q=parts();
  q.drum(iron,.117,.132,.017,18,1.649,1.034,.428);
  q.drum(0x707788,.014,.015,.452,10,1.649,1.259,.428);
  q.box(iron,.054,.028,.157,1.649,1.48,.443);
  q.line(0x292337,.024,[[1.501,1.302,.49],[1.52,1.444,.49],[1.649,1.516,.49],[1.78,1.444,.49],[1.797,1.302,.49]],26);
  for(const k of [-1,1]){
    q.drum(0x12151b,.1,.1,.074,18,1.649+k*.148,1.279,.49,0,0,quarter);
    q.ring(0xb560ad,.076,.009,24,1.649+k*.185,1.279,.49,0,quarter);
  }
  q.line(0x16141a,.006,[[1.8,1.2,.49],[1.825,1.04,.53],[1.972,1.036,.436],[2.155,1.045,.329],[2.243,1.113,.29]],24);
  q.drum(0x323641,.012,.011,.056,10,2.243,1.113,.29,0,0,1.23);
  // Leave all three front intake fans unobstructed in the close-up.
  q.mount(desk,'Headphones and stand',.31,.47).position.x=-.393;
  onUpdate((dt,t)=>{neon.material.emissiveIntensity=2.05+.19*Math.sin(t*2.45);});
}

// Add the sconces to the hallway's existing per-side batches. Each assembly
// disappears with its wall for the cutaway camera.
export function sconces(gold,bulbs,side,z){
  const x=side*2.52;
  gold.push(new THREE.CylinderGeometry(.127,.127,.048,12).rotateZ(quarter).translate(side*2.678,2.28,z));
  gold.push(new THREE.BoxGeometry(.293,.039,.043).translate(side*2.543,2.28,z));
  gold.push(new THREE.CylinderGeometry(.14,.05,.132,10).translate(x,2.341,z));
  gold.push(new THREE.CylinderGeometry(.039,.144,.088,10).translate(x,2.669,z));
  bulbs.push(new THREE.CylinderGeometry(.111,.127,.224,10).translate(x,2.516,z));
  for(let j=0;j<4;j++){
    const a=j*quarter;
    gold.push(new THREE.BoxGeometry(.023,.243,.023).translate(x+.119*Math.sin(a),2.514,z+.119*Math.cos(a)));
  }
}

export function benchTools(scene){
  const p=parts(), steel=0xb0bdc2;
  // Pegboard between the spool and the RAM tray.
  const board=tex(256,160,c=>{
    c.fillStyle='#bc835b';c.fillRect(0,0,256,160);
    for(let y=8;y<160;y+=16) for(let x=8;x<256;x+=16){
      c.fillStyle='#f3be8e'; c.fillRect(x-2,y-1,5,5);
      c.fillStyle='#633c28'; c.fillRect(x-2,y-2,5,5);
    }
  });
  plane(1.04,.65,mat(0xffffff,{map:board}),1.394,1.558,-3.457,scene).castShadow=false;
  for(let i=0;i<5;i++){
    const x=.991+.117*i;
    p.box(steel,.026,.24,.028,x,1.683,-3.419);
    p.drum([0x912d39,0x365353,0xe29a38,0x2c516b,0x436851][i],.035,.044,.187,8,x,1.474,-3.415);
    p.box(iron,.097,.019,.089,x,1.566,-3.422);
  }
  for(const side of [-1,1]){
    p.ring(0x2e4951,.065,.014,15,1.739+side*.071,1.441,-3.403);
    p.box(steel,.024,.305,.015,1.739+side*.014,1.638,-3.397,0,0,side*.387);
  }
  p.drum(brass,.023,.023,.029,9,1.739,1.61,-3.38,quarter);
  // A little colour swatch fan and a cup of pencils.
  for(let i=0;i<5;i++)p.box([0xc64148,0xeba937,0x67aa8d,0x638cd0,0x8863ac][i],.254,.012,.048,-.756,.929+i*.006,-2.456,i*.015,i*.26);
  p.drum(0x428583,.086,.074,.169,14,-1.465,1.004,-2.401);
  for(let i=0;i<6;i++){
    const a=i*2.4;
    p.drum(i%2?0xedb838:0x3a5e87,.009,.009,.27+.03*Math.sin(a),6,-1.465+.044*Math.cos(a),1.133,-2.401+.044*Math.sin(a),.15*Math.sin(a),0,-.19*Math.cos(a));
  }
  p.mount(scene,'Pegboard, tools and swatches');
}

export function windowView(){
  const map=tex(640,480,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#81c8ec');sky.addColorStop(.7,'#f7efce');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(const [x,y] of [[109,118],[422,74],[530,192]]){
      c.fillStyle='#fffef4bc'; c.beginPath();
      for(let i=0;i<6;i++)c.ellipse(x+29*i,y,33,17+12*Math.cos(i*8),0,0,TAU);
      c.fill();
    }
    for(let i=0;i<4;i++){
      c.fillStyle=['#91b6a1','#7a9e72','#70935e','#517b57'][i];
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w;x+=4)c.lineTo(x,280+i*52+41*Math.cos(x*.012+i*4)+12*Math.sin(x*.034+i*2));
      c.lineTo(w,h);c.fill();
    }
    for(const x of [88,175,502,540]){
      c.fillStyle='#765642';c.fillRect(x,301,8,114);
      for(let i=0;i<7;i++){
        c.fillStyle=['#497854','#679655','#84a95f'][i%3]; c.beginPath();
        c.arc(x+28*Math.sin(i*3.5),288+23*Math.cos(i*3.5),26+8*Math.sin(i*7),0,TAU);c.fill();
      }
    }
  });
  return new THREE.MeshBasicMaterial({map,toneMapped:false});
}

export function puppyRoom(scene){
  const p=parts(), drapes=[];
  const linen=mat(0xe8af68,{side:THREE.DoubleSide,roughness:.98});
  for(const x of [-2.9,2.9]){
    p.drum(walnut,.031,.031,2.57,12,x,3.582,-3.739,0,0,quarter);
    p.box(0xfff9de,2.116,.12,.318,x,1.348,-3.843);
    p.box(0xfff9de,1.8,.053,.09,x,2.35,-3.926);
    for(const k of [-1,1]){
      p.drum(brass,.074,.074,.088,12,x+k*1.287,3.582,-3.739,0,0,quarter);
      const geo=new THREE.PlaneGeometry(1,1,24,10);
      const {position,uv}=geo.attributes;
      for(let i=0;i<position.count;i++){
        const u=uv.getX(i),v=1-uv.getY(i);
        position.setXYZ(i,(u-.5)*(.49-.17*Math.sin(v*2.9))+.07*k*Math.sin(3*v),-2.407*v,
          .06*Math.sin(u*TAU*4)+v*.036);
      }
      geo.computeVertexNormals();
      const panel=M(geo,linen,x+k*.859,3.552,-3.744,scene);
      panel.name='Linen curtain';
      panel.castShadow=false;
      drapes.push(panel);
      for(let j=-2;j<=2;j++)p.ring(brass,.056,.009,10,x+k*.859+.102*j,3.565,-3.739,0,quarter);
    }
  }
  // Leads hang from paw-shaped hooks on the left wall.
  p.box(walnut,.103,.246,1.73,-4.936,1.646,-.833);
  for(let j=0;j<3;j++){
    const z=-1.358+j*.523;
    p.drum(brass,.07,.07,.143,12,-4.845,1.646,z,0,0,quarter);
    for(let i=-1;i<=1;i++)p.drum(brass,.025,.025,.042,8,-4.86,1.722+.022*(1-Math.abs(i)),z+i*.061,0,0,quarter);
    p.line([0x9c4736,0x2f7685,0xe2a537][j],.021,[[-4.82,1.6,z-.064],[-4.82,1.72,z],[-4.82,1.59,z+.068],[-4.82,.826+.11*j,z+.083],[-4.82,.702+.11*j,z],[-4.82,.856+.11*j,z-.07],[-4.82,1.6,z-.064]],28);
  }
  p.mount(scene,'Curtain hardware and leads');
  onUpdate((dt,t)=>{
    for(let i=0;i<drapes.length;i++){
      const sway=.023*Math.sin(t*1.87+i*.65)+.011*Math.sin(t*3.32+i);
      drapes[i].rotation.x=-.026-sway;
      drapes[i].rotation.z=sway*.52;
    }
  });
}

export function wallClock(parent,x,y,z,r,yaw=0){
  const g=grp(x,y,z,parent);g.rotation.y=yaw;g.scale.setScalar(r);
  const p=parts();
  p.drum(0xffedc4,.94,.94,.091,42,0,0,0,quarter);
  p.ring(brass,.955,.069,48);
  for(let i=0;i<60;i++){
    const a=i*TAU/60;
    p.box(iron,i%5?.013:.046,i%5?.052:.149,.014,.814*Math.sin(a),.814*Math.cos(a),.057,0,0,-a);
  }
  for(const [a,h] of [[-2.26,.455],[.95,.67]])p.box(iron,.05,h,.036,.5*h*Math.sin(a),.5*h*Math.cos(a),.092,0,0,-a);
  p.drum(walnut,.085,.085,.153,14,0,0,.109,quarter);
  p.mount(g,'Wall clock');
  const hand=box(.026,.98,.027,mat(0xad352a),0,0,.131,g);
  hand.geometry.translate(0,.319,0);
  hand.castShadow=false;
  hand.name='Sweep hand';
  onUpdate((dt,t)=>{hand.rotation.z=-t*TAU/60;});
}

export function den(scene,door){
  const p=parts();
  for(const x of [.357,1.045])for(const [y,h] of [[.65,.9],[1.976,1.19]]){
    p.box(0x512711,.489,h,.025,x,y,.049);
    for(const k of [-1,1]){
      p.box(0x824728,.035,h,.041,x+k*.252,y,.066);
      p.box(0x824728,.536,.032,.041,x,y+k*h*.5,.066);
    }
  }
  p.box(brass,.092,.269,.052,1.251,1.24,.054);
  const panels=p.mount(door,'Raised door panels');
  const reverse=panels.clone();
  reverse.scale.z=-1;
  door.add(reverse);
  const q=parts();
  for(let i=0;i<10;i++)q.box(0x814d32,.044,.927,.052,-5.4+i*1.18,.513,-4.407);
  q.box(0x966337,12,.069,.117,0,1.037,-4.428);
  // Books, a record sleeve and a turntable on a low walnut console.
  q.box(walnut,1.9,.57,.57,-5.607,.421,-2.142,0,quarter);
  q.box(0xa57249,2,.085,.63,-5.606,.738,-2.142,0,quarter);
  for(let i=0;i<11;i++){
    const h=.39+.055*Math.cos(i*3);
    q.box([0x85504b,0x385753,0x805629][i%3],.381,h,.058,-5.596,.78+h*.5,-2.318-i*.065);
  }
  q.box(0x291e16,.47,.083,.63,-5.583,.817,-1.762);
  q.drum(0x17191f,.209,.209,.036,32,-5.59,.869,-1.735);
  q.drum(0xc07c3b,.065,.065,.04,20,-5.59,.872,-1.735);
  q.mount(scene,'Listening corner');
  wallClock(scene,-2.64,2.43,-4.386,.382);
}

export function kitchenLife(s){
  const p=parts(), silver=0xa9b6bd;
  for(const [i,x] of [-1.4,-.8,-.25].entries()){
    const metal=i===1?0xbe6d3c:silver;
    for(const side of [-1,1]){
      p.line(metal,.013,[[x+.179*side,1.302,-4.45],[x+.259*side,1.323,-4.467],
        [x+.249*side,1.273,-4.47],[x+.19*side,1.262,-4.45]],10);
    }
    p.ring(silver,.197,.012,26,x,1.351,-4.45,quarter);
    if(i===1)p.drum(0x904424,.19,.19,.01,22,x,1.352,-4.45);
    else{
      p.drum(silver,.083,.197,.052,22,x,1.382,-4.45);
      p.drum(iron,.048,.024,.039,12,x,1.425,-4.45);
    }
  }
  // A knife rail, a folded tea towel and brass hooks under the cupboards.
  p.box(walnut,1.26,.119,.074,-2.785,1.796,-4.89);
  for(let i=0;i<4;i++){
    const x=-3.272+i*.222;
    p.box(silver,.106-i*.013,.284-.02*i,.015,x,1.667,-4.835);
    p.box(iron,.049,.176,.033,x+.026,1.87,-4.821);
    for(const y of [1.826,1.916])p.drum(brass,.009,.009,.01,7,x+.026,y,-4.802,quarter);
  }
  p.box(0xe9dbb5,.398,.37,.028,-1.145,.493,-3.831);
  for(let j=0;j<3;j++)p.box(0x8c372f,.398,.012,.005,-1.145,.34+j*.025,-3.813);
  p.mount(s,'Pans, lids and knife rail',.32,.37);

  // Steam curls above the uncovered pot. One transparent batch, no lights.
  const puff=tex(64,64,c=>{
    const grad=c.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'#fff');grad.addColorStop(1,'#ffffff00');
    c.fillStyle=grad;c.fillRect(0,0,64,64);
  });
  const steam=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),
    new THREE.MeshBasicMaterial({map:puff,transparent:true,opacity:.136,depthWrite:false,side:THREE.DoubleSide}),15);
  steam.name='Steam over the range';
  steam.position.set(-.8,1.36,-4.45);
  steam.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.53,0),1);
  steam.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  s.add(steam);
  const pose=new THREE.Object3D();
  onUpdate((dt,t)=>{
    for(let j=0;j<steam.count;j++){
      const h=(t*.46+j/steam.count)%1;
      pose.position.set(.07*Math.sin(h*9-t*2)+.15*h*h,h*1.14,.055*Math.sin(j*4));
      pose.scale.setScalar((.19+h*.39)*Math.sin(Math.PI*h)**.49);
      pose.updateMatrix();steam.setMatrixAt(j,pose.matrix);
    }
    steam.instanceMatrix.needsUpdate=true;
  });
}

export function coffeeControls(g){
  const p=parts();
  p.box(0x111419,.177,.074,.012,-.046,.524,.154);
  for(let i=0;i<3;i++)p.drum(i===2?brass:0x757880,.017,.017,.013,12,-.104+i*.055,.524,.164,quarter);
  for(let i=0;i<12;i++)p.box(0x53565a,.012,.005,.194,-.115+.021*i,.587,-.043);
  p.ring(0x737478,.044,.005,18,0,.436,.04,quarter);
  p.mount(g,'Coffee controls',.3,.45);
  // A single fly circles the old pot, then lands on the lid.
  const fly=grp(0,0,0,g);
  const body=parts();
  body.drum(0x302820,.003,.006,.014,7,0,0,0,quarter);
  for(const k of [-1,1])body.drum(0x929b99,.004,.003,.012,6,k*.006,.002,0,0,0,k);
  body.mount(fly,'Fruit fly');
  onUpdate((dt,t)=>{
    const phase=t%5, f=Math.min(1,Math.max(0,(4.33-phase)*3),phase*3);
    const drop=Math.max(0,(f-.72)/.28);
    fly.position.set(.115+f*(.13*Math.cos(t*5)-.097),.594+.052*Math.sin(f*Math.PI)+drop*(.066*Math.cos(t*3)-.182),.076+f*(.192+.041*Math.sin(7*t)));
    fly.rotation.y=5*t;
  });
}

export function pubLife(scene,table){
  const p=parts();
  // Felt bumpers, recessed leather pockets, sights and brass corner guards.
  for(const k of [-1,1]){
    p.box(0x245035,1.32,.076,.079,0,.957,k*1.424);
    for(const side of [-1,1]){
      p.box(0x245035,.079,.076,1.208,k*.764,.957,side*.71);
      p.box(brass,.181,.11,.166,k*.804,.893,side*1.464);
      for(let i=1;i<=3;i++)p.drum(0xffd999,.015,.015,.009,8,k*.839,.926,side*i*.356);
    }
    for(const j of [-1,0,1]){
      p.drum(0x0c110e,.089,.078,.03,16,k*.741,.942,j*1.392);
      p.ring(0x473224,.091,.011,18,k*.741,.962,j*1.392,quarter);
    }
  }
  p.mount(table,'Pool table rails and pockets');
  const q=parts();
  for(const y of [.743,2.32])q.box(0x69401e,1.47,.099,.14,-2.37,y,-4.371);
  for(let i=0;i<6;i++){
    const x=-2.93+i*.222;
    q.drum(0xdfb47a,.013,.026,1.48,9,x,1.907,-4.284);
    q.drum(i%2?0x812e20:0x1c4744,.027,.034,.64,9,x,.867,-4.284);
    q.drum(brass,.03,.03,.047,9,x,1.2,-4.284);
    q.drum(0xebead9,.014,.015,.073,8,x,2.665,-4.284);
  }
  // Twin shades pivot together on the long chain.
  q.drum(iron,.028,.028,1.104,9,-4,4.049,.4);
  q.mount(scene,'Billiard cue rack');
  const lamp=grp(-4,3.51,.4,scene), metal=parts();
  metal.drum(brass,.022,.022,1.736,10,0,0,0,quarter);
  for(const k of [-1,1]){
    metal.drum(brass,.034,.034,.24,12,0,-.109,k*.803);
    metal.drum(0x175238,.093,.407,.249,32,0,-.323,k*.803);
    metal.ring(brass,.405,.019,30,0,-.448,k*.803,quarter);
    const light=M(new THREE.CircleGeometry(.394,30),glow(0xffdf99,1.5),0,-.456,k*.803,lamp);
    light.rotation.x=quarter;light.castShadow=false;
  }
  metal.mount(lamp,'Billiard light',.29,.4);
  onUpdate((dt,t)=>{lamp.rotation.z=.041*Math.sin(t*2.96);});
}

export function serviceBay(s){
  const p=parts();
  for(const k of [-1,1]){
    const cx=k*4.29;
    p.box(0x192431,2.51,1.24,.681,cx,.621,-6.662);
    p.box(0x939ca5,2.57,.055,.743,cx,1.264,-6.661);
    for(const column of [-1,1])for(let i=0;i<5;i++){
      const y=.193+i*.219;
      p.box(i===4?0x8c332c:0x3e4a58,1.141,.196,.033,cx+column*.604,y,-6.307);
      p.box(0x96a6b6,.832,.03,.04,cx+column*.604,y+.042,-6.272);
    }
    p.box(iron,2.32,1.57,.128,cx,2.317,-6.941);
    for(let j=0;j<8;j++){
      const x=cx-.95+j*.131, h=.532-j*.039;
      p.box(0xb0b8c1,.035,h,.037,x,2.784-h*.5,-6.839);
      for(const y of [2.784,2.784-h])p.ring(0xc4ced6,.045,.015,10,x,y,-6.839);
    }
    for(let i=0;i<5;i++){
      p.ring(0x0c1018,.411+i*.011,.034,30,cx+.554,2.414,-6.828+i*.056);
      p.drum(0x193453,.064,.064,.262,12,cx-.919+i*.204,1.414,-6.511);
      p.drum(0xcf9c4e,.039,.039,.047,10,cx-.919+i*.204,1.565,-6.511);
    }
    p.box(0x343a45,2.43,.146,.384,cx,3.205,-6.83);
    for(let j=0;j<3;j++){
      const x=k*5.756,y=.203+j*.35;
      p.drum(0x11141b,.485,.485,.33,28,x,y,-4.03);
      p.ring(0x2c303a,.409,.077,32,x,y+.106,-4.03,quarter);
    }
  }
  p.box(0x282c38,.342,.37,.206,4.836,1.481,-6.505);
  p.box(0x090e17,.296,.148,.026,4.836,1.531,-6.392);
  p.mount(s,'Tool cabinets, tyres and service reels',.36,.4);
  const light=glow(0xddf5ff,1.4);
  for(const k of [-1,1])box(2.32,.038,.114,light,k*4.29,3.128,-6.721,s).castShadow=false;
  const lamp=box(.084,.023,.052,glow(0x6ef4c3,1.2),4.836,1.536,-6.379,s);
  lamp.name='Charger indicator';
  onUpdate((dt,t)=>{lamp.material.emissiveIntensity=.75+.77*(1+Math.sin(t*3));});
}

export function alarmTrim(clock){
  const p=parts();
  for(const k of [-1,1]){
    p.box(0x403a41,.036,.026,.099,k*.153,.013,0);
    p.box(0x635346,.006,.162,.004,k*.19,.131,.084);
    p.box(0x635346,.384,.006,.004,0,.131+k*.082,.084);
    p.box(0x494455,.064,.015,.049,k*.116,.253,0);
    for(let i=-1;i<=1;i++)p.box(0x787784,.005,.005,.034,k*.116+i*.012,.261,0);
  }
  p.drum(0xaba69a,.049,.054,.018,24,0,.253,0);
  for(let j=0;j<8;j++)p.box(0x070916,.006,.085,.007,.22,.131,-.04+j*.011);
  p.mount(clock,'Alarm switches and dial surround',.29,.41);
}
