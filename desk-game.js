// The monitor is a tiny diorama. Its terrain and HUD stay on one texture.
// A single instanced layer above it animates at scene speed, without
// re-rasterizing and uploading the full monitor image every frame.
import {THREE as T, G, TAU, onUpdate} from './core.js';
import {tex} from './models.js';

function disc(c,x,y,r,color){
  c.fillStyle=color;
  c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}

export function poeScreen(c,w,h){
  const bg=c.createRadialGradient(512,230,12,512,230,525);
  bg.addColorStop(0,'#495354');bg.addColorStop(.64,'#242a2c');bg.addColorStop(1,'#0b1019');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  c.save();c.translate(512,230);c.scale(1,.53);
  for(const r of [102,185,195,310,343,352,452]){
    c.strokeStyle=r===343?'#ad8353':'#89745588';
    c.lineWidth=r===343?5:2;
    c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
  }
  for(let i=0;i<48;i++){
    c.rotate(TAU/48);c.fillStyle=i%4?'#b78b57':'#ffd480';
    c.fillRect(-3,313,6,i%4?11:26);
    c.fillStyle='#171f2780';c.fillRect(-1,352,2,102);
    if(i%4===0)c.fillRect(-1,196,2,112);
  }
  c.restore();
  c.textAlign='center';c.fillStyle='#f7d796';c.font='800 31px Cinzel';
  c.fillText('PATH OF EXILE',512,42);
  for(const [x,light,dark] of [[73,'#ff5449','#830a12'],[951,'#539aff','#142894']]){
    disc(c,x,390,65,'#c69b5f');disc(c,x,390,61,'#14161e');
    const orb=c.createRadialGradient(x-15,365,4,x,399,54);
    orb.addColorStop(0,light);orb.addColorStop(1,dark);
    disc(c,x,390,54,orb);disc(c,x-18,368,12,'#ffffff4d');
    c.fillStyle='#d2a76c';c.fillRect(x-43,446,86,5);
  }
  const colors=['#db4c28','#6bbe92','#507fc4','#bb7541','#af55b2','#2e9284','#df4c34','#6982be'];
  for(let i=0;i<8;i++){
    const x=306+i*59;
    c.fillStyle='#ad8451';c.fillRect(x-25,394,50,50);
    c.fillStyle='#10151d';c.fillRect(x-22,397,44,44);
    c.save();c.translate(x,419);c.rotate(.785);
    c.fillStyle=colors[i];c.fillRect(-12,-12,24,24);c.fillStyle='#fada98';c.fillRect(-8,-8,8,8);c.restore();
  }
}

function spriteSheet(){
  return tex(512,128,c=>{
    // Four transparent tiles for the player, creep, ember and contact shadow.
    disc(c,64,62,51,'#132024');
    disc(c,64,62,46,'#1a9555');
    c.fillStyle='#44ca74';c.beginPath();c.moveTo(38,31);c.lineTo(68,4);c.lineTo(89,31);c.fill();
    disc(c,64,72,35,'#ffe3ae');
    for(const x of [51,77])disc(c,x,70,6,'#211913');
    c.fillStyle='#211913';c.fillRect(58,86,12,4);
    c.translate(128,0);
    for(const k of [-1,1]){
      c.fillStyle='#bb955f';c.beginPath();c.moveTo(64+k*12,44);c.lineTo(64+k*51,9);
      c.lineTo(64+k*37,65);c.fill();
    }
    disc(c,64,70,43,'#110e18');disc(c,64,68,37,'#513845');
    for(const k of [-1,1])disc(c,64+k*16,63,8,'#ff8a49');
    c.fillStyle='#c03620';c.fillRect(21,113,86,7);
    const halo=c.createRadialGradient(192,64,0,192,64,60);
    for(const [t,color] of [[0,'#fffdda'],[.2,'#fff69e'],[.36,'#ffad34'],[.58,'#ff6326ba'],[1,'#ff491400']])halo.addColorStop(t,color);
    disc(c,192,64,60,halo);
    disc(c,320,64,52,'#070d13aa');
  });
}

export function monitorBattle(monitor){
  const geometry=new T.PlaneGeometry(1,1);
  const tiles=new T.InstancedBufferAttribute(new Float32Array(96),1);
  geometry.setAttribute('tile',tiles);
  const material=new T.MeshBasicMaterial({map:spriteSheet(),transparent:true,depthWrite:false,toneMapped:false});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float tile;\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv.x=(tile+vMapUv.x)*.25;');
  };
  const sprites=new T.InstancedMesh(geometry,material,tiles.count);
  sprites.name='Monitor battle';
  sprites.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sprites.boundingSphere=new T.Sphere(new T.Vector3(),.97);
  sprites.position.z=.003;
  monitor.add(sprites);
  let last=-1;
  const matrix=new T.Matrix4();
  const put=(tile,x,y,w,h=w)=>{
    const i=sprites.count++;
    if(tiles.version===0)tiles.setX(i,tile);
    matrix.makeScale(w*1.75/1024,h*.8/460,1);
    matrix.setPosition((x-512)*1.75/1024,(230-y)*.8/460,0);
    sprites.setMatrixAt(i,matrix);
  };
  function pose(t){
    if(t===last)return;
    last=t;
    sprites.count=0;
    const x=512+60*Math.sin(t*1.26),y=226+26*Math.sin(t*1.85);
    for(let i=0;i<18;i++){
      const a=i*2.4+.27*t, f=(i*.618+t*.31)%1;
      const r=360-f*233;
      const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.307;
      const size=42*Math.min(1,f*7,(1-f)*10);
      put(3,px,py+10,size*1.2,size*.51);
      put(1,px,py+2*Math.sin(t*12+i),size);
    }
    put(3,x,y+20,79,27);
    put(0,x,y+1.7*Math.sin(t*9),64);
    for(let i=0;i<5;i++){
      for(let j=7;j>=0;j--){
        const a=3.3*t+i*TAU/5-j*.083,r=129+19*Math.sin(t*3+i);
        put(2,x+Math.cos(a)*r,y+Math.sin(a)*r*.52,49-j*5);
      }
    }
    sprites.instanceMatrix.needsUpdate=true;
  }
  pose(G.time);
  tiles.needsUpdate=true;
  // Instance buffers are uploaded before onBeforeRender. Update in the
  // simulation step, and let the renderer signal when the display is visible.
  let seen=G.real;
  sprites.onBeforeRender=()=>{seen=G.real;};
  onUpdate((dt,t)=>{if(dt && G.real-seen<.16)pose(t);});
}
