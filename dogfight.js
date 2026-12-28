// Terrorist planes box in Zek Force One, a gatling turret rises out of the roof, and Zek shoots back.
// Everything lives in the jet's own frame: the sky moves, the jet stays near the origin with its nose along +z.
import { THREE, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, damp, cam, shot, camTo, onUpdate, tween, wait, onEnd, cine, hint, say, reveal, minigame, pop, shake, hitstop, music, sfx } from './core.js';
import { loadGuns, gunMotor, startBurst, shotInterval } from './audio.js';
import * as K from './models.js';
import { fighter, chute, warhead, makeHeadwinds } from './raiders.js';
import { parachutist, ragdoll } from './pilots.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, sign, tube, M, fuse } = K;
const COARSE = matchMedia('(pointer:coarse)').matches, UP = V(0, 1, 0), RED = 0xc81e1e;
const lowHealth = fraction => fraction>0 && fraction<=.25;
const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
const asChar = (o, y, z = 0) => ({ root: o, head: grp(0, y, z, o) });

const rocket = () => { const g = grp(), b = cyl(.17, .17, 2, mat(0xe8eaee, { roughness: .4 }), 0, 0, 0, g, 14); b.rotation.x = Math.PI / 2; const n = M(new THREE.ConeGeometry(.17, .5, 14), mat(RED), 0, 0, 1.25, g); n.rotation.x = Math.PI / 2; for (let i = 0; i < 2; i++) box(.8, .02, .4, mat(RED), 0, 0, -.8, g).rotation.z = i * Math.PI / 2; const f = sph(.24, glow(0xffb04a, 6), 0, 0, -1.15, g, 1, 1, 1.9); g.traverse(o => { o.castShadow = false; }); g.visible = false; f.castShadow = false; return g; };

// ---------- the gun ----------
export function turret(J) {
  // the hull is stretched along z, so undo that before anything turns
  const R = grp(0, 1.1, 1.62, J); J.beacon[0].position.z = .7; R.scale.z = 1 / J.scale.z; const st = mat(0x2b2f36, { metalness: .9, roughness: .34 }), lt = mat(0x8f98a3, { metalness: 1, roughness: .26 }), au = mat(0xe0a92e, { metalness: 1, roughness: .24 }), gn = mat(0x0f6a35, { roughness: .35, metalness: .3 }), br = mat(0xd9a03a, { metalness: 1, roughness: .3 });
  const col = M(new THREE.TorusGeometry(.8, .06, 12, 56), lt, 0, .06, 0, R); col.rotation.x = Math.PI / 2; const pit = cyl(.79, .79, .02, mat(0x050608), 0, .05, 0, R, 40); pit.receiveShadow = false; M(new THREE.CylinderGeometry(.82, .86, .5, 56, 1, true), mat(0xe4e7ec, { roughness: .4, side: 2 }), 0, -.19, 0, R); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; cyl(.025, .025, .04, st, Math.cos(a) * .8, .12, Math.sin(a) * .8, R, 6); }
  const door = [-1, 1].map(s => { const h = grp(s * .8, .09, 0, R), d = M(new THREE.CylinderGeometry(.8, .8, .045, 32, 1, false, s > 0 ? 0 : Math.PI, Math.PI), gn, -s * .8, 0, 0, h); box(.03, .02, .5, au, -s * .25, .03, 0, h); d.castShadow = true; return h; });
  const Y = grp(0, 0, 0, R), z = K.makeZek('jiggly'); z.root.position.set(0, -.36, -.22); z.shades.visible = true; z.setFace('smug'); Y.add(z.root);
  const ring = M(new THREE.TorusGeometry(.7, .045, 10, 48), st, 0, .12, 0, Y); ring.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const a = rbox(.09, .62, .34, .03, st, s * .37, .36, .62, Y); a.rotation.x = .12; const p = cyl(.09, .09, .1, au, s * .37, .62, .66, Y, 20); p.rotation.z = Math.PI / 2; const sh = rbox(.5, .62, .05, .03, gn, s * .62, .5, .7, Y); sh.rotation.y = s * .42; rbox(.36, .035, .06, .01, au, s * .62, .72, .73, Y).rotation.y = s * .42; }
  const P = grp(0, .62, .66, Y); rbox(.4, .34, .62, .06, st, 0, 0, -.02, P); const mo = cyl(.23, .23, .5, st, 0, 0, .5, P, 32); mo.rotation.x = Math.PI / 2; for (const q of [.3, .5, .7]) { const c = M(new THREE.TorusGeometry(.232, .016, 8, 36), au, 0, 0, q, P); c.castShadow = false; }
  const sg = sign('COMPLAINTS', { w: .5, h: .13, fg: '#ffcf4a', bg: '#0c0d10', size: 220 }); for (const s of [-1, 1]) { const q = s > 0 ? sg : sg.clone(); q.position.set(s * .206, .06, -.02); q.rotation.y = s * Math.PI / 2; P.add(q); }
  const dr = cyl(.27, .27, .34, gn, -.47, -.12, -.02, P, 30); dr.rotation.z = Math.PI / 2; cyl(.275, .275, .04, au, -.47, -.12, -.02, P, 30).rotation.z = Math.PI / 2; for (let i = 0; i < 9; i++) { const k = i / 8, a = Math.PI * (1 - k), o = cyl(.022, .022, .2, br, lerp(-.42, -.12, k), .16 + Math.sin(a) * .15, .06, P, 8); o.rotation.x = Math.PI / 2; } // drum and belt
  const grips = [1, -1].map(s => { const h = grp(s * .17, .02, -.42, P); cyl(.032, .032, .2, mat(0x0a0a0c), 0, 0, 0, h, 12); box(.04, .03, .14, st, 0, .1, .07, h); return h; });
  const bore=mat(0x020202), B = grp(0, 0, .72, P); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = cyl(.036, .036, 1.9, lt, Math.cos(a) * .118, Math.sin(a) * .118, .95, B, 14); b.rotation.x = Math.PI / 2; const h = cyl(.022, .022, .02, bore, Math.cos(a) * .118, Math.sin(a) * .118, 1.905, B, 10); h.rotation.x = Math.PI / 2; } for (const [q, r] of [[.35, .175], [1.05, .17], [1.72, .18]]) { const c = cyl(r, r, .06, q > 1.5 ? au : st, 0, 0, q, B, 30); c.rotation.x = Math.PI / 2; } const ax = cyl(.03, .03, 1.7, st, 0, 0, .85, B, 10); ax.rotation.x = Math.PI / 2;
  fuse(B); fuse(P, [B, ...grips]); fuse(Y, [P, z.root]); fuse(R,[Y,...door]);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, map: tex(128, 128, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); c.translate(64, 64); const g = c.createRadialGradient(0, 0, 0, 0, 0, 40); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffd34a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); c.fillStyle = '#ffb02e'; for (let i = 0; i < 7; i++) { c.rotate(TAU / 7); c.beginPath(); c.moveTo(-7, 8); c.lineTo(0, 62); c.lineTo(7, 8); c.fill(); } }) })); fl.position.set(0, 0, 2.05); fl.visible = false; B.add(fl); const li = new THREE.PointLight(0xffb04a, 0, 9, 1.4); li.position.set(0, .2, 2); P.add(li);
  z.reach = { L: { p: V(), w: 1 }, R: { p: V(), w: 1 } }; Y.visible = false; const T = { R, Y, P, B, z, door, fl, li, spin: 0, yaw: 0, pitch: 0, flash: 0, muzzle: () => P.localToWorld(V(0, 0, 2.75)) };
  T.lift = k => { Y.visible = k > .001; Y.position.y = -1.95 * (1 - k); }; T.open = k => door.forEach((d, i) => { d.rotation.z = (i ? -1 : 1) * 2.15 * k; });
  T.update = dt => { Y.rotation.y = T.yaw; P.rotation.x = -T.pitch + rand(-.009, .009) * T.flash; P.position.z = .66 - T.flash * .11; B.rotation.z += T.spin * dt; T.flash = Math.max(0, T.flash - dt * 16); fl.visible = T.flash > .1; fl.scale.setScalar(.6 + T.flash * rand(.7, 1.35)); fl.material.rotation = rand(TAU); li.intensity = T.flash * 22 + (T.fill || 0); if (!Y.visible) return; grips[0].getWorldPosition(z.reach.L.p); grips[1].getWorldPosition(z.reach.R.p); z.headX = -T.pitch * .5; z.update(dt); }; return T;
}

// Draw a turbine vortex, fast wisps and its leading pressure ring in one
// mesh per engine. The vertex shader curls the ribbons down the same axis
// as the push. The front reaches the unsafe lane on the damage tick.
function slipstream(parent) {
  const strips=11, steps=76, vertices=[], index=[];
  for(let j=0;j<strips;j++) for(let i=0;i<=steps;i++){
    const k=vertices.length/3;
    for(const edge of [-1,1]) vertices.push(i/steps,j,edge);
    if(i) index.push(k-2,k-1,k,k,k-1,k+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(index);
  const material=new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},power:{value:0},front:{value:0},fade:{value:0},hit:{value:0}},
    transparent:true,side:THREE.DoubleSide,depthWrite:false,
    vertexShader:`
      uniform float clock,power,front;
      varying float edge,light,alpha;
      void main(){
        float u=position.x, j=position.y;
        edge=position.z;
        float z=u;
        float a=6.283185*(j*.382+u*(1.05+front*.44));
        float r=2.2+u*(1.7+power*1.6);
        float wave=.5+.5*sin(19.*u-11.*clock+j*3.);
        r+=.34*sin(11.*u-clock*3.+j)+.19*wave;
        float width=.16+.28*wave;
        alpha=.62*sin(3.141593*u);
        light=wave;
        if(j>5.5){
          // Short streaks travel faster than the main funnel.
          z=fract(clock*.86+j*.27)*.76+.24*u;
          a=6.283185*(j*.25+z*.77)-clock*3.;
          r=2.7+2.3*z;
          width=.19*sin(3.141593*u);
          alpha=.95*sin(3.141593*u);
          light=1.;
        }
        if(j>8.5){
          // A thin white crest and a broad blue band just behind it.
          z=j>9.5?1.:.97;
          a=6.283185*u;
          r=4.3+power*1.35+.18*sin(a*5.-clock*7.);
          width=j>9.5?.14:.52;
          light=j>9.5?1.:.08;
          alpha=j>9.5?.94:.56;
        }
        float radius=(r+width*edge)*(.53+.47*power);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*radius,sin(a)*radius,z,1.);
      }`,
    fragmentShader:`
      uniform float fade,hit;
      varying float edge,light,alpha;
      void main(){
        float feather=1.-smoothstep(.45,1.,abs(edge));
        vec3 color=mix(vec3(.012,.29,.69),vec3(1.28,2.1,2.55),light);
        color=mix(color,vec3(1.8,.13,.015),hit);
        gl_FragColor=vec4(color,alpha*feather*fade);
      }`
  });
  material.forceSinglePass=true;
  const jets=[0,1].map(()=>{
    const o=new THREE.Mesh(g,material);
    o.visible=false;
    o.frustumCulled=false;
    parent.add(o);
    return o;
  });
  const end=V(), u=material.uniforms;
  let rotation=0;
  return (dt,targets,wind,power)=>{
    const t=wind?wind.t/wind.duration:0;
    // Wind up close to the intake, release, then wash past the gunner.
    const front=clamp((t-.32)/.68,0,1);
    const wash=wind?clamp((wind.t-wind.duration)/.36,0,1):0;
    u.clock.value+=dt;
    rotation+=dt*(2+power*6);
    u.power.value=power;
    u.front.value=front;
    u.fade.value=Math.min(1,t*6)*(1-wash);
    u.hit.value=wind?.hit && !wind.cleared ? .85 : 0;
    for(let i=0;i<2;i++){
      const o=jets[i];
      o.visible=!!wind && (targets[2].hp>0 || targets[i].hp>0);
      if(!o.visible) continue;
      o.position.copy(targets[i].p);
      end.set(-wind.side*2.8+(i?1:-1)*1.5,2.8,7);
      const length=o.position.distanceTo(end);
      o.lookAt(end);
      o.rotateZ((i?1:-1)*rotation);
      const radius=1+wash*.68;
      o.scale.set(radius,radius,lerp(3+power*6,length,front)+wash*5);
    }
  };
}

// Bake the cloud detail once and advect the layers at different speeds.
function stormSky(parent){
  const clouds=tex(512,512,(ctx,size)=>{
    const tile=document.createElement('canvas'), g=tile.getContext('2d');
    ctx.globalCompositeOperation='lighter';
    for(let n=8;n<=256;n*=2){
      // Wrap the outer samples too, so bilinear interpolation is continuous
      // where the sky crosses an edge of the noise tile.
      tile.width=tile.height=n+2;
      const image=g.createImageData(n+2,n+2), samples=new Uint8Array(n*n);
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*256;
      for(let y=0;y<n+2;y++) for(let x=0;x<n+2;x++){
        const i=4*(y*(n+2)+x);
        image.data[i]=image.data[i+1]=image.data[i+2]=samples[y%n*n+x%n];
        image.data[i+3]=255;
      }
      g.putImageData(image,0,0);
      ctx.globalAlpha=.39*Math.pow(8/n,.63);
      ctx.drawImage(tile,-size/n,-size/n,size+2*size/n,size+2*size/n);
    }
  },{repeat:[1,1]});
  clouds.colorSpace=THREE.NoColorSpace;
  clouds.anisotropy=1;
  const uniforms={clouds:{value:clouds},time:{value:0},strength:{value:0},pulse:{value:0},beam:{value:0}};
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
        gl_Position=vec4(position.xy,.999999,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D clouds;
      uniform float time,strength,pulse,beam;
      void main(){
        vec2 wind=vec2(.042*time,0.);
        vec2 q=p*vec2(.22,.58);
        float n=texture2D(clouds,q+wind).r;
        float haze=smoothstep(.45,.76,n)*smoothstep(.02,.84,p.y)*.23;
        float shade=beam*(.73+.17*smoothstep(.1,1.5,length(p)));
        float opacity=haze*(1.-shade)+shade;
        vec3 light=vec3(.74,.83,.93)*haze*(1.-shade)+vec3(.018,.012,.024)*shade;
        if(strength==0.){
          gl_FragColor=vec4(light/max(.001,opacity),opacity);
          return;
        }
        float billow=texture2D(clouds,q*1.84+wind*2.7+vec2(.06,n*.24)).r;
        float wisps=texture2D(clouds,p*vec2(.78,2.1)+wind*5.+billow*.19).r;
        float depth=n+.46*billow+.21*wisps-.80;
        float base=p.y+depth*.76+.06*p.x;
        float shelf=smoothstep(-.22,.18,base);
        float rim=1.-smoothstep(.0,.31,abs(base+.085));
        vec3 cloud=mix(vec3(.006,.012,.026),vec3(.105,.16,.22),smoothstep(-.2,.23,depth));
        cloud+=vec3(.17,.23,.29)*rim*(.65+depth);
        vec2 cell=p-vec2(.93*sin(time*3.6),.43);
        cloud+=vec3(.28,.52,.86)*exp(-dot(cell,cell)*3.)*(.09+pulse)*(.55+billow);
        // Let the original sunlit horizon and lower cloud banks show through.
        float gap=smoothstep(-.51,-.16,p.y);
        float cover=strength*mix(.64,.35+.64*shelf,gap);
        vec3 storm=mix(vec3(.036,.064,.098),cloud,gap);
        float alpha=mix(opacity,1.,cover);
        gl_FragColor=vec4(mix(light,storm,cover)/max(.001,alpha),alpha);
      }`
  });
  material.map=clouds; // managed by the scene texture warmup and disposal
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  sky.name='Tempest sky';
  sky.renderOrder=1;
  sky.visible=sky.frustumCulled=false;
  parent.add(sky);
  return (t,power,flash,beam=0,visible=true)=>{
    sky.visible=visible;
    uniforms.beam.value=beam;
    uniforms.time.value=t; uniforms.strength.value=power; uniforms.pulse.value=flash;
  };
}

// Reuse one mesh for the storm leaders, forks and return strokes.
function lightning(parent,rig,turret){
  const sky=stormSky(parent);
  const segments=32, feed=12, strips=feed+10, vertices=strips*(segments+1)*2;
  const geo=new THREE.BufferGeometry(), index=[];
  const pos=new THREE.BufferAttribute(new Float32Array(vertices*3),3).setUsage(THREE.DynamicDrawUsage);
  const uv=new THREE.BufferAttribute(new Float32Array(vertices*2),2);
  for(let i=0;i<vertices;i+=2){
    const u=(i/2)%(segments+1);
    uv.setXY(i,-1,u/segments); uv.setXY(i+1,1,u/segments);
    if(u<segments) index.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  geo.setIndex(index); geo.setAttribute('position',pos); geo.setAttribute('uv',uv);
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    vertexShader:`varying vec2 line;
      void main(){line=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 line;
      void main(){
        float d=abs(line.x);
        vec3 light=vec3(.038,.19,.56)*(1.-d)*(1.-d);
        light+=vec3(.10,.58,1.6)*(1.-smoothstep(.04,.32,d));
        light+=vec3(3.,2.6,3.)*(1.-smoothstep(.02,.112,d));
        gl_FragColor=vec4(light,1.);
      }`
  });
  mat.forceSinglePass=true;
  const mesh=new THREE.Mesh(geo,mat);
  mesh.renderOrder=2;
  mesh.visible=mesh.frustumCulled=false;
  parent.add(mesh);
  const star=tex(256,256,c=>{
    c.translate(128,128);
    const glow=c.createRadialGradient(0,0,0,0,0,126);
    glow.addColorStop(0,'white'); glow.addColorStop(.07,'#c8faff');
    glow.addColorStop(.2,'#86c8ffb7'); glow.addColorStop(.5,'#3574e34a');
    glow.addColorStop(1,'#2356ae00'); c.fillStyle=glow; c.fillRect(-128,-128,256,256);
    c.globalCompositeOperation='lighter';
    const ray=c.createLinearGradient(0,0,126,0);
    ray.addColorStop(0,'#efffff'); ray.addColorStop(.34,'#99dfffbb'); ray.addColorStop(1,'#7875ff00');
    c.fillStyle=ray;
    for(let i=0;i<40;i++){
      const w=i%9===0?3:1;
      c.rotate(2.4); c.beginPath(); c.moveTo(0,-w);
      c.lineTo(67+56*Math.sin(53*i),0); c.lineTo(0,w); c.fill();
    }
  });
  const flares=Array.from({length:3},()=>{
    const f=new THREE.Sprite(new THREE.SpriteMaterial({map:star,transparent:true,
      depthWrite:false,blending:THREE.AdditiveBlending}));
    f.renderOrder=3; f.visible=false; parent.add(f);
    return f;
  });
  const hands=[V(),V()], impact=flares[2].position;
  const end=V(), start=V(), along=V(), across=V(), eye=V(), point=V();
  const path=Array.from({length:segments+1},()=>V());
  flares[2].name='Tempest impact';
  const noise=k=>{const u=Math.sin(k*78.233)*43758.5453;return u-Math.floor(u)-.5;};
  let age=1, force=1, channel=0, firingHand=0;
  // Split each span at an irregular point. Large bends persist while
  // finer branches flicker, and a return stroke follows the same channel.
  function bolt(j,a,b,width,seed,taper){
    path[0].copy(a); path[segments].copy(b);
    along.subVectors(b,a);
    across.crossVectors(along,eye.subVectors(cam.position,a)).normalize();
    const span=Math.min(84,along.length());
    for(let step=segments;step>1;step/=2){
      const rough=span*.34*step/segments;
      for(let i=step/2;i<segments;i+=step){
        const k=seed+131*j+i;
        path[i].lerpVectors(path[i-step/2],path[i+step/2],.5+.44*noise(k+39))
          .addScaledVector(across,rough*noise(k));
      }
    }
    let n=2*j*(segments+1);
    for(let i=0;i<=segments;i++){
      const w=width*(1-taper*i/segments)*(.98+.28*noise(seed+i));
      point.copy(path[i]).addScaledVector(across,-w);
      pos.setXYZ(n++,point.x,point.y,point.z);
      point.addScaledVector(across,2*w);
      pos.setXYZ(n++,point.x,point.y,point.z);
    }
  }
  function branch(j,i){
    const root=2*(j*(segments+1)+i);
    start.fromBufferAttribute(pos,root).lerp(point.fromBufferAttribute(pos,root+1),.5);
  }
  function strike(side,clear,shield,number){
    age=0; channel+=73;
    force=(clear ? .86 : 1)*(number===3?1.38:1);
    // Keep a near miss in the outer third of the view. Anchor the bolt in
    // world space once it lands so the jet banks away from the aftershock.
    impact.set(clear?side*.59:side*.085,clear?-.07:-.23,0).unproject(cam);
    impact.sub(cam.position).setLength(22).add(cam.position);
    firingHand=hands[0].distanceToSquared(impact)<hands[1].distanceToSquared(impact)?0:1;
    flares[2].material.color.set(shield?0x58ffff:0xbfeaff);
    FX.emit(impact,{n:40,speed:21,life:.42,color:shield?0x63fff1:0xaedaff,
      size:.49,grow:.16,dir:V(0,3,-12)});
    FX.emit(impact,{n:12,speed:8,life:.34,color:0x327bdb,size:2.3,grow:2.1,alpha:.32});
  }
  function hide(){
    sky(0,0,0,0,false); mesh.visible=false;
    for(const f of flares) f.visible=false;
    age=1; turret.fill=0; turret.li.color.set(0xffb04a);
  }
  function draw(t,dt,active,beam){
    if(!active && !mesh.visible) return sky(t,0,0,beam);
    age+=dt;
    const power=active?rig.surge:1-ease.soft(clamp((age-.16)/.47,0,1));
    if(power<=.001){ hide(); return sky(t,0,0,beam); }
    const flash=force*(Math.max(0,1-age/.17)+.58*Math.max(0,1-Math.abs(age-.175)/.055));
    sky(t,power,flash);
    turret.fill=flash*19;
    turret.li.color.set(flash>.02?0x85caff:0xffb04a);
    mesh.visible=true;
    for(let i=0;i<2;i++){
      rig.eng[i].hand.localToWorld(hands[i].set(0,-1.23,0));
      const f=flares[i];
      f.visible=true; f.position.copy(hands[i]); f.position.z-=1.6;
      f.scale.setScalar(power*(15+flash*7+1.3*Math.cos(23*t)));
      f.material.rotation=t*(i?2:-2);
    }
    const burst=flares[2];
    burst.visible=age<.31;
    burst.scale.setScalar(19*force*(1+age*.54));
    const peak=1-ease.soft(clamp((age-.038)/.057,0,1));
    burst.material.opacity=.86*peak+.14*Math.max(0,1-age/.31);
    burst.material.rotation=channel;
    const seed=channel+Math.floor((age<.25?t-age:t)*4)*71;
    // Two broad cloud-to-hand leaders and a thinner vertical leader.
    for(let j=0;j<3;j++){
      const s=j===0?-1:1;
      end.set(j===2?-39:s*109,j===0?43:73,12).add(rig.root.position);
      bolt(j,hands[j%2],end,power*(j===2?.84:1.36)*(1+.4*flash+.18*Math.sin(t*21+j)),seed,.53);
    }
    for(let j=3;j<feed;j++){
      const parent=j%3, sign=j%2?1:-1;
      branch(parent,5+Math.floor((j-3)/3)*8+parent*2);
      end.copy(start);
      end.x+=sign*(23+18*noise(seed+j));
      end.y+=14+47*noise(seed-j);
      bolt(j,start,end,power*(.57+.47*noise(seed+j+5)),seed,.94);
    }
    if(flash>0){
      // Branch away from the main channels and out into the slipstream
      // near the camera. The roots track the actual displaced vertices.
      for(let j=0;j<2;j++){
        const width=j===firingHand?5.4:1.24*Math.max(0,1-age/.105);
        bolt(feed+j,hands[j],impact,flash*width,channel,.46);
      }
      for(let j=0;j<8;j++){
        branch(feed+firingHand,8+j*3);
        const a=j*2.4+channel, r=7+6*noise(j+channel);
        end.set(Math.cos(a)*r,Math.sin(a)*r,0).applyQuaternion(cam.quaternion).add(start);
        bolt(feed+2+j,start,end,flash*(.6+.52*noise(j)),channel,.96);
      }
    }
    geo.setDrawRange(0,(flash>0?strips:feed)*segments*6);
    pos.needsUpdate=true;
  }
  return {draw,strike,hide};
}

// One expanding fireball behind the fragments. Sample a turbulent shell
// on the camera-facing hemisphere, then cool the outer folds into soot.
function reactorBlast(parent){
  const material=new THREE.ShaderMaterial({
    uniforms:{age:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float age;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      void main(){
        vec2 p=v*vec2(.96,1.12);
        float r=length(p);
        if(r>1.)discard;
        float z=sqrt(max(0.,1.-r*r));
        vec2 q=p*(4.6-2.*z)+vec2(.4,-age*1.55);
        float fire=0.;
        float amp=.55;
        for(int i=0;i<4;i++){
          fire+=amp*noise(q);
          q=mat2(1.82,1.17,-1.17,1.82)*q+vec2(1.25,age);
          amp*=.5;
        }
        float edge=r+.55*fire;
        float heat=1.45-edge*.57+.24*sin(fire*16.+age*4.)-.86*age;
        vec3 color=mix(vec3(.07,.035,.046),vec3(1.,.062,.004),smoothstep(.14,.64,heat));
        color=mix(color,vec3(2.7,.7,.035),smoothstep(.57,.9,heat));
        color=mix(color,vec3(3.8,2.7,1.1),smoothstep(.93,1.25,heat));
        float alpha=(1.-smoothstep(.86,1.08,edge))*(1.-smoothstep(.5,1.23,age));
        gl_FragColor=vec4(color,alpha);
      }`
  });
  const shell=new THREE.Mesh(new THREE.PlaneGeometry(),material);
  shell.visible=false;
  parent.add(shell);
  let age=0, scale=1;
  return {
    ignite(p,size){
      shell.position.copy(p);
      shell.visible=true;
      age=0;
      scale=size;
    },
    update(dt){
      if(!shell.visible) return;
      age+=dt;
      material.uniforms.age.value=age;
      shell.visible=age<1.23;
      shell.position.y+=dt*scale*6;
      shell.scale.setScalar(scale*(8+53*(1-Math.exp(-age*5.3))));
      shell.quaternion.copy(cam.quaternion);
    },
    hide(){shell.visible=false;}
  };
}

// Streaks share one draw call even during sustained fire. Detached parts
// keep their world transform and tumble about their own centre of mass.
function shrapnel(parent) {
  const root=grp(0,0,0,parent), chunks=[];
  const hot=Array.from({length:80},()=>({p:V(),v:V(),life:0,size:1}));
  const streaks=new THREE.InstancedMesh(new THREE.ConeGeometry(.68,1,4).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xffb347,transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false}),hot.length);
  streaks.frustumCulled=false;
  streaks.count=0;
  root.add(streaks);
  const axis=V(0,0,1), dir=V(), scale=V(), q=new THREE.Quaternion(), m=new THREE.Matrix4();
  let next=0;
  function spark(p,n=5,size=1) {
    for(let i=0;i<n;i++) {
      const h=hot[next++%hot.length], a=rand(TAU), speed=rand(9,27);
      h.life=rand(.13,.32);
      h.size=size;
      h.p.copy(p);
      h.v.set(speed*Math.cos(a),speed*Math.sin(a),rand(-14,-4)).multiplyScalar(size);
    }
  }
  function eject(part,sign) {
    if(part.userData.free) return;
    part.userData.free=true;
    part.updateWorldMatrix(true,true);
    const o=grp(0,0,0,root);
    new THREE.Box3().setFromObject(part).getCenter(o.position);
    o.attach(part);
    chunks.push({o,v:V(sign*rand(10,18),rand(4,11),rand(-12,-3)),age:0,spin:sign*rand(2,5)});
    spark(o.position,22);
    FX.boom(o.position,1.1);
  }
  function step(dt) {
    if(!root.visible) return;
    for (const c of chunks) {
      if(!c.o.visible) continue;
      c.age+=dt;
      c.o.visible=c.age<3.2;
      c.v.y-=18*dt;
      c.o.position.addScaledVector(c.v,dt);
      c.o.rotateX(dt*2);
      c.o.rotateZ(dt*c.spin);
      if(c.age<1.4 && Math.random()<dt*13) FX.smoke(c.o.position,1.35);
    }
    streaks.count=0;
    for (const h of hot) {
      if(h.life<=0 || (h.life-=dt)<=0) continue;
      h.p.addScaledVector(h.v,dt);
      h.v.y-=26*dt*h.size;
      const w=Math.min(1,h.life*7);
      q.setFromUnitVectors(axis,dir.copy(h.v).normalize());
      scale.set(.085*w*h.size,.085*w*h.size,h.v.length()*.06*w);
      streaks.setMatrixAt(streaks.count++,m.compose(h.p,q,scale));
    }
    if(streaks.count) streaks.instanceMatrix.needsUpdate=true;
  }
  return {spark,eject,step,hide:()=>{ root.visible=false; }};
}

// Re-sample each wingtip at a fixed time interval so the vapour trail
// retains the shape of a turn at both low and high display rates.
function wingTrails(parent,H) {
  const segments=34, interval=1/42;
  const material=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,
    side:THREE.DoubleSide,vertexColors:true,blending:THREE.AdditiveBlending});
  const ribbons=H.eng.map(a=>{
    const geometry=new THREE.BufferGeometry(), pairs=[], colours=[];
    const pos=new THREE.BufferAttribute(new Float32Array((segments+1)*6),3);
    for(let i=0;i<=segments;i++) {
      const j=i*2, alpha=(1-i/segments)**2;
      colours.push(.31,.74,1,alpha,.31,.74,1,alpha);
      if(i) pairs.push(j-2,j-1,j,j,j-1,j+1);
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,4));
    geometry.setAttribute('position',pos);
    geometry.setIndex(pairs);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.frustumCulled=false;
    mesh.visible=false;
    parent.add(mesh);
    return {a,mesh,pos,tip:V(),last:V(),path:Array.from({length:segments},()=>V())};
  });
  let age=0,acc=0;
  return dt=>{
    const show=H.root.visible && H.form<.32;
    for(const r of ribbons) r.mesh.visible=show;
    if(!show) return;
    material.opacity=.59*Math.min(1,age/.55)*(1-H.form/.32);
    for(const {a,tip,last,pos,path} of ribbons) {
      a.wing.localToWorld(tip.set(a.s*9.23,.21,-5.8));
      if(!age) { last.copy(tip); for(const p of path) p.copy(tip); }
      for(let t=interval-acc;t<=dt;t+=interval) {
        const point=path.pop();
        path.unshift(point.lerpVectors(last,tip,t/dt));
      }
      for(let i=0;i<=segments;i++){
        const p=i?path[i-1]:tip, z=p.z+(i?(i-1)*interval+(acc+dt)%interval:0)*73;
        const w=.1+i*.016;
        pos.setXYZ(i*2,p.x,p.y-w,z);
        pos.setXYZ(i*2+1,p.x,p.y+w,z);
      }
      pos.needsUpdate=true;
      last.copy(tip);
    }
    age+=dt; acc=(acc+dt)%interval;
  };
}

// Hold relative to the gunner for the salvo and gust. Between them the
// interceptor changes altitude and recedes to the other side of the sight.
const volleyEnd=1.46, windStart=4, railStart=6.54;
const railLock=1.12, railFire=2.24, railExit=railFire+.76;
function interceptorRun(H,B) {
  const p=V(), from=V(), to=V(), velocity=V(), last=V(), delta=V();
  let spin=0, bank=0, pitch=.22, yaw=0, side, pass, turn, nextPass, damaged=0;
  function prepare(){
    const {nx,ny}=G.mouse;
    side=Math.abs(nx)>.16 ? Math.sign(nx) : pick([-1,1]);
    pass=Math.abs(ny)>.12 ? (ny>0?'skim':'dive') : pick(['skim','dive']);
    p.set(16*side,pass==='dive'?14:-10,137);
    B.radius=Math.hypot(p.x,p.z);
    B.a=Math.atan2(p.x,p.z);
    B.y=p.y;
    B.hold=1;
  }
  // Constant cruise speed with a finite acceleration ramp at either end.
  function travel(k){
    const ramp=.16, u=Math.min(k,1-k);
    const d=(u<ramp ? u*u/(2*ramp) : u-ramp/2)/(1-ramp);
    return k<.5?d:1-d;
  }
  function step(dt){
    const t=B.t, charging=B.act==='crossfire', changing=B.act==='transform';
    if(!charging && !changing && turn!==B.seq){
      if(turn!==undefined){
        side=Math.abs(B.lane)>.35 ? -Math.sign(B.lane) : p.x>0?1:-1;
        if(pass==='hook') pass=nextPass;
        else {
          nextPass=pass==='dive'?'skim':'dive';
          pass='hook';
        }
      }
      turn=B.seq;
      B.pass=pass;
      B.flank=side;
      from.copy(p);
      // A disabled railgun can cut a charge short. Limit the next leg
      // using the actual exit position so the jet never snaps back.
      to.set(-side*16,pass==='dive'?-10:pass==='skim'?14:21,pass==='hook'?174:158);
      to.sub(from).clampLength(0,47).add(from);
    }
    B.flight+=dt;
    const high=pass==='dive', hook=pass==='hook';
    const k=clamp((t-volleyEnd)/(windStart-volleyEnd),0,1);
    last.copy(p);
    if(changing){
      spin=damp(spin,0,5,dt);
      velocity.multiplyScalar(Math.exp(-5*dt));
      p.addScaledVector(velocity,dt);
    } else if(charging){
      // Threaten a head-on pass but break off well outside mech range.
      const lane=B.locked?B.lockLane:B.lane;
      if(B.fired) delta.set(18*side,high?13:-7,149);
      else delta.set(lane*8,4,110);
      delta.sub(p).multiplyScalar(2.5).clampLength(0,22.3);
      velocity.lerp(delta,1-Math.exp(-5*dt));
      if(B.fired) velocity.multiplyScalar(1-ease.soft(clamp((t-(railExit-.26))/.26,0,1)));
      p.addScaledVector(velocity,dt);
      B.maneuver=B.fired?'break':'charge';
    } else {
      p.lerpVectors(from,to,travel(k));
      if(dt>0) velocity.subVectors(p,last).divideScalar(dt);
      const angle=side*(high ? TAU*ease.soft(k) : (hook?-1.12:.94)*Math.sin(k*Math.PI)**2);
      spin=Math.atan2(Math.sin(angle),Math.cos(angle));
      B.maneuver=k===0?'volley':k===1?'wind'
        :hook?(k<.34?'climb':k<.7?'hook':'slash')
        :high?(k<.18?'dive':k<.78?'roll':'rake')
        :k<.23?'skim':k<.67?'knife-edge':'pull-up';
    }
    const settle=changing ? ease.soft(Math.min((t+dt)/2.05,1)) : 0;
    const weight=1-settle, z=lerp(p.z,65,settle), x=p.x*weight;
    B.a=Math.atan2(x,z);
    B.radius=Math.hypot(x,z);
    B.y=p.y*weight;
    B.hold=charging || changing ? damp(B.hold,0,8,dt)
      : 1-ease.soft(clamp(Math.min(k,1-k)/.2,0,1));
    const drag=Number(H.eng[1].ok.visible)-Number(H.eng[0].ok.visible);
    damaged=damp(damaged,drag,4,dt);
    const tracking=charging && !B.fired;
    bank=damp(bank,clamp(-velocity.x*.026+damaged*.36,-1,1)*(1-B.hold),6,dt);
    pitch=damp(pitch,tracking?.1:.12-velocity.y*.036,5,dt);
    yaw=damp(yaw,tracking?0:-velocity.x*.052,6,dt);
    H.lean=(bank+spin)*weight;
    H.yaw=yaw*weight;
    H.pitch=lerp(.22,pitch,weight);
  }
  return {prepare,step};
}

export function makeDogfight(s, J, fly) {
  const T = turret(J), proto = fighter(false), boss = fighter(true), all = grp(0, 0, 0, s), E = [], t0 = { t: 0 };
  for (let i = 0; i < 12; i++) { const ace = i === 11, o = ace ? boss : i ? proto.clone() : proto; o.visible = false; all.add(o); E.push({ o, ace, fl: o.children.filter(q => q.material && q.material.blending === THREE.AdditiveBlending && q.geometry.type === 'ConeGeometry'), st: 'off', hp: 1, max: ace ? 95 : 15, a: 0, r: 50, h: 4, da: 0, k: 1, ph: rand(9), p: V(), v: V(), ch: 0, t: 0 }); }
  const pilotSize = 2.15, canopySize = 1.7, canopyHits = 10, freefallHits = 19;
  const fallWindow = 4.1;
  const cano = chute(), pilot = parachutist();
  const CH = Array.from({ length: 6 }, () => {
    const c = cano.clone(), m = pilot.clone();
    m.visible = false;
    all.add(c, m);
    c.userData = { man: m, rag: ragdoll(m, pilotSize), pin: [V(), V(), V(), V()] };
    return c;
  });
  const PC = CH.map(c => ({ o: c, chute: true, hp: 0, p: V() })), RK = [0, 1, 2, 3].map(() => { const o = rocket(); all.add(o); return { o, on: false, hp: 2, p: V(), q: V(), v: 0, t: 0 }; });
  const tm = new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false }); tm.color.multiplyScalar(2); const tg = new THREE.BoxGeometry(.075, .075, 4.2), TR = [...Array(16)].map(() => { const o = new THREE.Mesh(tg, tm); o.visible = false; all.add(o); return { o, k: 1, a: V(), b: V(), d: 1 }; });
  const CN = 40, cs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.022, .022, .13, 8), mat(0xe0a83a, { metalness: 1, roughness: .25 }), CN), CA = [...Array(CN)].map(() => ({ p: V(0, -999, 0), v: V(), r: 0 })), mx = new THREE.Matrix4(), qu = new THREE.Quaternion(), eu = new THREE.Euler(), one = V(1, 1, 1), look = new THREE.Object3D(), tmp = V(), dir = V(); cs.frustumCulled = false; all.add(cs); let ci = 0, ti = 0, chi = 0;
  s.userData.dog = { E, RK, T };
  const blast=reactorBlast(all), debris=shrapnel(all), wake=slipstream(all), H=makeHeadwinds(s), B = { a: 0, y: 0, radius:90 };
  const trails=wingTrails(all,H), flyPass=interceptorRun(H,B), arcs=lightning(all,H,T);
  const BT = [90,90,344,14,14,14].map((max,part) => ({
    part, p: V(), hp: 0, max, size: [3.5,3.5,2.85,3,2.3,2.3][part], st:'off'
  }));
  for(const gun of BT.slice(4)){
    gun.line=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,10,1,true),
      new THREE.MeshBasicMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    gun.line.geometry.rotateX(Math.PI/2);
    gun.line.visible=false;
    all.add(gun.line);
  }
  const missile = warhead(), missiles = Array.from({length:9}, () => {
    const o=missile.clone(); o.visible=false; all.add(o);
    const exhaust=o.getObjectByName('exhaust');
    // Each motor changes colour independently on a successful return.
    for(const cone of exhaust.children) cone.material=cone.material.clone();
    return { o, exhaust, on:false, hp:2, p:V(), q:V(), d:V(), v:0, t:0 };
  });
  H.root.visible=false; all.add(H.root,H.beam);
  // Recoil changes the camera after the simulation tick. Attach the tip
  // to its final sightline, just in front of the lens, before drawing.
  const beforeRender=s.onBeforeRender, beamEnd=V();
  s.onBeforeRender=function(renderer,scene,camera){
    beforeRender.call(this,renderer,scene,camera);
    if(!H.beam.visible || camera!==cam) return;
    beamEnd.set(0,0,-H.beam.reach).applyMatrix4(camera.matrixWorld);
    const core=BT[2].p;
    H.beam.position.lerpVectors(core,beamEnd,.5);
    H.beam.scale.z=core.distanceTo(beamEnd);
    H.beam.lookAt(beamEnd);
    H.beam.updateMatrixWorld(true);
  };
  const place = () => {
    H.root.position.set(Math.sin(B.a)*B.radius,
      B.y+1.1+4.9*H.form+Math.sin(t0.t*1.2)*1.2*(1-(B.hold||0)),Math.cos(B.a)*B.radius);
    H.root.rotation.y=B.a+Math.PI;
  };

  const spawn = (e, a, r, h, far) => { e.a = a; e.r = r; e.h = h; e.da = rand(.13, .26) * pick([-1, 1]); e.k = .9; e.hp = e.max; e.st = 'fly'; e.ch = 0; e.v.set(0, 0, 0); e.o.visible = true; far === 'below' ? e.p.set(Math.sin(a) * r * 1.1, -46, Math.cos(a) * r * 1.1 - 14) : e.p.set(Math.sin(a) * 190, h + 24, Math.cos(a) * 190); };
  const kill = e => { e.st = 'dead'; e.t = 0; e.v.set(clamp(e.v.x, -12, 12) + rand(-3, 3), 5, -14); FX.boom(e.p, e.ace ? 3.4 : 2); sfx.blast(e.ace ? 1.4 : 1, side(e.p)); shake(e.ace ? .34 : .15); const c = CH[chi++ % CH.length]; c.visible = true; c.position.copy(e.p).add(V(0, 5, 0)); c.userData.t = c.userData.cut = c.userData.jolt = 0; c.rotation.set(0, 0, 0); c.scale.setScalar(.01); c.userData.rag.reset(tmp.copy(c.position).add(V(0, -.3 * canopySize - .4 * pilotSize, 0)), V(rand(-5, 5), 9, rand(-5, 5))); hang(c); PC[CH.indexOf(c)].hp = canopyHits; };
  // hands on the lines, shoulders in the harness; everything below that swings
  const hang = (c, attach = true) => {
    const u = c.userData;
    for (const [i, joint] of [3, 6, 5, 8].entries()) {
      const side = i % 2 ? 1 : -1;
      const x = i < 2 ? .19 * pilotSize : .31 * canopySize;
      const y = i < 2 ? -.3 * canopySize : .19 * canopySize;
      u.pin[i].set(side * x, y, .02).applyEuler(c.rotation).add(c.position);
      if (attach) u.rag.pins.set(joint, u.pin[i]);
    }
  };
  // a round lands on a body: it is thrown about, and what the round hit can come off
  const LIMB = { 2: 'HEADS UP', 5: 'HAND LUGGAGE', 8: 'HAND LUGGAGE', 4: 'DISARMED', 7: 'DISARMED', 11: 'EXTRA LEG ROOM', 14: 'EXTRA LEG ROOM', 10: 'EXTRA LEG ROOM', 13: 'EXTRA LEG ROOM' }, RAGS = [0x59624a, 0x424a38, 0x9a8a62], RD = [0xb01216, 0x7a0d10, 0xd8262a];
  const burst = (p, n, k = 1) => { FX.emit(p, { n, color: RD, speed: 8 * k, life: .45, size: .17 * k, g: 14, glow: false, drag: 1 }); if (n > 4) FX.emit(p, { n: 1, color: 0x7a1014, speed: 1, life: .3, size: .8, grow: 2, glow: false, alpha: .32, dir: V(0, 0, -9) }); FX.emit(p, { n: n > 4 ? 7 : 2, color: RAGS, speed: 7 * k, life: 1, size: .2, g: 7, glow: false, drag: 1.6 }); };
  function wound(q, to) {
    const u = q.o.userData, r = u.rag;
    dir.copy(to).sub(cam.position).normalize();
    dir.y += .22;
    const j = r.hit(to, dir, u.cut ? 26 : 22, u.cut ? 5 : 3);
    // Keep the angular response, but limit cumulative translation from a burst.
    tmp.set(0, 0, 0);
    for (let i = 0; i < r.V.length; i++) if (!r.gone.has(i)) tmp.add(r.V[i]);
    tmp.divideScalar(r.V.length - r.gone.size);
    const speed = tmp.length();
    if (speed > 8) {
      tmp.multiplyScalar(1 - 8 / speed);
      for (let i = 0; i < r.V.length; i++) if (!r.gone.has(i)) r.V[i].sub(tmp);
    }
    u.jolt = Math.min(1, u.jolt + .4);
    burst(r.X[j], 2);
    sfx.thwack(side(to));
    if (!u.cut) {
      if (q.hp === 6 || q.hp === 3) r.pins.delete(q.hp === 6 ? 5 : 8);
      return;
    }
    // Separate the big reactions by roughly a third of a second. Even
    // center hits progress through the closest remaining joints in stages.
    const hits = freefallHits - q.hp;
    if (hits !== 5 && hits !== 11 && hits !== 16) return;
    let joint, best = Infinity;
    for (const k of [5, 8, 11, 14, 4, 7, 10, 13, 2]) {
      if (r.gone.has(k)) continue;
      const miss = r.X[k].distanceToSquared(to);
      if (miss < best) { best = miss; joint = k; }
    }
    if (joint === undefined) return;
    const at = r.sever(joint, dir, rand(5, 11));
    if (!at) return;
    burst(at, 9, 1.2); sfx.tear(side(at)); hitstop(.03);
    return LIMB[joint];
  }
  const snip = q => { const u = q.o.userData; q.hp = freefallHits; u.cut = 1; u.t = 0; u.rag.free(rand(5, 10)); sfx.rip(); sfx.fall(); FX.emit(q.p.clone().add(V(0, 3.4, 0)), { n: 26, color: [0xc81e1e, 0xf4f1e8, 0xffcf4a], speed: 8, life: 1.2, size: .55, g: 5, glow: false, drag: 1.4 }); }; // the canopy goes, the rest carries on down
  const finishPilot = q => {
    const u = q.o.userData;
    const d = q.p.clone().sub(cam.position).normalize();
    const p = u.rag.breakApart(d);
    if (!p) return;
    // A short directional spray, then a softer cloud carried away in the slipstream.
    const drift = d.multiplyScalar(4).add(V(0, 0, -6));
    FX.emit(p, { n: 56, color: RD, speed: 12, size: .21, life: .46, spread: .36, dir: drift, drag: 2, g: 8, glow: false });
    FX.emit(p, { n: 24, color: RD, speed: 4.7, size: 1.65, grow: 3, life: .94, spread: .67, alpha: .34, dir: drift, drag: 1.3, glow: false });
    FX.emit(p, { n: 15, color: RAGS, speed: 9, size: .25, life: .64, spread: .25, g: 9, glow: false });
    sfx.breakup(side(p));
    hitstop(.045);
  };
  const drop = r => { r.returning = false; r.on = r.o.visible = false; };
  loadGuns(); let motor = null; onEnd(() => motor && motor.stop()); const side = p => tmp2.copy(p).applyMatrix4(cam.matrixWorldInverse).normalize().x, tmp2 = V();
  const step = dt => {
    t0.t += dt; T.update(dt); if (T.Y.visible && !motor) motor = gunMotor(); if (motor) motor.set(T.Y.visible ? Math.min(1, T.spin / 46) : 0, T.flash > .2);
    for (const e of E) {
      if (e.st === 'off') continue; e.t += dt;
      if (e.st === 'dead') { // spins away burning, then goes up
        e.v.y -= 15 * dt; e.p.addScaledVector(e.v, dt); e.o.rotateZ(dt * 5); e.o.rotateX(dt * 1.6); e.o.position.copy(e.p); FX.emit(e.p, { n: 2, color: [0xff7a1a, 0xffb02e, 0xff3b0a], speed: 1.5, life: .6, size: 2.2, grow: .3, spread: .7, dir: V(0, 0, -14) }); FX.emit(e.p, { n: 1, color: 0x26231f, speed: 1, life: 1.7, size: 2.4, grow: 2.2, glow: false, alpha: .6, dir: V(0, 0, -16) });
        if (e.t > 1.35) { FX.boom(e.p, 2.2); sfx.farBlast(side(e.p)); e.st = 'off'; e.o.visible = false; } continue;
      }
      e.a += e.da * dt; tmp.set(Math.sin(e.a) * e.r, e.h + Math.sin(t0.t * 1.1 + e.ph) * 3.6, Math.cos(e.a) * e.r); const b = e.p.clone(); e.p.lerp(tmp, 1 - Math.exp(-e.k * dt)); if (dt > 0) e.v.lerp(b.subVectors(e.p, b).divideScalar(dt), 1 - Math.exp(-5 * dt));
      dir.set(e.v.x, e.v.y, e.v.z * .4 + 52).normalize(); if (e.ch > 0) dir.lerp(tmp.copy(e.p).negate().normalize(), Math.min(1, (1.15 - e.ch) * 2.2)).normalize(); look.position.copy(e.p); look.lookAt(tmp.copy(e.p).add(dir)); look.rotateZ(clamp(-e.v.x * .035, -1.1, 1.1)); e.o.position.copy(e.p); e.o.quaternion.slerp(look.quaternion, 1 - Math.exp(-6 * dt)); for (const f of e.fl) f.scale.set(1, rand(.75, 1.2), 1);
    }
    debris.step(dt);
    if (H.root.visible) {
      place(); H.update(dt);
      BT.forEach((b,i)=>H.at(i,b.p));
      for(const i of [0,1]) {
        const a=H.eng[i];
        if(H.form<.25 && a.loss>.54 && Math.random()<dt*19) {
          const p=tmp.copy(BT[i].p);
          p.y+=1.2;
          if(!a.ok.visible) FX.fire(p,2.1);
          FX.smoke(p,a.ok.visible?1.35:2.6);
        }
      }
    }
    trails(dt);
    for (const c of CH) { const u = c.userData, r = u.rag; u.man.visible = c.visible; if (!c.visible) continue; u.t += dt; u.jolt = Math.max(0, (u.jolt || 0) - dt * 2.4); for (const b of r.bits) if (!r.broken && b.t < .8 && Math.random() < 1 - Math.exp(-32 * dt)) FX.emit(b.p, { n: 1, color: RD, speed: .6, life: .4, size: .15, g: 6, glow: false }); const pc = PC[CH.indexOf(c)];
      if (r.broken) {
        r.step(dt, { g: 17, wind: tmp.set(0, -6, -15) });
        c.scale.multiplyScalar(Math.exp(-10 * dt));
        c.position.z -= 14 * dt;
        if (r.breakAge >= .5) c.visible = u.man.visible = false;
        continue;
      }
      if (u.cut) { // the canopy has folded up and streams behind him
        r.step(dt, { g: 17, wind: tmp.set(0, -6, -15), drag: .5, gust: 26 }); dir.set(0, 0, -15).sub(r.V[1]).normalize(); if (dir.lengthSq() < .5) dir.copy(UP); c.quaternion.slerp(qu.setFromUnitVectors(UP, dir), 1 - Math.exp(-7 * dt)); const k = canopySize * (.16 + .84 * Math.exp(-u.t * 7)) * (1 + Math.sin(u.t * 31) * .16); c.scale.set(k, canopySize * (1 + Math.min(.35, u.t)), k * (1 + Math.sin(u.t * 23) * .2)); c.position.copy(r.X[1]); pc.p.lerpVectors(r.X[0], r.X[1], .5); if (u.t > fallWindow + .7) c.visible = u.man.visible = false; continue; }
      c.position.y -= 1.9 * dt; c.position.z -= 6.5 * dt; c.rotation.set(Math.sin(u.t * 1.7) * .1, 0, Math.sin(u.t * 2.4) * .22 + Math.sin(u.t * 26) * .3 * u.jolt); c.scale.setScalar(canopySize * Math.min(1, u.t * 3)); hang(c, false); r.step(dt, { g: 12, wind: tmp.set(0, 0, -11), drag: .7, gust: 9 }); pc.p.lerpVectors(r.X[0], r.X[1], .5); if (u.t > 7) c.visible = u.man.visible = false; }
    for (const q of TR) if (q.k < 1) { q.k += dt * 430 / q.d; q.o.visible = q.k < 1; q.o.position.lerpVectors(q.a, q.b, Math.min(1, q.k)); }
    cs.count=0;
    for(let i=0;i<CN;i++) {
      const c=CA[i];
      if(c.p.y<=-40) continue;
      c.v.y-=12*dt; c.v.z-=22*dt; c.p.addScaledVector(c.v,dt); c.r+=dt*17;
      cs.setMatrixAt(cs.count++,mx.compose(c.p,qu.setFromEuler(eu.set(c.r,c.r*.7,i)),one));
    }
    cs.visible=cs.count>0;
    if(cs.visible) cs.instanceMatrix.needsUpdate=true;
  };
  onUpdate(step);
  const fire = to => { // one round: flash, tracer, brass
    const m = T.muzzle(); T.flash = 1; const q = TR[ti++ % TR.length]; q.a.copy(m); q.b.copy(to); q.k = 0; q.d = m.distanceTo(to); q.o.position.copy(m); q.o.lookAt(to); const c = CA[ci++ % CN]; T.P.localToWorld(c.p.set(.24, -.02, .1)); c.v.set(Math.cos(T.yaw) * rand(2, 3.4), rand(1.6, 3), -Math.sin(T.yaw) * 2); };

  // ---------- the ambush ----------
  async function ambush() {
    hint(''); music('flight'); sfx.alarm(); E.slice(0, 5).forEach((e, i) => { spawn(e, [.42, -.62, 1.75, -1.85, 2.85][i], [34, 38, 32, 33, 36][i], [3, 6, 4.5, 8, 7][i], 'below'); e.da = 0; e.k = 1.5; });
    shot([-6, 5.5, -21], [1, .5, 8], 58); const m = camTo([5, 7.5, -23], [0, 1.5, 8], 60, 3, ease.soft); await say('pilot', 'Sir! Terrorist planes! They are all around us!', { shout: true }); await m;
    const L = E[0]; shot([L.p.x + 9, L.p.y + 1.6, L.p.z + 13], L.p.toArray(), 40); await wait(.35); await reveal(asChar(L.o, .7, 2.6), 'TERRORISTS', 'Not on the guest list', '#ff4b3a', { dist: 7.4, side: .8, up: .9, ty: .3 });
    shot([3.4, 3.6, 7.6], [0, 1.6, 2], 44); await say('zek', 'I have a meeting. Open the roof.'); sfx.thunk(); tween(.55, T.open, ease.back); await wait(.4); sfx.gunUp(); T.yaw = 0; const cm = camTo([2.7, 2.7, 6.9], [0, 1.95, 2.3], 42, 1.7, ease.soft); await tween(1.5, T.lift, ease.out); sfx.thunk(); shake(.05); await cm; T.spin = 26; sfx.spin();
    await reveal(asChar(T.R, .95, .4), 'THE GATLING GUN', 'Carry-on item', '#ffcf4a', { dist: 3.6, side: .62, up: .15, ty: .1 }); T.spin = 6;
  }

  // ---------- the game ----------
  let vy = 0, vp = .1; const fwd = V(), piv = V();
  const view = (lane=0) => {
    const sin=Math.sin(vy), cos=Math.cos(vy);
    piv.set(J.position.x,1.1+J.position.y,1.62*J.scale.z);
    fwd.set(sin*Math.cos(vp),Math.sin(vp),cos*Math.cos(vp));
    // Follow most of the translation. Leave some motion across the gunner's
    // view so the aircraft visibly moves toward the chosen side of the HUD.
    const offset=.72*lane;
    C.pos.set(piv.x-sin*4.9-cos*offset,piv.y+2.25,piv.z-cos*4.9+sin*offset);
    C.look.copy(C.pos).addScaledVector(fwd,20); C.fov=54;
  };
  const play = big => minigame({
    fallback: { k: 0, rolls: 0 },
    ...(big ? { immediate: true } : {
      title: 'GATLING GUN', how: 'Hold to fire. A / D to bank. Aim at the edges to turn.', art: 'gun'
    })
  }, (mg, done) => {
    const MS = big ? missiles : RK; s.userData.dog = { E: big ? BT : E, RK: MS, T, battle: big ? B : null, armor: big ? H.plates : null };
    const box = mg.ui(`
      <div class="readout">Hull <span>100%</span></div><div class="gauge"><i></i></div>
      ${big ? `<div class="readout enemy"><span class="form">01 / Interceptor</span><span>100%</span></div>
        <div class="gauge enemy"><i></i></div>
        <div class="objective">Destroy both turbines</div>
        <div class="telegraph"><i></i></div><div class="counter"></div>`
        : `<div class="objective">12 terrorist planes</div><div id="pc">Shoot the parachutes too</div>`}
    `, 'flight-hud pass');
    const label=box.querySelector('.objective'), phase=box.querySelector('.form');
    const telegraph=box.querySelector('.telegraph i'), status=box.querySelector('.counter');
    const gauge = selector => {
      const track=box.querySelector(selector), fill=track.firstChild, value=track.previousElementSibling.lastElementChild;
      const enemy=track.classList.contains('enemy');
      let last=100;
      return percent => {
        if (last===percent) return;
        last=percent;
        fill.style.transform='scaleX('+percent/100+')';
        const low=enemy && lowHealth(percent/100);
        value.textContent=(low?'LOW ':'')+Math.ceil(percent)+'%';
        track.classList.toggle('critical', enemy ? low : percent<40);
        if(enemy) value.classList.toggle('critical',low);
      };
    };
    const hullGauge=gauge('.gauge'), bossGauge=big && gauge('.gauge.enemy');
    const hud = mg.ui('<canvas></canvas>', 'pass').firstChild, c = hud.getContext('2d'); hud.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none';
    const yell = (t, c) => { pop(t, c, mg); }; let hot = 0, cut = 0, hp = 100, k = 0, rolls = 0, cool = 0, wave = 0, atk = 3.6, over = 0, roll = 0, heat = 0, mark = 0, beep = 0, hurt = 0; const aim = V(0, 0, 60), ray = V();
    let pilotFocus = 0;
    // Buffer a few rounds on the audio clock so frame jitter cannot bunch up
    // gunshots. Stop the loop on release, skip, or a switch to another chapter.
    let firing = null;
    mg.offs.push(() => firing?.());
    function hitPilot(q, to) {
      const u = q.o.userData;
      pilotFocus = .48;
      if (!q.hp && u.cut) return finishPilot(q);
      const message = wound(q, to);
      if (message && u.cut) yell(message, '#ff9ad0');
      if (q.hp > 0) return;
      snip(q);
      cut++;
      yell(pick(['NO SOFT LANDING', 'PARACHUTE FEE', 'EXIT ROW', 'MIND THE GAP', 'BAGGAGE CLAIM']), '#ff9ad0');
      box.querySelector('#pc').textContent = `Parachutes: ${cut}`;
    }
    const live = () => E.filter(e => e.st === 'fly'), send = L => L.forEach(([i, a, r, h]) => spawn(E[i], a, r, h)); E.slice(0, 5).forEach(e => { e.da = rand(.13, .26) * pick([-1, 1]); e.k = .9; }); view();
    const ouch = (n, p) => { if (roll || over || (big && B.shield)) return; hp -= n; hurt = 1; FX.boom(p, 1.2); sfx.hull(); shake(big?.15:.34); if (hp <= 0) { rolls++; roll = .001; hp = 100; yell('BARREL ROLL', '#5fe0ff'); sfx.jet(); MS.forEach(drop); } };
    // Headwinds. The interceptor and the mech share a rig, a hull meter
    // and a pool of interceptable missiles. The opening attack is predictable.
    const jet = V(0,.4,4);
    const say2 = t => { if (label.textContent !== t) label.textContent = t; };
    Object.assign(B, { to:0, heading:0, act:'patrol', t:0, n:0, fired:false, seq:0, two:false, firstStorm:false,
      form:0, flight:0, lane:0, lateral:0, bank:0, broken:0, gust:null, lastSide:0, die:0, gone:false, shield:0, cooldown:0, held:false, bonus:0 });
    mg.offs.push(()=>{ J.position.x=0; fly.roll=0; C.roll=0; T.fill=0; });
    if (big) {
      C.fn=null;
      // Hidden subtrees still receive a full matrix update in Three. Park
      // the previous wave until cleanup so the scene can dispose its assets.
      const parked=[...E.map(e=>e.o),...CH.flatMap(c=>[c,c.userData.man]),...RK.map(r=>r.o)];
      all.remove(...parked);
      // Only objects above the roof can cast onto the visible gun station.
      // Keep the gunner and barrel shadows live during banks and rolls.
      const casters=[], shades=T.z.shades;
      // Only the gunner casts onto the roof. Reuse the depth map between
      // poses on high-refresh displays, but follow rapid turns immediately.
      const shadow=s.userData.sun.shadow, automatic=shadow.autoUpdate;
      let last=-Infinity, yaw=0, pitch=0, bank=0;
      shadow.autoUpdate=false;
      mg.update(()=>{
        if(G.real-last<1/72 && Math.abs(T.yaw-yaw)<.05 &&
          Math.abs(T.pitch-pitch)<.05 && Math.abs(J.rotation.z-bank)<.04) return;
        shadow.needsUpdate=true;
        last=G.real; yaw=T.yaw; pitch=T.pitch; bank=J.rotation.z;
      });
      const shadesVisible=shades.visible;
      const silhouettes=new Set();
      T.R.updateWorldMatrix(true,true);
      T.R.traverse(o=>{
        if(!o.isMesh || !o.castShadow) return;
        const g=o.geometry;
        if(!g.boundingSphere) g.computeBoundingSphere();
        // Skip fasteners and trim below the size of a hand.
        if(g.type!=='TubeGeometry' && g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()>=.26) silhouettes.add(o);
      });
      J.traverse(o=>{
        if(o.castShadow && !silhouettes.has(o)){ casters.push(o); o.castShadow=false; }
      });
      mg.offs.push(()=>{
        shadow.autoUpdate=automatic;
        shadow.needsUpdate=true;
        all.add(...parked);
        shades.visible=shadesVisible;
        for(const o of casters) o.castShadow=true;
      });
      for (const b of BT.slice(0,2)) { b.st='fly'; b.hp=b.max; }
      for(const gun of BT.slice(4)) gun.hp=gun.max;
      mg.offs.push(blast.hide,debris.hide,clearRails,arcs.hide);
      mg.offs.push(() => {
        H.beam.visible=false; wake(0,BT,null,0);
      });
    }
    const setAction = name => {
      if (B.gust) { B.gust=null; wake(0,BT,null,0); }
      if(B.act==='crossfire') clearRails();
      if(B.act==='tempest' && name!=='salvo') arcs.hide();
      B.act=name; B.t=0; B.n=0; B.fired=false;
      H.beam.visible=false;
      BT[3].st='off';
      if (B.two) BT[2].st='off';
    };
    // Keep the first punch, beam and Tempest intact. Damage between
    // attacks still counts, including perfect returns and armor bonuses.
    const reserve=Math.ceil(BT[2].max*.15);
    const guarded=()=>B.firstStorm && (B.act==='punch' || B.act==='beam' ||
      B.act==='tempest' || BT[2].hp<=reserve);
    function damageTarget(target,amount){
      if(target===BT[2] && B.firstStorm){
        if(guarded()) return;
        target.hp=Math.max(reserve,target.hp-amount);
        if(target.hp===reserve && B.act==='open'){
          target.st='off';
          say2('Strip armor plates');
        }
      }else target.hp=Math.max(0,target.hp-amount);
    }
    const opening = (seconds, counter=false) => {
      setAction('open');
      B.window=seconds;
      B.recoil=H.strike; B.lift=H.windup;
      BT[2].st=guarded()?'off':'fly';
      say2(guarded()?'Strip armor plates':'Fire at the reactor');
      if (counter && !guarded()) {
        B.bonus=seconds;
        yell('SHORT SQUEEZE  ×2','#64ffcb');
        sfx.cash();
      }
      sfx.clamp();
    };
    const breaches=[];
    function shear(panel) {
      if(panel.userData.free) return;
      const {sign}=panel.userData.armor;
      const socket=H.release(panel);
      if(socket) breaches.push({socket,age:0,next:0});
      debris.eject(panel,-sign);
      B.broken++;
      sfx.plateBreak(-sign*.48);
      shake(.11);
    }
    // Direct hits can strip any piece first. Reactor damage progressively
    // flexes the weakest remaining mounts, alternating sides on ties.
    const shells=H.plates;
    let straining=null;
    function stressArmor(loss) {
      if(!B.two || B.broken===shells.length) return;
      const target=loss*(shells.length-6);
      if(!B.die && target<=B.broken) return;
      if(!straining || straining.userData.free) {
        const side=B.broken%2?-1:1;
        const rank=p=>p.userData.free?-Infinity:p.userData.armor.hits*2+
          Number(p.userData.armor.sign===side)-p.userData.armor.index/shells.length;
        straining=shells.reduce((a,b)=>rank(a)>=rank(b)?a:b);
      }
      const a=straining.userData.armor;
      const stress=B.die ? 1 : Math.min(1,target-B.broken);
      if(stress-a.bend>.07) H.buckle(straining,stress-a.bend);
      if(stress>=1) shear(straining);
    }
    function impact(b,p) {
      const loss=1-b.hp/b.max;
      H.hit(b.part,loss);
      debris.spark(p);
      if(b.part<2 && loss>.54) {
        const a=H.eng[b.part];
        if(!a.shroud.userData.free) {
          debris.eject(a.shroud,-a.s);
          sfx.plateBreak(side(p));
        }
      }
      if(b.part===2) stressArmor(loss);
    }
    const wreck = b => {
      b.st='off';
      const i=b.part;
      FX.boom(b.p,i===3?1.7:2.8);
      sfx.blast(i===3?.9:1.4,side(b.p));
      shake(i<2?.17:.29); hitstop(.045);
      if (i>=4) {
        const a=H.eng[i-4];
        debris.eject(a.rail,-a.s);
        b.line.visible=false;
        B.bonus=2.6;
        yell('DISARMED  ×2','#70ffbb');
        return;
      }
      if (i===3) return opening(2.85,true);
      if (i<2) {
        H.wreck(i);
        if (BT[1-i].st==='fly') {
          if(!B.gust && B.act!=='crossfire') say2('Destroy the last turbine');
          return yell('TURBINE DOWN','#ffce53');
        }
        MS.forEach(drop);
        B.to=0; B.held=false; B.bonus=0; B.cooldown=B.shield=0;
        setAction('transform');
        say2('Airframe separating');
        sfx.mech(); shake(.22);
        return;
      }
      over=5.2; B.die=.001;
      setAction('down');
      BT.forEach(q=>{ q.st='off'; }); MS.forEach(drop);
      say2('Reactor breached'); yell('LIQUIDATED','#ffce53');
    };
    const perfectRange=16, missileScale=1.27;
    const salvo = count => {
      const hook=!B.two && B.pass==='hook';
      const skim=!B.two && B.pass==='skim';
      const spacing=B.two?.38:hook?.26:count>3?.21:.38;
      const delay=B.act==='salvo'?.07:hook?.48:.55;
      while (B.n<count && B.t>delay+B.n*spacing) {
        const r=MS.find(q=>!q.on), n=B.n++;
        if (!r) continue;
        r.on=r.o.visible=true; r.hp=2; r.t=0; r.v=23; r.smoke=0;
        // Always launch outwards from the chosen hardpoint, including
        // when approaching from the other side of the gunner.
        const rack=!B.two && B.flank<0 ? 1-n%2 : n%2;
        H.launch(rack,r.p); r.o.position.copy(r.p);
        r.o.scale.setScalar(missileScale);
        r.exhaust.scale.z=.42;
        r.exhaust.children[0].material.color.set(0xff5912);
        r.exhaust.children[1].material.color.set(0xffefbc);
        // A scissor pair then a lofted shot, mirrored on the next rack.
        r.loft=hook?n<2:skim?n===0:n%3===2; r.perfect=false; r.committed=false;
        r.d.subVectors(jet,r.p).normalize();
        r.d.x+=(rack?1:-1)*(r.loft?.15:1.21);
        r.d.y+=r.loft?1.1:n%2?.47:-.26;
        r.d.normalize();
        r.o.lookAt(tmp.copy(r.p).add(r.d));
        sfx.rocket(clamp(side(r.p)*2,-.82,.82));
      }
    };
    // The world faces +Z, so banking screen-left moves along world +X.
    // The wind pulls the jet out of its safe lane until the pilot counters.
    const bank = (dt,input) => {
      const wind=B.gust, side=wind?.side || 0;
      if (wind) wind.t+=dt;
      const push=wind && !wind.hit ? Math.min(1,wind.t*2)*side : 0;
      const target=clamp(input*1.42-push*.54,-1,1);
      // Closed-form critically damped steering. Preserve lateral velocity
      // when reversing direction, releasing a key or losing the wind.
      const rate=9, dx=B.lane-target, v=B.lateral+rate*dx, decay=Math.exp(-rate*dt);
      B.lane=target+(dx+v*dt)*decay;
      B.lateral=(B.lateral-rate*v*dt)*decay;
      // Looking down +Z, the left wing is at +X. A negative roll
      // lowers that wing and leans the gunner into a left bank.
      B.bank=damp(B.bank,-.23*B.lane-.035*B.lateral,13,dt);
      J.position.x=B.lane*8.1;
      if (!roll) fly.roll=B.bank;
      if(!big) return;
      jet.set(J.position.x,J.position.y+.4,4);
      if (wind && !wind.hit && Math.random()<dt*24) {
        const speed=wind.t/wind.duration;
        FX.emit(jet.clone().add(V(rand(-7,7),rand(-1,6),rand(8,24))),{
          n:2,dir:V(-side*14*speed,0,-37),speed:1.7,life:.4,size:.18,grow:.15,alpha:.64,color:0xaff2ff
        });
      }
      const fraction=wind?wind.t/wind.duration:0;
      H.wind=damp(H.wind,wind && !wind.hit ? Math.min(1,fraction*3) : 0,10,dt);
      if(wind && !wind.launched && fraction>=.32){
        wind.launched=true;
        sfx.whoosh();
        for(const target of BT.slice(0,2)) if(B.two || target.hp>0)
          FX.emit(target.p,{n:14,speed:6,size:.88,life:.44,color:0xa5efff,dir:V(0,0,-17)});
      }
      wake(dt,BT,wind,H.wind);
      if (!wind) return;
      wind.safe=B.lane*side>.55;
      if (!wind.hit && wind.t>=wind.duration) {
        wind.hit=true; wind.cleared=wind.safe;
        FX.emit(V(-side*3,2,10),{n:32,dir:V(-side*13,4,-24),life:.35,
          spread:3,size:.72,grow:1.3,speed:11,color:wind.safe?0x61ffdc:0xb1ddff});
        if (wind.cleared) {
          yell('TAILWIND','#71f9ff'); sfx.dash();
          B.bonus=2.4;
        } else {
          ouch(19,jet); sfx.whoosh();
        }
      }
      if (wind.t>wind.duration+.38) {
        B.gust=null;
        if (B.two) opening(2.1,wind.cleared);
        else say2(BT[0].st==='fly' && BT[1].st==='fly'?'Destroy both turbines':'Destroy the last turbine');
      }
    };
    const gust = () => {
      const side=B.two ? (B.lastSide===1?-1:1) : B.flank;
      B.lastSide=side;
      B.gust={side,t:0,duration:B.two?1.68:2.14};
      say2(side>0?'Bank left  /  A':'Bank right  /  D');
      sfx.jet();
    };
    // Launch clear of the hardpoint, then converge on the jet. Use
    // the actual velocity for both the seeker orientation and the plume.
    function pursue(r,dt) {
      r.t+=dt;
      const delta=dir.subVectors(jet,r.p), range=delta.length();
      if(range<1.9) {
        drop(r); B.leaked=true;
        ouch(18,r.p);
        return range;
      }
      const ignite=ease.soft(clamp((r.t-(r.loft?.55:.29))/.48,0,1));
      r.exhaust.scale.z=.42+ignite*(.86+.1*Math.sin(r.t*69));
      // Close the extra distance at cruise speed. Brake before entering
      // shield range so the last-second reflect window stays playable.
      const boost=(B.two?20:16)+(B.two?14:37)*ease.soft(clamp((range-30)/34,0,1));
      r.v=damp(r.v,23+boost*ignite,5,dt);
      r.o.scale.setScalar(missileScale*clamp(range/24,.37,1));
      if(!r.committed && range<12) {
        r.committed=true;
        sfx.whoosh(Math.sign(side(r.p))*.83);
      }
      if(!r.committed) {
        const steering=1-Math.exp(-dt*(.56+4.2*ignite));
        r.d.lerp(delta.normalize(),steering).normalize();
      }
      r.p.addScaledVector(r.d,r.v*dt);
      r.o.position.copy(r.p);
      r.o.lookAt(tmp.copy(r.p).add(r.d));
      if(r.p.z<0 || r.t>5.6) { drop(r); return range; }
      r.smoke-=dt;
      while(r.smoke<=0) {
        tmp.copy(r.p).addScaledVector(r.d,-3.26*r.o.scale.x+r.smoke*r.v);
        FX.emit(tmp,{n:1,color:0xeff5ff,speed:.31,life:.69,size:.74*r.o.scale.x,grow:1.55,glow:false,alpha:.54});
        FX.emit(tmp,{n:1,color:0xff7a14,speed:.24,life:.13,size:1.06*r.o.scale.x});
        r.smoke+=.024;
      }
      return range;
    }
    function reflect(r) {
      if(r.returning) return;
      r.returning=true;
      r.exhaust.scale.z=1.44;
      r.exhaust.children[0].material.color.set(0x15eaff);
      r.exhaust.children[1].material.color.set(0xc0ffff);
      r.perfect=r.p.distanceTo(jet)<=perfectRange;
      if(r.perfect) {
        yell('PERFECT RETURN  ×2','#64ffcb');
        sfx.bull();
      }
      r.hp=0;
      r.d.set(0,0,0);
      FX.emit(r.p,{n:10,color:0x5cffee,life:.3,size:.55,speed:7});
      sfx.ping(side(r.p));
    }
    function returnFire(r,dt) {
      const victim=B.two?BT[2]:BT[0].st==='fly'?BT[0]:BT[1];
      const d=r.p.distanceTo(victim.p);
      r.o.lookAt(victim.p);
      r.o.scale.setScalar(damp(r.o.scale.x,missileScale,6,dt));
      r.p.lerp(victim.p,Math.min(1,dt*(B.two?65:94)/Math.max(d,.01)));
      r.o.position.copy(r.p);
      FX.emit(r.p,{n:1,color:r.perfect?0xffec58:0x39ffed,size:r.perfect?1.37:.95,life:.27,grow:.1});
      if (d>3) return;
      drop(r); FX.boom(victim.p,1.25); sfx.blast(.75,side(victim.p));
      damageTarget(victim,r.perfect?32:16);
      impact(victim,victim.p);
      if(!victim.hp) wreck(victim);
    }
    const counters = dt => {
      B.cooldown=Math.max(0,B.cooldown-dt);
      B.shield=Math.max(0,B.shield-dt);
      B.bonus=Math.max(0,B.bonus-dt);
      const pressed=G.keys.has('ShiftLeft') || G.keys.has('ShiftRight');
      if (pressed && !B.held && !B.cooldown && !roll) {
        B.shield=.67; B.cooldown=3.4;
        sfx.power();
        for (const r of MS) if (r.on && r.p.distanceTo(jet)<26) {
          reflect(r);
        }
      }
      B.held=pressed;
    };
    const aimPoint=V();
    const rails=BT.slice(4);
    function clearRails() {
      for(const gun of rails) {
        gun.st='off';
        gun.line.visible=false;
      }
      B.locked=false;
    }
    function crossfire(dt) {
      const t=B.t, count=Number(rails[0].hp>0)+Number(rails[1].hp>0);
      if(!count || t>railExit) {
        setAction('patrol');
        B.seq++;
        say2(BT[0].hp && BT[1].hp?'Destroy both turbines':'Destroy the last turbine');
        return;
      }
      if(!B.locked) {
        B.lockLane=B.lane;
        if(t>=railLock) {
          B.locked=true;
          say2(B.lockLane>=0?'Locked  /  D to evade':'Locked  /  A to evade');
          sfx.lock();
        }
      }
      aimPoint.set(B.lockLane*8.1,1.15,3);
      if(!B.fired && t>=railFire) {
        B.fired=true;
        H.volley=1;
        const dodge=Math.abs(B.lane-B.lockLane)>.53;
        sfx.cannon();
        if (dodge || B.shield) {
          B.bonus=dodge?2.3:3;
          yell(dodge?'CLEAN BREAK  ×2':'DEFLECTED  ×2','#71f9ff');
          sfx.dash();
        } else {
          ouch(13*count,aimPoint);
          yell('RAIL HIT','#ff8754');
        }
        say2('Cannons cooling');
      }
      for(const gun of rails) {
        const line=gun.line;
        line.visible=gun.hp>0 && t<railFire+.32;
        if(!line.visible) continue;
        const width=B.fired?.68*(1-(t-railFire)/.32):B.locked?.064:.033;
        line.position.lerpVectors(gun.p,aimPoint,.5);
        line.lookAt(aimPoint);
        line.scale.set(width,width,gun.p.distanceTo(aimPoint));
        line.material.color.set(B.fired?0xffcc67:B.locked?0xff2727:0xff7622);
        line.material.opacity=B.fired?1:.71;
        if(B.fired) gun.st='off';
        if(!B.fired && Math.random()<dt*24)
          FX.emit(gun.p,{n:2,speed:4,size:.41,life:.26,color:0xff4018});
      }
    }
    let chargeDust=0, nextBreak=.13, beamAge=0, beamLift=0, beamBlocked=false, radialSpeed=0;
    const cycle=['punch','gust','beam','tempest','punch','beam'];
    // Each reversal takes ~.34s at full bank. After the first cue, leave
    // the pilot another .3s to react. A shield can cover only one strike.
    const strikes=[.85,1.56,2.25], safeBank=.63, discharge=.16;
    function tempest(){
      const t=B.t;
      if(B.n<strikes.length && t>=strikes[B.n]){
        const clear=B.lane*B.safeSide>=safeBank;
        const side=B.safeSide, blocked=!clear && B.shield>0;
        B.n++;
        if(clear) B.dodged++;
        else if(!blocked) ouch(24,jet);
        arcs.strike(side,clear,blocked,B.n);
        H.discharge=B.n===3?1.25:1;
        H.impulse=side*.18;
        sfx.zap();
        if(blocked) sfx.bull();
        if(B.n===3) sfx.bigBlast(1.32,side*.48,11);
        else sfx.quake(.95,side*.72,.036);
        shake((clear ? .10 : blocked ? .16 : .26)*H.discharge);
        if(B.n<strikes.length) B.safeSide*=-1;
      }
      const flash=B.n?Math.max(0,1-(t-strikes[B.n-1])/discharge):0;
      // Start the downswing before contact. The camera only kicks on impact.
      const swing=B.n<strikes.length ? ease.soft(clamp(1-(strikes[B.n]-t)/.18,0,1)) : 0;
      H.cast=Math.max(H.discharge,swing*(B.n===2?1.25:1));
      H.surge=ease.soft(clamp(t/.55,0,1));
      H.charge=H.surge*(.6+.4*flash);
      if(t>=strikes[2]+discharge){
        if(B.dodged===3){
          B.cooldown=0;
          yell('PERFECT BANK  /  SHIELD READY','#8dfaff');
        }
        B.firstStorm=false;
        setAction('salvo');
        say2('Intercept the missiles'); sfx.lock();
      }
    }
    // Approach during exposed-core windows, retreat before ranged attacks.
    // Preserve radial velocity across counters and changes of attack.
    function flyMech(dt,t){
      const preparing=B.act==='open' && B.window-t<1.27;
      const attack=preparing ? cycle[B.seq%cycle.length] : B.act;
      const strike=attack==='punch' && !preparing;
      let distance=74;
      if(attack==='gust') distance=111;
      if(attack==='tempest') distance=78;
      if(attack==='salvo') distance=122;
      if(attack==='beam') distance=103-18*H.charge;
      if(strike) distance=lerp(104,53,ease.soft(clamp((t-1.56)/.63,0,1)));
      const rate=strike?6.8:4.2;
      const limit=strike?84:42;
      const desired=clamp((distance-B.radius)*rate,-limit,limit);
      radialSpeed=damp(radialSpeed,desired,rate*1.7,dt);
      B.radius+=radialSpeed*dt;
      H.thrust=clamp(-radialSpeed/50,-1,1);
    }
    const failures=[.31,.8,1.37,1.91];
    const think = dt => {
      if(B.act!=='tempest') H.surge=damp(H.surge,0,7,dt);
      // Follow the moving joint, not the discarded piece, for the hot leak.
      for(let i=breaches.length-1;i>=0;i--){
        const leak=breaches[i];
        if((leak.age+=dt)>1.65){ breaches.splice(i,1); continue; }
        if(leak.age>=leak.next){
          leak.next=leak.age+rand(.08,.19);
          leak.socket.getWorldPosition(tmp);
          if(leak.age<.54) debris.spark(tmp,3);
          FX.smoke(tmp,.62,0x292532);
        }
      }
      if(B.act!=='punch') H.coil=damp(H.coil,0,9,dt);
      if (B.die) {
        if (B.gone) return blast.update(dt);
        B.die+=dt;
        // Cascade the last fasteners between engine and wing failures.
        if(B.die>=nextBreak) {
          stressArmor(1);
          nextBreak+=.235;
        }
        H.death=clamp(B.die/2.7,0,1);
        H.lean=damp(H.lean,.68,1,dt);
        H.strike=damp(H.strike,0,6,dt);
        H.windup=damp(H.windup,0,5,dt);
        H.charge=damp(H.charge,0,4,dt);
        H.open=damp(H.open,1,5,dt);
        B.y-=dt*B.die*2.2;
        while(B.n<failures.length && B.die>=failures[B.n]) {
          const i=B.n%2, a=H.eng[i];
          debris.eject(B.n<2?a.wing:a.bad,-a.s);
          B.n++;
          H.flinch=.72;
          FX.boom(BT[i].p,2.1);
          sfx.farBlast(side(BT[i].p)); shake(.13);
        }
        if (B.die>2.7) {
          B.gone=true;
          H.root.visible=false;
          const p=BT[2].p;
          // Scale the fireball to the last flight distance. Reuse the
          // pooled particle system and send a broad shock front past it.
          const size=B.radius/74;
          blast.ignite(p,size); blast.update(dt);
          for(let i=0;i<8;i++){
            const a=TAU*i/8;
            tmp.set(Math.cos(a)*10,Math.sin(a)*8,rand(-4,4)).multiplyScalar(size).add(p);
            FX.boom(tmp,rand(4.3,5.6)*size);
          }
          for(let i=0;i<72;i++){
            const a=TAU*i/72;
            dir.set(Math.sin(a)*55,Math.cos(a)*26,-18).multiplyScalar(size);
            FX.emit(p,{n:1,dir,speed:1,life:1.13,size:3.5*size,drag:.62,grow:.21,color:0xffc882});
          }
          debris.spark(p,64);
          FX.emit(p,{n:83,color:[0xffe08a,0xff8a1f,0xfff3c8],speed:54*size,life:1.6,size:1.6*size,g:9,grow:0});
          FX.emit(p,{n:1,color:0xffcc7a,speed:0,life:.27,size:70*size,grow:.88});
          sfx.blast(1.5); sfx.cannon(); shake(.52); hitstop(.1);
          say2('All clear'); yell('CLEAR SKIES','#3dff8b'); sfx.fanfare();
        }
        return;
      }
      // A pass has a repeating attack clock, but the interceptor must
      // keep flying across volleys, recovery rolls and the last turbine hit.
      if (!B.two) {
        flyPass.step(dt);
        H.railPower=damp(H.railPower,B.act==='crossfire' && !B.fired ? 1 : 0,6,dt);
        H.volley=damp(H.volley,0,9,dt);
      }
      if (roll && B.act!=='transform') return;
      B.t+=dt;
      if (B.act==='transform') {
        // Let the parts clear each other before the head locks into place.
        B.form=H.form=clamp(B.t/2.65,0,1);
        B.y+=2.7*Math.sin(B.form*Math.PI)**2;
        const cues=[.145,.357,.597,.877];
        while (B.n<cues.length && B.form>=cues[B.n]) {
          [sfx.clamp,sfx.gunUp,sfx.mech,sfx.slam][B.n++]();
          shake(B.n===4?.22:.1);
          if (B.n===4) {
            music('overdrive');
            FX.emit(BT[2].p,{n:44,color:0x6beaff,speed:21,life:.7,size:.55,grow:0});
            say2('Storm front online');
          }
        }
        if (B.form===1) {
          B.two=true; B.firstStorm=true; B.seq=0; B.y=0;
          BT[2].hp=BT[2].max;
          phase.textContent='02 / Storm Front';
          opening(2.7);
        }
        return;
      }
      counters(dt);
      const t=B.t;
      if (!B.two) {
        if(B.act==='crossfire') return crossfire(dt);
        // Each pass banks and releases a new fan of homing ordnance.
        if (t<volleyEnd) salvo(B.pass==='hook' ? 4 : BT[0].hp && BT[1].hp ? 3 : 5);
        if (t>windStart && !B.fired) { B.fired=true; gust(); }
        if (t>railStart) {
          B.seq++;
          if(rails.some(g=>g.hp>0)){
            setAction('crossfire');
            for(const gun of rails) if(gun.hp>0) gun.st='fly';
            say2('Shoot the railguns');
            sfx.charge();
          } else setAction('patrol');
        }
        return;
      }
      H.target.set(jet.x,jet.y+1.85,jet.z);
      if(B.act==='open'){
        H.strike=B.recoil*(1-ease.soft(clamp(t/.52,0,1)));
        H.windup=B.lift*(1-ease.soft(clamp(t/.72,0,1)));
      }
      if(B.act!=='beam') H.charge=damp(H.charge,0,5.2,dt);
      H.open=damp(H.open,['open','beam'].includes(B.act)?1:0,10,dt);
      // Accelerate into a sidestep instead of changing velocity on the
      // action boundary. Carry the bank into the next recovery.
      B.heading=damp(B.heading,B.to,4.1,dt);
      B.a=damp(B.a,B.heading,2.65,dt);
      H.lean=damp(H.lean,(B.heading-B.a)*.8,6,dt);
      flyMech(dt,t);
      B.y=damp(B.y,1.8*Math.sin(H.clock*1.43)+H.windup*3-H.strike*4+beamLift*9,4.1,dt);
      if (B.act==='open') {
        if (t<B.window) return;
        B.to=(B.seq%2?1:-1)*.28;
        B.bonus=0;
        const action=cycle[B.seq++%cycle.length];
        setAction(action); B.leaked=false;
        if (action==='gust') { gust(); return; }
        if (action==='tempest'){
          B.dodged=0;
          B.safeSide=B.lane>=0?-1:1;
          say2('Tempest  /  switch sides'); sfx.power();
          return;
        }
        if (action==='punch') {
          B.combo=false; H.hand=1-H.hand;
          BT[3].st=B.firstStorm?'off':'fly'; BT[3].hp=BT[3].max;
          say2(B.firstStorm?'Block the punch':'Break the fist or block'); sfx.mech();
        } else if (action==='beam') {
          B.stag=24; BT[2].st=B.firstStorm?'off':'fly';
          say2(B.firstStorm?'Shield the beam':'Interrupt the beam'); sfx.charge();
        }
        return;
      }
      if(B.act==='tempest') return tempest();
      if (B.act==='gust') {
        // Fire a staggered pair across the safe lane. The missiles arrive
        // just as the reactor opens, so the player can return them.
        salvo(2);
        return;
      }
      if (B.act==='salvo') {
        salvo(6);
        // Reopen while the final pair is inbound, so a last-second
        // reflection can finish the reactor.
        if (t>3 || (B.n===6 && !MS.some(r=>r.on))) opening(3.1,!B.leaked && !MS.some(r=>r.on));
        return;
      }
      const punch=B.act==='punch', duration=punch?2.42:2.95;
      if (punch) {
        const smooth=(a,b)=>ease.soft(clamp((t-a)/(b-a),0,1));
        H.windup=smooth(B.combo?1.04:0,B.combo?1.76:1.1)*(1-smooth(duration+.11,duration+.65));
        H.strike=smooth(duration-.58,duration)*(1-smooth(duration+.09,duration+.56));
        // Wind the torso up once. Retracting the fist must not replay the windup.
        H.coil=smooth(B.combo?1.04:.08,1.79)*(1-smooth(duration-.57,duration-.03));
        chargeDust+=dt*H.coil*57;
        while(chargeDust>=1) {
          chargeDust--;
          dir.set(rand(-1,1),rand(-1,1),rand(-1,1)).setLength(rand(3,6));
          tmp.copy(BT[3].p).add(dir);
          FX.emit(tmp,{n:1,color:0xffb538,speed:.1,dir:dir.multiplyScalar(-4),life:.26,size:.51,grow:.12});
        }
        if (!B.n && t>duration-.42) { B.n++; sfx.whoosh(); }
      } else {
        H.charge=ease.soft(clamp(t/duration,0,1))*(1-ease.soft(clamp((t-duration-.19)/.46,0,1)));
        if (B.stag<=0 && !B.fired) return opening(2.7,true);
        if(!B.fired){
          // Sparks stream into the emitter before discharge.
          chargeDust+=dt*H.charge*81;
          while(chargeDust>=1){
            chargeDust--;
            const a=rand(TAU),r=rand(3,6);
            dir.set(Math.cos(a)*r,Math.sin(a)*r,-rand(1,4));
            tmp.copy(BT[2].p).add(dir);
            FX.emit(tmp,{n:1,color:0xffc35b,speed:.1,dir:dir.multiplyScalar(-3.8),life:.25,size:.37,grow:.22});
          }
        }
      }
      if (t>=duration && !B.fired) {
        B.fired=true; BT[3].st=BT[2].st='off';
        if(punch) {
          const slam=jet.clone().add(V(0,1.5,3.6));
          debris.spark(slam,42);
          FX.emit(slam,{n:1,color:B.shield?0x69faff:0xffbd55,life:.23,size:8,grow:1.65});
          sfx.slam(); shake(.34); hitstop(.07,.1);
        }
        if (punch && B.shield) {
          FX.boom(jet.clone().add(V(0,2,3)),1.5);
          sfx.bull(); return opening(2.7,true);
        }
        if(punch) ouch(B.combo?32:26,jet.clone().add(V(0,1,1)));
        else {
          // A successful block still gets the full visual discharge.
          beamBlocked=B.shield>0;
          if(beamBlocked) sfx.bull();
          else ouch(43,jet.clone().add(V(0,1,1)));
          say2(beamBlocked?'Beam deflected':'Direct hit');
          beamAge=0; H.beam.visible=true;
          sfx.beam(); sfx.quake(.9,0,.045); shake(beamBlocked?.18:.39);
        }
      }
      if (t>duration+.65) {
        if(punch && !B.combo){
          setAction('punch');
          B.combo=true; B.t=1.04;
          H.hand=1-H.hand; BT[3].hp=BT[3].max; BT[3].st='fly';
          say2('Follow-up  /  block'); sfx.clamp();
        } else opening(2.6,!punch && beamBlocked);
      }
    };
    const next = () => { wave++; if (wave === 1) { yell('MORE OF THEM', '#ff6a4a'); sfx.alarm(); const b = vy; send([[5, b - .5, 44, 7], [6, b + .45, 52, 11], [7, b + 1.9, 46, 5], [8, b - 2.2, 48, 9]]); } else if (wave === 2) { yell('THEIR LEADER', '#ff3b2a'); sfx.alarm(); const b = vy; send([[11, b + .1, 46, 9], [9, b - 1.3, 44, 6], [10, b + 1.4, 48, 8]]); } else if (!over) { over = 3.2; tween(.35, q => { G.ts = lerp(.35, 1, q); }, ease.lin, true); yell('SKY IS CLEAR', '#3dff8b'); sfx.fanfare(); } };
    const projection=V(), pivot=V();
    mg.update(dt => {
      const f = G.mouse, K2 = G.keys, down = (f.down || K2.has('Space')) && !(big && (B.act==='transform' || B.die)), on = !COARSE || f.down, ky = (K2.has('ArrowUp') || K2.has('KeyW') ? 1 : 0) - (K2.has('ArrowDown') || K2.has('KeyS') ? 1 : 0);
      const pan=Number(K2.has('ArrowLeft'))-Number(K2.has('ArrowRight'));
      const steer=Number(K2.has('KeyA') || (big && pan>0))-Number(K2.has('KeyD') || (big && pan<0));
      const nx = f.nx, ny = clamp(f.ny + (COARSE ? .16 : 0), -1, 1), e0 = Math.max(0, Math.abs(nx) - .3) / .7; // steer with the edge of the screen: +x on screen is -yaw
      const changing=big && B.act==='transform';
      bank(dt,changing || B.die || roll || over ? 0 : steer);
      if (big) {
        think(dt);
        // Track the flight path, leaving the entire screen for targeting.
        const arc=changing ? Math.sin(Math.PI*B.form) ** 2 : 0;
        // Keep a broad firing sector in phase one. Give the pilot room
        // to lead the pass, tracking tightly only when the mech deploys.
        const follow=B.two?1:ease.soft(clamp(B.form*2,0,1));
        vy=damp(vy,lerp(interceptorLead(),B.a,follow)-J.position.x/B.radius,changing?5:3.75,dt);
        // Let the reactor climb above the sightline as it powers up.
        beamLift=damp(beamLift,B.act==='beam' && (!B.fired || H.beam.visible)?H.charge:0,7,dt);
        vp=damp(vp,.066+B.y/B.radius*lerp(-1.12,.71,follow)-beamLift*.19,4,dt);
        view(B.lane);
        C.pos.y+=H.form*.68;
        C.look.y+=H.form*.42;
        // Continue the last shockwave into the salvo. A roll pauses the
        // attack timer but the lightning and camera kick still dissipate.
        T.fill=0;
        arcs.draw(H.clock,dt,B.act==='tempest',beamLift);
        C.fov+=H.discharge*5.4;
        if(H.beam.visible && (beamAge+=dt)>=.68) H.beam.visible=false;
        if(H.beam.visible){
          const power=1-ease.soft(clamp((beamAge-.32)/.36,0,1));
          T.fill=power*(26+19*Math.max(0,1-beamAge/.19));
          C.fov+=7*Math.max(0,1-beamAge/.24);
          H.beam.pulse(beamAge,power,beamBlocked);
          // Spray travels through the last few units toward the viewer.
          const spray=tmp.lerpVectors(C.pos,C.look,.16);
          if(beamAge===dt) debris.spark(spray,64,.26);
          if(Math.random()<dt*45*power) FX.emit(spray,{n:3,color:0xffac38,speed:4,size:.066,life:.24});
        }
        // The airframe completes a full turn, the gunner horizon only rocks.
        C.roll=.2*B.bank+.082*Math.sin(fly.roll-B.bank);
        if (changing) {
          C.pos.x+=arc*21; C.pos.y+=arc*9; C.pos.z+=arc*17;
          // Ease the aim as well as the dolly at both ends of the shot.
          C.look.lerp(tmp.set(H.root.position.x,7+B.y+4.9*H.form,H.root.position.z),arc);
          C.fov=54-arc*2;
        }
        // The hood hides the lenses, frames and glints from behind.
        // Bring them back as soon as the camera swings to the side.
        const head=T.z.head;
        head.getWorldDirection(dir);
        tmp.setFromMatrixPosition(head.matrixWorld).sub(C.pos).normalize();
        T.z.shades.visible=tmp.dot(dir)<.78;
      } else {
        vy += (on ? -Math.sign(nx) * e0 ** 1.4 * 2.5 : 0) * dt + pan * 2 * dt; vp = damp(vp, clamp((on ? ny * .3 : 0) + .1 + ky * .25, -.16, .5), 4, dt); view(B.lane);
      }
      ray.set(on ? nx : 0, on ? ny : 0, .5).unproject(cam).sub(cam.position).normalize(); let best = null, bd = 9; const test = (p, size, o) => { tmp.copy(p).sub(cam.position); const d = tmp.length(), a = Math.acos(clamp(tmp.dot(ray) / d, -1, 1)); if (a < Math.max(.036, size / d) && a < bd) { bd = a; best = o; } };
      const scan = () => { for (const r of MS) if (r.on && !r.returning) test(r.p, big?Math.min(2.2,.06*cam.position.distanceTo(r.p)):2.2, r); if (!best) for (const e of E) if (e.st === 'fly') test(e.p, e.ace ? 4 : 2.9, e); if (big && !best) for (const b of BT) if (b.st === 'fly') test(b.p, b.size, b); if (!best) for (const q of PC) if (q.o.visible && q.hp > 0) {
        const u = q.o.userData;
        if (u.cut ? u.t < fallWindow : u.t > .35) test(q.p, u.cut ? 2.5 : 3.2, q);
      } }; scan(); if (!best && COARSE && on) { const r0 = ray.clone(); ray.set(nx, f.ny, .5).unproject(cam).sub(cam.position).normalize(); scan(); if (!best) ray.copy(r0); } // touching the plane itself counts too
      aim.copy(best ? best.p : tmp.copy(cam.position).addScaledVector(ray,big ? B.radius : 70));
      const m = T.P.getWorldPosition(pivot), ax = aim.x - m.x, az = aim.z - m.z, want = Math.atan2(ax, az), dy = Math.atan2(Math.sin(want - T.yaw), Math.cos(want - T.yaw)); T.yaw += dy * (1 - Math.exp(-16 * dt)); T.pitch = damp(T.pitch, clamp(Math.atan2(aim.y - m.y, Math.hypot(ax, az)), -.25, .8), 16, dt);
      T.spin = damp(T.spin, down ? 46 : 5, down ? 9 : 2.5, dt); pilotFocus -= dt;
      cool = down && T.spin > 24 && !roll ? cool - dt : Math.max(0, cool - dt);
      mark = Math.max(0, mark - dt * 6); if (hot && (!down || roll)) { hot = 0; firing?.(); firing = null; sfx.gatTail(); }
      if (down && T.spin > 24 && !roll) while (cool <= 0) {
        cool = Math.max(cool + shotInterval, 0);
        const rg=best?.chute ? best.o.userData.rag : null;
        const contact=big && (!best || best.part!==undefined) && H.root.visible
          ? H.scar(cam.position,ray) : null;
        const to=contact?.point ?? (rg ? rg.target(cam.position,ray).add(V(rand(-.12,.12),rand(-.12,.12),0))
          : aim.clone().add(V(rand(-.5,.5),rand(-.5,.5),rand(-.5,.5))));
        fire(to); firing ??= startBurst(); hot=1; C.shake=Math.max(C.shake,.048);
        const panel=contact?.panel;
        if(B.two && panel?.userData.armor.index!==undefined) {
          const {hits,limit}=panel.userData.armor;
          if(hits===Math.ceil(limit*.5)) {
            debris.spark(to,13);
            FX.emit(to,{n:4,color:0xff9427,speed:4,size:.6,life:.19});
          }
          if(hits>=limit) {
            shear(panel);
            B.bonus=2.2;
            yell('ARMOR STRIPPED  ×2','#70ffbb');
          }
        }
        if(contact && !best){
          debris.spark(to,4);
          mark=.6;
          sfx.armorHit(side(to));
        }
        if (ti % 4 === 0) FX.emit(T.muzzle(), { n: 1, color: 0xb9b4ac, speed: .5, life: .45, size: .35, grow: 3, glow: false, alpha: .3, dir: V(0, .5, -9) });
        if (best) {
          const damage=best.part<3 && B.bonus>0 ? 2 : 1;
          damageTarget(best,damage);
          mark = 1;
          if (best.chute) {
            hitPilot(best, to);
            if (!best.hp) best = null;
            break;
          }
          if (best.part !== undefined) {
            sfx.armorHit(side(to),!panel && best.part<=2);
            impact(best,to);
            if (best.part===2 && B.act==='beam') B.stag-=damage;
          } else if (Math.random() < .8) sfx.ping(side(to));
          FX.emit(to, { n: 5, color: [0xfff2c0, 0xffb03a, 0xff6a1f], speed: 11, life: .3, size: .5, g: 9 }); if (ti % 3 === 0) FX.emit(to, { n: 1, color: 0x2a2724, speed: 1, life: .6, size: 1, grow: 2, glow: false, alpha: .5, dir: V(0, 0, -12) }); if (best.hp <= 0) { if (best.part !== undefined) wreck(best); else if (MS.includes(best)) { drop(best); FX.boom(best.p, 1.1); sfx.blast(.7, side(best.p)); } else { kill(best); k++; hitstop(.05); if (best.ace) yell('CANCELLED', '#ffcf4a'); else if (k % 2) yell(pick(['DEPLANED', 'NO REFUNDS', 'FLIGHT CANCELLED', 'PLEASE EXIT', 'FINAL CALL']), '#ffcf4a'); label.textContent = 12 - k ? `${12 - k} terrorist plane${12 - k > 1 ? 's' : ''}` : 'All clear'; } best = null; break; } } }
      // they shoot back: nose swings round, a red warning, then a rocket you can shoot down
      if (!big && !over && !roll) atk -= dt; if (atk <= 0) { const L = live().filter(e => e.ch <= 0 && e.p.length() < 75); if (L.length && MS.filter(r => r.on).length < (wave > 1 ? 3 : 2)) { const e = pick(L); e.ch = 1.15; sfx.lock(); } atk = rand(1.7, 2.7) - wave * .25; }
      for (const e of E) if (e.st === 'fly' && e.ch > 0 && (e.ch -= dt) <= 0) { const r = MS.find(q => !q.on); if (r) { r.on = r.o.visible = true; r.hp = 2; r.t = 0; r.v = 8; r.p.copy(e.p); r.q.set(rand(-.6, .6), rand(-.3, .6), rand(-5, 6)); sfx.rocket(); } }
      let near = 99; for (const r of MS) if (r.on) {
        if (big && B.shield && r.p.distanceTo(jet)<26) reflect(r);
        if (r.returning) { returnFire(r,dt); continue; }
        if (big) { near=Math.min(near,pursue(r,dt)); continue; }
        r.t += dt; r.v = damp(r.v, 19, 1.4, dt); tmp.copy(r.q).add(J.position).sub(r.p); const d = tmp.length(); near = Math.min(near, d); tmp.normalize(); r.p.addScaledVector(tmp, r.v * dt); r.o.position.copy(r.p); r.o.lookAt(look.position.copy(r.p).add(tmp)); FX.emit(r.p.clone().addScaledVector(tmp, -1.4), { n: 1, color: 0xd8d8d8, speed: .4, life: 1.1, size: .9, grow: 2, glow: false, alpha: .55 }); FX.emit(r.p.clone().addScaledVector(tmp, -1.2), { n: 1, color: 0xffa03a, speed: .5, life: .18, size: 1 });
        if (d < 1.7) { drop(r); ouch(15,r.p); } }
      if (near < 30 && (beep -= dt) <= 0) { beep = lerp(.09, .3, near / 30); sfx.beep(); } if (roll) { roll += dt / 1.25; fly.roll = (big ? B.bank : 0) + ease.inOut(Math.min(1, roll)) * TAU; if (roll >= 1) { roll = 0; fly.roll = big ? B.bank : 0; } } hurt = Math.max(0, hurt - dt * 2.2);
      hullGauge(hp);
      if (big) {
        if(B.two){
          const title=guarded()?'02 / Shielded':'02 / Storm Front';
          if(phase.textContent!==title) phase.textContent=title;
        }
        const turbines=(BT[0].st==='fly'?BT[0].hp:0)+(BT[1].st==='fly'?BT[1].hp:0);
        const core=B.die?0:B.two?BT[2].hp:BT[2].max;
        bossGauge(100*(turbines+core)/(BT[0].max+BT[1].max+BT[2].max));
      }
      if (!big && !over && !live().length) next(); if (over && (over -= dt) <= 0) { done({ k, rolls, cut, win: big }); return; }
      if (big) {
        const charging=B.act==='punch' || B.act==='beam' || B.act==='crossfire';
        const duration=B.act==='crossfire'?railFire:B.act==='punch'?2.42:2.95;
        const left=charging ? duration-B.t : 0;
        const danger=charging && left>0 && left<=.67;
        const progress=charging ? B.t/duration
          : B.act==='open' ? 1-B.t/B.window : changing ? B.form : 0;
        telegraph.style.transform='scaleX('+clamp(progress,0,1)+')';
        telegraph.style.background=charging ? danger?'#fff':'#ff544e' : '#50f4cc';
        const perfect=near<=perfectRange && !B.cooldown;
        const message=changing || B.die ? '' : B.shield ? 'SHIELD ACTIVE'
          : B.cooldown ? 'SHIFT  /  '+B.cooldown.toFixed(1)+'s'
          : perfect ? 'SHIFT  /  PERFECT RETURN' : near<26 ? 'SHIFT  /  REFLECT'
          : danger ? 'SHIFT  /  BLOCK NOW' : 'SHIFT  /  SHIELD READY';
        if (status.textContent!==message) status.textContent=message;
        status.classList.toggle('now',!!(danger || perfect || B.shield));
      }
      // sights, brackets, and arrows to whoever is behind you
      const W = innerWidth, SH = innerHeight; if (hud.width !== W || hud.height !== SH) { hud.width = W; hud.height = SH; } c.clearRect(0, 0, W, SH); if (hurt) { const g = c.createRadialGradient(W / 2, SH / 2, SH * .3, W / 2, SH / 2, Math.max(W, SH) * .7); g.addColorStop(0, 'rgba(255,30,10,0)'); g.addColorStop(1, `rgba(255,30,10,${hurt * .6})`); c.fillStyle = g; c.fillRect(0, 0, W, SH); }
      if (big && (changing || B.die)) return;
      if(big && B.act==='tempest' && B.n<3){
        const left=B.safeSide>0, safe=B.lane*B.safeSide>=safeBank;
        const span=120, start=B.n?strikes[B.n-1]:0, remaining=(strikes[B.n]-B.t)/(strikes[B.n]-start);
        c.save(); c.translate(W/2,SH-65);
        c.fillStyle='#100b27ee'; c.beginPath(); c.roundRect(-140,-28,280,68,10); c.fill();
        c.fillStyle='#ff447b'; c.fillRect(-span,9,2*span,8);
        c.fillStyle=safe?'#68ffae':'#79eeff';
        c.fillRect(left?-span:span*safeBank,9,span*(1-safeBank),8);
        c.font='bold 16px system-ui'; c.textAlign='center';
        c.fillText((left?'◀  A   LEFT':'D   RIGHT  ▶')+'     '+(B.n+1)+' / 3',0,-4);
        c.fillStyle='#fff'; c.beginPath(); c.arc(-B.lane*span,13,7,0,TAU); c.fill();
        c.fillStyle='#cb96ff'; c.fillRect(-span,27,2*span*remaining,4);
        c.restore();
      }
      if (big && B.gust) {
        const g=B.gust, x=W/2, y=SH-65, span=Math.min(116,W*.1);
        const safe=g.safe?'#6bffae':'#6cecff';
        c.save(); c.translate(x,y);
        c.fillStyle='#070e20e8'; c.beginPath(); c.roundRect(-span-26,-26,span*2+52,68,12); c.fill();
        c.fillStyle='#e65c57'; c.fillRect(-span,9,2*span,7);
        c.fillStyle=safe; c.fillRect(g.side>0?-span:span*.55,9,span*.45,7);
        c.fillStyle='#fff'; c.beginPath(); c.arc(-B.lane*span,12,7,0,TAU); c.fill();
        c.font='bold 16px system-ui'; c.textAlign='center'; c.fillStyle=safe;
        c.fillText(g.hit ? g.cleared ? 'CLEAR' : 'WIND SHEAR' : g.side>0 ? '◀  A    BANK LEFT' : 'BANK RIGHT    D  ▶',0,-3);
        c.fillRect(-span,28,2*span*Math.max(0,1-g.t/g.duration),3);
        c.restore();
      }
      if(big && B.locked && !B.fired) {
        // Show the locked lane, not a direction that moves with the player.
        const x=W/2, y=SH-54, span=110, safe=Math.abs(B.lane-B.lockLane)>.53;
        c.fillStyle='#070e20e8'; c.beginPath(); c.roundRect(x-133,y-27,266,62,10); c.fill();
        c.fillStyle='#70fabc'; c.fillRect(x-span,y+9,span*2,8);
        const low=Math.max(-1,B.lockLane-.53), high=Math.min(1,B.lockLane+.53);
        c.fillStyle='#ff535a'; c.fillRect(x-high*span,y+9,(high-low)*span,8);
        c.fillStyle='#fff'; c.beginPath(); c.arc(x-B.lane*span,y+13,7,0,TAU); c.fill();
        c.font='bold 16px system-ui'; c.textAlign='center';
        c.fillText(safe?'HOLD COURSE':B.lockLane>=0?'D  ▸  EVADE RIGHT':'◂  A  EVADE LEFT',x,y-3);
      }
      if (big && B.shield) {
        c.strokeStyle='rgba(69,243,255,.78)'; c.lineWidth=14;
        c.strokeRect(0,0,W,SH);
      }
      const blink=G.time%.24<.14, pulse=.5+.5*Math.sin(G.time*8);
      c.lineCap='round';
      const tag=(p,sz,col,w,hpK)=>{
        tmp.copy(p).sub(cam.position);
        const q=projection.copy(p).project(cam), x=(1+q.x)*W/2, y=(1-q.y)*SH/2;
        const low=lowHealth(hpK);
        if(tmp.dot(fwd)>0 && x>30 && x<W-30 && y>30 && y<SH-30) {
          const r=clamp(sz*SH*cam.projectionMatrix.elements[5]/1.96/tmp.length(),13,SH*.22), l=r*.42;
          c.strokeStyle=col; c.lineWidth=w; c.beginPath();
          for(const [a,b] of corners){
            c.moveTo(x+a*r,y+b*(r-l));
            c.lineTo(x+a*r,y+b*r);
            c.lineTo(x+a*(r-l),y+b*r);
          }
          c.stroke();
          if(hpK<1){
            const top=Math.min(SH-14,Math.round(y+r+7)), left=Math.round(x-r);
            const width=Math.round(2*r), fill=Math.max(2,Math.round(width*hpK));
            c.fillStyle=low?'#300d1c':'#080e1fbf';
            c.fillRect(left-1,top-1,width+2,7);
            if(low){
              // A fixed warning tab stays readable even on the last hit.
              c.globalAlpha=.5+.5*pulse;
              c.strokeStyle='#ff5360'; c.lineWidth=2;
              c.strokeRect(left-1,top-1,width+2,7);
              c.globalAlpha=1;
              const tab=left+width+3;
              c.fillStyle='#b90e32'; c.fillRect(tab,top-5,12,15);
              c.fillStyle='#fff'; c.fillRect(tab+5,top-3,2,7); c.fillRect(tab+5,top+5,2,2);
            }
            c.fillStyle=low?'#ff4058':col;
            c.fillRect(left,top,fill,5);
          }
          return;
        }
        const v=projection.copy(p).applyMatrix4(cam.matrixWorldInverse), sd=v.x>0?1:-1;
        const edge=sd>0?W-30:30, h=clamp(SH*.5-v.y/v.length()*SH*.7,150,SH-110);
        c.fillStyle=low?'#ff4058':col; c.strokeStyle='#000'; c.lineWidth=4;
        c.beginPath(); c.moveTo(edge+sd*16,h); c.lineTo(edge-sd*13,h-18);
        c.lineTo(edge-sd*13,h+18); c.closePath(); c.stroke(); c.fill();
      };
      for (const e of E) if (e.st === 'fly') { const hot = e.ch > 0 && blink; tag(e.p, e.ace ? 5.4 : 4.2, hot ? '#ffffff' : e.ch > 0 ? '#ff2a1a' : '#ff6a4a', e.ch > 0 ? 5 : 2.5, e.hp / e.max); } if (big) for (const b of BT) if (b.st === 'fly') tag(b.p, b.size * (b.part>=4?1.1:1.25), b.part >= 3 || (b.part === 2 && B.act === 'beam') ? blink ? '#ffffff' : '#ff2a1a' : '#ffcf4a', b.part > 1 ? 5 : 3.5, b.hp / b.max); for (const q of PC) if (q.o.visible && q.hp > 0 && (!q.o.userData.cut || q.o.userData.t < fallWindow) && tmp.copy(q.p).sub(cam.position).dot(fwd) > 0) {
        const falling = q.o.userData.cut;
        tag(q.p, falling ? 2.5 : 3.4, '#ff9ad0', falling ? 1 : 2, q.hp / (falling ? freefallHits : canopyHits));
      }
      for (const r of MS) if (r.on && !r.returning) {
        const ready=big && !B.cooldown && r.p.distanceTo(jet)<=perfectRange;
        const size=big?Math.min(1.65,.048*cam.position.distanceTo(r.p)):1.5+.7*(G.time*3%1);
        tag(r.p,size,ready?'#64ffcb':blink?'#ffe14a':'#ff2a1a',big?3:4,1);
      }
      if (on || down) {
        // Leave the smaller target visible between the four ticks.
        const open = best?.chute || pilotFocus > 0;
        const x = on ? (nx + 1) / 2 * W : W / 2, y = on ? (1 - ny) / 2 * SH : SH / 2;
        const r = open ? 24 + mark * 4 : 22 - mark * 6;
        const col = mark > .1 ? '#ff4b3a' : best ? '#3dff8b' : '#ffffff';
        for (const [w, ink] of [[open ? 4 : 6, 'rgba(0,0,0,.6)'], [open ? 2 : 3, col]]) {
          c.lineWidth = w; c.strokeStyle = ink; c.beginPath();
          if (!open) c.arc(x, y, r, 0, TAU);
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2;
            c.moveTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6));
            c.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10));
          }
          c.stroke();
        }
        const dot = open ? 1 : 2;
        c.fillStyle = col; c.fillRect(x - dot, y - dot, 2 * dot, 2 * dot);
      }
    });
  });
  async function arrive() { // out of the clouds, straight up in front of the nose
    C.fn = null; fly.roll = 0; T.yaw = 0; T.pitch = .1; T.spin = 6; T.flash = 0; cine(true); music('headwinds'); sfx.alarm(); B.a = 0; B.y = -78; H.root.visible = true; shot([-7, 4.5, -22], [0, 2, 10], 58); const cm = camTo([5, 5.5, -25], [0, 7, 34], 62, 3.6, ease.soft); sfx.mech(); const up = tween(3.6, k => { B.y = lerp(-78, 0, k); if (k < .8) { shake(.05); FX.emit(V(rand(-14, 14), rand(-14, -9), B.radius + rand(-6, 6)), { n: 2, color: 0xffffff, speed: 5, up: 8, life: 1.6, size: 6, grow: 1.8, glow: false, alpha: .5 }); } }, ease.out);
    await say('pilot', 'Sir, we\'re facing some serious headwinds!', { shout: true }); await Promise.all([up, cm]); sfx.blast(1.2); await reveal(asChar(H.root, 3.9, 0), 'HEADWINDS', 'Adverse market conditions', '#ff4656', { dist: 41, side: -.48, up: 7, ty: 2 });
    sfx.mech(); shot([-49, 26, 47], [0, 7, 90], 46); camTo([-37, 21, 46], [0, 7, 90], 42, 3, ease.soft); await say('headwinds', 'YOUR PORTFOLIO IS ABOUT TO CRASH.', { shout: true }); shot([2.9, 2.55, 6.6], [0, 1.95, 2.3], 38); flyPass.prepare(); T.z.setFace('smug'); await say('zek', 'Good thing I bought puts.', { char: T.z }); T.spin = 30; sfx.spin(); vy = 0; vp = .1;
  }
  const tidy = () => { C.fn = null; fly.roll = 0; T.spin = 8; T.flash = 0; E.forEach(e => { e.st = 'off'; e.o.visible = false; }); [...RK, ...missiles].forEach(drop); CH.forEach(c => { c.visible = c.userData.man.visible = false; }); TR.forEach(q => { q.k = 1; q.o.visible = false; }); };
  function interceptorLead(){
    const margin=clamp((innerWidth/innerHeight-1.15)*.72,0,.69);
    return clamp(-B.a*(1.55+margin*3.65),-.35,.35);
  }
  function frameInterceptor(){
    vy=interceptorLead();
    vp=.066-1.12*B.y/B.radius;
  }
  async function run(bossOnly=false) {
    let r={ k:0 };
    if (bossOnly) {
      flyPass.prepare();
      T.lift(1); T.open(1); H.root.visible=true;
      music('headwinds'); frameInterceptor(); view();
    } else {
      await ambush();
      await camTo([0,3.35,-3],[0,5.3,17],54,.8,ease.soft);
      r=await play(false);
      tidy();
      await arrive();
      frameInterceptor();
      fwd.set(Math.sin(vy)*Math.cos(vp),Math.sin(vp),Math.cos(vy)*Math.cos(vp));
      const seat=V(-Math.sin(vy)*4.9,3.35,1.62*J.scale.z-Math.cos(vy)*4.9);
      await camTo(seat,seat.clone().addScaledVector(fwd,20),54,.8,ease.soft);
    }
    const r2=await play(true);
    tidy();
    H.root.visible=H.beam.visible=false;
    C.fn = null; fly.roll = 0; T.spin = 8; T.flash = 0; E.forEach(e => { e.st = 'off'; e.o.visible = false; }); RK.forEach(drop); TR.forEach(q => { q.k = 1; q.o.visible = false; }); G.stats.jet = r.k >= 12 ? `Shot down 12 terrorist planes${r.rolls ? `, ${r.rolls} barrel roll${r.rolls > 1 ? 's' : ''}` : ''}${r.cut ? `, ${r.cut} parachute${r.cut > 1 ? 's' : ''}` : ''}` : r.k ? `Shot down ${r.k} terrorist planes` : 'Made it'; if (r2.win) G.stats.jet += r.k ? ' and beat Headwinds' : ', beat Headwinds';
    cine(true); music('exec'); T.yaw = 0; T.pitch = .12; const sm = onUpdate(() => { const m = T.muzzle(); FX.emit(m, { n: 1, color: 0xcfd3d8, speed: .15, up: .5, life: 1.1, size: .22, grow: 3, glow: false, alpha: .5, dir: V(0, .4, -3) }); }); shot([2.9, 2.55, 6.6], [0, 1.95, 2.3], 40); camTo([1.9, 2.5, 6], [0, 2.05, 2.2], 38, 4, ease.soft); await wait(.5); T.z.setFace('smug'); await say('zek', 'Send them a bill for the bullets.', { char: T.z }); sm && sm();
    sfx.gunUp(); await tween(.9, k => T.lift(1 - k), ease.in); T.open(0); sfx.thunk();
  }
  return { run, T, E };
}
