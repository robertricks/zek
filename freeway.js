// I-30 after a summer shower. Distances in metres, +Z along the highway.
import { THREE, V, G, renderer, onEnd, TAU } from './core.js';
import { box, cyl, plane, grp, tex, mat, glow, fuse } from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softShadow } from './gloss.js';
import { DriveBudget } from './drive-budget.js';
import { railCrossing, trackZ } from './crossing.js';

function randomStream(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

// Pack several spatial scales into a single tile. The road and sky share this sampler.
function weatherMap(random) {
  const n = 512, pixels = new Uint8Array(n*n*4);
  for (let i=0; i<pixels.length; i+=4) {
    pixels[i] = random()*256;
    pixels[i+1] = random()*256;
    pixels[i+3] = 255;
  }
  for (const [size,weight] of [[8,95],[16,60],[32,46],[64,32],[128,22]]) {
    const noise = Float32Array.from({length:size*size},random);
    const at = (a,b) => noise[(a%size)+(b%size)*size];
    const fade = u => u*u*(3-2*u);
    for(let y=0;y<n;y++) {
      const v=y*size/n, j=Math.floor(v), t=fade(v-j);
      for(let x=0;x<n;x++) {
        const u=x*size/n, i=Math.floor(u), s=fade(u-i);
        pixels[(x+y*n)*4+2] += weight*((at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)
          + (at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t);
      }
    }
  }
  const map = new THREE.DataTexture(pixels,n,n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

const sunset = `
const vec3 sunDir = vec3(.087,.108,.99035);
vec3 air(vec3 d) {
  float mu=max(0.,dot(d,sunDir));
  float h=max(0.,d.y);
  vec3 sky=mix(vec3(.64,.29,.26),vec3(.135,.14,.32),smoothstep(.0,.28,h));
  sky=mix(sky,vec3(.032,.072,.2),smoothstep(.18,.66,h));
  return sky + vec3(1.,.32,.055)*pow(mu,13.)*.48 + vec3(.89,.37,.09)*pow(mu,230.);
}`;

function sky(scene, map, wind) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1200,48,24),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{fields:{value:map},wind},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader:`varying vec3 ray;uniform sampler2D fields;uniform float wind;
      ${sunset}
      float clouds(vec2 p){
        float w=texture2D(fields,p).b;
        w+=.47*texture2D(fields,p*2.84+w*.12).b;
        w+=.22*texture2D(fields,p*8.6).b;
        return w+.09*texture2D(fields,p*23.).b;
      }
      void main(){
        vec3 d=normalize(ray);
        vec3 col=air(d);
        float sun=length(d-sunDir);
        col+=vec3(5.,3.6,1.75)*(1.-smoothstep(.021,.023,sun));
        // Intersect a high broken cloud deck. Offset along the light to sample its sunlit rim.
        vec2 p=d.xz*vec2(.062,.099)/max(.038,d.y+.023)+vec2(.27,.51);
        // Two cloud decks moving at different speeds. High cirrus picks
        // up the last light above the cooler undersides of the cumulus.
        vec2 high=p*vec2(.62,2.1)-wind*vec2(.00038,.00018);
        float veil=texture2D(fields,high).b;
        veil+=.32*texture2D(fields,high*3.8+veil*.12).b;
        col=mix(col,vec3(.83,.36,.28),.31*smoothstep(.58,.94,veil)*smoothstep(.08,.34,d.y));
        p-=wind*vec2(.0013,.00032);
        float a=clouds(p), b=clouds(p+vec2(.001,.016));
        float mask=smoothstep(.77,1.06,a)*smoothstep(.012,.12,d.y);
        float lit=smoothstep(-.10,.2,.93-b);
        vec3 base=mix(vec3(.32,.14,.20),vec3(.058,.077,.17),smoothstep(.03,.37,d.y));
        vec3 edge=vec3(1.6,.52,.19)*(.28+exp(-sun*3.8));
        float rim=clamp((a-b)*4.,0.,1.)*(1.-smoothstep(.88,1.16,a));
        col=mix(col,base + edge*(lit+.83*rim) + .09*col, mask*.94);
        // Distant ridges and the warm band of river haze below the skyline.
        vec2 q=d.xz*.6;
        float ridge=.008+.043*texture2D(fields,q).b+.01*texture2D(fields,4.*q).b;
        col=mix(col,air(d)*.56+vec3(.04,.025,.06),1.-smoothstep(ridge-.002,ridge,d.y));
        gl_FragColor=vec4(col,1.);
      }`
  }));
  dome.renderOrder=10;
  dome.frustumCulled=false;
  scene.add(dome);
}

// Closed-form integral of an exponential height density from the eye to the fragment.
// A low, denser layer catches the sun while upper storeys stay distinct.
function atmosphere(m, uniforms={}, surface='') {
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 worldPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 localPos=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        localPos=instanceMatrix*localPos;
      #endif
      worldPos=(modelMatrix*localPos).xyz;
      #include <project_vertex>`);
    shader.fragmentShader=`varying vec3 worldPos;
      uniform sampler2D fields;
      uniform sampler2D diff,nor_gl,rough;
      uniform float travel, crossingZ, railX, railClock;
      uniform sampler2D railShadow;
      uniform vec3 vehicle;
      ${sunset}
      `+shader.fragmentShader.replace('#include <opaque_fragment>', surface+'\n#include <opaque_fragment>')
      .replace('#include <fog_fragment>',`
        vec3 ray=worldPos-cameraPosition;
        float dist=length(ray);
        float dh=ray.y*.21;
        float density=abs(dh)<.001 ? 1. : (1.-exp(-dh))/dh;
        float thickness=dist*(.0036+.0068*exp(-cameraPosition.y*.21)*density);
        float fogMix=1.-exp(-thickness)*(1.-smoothstep(255.,418.,dist));
        vec3 haze=air(normalize(ray))*.42+vec3(.04,.023,.062);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,fogMix);
      `);
  };
  m.customProgramCacheKey=()=>surface;
  return m;
}

// A building block, light standard, or barrier can have many parts. Upload their
// relative transforms once and scroll the instance centres, wrapping beyond the fog.
function batches(scene) {
  const groups=new Map(), dummy=new THREE.Object3D();
  function add(geo,m,x,y,z,w,h,d,ry=0,period=576) {
    if(!groups.has(m))groups.set(m,{geo,items:[]});
    const batch=groups.get(m);
    dummy.position.set(x,y,z);
    dummy.scale.set(w,h,d);
    dummy.rotation.set(0,ry,0);
    dummy.updateMatrix();
    batch.items.push({matrix:dummy.matrix.clone(),z,period});
  }
  const cube=new THREE.BoxGeometry();
  const rect=(m,...args)=>add(cube,m,...args);
  function finish() {
    for(const [m,b] of groups) {
      const o=b.mesh=new THREE.InstancedMesh(b.geo,m,b.items.length);
      o.frustumCulled=false;
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      b.items.forEach(({matrix},i)=>o.setMatrixAt(i,matrix));
      scene.add(o);
    }
    return travel=>{
      for(const {mesh,items} of groups.values()){
        const attr=mesh.instanceMatrix;
        // Branch and leaf batches can stop in the haze. Keep a rear buffer
        // for the driving mirrors and the reverse camera in the outro.
        const trees=mesh.geometry.attributes.position.count>500;
        let count=0;
        for(let i=0;i<items.length;i++){
          const {z,period,matrix}=items[i];
          const local=z-travel+period*Math.ceil((travel-z-145)/period);
          if(trees&&(local< -104||local>280))continue;
          if(trees)mesh.setMatrixAt(count,matrix);
          attr.array[count*16+14]=local;
          count++;
        }
        mesh.count=count;
        attr.needsUpdate=true;
      }
    };
  }
  return {add,rect,finish};
}

function facade(random,style) {
  const room=randomStream(218+style);
  const map=tex(512,1024,(g,w,h)=>{
    g.fillStyle=['#24233a','#43333a','#23293b'][style];
    g.fillRect(0,0,w,h);
    const pitch=style===1?64:32;
    for(let y=0;y<h;y+=64){
      const busy=random()**2*.57+.06;
      for(let x=0;x<w;x+=pitch){
        const dx=style===1?9:2, dy=style===0?6:12;
        const interior=random()<busy;
        const c=interior ? ['#e29561','#fbc48e','#b9d5e8','#ffdeaa'][random()*4|0] :
          ['#384360','#323952','#282f46','#414961'][random()*4|0];
        const gradient=g.createLinearGradient(x,y,x,y+64);
        gradient.addColorStop(0,c); gradient.addColorStop(1,interior?'#694442':'#15182b');
        g.fillStyle=gradient; g.fillRect(x+dx,y+dy,pitch-dx*2,64-dy*2);
        g.fillStyle=interior?'#fff4c9':'#637083';
        g.fillRect(x+dx,y+dy,pitch-dx*2,interior?4:1);
        g.fillStyle='rgba(10,10,23,.55)';
        if(random()<.65)g.fillRect(x+pitch*.5,y+dy,2,64-2*dy);
        const blind=interior?random()*20:0;
        const left=x+dx,top=y+dy,width=pitch-2*dx,bottom=y+64-dy;
        // Reveal depth, suspended lamps, roller blinds, desks and monitors
        // are baked once. Preserve the original skyline random sequence.
        g.fillStyle='#10142359';g.fillRect(left,top,width,5);
        g.fillRect(left,top,3,bottom-top);
        g.fillStyle='#ebe2dd42';g.fillRect(left+width-1,top,1,bottom-top);
        if(room()<.7){
          const cx=left+3+Math.floor(room()*(width-15));
          g.fillStyle='#10142586';g.fillRect(left,bottom-5,width,5);
          g.fillRect(cx,bottom-12,9,6);g.fillRect(cx+4,bottom-6,2,1);
          g.fillRect(left+width-6,bottom-8,5,3);
        }
        if(blind>8){
          g.fillStyle='#28213483';g.fillRect(left,top,width,blind);
          g.fillStyle='#1d192850';
          for(let i=2;i<blind;i+=3)g.fillRect(left,top+i,width,1);
        }else if(interior){
          g.fillStyle='#fff6da';g.fillRect(left+width*.17,top+6,width*.64,2);
        }
        g.fillStyle='#9998a66b';g.fillRect(left-1,bottom,width+2,2);
        g.fillStyle='#101424be';g.fillRect(left-1,bottom+2,width+2,2);
      }
      g.fillStyle='#141727';g.fillRect(0,y+61,w,3);
      g.fillStyle='#555564';g.fillRect(0,y,w,1);
    }
  },{repeat:[1,1]});
  // Preserve floor height across different footprints. Cool glass picks up the sunset.
  return atmosphere(new THREE.MeshBasicMaterial({map}),{},`
    vec3 eye=normalize(worldPos-cameraPosition);
    vec3 face=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
    vec3 reflected=reflect(eye,face);
    float fresnel=pow(1.-clamp(abs(dot(eye,face)),0.,1.),3.);
    outgoingLight=outgoingLight*1.44 + air(reflected)*(.064+.33*fresnel)*smoothstep(.01,.06,outgoingLight.b);
    outgoingLight*=.62+.38*smoothstep(0.,8.,worldPos.y);
  `);
}

function city(batch,random,wind) {
  const wall=[0,1,2].map(i=>facade(random,i));
  const slate=atmosphere(mat(0x393a49)), steel=atmosphere(mat(0x747889));
  const crown=[0xffab61,0x82dbff,0xf65554].map(c=>atmosphere(glow(c,1.9)));
  const {rect,add}=batch;
  for(const side of [-1,1])for(let row=0;row<3;row++){
    for(let i=0;i<18;i++){
      if(!row && random()<.33)continue;
      const x=side*([31,64,103][row]+random()*9);
      let z=(i+random()*.26)*32;
      const w=14+random()*12,d=14+random()*10;
      if(Math.abs(z-trackZ)<d/2+5)z=trackZ+Math.sign(z-trackZ)*(d/2+5);
      const levels=2+Math.floor(random()**1.7*[6,14,25][row]), h=levels*3.25;
      const style=Math.floor(random()*3);
      // Use a common unit cube with world-space facade UVs derived from instance scale.
      const m=wall[style];
      rect(m,x,h/2-3,z,w,h,d);
      rect(slate,x,h-2.75,z,w+.5,.6,d+.5);
      rect(slate,x+w*.14,h-2,z,d*.42,2.3,w*.38);
      if(row===0){
        // Street-level canopy, entrance supports and a shadow line around
        // the lobby. All use the same instanced city materials.
        const front=x-side*w/2;
        rect(slate,front,3.36,z,2.85,.23,d*.62);
        rect(steel,front-side*1.42,3.36,z,.064,.13,d*.62);
        for(const a of [-1,1])rect(steel,front-side*1.12,1.66,z+a*d*.27,.17,3.33,.17);
        if(levels>2)rect(slate,x,3.62,z,w+.38,.25,d+.38);
        for(let floor=3;floor<levels;floor+=3)
          rect(steel,x,floor*3.25-3,z,w+.23,.11,d+.23);
      }
      if(levels>8){
        const neon=crown[i%3];
        rect(neon,x,h-3.25,z,w+.22,.16,d+.22);
        rect(steel,x,h+1,z, .15,7,.15);
        rect(crown[2],x,h+4.6,z,.38,.39,.38);
        if(i%2)for(const corner of [-1,1]){
          for(const end of [-1,1])
            rect(steel,x+corner*(w/2-.22),h/2-3,z+end*(d/2-.23),.61,h,.62);
        }
      }
    }
  }
  for(const m of wall) {
    const compile=m.onBeforeCompile;
    m.onBeforeCompile=sh=>{
      compile(sh);
      sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 dim=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        vMapUv=uv*vec2(abs(normal.x)>.5 ? dim.z : dim.x,dim.y)/vec2(26.,52.);
      `);
    };
  }
  trees(batch, random,wind);
}

function trees(batch,random,wind) {
  const shade=tex(256,256,g=>{
    const f=g.createRadialGradient(128,128,0,128,128,128);
    f.addColorStop(0,'#000000d4');f.addColorStop(.57,'#00000093');f.addColorStop(1,'#00000000');
    g.fillStyle=f;g.fillRect(0,0,256,256);
  });
  const shadow=new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,opacity:.47});
  const flat=new THREE.PlaneGeometry().rotateX(-Math.PI/2);
  // Four independent branching skeletons. Leaves cluster around the actual
  // branch tips in three dimensions, including along the inside of the crown.
  const barkMap=tex(256,512,(c,w,h)=>{
    c.fillStyle='#534236';c.fillRect(0,0,w,h);
    for(let j=0;j<3400;j++){
      const x=random()*w,y=random()*h;
      c.strokeStyle=j%3?'#201e1d50':'#b4916366';
      c.lineWidth=random()*3;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+4,y+7,x+random()*8-4,y+random()*51);c.stroke();
    }
  });
  const leaves=tex(512,512,c=>{
    c.scale(2,2);
    // A spray of pointed leaves. Thin stems keep the outer leaves
    // connected at close range, darker inner leaves give the cluster depth.
    c.lineCap='round';
    for(let j=0;j<13;j++){
      const a=TAU*j/13;
      c.strokeStyle='#55412e';c.lineWidth=1.8;
      c.beginPath();c.moveTo(128,162);
      c.quadraticCurveTo(128+Math.sin(a)*33,122,128+Math.sin(a)*92,128+Math.cos(a)*90);c.stroke();
    }
    for(let i=0;i<360;i++){
      const r=Math.sqrt(random()),a=random()*TAU,x=128+Math.sin(a)*r*106,y=128+Math.cos(a)*r*101;
      const w=3+random()*4,h=6+random()*10;
      c.save();c.translate(x,y);c.rotate(-a+random()*2-1);
      c.fillStyle=['#526532','#8b963d','#395027','#9ca348','#344722'][i%5];
      c.beginPath();c.moveTo(0,-h);c.quadraticCurveTo(1.76*w,h*.06,0,h);
      c.quadraticCurveTo(-1.83*w,h*.37,0,-h);c.fill();
      c.fillStyle='#15261d55';c.beginPath();c.moveTo(0,-h);
      c.quadraticCurveTo(-1.83*w,h*.37,0,h);c.fill();
      c.lineWidth=.68;c.strokeStyle='#e0cf7a9c';c.beginPath();
      c.moveTo(0,-h*.8);c.lineTo(0,h);c.stroke();c.restore();
    }
  });
  for(let variant=0;variant<4;variant++){
    const wood=[],sprays=[],up=V(0,1,0);
    function limb(a,b,r,t){
      const axis=b.clone().sub(a),mid=a.clone().lerp(b,.5);
      const branch=new THREE.CylinderGeometry(t,r,axis.length()+.012,6,1,true);
      branch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,axis.normalize()));
      wood.push(branch.translate(mid.x,mid.y,mid.z));
    }
    const high=variant===1,spread=high?.23:.36;
    const fork=V(.027,.31,0);
    limb(V(0,-.025,0),fork,.034,.018);
    limb(fork,V(0,.77,.024),.021,.004);
    for(let j=0;j<12;j++){
      const a=j*2.4+random()*.62,h=j/12,r=spread*(1-.54*h)*(.77+random()*.32);
      const stem=fork.clone().lerp(V(0,.77,.024),h*.94);
      const mid=stem.clone().add(V(Math.sin(a)*r*.47,.094,Math.cos(a)*r*.47));
      limb(stem,mid,.011*(1-.5*h),.006);
      for(const k of [-1,1]){
        const b=a+k*.49,end=mid.clone().add(V(Math.sin(b)*r*.49,.081+random()*.1,Math.cos(b)*r*.49));
        limb(mid,end,.006,.0014);
        for(let i=0;i<6;i++){
          const radius=.155+random()*.12;
          const clump=new THREE.PlaneGeometry(radius,radius);
          const y=end.y+(random()-.4)*.13;
          clump.rotateX((random()-.5)*2.48).rotateY(i*2.4+j)
            .translate(end.x+(random()-.5)*.18,y,end.z+(random()-.5)*.18);
          const tint=new THREE.Color(.35+.51*y,.43+.55*y,.42+.37*y)
            .multiplyScalar((.34+random()*.73)*(.31+y*y));
          const rgb=[];
          for(let q=0;q<4;q++)rgb.push(...tint.clone().multiplyScalar(q<2?1.22:.44).toArray());
          clump.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
          sprays.push(clump);
        }
      }
    }
    const bark=atmosphere(mat(0xaea5a3,{map:barkMap}));
    const leaf=atmosphere(new THREE.MeshBasicMaterial({map:leaves,vertexColors:true,alphaTest:.42,side:THREE.DoubleSide}),{wind},`
      // Warm light transmitted by leaves on the sunward side of the road.
      float through=pow(max(dot(normalize(worldPos-cameraPosition),sunDir),0.),5.);
      outgoingLight*=vec3(.93,1.,.92)+vec3(.78,.38,.06)*through;
    `);
    const compile=leaf.onBeforeCompile;
    leaf.onBeforeCompile=shader=>{
      compile(shader);
      // Phase depends on the tree's fixed lateral position, never its
      // camera-relative Z. Lower vertices remain attached to the limbs.
      shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float phase=instanceMatrix[3].x*1.75+position.x*4.+position.z*5.;
        float bend=position.y*position.y*(.33+.67*uv.y);
        transformed.x+=bend*(.009*sin(phase+wind*1.57)+.004*cos(phase*4.+wind*3.3));
        transformed.y+=bend*.004*sin(wind*4.1+phase*3.);
      `);
    };
    const trunk=mergeGeometries(wood),crown=mergeGeometries(sprays);
    for(let i=variant;i<92;i+=4){
      const size=5+random()*5,x=(i%2?1:-1)*(13.9+random()*5),z=i*576/92+random()*2;
      const width=size*(.84+random()*.54),a=random()*TAU;
      if(Math.abs(z-trackZ)<width*.5+4)continue;
      batch.add(trunk,bark,x,0,z,width,size,width,a);
      batch.add(crown,leaf,x,0,z,width,size,width,a);
      batch.add(flat,shadow,x,.101,z,width*.63,1,width*.73,0);
      batch.add(flat,shadow,x-.18*size,.102,z-2.08*size,width*.78,1,size*4.9,.087);
    }
  }
}

// Poly Haven, Asphalt 02 (CC0). https://polyhaven.com/a/asphalt_02
// Begin decoding during the garage, only if the player enters this chapter.
export function preloadPavement(){
  const loader=new THREE.TextureLoader();
  // Grass color and normals from https://polyhaven.com/a/leafy_grass (CC0).
  const maps={};
  for (const key of ['diff','nor_gl','rough','leafy_grass_diff','leafy_grass_nor_gl']){
    const name=key.startsWith('leafy')?key:'asphalt_02_'+key;
    const t=loader.load('./freeway-assets/'+name+'_1k.jpg');
    if(key.endsWith('diff'))t.colorSpace=THREE.SRGBColorSpace;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=8;
    maps[key]={value:t};
    onEnd(()=>t.dispose());
  }
  return maps;
}

function roadway(scene,batch,uniforms,random) {
  const asphalt=tex(1024,1024,(g,w,h)=>{
    g.fillStyle='#34323a';g.fillRect(0,0,w,h);
    for(let x=32;x<w;x+=240){
      for(const k of [69,171]){
        const grad=g.createLinearGradient(x+k-33,0,x+k+33,0);
        grad.addColorStop(0,'#0a0a1200');grad.addColorStop(.5,'#090a1855');grad.addColorStop(1,'#0a0a1200');
        g.fillStyle=grad;g.fillRect(x+k-33,0,66,h);
      }
    }
    for(let i=0;i<2700;i++){
      g.fillStyle=i%2?'#13142133':'#94939b19';
      g.fillRect(random()*w,random()*h,random()*1.8,random()*74);
    }
    for(let i=0;i<42;i++){
      let x=random()*w,y=random()*h;
      g.strokeStyle='#0a0b1599';g.lineWidth=random()*2;g.beginPath();g.moveTo(x,y);
      for(let j=0;j<20;j++)g.lineTo(x+=random()*11-5,y+=random()*7);
      g.stroke();
    }
    g.fillStyle='#dbdce1';
    for(const x of [272,512,752])g.fillRect(x-5,0,10,268);
    g.fillRect(28,0,9,h);g.fillStyle='#ffbb48';g.fillRect(987,0,9,h);
    for(let i=0;i<18000;i++){
      g.fillStyle='#18152055';
      g.fillRect(random()*w,random()*h,random()*2,random()*4);
    }
  },{repeat:[1,48]});
  const m=atmosphere(mat(0xffffff,{map:asphalt,roughness:.74,metalness:.12}),uniforms,`
    vec2 p=worldPos.xz, t=p+vec2(0.,travel);
    vec3 grain=texture2D(fields,t*vec2(.126,137./576.)).rgb-.5;
    float wet=smoothstep(.22,.76,texture2D(fields,t*vec2(.049,17./576.)).b+.2*grain.b);
    // Vary the seam and patch alignment separately from the painted road grid.
    vec2 pavement=t/4.5;
    pavement.x+=.078*sin(t.y*.1527163)+.027*sin(t.y*.38179);
    pavement.y+=.11*t.x;
    float patchWeight=smoothstep(.28,.64,texture2D(fields,t/36.).b);
    vec3 stone=mix(texture2D(diff,pavement).rgb,texture2D(diff,t.yx/3.2+.43).rgb,patchWeight*.69);
    float aggregate=dot(stone,vec3(.24,.62,.14));
    float roughness=texture2D(rough,pavement).g;
    vec2 tilt=texture2D(nor_gl,pavement).xy*2.-1.;
    float grit=grain.x*.48+clamp((aggregate-.083)*6.,-.62,.68);
    float paint=smoothstep(.14,.54,diffuseColor.r);
    wet=clamp(wet+.42*(.66-roughness),0.,1.);
    // Thin water collects beside the curb and between wheel tracks. The
    // same field smooths the reflected image and darkens the substrate.
    float rut=abs(abs(mod(t.x,3.75)-1.875)-.81);
    float film=smoothstep(.67,.95,wet+.22*smoothstep(5.8,8.,abs(t.x))
      +.14*grain.b-.31*(1.-smoothstep(.05,.39,rut)));
    outgoingLight*=mix(clamp(aggregate*10.8,.24,2.3),.97,paint);
    grain.xy=(grain.xy+tilt*2.1)*(1.-.79*film);
    vec3 viewRay=normalize(worldPos-cameraPosition);
    vec3 r=reflect(viewRay,normalize(vec3(grain.x*.043,1.,grain.y*.098)));
    float fresnel=.024+.43*pow(1.-max(0.,-viewRay.y),4.);
    float glint=exp(-abs(r.x-sunDir.x)*21.-abs(r.y-sunDir.y)*6.)*max(0.,r.z);
    // Elongated specular lobes from pairs of lamps with a 32 m pitch.
    float along=mod(t.y+16.,32.)-16.;
    vec2 toLamp=vec2(6.28-abs(p.x),along);
    float pool=exp(-dot(toLamp,toLamp)*.035);
    float planeT=7.6/max(.12,r.y);
    float zLight=mod(t.y+planeT*r.z+16.,32.)-16.;
    float xLight=abs(p.x+planeT*r.x)-6.28;
    float streak=exp(-abs(xLight)*1.9-abs(zLight)*.135);
    vec3 reflection=air(r)*(.26+.22*wet) + vec3(1.25,.48,.15)*glint;
    reflection+=vec3(2.8,1.86,1.04)*streak;
    // Intersect the reflected ray with the railway fascia. Both this
    // reflection and its occlusion work without a screen-space pass.
    float dz=crossingZ-p.y;
    float roof=1.-smoothstep(2.,10.,abs(dz));
    float shade=0.;
    // Project the steelwork and passing train onto the pavement along
    // the directional light (2.6, 5.4, 30), filtered for a broad penumbra.
    if(dz>34.&&dz<124.){
      vec2 atBridge=vec2(p.x+.08667*dz,.18*dz);
      shade=texture2D(railShadow,(atBridge-vec2(-32.,6.))/vec2(64.,16.),3.8).r;
      float train=(1.-smoothstep(45.,49.,abs(atBridge.x-railX)))
        *(1.-smoothstep(1.24,2.4,abs(atBridge.y-12.)));
      shade=max(shade,train);
    }
    if(abs(crossingZ)<250.&&dz*r.z>0.){
      float hit=abs(dz)/max(.16,abs(r.z)), fascia=hit*r.y;
      float girder=smoothstep(7.,9.,fascia)*(1.-smoothstep(10.,13.,fascia));
      reflection=mix(reflection,vec3(.038,.065,.11),girder*.89);
      reflection+=vec3(.74,.39,.16)*exp(-abs(fascia-8.71)*1.4)*(.29+.71*film);
      float rx=p.x+r.x*hit-railX;
      float windows=(1.-smoothstep(44.,47.,abs(rx)))*(1.-smoothstep(.08,.55,abs(fract(rx*.69)-.5)));
      reflection+=vec3(.71,.46,.29)*windows*exp(-abs(fascia-12.34)*1.68)*film;
    }
    outgoingLight*= (.64+.47*grit+pool*1.9)*(1.-.5*roof-.32*shade)*(1.-.38*film);
    outgoingLight+=reflection*(fresnel+.14*film)*(.23+.85*wet)*max(.09,.81+grit*(1.-.7*film))
      *(1.32-roughness*.61)*(1.-.77*roof-.33*shade);
    vec2 carP=p-vec2(vehicle.x,0.);
    carP=mat2(cos(vehicle.y),sin(vehicle.y),-sin(vehicle.y),cos(vehicle.y))*carP;
    float tail=abs(abs(carP.x)-.74);
    float rear=carP.y+2.55;
    outgoingLight+=vec3(1.,.009,.003)*exp(-tail*6.-abs(rear+.46)*1.13)
      *(.42+vehicle.z)*(.6+wet)*max(.09,.6+grit);
    outgoingLight*=1.-.74*exp(-pow(abs(carP.x)*.82,4.)-pow(abs(carP.y)*.38,6.));
  `);
  const road=plane(16,576,m,0,.01,144,scene);
  road.rotation.x=-Math.PI/2; road.castShadow=false;
  const concrete=atmosphere(mat(0x777583),uniforms,`
    vec2 uv=vec2(worldPos.z+travel,worldPos.y);
    float seam=smoothstep(0.,.033,abs(mod(uv.x,4.)-2.));
    vec3 s=texture2D(fields,uv*vec2(.21,.044)).rgb;
    outgoingLight*=(.35+.48*s.b+.3*s.g)*(.35+.65*seam)*(.32+.68*smoothstep(.0,.52,uv.y));
    outgoingLight+=vec3(.27,.12,.05)*exp(-abs(mod(uv.x+16.,32.)-16.)*.41)*uv.y;
  `);
  const rail=atmosphere(mat(0x555569,{metalness:.43,roughness:.46}));
  const beacon=atmosphere(glow(0xff922a,1.45));
  for(const k of [-1,1]){
    for(const [w,y,h] of [[.44,.077,.154],[.39,.168,.035]])
      box(w,h,600,concrete,k*8.19,y,145,scene).castShadow=false;
    for(let i=0;i<72;i++){
      batch.rect(rail,k*8.24,.42,i*8,.096,.59,.13);
      batch.rect(beacon,k*8.24,.69,i*8,.103,.091,.153);
    }
    for(let i=0;i<18;i++){
      const z=i*32;
      batch.rect(rail,k*8.35,.27,z,.33,.49,.34);
      batch.rect(rail,k*8.35,.64,z,.178,.42,.187);
      batch.rect(rail,k*8.35,3.93,z,.13,7.86,.14);
      batch.rect(rail,k*7.45,7.8,z,1.93,.11,.14);
      batch.rect(rail,k*6.28,7.76,z,1.13,.18,.39);
      batch.rect(rail,k*6.42,7.88,z,.71,.085,.29);
      batch.rect(rail,k*8.35,7.72,z,.2,.42,.19);
    }
  }
  const light=atmosphere(glow(0xffd6a2,6));
  // Raised reflectors midway between the 12 m paint repeats. Reuse
  // the street furniture batches for the housings and reflective faces.
  for(let i=0;i<48;i++)for(const x of [-3.75,0,3.75]){
    const z=i*12+7.5;
    batch.rect(rail,x,.021,z,.135,.022,.105);
    batch.rect(light,x,.026,z-.054,.092,.016,.016);
  }
  const halo=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 coord;varying float depth;
      void main(){coord=vec2((uv.x-.5)*6.,uv.y*10.5-7.5);
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        depth=-p.z;p.x+=coord.x;p.xyz+=viewMatrix[1].xyz*coord.y;
        gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 coord;varying float depth;
      void main(){
        float d=length(coord)/3.;
        float glow=exp(-d*6.)*.42+exp(-abs(coord.y)*16.-abs(coord.x)*1.33)*.83;
        float h=clamp(-coord.y/7.5,0.,1.);
        float cone=1.-smoothstep(.04,1.,abs(coord.x)/(.35+2.62*h));
        float mist=.089*cone*smoothstep(0.,.055,h)*(1.-smoothstep(.06,1.,h));
        gl_FragColor=vec4(1.,.64,.35,(glow*(1.-smoothstep(.6,1.,d))+mist)*exp(-.013*depth)*smoothstep(1.,5.,depth));
      }`
  });
  const quad=new THREE.PlaneGeometry();
  for(let i=0;i<18;i++)for(const k of [-1,1]){
    batch.rect(light,k*6.28,7.65,i*32,1.03,.064,.35);
    batch.add(quad,halo,k*6.28,7.57,i*32,1,1,1);
  }
  return distance=>{asphalt.offset.y=(-distance/12)%1;};
}

// Sign faces sit in front of the gantry and point down the carriageway at the driver.
function gantries(scene) {
  const steel=mat(0x8c8b98,{roughness:.42,metalness:.32});
  const plates=[
    ['Little Rock','POP. 202,000 + ZEK'],['HOV LANE','2+ PEOPLE'],
    ['Darts','2 MILES'],["Tuna’s Favorite",'FIRE HYDRANT']
  ];
  const groups=plates.map(([title,subtitle],i)=>{
    const g=grp(0,0,0,scene),side=i===1?1:-1;
    const face=tex(1024,384,(c,w,h)=>{
      const panel=c.createLinearGradient(0,0,0,h);
      panel.addColorStop(0,'#062e2d');panel.addColorStop(.64,'#07564b');panel.addColorStop(1,'#0f695c');
      c.fillStyle=panel;c.fillRect(0,0,w,h);
      c.strokeStyle='#def1e6';c.lineWidth=8;c.beginPath();c.roundRect(10,10,w-20,h-20,19);c.stroke();
      for(let j=0;j<18000;j++){
        c.fillStyle=j%2?'#c5e7d72c':'#06161845';
        c.fillRect((j*7919)%w,(j*37+Math.floor(j/121))%h,2,2);
      }
      c.fillStyle='#f2fffc';c.textAlign='center';c.font='bold 112px Arial';
      c.fillText(title,w/2,148,930);c.font='bold 63px Arial';c.fillText(subtitle,w/2,244,935);
      c.lineWidth=17;c.beginPath();c.moveTo(512,270);c.lineTo(512,345);c.moveTo(458,305);c.lineTo(512,345);c.lineTo(566,305);c.stroke();
      for(let j=0;j<4;j++){
        const x=j*256;
        if(j){
          c.fillStyle='#061e2755';c.fillRect(x,8,2,h-16);
          c.fillStyle='#eefaff38';c.fillRect(x+2,8,1,h-16);
        }
        for(const y of [30,h-30])for(const dx of [39,217]){
          c.fillStyle='#061f20';c.beginPath();c.arc(x+dx,y,5,0,TAU);c.fill();
          c.fillStyle='#a6b4b4';c.beginPath();c.arc(x+dx,y-1,3,0,TAU);c.fill();
        }
      }
    });
    const q=plane(6.4,2.4,atmosphere(new THREE.MeshBasicMaterial({map:face})),side*4,6.55,-.22,g);
    q.rotation.y=Math.PI;
    box(6.47,2.47,.12,steel,side*4,6.55,-.13,g);
    cyl(.115,.16,7.5,steel,side*8.62,3.75,0,g,10);
    cyl(.245,.31,.57,steel,side*8.62,.33,0,g,12);
    for(const y of [6.1,7.06])cyl(.157,.157,.27,steel,side*8.62,y,0,g,12);
    for(const a of [-1,0,1]){
      const x=side*(4+a*2.18);
      box(.076,.083,.73,steel,x,5.29,-.32,g);
      box(.64,.109,.2,steel,x,5.31,-.65,g).rotation.x=-.34;
    }
    for(const y of [6.1,7.06])box(7.9,.11,.16,steel,side*4.72,y,.12,g);
    for(let j=0;j<8;j++)box(.073,1.31,.08,steel,side*(1.2+j),6.59,.12,g).rotation.z=j%2?.77:-.77;
    fuse(g);g.traverse(o=>{o.castShadow=false;});
    return g;
  });
  // Install the custom fog shader after merging the steelwork.
  atmosphere(steel);
  // One of each sign, with an uninterrupted view on the rail approach.
  const stations=[638,206,1310,1710];
  return d=>groups.forEach((g,i)=>{
    g.position.z=stations[i]-d;
    g.visible=g.position.z<420&&g.position.z> -210;
  });
}

export function freeway(scene,maps) {
  scene.userData.driveBudget=new DriveBudget();
  const random=randomStream(710), fields=weatherMap(random);
  const uniforms={...maps,fields:{value:fields},travel:{value:0},vehicle:{value:V()},crossingZ:{value:trackZ}};
  const batch=batches(scene);
  const wind={value:G.time};
  uniforms.railClock=wind;
  sky(scene,fields,wind);
  const crossing=railCrossing(scene,atmosphere,randomStream(78),uniforms);
  city(batch,random,wind);
  const scroll=roadway(scene,batch,uniforms,random), grass=verge(scene,batch,uniforms,random);
  const signs=gantries(scene), move=batch.finish();
  // Follow the nearest overhead fitting. Fade to zero before switching
  // poles or crossing the median, without a light per fixture.
  const lamp=new THREE.PointLight(0xffdfb8,0,15,2);
  scene.add(lamp);
  const rail={};
  let route=0;
  function advance(metres,x,yaw,brake) {
    route+=metres;
    const distance=route%576;
    wind.value=G.time;
    uniforms.crossingZ.value=crossing(route,G.time);
    const along=(distance+16)%32-16;
    lamp.position.set(x<0?-6.28:6.28,7.53,-along);
    lamp.intensity=43*THREE.MathUtils.smoothstep(Math.abs(x),0,2.4);
    // Reuse the nearest local light for the under-deck fixtures.
    const dz=uniforms.crossingZ.value;
    rail.dz=dz;rail.x=uniforms.railX.value;rail.listener=x;
    if(Math.abs(dz)<8){
      lamp.position.set(Math.round(x/6.16)*6.16,8.25,dz);
      lamp.intensity=71*(1.-THREE.MathUtils.smoothstep(Math.abs(dz),2,8));
    }
    move(distance);scroll(distance);grass(distance);signs(route);
    uniforms.travel.value=distance;
    uniforms.vehicle.value.set(x,yaw,brake);
  }
  advance(0,-1.85,0,0);
  // Capture this street once for filtered reflections across the paint, glass and chrome.
  const pm=new THREE.PMREMGenerator(renderer);
  const target=pm.fromScene(scene,.012,.15,1800);
  pm.dispose();
  scene.environment=target.texture;
  onEnd(()=>{target.dispose();fields.dispose();});
  return {advance,environment:target.texture,rail};
}


// Large-format polished tiles, anodized mullions and a louvred rear wall.
// The centre bay stays open for the departure shot.
export function showroom(scene) {
  const random=randomStream(1234);
  const tile=tex(512,512,(g,w,h)=>{
    g.fillStyle='#343944';g.fillRect(0,0,w,h);
    for(let i=0;i<12000;i++){
      g.fillStyle=i%2?'#999ea61c':'#0e10151c';
      g.fillRect(random()*w,random()*h,random()*3,random()*4);
    }
    g.strokeStyle='#17191e';g.lineWidth=3;g.strokeRect(0,0,w,h);
    g.strokeStyle='#5b6066';g.lineWidth=.7;g.strokeRect(2,2,w-4,h-4);
  },{repeat:[22,22]});
  const floor=plane(44,44,softShadow(mat(0xffffff,{map:tile,roughness:.245,metalness:.52,bumpMap:tile,bumpScale:.003}),.03),0,0,0,scene);
  floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  const g=grp(0,0,0,scene);
  const metal=mat(0x39414c,{roughness:.32,metalness:.58}),dark=mat(0x11151d);
  const white=glow(0xe6f3ff,2.2),amber=glow(0xffc385,1.7);
  box(14,5,.13,dark,0,2.5,-7.27,g);
  box(14,.12,24,dark,0,4.54,1,g);
  for(let i=0;i<67;i++) box(.075,4.48,.14,metal,(i-33)*.2,2.24,-7.14,g);
  for(let i=0;i<6;i++){
    const x=-5+i*2;
    box(.24,.22,12,metal,x,4.32,0,g);box(.13,.033,11.9,white,x,4.2,0,g);
  }
  for(const k of [-1,1]){
    box(.24,4.5,20,dark,k*6.6,2.25,1,g);
    for(let j=-3;j<=4;j++){
      box(.28,4.48,.2,metal,k*6.36,2.24,j*2,g);
      box(.04,3.4,.07,j%2?amber:white,k*6.205,2.25,j*2,g);
    }
    for(const h of [.22,3.93])box(.12,.05,16,white,k*6.1,h,0,g);
    box(.052,.004,11,metal,k*2.22,.002,0,g);
    box(1.98,4.5,.18,metal,k*5.48,2.25,8,g);
    box(.065,4.5,.1,white,k*4.48,2.25,7.9,g);
  }
  const outside=tex(32,256,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#63618b');grad.addColorStop(.65,'#ffb586');grad.addColorStop(1,'#342733');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
  });
  plane(18,7,new THREE.MeshBasicMaterial({map:outside}),0,2.8,18,g).rotation.y=Math.PI;
  fuse(g);
  g.traverse(o=>{o.castShadow=false;});
}

export function leather(car) {
  const random=randomStream(877);
  const grain=tex(256,256,(c,w,h)=>{
    // Offset, closely packed pebbles with a raised lip and a dark seam.
    c.fillStyle='#757575';c.fillRect(0,0,w,h);
    for(let j=-1;j<=48;j++)for(let i=-1;i<=40;i++){
      const x=(i+.5*(j&1))*w/40+random()*2,y=j*h/48+random()*2;
      const a=random()*.9-.45;
      for(const dy of [1,0]){
        c.fillStyle=dy?'#535353':random()<.5?'#bababa':'#a4a4a4';
        c.beginPath();c.ellipse(x,y+dy,2.6+random(),1.9+random()*.72,a,0,TAU);c.fill();
      }
    }
  },{repeat:[3,3]});
  grain.colorSpace=THREE.NoColorSpace;
  car.cabin.traverse(o=>{
    const m=o.material;
    if(m?.isMeshStandardMaterial && m.roughness>=.6 && m.roughness<1 && !m.map && !m.bumpMap){
      m.bumpMap=grain;m.bumpScale=.00044;
      m.roughnessMap=grain;m.roughness=Math.min(1,m.roughness*1.47);
    }
  });
}


function verge(scene,batch,uniforms,random) {
  const map=uniforms.leafy_grass_diff.value,normalMap=uniforms.leafy_grass_nor_gl.value;
  for(const texture of [map,normalMap]) texture.repeat.set(7.5,144);
  const grass=atmosphere(mat(0x95ce75,{map,normalMap,normalScale:new THREE.Vector2(.54,.54),roughness:.94}),uniforms,`
    float field=texture2D(fields,vec2(worldPos.x,worldPos.z+travel)/48.).b;
    float pier=length(vec2(abs(worldPos.x)-17.,(crossingZ-worldPos.z)*.64));
    outgoingLight*=(.6+1.45*field)*(.56+.44*smoothstep(2.,9.,abs(crossingZ-worldPos.z)))
      *(.39+.61*smoothstep(1.,4.,pier));`);
  const low=plane(420,576,mat(0x2e3028),0,-3.06,144,scene);
  low.rotation.x=-Math.PI/2;low.castShadow=false;
  for(const side of [-1,1]){
    const strip=plane(30,576,grass,23*side,.09,144,scene);
    strip.rotation.x=-Math.PI/2;strip.castShadow=false;
  }
  // The uncut strip beyond the curb transitions to a shorter, cooler lawn.
  const fringe=tex(512,128,c=>{
    for(let i=0;i<2100;i++){
      const x=random()*512,h=Math.sin(Math.PI*x/512)**.55*(.3+.7*random())*(.75+.24*Math.cos(x*.063));
      c.fillStyle=pickGrassColor(i);
      c.beginPath();c.moveTo(x-1.7,128);c.lineTo(x+1.7,128);
      c.quadraticCurveTo(x+7,128-h*60,x+random()*33-12,128-h*123);c.fill();
    }
    // Drooping seed heads break the even edge of the uncut verge.
    const seeds=randomStream(451);
    for(let j=0;j<28;j++){
      const x=seeds()*446+33,y=seeds()*52+5,lean=seeds()*40-20;
      c.strokeStyle='#a79a55';c.lineWidth=1.1;c.beginPath();
      c.moveTo(x,125);c.quadraticCurveTo(x,55,x+lean,y+15);c.stroke();
      for(let i=0;i<8;i++){
        const side=i%2?1:-1;
        c.fillStyle=i%2?'#ceb56c':'#988647';c.beginPath();
        c.ellipse(x+lean*(1.12-i*.016)+1.45*side,y+2*i,1.36,3.3,.012*lean+side*.4,0,TAU);c.fill();
      }
    }
    function pickGrassColor(i){return ['#51592d','#646d37','#84773d','#485126','#525b30'][i%5];}
  });
  const edge=atmosphere(new THREE.MeshBasicMaterial({map:fringe,side:THREE.DoubleSide,alphaTest:.48}));
  const card=new THREE.PlaneGeometry();
  for(let i=0;i<288;i++)for(const side of [-1,1]){
    const x=(9+random()*6)*side,h=.21+random()*.38;
    batch.add(card,edge,x,.075+h/2,i*2,3.7,h,1,random()*Math.PI);
  }
  const scrollBlades=meadow(scene,random,uniforms.fields);
  return d=>{map.offset.y=normalMap.offset.y=-d/4;scrollBlades(d);};
}

// A short strip of geometry follows each verge. Blade tips flex while their
// roots remain anchored to the surface. Past 31 m the grass resolves to the scan.
function meadow(scene,random,fields){
  const pos=[],rgb=[],indices=[],tips=[],tint=new THREE.Color();
  for(let tuft=0;tuft<166;tuft++){
    const u=random()**1.6,baseX=.26+u*5.72,baseZ=random()*4;
    const height=(.13+random()**2*.21)*(.68+.56*u);
    const hue=random();
    for(let j=0;j<7;j++){
      const x=baseX+random()*.31,z=baseZ+random()*.38;
      const a=random()*TAU,dx=Math.sin(a),dz=Math.cos(a);
      const h=height*(.48+random()*.8),lean=h*(.27+random()*.69),width=.011+random()*.015;
      const i=tips.length;
      tint.setHex(hue>.91?0xc5a960:hue>.71?0x94933a:hue>.33?0x737e32:0x475932);
      for(const [f,b] of [[0,-1],[0,1],[.57,-.62],[.57,.62],[1,0]]){
        pos.push(x+lean*dx*f*f+b*width*dz,h*f,z+lean*dz*f*f-b*width*dx);
        const light=.18+f*(.94+random()*.62);
        rgb.push(tint.r*light,tint.g*light,tint.b*light);
        tips.push(f);
      }
      indices.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setAttribute('tip',new THREE.Float32BufferAttribute(tips,1));
  const m=new THREE.ShaderMaterial({
    uniforms:{fields,scroll:{value:0},time:{value:0}},
    side:THREE.DoubleSide,vertexColors:true,
    vertexShader:`attribute float tip;uniform sampler2D fields;uniform float scroll,time;varying vec3 shade;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float wave=sin(time*2.8+p.z*1.41+p.x*.43);
        float f=texture2D(fields,p.xz/24.).b;
        p.z+=48.*ceil((scroll-12.-instanceMatrix[3].z)/48.)-scroll;
        p.y=.085+p.y*(.43+f*1.29)*(1.-smoothstep(20.,31.,abs(p.z)));
        p.x+=tip*tip*(wave*.039+.027);
        vec3 horizon=vec3(.34,.18,.16);
        shade=mix(color*(.41+.47*f),horizon,1.-exp(-.006*length(cameraPosition-p)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.);}`
  });
  const count=24,mesh=new THREE.InstancedMesh(g,m,count);
  const dummy=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const side=i%2?1:-1;
    dummy.position.set(side*8,0,Math.floor(i/2)*4);
    dummy.rotation.y=side<0?Math.PI:0;
    dummy.scale.set(1, .8+random()*.57, 1);
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
  mesh.frustumCulled=false;
  scene.add(mesh);
  return d=>{
    // Each tuft occupies 7 blades x 3 triangles. Thin the random sample
    // evenly on both sides under load, retaining the full grass scan.
    const tier=scene.userData.driveBudget.tier;
    g.setDrawRange(0,(tier>=3?64:tier===2?104:166)*7*9);
    m.uniforms.scroll.value=d;
    m.uniforms.time.value=G.time;
  };
}
