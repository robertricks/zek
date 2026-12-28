import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const turn=Math.PI*2;
const axial=Math.PI/2;

// Build one impeller around local +Z. Pitch changes along the span and
// the leading edge sweeps back toward the tip. The root overlaps the hub.
function impeller(){
  const pos=[],colors=[],index=[];
  const shade=new T.Color();
  for(let blade=0;blade<7;blade++){
    for(let row=0;row<=7;row++){
      const t=row/7;
      for(let col=0;col<=4;col++){
        const v=col/4-.5;
        const a=blade*turn/7-.54*t*t+v*(.76-.17*t);
        const r=.23+.662*t-.043*(2*v)**4*t*t;
        const z=v*(.237-.095*t)+.043*Math.cos(v*Math.PI)-.019*t;
        pos.push(r*Math.cos(a),r*Math.sin(a),z);
        shade.setHex(col===4?0xabc4d9:0x596c87).multiplyScalar(.51+t*.62);
        colors.push(shade.r,shade.g,shade.b);
        if(row&&col){
          const i=pos.length/3-1;
          index.push(i-6,i-1,i,i-6,i,i-5);
        }
      }
    }
  }
  const blades=new T.BufferGeometry();
  blades.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  blades.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  blades.setIndex(index);
  blades.computeVertexNormals();
  const hub=(geometry,color)=>{
    geometry.deleteAttribute('uv');
    const rgb=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3);
    shade.setHex(color);
    for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,shade.r,shade.g,shade.b);
    geometry.setAttribute('color',rgb);
    return geometry;
  };
  return mergeGeometries([blades,
    hub(new T.CylinderGeometry(.262,.294,.288,24).rotateX(axial),0x182232),
    hub(new T.TorusGeometry(.223,.012,5,24).translate(0,0,.146),0xb3c8d9),
    hub(new T.CylinderGeometry(.094,.119,.034,14).rotateX(axial).translate(0,0,.156),0x72869f),
    hub(new T.BoxGeometry(.036,.083,.012).translate(0,.158,.152),0xe0f4ff)]);
}

// The same three draws cover every fan on a machine. Only the impeller
// turns. The bezel, diffuser and motor axis stay fixed in the chassis.
export function coolingBank(parent,locations){
  const n=locations.length;
  const rotors=new T.InstancedMesh(impeller(),new T.MeshStandardMaterial({
    vertexColors:true,metalness:.28,roughness:.46,side:T.DoubleSide
  }),n);
  const bezel=new T.InstancedMesh(new T.CylinderGeometry(1.116,1.116,.15,40).rotateX(axial).translate(0,0,-.219),
    new T.MeshStandardMaterial({color:0x0d1523,roughness:.62}),n);
  const leds=new T.InstancedMesh(new T.TorusGeometry(.985,.055,6,48).translate(0,0,.011),
    new T.MeshBasicMaterial(),n);
  rotors.name='Cooling rotors';
  bezel.name='Fan housings';
  leds.name='Fan diffusers';
  rotors.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const bases=locations.map(([x,y,z,r,tilt],i)=>{
    const base=new T.Matrix4().makeRotationX(tilt).scale(new T.Vector3(r,r,r)).setPosition(x,y,z);
    bezel.setMatrixAt(i,base);
    leds.setMatrixAt(i,base);
    return base;
  });
  const color=new T.Color(),spin=new T.Matrix4();
  parent.add(rotors,bezel,leds);
  let elapsed=0;
  function update(dt){
    elapsed+=dt;
    for(let i=0;i<n;i++){
      // Below a half-blade per frame even at 24 Hz to avoid reverse strobing.
      const angle=i*.79-elapsed*(8.3+(i%4)*.47);
      rotors.setMatrixAt(i,spin.makeRotationZ(angle).premultiply(bases[i]));
      const tint=locations[i][5];
      if(tint)color.setHex(tint);
      else color.setHSL((.51+i*.103+elapsed*.055)%1,.91,.57);
      leds.setColorAt(i,color.multiplyScalar(tint?1.65:2.16));
    }
    rotors.instanceMatrix.needsUpdate=true;
    leds.instanceColor.needsUpdate=true;
  }
  update(0);
  return update;
}
