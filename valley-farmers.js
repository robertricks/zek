// Small field workers for the valley battle. One shared pose rig supplies
// all the instances, keeping the draw count independent of the crowd size.
import { THREE, TAU, cam, clamp, damp, sfx } from './core.js';
import { at3, tint, glue, mat, grp } from './models.js';

const plots = [
  // Two pairs just outside the Bull's tracks, three among the first bears.
  [12.6,8],[5.8,8.8],[15.6,11.3],[2.8,12.1],
  [-13,54],[.6,55.8],[13.8,52.9],
  [-8.4,25],[23.5,29],[28,36],[-21,32],[-29,58],[23,70],[-32,84],[27,93],[37,97]
];
const shirts=[0x238489,0xb34e37,0xf1cb88,0x456194,0x80724a,0x924464];

function makeWorkers(group) {
  const batches=[], cloth=mat(0xffffff,{vertexColors:true,roughness:1});
  const skin=0xc78859, hair=0x261b19, pants=0x202539, straw=0xffdb83, trim=0x98602b;
  const oval=(color,x,y,z,w,h,d)=>tint(at3(new THREE.SphereGeometry(1,w<.16?7:10,w<.16?5:7),x,y,z,0,0,0,w,h,d),color);
  const cone=(color,y,a,b,h,n=b<.16?8:12)=>tint(at3(new THREE.CylinderGeometry(a,b,h,n),0,y),color);
  const band=(y,r,t,color)=>tint(at3(new THREE.TorusGeometry(r,t,3,24),0,y,0,Math.PI/2),color);
  function part(joint,shaded,...pieces) {
    const mesh=new THREE.InstancedMesh(glue(pieces),cloth,plots.length);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (shaded) plots.forEach((_,i)=>mesh.setColorAt(i,new THREE.Color(shirts[i%shirts.length])));
    group.add(mesh);
    batches.push({mesh,joint});
  }
  const root=grp(), body=grp(0,0,0,root), hip=grp(0,0,0,body);
  const torso=grp(0,0,0,hip), head=grp(0,.77,0,torso);
  part(torso,true,cone(0xffffff,.23,.233,.253,.6).scale(1,1,.76),
    oval(0xffffff,0,.475,0,.285,.13,.19));
  part(torso,false,cone(0xd8ae73,.065,.25,.252,.052).scale(1,1,.79),
    oval(0xe4c496,0,.55,0,.21,.07,.18),oval(0xcc563b,.09,.456,.18,.054,.127,.035));
  part(head,false,
    oval(skin,0,.01,.015,.244,.262,.241),oval(hair,0,.06,-.062,.254,.262,.227),
    oval(hair,0,-.04,-.25,.113,.103,.106),
    ...[-1,1].map(k=>oval(hair,k*.091,.016,.236,.022,.036,.015)),
    oval(0x592e23,0,-.09,.24,.043,.039,.014),
    cone(straw,.304,.014,.51,.34,24),band(.137,.505,.017,trim),
    band(.193,.424,.009,0xe2aa54),band(.283,.293,.008,0xe2aa54),
    band(.373,.16,.007,0xe2aa54));
  const limbs=[-1,1].map(k=>{
    const thigh=grp(k*.125,0,0,hip), knee=grp(0,-.361,0,thigh);
    const upper=grp(k*.263,.468,0,torso), elbow=grp(0,-.29,0,upper);
    part(thigh,false,cone(pants,-.166,.117,.104,.41),oval(pants,0,-.35,0,.106,.106,.106));
    const foot=grp(0,-.361,0,knee);
    part(knee,false,cone(pants,-.115,.1,.093,.239),cone(0x4a5262,-.222,.104,.104,.055),
      cone(skin,-.3,.071,.06,.12));
    part(foot,false,oval(skin,0,0,.047,.086,.068,.146),
      oval(0x382722,0,-.037,.047,.092,.033,.154));
    part(upper,true,oval(0xffffff,0,0,0,.097,.097,.097),cone(0xffffff,-.145,.094,.086,.298));
    part(elbow,false,cone(skin,-.117,.07,.053,.25),oval(skin,0,0,0,.072,.072,.072),
      oval(skin,0,-.254,0,.072,.091,.075));
    return {k,thigh,knee,foot,upper,elbow};
  });
  // Solve two equal leg segments to an ankle target. During stance the foot
  // travels backwards by the ground distance covered by the hips.
  function stridePose(leg,t,run,height,panic) {
    const {thigh,knee,foot}=leg;
    const stance=.31;
    let reach=.36-t*2.52, lift=0, toe=0;
    if (t>stance) {
      const u=(t-stance)/(1-stance);
      const swing=Math.sin(Math.PI*u);
      // Fold the heel early, then bring the knee through and reach for the ground.
      reach=-.4212+.7812*u*u*(3-2*u)-.265*Math.sin(TAU*u);
      lift=swing*swing*(.32+.088*panic+.108*Math.cos(Math.PI*u));
      toe=.97*swing*(1-u);
    }
    const down=height-.071-run*lift, forward=run*reach;
    const bend=Math.acos(clamp(Math.hypot(down,forward)/.722,0,1));
    thigh.rotation.x=-Math.atan2(forward,down)-bend;
    knee.rotation.x=bend*2;
    foot.rotation.x=toe*run-thigh.rotation.x-knee.rotation.x;
  }

  function pose(f,i,time) {
    const run=Math.min(1,f.speed/3.6), panic=f.panic;
    const startle=f.alert ? Math.max(0,1-f.since/.38) : 0;
    const flinch=Math.sin(startle*Math.PI);
    const bend=f.alert ? 0 : .32+.22*Math.sin(time*2+i);
    const step=f.phase/TAU, swing=Math.cos(f.phase-.9);
    const glance=panic*Math.max(startle,Math.max(0,Math.cos(time*3.7+i*1.7))**5);
    const look=glance*f.gaze*(1-f.squash);
    const height=.779-run*(.088+.056*Math.cos(2*f.phase-1.88))-.085*flinch;
    const squash=f.squash, spring=f.spring;
    root.position.set(f.x,f.y,f.z);
    root.rotation.y=f.yaw;
    root.scale.setScalar(f.scale);
    body.scale.set(1+.54*squash,1-.946*squash+.22*spring,1+.64*squash);
    hip.position.y=height;
    hip.rotation.y=-.088*swing*run;
    torso.rotation.set(bend+run*(.208+.154*panic)-.19*flinch,
      .28*run*swing+.32*look,.048*run*swing-.15*f.lean);
    head.rotation.set(-.6*torso.rotation.x-.16*flinch+.038*run*Math.cos(2*f.phase),
      look+.1*Math.sin(time*2+i)*(1-squash),.066*swing*run+.1*f.lean);
    for (const leg of limbs) {
      const {k,upper,elbow}=leg;
      leg.thigh.rotation.z=k*.27*squash;
      stridePose(leg,(step+(k===1 ? 0 : .5))%1,run,height,panic);
      // Opposite arm drives forward as its leg extends behind.
      const pump=k*run*swing*(.76+.22*panic);
      upper.rotation.set(-.18-bend+run*.5+pump-.88*flinch,
        -.12*k*run,k*(.15+.12*run+.78*flinch+.14*panic));
      elbow.rotation.x=-.38-run*(.97-.24*pump)-.99*flinch;
    }
    // Spread the silhouette around the brim while pressed against the ground.
    if (squash>0) {
      torso.rotation.x-=.62*squash;
      head.rotation.x+=.62*squash;
      for (const {k,upper,elbow,thigh,knee,foot} of limbs) {
        upper.rotation.z+=k*1.23*squash;
        elbow.rotation.x*=1-squash;
        thigh.rotation.x-=1.02*squash;
        knee.rotation.x*=1-squash;
        foot.rotation.x=-thigh.rotation.x-knee.rotation.x;
      }
    }
    root.updateMatrixWorld(true);
    for (const {mesh,joint} of batches) mesh.setMatrixAt(i,joint.matrixWorld);
  }
  return {pose,commit(){ for (const {mesh} of batches) mesh.instanceMatrix.needsUpdate=true; }};
}

// Steer around standing structures and across the path of a charging tank.
// Plan a little ahead so a worker in the lane can escape sideways.
function steer(f,workers,tanks,cover,nearby,field) {
  const dx=f.x-field.c[0], dz=f.z-field.c[1], radius=Math.hypot(dx,dz);
  let x=0, z=0, nearest=Infinity;
  for (const {p,vx,vz,scale} of tanks) {
    const ax=f.x-p.x, az=f.z-p.z, distance=Math.max(.01,Math.hypot(ax,az)/scale);
    if (distance>23) continue;
    if (distance<nearest) { nearest=distance; f.look=Math.atan2(-ax,-az); }
    const t=clamp((ax*vx+az*vz)/(vx*vx+vz*vz+.01),0,1.35);
    const rx=ax-vx*t, rz=az-vz*t, miss=Math.hypot(rx,rz);
    const force=(23-distance)/(1+distance);
    x+=ax*force/distance;
    z+=az*force/distance;
    // Stay at work until a tank is close or on course to cross this plot.
    if (distance<11.5 || (t>0 && miss<3.6*scale && distance<17)) f.alert=true;
    if (t>0 && miss<6*scale) {
      const side=ax*vz-az*vx>0 ? 1 : -1;
      x+=vz*side*force;
      z-=vx*side*force;
    }
  }
  f.threat=f.alert ? clamp((17-nearest)/12,0,1) : 0;
  if (!f.alert || radius>field.r+13 || (radius>field.r+4 && nearest>13)) {
    f.target=0;
    return;
  }
  // Don't turn back into a tank between a worker and the nearest exit.
  // Near the south entrance, split left and right around the oncoming hull.
  const escape=Math.hypot(x,z);
  if (escape>.01 && x*dx+z*dz<0) {
    const side=x*dz-z*dx>0 ? -1 : 1;
    const across=clamp((nearest-7)*.11,.55,1.8);
    const turnX=z*side*across, turnZ=-x*side*across;
    x+=turnX;
    z+=turnZ;
  } else {
    const route=1.45/Math.max(1,radius);
    x+=dx*route;
    z+=dz*route;
  }
  // Only scan the field once for the twelve possible escape directions.
  nearby.length=0;
  for (const q of cover) {
    if (q.up && q.kind!=='brush' && Math.abs(q.x-f.x)<=7 && Math.abs(q.z-f.z)<=7) nearby.push(q);
  }
  // Once clear of danger, keep moving toward the tree line.
  const heading=Math.atan2(x,z);
  let best=-Infinity;
  for (let j=-6;j<6;j++) {
    const yaw=heading+j*TAU/12, sx=Math.sin(yaw), sz=Math.cos(yaw);
    let score=Math.cos(yaw-heading)+.26*Math.cos(yaw-f.yaw);
    for (const q of nearby) {
      const ax=q.x-f.x, az=q.z-f.z;
      const along=ax*sx+az*sz;
      if (along<=0) continue;
      const t=Math.min(3.5,along);
      const gap=Math.hypot(ax-sx*t,az-sz*t)-(q.r ?? .25);
      score-=Math.max(0,.93-gap)*2.7;
    }
    for (const other of workers) if (other!==f && !other.flatTime) {
      const ax=other.x-f.x, az=other.z-f.z;
      if (ax*ax+az*az<6 && ax*sx+az*sz>0)
        score-=Math.max(0,1.3-Math.hypot(ax-sx,az-sz))*1.5;
    }
    if (score>best) { best=score; f.heading=yaw; }
  }
  f.target=f.pace*(.78+.56*f.threat);
}

// Use the same yaw and half-extents as the tank contacts. A glancing
// pass outside the tracks, a parked tank or a wreck cannot start a squash.
function overlap(f,tank) {
  const dx=f.x-tank.p.x, dz=f.z-tank.p.z;
  const x=Math.max(0,Math.abs(dx*tank.c-dz*tank.s)-tank.width);
  const z=Math.max(0,Math.abs(dx*tank.s+dz*tank.c)-tank.length);
  return x*x+z*z<.16*.16;
}

function react(f,tanks,dt,cue) {
  let covered=false;
  for (const tank of tanks) {
    if (!overlap(f,tank)) continue;
    covered=true;
    if (f.flatTime || tank.vx**2+tank.vz**2<.36) continue;
    f.flatTime=.001;
    f.rebounding=false;
    cue('villagerSquish',f);
    f.alert=true;
    f.since=1;
    f.target=f.speed=0;
  }
  f.spring=0;
  if (!f.flatTime) return false;
  f.flatTime+=dt;
  f.clear=covered ? 0 : f.clear+dt;
  // Hold the whole figure flat for 1.6 seconds and give the tracks time to clear.
  const recover=clamp(Math.min(f.clear-.6,f.flatTime-1.6)/.32,0,1);
  if (recover>0 && !f.rebounding) {
    f.rebounding=true;
    cue('villagerBoing',f);
  }
  f.squash=Math.min(1,f.flatTime/.075)*(1-Math.min(1,recover*1.7));
  f.spring=Math.sin(Math.PI*clamp((recover-.42)/.58,0,1));
  if (recover>=1) {
    f.flatTime=f.clear=f.think=0;
    f.panic=1;
  }
  return true;
}

function tankPose(p,yaw,vx,vz,scale,width,length) {
  return {p,vx,vz,scale,width:width*scale,length:length*scale,s:Math.sin(yaw),c:Math.cos(yaw)};
}

export function startFarmers(mg,scene,field,bull,mine,enemies) {
  const group=grp(0,0,0,scene);
  group.name='Valley farmers';
  const rig=makeWorkers(group), cover=[...field.props,...field.palms], nearby=[];
  const workers=plots.map(([x,z],i)=>({
    x,z,y:0,scale:.92+.035*(i%5),pace:4.5+.21*(i%4),
    since:0,panic:0,threat:0,look:0,gaze:0,lean:0,flatTime:0,clear:0,squash:0,spring:0,
    phase:(i*2.31)%TAU, yaw:i*2.4, heading:i*2.4, speed:0, target:0, alert:false, think:(i%4)*.036
  }));
  let time=0;
  // Coalesce simultaneous contacts and leave distant bear traffic quiet.
  const last={villagerSquish:-1,villagerBoing:-1};
  function cue(name,f) {
    if (time-last[name]<.065) return;
    const dx=f.x-bull.root.position.x, dz=f.z-bull.root.position.z;
    const level=clamp((24-Math.hypot(dx,dz))/17,0,1);
    if (!level) return;
    const view=cam.matrixWorldInverse.elements;
    const pan=clamp((view[0]*dx+view[8]*dz)/12,-.75,.75);
    sfx[name](pan,level,1/f.scale);
    last[name]=time;
  }
  function update(dt) {
    time+=dt;
    const s=Math.sin(mine.h), c=Math.cos(mine.h);
    const tanks=[tankPose(bull.root.position,mine.h,s*mine.v+c*mine.slip,c*mine.v-s*mine.slip,1,2,3.2)];
    for (const e of enemies) if (e.st==='fly')
      tanks.push(tankPose(e.p,e.yaw,e.v.x,e.v.z,e.o.scale.x,1.65,2.2));
    workers.forEach((f,i)=>{
      if (!react(f,tanks,dt,cue)) {
        if ((f.think-=dt)<=0) { steer(f,workers,tanks,cover,nearby,field); f.think=.085; }
        if (f.alert) f.since+=dt;
        f.panic=damp(f.panic,f.threat,f.threat>f.panic ? 15 : 1.65,dt);
        const angle=f.heading-f.yaw, turn=Math.atan2(Math.sin(angle),Math.cos(angle));
        f.lean=damp(f.lean,clamp(turn,-1,1),7,dt);
        f.yaw+=turn*(1-Math.exp(-(8+7*f.panic)*dt));
        const glance=Math.atan2(Math.sin(f.look-f.yaw),Math.cos(f.look-f.yaw));
        const side=Math.abs(glance)>2.75 && f.gaze ? Math.sign(f.gaze) : Math.sign(glance);
        f.gaze=damp(f.gaze,side*Math.min(1.65,Math.abs(glance)),13,dt);
        const startled=f.since<.11+.035*(i%4);
        const target=startled ? 0 : f.target*Math.max(.5,Math.cos(turn*.65));
        f.speed=damp(f.speed,target,6+4*f.panic,dt);
        const step=f.speed*dt;
        f.x+=Math.sin(f.yaw)*step;
        f.z+=Math.cos(f.yaw)*step;
        f.phase=(f.phase+step*TAU/(2.52*f.scale))%TAU;
      }
      const soil=field.ground.height(f.x,f.z);
      f.y=field.ground.rice.submerged(f.x,f.z) ? Math.max(soil,-.14) : soil;
      rig.pose(f,i,time);
    });
    rig.commit();
  }
  update(0);
  mg.update(update);
  mg.offs.push(()=>{ group.visible=false; });
}
