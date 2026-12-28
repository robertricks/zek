import { THREE, V, clamp } from './core.js';
import { mat, tex, grp } from './models.js';

// The four contours run counterclockwise around the broad face of the nugget.
// Dimensions stay inside the original arcade pickup's roughly 1 m envelope.
const contours=[
  [[.51,0],[.46,.21],[.23,.24],[.065,.36],[-.23,.39],[-.44,.24],[-.48,-.03],[-.32,-.31],[-.04,-.34],[.28,-.25]],
  [[.46,.03],[.37,.265],[.17,.36],[-.19,.32],[-.42,.28],[-.5,.04],[-.41,-.228],[-.2,-.36],[.19,-.33],[.42,-.21]],
  [[.45,.08],[.32,.215],[.17,.34],[-.04,.395],[-.27,.31],[-.34,.11],[-.47,-.14],[-.4,-.31],[-.16,-.355],[.08,-.31],[.36,-.255]],
  [[.52,.02],[.418,.245],[.206,.30],[-.06,.236],[-.273,.276],[-.455,.154],[-.512,-.07],[-.355,-.26],[-.03,-.345],[.26,-.31],[.47,-.185]]
];

export function preloadCrust(){
  const map=new THREE.TextureLoader().load('./freeway-assets/nugget-crust.webp');
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping;
  map.anisotropy=4;
  return map;
}

// A periodic 64³ field in the nugget's rest space. A contains the fried
// blisters, RGB their signed gradient in texels. The mesh samples this same
// field at build time, so ridges break the silhouette and cast real shadows.
const N=64,period=.58;
function crustVolume(){
  const size=N**3,mask=N-1;
  const field=new Float32Array(size),tmp=new Float32Array(size);
  let seed=704;
  for(let i=0;i<size;i++)field[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5;
  // Separable wrapped blur gives irregular clusters without a grid of bumps.
  for(let pass=0;pass<2;pass++){
    for(const step of [1,N,N*N]){
      for(let i=0;i<size;i++){
        const start=i&~(mask*step),prev=start|((i-step)&(mask*step)),next=start|((i+step)&(mask*step));
        tmp[i]=(field[prev]+field[next]+2*field[i])*.25;
      }
      field.set(tmp);
    }
  }
  const data=new Uint8Array(size*4);
  for(let i=0;i<size;i++){
    // Pinch the valleys where adjacent bubbles meet.
    field[i]=clamp(.89-Math.abs(field[i]*4.9+.24),0,1);
    data[i*4+3]=Math.round(field[i]*255);
  }
  for(let k=0,step=1;k<3;k++,step*=N){
    for(let i=0;i<size;i++){
      const start=i&~(mask*step),prev=start|((i-step)&(mask*step)),next=start|((i+step)&(mask*step));
      data[4*i+k]=Math.round(127.5*(1+field[next]-field[prev]));
    }
  }
  const texture=new THREE.Data3DTexture(data,N,N,N);
  texture.wrapS=texture.wrapT=texture.wrapR=THREE.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  // Match the GPU's trilinear filter, including its half-texel offset.
  function height(p){
    const x=p.x*N-.5,y=p.y*N-.5,z=p.z*N-.5;
    const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
    let h=0;
    for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      const index=((a+i)&mask)+N*(((b+j)&mask)+N*((c+k)&mask));
      h+=field[index]*(i?x-a:1-x+a)*(j?y-b:1-y+b)*(k?z-c:1-z+c);
    }
    return h;
  }
  return {texture,height};
}

function breading(map,volume){
  const m=mat(0xffffff,{map,roughness:.66,vertexColors:true});
  m.addEventListener('dispose',()=>volume.texture.dispose());
  m.onBeforeCompile=shader=>{
    shader.uniforms.crustField={value:volume.texture};
    const vary='varying vec3 crumbP, crumbBlend; varying float openness;\n';
    shader.vertexShader=vary+'attribute vec3 projection, rest; attribute float exposure;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      crumbP=rest;
      crumbBlend=projection;
      openness=exposure;
    `);
    shader.fragmentShader=vary+'uniform highp sampler3D crustField;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 weights=pow(abs(crumbBlend),vec3(3.));
      weights/=max(.0001,dot(weights,vec3(1.)));
      // Albedo wraps around the sides. The crust volume continues right
      // through the blend zones and has a finer layer of porous breading.
      vec4 shell=texture(crustField,crumbP);
      vec4 pores=texture(crustField,crumbP*4.73+.31);
      vec3 st=crumbP*.83+.013*(shell.rgb-.5);
      vec3 batter=texture2D(map,st.zy).rgb*weights.x
        +texture2D(map,st.xz).rgb*weights.y
        +texture2D(map,st.xy).rgb*weights.z;
      float toast=dot(batter,vec3(.32,.62,.06));
      float ridge=shell.a*.64+pores.a*.36;
      float cavity=smoothstep(.19,.74,ridge);
      diffuseColor.rgb*=mix(batter,vec3(.94,.405,.056),.2)
        *mix(vec3(.67,.46,.25),vec3(1.15,1.22,1.08),cavity);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Project both layers of relief into the moving surface's tangent
      // plane. Limit the slope at grazing angles to prevent flashing.
      vec3 baseNormal=normal;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 u=cross(dy,normal),v=cross(normal,dx);
      float det=dot(dx,u);
      vec3 slope=(shell.rgb-.5)*.82+(pores.rgb-.5)*1.45;
      float hx=dot(slope,dFdx(crumbP))+.0034*dFdx(toast);
      float hy=dot(slope,dFdy(crumbP))+.0034*dFdy(toast);
      vec3 grad=hx*u+hy*v;
      normal=normalize(normal-sign(det)*grad/max(max(abs(det),.70*length(grad)),1e-9));

      // Dry crumb stays broad and matte. Oil on the highest flakes picks
      // up small, defined reflections until they become subpixel.
      float oil=smoothstep(.36,.83,.48*ridge+.27*pores.a+.45*toast);
      float footprint=max(length(dFdx(crumbP)),length(dFdy(crumbP)));
      float resolved=1.-smoothstep(.004,.028,footprint);
      roughnessFactor=mix(.61,mix(.79,.245,oil),resolved);
    `).replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      // Sky-facing crust catches more fill than the underside, where the
      // darker wet road returns predominantly warm light.
      float up=dot(baseNormal,viewMatrix[1].xyz);
      vec3 fill=mix(vec3(1.53,1.32,.83),vec3(2.47,2.63,1.88),.5+.5*up);
      float openCrust=openness*(.56+.44*cavity);
      reflectedLight.indirectDiffuse*=fill*openCrust;
      reflectedLight.indirectSpecular*=openCrust*(.63+1.55*oil);

      // Compress the diffuse headlight hotspot before tone mapping,
      // retaining highlight detail and the colour of the darker batter.
      float beam=dot(reflectedLight.directDiffuse,vec3(.21,.72,.07));
      reflectedLight.directDiffuse*=mix(.42,1.,openCrust)/(1.+1.08*beam);
      reflectedLight.directSpecular*=openCrust*(.64+.72*oil);
      #if NUM_DIR_LIGHTS == 1
        // Three r170 evaluates the sun last. Reuse its shadow-filtered
        // radiance so backscatter vanishes inside a passing car's shadow.
        vec3 eye=normalize(vViewPosition);
        float backlit=max(0.,-dot(eye,directLight.direction));
        float thin=1.-clamp(dot(baseNormal,eye),0.,1.);
        float wrap=smoothstep(-.55,.32,dot(normal,directLight.direction));
        reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color
          *backlit*wrap*openCrust*(.10+.63*thin*thin);
      #endif
    `);
  };
  return m;
}

function nuggetGeometry(kind,near,volume){
  const curve=new THREE.CatmullRomCurve3(contours[kind].map(([x,y])=>V(x,y,0)),true);
  const slices=near?96:28,rings=near?44:14;
  const points=curve.getSpacedPoints(slices),pos=[],rgb=[],indices=[],projection=[],rest=[];
  const depth=[.174,.195,.185,.166][kind];
  const axis=V(),p=V(),coord=V(),spin=V(0,0,1);
  const angle=kind*1.78;
  function emit(x,y,z,rad){
    p.set(x,y,z+.023*Math.sin(6*x+kind)*Math.sin(7*y));
    const swell=.021*Math.sin(15*x+7*y+kind)*Math.sin(13*y+9*z)
      +.012*Math.cos(24*x-18*z+kind)*Math.sin(37*y+8*x);
    p.addScaledVector(axis,swell*Math.min(1,rad*3));
    coord.copy(p).applyAxisAngle(spin,angle).divideScalar(period).addScalar(.5+kind*.19);
    rest.push(coord.x,coord.y,coord.z);
    const grain=near?volume.height(coord)-.57:0;
    p.addScaledVector(axis,grain*.027);
    pos.push(p.x,p.y,p.z);
    const toast=1-.17*(1-Math.abs(axis.z))+.13*Math.sin(11*x+kind+6*z)*Math.cos(y*15);
    rgb.push(toast, .96*toast**1.36, .87*toast**1.65);
    axis.applyAxisAngle(spin,angle);
    projection.push(axis.x,axis.y,axis.z);
  }
  axis.set(0,0,1);
  emit(0,0,depth,0);
  for(let j=1;j<rings;j++){
    const a=Math.PI*j/rings,c=Math.cos(a),rad=Math.sin(a)**.92;
    const z=depth*c*(1.34-.34*c*c);
    for(let i=0;i<slices;i++){
      const point=points[i],prev=points[(i+slices-1)%slices],next=points[(i+1)%slices];
      axis.set(next.y-prev.y,prev.x-next.x,0).normalize().multiplyScalar(rad**2.5);
      axis.z=1.75*c;axis.normalize();
      emit(point.x*rad,point.y*rad,z,rad);
      const b=1+(j-1)*slices+i,d=1+(j-1)*slices+(i+1)%slices;
      if(j===1)indices.push(0,b,d);
      else indices.push(b-slices,b,d,d,d-slices,b-slices);
      if(j===rings-1)indices.push(1+(rings-1)*slices,d,b);
    }
  }
  axis.set(0,0,-1);
  emit(0,0,-depth,0);
  // Break up the silhouette with raised, curled crumbs. Embed the bases
  // in the shell, and extend the same rest-space mapping onto each tip.
  // These are baked into the close mesh, including its shadow pass.
  const shellCount=pos.length/3;
  if(near){
    let seed=991+kind;
    const random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
    const center=V(),along=V(),across=V(),up=V(0,1,0);
    for(let j=0;j<264;j++){
      const base=1+Math.floor(random()*(shellCount-2));
      center.fromArray(pos,base*3);
      axis.fromArray(projection,base*3).applyAxisAngle(spin,-angle);
      along.crossVectors(axis,Math.abs(axis.y)>.9?spin:up).normalize().applyAxisAngle(axis,random()*6.28);
      across.crossVectors(axis,along);
      const start=pos.length/3,r=.006+.013*random()**2,toast=.68+.59*random();
      for(let i=0;i<=5;i++){
        const a=i*2*Math.PI/5,h=i===5?1.05:.36*random()-.31;
        p.copy(center).addScaledVector(axis,r*h)
          .addScaledVector(along,r*(i===5?.43:1.26*Math.cos(a)))
          .addScaledVector(across,r*(i===5?.22:.77*Math.sin(a)));
        pos.push(p.x,p.y,p.z);
        coord.copy(p).applyAxisAngle(spin,angle).divideScalar(period).addScalar(.5+kind*.19);
        rest.push(coord.x,coord.y,coord.z);
        projection.push(projection[base*3],projection[base*3+1],projection[base*3+2]);
        const tone=toast*(i===5?1.38:.88);
        rgb.push(tone,tone**1.39,tone**1.73);
        if(i<5)indices.push(start+i,start+(i+1)%5,start+5);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(indices);
  for(const [key,data] of [['position',pos],['color',rgb],['projection',projection],['rest',rest]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(data,3));
  geo.computeVertexNormals();
  // Estimate local occlusion around each vertex once. Sample
  // neighbours across the folds as well as the smaller batter blisters.
  const openness=new Float32Array(pos.length/3).fill(1);
  for(let i=shellCount;i<openness.length;i++)openness[i]=(i-shellCount)%6===5?1:.74;
  const delta=V(),n=V();
  for(let j=1;j<rings;j++)for(let i=0;i<slices;i++){
    const id=1+(j-1)*slices+i;
    p.fromArray(pos,3*id);
    n.fromBufferAttribute(geo.attributes.normal,id);
    let blocked=0;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      if(!a&&!b)continue;
      let horizon=0;
      for(let step=1;step<=(near?3:1);step+=2){
        const row=clamp(j+a*step,1,rings-1),column=(i+b*step+slices)%slices;
        const other=1+(row-1)*slices+column;
        delta.fromArray(pos,3*other).sub(p);
        horizon=Math.max(horizon,delta.dot(n)/Math.max(.012,delta.length()));
      }
      blocked+=horizon;
    }
    openness[id]=Math.max(.63,1-blocked*.16);
  }
  geo.setAttribute('exposure',new THREE.BufferAttribute(openness,1));
  return geo;
}

// A torn chip with an uneven fried face and a paler broken underside.
// Keep the same rest-space coordinates and light response as its parent.
function flakeGeometry(){
  const geo=new THREE.IcosahedronGeometry(1,1);
  const {position,normal}=geo.attributes;
  const rest=[],projection=[],color=[],exposure=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const fold=.17*Math.sin(x*18+y*29+z*12);
    position.setXYZ(i,x*(1+fold),y*(.89-fold),.69*z+.31*x*x+fold);
    rest.push(.31+.115*x,.67+.115*y,.32+.059*z);
    projection.push(normal.getX(i),normal.getY(i),normal.getZ(i));
    const torn=Math.max(0,-z);
    color.push(1.15+torn,1.05+1.85*torn,.94+3.7*torn);
    exposure.push(.93+fold*.4);
  }
  geo.computeVertexNormals();
  for(const [key,data] of [['rest',rest],['projection',projection],['color',color]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(data,3));
  geo.setAttribute('exposure',new THREE.Float32BufferAttribute(exposure,1));
  return geo;
}

function breadingBurst(batch,material){
  // A local stream keeps debris variation independent of traffic spawns.
  let seed=8191;
  const roll=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  // Three pickups arrive in quick succession. Reuse slots even if a
  // second trail overlaps, keeping both draw calls and memory bounded.
  const count=72,puffs=7,capacity=6;
  const flakes=batch(flakeGeometry(),material,count*capacity);
  flakes.name='Breading flakes';
  const dustMap=tex(128,128,g=>{
    const fade=g.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'#fff5cf31');fade.addColorStop(1,'#fff5cf00');
    g.fillStyle=fade;g.fillRect(0,0,128,128);
    for(let i=0;i<108;i++){
      const a=roll()*Math.PI*2,r=58*roll()**.7,s=.8+2.1*roll()**3;
      g.fillStyle=i%3?'#fff6dedb':'#ffcd789d';
      g.fillRect(64+r*Math.cos(a),64+r*Math.sin(a),s,s*.78);
    }
  });
  const dust=batch(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    map:dustMap,transparent:true,blending:THREE.AdditiveBlending,
    depthWrite:false,side:THREE.DoubleSide
  }),puffs*capacity);
  dust.name='Breading dust';
  const dummy=new THREE.Object3D(),tint=new THREE.Color();
  for(const mesh of [flakes,dust]){
    mesh.setColorAt(0,tint);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  const pool=Array.from({length:(count+puffs)*capacity},()=>({life:0}));
  let cursor=0;
  function burst(pos,hero){
    const speed=clamp(hero.v/40,.7,1.35);
    for(let i=0;i<count+puffs;i++){
      const q=pool[cursor];
      cursor=(cursor+1)%pool.length;
      const fine=i>=count,chip=i<14,low=i%5===0&&!fine;
      const side=i%2?1:-1;
      const spread=low?1:.14+.86*roll();
      q.dust=fine;q.t=0;
      q.life=fine?.24+.13*roll():.46+.35*roll();
      q.x=pos.x+side*roll()*.29;
      q.y=pos.y+(roll()-.45)*.44;
      // Store longitudinal motion in road coordinates. Start at the
      // bumper even if a long frame carried it past the pickup centre.
      q.z=hero.z+Math.max(2.57,pos.z)+roll()*.28;
      q.vx=hero.vx*.77+side*spread*(7+roll()*8)*speed;
      q.vy=low?-1-roll()*5:(4.3+roll()*7.6)*(1-.5*spread)*Math.sqrt(speed);
      q.vz=hero.v*(.88+roll()*.25);
      q.drag=fine?4.4:chip?1.55:2.6;
      q.radius=chip?.037+roll()*.039:.009+roll()**2*.025;
      q.aspect=.43+.65*roll();
      q.angle=roll()*Math.PI*2;
      q.rotation=0;
      q.spin=side*(11+roll()*29);
      q.toast=.72+roll()*.84;
    }
  }
  function update(dt,hero){
    const c=Math.cos(hero.yaw),s=Math.sin(hero.yaw);
    for(const q of pool){
      if(!q.life)continue;
      q.t+=dt;
      if(q.t>=q.life){q.life=0;continue;}
      const decay=Math.exp(-q.drag*dt);
      const lateral=Math.sqrt(decay);
      q.x+=2*q.vx*(1-lateral)/q.drag;q.z+=q.vz*(1-decay)/q.drag;
      q.vx*=lateral;q.vz*=decay;
      q.y+=(q.vy-9.5*dt)*dt;q.vy-=19*dt;
      q.rotation+=q.spin*dt;
      const z=q.z-hero.z;
      if(z<=-6.6){q.life=0;continue;}
      // Deflect off the hood and roof, or skip along the asphalt.
      const x=q.x-hero.x,along=x*s+z*c;
      const overCar=Math.abs(x*c-z*s)<.98&&Math.abs(along)<2.52;
      const floor=overCar?1.14+.68*clamp(1.25-along,0,1):.016;
      if(q.y<floor+q.radius){
        q.y=floor+q.radius;
        if(q.vy<0)q.vy*=-.43;
        q.spin*=.65;
        if(!overCar){q.vx*=.78;q.vz*=.72;}
      }
      const age=q.t/q.life,fade=clamp(Math.min((1-age)*3.5,(z+6.6)*.48),0,1);
      const mesh=q.dust?dust:flakes;
      dummy.position.set(q.x,q.y,z);
      if(q.dust){
        const size=.38+age*1.12;
        dummy.rotation.set(0,Math.PI,q.angle+age);
        dummy.scale.set(size,size*.84,1);
        tint.setRGB(1,.56,.16).multiplyScalar(.91*(1-age)**2);
      }else{
        const r=q.radius*fade,a=q.angle+q.rotation;
        dummy.rotation.set(a,a*.71,q.angle-a*.45);
        dummy.scale.set(r,r*q.aspect,r*.49);
        tint.setRGB(q.toast,q.toast**1.5,q.toast**2);
      }
      dummy.updateMatrix();
      mesh.setColorAt(mesh.count,tint);
      mesh.setMatrixAt(mesh.count++,dummy.matrix);
    }
    for(const mesh of [flakes,dust])if(mesh.count)mesh.instanceColor.needsUpdate=true;
  }
  return {burst,update};
}

export function nuggetModels(scene,map){
  const items=grp(0,0,0,scene),volume=crustVolume(),material=breading(map,volume),dummy=new THREE.Object3D();
  items.name='Road nuggets';
  function batch(geo,m,count){
    const mesh=new THREE.InstancedMesh(geo,m,count);
    mesh.castShadow=mesh.receiveShadow=m===material;
    mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    items.add(mesh);return mesh;
  }
  // A missed pickup can stay active after a neighbour has been collected.
  const models=contours.map((_,i)=>[false,true].map(near=>batch(nuggetGeometry(i,near,volume),material,36)));
  const penumbra=tex(64,64,g=>{
    const gradient=g.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'#150903b0');gradient.addColorStop(1,'#15090300');
    g.fillStyle=gradient;g.fillRect(0,0,64,64);
  });
  const shadows=batch(new THREE.PlaneGeometry(1.35,1.03).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({transparent:true,map:penumbra,depthWrite:false,opacity:.43}),36);
  function put(mesh){
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count++,dummy.matrix);
  }
  const crumbs=breadingBurst(batch,material);
  return {
    items,burst:crumbs.burst,
    begin(){for(const m of items.children)m.count=0;},
    place(kind,position,t){
      dummy.position.copy(position);
      dummy.rotation.set(.36+.25*Math.cos(t*.76),t,.22*Math.sin(t*1.3)+kind*.23,'YXZ');
      put(models[kind][position.z<15?1:0]);
      dummy.position.set(position.x,.016,position.z);
      dummy.rotation.set(0,0,0);
      // Diffuse occlusion immediately below, separate from the long sun shadow.
      dummy.scale.set(1.1/position.y,1,.92/position.y);
      put(shadows);
      dummy.scale.setScalar(1);
    },
    finish(dt,hero){
      crumbs.update(dt,hero);
      for(const m of items.children)if(m.count)m.instanceMatrix.needsUpdate=true;
    }
  };
}
