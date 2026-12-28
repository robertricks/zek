// Chapter-local equipment and the court of the Auditor.
import { THREE, TAU, V } from './core.js';
import { mat, glow, M, grp, cyl, fuse, tex } from './models.js';
import { haloMap, aura } from './arpg-stage.js';

const metal=color=>mat(color,{metalness:.53,roughness:.33});
const hoop=(p,m,x,y,z,r,t)=>M(new THREE.TorusGeometry(r,t,6,48),m,x,y,z,p);
function jewel(p,m,x,y,z,w,h,d=w,tilt=0){
  const q=M(new THREE.OctahedronGeometry(1),m,x,y,z,p);
  q.scale.set(w,h,d);q.rotation.z=tilt;return q;
}
function shell(p,m,x,y,z,w,h,d=w){
  const q=M(new THREE.SphereGeometry(1,12,8),m,x,y,z,p);
  q.scale.set(w,h,d);return q;
}
// Tapered, curved ridges for blades, claws and horns.
function tusk(p,m,r,pts){
  const curve=new THREE.CatmullRomCurve3(pts.map(a=>V(...a)));
  const geo=new THREE.TubeGeometry(curve,8,r,6,false),pos=geo.attributes.position;
  const v=V();
  for(let j=0;j<=8;j++){
    const a=curve.getPointAt(j/8);
    for(let i=j*7;i<j*7+7;i++){
      v.fromBufferAttribute(pos,i).lerp(a,(j/8)**1.5);pos.setXYZ(i,v.x,v.y,v.z);
    }
  }
  geo.computeVertexNormals();return M(geo,m,0,0,0,p);
}
function shadow(p,map,r){
  const q=M(new THREE.PlaneGeometry(r*4,r*4),new THREE.MeshBasicMaterial({color:0x050513,map,opacity:.96,transparent:true,depthWrite:false}),0,.025,0,p);
  q.rotation.x=-Math.PI/2;q.castShadow=q.receiveShadow=false;
}
export function equip(hero){
  const brass=metal(0xffc053),ink=metal(0x16263c),opal=glow(0x28ffcf,2),ember=glow(0xff9b19,3),halo=haloMap();
  shadow(hero.root,halo,.81);
  const crest=grp(0,0,0,hero.head);
  const circlet=hoop(crest,brass,0,.223,-.04,.46,.029);circlet.rotation.x=1.29;
  for(const k of [-1,1]){
    for(let i=0;i<4;i++){
      const a=.78+.39*i;
      const leaf=jewel(crest,brass,k*Math.sin(a)*.47,.217+.12*Math.cos(a),Math.cos(a)*.46-.04,.058,.137,.038,-k*.51);
      leaf.rotation.x=-.79;
    }
    const pauldron=grp(0,.02,0,hero.joints[k<0?'aL':'aR']);
    shell(pauldron,ink,0,0,0,.17,.12,.18);
    cyl(.17,.172,.045,brass,0,-.03,0,pauldron,10);
    jewel(pauldron,opal,k*.155,0,0,.04,.072,.052);
    fuse(pauldron);
  }
  jewel(crest,brass,0,.343,.35,.115,.156,.08).rotation.x=-.52;
  jewel(crest,opal,0,.36,.41,.062,.098,.046).rotation.x=-.52;
  fuse(crest);
  const staff=grp();
  cyl(.038,.025,1.7,ink,0,.08,0,staff,10);
  for(const y of [-.72,-.19,.19,.64,.75])cyl(.055,.06,.07,brass,0,y,0,staff);
  jewel(staff,brass,0,-.8,0,.072,.16);
  hoop(staff,brass,0,1.03,0,.232,.027);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    jewel(staff,i%2?brass:opal,.228*Math.sin(a),1.03+.228*Math.cos(a),0,.024,.046,.027,-a);
  }
  for(let j=0;j<7;j++)cyl(.041,.042,.018,brass,0,.25+j*.048,0,staff,10);
  for(const k of [-1,1])tusk(staff,brass,.055,[[0,.67,0],[k*.23,.93,0],[k*.31,1.31,0]]);
  jewel(staff,ember,0,1.04,0,.127,.24);aura(staff,halo,0xff9933,0,1.04,0,1.16);
  staff.rotation.x=1.35;hero.hold(fuse(staff));
  // A split silk mantle. Pull the hem back as Zek accelerates.
  const cloth=tex(128,192,c=>{
    c.fillStyle='#b00f25';c.fillRect(0,0,128,192);
    c.strokeStyle='#ffd35b';c.lineWidth=6;c.strokeRect(7,-10,114,194);
    c.stroke(new Path2D('M64 24L96 84 64 144 32 84Z M64 54V114 M48 84H80'));
  });
  const cape=M(new THREE.PlaneGeometry(1,1,16,10),mat(0xffffff,{map:cloth,side:2}),0,.36,-.19,hero.torso);
  const {position,uv}=cape.geometry.attributes;
  let speed=0,last=hero.t;
  // Keep the animated hem inside the bounds even at a full sprint.
  cape.geometry.boundingSphere=new THREE.Sphere(V(0,-.3,-.6),1.15);
  return ()=>{
    speed+=(Math.min(hero.walk,1)-speed)*(1-Math.exp(-9*Math.max(0,hero.t-last)));
    last=hero.t;
    for(let i=0;i<position.count;i++){
      const u=2*uv.getX(i)-1,t=1-uv.getY(i),wave=Math.sin(hero.t*9-t*5+u*6);
      const folds=Math.cos(u*11+t*1.6)*(.016+t*.023);
      position.setXYZ(i,u*(.24+.25*t),t*(-.63+.34*speed+.075*wave+.085*Math.abs(u))+folds*speed,
        -t*(.64+.53*speed+.065*wave)+folds*(1-.6*speed));
    }
    cape.geometry.computeVertexNormals();position.needsUpdate=true;
  };
}
