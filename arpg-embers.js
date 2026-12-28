import { THREE, TAU, V } from './core.js';

// Shared tileable noise. The red channel drives large eddies, green breaks
// the edges and blue supplies fine turbulence. No encounter RNG is consumed.
export function turbulence(){
  const size=256,data=new Uint8Array(size*size*4);
  let seed=42392;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=Float32Array.from({length:size*size},random);
  function sample(u,v,n){
    const a=Math.floor(u),b=Math.floor(v),x=u-a,y=v-b;
    const sx=x*x*(3-2*x),sy=y*y*(3-2*y),r=(i,j)=>noise[(i%n)+size*(j%n)];
    return (r(a,b)*(1-sx)+r(a+1,b)*sx)*(1-sy)+(r(a,b+1)*(1-sx)+r(a+1,b+1)*sx)*sy;
  }
  for(let i=0;i<size*size;i++){
    const x=(i%size)/size,y=Math.floor(i/size)/size;
    let f=0;
    for(let n=8;n<=128;n*=2){
      const v=sample(x*n,y*n,n);
      f+=v*(8/n)**.81;
      if(n===8)data[i*4]=255*v;
      if(n===32)data[i*4+1]=255*v;
    }
    data[i*4+2]=Math.min(255,117*f);data[i*4+3]=255*random();
  }
  const tex=new THREE.DataTexture(data,size,size);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Local coordinates for moving wakes, world coordinates for burning ground.
// Keep all radial variation inside the same clipped footprint as the decal.
const programs={
  fire:`
    vec2 st=arenaXZ*.27;
    vec2 curl=texture2D(map,st*.58+vec2(0.,flow*.14)).rb-.5;
    vec4 smoke=texture2D(map,st+curl*.32+vec2(flow*.07,-flow*.32));
    float edge=abs(rad-.757+curl.x*.17+(smoke.b-.5)*.26);
    float band=1.-smoothstep(.018,.22,edge);
    float tongues=clamp(1.9*smoke.b+.51*smoke.g-.53,0.,1.);
    float intensity=band*tongues;
    float vein=(1.-smoothstep(.01,.095,abs(smoke.b-.5)))*band;
    diffuseColor.rgb=vec3(1.84,.105,.008)*(.45+.7*intensity)
        +vec3(1.2,.94,.25)*pow(intensity,4.)+vec3(.41,.26,.045)*vein;
    diffuseColor.a*=clamp(intensity+vein*.47,0.,1.)*(1.-smoothstep(.85,.998,rad));
  `,
  fumes:`
    vec2 st=q*.67+vec2(.038,-.158)*flow;
    vec2 curl=texture2D(map,st).rg;
    float soot=texture2D(map,st+curl*.12-vec2(0.,flow*.135)).b;
    diffuseColor.a*=smoothstep(.17,.81,soot)*(1.-smoothstep(.19,.99,rad));
  `,
  wind:`
    vec4 dust=texture2D(map,q*.61+vec2(.013,-.07)*flow);
    float d=rad+.061*(dust.b-.5)+.018*(dust.g-.5);
    float front=1.-smoothstep(.002,.022,abs(d-.916));
    float mist=1.-smoothstep(.02,.172,abs(d-.85));
    diffuseColor.a*=clamp(front*.7+mist*.34,0.,1.)*smoothstep(.18,.75,dust.b);
  `,
  wake:`
    float t=1.-uv.y;
    vec2 stream=vec2(q.x*.32,t*.88-flow*.97);
    vec4 mist=texture2D(map,stream);
    float curl=texture2D(map,stream*1.52+mist.gr*.22).b;
    float bow=sin(3.14159*t);
    float x=abs(q.x+.54*(mist.r-.5)*bow+.13*(curl-.5));
    float spine=1.-smoothstep(.018,.13,x);
    float edge=1.-smoothstep(.002,.064,abs(x-.48*bow-.1*curl));
    float glow=(1.-smoothstep(.05,.98,x))*(.25+curl*curl);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.8,1.0),t);
    diffuseColor.rgb+=vec3(.94,.78,.66)*(spine+edge*.45);
    diffuseColor.a*=clamp(spine+.68*edge+glow,0.,1.)*smoothstep(0.,.36,t)*(1.-smoothstep(.84,1.,t));
  `,
  undertow:`
    vec2 axis=q/max(.001,rad);
    float a=rad*6.-flow*5.;
    vec2 swirl=mat2(cos(a),-sin(a),sin(a),cos(a))*axis;
    vec4 eddy=texture2D(map,swirl*.35+vec2(rad,.17*flow));
    float dust=smoothstep(.22,.74,eddy.b)*smoothstep(.23,.74,rad)*(1.-smoothstep(.78,.99,rad));
    float glint=pow(1.-abs(sin(rad*31.+eddy.r*3.)),5.);
    diffuseColor.a*=dust*(.32+.49*glint+.4*eddy.r);
  `,
  slash:`
    vec4 silk=texture2D(map,vec2(q.x*.52-flow*.55,q.y*1.46));
    float d=q.y+silk.g*.067;
    float sword=1.-smoothstep(.008,.073,abs(d-.76));
    float thread=pow(.5+.5*sin(d*38.+silk.b*4.),6.);
    float body=clamp(1.-abs(d-.37),0.,1.);
    diffuseColor.rgb+=vec3(.64,.92,1.)*(sword+.44*thread)*uv.x*uv.x;
    diffuseColor.a*=clamp(sword+.44*thread*body+silk.b*body*.51,0.,1.);
  `,
  comet:`
    vec4 gas=texture2D(map,vec2(q.x*.32,q.y*.73-flow*1.45));
    float ripple=texture2D(map,q*.61+gas.br*.16-vec2(0.,flow*1.33)).b;
    float head=1.-uv.y;
    float x=abs(q.x+(gas.b-.5)*.65*(1.-head)+(ripple-.5)*.17);
    float f=(1.-smoothstep(.0,.75,x))*smoothstep(.0,.9,head)*(1.-smoothstep(.87,1.,head));
    float jet=clamp(1.7*ripple+gas.g*.55-.36,0.,1.);
    diffuseColor.rgb+=vec3(1.1,.58,.22)*pow(f,3.);
    diffuseColor.a*=f*jet;
    diffuseColor.rgb*=1.+1.27*ripple;
  `,
  warning:`
    vec4 crack=texture2D(map,arenaXZ*.26);
    float vein=abs(texture2D(map,arenaXZ*.28+crack.rg*.115).b-.54);
    diffuseColor.a*=.37+.28*crack.r+.35*(1.-smoothstep(.0,.045,vein));
  `
};
export function animateSurface(shape,shader,clock){
  if(!programs[shape])return;
  shader.uniforms.flow=clock;
  shader.fragmentShader='uniform float flow;\n'+shader.fragmentShader.replace(
    '#include <map_fragment>',
    'vec2 uv=vMapUv;vec2 q=uv*2.-1.;float rad=length(q);\n'+programs[shape]
  );
}

// One draw for all incandescent flecks, aligned to their world velocity.
// Trails use drag, gravity and a single low bounce instead of a row of dots.
export function sparks(scene){
  const max=1152,bits=[];
  const mesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),max);
  mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);
  const o=new THREE.Object3D(),axis=V(0,1,0),dir=V(),tint=new THREE.Color();
  let seed=93;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function spray(p,color,n,power=1,radius=0,heading){
    for(let i=0;i<n&&bits.length<max;i++){
      const a=heading===undefined?random()*TAU:Math.PI/2-heading+(random()-.5)*1.48;
      const c=Math.cos(a),s=Math.sin(a),speed=power*(1+random()*7);
      const r=radius*(.73+random()*.29),life=.16+random()*.59;
      bits.push({x:p.x+c*r,y:p.y??.38,z:p.z+s*r,dx:speed*c,dy:random()*5*power,dz:speed*s,
        life,remain:life,color,width:.006+.017*random()});
    }
  }
  function tick(dt){
    let count=0;
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i];b.remain-=dt;
      if(b.remain<=0){bits[i]=bits.at(-1);bits.pop();continue;}
      b.x+=b.dx*dt;b.z+=b.dz*dt;b.y+=b.dy*dt;
      b.dy-=13*dt;b.dx*=Math.exp(-2.3*dt);b.dz*=Math.exp(-2.3*dt);
      if(b.y<.04){b.y=.04;b.dy=Math.abs(b.dy)*.29;}
      const k=b.remain/b.life,w=b.width*Math.sqrt(k);
      o.position.set(b.x,b.y,b.z);dir.set(b.dx,b.dy,b.dz);
      o.scale.set(w,w+dir.length()*.023*k,w);
      o.quaternion.setFromUnitVectors(axis,dir.normalize());o.updateMatrix();
      mesh.setMatrixAt(count,o.matrix);
      mesh.setColorAt(count++,tint.setHex(b.color).multiplyScalar(k*3));
    }
    mesh.count=count;
    if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
  }
  return {spray,tick};
}
