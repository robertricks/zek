// XC90 cabin. The car faces +Z. The fascia's local +Z faces the occupants.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const ink = (g, str, x, y, size, color = '#f7fafc', weight = 500) => {
  g.font = weight + ' ' + size + 'px Arial';
  g.fillStyle = color; g.fillText(str, x, y);
};
function tile(g, x, y, w, h, r, shade) {
  g.fillStyle = shade; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
}
function line(g, color, width, ...pts) {
  g.strokeStyle = color; g.lineWidth = width; g.beginPath();
  for (const [x,y] of pts) g.lineTo(x, y);
  g.stroke();
}
function route(g) {
  g.fillStyle = '#27353e'; g.fillRect(0, 0, 480, 440);
  g.save(); g.translate(218, 212); g.rotate(-.26);
  for (const x of [-270,-110,50,210]) for (const y of [-150, 90])
    tile(g, x, y, 80, 85, 8, '#284941');
  for (let i = -10; i <= 10; i++) {
    line(g, '#435059', 4, [i*38,-360],[i*38,360]);
    line(g, '#435059', 4, [-360,i*31],[360,i*31]);
  }
  g.restore();
  const river = [[-10,120],[76,124],[144,164],[274,196],[346,184],[460,126],[490,123]];
  g.lineJoin = g.lineCap = 'round';
  line(g, '#193c61', 32, ...river);
  for (const path of [[[120,440],[96,295],[17,-10]],[[0,338],[381,241],[480,262]],[[400,440],[350,320],[311,80],[345,0]]]) {
    line(g, '#202731', 15, ...path); line(g, '#84909a', 7, ...path);
  }
  const way = [[214,348],[200,287],[336,253],[314,110],[362,98]];
  line(g, '#162445', 22, ...way); line(g, '#59acff', 13, ...way);
  tile(g,348,84,28,28,14,'#f0685a'); tile(g,357,93,10,10,5,'#742a32');
  tile(g,190,324,48,48,24,'#fff'); tile(g,194,328,40,40,20,'#327ee3');
  g.fillStyle='#fff'; g.beginPath(); g.moveTo(210,333); g.lineTo(228,356);
  g.lineTo(214,351); g.lineTo(204,360); g.fill();
  ink(g,'Little Rock',78,245,21,'#e2e7ea');
  ink(g,'I-30',372,310,18,'#c6d3df');
}
function navigation(g) {
  g.fillStyle = '#10141c'; g.fillRect(0,0,480,640);
  g.save(); g.translate(0,34); g.beginPath(); g.rect(0,0,480,440); g.clip(); route(g); g.restore();
  ink(g, 'LTE   ▴ ▴ ▴', 22, 23, 16); ink(g, '6:48 PM', 386, 23, 17);
  tile(g,16,50,294,87,16,'#08625b');
  line(g,'#fff',7,[45,115],[45,82],[76,82]); line(g,'#fff',7,[64,70],[76,82],[64,94]);
  ink(g,'2.0 mi',98,89,32,'#fff',700); ink(g,'Ton 80 Tavern',98,117,22);
  tile(g,14,410,450,53,14,'#19202b');
  ink(g,'6 min',32,446,25,'#81e2ba',700); ink(g,'6:54 PM',124,446,21);
  ink(g,'End route',350,446,20,'#b2ccf9');
  for (let i=0;i<4;i++) {
    const x=16+114*i;
    tile(g,x,486,104,63,13,'#293241');
    ink(g,['Map','Media','Phone','Car'][i],x+15,525,22,i ? '#fff':'#92c2ff');
  }
  ink(g,'70°',38,606,37); ink(g,'70°',384,606,37);
  ink(g,'AUTO',210,601,20); tile(g,191,622,98,5,3,'#ddd');
  for (const x of [19,365]) { tile(g,x,563,50,4,2,'#5ca9ff'); tile(g,x+50,563,42,4,2,'#ed8b76'); }
}
function instruments(g, speed) {
  g.fillStyle='#070c13'; g.fillRect(0,0,960,336);
  g.save(); g.beginPath(); g.roundRect(255,25,450,284,95); g.clip();
  g.translate(255,-9); g.scale(.94,.85); route(g); g.restore();
  for(const x of [165,795]){
    tile(g,x-144,24,288,288,144,'#0d131d');
    const start = x<480 ? .72 : 1.18;
    for(const [radius,end,color,w] of [[137,start+1.1,'#354352',9],[137,start+(x<480 ? .02+speed*.006 : .84),'#88caff',9]]) {
      g.beginPath(); g.arc(x,168,radius,Math.PI*start,Math.PI*end); g.strokeStyle=color; g.lineWidth=w; g.stroke();
    }
    for(let i=0;i<24;i++){
      const a=Math.PI*(start+1.1*i/23), u=Math.cos(a), v=Math.sin(a);
      line(g,'#899ba9',2,[x+121*u,168+121*v],[x+126*u,168+126*v]);
    }
  }
  g.textAlign='center';
  ink(g,speed,165,192,103); ink(g,'mph',165,231,30,'#bdc8d6');
  ink(g,speed ? 'D':'P',795,179,72); ink(g,'320 mi',795,226,30,'#bdc8d6');
  g.textAlign='left';
}

export function cockpit(car, cabin, materials, helpers) {
  const { M, grp, box, cyl, plane, tex, mat, fuse, tube } = helpers;
  const { dark, hide, rug, metal } = materials;
  const soft = (w,h,d,r,m,x,y,z,p) => M(new RoundedBoxGeometry(w,h,d,1,r),m,x,y,z,p);
  const basic = opt => new THREE.MeshBasicMaterial({ toneMapped:false, ...opt });
  const black = mat(0x080c10,{roughness:.29});
  const grain = tex(1024,128,(g,w,h)=>{
    g.fillStyle='#c2a681';g.fillRect(0,0,w,h);
    for(let i=0;i<235;i++){
      const y=i*.58-5;
      g.strokeStyle=i%3 ? 'rgba(255,241,208,.25)':'rgba(67,42,29,.32)';
      g.lineWidth=.3+.55*Math.cos(i*36)**2; g.beginPath();
      for(let x=0;x<=w;x+=8)g.lineTo(x,y+2*Math.sin(x*.013+i*.06)+1.4*Math.sin(x*.028-i*.01)+Math.sin(i*12));
      g.stroke();
    }
  });
  const ash = mat(0xffffff,{map:grain,roughness:.56}), light=basic({color:0xffdda3});
  const dash=grp(0,1.17,.405,cabin); dash.rotation.y=Math.PI;
  soft(1.42,.34,.26,.05,hide,0,-.105,-.146,dash);
  soft(1.43,.088,.385,.036,dark,0,.052,-.158,dash);
  soft(1.41,.027,.308,.012,dark,0,.09,-.15,dash);
  soft(1.39,.007,.019,.003,metal,0,.016,.036,dash);
  soft(1.39,.056,.024,.009,ash,0,-.015,.029,dash);
  box(1.36,.003,.01,light,0,-.046,.04,dash);
  soft(1.39,.028,.038,.009,dark,0,-.064,.014,dash);
  soft(.37,.008,.018,.003,rug,.378,-.167,-.01,dash);
  for(const s of [-1,1]) {
    // Continue the trim and light line onto the front doors.
    soft(.024,.05,.81,.008,ash,s*.684,-.035,.467,dash);
    box(.025,.003,.81,light,s*.684,-.062,.467,dash);
    soft(.027,.047,.18,.013,black,s*.677,-.038,.38,dash);
    soft(.025,.014,.134,.006,metal,s*.663,-.032,.369,dash);
    soft(.042,.015,.191,.005,dark,s*.659,-.108,.345,dash);
    for(let k=0;k<3;k++) box(.019,.005,.026,metal,s*.652,-.098,.302+k*.046,dash);
    for(const x of [s*.626,s*.131]){
      const vent=grp(x,-.01,.044,dash);
      soft(.066,.185,.029,.014,metal,0,0,0,vent);
      soft(.059,.178,.022,.012,rug,0,0,.008,vent);
      for(let k=-2;k<=2;k++)box(.004,.155,.01,dark,k*.01,0,.02,vent);
      box(.004,.155,.004,metal,0,0,.025,vent);
      soft(.027,.011,.01,.004,metal,0,-.009,.031,vent);
    }
  }
  // Recessed driver display beneath its own hood.
  const cluster=grp(-.36,.027,.04,dash); cluster.rotation.x=-.16;
  soft(.373,.156,.094,.033,dark,0,.013,-.017,cluster);
  soft(.354,.128,.024,.012,black,0,0,.027,cluster);
  const dial=tex(960,336,g=>instruments(g,0));
  plane(.325,.114,basic({map:dial}),0,0,.04,cluster);
  let mph=0;
  car.setSpeed = metresPerSec => {
    const n=Math.round(metresPerSec*2.23694);
    if(n!==mph){ mph=n; instruments(dial.g,n); dial.needsUpdate=true; }
  };
  const screen=grp(0,.012,.078,dash); screen.rotation.x=-.15;
  soft(.197,.261,.018,.009,metal,0,0,0,screen);
  soft(.193,.257,.014,.007,black,0,0,.005,screen);
  plane(.174,.232,basic({map:tex(480,640,navigation)}),0,0,.0125,screen);
  const strip=grp(0,-.142,.08,dash);
  soft(.257,.049,.037,.012,black,0,0,0,strip);
  const keys = tex(720,100,g=>{
    g.fillStyle='#0e1116'; g.fillRect(0,0,720,100);
    g.textAlign='center';
    for (const [x,label] of [[60,'◀◀'],[148,'−'],[231,'+'],[489,'Ⅱ'],[574,'▶▶'],[659,'△']])
      ink(g,label,x,64,35,x>600 ? '#ff7469' : '#cbd1dc');
    for(let i=1;i<=7;i++) line(g,'#394047',2,[i*90,10],[i*90,90]);
  });
  plane(.246,.034,basic({map:keys}),0,0,.0215,strip);
  for (const [r,z,m] of [[.022,.022,metal],[.017,.027,black],[.005,.031,metal]])
    cyl(r,r,.009,m,0,0,z,strip,32).rotation.x=Math.PI/2;
  // Separate the pod, wheel and mirror so the hood camera can look past them.
  const mirror=grp(0,.376,.167,dash);
  soft(.225,.068,.025,.012,black,0,0,0,mirror);
  const glass = basic({color:0x232735});
  const view = plane(.206,.052,glass,0,0,.013,mirror);
  const uv = view.geometry.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setX(i,1-uv.getX(i));
  car.rearView = glass;
  box(.02,.1,.025,dark,0,.06,-.014,mirror);
  car.sightline = [screen, mirror];
  car.windshield = [];
  const column=grp(-.36,-.005,.237,dash); column.rotation.x=-.34;
  cyl(.038,.054,.19,dark,0,0,-.103,column).rotation.x=Math.PI/2;
  for(const s of [-1,1]) soft(.115,.018,.022,.007,black,s*.095,.01,-.061,column).rotation.z=s*.23;
  const wheel=grp(0,0,0,column);
  M(new THREE.TorusGeometry(.164,.016,12,64),dark,0,0,0,wheel);
  M(new THREE.TorusGeometry(.152,.0015,6,64),hide,0,0,.01,wheel);
  for(const s of [-1,1]){
    soft(.106,.06,.031,.014,dark,s*.107,0,0,wheel).rotation.z=s*.13;
    soft(.052,.042,.014,.007,black,s*.105,.004,.014,wheel);
    for (const [u,v] of [[-1,0],[1,0],[0,-1],[0,1]])
      box(.007,.002,.003,metal,s*.105+u*.014,.004+v*.012,.022,wheel);
    tube([[s*.15,-.012,.01],[s*.08,-.03,.015],[s*.046,-.064,.01],[s*.024,-.15,.001]],.009,metal,wheel,false,10);
    soft(.029,.115,.027,.012,dark,s*.026,-.099,0,wheel).rotation.z=-s*.21;
  }
  soft(.162,.126,.06,.029,dark,0,-.006,.006,wheel);
  M(new THREE.TorusGeometry(.04,.003,8,40),metal,0,0,.038,wheel);
  const badge=tex(320,320,g=>{
    g.fillStyle='#131922'; g.fillRect(0,0,320,320); g.textAlign='center';
    ink(g,'V O L V O',160,177,53,'#e8ebef',700);
  });
  M(new THREE.CircleGeometry(.038,48),basic({map:badge}),0,0,.0385,wheel);
  box(.018,.004,.003,metal,.034,.034,.04,wheel).rotation.z=.785;
  for(const axis of [0,Math.PI/2])box(.011,.003,.004,metal,.039,.039,.039,wheel).rotation.z=axis;
  car.wheelIn=wheel;
  car.steer = angle => { for(const k of car.knuckles) k.rotation.y=angle; wheel.rotation.z=angle*3.2; };
  car.grips = { L:grp(-.158,.041,.008,wheel), R:grp(.158,.041,.008,wheel) };
  const tunnel=grp(0,.966,.114,cabin);
  soft(.221,.017,.383,.008,metal,0,0,0,tunnel);
  soft(.215,.016,.375,.008,ash,0,.004,0,tunnel);
  soft(.087,.015,.248,.007,black,.049,.009,.011,tunnel);
  for (const z of [-.055,.041]) {
    cyl(.043,.043,.008,metal,-.048,.012,z,tunnel,28);
    cyl(.038,.038,.009,rug,-.048,.013,z,tunnel,28);
  }
  for(const [r,y,h,m] of [[.027,.025,.019,metal],[.024,.036,.008,black]])cyl(r,r,h,m,.048,y,-.057,tunnel,32);
  const indicator = tex(128,512,g=>{
    g.fillStyle='#0e1012'; g.fillRect(0,0,128,512);
    g.textAlign='center';
    for(const [i,c] of [...'PRND'].entries()) ink(g,c,64,104+i*112,83,'#f3f7ff',700);
  });
  const gear = plane(.017,.068,basic({map:indicator}),.017,.017,.058,tunnel);
  gear.rotation.set(-Math.PI/2,0,Math.PI);
  const crystal=mat(0x7794ad,{metalness:.58,roughness:.21,flatShading:true,emissive:0x1b2932});
  cyl(.022,.018,.042,metal,.048,.04,.07,tunnel);
  const shifter=M(new THREE.DodecahedronGeometry(.036),crystal,.048,.082,.07,tunnel);
  shifter.scale.set(.79,1.18,.87); shifter.rotation.x=.24;
  // Short seams, leather piping and a center insert keep the seats legible in the two-shot.
  const seam = mat(0x796146);
  for(const s of [-1,1]){
    const seat = grp(s*.36,(s>0 ? .87 : 1)-.05,-.42,cabin);
    seat.rotation.x = -.16;
    const h=1.49-seat.position.y;
    for(const k of [-1,1]){
      tube([[k*.132,.1,.078],[k*.139,h*.48,.08],[k*.129,h*.87,.079]],.0024,seam,seat,false,8);
      soft(.068,h*.7,.061,.026,hide,k*.17,h*.48,.065,seat);
    }
    for(let i=1;i<=4;i++)
      box(.241,.002,.002,seam,0,h*(.2+i*.13),.077,seat);
  }
  for (const [x,w] of [[.29,.075],[.43,.055]])
    soft(w,.099,.013,.005,metal,x,.79,.431,cabin).rotation.x=-.5;
  for(const group of [screen,mirror,wheel]) fuse(group);
  return [screen,mirror,wheel];
}
