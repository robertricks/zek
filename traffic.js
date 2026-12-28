import { THREE, V, clamp, rand, TAU, G } from './core.js';
import { M, mat, glow, grp, box, cyl, plane, tex, fuse, tube } from './models.js';
import { profiles } from './drive-physics.js';

// A regular patch shares vertices across a curved panel, but keeps the hard
// creases between panels. Every part remains deformable after batching.
function surface(parent,m,nu,nv,point){
  const pos=[],indices=[],uv=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const u=i/nu,v=j/nv;
    pos.push(...point(u,v));uv.push(u,v);
    if(i&&j){
      const a=j*(nu+1)+i,b=a-nu-1;
      indices.push(b-1,b,a,a,a-1,b-1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return M(g,m,0,0,0,parent);
}
const mix=(a,b,k)=>a+(b-a)*k;
const smooth=k=>clamp(k,0,1)**2*(3-2*clamp(k,0,1));
const square=x=>x*x;

// The top quarter of this strip wraps the sidewall. The rest turns over
// the shoulder and runs across the tread. Shared by all three cars.
function tyreMaterial(){
  const map=tex(1024,192,(g,w,h)=>{
    g.fillStyle='#23252a';g.fillRect(0,0,w,h);
    for(const y of [5,10,42,47]){
      g.fillStyle='#38393e';g.fillRect(0,y,w,2);
    }
    g.textAlign='center';g.font='900 19px Arial';g.fillStyle='#505158';
    for(let x=0;x<w;x+=512){
      g.fillText('TOURING',x+128,33);
      g.fillText('M+S    RADIAL',x+384,33);
    }
    g.fillStyle='#0a0a0c';
    for(const y of [76,97,118,139])g.fillRect(0,y,w,5);
    g.beginPath();
    for(let x=-16;x<=w;x+=16)for(let i=0;i<5;i++){
      const y=55+i*21;
      g.moveTo(x,y);g.lineTo(x+(i%2?9:-9),y+21);
    }
    g.lineWidth=3;g.strokeStyle='#0c0d10';g.stroke();
  },{repeat:[1,1]});
  return mat(0xffffff,{map,bumpMap:map,bumpScale:.004,roughness:.73,side:2});
}

// Combine tyre contact, the long low-sun shadow and twin wet-road
// reflections in the existing patch beneath each car. The patch stays
// aligned to the road while the contact points follow the vehicle yaw.
function underCar(w,l,axle){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{pose:{value:new THREE.Vector4(1,0,0,0)},size:{value:new THREE.Vector3(w,l,axle)}},
    vertexShader:`
      varying vec2 delta;
      varying float fade;
      void main(){
        delta=position.xz;
        fade=1.-smoothstep(65.,158.,abs(modelMatrix[3].z-cameraPosition.z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 delta;
      varying float fade;
      uniform vec4 pose;
      uniform vec3 size;
      void main(){
        mat2 local=mat2(pose.x,pose.y,-pose.y,pose.x);
        vec2 p=local*delta;
        vec2 wheel=(abs(p)-vec2(size.x-.15,size.z))*vec2(4.5,3.3);
        float tread=exp(-dot(wheel,wheel));
        vec2 edge=abs(p)-size.xy;
        float body=1.-smoothstep(-.39,.32,max(edge.x,edge.y));
        // World-space sun points along +Z even during a spin.
        float reach=clamp(-delta.y,0.,5.6);
        vec2 projection=abs(local*(delta+vec2(.086,1.)*reach))-size.xy*vec2(.86,.76);
        float penumbra=.25+.11*reach;
        float shade=1.-smoothstep(-penumbra,penumbra,max(projection.x,projection.y));
        float occlusion=max(.8*body+.36*tread,.41*shade*(1.-smoothstep(3.,8.,reach)));
        vec2 tail=vec2(abs(p.x)-size.x*.76,p.y+size.y+.6);
        float ripple=sin((delta.y+pose.w)*37.+p.x*8.)*sin((delta.y+pose.w)*13.+p.x*23.);
        float lamp=exp(-abs(tail.x+.052*ripple)*6.-abs(tail.y)*1.19)
          *(.64+.29*ripple)*(.24+.84*pose.z)*(1.-smoothstep(.36,.81,tail.y));
        lamp*=1.-smoothstep(3.2,4.,max(abs(delta.x),delta.y));
        float alpha=clamp(occlusion+lamp*.46,0.,.97);
        gl_FragColor=vec4((vec3(.008,.005,.013)*occlusion+vec3(.61,.013,.003)*lamp)/max(.001,alpha),alpha*fade);
      }`
  });
}

function trafficCar(kind,plate,tread) {
  const {w,l}=profiles[kind],wagon=kind===2,hatch=kind===3;
  const car=grp(),body=grp(0,0,0,car);
  const paint=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.25,metalness:.39,
    clearcoat:1,clearcoatRoughness:.048,envMapIntensity:1.85,side:2});
  const rubber=mat(0x0a0c10,{roughness:.61,side:2});
  const alloy=mat(0xb9c2cb,{metalness:.73,roughness:.24,envMapIntensity:1.45,side:2});
  // A dark cabin and individual head restraints give each window parallax.
  const glass=mat(0x384956,{metalness:.66,roughness:.075,envMapIntensity:2.45,
    emissive:0x10131b,side:2,opacity:.78});
  const rotor=mat(0x646873,{metalness:.44,roughness:.48,side:2});
  const lens=mat(0x5e0610,{roughness:.17,metalness:.36,side:2,emissive:0x250005});
  const lights=glow(0xff0912,2.4),led=glow(0xe6f3ff,2.4);
  lights.side=led.side=THREE.DoubleSide;
  // Reuse the same profiles for distant traffic without tessellating small
  // fittings. At 55 metres even a 1080p view has about 35 pixels across a car.
  const distant=grp(),darkGlass=glass.clone();
  darkGlass.opacity=1;
  function panel(parent,m,nu,nv,point){
    if(nu>1&&m!==alloy&&m!==rotor){
      const n=nu>20?14:Math.max(2,Math.ceil(nu*.48));
      surface(distant,m===glass?darkGlass:m,n,Math.max(1,Math.ceil(nv*.4)),point);
    }
    return surface(parent,m,nu,nv,point);
  }
  const belt=wagon?1.06:hatch?.982:.974,roof=wagon?1.713:hatch?1.485:1.437;
  const tail=-l+(wagon?.16:hatch?.138:.64),back=tail+(wagon?.39:hatch?.49:.81);
  const nose=wagon?1.32:hatch?1.13:1.18,wind=wagon?.59:hatch?.31:.31;
  const axle=l*(wagon?.618:.646),tyre=wagon?.372:.339,lip=tyre+.037;
  // The belt drops toward the hood. Pull in the bumper corners and add a slight
  // convexity to the flanks so that the skyline rolls over the shoulders.
  const end=l-.32;
  const full=z=>w-.025*(1-Math.exp(-square(z*.97)))
    +.035*Math.exp(-square((Math.abs(z)-axle)*2.8));
  const top=z=>belt+.025*Math.cos(z*1.25)-.063*z/l-(wagon?.119:.154)*smooth((z-nose)/(l-nose));
  const shoulder=z=>full(z)-.074;
  const sill=z=>.208+.042*smooth((Math.abs(z)-axle)/(end-axle));
  const flare=z=>Math.abs(Math.abs(z)-axle);
  const cut=z=>flare(z)<lip?tyre+Math.sqrt(Math.max(0,lip*lip-square(flare(z)))):sill(z);
  const flank=(z,y)=>{
    const v=clamp((top(z)-y)/.31,0,1);
    return full(z)-.074*Math.exp(-v*7)-.012*Math.exp(-square((v-.57)*6))
      -.048*smooth((.52-y)/.29);
  };
  // One continuous surface for the bumper, deck edge and every inset. Use a
  // quarter ellipse at each corner, tapering the bumper relief to the flank.
  const bow=t=>Math.sqrt(Math.max(0,1-square(Math.max(0,(Math.abs(t)-.63)/.37))));
  const deck=(z,t)=>top(z)+.038*(1-t**4);
  const cap=(k,t,y,out=0)=>{
    const r=bow(t),v=(y-.25)/(deck(k*end,t)-.25-.024*r);
    const relief=.036*Math.exp(-square((v-.22)*6))-.025*Math.exp(-square((v-.61)*5))
      -.064*smooth((v-.72)/.28)-.044*(1-smooth(v/.12));
    return [t*(flank(k*end,y+.024*r*smooth((v-.9)/.1))+out),y,k*(end+r*(.32+relief+out))];
  };
  const axles=[-axle,axle].map(z=>grp(0,tyre,z,car));
  // Body panels are sampled across the wheel openings, including the inner return.
  for(const k of [-1,1]){
    const sections=[-end,-axle-lip,-axle+lip,axle-lip,axle+lip,end];
    for(let j=0;j<5;j++){
      const arch=j%2;
      panel(body,paint,arch?20:14,11,(u,v)=>{
        const z=mix(sections[j],sections[j+1],.5-.5*Math.cos(u*Math.PI));
        const y=mix(arch?tyre+lip*Math.sin(u*Math.PI):sill(z),top(z),1-(1-v)**1.6);
        return [k*flank(z,y),y,z];
      });
    }
    const line=(m,points,r=.006,segments=10)=>tube(points,r,m,body,false,segments);
    const hem=Array.from({length:13},(_,j)=>{
      const z=mix(-axle+lip,axle-lip,j/12);
      return [k*flank(z,.253),.253,z];
    });
    line(rubber,hem,wagon?.041:.024);
    line(alloy,hem.map(([x,y,z])=>[x+.013*k,y+(wagon?.041:.019),z]),wagon?.012:.007);
    // Recessed lower door scallop and flared rocker.
    surface(body,wagon?rubber:paint,14,4,(u,v)=>{
      const z=(u*2-1)*(axle-lip),y=.263+v*(.056+.092*(2*u-1)**4);
      return [k*(flank(z,y)+.004+.021*(1-v)),y,z];
    });
    if(k<0){
      const filler=Array.from({length:24},(_,j)=>{
        const a=TAU*j/24,z=-axle-.17+.093*Math.cos(a),y=top(z)-.135+.081*Math.sin(a);
        return [k*(flank(z,y)+.005),y,z];
      });
      tube(filler,.0035,rubber,body,true,24);
    }
    for(const z0 of [-axle,axle]){
      panel(body,wagon?rubber:paint,24,3,(u,v)=>{
        const a=Math.PI*u,r=lip+.036*v,z=z0+r*Math.cos(a),y=tyre+r*Math.sin(a);
        return [k*(flank(z,y)+.008+.011*Math.sin(v*Math.PI)),y,z];
      });
      panel(body,rubber,24,2,(u,v)=>{
        const z=z0+lip*Math.cos(u*Math.PI),y=tyre+lip*Math.sin(u*Math.PI);
        return [k*(flank(z,y)+.004-.26*v),y,z];
      });
      for(const edge of [-lip,lip])panel(body,rubber,2,1,(u,v)=>{
        const z=z0+edge,y=mix(sill(z),tyre,v);
        return [k*(flank(z,y)-.26*u),y,z];
      });
      cyl(tyre,tyre,.228,rubber,k*(w-.14),tyre,z0,distant,12).rotation.z=Math.PI/2;
      const wheels=axles[z0>0?1:0];
      const disc=(r,depth,m,x,n=24)=>{
        cyl(r,r,depth,m,k*x,tyre,z0,car,n).rotation.z=Math.PI/2;
      };
      disc(lip+.008,.056,rubber,w-.234,28);
      const section=[[.67,.04],[.77,.026],[.91,.028],[.976,.045],[1,.071],
        [1,.119],[1,.176],[.993,.215],[.941,.243],[.68,.252]];
      surface(wheels,tread,32,section.length-1,(u,v)=>{
        const [r,d]=section[Math.round((1-v)*(section.length-1))],a=k*u*TAU;
        return [k*(w-d),tyre*r*Math.cos(a),tyre*r*Math.sin(a)];
      });
      disc(tyre*.692,.018,alloy,w-.04);
      disc(tyre*.632,.011,rubber,w-.03);
      disc(tyre*.52,.009,rotor,w-.023);
      box(.024,.124,.044,rotor,k*(w-.017),tyre,z0-.146,car);
      disc(tyre*.22,.028,rubber,w-.009);
      disc(tyre*.135,.019,alloy,w+.001);
      const spokes=hatch?6:wagon?5:7;
      for(let j=0;j<spokes;j++){
        const a=j*TAU/spokes,c=Math.cos(a),s=Math.sin(a);
        // Stepped bevel across each blade. Split the wagon spokes into
        // forks and sweep the compact's wider blades around the hub.
        for(const fork of wagon?[-1,1]:[1]){
          surface(wheels,alloy,4,4,(u,v)=>{
            const r=tyre*mix(.121,.666,v),edge=2*u-1;
            const sweep=wagon?fork*.045*v*v:hatch?.042*v*v:.026*v;
            const lateral=edge*(hatch?.036-.018*v:wagon?.014:.011+.006*(1-v))+sweep;
            const depth=.012*Math.sin(v*Math.PI)+.009-.029*v**3-.017*edge**4;
            return [k*(w+depth),c*r-s*lateral,s*r+c*lateral];
          });
        }
        cyl(.008,.008,.01,alloy,k*(w+.012),tyre*.179*c,tyre*.179*s,wheels,6).rotation.z=Math.PI/2;
      }
    }
    for(const z0 of hatch?[.85,-.749]:[.89,-.25,-axle+.27]){
      // Sample both edges of the reveal on the stamped door skin.
      panel(body,rubber,1,18,(u,v)=>{
        const z=z0+(z0< -1?-.14:.04)*v+(u-.5)*.008;
        const y=mix(top(z),cut(z)+.008,v);
        return [k*(flank(z,y)+.009),y,z];
      });
    }
    for(const z of hatch?[-.57]:[-1.025,.018]){
      const y=top(z)-.142;
      line(alloy,[[k*flank(z,y),y,z-.081],[k*(flank(z,y)+.018),y,z],[k*flank(z,y),y,z+.081]],.012);
    }
    const mirror=grp(k*(w+.008),top(.83)+.076,.83,body);
    box(.124,.035,.058,rubber,-k*.065,-.04,.014,mirror).rotation.z=k*.44;
    M(new THREE.SphereGeometry(1,12,7),hatch?rubber:paint,0,0,.012,mirror).scale.set(.115,.056,.073);
    M(new THREE.SphereGeometry(1,12,5),rubber,0,-.026,.007,mirror).scale.set(.109,.034,.067);
    tube([[k*.04,-.012,.078],[k*.09,-.01,.053],[k*.114,-.005,.005]],.006,alloy,mirror,false,6);
    M(new THREE.SphereGeometry(1,12,6),glass,0,0,-.021,mirror).scale.set(.096,.042,.04);
  }
  panel(body,paint,20,36,(u,v)=>{
    const t=2*u-1,z=end*Math.sin((v-.5)*Math.PI);
    return [t*shoulder(z),deck(z,t),z];
  });
  for(const k of [-1,1]){
    panel(body,paint,32,3,(u,v)=>{
      const t=Math.sin((u-.5)*Math.PI),y=deck(k*end,t),[x,,z]=cap(k,t,y-.024*bow(t));
      return [x,y-.024*v*v*bow(t),mix(k*end,z,v)];
    });
    const crease=(t,z)=>[k*t*shoulder(z),deck(z,t)+.001,z];
    const hood=[];
    for(let j=0;j<=18;j++)hood.push(crease(.84-.16*j/18,mix(nose,end,j/18)));
    for(let j=1;j<=6;j++){
      const u=j/6,t=k*(.68-.041*u),y=deck(end,t)-.024*u*u;
      hood.push([t*shoulder(end),y+.001,mix(end,cap(1,t,deck(end,t)-.024)[2],u)]);
    }
    tube(hood,.0038,rubber,body,false,24);
    const trunk=[];
    for(let j=0;j<=8;j++){
      const t=k*(.73+.09*j/8),z=mix(-end,tail,j/8);
      if(tail>-end)trunk.push(crease(Math.abs(t),z));
    }
    for(let j=0;j<=8;j++){
      const v=j/8,t=k*.73,y=deck(-end,t);
      trunk.unshift([t*shoulder(-end),y-.024*v*v+.001,mix(-end,cap(-1,t,y-.024)[2],v)]);
    }
    tube(trunk,.004,rubber,body,false,14);
  }
  box(w*1.65,.108,l*1.7,rubber,0,.241,0,body);
  // Curved glazing, body-colour posts, a bright surround and a separate roof skin.
  const roofY=z=>roof-.051*square((z-(back+wind)/2)/((wind-back)/2));
  const roofW=z=>w-(wagon?.198:.233)-.045*square(z/l);
  const sideP=(k,u,v,out=0)=>{
    const z=mix(mix(tail,back,v),mix(nose,wind,v),u);
    const x=mix(shoulder(z),roofW(z),v)+.028*Math.sin(v*Math.PI);
    return [k*(x+out),mix(top(z),roofY(z),v),z];
  };
  const screenP=(k,u,v,out=0)=>{
    const rear=k<0,z=mix(rear?tail:nose,rear?back:wind,v),x=u*2-1;
    const [w0,y0]=sideP(1,rear?0:1,v);
    return [x*w0,y0+(.039+.027*v)*(1-x**4),z+k*((1-x*x)*.082+out)];
  };
  // Silhouette of the driver visible through the side glass.
  M(new THREE.SphereGeometry(1,12,8),rubber,.369,roof-.213,.239,body).scale.set(.101,.13,.107);
  M(new THREE.SphereGeometry(1,12,8),rubber,.369,roof-.409,.197,body).scale.set(.219,.165,.138);
  panel(body,rubber,10,16,(u,v)=>{
    const z=mix(tail,nose,v),t=2*u-1;
    return [t*(shoulder(z)-.012),deck(z,t)+.009,z];
  });
  for(const x of [-.37,.37])for(const z of [wagon?-1.17:hatch?-.96:-.74,.058]){
    const y=roof-(z<0?.473:.404);
    box(.417,.33,.125,rubber,x,y-.082,z,body).rotation.x=-.13;
    box(.138,.095,.039,alloy,x,y+.116,z-.018,body);
    M(new THREE.SphereGeometry(1,12,7),rubber,x,y+.175,z-.036,body).scale.set(.134,.091,.073);
  }
  for(const k of [-1,1]){
    panel(body,glass,15,7,(u,v)=>sideP(k,u,v));
    panel(body,glass,14,7,(u,v)=>screenP(k,u,v));
    const pillar=(z0,width,m,shift=0)=>panel(body,m,3,7,(u,v)=>{
      const start=mix(tail,back,v),end=mix(nose,wind,v);
      return sideP(k,(z0+(u-.5)*width+shift*v-start)/(end-start),v,.012);
    });
    pillar(hatch?-.749:-.25,hatch?.118:.105,rubber,hatch?-.01:-.053);
    if(wagon)pillar(-axle+.27,.14,paint,-.08);
    for(const [start,end] of [[0,wagon?.079:hatch?.14:.125],[.958,1]]){
      panel(body,paint,3,7,(u,v)=>sideP(k,mix(start,end,u),v,.009));
    }
    for(const [start,end] of [[0,.043],[.957,1]]){
      panel(body,paint,2,6,(u,v)=>screenP(k,mix(start,end,u),v,.007));
    }
    for(const h of [.035,.978]){
      const line=Array.from({length:17},(_,j)=>sideP(k,.02+.96*j/16,h,.009));
      tube(line,h>.5?.012:.009,hatch?rubber:alloy,body,false,16);
    }
    if(wagon){
      for(const z of [back+.18,wind-.18])box(.068,.079,.196,rubber,k*.66,roofY(z)+.039,z,body);
      tube([[k*.66,roofY(back),back],[k*.66,roof+.055,back+.28],
        [k*.66,roof+.069,-.71],[k*.66,roof+.054,wind-.28],[k*.66,roofY(wind),wind]],.026,alloy,body,false,16);
    }
  }
  panel(body,hatch?rubber:paint,14,9,(u,v)=>{
    const x=u*2-1,z=mix(back,wind,v);
    return [x*roofW(z),roofY(z)+.066*(1-x**4),z+(v*2-1)*(1-x*x)*.082];
  });
  for(let i=1;i<8;i++)tube([.09,.26,.5,.74,.91].map(u=>screenP(-1,u,i*.102+.11,.003)),.0015,rubber,body,false,6);
  // Bonded glass border, wiper bed and the strip at the base of the backlight.
  for(const k of [-1,1]){
    for(const h of [0,.957])surface(body,rubber,18,1,(u,v)=>screenP(k,u,h+.043*v,.006));
    for(const s of [0,.94])surface(body,rubber,1,8,(u,v)=>screenP(k,s+.06*u,v,.005));
  }
  for(const u of [.08,.475])tube([0,.17,.36].map(t=>screenP(1,u+t,.062+.063*t,.013)),.008,rubber,body,false,8);
  if(wagon||hatch){
    tube([screenP(-1,.43,.13,.026),screenP(-1,.65,.14,.026),screenP(-1,.85,.14,.026)],.012,rubber,body,false,6);
    panel(body,paint,12,4,(u,v)=>{
      const [x,y,z]=screenP(-1,u,.99);
      const a=v*Math.PI;
      return [x,y+.004+.031*Math.cos(a),z-.185*Math.sin(a)];
    });
  }
  const stop=lights.clone();
  stop.emissiveIntensity=.08;
  tube([.36,.5,.64].map(u=>screenP(-1,u,.946,.009)),.012,stop,body,false,8);
  // Use the same sampling along all the strips, including the lower valance.
  function band(k,m,lo,hi,bottom,height,out,rows=2){
    panel(body,m,32,rows,(u,v)=>{
      const t=Math.sin((u-.5)*Math.PI);
      const x=mix(lo,hi,(t+1)/2);
      return cap(k,x,bottom(x)+height(x)*v,out);
    });
  }
  for(const k of [-1,1]){
    panel(body,paint,32,16,(u,v)=>{
      const t=Math.sin((u-.5)*Math.PI);
      return cap(k,t,mix(.25,deck(k*end,t)-.024*bow(t),v));
    });
    band(k,rubber,-1,1,()=>.249,t=>(k>0?.054:wagon?.153:.111)+.039*t**4,.012,4);
  }
  // The plate sits below a projecting handle, inside a shallow dark recess.
  const plateY=wagon?.683:hatch?.619:.639;
  box(.365,.191,.057,rubber,0,plateY,-l+.015,body);
  plane(.322,.163,plate,0,plateY,-l-.018,body).rotation.y=Math.PI;
  box(.421,.016,.069,wagon?alloy:paint,0,plateY+.103,-l+.009,body);
  const badge=(y,z)=>{
    const ring=M(new THREE.TorusGeometry(.032,.006,5,18),alloy,0,y,z,body);
    ring.scale.x=hatch?1:1.47;
    box(.079,.011,.012,alloy,0,y,z,body).rotation.z=hatch?.65:0;
  };
  badge(plateY+.174,-l-.011);
  const seam=(k,pts,r=.004,m=rubber)=>tube(pts.map(([t,y])=>cap(k,t,y,.014)),r,m,body,false,pts.length*2);
  // Keep small fittings off the distant mesh. These all share the paint,
  // alloy and lens batches, so they deform along with the bumper on impact.
  const trim=(m,x0,x1,base,height,out,n=16)=>surface(body,m,n,1,(u,v)=>{
    const t=mix(x0,x1,u);
    return cap(-1,t,base(t)+v*height,out);
  });
  trim(hatch?rubber:alloy,-.93,.93,t=>(wagon?.404:.365)+.039*t**4,wagon?.03:.013,.021,36);
  if(!hatch)trim(alloy,-.59,.59,t=>plateY+.103+.018*t*t,.014,.032,24);
  for(let i=-2;i<=2;i++)box(.019,.084,.092,rubber,i*.145,.287,-l+.01,body);
  for(const s of [-1,1]){
    const rearY=top(-end);
    for(const t of [.31,.755]){
      const [x,y,z]=cap(-1,t*s,.458,.005);
      M(new THREE.TorusGeometry(.014,.003,4,10),rubber,x,y,z,body);
    }
    if(!hatch)for(let i=0;i<6;i++){
      const t=(wagon?.567:.361)+i*.038;
      trim(alloy,s*t,s*(t+.027),x=>rearY-(wagon?.205:.164)+.03*x*x,.023,.021,2);
    }
    seam(-1,[[0,.494],[s*.46,.494],[s*.61,.536],[s*.69,.73],[s*.73,deck(-end,.73)-.024]]);
    band(-1,lens,s*.61,s*.916,t=>wagon?.432:.391,()=>.03,.024);
    if(hatch){
      // Pair of concentric oval light guides with a dark central lens.
      surface(body,alloy,28,1,(u,v)=>{
        const a=u*TAU,r=1+.078*v,t=.721+.193*r*Math.cos(a);
        return cap(-1,s*t,rearY-.159+.107*r*Math.sin(a)+.09*(t-.73),.01);
      });
      for(const [inner,outer,m] of [[0,.248,lights],[.248,.61,lens],[.61,.808,lights],[.808,1,lens]]){
        panel(body,m,28,2,(u,v)=>{
          const a=u*TAU,r=mix(inner,outer,v),t=.721+.193*r*Math.cos(a);
          return cap(-1,s*t,rearY-.159+.107*r*Math.sin(a)+.09*(t-.73),.008+.009*(1-r*r));
        });
      }
    }else if(wagon){
      band(-1,lens,s*.52,s*.975,t=>rearY-.239+.041*t*t,()=>.178,.009,4);
      for(const h of [.102,.167])band(-1,lights,s*.54,s*.94,t=>rearY-h+.041*t*t,()=>.022,.015);
      // The vertical section follows the D-pillar up to the roof.
      for(const [m,width,offset] of [[lens,.044,.013],[lights,.023,.019]]){
        panel(body,m,3,3,(u,v)=>{
          const a=screenP(-1,.5+s*(.471+(u-.5)*width),0,offset);
          const b=cap(-1,s*(.921+(u-.5)*width*1.7),rearY-.084,offset);
          return a.map((x,i)=>mix(x,b[i],v));
        });
        panel(body,m,3,8,(u,v)=>screenP(-1,.5+s*(.471+(u-.5)*width),v*.86,offset));
      }
    }else{
      band(-1,lens,s*.318,s*.984,t=>rearY-.18+.023*t*t,t=>.09+.051*t*t,.013,3);
      band(-1,lights,s*.339,s*.959,t=>rearY-.131+.078*t*t,()=>.021,.016);
      band(-1,lights,s*.598,s*.957,t=>rearY-.162+.027*t*t,()=>.016,.017);
      seam(-1,[[s*.91,rearY-.132],[s*.936,rearY-.106],[s*.956,rearY-.046]],.009,lights);
    }
    if(!wagon&&(!hatch||s<0))for(const [r,m,z] of [[.052,alloy,.037],[.041,rubber,.046]]){
      const exhaust=cyl(r,r,.065,m,s*.516,.307,-l-z,body,18);
      exhaust.rotation.x=Math.PI/2;exhaust.scale.x=hatch?1:1.48;
    }
  }

  // Scalloped front intake with a rolled surround and model-specific slats.
  const low=hatch?.341:wagon?.46:.435,high=wagon?.775:hatch?.574:.664;
  const width=v=>hatch?.59-.139*v:wagon?.42+.053*v:.413-.04*v;
  function intake(m,pad,out){
    panel(body,m,16,9,(u,v)=>{
      const t=(2*u-1)*(width(v)+pad-.031*(2*v-1)**8);
      return cap(1,t,mix(low-pad,high+pad,v),out);
    });
  }
  intake(hatch?rotor:alloy,.013,.012);intake(rubber,0,.017);
  if(wagon){
    for(let j=-6;j<=6;j++)panel(body,alloy,1,7,(u,v)=>cap(1,(j+u*.18)*.062,mix(low+.017,high-.01,v),.034));
  }else for(let j=1;j<5;j++){
    const v=j/5;
    band(1,hatch?rotor:alloy,-width(v)+.01,width(v)-.01,()=>mix(low,high,v),()=>hatch?.012:.007,.032);
  }
  badge(hatch?.644:(low+high)/2,l+.048);
  if(!hatch)band(1,rubber,-.604,.604,()=>.321,t=>.078-.029*t**4,.016,3);
  for(const s of [-1,1]){
    const inner=wagon?.499:hatch?.526:.44;
    const bottom=t=>top(end)-(wagon?.26:.21)+.105*(t*t-.25);
    const height=t=>.109+(hatch?.036:.012)*Math.sin((Math.abs(t)-inner)*6);
    band(1,rubber,s*inner,s*.979,bottom,height,.007,4);
    band(1,led,s*(inner+.012),s*.967,t=>bottom(t)+height(t)-.032,()=>.016,.012);
    for(const t of [inner+.082,inner+.224]){
      const [x,y,z]=cap(1,s*t,bottom(t)+.045,.008);
      for(const [m,r,d] of [[alloy,.038,0],[led,.026,.004]]){
        M(new THREE.SphereGeometry(r,12,6),m,x,y,z+d,body).scale.z=.26;
      }
    }
    band(1,rubber,s*.699,s*.911,t=>.362+.072*(t*t-.5),()=>.104,.016,3);
    band(1,wagon?led:alloy,s*.731,s*.874,t=>.388+.072*(t*t-.5),()=>.012,.028);
  }
  for(const wheels of axles)fuse(wheels);
  fuse(body);fuse(car,[body,...axles]);
  fuse(distant);
  distant.name='Distant';
  distant.visible=false;
  car.add(distant);
  car.traverse(o=>{if(o.material){o.castShadow=false;o.receiveShadow=false;}});
  const patch=plane(8.4,13,underCar(w,l,axle),0,.005,0,car);
  patch.geometry.rotateX(-Math.PI/2).translate(0,0,-2.5);
  patch.name='Road contact';patch.castShadow=patch.receiveShadow=false;
  glass.transparent=true;glass.depthWrite=false;
  body.name='Coachwork';
  for(const a of axles)a.name='Axle';
  return {car,paint,lights,stop,tyre};
}

// Keep one set of pristine panels per shape. The first crash is the only
// time a vehicle needs private vertex buffers.
function instance(source){
  const car=source.car.clone(),body=car.getObjectByName('Coachwork');
  const axles=car.children.filter(o=>o.name==='Axle'),tyre=source.tyre;
  const paint=source.paint.clone(),lights=source.lights.clone(),stop=source.stop.clone();
  const patch=car.getObjectByName('Road contact');
  patch.material=patch.material.clone();
  const parts=body.children.filter(o=>o.isMesh);
  const distant=car.getObjectByName('Distant');
  const detail=car.children.filter(o=>o!==distant&&!o.material?.transparent);
  for(const o of [...parts,...distant.children]){
    if(o.material===source.paint)o.material=paint;
    if(o.material===source.lights)o.material=lights;
    if(o.material===source.stop)o.material=stop;
  }
  const factory=parts.map(o=>o.geometry);
  function lod(far){
    if(distant.visible===far)return;
    distant.visible=far;
    for(const part of detail)part.visible=!far;
  }
  function restore(color){
    lod(false);
    paint.color.setHex(color);
    lights.emissiveIntensity=2.4;
    stop.emissiveIntensity=.08;
    body.rotation.set(0,0,0);
    patch.visible=true;patch.rotation.y=0;
    patch.material.uniforms.pose.value.set(1,0,0,0);
    parts.forEach((o,i)=>{
      if(o.geometry===factory[i])return;
      o.geometry.dispose();
      o.geometry=factory[i];
    });
  }
  // Deform the actual panel, trim, lights and glass together in local space.
  function dent(carState,hit){
    const dx=hit.x-carState.x,dz=hit.z-carState.z,c=Math.cos(carState.yaw),s=Math.sin(carState.yaw);
    const x=dx*c-dz*s,z=dx*s+dz*c;
    const force=clamp(hit.severity/30,.05,1);
    parts.forEach((o,part)=>{
      let geo=o.geometry,pos=geo.attributes.position,changed=false;
      o.updateMatrix();
      const inverse=o.matrix.clone().invert(),v=V();
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(o.matrix);
        const r2=(v.x-x)**2+(v.z-z)**2;
        // Below a millimetre of displacement. Keep untouched panels
        // sharing their buffers, including normals, with the fleet.
        if(r2>7)continue;
        if(geo===factory[part]){
          geo=o.geometry=geo.clone();
          pos=geo.attributes.position;
        }
        changed=true;
        // A bumper folds inward first. Carry the load to the pillars with
        // a much softer displacement above the belt line.
        const upper=smooth((v.y-.83)/.65);
        const k=force*Math.exp(-r2*1.02)*(1-.77*upper);
        const fold=Math.sin(11*v.z+v.x*5+2*v.y)*Math.cos(7*v.y-3*v.x);
        v.x-=k*(x*.34+.031*fold);
        v.z-=k*(z*.21+.071*fold);
        v.y+=k*(.089+.058*fold-upper*.196);
        v.applyMatrix4(inverse);pos.setXYZ(i,v.x,v.y,v.z);
      }
      if(changed){
        pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
      }
    });
  }
  return {car,paint,lights,stop,restore,dent,body,axles,tyre,lod,patch};
}

export function fleet(scene){
  const pools=[[],[],[],[]],sources=[];
  const tread=tyreMaterial();
  const plates=['','ARK 927','T0N 80','HOV 221'].map((id,i)=>i&&new THREE.MeshBasicMaterial({map:tex(256,128,c=>{
    const base=c.createLinearGradient(0,0,0,128);
    base.addColorStop(0,'#95bcd4');base.addColorStop(.36,'#fffef3');base.addColorStop(1,'#c6d5bd');
    c.fillStyle=base;c.fillRect(0,0,256,128);
    c.strokeStyle='#787c7c';c.lineWidth=3;c.strokeRect(3,3,250,122);
    c.fillStyle='#99351b';c.font='bold 22px Arial';c.textAlign='center';c.fillText('ARKANSAS',128,26);
    c.fillStyle='#131e2b';c.font='bold 72px Arial';c.fillText(id,128,93,230);
    c.font='bold 14px Arial';c.fillText('THE NATURAL STATE',128,117);
    for(const x of [27,229])for(const y of [15,113]){c.beginPath();c.arc(x,y,4,0,TAU);c.fill();}
  })}));
  // Include both detail levels in the freeway's initial shader warmup.
  for(let kind=1;kind<=3;kind++){
    const source=sources[kind]=trafficCar(kind,plates[kind],tread);
    source.car.visible=false;
    scene.add(source.car);
  }
  function borrow(kind,color){
    const model=pools[kind].pop()||instance(sources[kind]);
    if(!model.car.parent)scene.add(model.car);
    model.restore(color);model.car.visible=true;
    return model;
  }
  function retire(v){
    v.model.car.visible=false;pools[v.kind].push(v.model);
  }
  function position(v,hero){
    const {car,body,lights,stop,patch}=v.model, z=v.z-hero.z;
    v.model.lod(z>55&&!v.hit);
    car.position.set(v.x,.014,z);car.rotation.y=v.yaw;
    patch.visible=z<158;
    patch.rotation.y=-v.yaw;
    patch.material.uniforms.pose.value.set(Math.cos(v.yaw),Math.sin(v.yaw),v.brake,v.z);
    body.rotation.z=clamp(-v.omega*.021,-.047,.047);
    // The visual suspension settles without changing the collision hull.
    // Impact decays exponentially, so its logarithm gives a consistent
    // rebound phase at different frame rates.
    const rebound=v.impact*Math.cos(3.1*Math.log(Math.max(.001,v.impact)));
    body.rotation.x=.014*v.brake+.044*rebound;
    for(const wheels of v.model.axles)wheels.rotation.x=v.z/v.model.tyre;
    lights.emissiveIntensity=2.4+v.brake*5;
    stop.emissiveIntensity=.08+v.brake*6;
  }
  return {borrow,retire,position};
}


export function roadEffects(scene) {
  const transform=new THREE.Object3D(), color=new THREE.Color();
  function pool(geometry,material,count){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.count=0;
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
    return mesh;
  }
  const panel=new THREE.BoxGeometry(1,.36,1,6);
  const verts=panel.attributes.position;
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),z=verts.getZ(i);
    verts.setXYZ(i,x+z*.092,verts.getY(i)+3.6*x*x+.46*x*z,z*(1-.45*x));
  }
  panel.computeVertexNormals();
  const chips=pool(panel,mat(0xffffff,{metalness:.5,roughness:.3}),96);
  const sparks=pool(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),160);
  // Only the brightest flying fragments illuminate the pavement. The
  // glow follows their world positions and contracts on each bounce.
  const flare=tex(64,64,c=>{
    const glow=c.createRadialGradient(32,32,0,32,32,32);
    glow.addColorStop(0,'#fff4c9');glow.addColorStop(.19,'#ffbe6999');
    glow.addColorStop(.46,'#ff691b40');glow.addColorStop(1,'#ee410000');
    c.fillStyle=glow;c.fillRect(0,0,64,64);
  });
  const bounce=pool(new THREE.PlaneGeometry().rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:flare,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),48);
  bounce.name='Spark reflections';
  // Tileable turbulence for the rolling tyre spray and impact vapour.
  // Bake the octaves once, then advect two layers on the moving quads.
  const noise=tex(128,128,g=>{
    let seed=316;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      seed=Math.imul(1664525,seed)+1013904223|0;
      const grey=seed>>>24;
      g.fillStyle='rgb('+grey+','+grey+','+grey+')';g.fillRect(x,y,1,1);
    }
  },{repeat:[1,1]});
  noise.colorSpace=THREE.NoColorSpace;
  // Fade the spray into the road to hide the plane's depth intersection.
  const mist=pool(new THREE.PlaneGeometry(),new THREE.ShaderMaterial({
    uniforms:{noiseMap:{value:noise},clock:{value:0}},
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    vertexShader:`varying vec3 plume, tint;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        plume=vec3(uv*2.-1.,p.y);
        tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`varying vec3 plume, tint;
      uniform sampler2D noiseMap;
      uniform float clock;
      void main(){
        vec2 p=plume.xy;
        float billow=texture2D(noiseMap,p*.024+vec2(.032,-.044)*clock).r;
        float flecks=texture2D(noiseMap,p*.164+vec2(.02,.065)*clock).r;
        float density=max(0.,.9+.2*billow-dot(p,p));
        gl_FragColor=vec4(tint,.4*density*density*(.19+billow+.62*flecks)*smoothstep(.01,.24,plume.z));
      }`
  }),110);
  mist.material.addEventListener('dispose',()=>noise.dispose());
  // Instance colours affect the shader variant. Allocate before compiling.
  for(const mesh of [chips,sparks,mist,bounce]){
    mesh.setColorAt(0,color);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  const streaks=tex(96,64,g=>{
    for(let x=0;x<96;x++){
      const f=Math.sin(x*Math.PI/96)**.44;
      g.fillStyle='rgba(20,15,18,'+(f*(.7+.21*Math.cos(x*4.3)))+')';
      g.fillRect(x,0,1,64);
    }
    for(const x of [19,38,57,76])g.clearRect(x,0,3,64);
  });
  const rubber=pool(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({map:streaks,transparent:true,opacity:.65,depthWrite:false}),170);
  const particles=[],batches=[chips,sparks,mist,rubber,bounce];
  function spawn(mesh,x,y,z,vx,vy,vz,size,life,tint=0){
    particles.push({mesh,x,y,z,vx,vy,vz,size,life,t:0,angle:rand(TAU),tint});
  }
  function burst(hit,v,tint){
    const {x,z,severity}=hit,k=Math.min(1,severity/18);
    for(let i=0;i<43*k;i++)
      spawn(sparks,x,.47,z,rand(-9,9),rand(1,7),v+rand(-15,6),rand(.08,.42),rand(.23,.63));
    for(let i=0;i<20*k;i++)
      spawn(chips,x,.71,z,rand(-7,7),rand(1,9),v+rand(-10,8),rand(.045,.24),1.65,i%3===0?tint:i%3===1?0x243140:0xa9bbca);
    if(severity>16)spawn(chips,x,.62,z,rand(-5,5),6,v-3,1.25,2,tint);
    for(let j=0;j<9*k;j++)
      spawn(mist,x,.4,z,rand(-5,5),rand(.6,2.4),v*.52,rand(.55,1.8),.89,.21);
  }
  const tracks=new WeakMap();
  let timer=0;
  function update(dt,cars,boost){
    const hero=cars[0];
    mist.material.uniforms.clock.value=G.time;
    timer-=dt;
    if(timer<=0){
      const interval=G.quality<.8?.05:1/36;
      timer=Math.max(0,timer+interval);
      for(const v of cars){
        if(v.z-hero.z>48)continue;
        const skid=v.skid>.08||v.brake>.6;
        if(!skid)tracks.delete(v);
        else if(!tracks.has(v))tracks.set(v,{});
        const track=tracks.get(v);
        for(const side of [-1,1]){
          const x=v.x+side*(v.w-.16)*Math.cos(v.yaw)-v.l*.63*Math.sin(v.yaw);
          const z=v.z-v.l*.63*Math.cos(v.yaw)-side*(v.w-.16)*Math.sin(v.yaw);
          if(skid||!v.kind||Math.random()<.22)
            spawn(mist,x,.12,z,side*rand(.78,2.2),rand(.65,1.85),v.v*.7,skid?1.1:.76,.34,skid?.26:boost?.15:.09);
          // Join the actual rear contact patches. In a fishtail the
          // rear axle swings much faster than the centre of the car.
          if(track){
            const prev=track[side]??={x,z};
            const dx=x-prev.x,dz=z-prev.z,len=Math.hypot(dx,dz);
            if(len>.01)spawn(rubber,x-dx*.5,.021,z-dz*.5,0,0,0,len+.025,1.9,Math.atan2(dx,dz));
            prev.x=x;prev.z=z;
          }
        }
      }
    }
    for(const mesh of batches)mesh.count=0;
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i],{mesh,size}=p;
      p.t+=dt;
      if(p.t>p.life||p.z<hero.z-11){
        particles[i]=particles[particles.length-1];particles.pop();continue;
      }
      const remain=1-p.t/p.life;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      if(mesh===chips||mesh===sparks){
        p.vy-=16*dt;
        if(p.y<.045){p.y=.045;p.vy=Math.abs(p.vy)*.41;p.vz*=.76;p.vx*=.84;}
      }
      if(mesh.count>=mesh.instanceMatrix.count)continue;
      transform.position.set(p.x,p.y,p.z-hero.z);
      if(mesh===mist){
        const r=size*(1.55-remain);
        transform.scale.set(r*1.38,r,1);transform.rotation.set(0,Math.PI,p.angle);
        mesh.setColorAt(mesh.count,color.setRGB(1,.83,.68).multiplyScalar(remain*p.tint));
      }else if(mesh===rubber){
        transform.scale.set(.214,size,1);transform.rotation.set(-Math.PI/2,p.tint,0,'YXZ');
      }else if(mesh===sparks){
        if(size>.21&&bounce.count<bounce.instanceMatrix.count){
          const w=.11+.18*p.y;
          transform.position.set(p.x,.024,p.z-hero.z-.37*p.y);
          transform.scale.set(w,1,w*3.15);
          transform.rotation.set(0,0,0);
          transform.updateMatrix();
          bounce.setMatrixAt(bounce.count,transform.matrix);
          bounce.setColorAt(bounce.count++,color.setScalar(1.25*remain**2/(.63+2.3*p.y)));
          transform.position.set(p.x,p.y,p.z-hero.z);
        }
        mesh.setColorAt(mesh.count,color.setRGB(7*remain,3.7*remain**2,.93*remain**4));
        transform.scale.set(.018,.018,size*remain);
        transform.rotation.set(Math.atan2(p.vy,hero.v-p.vz),-Math.atan2(p.vx,hero.v-p.vz),0,'YXZ');
      }else{
        transform.rotation.set(p.t*9,p.angle+p.t*6,p.t*5);
        transform.scale.set(size,size*.12,Math.min(.25,size*.6));
        mesh.setColorAt(mesh.count,color.setHex(p.tint));
      }
      transform.updateMatrix();mesh.setMatrixAt(mesh.count++,transform.matrix);
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
  return {update,burst,hide(){for(const mesh of batches)mesh.visible=false;}};
}
