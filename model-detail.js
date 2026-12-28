// Small static parts are coloured at their vertices and share one draw per
// moving parent. All dimensions are in the parent's local coordinate system.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function parts(){
  const pieces=[];
  function add(geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    if (rx||ry||rz) geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)));
    geo.translate(x,y,z);
    const c=new T.Color(color), n=geo.attributes.position.count, data=new Float32Array(n*3);
    for (let i=0;i<n;i++) c.toArray(data,i*3);
    geo.setAttribute('color',new T.BufferAttribute(data,3));
    geo.deleteAttribute('uv');
    pieces.push(geo);
  }
  return {
    box:(c,w,h,d,...pose)=>add(new T.BoxGeometry(w,h,d),c,...pose),
    drum:(c,r,b,h,n,...pose)=>add(new T.CylinderGeometry(r,b,h,n),c,...pose),
    ring:(c,r,t,n,...pose)=>add(new T.TorusGeometry(r,t,5,n),c,...pose),
    line:(c,r,points,n=12,loop=false)=>{
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),loop);
      add(new T.TubeGeometry(path,n,r,5,loop),c);
    },
    mount(parent,name,metalness=.1,roughness=.65){
      const m=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness,roughness});
      const mesh=new T.Mesh(mergeGeometries(pieces),m);
      mesh.receiveShadow=true;
      mesh.name=name;
      parent.add(mesh);
      return mesh;
    }
  };
}

const turn=2*Math.PI;
export function pcHardware(g) {
  const p=parts(), steel=0x75818e, graphite=0x252935, copper=0xc48354;
  // Chassis rails, mounting screws and the dark radiator behind the intakes.
  p.box(0x0f1420,.325,.968,.033,0,.56,.404);
  for(const side of [-1,1]){
    p.box(graphite,.036,.988,.091,side*.164,.56,.459);
    p.box(steel,.005,.954,.007,side*.159,.56,.506);
    for(let i=0;i<3;i++)for(const k of [-1,1]){
      const x=side*.135,y=.24+i*.32+.127*k;
      p.box(graphite,.051,.058,.065,x,y,.463);
      p.drum(steel,.011,.011,.009,8,x,y,.499,Math.PI/2);
      p.drum(0x151720,.005,.005,.011,6,x,y,.5,Math.PI/2);
    }
  }
  for(const y of [.081,.4,.72,1.039])p.box(graphite,.31,.014,.078,0,y,.459);
  p.box(graphite,.108,.954,.034,.235,.557,.49);
  p.ring(steel,.017,.004,16,.224,.093,.511);
  for(const y of [.195,.265])p.box(0x718798,.043,.017,.011,.226,y,.511);
  for(let i=0;i<19;i++)p.box(0x101421,.071,.012,.005,.235,.366+i*.031,.509);
  // Compression collars terminate both cooling lines at the block and cards.
  for(const [x,y,z] of [[.107,.634,-.152],[.092,.378,.295]]){
    p.drum(graphite,.029,.033,.02,12,x,y-.006,z);
    p.drum(copper,.024,.024,.012,12,x,y+.01,z);
  }
  p.ring(steel,.069,.009,26,-.158,.84,-.12,0,Math.PI/2);
  for(const k of [-1,1])p.drum(graphite,.076,.077,.025,20,-.05,.87+k*.12,.3);
  for(const y of [.56,.3]){
    p.box(0x101623,.027,.158,.795,.099,y,-.047);
    for(const z of [-.414,.32])p.drum(steel,.009,.009,.012,8,.115,y,z,0,0,Math.PI/2);
    for(let i=0;i<6;i++)p.box(steel,.022,.013,.041,.108,y+.073,-.34+i*.114);
  }
  // Feed the cards from the shroud along the rear wall.
  for(let i=0;i<4;i++)p.line(i===1?0x415672:0x151a28,.009,
    [[.015+i*.02,.15,-.373],[.013+i*.02,.203,-.45],[.024+i*.02,.47,-.46],[.025+i*.02,.552,-.422]],12);
  for(let i=0;i<6;i++)p.box(0x43505d,.324,.013,.027,.008,.68+i*.031,-.49);
  for(const z of [-.48,.48]) for(const y of [.08,1.065])
    p.drum(steel,.015,.015,.014,8,.32,y,z,0,0,Math.PI/2);
  // Cooler fins and copper heat pipes below both graphics cards.
  for(const y of [.56,.30]){
    for(let i=0;i<28;i++) p.box(steel,.155,.045,.009,.024,y-.086,-.37+i*.024);
    for(const x of [.065,.099])p.line(copper,.011,[[x,y-.069,-.394],[x,y-.112,-.33],
      [x,y-.112,.205],[x,y-.071,.282]],16);
  }
  for(let i=0;i<4;i++){
    const z=.01+i*.041;
    p.box(graphite,.088,.235,.026,-.19,.86,z);
    p.box(i%2?0x6dc6ca:0xe679b1,.012,.22,.018,-.144,.86,z);
  }
  p.box(graphite,.49,.095,.81,0,.107,-.037);
  for(let i=0;i<25;i++)p.box(steel,.01,.042,.009,.246,.11,-.37+i*.027);
  for (const x of [-.215,.215]) for (const z of [-.42,.42]) p.drum(graphite,.047,.038,.035,10,x,0,z);
  for (let i=-6;i<=6;i++)p.box(graphite,.021,.006,.72,i*.036,1.148,-.065);
  p.mount(g,'Coolers, heat pipes and memory',.5,.36);
}

export function wheelTrim(w,side) {
  const p=parts();
  for(let i=0;i<26;i++){
    const a=turn*i/26;
    p.box(0x23252a,.063,.009,.021,0,.243*Math.cos(a),.243*Math.sin(a),a,0,.04);
  }
  for(let i=0;i<5;i++){
    const a=turn*i/5;
    p.drum(0xf1c271,.008,.008,.01,6,side*.058,.027*Math.cos(a),.027*Math.sin(a),0,0,Math.PI/2);
  }
  p.ring(0x414750,.159,.005,36,side*.055,0,0,0,Math.PI/2);
  p.mount(w,'Tread and wheel fasteners',.25,.56);
}

export function mouldings(parent,w,h,d,open,wall) {
  const p=parts(), light=wall.color.getHSL({}).l>.34 && !wall.map;
  const trim=light?0xeee4d4:0x49332b, lip=light?0xfff5e5:0x896046;
  for(const [side,length,x,z,ry] of [
    ['b',w,0,-d/2,0],['f',w,0,d/2,Math.PI],['l',d,-w/2,0,Math.PI/2],['r',d,w/2,0,-Math.PI/2]
  ]) {
    if(open.includes(side))continue;
    const rail=(c,y,height,depth)=>p.box(c,length,height,depth,x+Math.sin(ry)*depth*.49,y,z+Math.cos(ry)*depth*.49,0,ry);
    rail(trim,.085,.17,.047);
    rail(lip,.164,.027,.065);
    rail(trim,h-.08,.16,.066);
    rail(lip,h-.145,.026,.078);
    rail(trim,h-.036,.07,.13);
  }
  if (!['b','f','l','r'].every(k=>open.includes(k)))p.mount(parent,'Skirting and cornices');
}

export function manorStonework(g){
  const p=parts(), trim=0xf7eddb, ledge=0xcab9a0, slate=0x394759;
  for(const x of [-12,0,12]){
    const wing=x!==0, width=wing?7:18, y=wing?6:7, z=wing?5.5:4;
    p.box(ledge,width+.42,.22,.36,x,y-.27,z);
    p.box(trim,width+.58,.17,.48,x,y-.09,z);
    p.box(ledge,width+.14,.48,.22,x,.24,z);
    for (const k of [-1,1]){
      for(let j=0;j<y*2-1;j++)
        p.box(j%2?trim:ledge,j%2?.39:.56,.437,.16,x+k*(width/2-.16),.48+j*.46,z);
      if(wing){
        p.box(ledge,.87,1.63,.84,x+k*2.15,7.5,-1.1);
        p.box(slate,1,.18,1,x+k*2.15,8.35,-1.1);
      }
    }
    for (const dx of wing?[-1.9,0,1.9]:[-7.6,-4.8,-2.6,2.6,4.8,7.6]) {
      for (const cy of wing?[1.9,4.4]:[2.2,5.2]){
        const a=x+dx, b=wing?.8:.9;
        for (const k of [-1,1]){
          p.box(slate,.097,2*b+.06,.13,a+k*.565,cy,z+.062);
          p.box(trim,1.12,.05,.085,a,cy+k*b*.34,z+.077);
        }
        p.box(ledge,1.43,.13,.25,a,cy+b+.078,z+.075);
        p.box(trim,1.36,.1,.25,a,cy-b-.035,z+.078);
      }
    }
  }
  for(const x of [-5,-3,-1,1,3,5]) {
    for(const y of [.78,.95,6.03,6.19])p.drum(ledge,.425,.45,.095,20,x,y,5.4);
  }
  for(const k of [-1,1]){
    p.box(ledge,6.84,.17,.24,k*3.18,8.4,6.2,0,0,-k*.377);
    p.box(slate,.105,3.15,.11,k*.89,2.2,4.15);
  }
  p.ring(0xc59435,.79,.051,40,0,8.03,6.23);
  p.box(ledge,12.48,.125,.2,0,7.07,6.21);
  p.mount(g,'Limestone dressings and slate shutters').castShadow=true;
}
