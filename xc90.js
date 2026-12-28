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
function route(g,progress) {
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
  line(g, '#162445', 22, ...way); line(g, '#506581', 13, ...way);
  const t=Math.min(3.999,progress*4),i=Math.floor(t),v=t-i;
  const here=way[i].map((n,d)=>n+(way[i+1][d]-n)*v);
  line(g,'#59acff',13,here,...way.slice(i+1));
  tile(g,348,84,28,28,14,'#f0685a'); tile(g,357,93,10,10,5,'#742a32');
  g.save();g.translate(...here);
  g.rotate(Math.atan2(way[i+1][1]-way[i][1],way[i+1][0]-way[i][0])+Math.PI/2+.19);
  g.translate(-214,-348);
  tile(g,190,324,48,48,24,'#fff'); tile(g,194,328,40,40,20,'#327ee3');
  g.fillStyle='#fff'; g.beginPath(); g.moveTo(210,333); g.lineTo(228,356);
  g.lineTo(214,351); g.lineTo(204,360); g.fill();
  g.restore();
  ink(g,'Little Rock',78,245,21,'#e2e7ea');
  ink(g,'I-30',372,310,18,'#c6d3df');
}
function navigation(g,progress=0,metres=1800) {
  g.fillStyle = '#10141c'; g.fillRect(0,0,480,640);
  g.save(); g.translate(0,34); g.beginPath(); g.rect(0,0,480,440); g.clip(); route(g,progress); g.restore();
  ink(g, 'LTE   ▴ ▴ ▴', 22, 23, 16); ink(g, '6:48 PM', 386, 23, 17);
  tile(g,16,50,294,87,16,'#08625b');
  line(g,'#fff',7,[45,115],[45,82],[76,82]); line(g,'#fff',7,[64,70],[76,82],[64,94]);
  ink(g,metres>160?(metres/1609.344).toFixed(1)+' mi':Math.round(metres*3.28084)+' ft',98,89,32,'#fff',700); ink(g,'Ton 80 Tavern',98,117,22);
  tile(g,14,410,450,53,14,'#19202b');
  ink(g,metres>0?'1 min':'Here',32,446,25,'#81e2ba',700); ink(g,'6:49 PM',124,446,21);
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
function instruments(g,speed,drive) {
  const braking=drive?.hero.brake>.55, boost=drive?.boost;
  const accent=braking?'#7ce4a8':boost?'#57ddff':'#74e1c3';
  const back=g.createLinearGradient(0,0,0,336);
  back.addColorStop(0,'#081018');back.addColorStop(1,'#0e1b25');
  g.fillStyle=back;g.fillRect(0,0,960,336);
  g.textAlign='center';
  // Perspective lane display between the dials. Keep navigation on the centre screen.
  g.save();g.translate(72,19);g.scale(.85,.75);g.fillStyle='#1b2b37';g.beginPath();g.moveTo(434,108);g.lineTo(526,108);
  g.lineTo(627,324);g.lineTo(333,324);g.fill();
  for(const side of [-1,1]){
    line(g,'#8296a6',4,[480+side*46,109],[480+side*145,322]);
    line(g,'#3d84a2',2,[480+side*37,130],[480+side*106,322]);
  }
  // Project nearby traffic into the lane display. The driver's left
  // is positive X on the road and negative X on the instrument canvas.
  if(drive)for(const v of drive.cars){
    const dz=v.z-drive.hero.z,dx=v.x-drive.hero.x;
    if(v===drive.hero||dz< -6||dz>46||Math.abs(dx)>5.6)continue;
    const scale=1/(1+.038*Math.max(0,dz));
    const ahead=Math.abs(dx)<2.1;
    if(ahead&&dz<=0)continue;
    const close=dz<15&&ahead;
    g.save();
    const y=239-dz*7*scale;
    g.translate(480-dx*27*scale,ahead?Math.min(159,y):y);
    g.rotate(-v.yaw);g.scale(scale,scale);
    tile(g,-21,-32,42,64,10,close?'#ffb04b':'#9ebacb');
    tile(g,-16,-20,32,35,5,'#284053');
    for(const x of [-16,6])tile(g,x,22,10,5,2,'#fb4e38');
    g.restore();
  }
  tile(g,451,192,58,91,14,'#94a9b9');tile(g,455,195,50,84,13,'#d4e4ef');
  tile(g,457,207,46,53,9,'#233445');tile(g,461,219,38,27,5,'#657686');
  for(const x of [458,488])tile(g,x,269,14,braking?10:6,3,braking?'#ff3425':'#b02e22');
  g.restore();ink(g,'I-30',480,88,32,'#bfe0f7',600);
  for(const x of [163,797]){
    const left=x<480;
    g.save();g.translate(left?48:-48,20);g.translate(x,168);g.scale(.84,.84);g.translate(-x,-168);
    const grad=g.createRadialGradient(x,168,42,x,168,150);
    grad.addColorStop(0,'#09121a');grad.addColorStop(.79,'#0e1b26');grad.addColorStop(1,'#253d51');
    tile(g,x-145,23,290,290,145,grad);
    const start=Math.PI*.75,sweep=Math.PI*1.5;
    const progress=left?speed/160:drive?drive.fuel:speed?Math.min(.94,.17+speed/190):0;
    for(const [r,frac,tone,width] of [[143,1,'#8199aa',2],[137,1,'#385366',7],
      [137,progress,left?'#82d8ff':accent,7],[124,1,'#304051',1]]){
      g.beginPath();g.arc(x,168,r,start,start+sweep*frac);g.strokeStyle=tone;g.lineWidth=width;g.stroke();
    }
    for(let i=0;i<=48;i++){
      const a=start+sweep*i/48,c=Math.cos(a),s=Math.sin(a),r=i%6?125:115;
      line(g,i%6?'#9db0be':'#fff',i%6?1.6:3,[x+r*c,168+r*s],[x+131*c,168+131*s]);
      if(left&&i%6===0)ink(g,i/6*20,x+99*c,175+99*s,18,'#d9e8ef');
    }
    const a=start+sweep*progress;
    if(left)line(g,'#ff7844',5,[x+105*Math.cos(a),168+105*Math.sin(a)],[x+141*Math.cos(a),168+141*Math.sin(a)]);
    g.restore();
  }
  ink(g,speed,211,204,67,'#ffffff',600);ink(g,'mph',211,237,23,'#acc3d5');
  ink(g,speed?'D':'P',749,204,64);
  ink(g,drive?Math.round(drive.fuel*100)+'%':'320 mi',749,237,23,'#d2e2e8');
  ink(g,drive?'BOOST':'POWER',749,117,19,accent);
  ink(g,braking?'BRAKE':boost?'ACTIVE':drive?'':'CHARGE',749,268,17,braking?'#ff8567':accent);
  ink(g,'68°F',397,47,22,'#cfdeeb');ink(g,'6:48 PM',557,47,22,'#cfdeeb');
  g.textAlign='left';
}

// A 64 mm square of irregular leather grain. The muted colour variation
// doubles as surface relief without a separate high-contrast gloss map.
function dashLeather(tex,mat){
  const grain=tex(256,256,(c,w,h)=>{
    const pixels=c.createImageData(w,h),n=32;
    let seed=130;
    const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const cells=Float32Array.from({length:n*n*2},random);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x*n/w,v=y*n/h;
      let a=5,b=5;
      for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++){
        const q=2*(((j+n)%n)*n+(i+n)%n);
        const d=(i+.1+.8*cells[q]-u)**2+(j+.1+.8*cells[q+1]-v)**2;
        if(d<a){b=a;a=d;}else if(d<b)b=d;
      }
      const seam=Math.exp(-9*(Math.sqrt(b)-Math.sqrt(a)));
      const p=(y*w+x)*4;
      const grain=240-32*seam-12*a+12*random();
      pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=grain;
      pixels.data[p+3]=255;
    }
    c.putImageData(pixels,0,0);
  },{repeat:[1,1]});
  grain.colorSpace=THREE.NoColorSpace;
  const m=mat(0x272a30,{map:grain,bumpMap:grain,bumpScale:.00028,roughness:.81,side:2});
  m.name='Padded dash';
  return m;
}

// One continuous sheet of straight-cut ash. Sample different parts of
// the same sheet at the same physical scale across all four trim pieces.
function veneer(tex,mat){
  const wood=tex(2048,512,(g,w,h)=>{
    let seed=718;
    const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    g.fillStyle='#99836f';g.fillRect(0,0,w,h);
    const grain=(x,y)=>y+5*Math.sin(x*.006+y*.024)+2.4*Math.sin(x*.016-y*.012)
      +16*Math.exp(-(((x-1460)/260)**2+((y-131)/85)**2));
    for(let y=-30;y<h+30;y+=.55+random()*1.55){
      const light=random()>.5;
      g.strokeStyle=light?'#ffeace':'#513627';
      g.globalAlpha=.045+random()*.17;
      g.lineWidth=.35+random()*1.65;
      g.beginPath();
      for(let x=0;x<=w;x+=8)g.lineTo(x,grain(x,y)+random()*.48);
      g.stroke();
      g.globalAlpha=.17+random()*.15;
      for(let i=0;i<64;i++){
        const x=random()*w;
        g.fillRect(x,grain(x,y),1+random()**3*19,.55+random()*.55);
      }
    }
  });
  const m=mat(0xffffff,{map:wood,bumpMap:wood,bumpScale:.00012,roughness:.6});
  m.name='Open pore ash';
  return m;
}

export function cockpit(car, cabin, materials, helpers) {
  const { M, grp, box, cyl, plane, tex, mat, fuse, tube } = helpers;
  const { hide, rug } = materials;
  const dark=mat(0x343940,{roughness:.59,metalness:.05});
  const metal=mat(0xcdd1d3,{roughness:.31,metalness:.57,envMap:materials.metal.envMap,envMapIntensity:1.16});
  const charcoal=mat(0x262b31,{roughness:.74});
  const soft = (w,h,d,r,m,x,y,z,p) => M(new RoundedBoxGeometry(w,h,d,1,r),m,x,y,z,p);
  const basic = opt => new THREE.MeshBasicMaterial({ toneMapped:false, ...opt });
  const black = mat(0x171c22,{roughness:.29});
  const ash=veneer(tex,mat),light=basic({color:0x88aec1});
  function trim(mesh,along,across,v){
    const {position,uv}=mesh.geometry.attributes;
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,.5+position.getComponent(i,along)/1.48,v+position.getComponent(i,across)/.37);
  }
  const dash=grp(0,1.17,.405,cabin); dash.rotation.y=Math.PI;
  soft(1.42,.34,.26,.05,hide,0,-.105,-.146,dash);
  // Upholstered brow curves into the door caps and rises above the instruments.
  const arch=x=>.024*Math.exp(-((x+.36)**2)/.027)+.019*(x/.715)**6;
  const edge=x=>.042*(x/.715)**6;
  const profile=[[-.349,.024],[-.349,.083],[-.331,.098],[-.154,.098],[-.055,.096],
    [.006,.093],[.023,.088],[.034,.078],[.037,.066],[.037,.046],[.034,.035],
    [.024,.027],[-.01,.016],[-.349,.016]];
  const brow=new THREE.PlaneGeometry(1,1,80,profile.length-1);
  let arc=0;
  for(let j=0;j<profile.length;j++)for(let i=0;i<=80;i++){
    const x=(i/80-.5)*1.43,[z,y]=profile[j];
    const factor=THREE.MathUtils.smoothstep(z,-.15,.005);
    brow.attributes.position.setXYZ(j*81+i,x,y+factor*arch(x),z+factor*edge(x));
    if(!i&&j)arc+=Math.hypot(z-profile[j-1][0],y-profile[j-1][1]);
    brow.attributes.uv.setXY(j*81+i,x/.064,arc/.064);
  }
  brow.computeVertexNormals();
  charcoal.side=THREE.DoubleSide;
  M(brow,dashLeather(tex,mat),0,0,0,dash);
  soft(1.39,.011,.032,.004,black,0,.021,.042,dash);
  soft(1.37,.003,.019,.001,light,0,.023,.058,dash);
  soft(1.39,.007,.019,.003,metal,0,.016,.036,dash);
  trim(soft(1.39,.058,.036,.006,ash,0,-.015,.032,dash),0,1,.74);
  soft(1.38,.002,.011,.0009,metal,0,-.043,.045,dash);
  box(1.36,.003,.01,light,0,-.046,.04,dash);
  soft(1.39,.028,.038,.009,dark,0,-.064,.014,dash);
  soft(.37,.008,.018,.003,rug,.378,-.167,-.01,dash);
  for(const s of [-1,1]) {
    // Continue the trim and light line onto the front doors.
    trim(soft(.024,.05,.81,.006,ash,s*.684,-.035,.467,dash),2,1,s>0?.24:.46);
    box(.025,.003,.81,light,s*.684,-.062,.467,dash);
    soft(.027,.047,.18,.013,black,s*.677,-.038,.38,dash);
    soft(.025,.014,.134,.006,metal,s*.663,-.032,.369,dash);
    soft(.042,.015,.191,.005,dark,s*.659,-.108,.345,dash);
    for(let k=0;k<3;k++) box(.019,.005,.026,metal,s*.652,-.098,.302+k*.046,dash);
    for(const x of [s*.626,s*.131]){
      const vent=grp(x,-.01,.044,dash);
      soft(.071,.205,.035,.012,metal,0,0,0,vent);
      soft(.065,.199,.026,.011,rug,0,0,.011,vent);
      for(let k=-3;k<=3;k++)box(.0024,.181,.009,dark,k*.008,0,.026,vent);
      for(let k=-7;k<=7;k++)box(.058,.0018,.009,charcoal,0,k*.011,.023,vent);
      box(.005,.187,.006,metal,0,0,.031,vent);
      soft(.033,.013,.012,.004,metal,0,-.009,.037,vent);
      soft(.029,.006,.003,.001,rug,0,-.009,.043,vent);
    }
  }
  // Twin stitched seams along the brow and a recessed perforated speaker.
  const thread=mat(0x887e70,{roughness:.88});
  const welt=Array.from({length:65},(_,i)=>{
    const x=(i/64-.5)*1.36;
    return [x,.055+arch(x),.0369+edge(x)];
  });
  tube(welt,.00085,rug,dash,false,68);
  for(let i=0;i<216;i++){
    const x=(i-107.5)*.00625;
    for(const y of [.052,.058])
      box(.00415,.00069,.00084,thread,x,y+arch(x),.03725+edge(x),dash).rotation.z=.053;
  }
  const mesh=tex(512,128,(g,w,h)=>{
    g.fillStyle='#222630';g.fillRect(0,0,w,h);
    for(let j=0;j<17;j++)for(let i=0;i<65;i++){
      g.fillStyle='#080b10';g.beginPath();
      g.arc(i*8+(j%2)*4,j*8,2.9,0,TAU);g.fill();
    }
  });
  const perforated=mat(0xffffff,{map:mesh,bumpMap:mesh,bumpScale:.0004,roughness:.66});
  const grille=plane(.285,.077,perforated,0,.099,-.209,dash);
  grille.rotation.x=-Math.PI/2;
  for(const s of [-1,1]){
    const slit=grp(s*.408,.099,-.236,dash);
    box(.416,.003,.038,rug,0,0,0,slit);
    for(let i=0;i<28;i++)box(.002,.004,.035,dark,(i-13.5)*.014,.002,0,slit);
    for(const z of [-.01,0,.01])box(.411,.003,.0017,dark,0,.002,z,slit);
    const door=plane(.153,.044,perforated,s*.673,-.111,.222,dash);
    door.rotation.y=-s*Math.PI/2;
  }
  // Recessed driver display beneath its own hood.
  const cluster=grp(-.36,.025,.04,dash); cluster.rotation.x=-.16;
  soft(.348,.155,.113,.035,charcoal,0,.014,-.016,cluster);
  soft(.312,.125,.024,.012,metal,0,0,.043,cluster);
  soft(.309,.122,.024,.012,black,0,0,.045,cluster);
  // Keep both moving displays in CPU canvases. Uploading an accelerated
  // canvas can force the 3D renderer to wait for a second GPU context.
  const display=(width,height,draw)=>{
    const canvas=document.createElement('canvas');
    canvas.width=width; canvas.height=height;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    draw(g);
    const t=new THREE.CanvasTexture(canvas);
    t.g=g;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;
    return t;
  };
  const dial=display(960,336,g=>instruments(g,0));
  plane(.288,.101,basic({map:dial}),0,0,.058,cluster);
  let mph=0,lastSample=-1;
  car.setSpeed = (metresPerSec,drive) => {
    const n=Math.round(metresPerSec*2.23694);
    // Sample the moving traffic every four metres, with immediate
    // speed updates as before. No additional 3D pass for the cluster.
    const sample=drive?Math.floor(drive.hero.z/4):-1;
    if(n!==mph||sample!==lastSample){
      mph=n;lastSample=sample;instruments(dial.g,n,drive);dial.needsUpdate=true;
    }
  };
  const screen=grp(0,.021,.094,dash); screen.rotation.x=-.15;
  soft(.193,.258,.018,.009,metal,0,0,0,screen);
  soft(.189,.254,.014,.007,black,0,0,.005,screen);
  const map=display(480,640,g=>navigation(g));
  plane(.1707,.2276,basic({map}),0,0,.0125,screen);
  let last=-1;
  car.setRoute=(travel,total)=>{
    const remain=Math.max(0,total-travel);
    const rounded=Math.round(remain/10);
    if(last===rounded)return;
    last=rounded;
    navigation(map.g,1-remain/total,remain);
    map.needsUpdate=true;
  };
  const strip=grp(0,-.134,.093,dash);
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
  const column=grp(-.36,-.016,.218,dash); column.rotation.x=-.34;
  cyl(.038,.054,.19,dark,0,0,-.103,column).rotation.x=Math.PI/2;
  for(const s of [-1,1]){
    soft(.115,.018,.022,.007,black,s*.095,.01,-.061,column).rotation.z=s*.23;
    const stalk=grp(s*.146,.022,-.061,column);
    stalk.rotation.z=s*.23;
    soft(.051,.024,.026,.009,dark,0,0,0,stalk);
    for(const x of [-.013,.013])cyl(.013,.013,.002,metal,x,0,0,stalk,16).rotation.z=Math.PI/2;
    for(let i=-2;i<=2;i++)box(.002,.005,.0015,thread,i*.004,.004,.013,stalk);
  }
  const wheel=grp(0,0,0,column);
  const rim=mat(0x313337,{roughness:.65});
  const wrap=new THREE.TorusGeometry(.164,.0165,24,112);
  // Preserve the grain size along the rim despite its 10:1 aspect ratio.
  const wrapUV=wrap.attributes.uv;
  for(let i=0;i<wrapUV.count;i++)wrapUV.setX(i,wrapUV.getX(i)*10);
  M(wrap,rim,0,0,0,wheel);
  M(new THREE.TorusGeometry(.152,.0012,6,96),charcoal,0,0,.012,wheel);
  for(const a of [.69,2.45,3.68,5.74]){
    const seam=M(new THREE.TorusGeometry(.0165,.00054,5,24),rug,.164*Math.cos(a),.164*Math.sin(a),0,wheel);
    seam.rotation.set(Math.PI/2,0,a,'ZXY');
  }
  for(const s of [-1,1]){
    soft(.106,.06,.031,.014,dark,s*.107,0,0,wheel).rotation.z=s*.13;
    soft(.052,.042,.014,.007,black,s*.105,.004,.014,wheel);
    for (const [u,v] of [[-1,0],[1,0],[0,-1],[0,1]])
      box(.007,.002,.003,metal,s*.105+u*.014,.004+v*.012,.018,wheel);
    tube([[s*.15,-.012,.01],[s*.08,-.03,.015],[s*.046,-.064,.01],[s*.024,-.15,.001]],.009,metal,wheel,false,10);
    soft(.029,.115,.027,.012,dark,s*.026,-.099,0,wheel).rotation.z=-s*.21;
  }
  soft(.169,.135,.048,.023,black,0,-.006,.002,wheel);
  soft(.163,.13,.053,.026,rim,0,-.006,.009,wheel);
  for(const s of [-1,1]){
    tube([[s*.156,.006,.013],[s*.139,-.016,.021],[s*.095,-.021,.022],[s*.079,-.029,.022],
      [s*.045,-.093,.015],[s*.028,-.146,.008]],.0042,metal,wheel,false,24);
    tube([[s*.075,.033,.026],[s*.096,.03,.022],[s*.135,.026,.022],[s*.145,.019,.023]],.0021,metal,wheel,false,12);
  }
  M(new THREE.TorusGeometry(.04,.003,8,40),metal,0,0,.038,wheel);
  const badge=tex(320,320,g=>{
    const grad=g.createLinearGradient(0,0,140,320);
    grad.addColorStop(0,'#667583');grad.addColorStop(.56,'#16202b');grad.addColorStop(1,'#0b1117');
    g.fillStyle=grad; g.fillRect(0,0,320,320); g.textAlign='center';
    ink(g,'V O L V O',160,177,53,'#e8ebef',700);
  });
  M(new THREE.CircleGeometry(.038,48),basic({map:badge}),0,0,.0385,wheel);
  box(.018,.004,.003,metal,.034,.034,.04,wheel).rotation.z=.785;
  const arrow=new THREE.Shape();
  arrow.moveTo(.042,.042);arrow.lineTo(.032,.042);arrow.lineTo(.042,.032);
  M(new THREE.ExtrudeGeometry(arrow,{depth:.003,bevelEnabled:false}),metal,0,0,.0385,wheel);
  // The inside seam of the rim, with alternating stitches across the join.
  for(let i=0;i<164;i++){
    const a=i*TAU/164;
    box(.004,.00072,.00078,thread,.153*Math.cos(a),.153*Math.sin(a),.012,wheel)
      .rotation.z=a+Math.PI/2+(i%2?.37:-.37);
  }
  for(const s of [-1,1]){
    const controls=tex(256,256,g=>{
      g.fillStyle='#11151a';g.fillRect(0,0,256,256);g.textAlign='center';
      ink(g,'+',128,57,52);ink(g,'−',128,236,58);
      ink(g,'‹',40,144,68);ink(g,'›',216,144,68);
      tile(g,80,89,96,77,18,'#313a45');
      if(s<0){
        g.beginPath();g.arc(128,135,27,Math.PI*.89,2.11*Math.PI);g.strokeStyle='#f5faff';g.lineWidth=5;g.stroke();
        line(g,'#f5faff',6,[128,135],[141,117]);
      }else{
        g.fillStyle='#f5faff';g.beginPath();g.moveTo(103,109);g.lineTo(103,147);
        g.lineTo(134,128);g.fill();g.fillRect(141,110,6,35);g.fillRect(152,110,6,35);
      }
    });
    plane(.043,.036,basic({map:controls}),s*.105,.004,.0236,wheel);
  }
  const label=tex(512,96,g=>{
    g.fillStyle='#171a1e';g.fillRect(0,0,512,96);g.textAlign='center';
    ink(g,'AIRBAG',256,67,57,'#8c8a85',700);
  });
  plane(.042,.0079,basic({map:label}),0,-.051,.037,wheel);
  car.wheelIn=wheel;
  car.steer = angle => { for(const k of car.knuckles) k.rotation.y=angle; wheel.rotation.z=angle*3.2; };
  car.grips = { L:grp(-.158,.041,.008,wheel), R:grp(.158,.041,.008,wheel) };
  const tunnel=grp(0,.966,.114,cabin);
  soft(.221,.017,.383,.008,metal,0,0,0,tunnel);
  trim(soft(.215,.016,.375,.008,ash,0,.004,0,tunnel),2,0,.43);
  soft(.087,.015,.248,.007,black,.049,.009,.011,tunnel);
  for (const z of [-.055,.041]) {
    cyl(.043,.043,.008,metal,-.048,.012,z,tunnel,28);
    cyl(.038,.038,.009,rug,-.048,.013,z,tunnel,36);
    M(new THREE.TorusGeometry(.038,.0027,6,40),black,-.048,.018,z,tunnel).rotation.x=Math.PI/2;
    for(let i=0;i<3;i++){
      const a=i*TAU/3;
      soft(.019,.004,.008,.002,dark,-.048+.033*Math.sin(a),.018,z+.033*Math.cos(a),tunnel).rotation.y=a;
    }
  }
  for(const [r,y,h,m] of [[.027,.025,.019,metal],[.024,.036,.008,black]])cyl(r,r,h,m,.048,y,-.057,tunnel,32);
  const ignition=tex(256,256,g=>{
    g.fillStyle='#12151a';g.fillRect(0,0,256,256);g.textAlign='center';
    ink(g,'START',128,104,34);ink(g,'ENGINE',128,139,24,'#afb9c2');ink(g,'STOP',128,177,34);
  });
  const key=M(new THREE.CircleGeometry(.024,36),basic({map:ignition}),.048,.0405,-.057,tunnel);
  key.rotation.set(-Math.PI/2,0,Math.PI);
  const indicator = tex(128,512,g=>{
    g.fillStyle='#0e1012'; g.fillRect(0,0,128,512);
    g.textAlign='center';
    for(const [i,c] of [...'PRND'].entries()) ink(g,c,64,104+i*112,83,'#f3f7ff',700);
  });
  const gear = plane(.017,.068,basic({map:indicator}),.017,.017,.058,tunnel);
  gear.rotation.set(-Math.PI/2,0,Math.PI);
  const crystal=new THREE.MeshPhysicalMaterial({color:0xcee2ea,metalness:.23,roughness:.085,transparent:true,opacity:.53,
    clearcoat:1,clearcoatRoughness:.05,envMap:metal.envMap,envMapIntensity:1.7});
  cyl(.023,.018,.042,metal,.048,.04,.07,tunnel);
  const shifter=grp(.048,.081,.07,tunnel);
  shifter.rotation.x=.24;
  soft(.038,.052,.036,.014,metal,0,-.003,0,shifter);
  soft(.056,.067,.054,.021,crystal,0,0,0,shifter);
  soft(.046,.01,.048,.004,metal,0,-.026,0,shifter);
  const selector=soft(.036,.003,.034,.001,black,0,.033,0,shifter);
  const cap=tex(128,128,g=>{
    g.fillStyle='#171c22';g.fillRect(0,0,128,128);g.textAlign='center';
    ink(g,'P',64,93,84,'#dfecf1',700);
    g.strokeStyle='#a4abb1';g.lineWidth=4;g.beginPath();g.arc(64,64,54,0,TAU);g.stroke();
  });
  plane(.024,.024,basic({map:cap}),0,selector.position.y+.0016,0,shifter).rotation.set(-Math.PI/2,0,Math.PI);
  for(let j=-3;j<=3;j++)box(.001,.031,.0009,metal,j*.0028,0,-.027,shifter);
  // Knurled selector collar, stitched console cover and red belt releases.
  for(let j=0;j<48;j++){
    const a=j*TAU/48;
    box(.0017,.018,.0014,metal,.048+.027*Math.sin(a),.025,-.057+.027*Math.cos(a),tunnel).rotation.y=a;
  }
  for(const s of [-1,1]){
    const latch=grp(s*.146,1.005,-.215,cabin);
    latch.rotation.z=s*.12;
    soft(.036,.053,.064,.008,rug,0,0,0,latch);
    soft(.026,.009,.041,.003,mat(0x992323),0,.027,.005,latch);
    for(let j=0;j<28;j++)box(.0012,.0018,.007,thread,s*.078,1.0003,-.4+.01*j,cabin);
  }
  // Short seams, leather piping and a center insert keep the seats legible in the two-shot.
  const seam = mat(0x796146);
  const pores=tex(128,128,g=>{
    g.fillStyle='#fff9ef';g.fillRect(0,0,128,128);
    g.fillStyle='#7c614b';
    for(let y=4;y<128;y+=8)for(let x=2;x<128;x+=8){
      g.beginPath();g.arc(x+(y%16<8?4:0),y,1.45,0,TAU);g.fill();
    }
  },{repeat:[3,1]});
  const insert=mat(0xd7bd9f,{map:pores,bumpMap:pores,bumpScale:.00024,roughness:.69});
  for(const s of [-1,1]){
    const seat = grp(s*.36,(s>0 ? .87 : 1)-.05,-.42,cabin);
    seat.rotation.x = -.16;
    const h=1.49-seat.position.y;
    for(const k of [-1,1]){
      tube([[k*.132,.1,.078],[k*.139,h*.48,.08],[k*.129,h*.87,.079]],.0024,seam,seat,false,8);
      soft(.068,h*.7,.061,.026,hide,k*.17,h*.48,.065,seat);
    }
    for(let i=0;i<6;i++){
      const y=h*(.166+i*.127);
      soft(.252,h*.126,.023,.01,insert,0,y,.07,seat);
    }
    for(const k of [-1,1])tube([[k*.072,h+.063,.056],[k*.01,h+.059,.056],[0,h+.059,.056]],
      .0013,seam,seat,false,8);
  }
  for (const [x,w] of [[.29,.075],[.43,.055]])
    soft(w,.099,.013,.005,metal,x,.79,.431,cabin).rotation.x=-.5;
  for(const group of [screen,mirror,wheel]) fuse(group);
  return [screen,mirror,wheel];
}
