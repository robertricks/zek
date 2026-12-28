// Road coordinates are metres, +X left, +Z forward. Positive yaw turns left.
// The arcade steering assist is separate from contact impulses.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(v,target,k,dt)=>target+(v-target)*Math.exp(-k*dt);
export const lanes=[-5.625,-1.875,1.875,5.625];
// Metres per second, shared with camera and sound.
export const speeds={brake:19,cruise:48.5,boost:64.5};
export const profiles=[
  {w:.97,l:2.48,mass:2180}, // XC90
  {w:.91,l:2.22,mass:1510},
  {w:.99,l:2.52,mass:2050},
  {w:.88,l:2.05,mass:1270}
];
export function vehicle(kind,x,z,v) {
  const {w,l,mass}=profiles[kind];
  return {kind,w,l,mass,invI:3/(mass*(w*w+l*l)),x,z,v,vx:0,yaw:0,omega:0,
    cruise:v,target:x,steer:null,input:0,wheel:0,roll:0,rollRate:0,pitch:0,pitchRate:0,
    alongside:null,scrape:0,slip:0,boxed:false,waiting:0,
    stun:0,slide:0,spin:null,brake:0,skid:0,impact:0,passed:false,hit:false};
}

function radius(a,x,z) {
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
  return a.w*Math.abs(c*x-s*z)+a.l*Math.abs(s*x+c*z);
}

// Separating axis test on both pairs of body axes. Use the midpoint of the
// overlapping tangent interval so off-centre hits transfer angular momentum.
export function contact(a,b,h=0) {
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(dz)>5.6||Math.abs(dx)>5.6)return;
  // A boosted corner hit can penetrate farther lengthwise in one tick
  // than its lateral overlap. Preserve the face crossed first, otherwise
  // the minimum-depth axis shoves the car sideways without an impact.
  const closing=a.v-b.v;
  const rear=h>0&&!a.kind&&closing>0&&dz>0&&dz+closing*h>=radius(a,0,1)+radius(b,0,1)
    &&Math.abs(dx+(a.vx-b.vx)*h)<a.w+b.w;
  let depth=Infinity,nx,nz;
  for(const car of [a,b]){
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
    for(let i=0;i<2;i++){
      const x=i?s:c,z=i?c:-s,proj=dx*x+dz*z;
      const overlap=radius(a,x,z)+radius(b,x,z)-Math.abs(proj);
      if(overlap<=0)return;
      if(overlap<depth&&(!rear||i===1)){
        depth=overlap;nx=proj<0?-x:x;nz=proj<0?-z:z;
      }
    }
  }
  const ta=radius(a,nz,-nx),tb=radius(b,nz,-nx),dt=dx*nz-dz*nx;
  const tangent=(Math.max(-ta,dt-tb)+Math.min(ta,dt+tb))*.5;
  const normal=radius(a,nx,nz)-depth*.5;
  const x=a.x+nx*normal+nz*tangent,z=a.z+nz*normal-nx*tangent;
  const ax=x-a.x,az=z-a.z,bx=x-b.x,bz=z-b.z;
  const ia=1/a.mass,ib=1/b.mass;
  function impulse(u,w,limit) {
    const ma=az*u-ax*w,mb=bz*u-bx*w;
    const closing=(a.vx-b.vx)*u+(a.v-b.v)*w+a.omega*ma-b.omega*mb;
    const inertia=ia+ib+ma*ma*a.invI+mb*mb*b.invI;
    const j=limit===undefined ? Math.max(0,closing)*1.16/inertia : clamp(closing/inertia,-limit,limit);
    a.vx-=j*ia*u; a.v-=j*ia*w; a.omega-=ma*j*a.invI;
    b.vx+=j*ib*u; b.v+=j*ib*w; b.omega+=mb*j*b.invI;
    return j;
  }
  const normalImpulse=impulse(nx,nz);
  impulse(nz,-nx,normalImpulse*.31);
  const correction=(depth+.0001)/(ia+ib);
  a.x-=nx*correction*ia; a.z-=nz*correction*ia;
  b.x+=nx*correction*ib; b.z+=nz*correction*ib;
  const severity=normalImpulse*(ia+ib);
  if(severity>1.1){
    for(const car of [a,b]){
      car.impact=Math.min(1,severity/22);
      if(severity>4){car.slide=0;car.spin=null;}
      car.stun=Math.max(car.stun,Math.min(car.kind?1.65:.075,severity*.057));
      car.skid=Math.max(car.skid,Math.min(car.kind?1.8:.32,severity*.065));
      if(car.kind)car.brake=1;
    }
    return {x,z,nx,nz,severity};
  }
}

function contain(car,onImpact) {
  const edge=7.96-radius(car,1,0),side=Math.sign(car.x);
  if(Math.abs(car.x)<=edge)return;
  car.x=side*edge;
  const speed=side*car.vx;
  if(speed<=0)return;
  car.vx*=-.32;
  car.omega*=.54;
  car.v=Math.max(0,car.v-speed*.23);
  if(speed>2.6){
    car.skid=.36;
    onImpact(car,null,{x:side*7.96,z:car.z,nx:side,nz:0,severity:speed});
  }
}

// Positive yaw points the nose toward +X. Choose the shoulder from
// the struck car's position, independent of which bumper corner was hit.
function evade(cars,hero,v,severity,rear,resume=false) {
  const side=Math.sign(v.x)||Math.sign(v.target)||1;
  // Leave enough longitudinal clearance when the rotating rear corner
  // must pass directly in front of the Volvo.
  const clearance=7+2*clamp(side*(hero.x-v.x),0,2);
  const launch=rear&&!resume?Math.max(v.v,hero.v+clearance):v.v,x=Math.abs(v.x);
  const shoulder=7.96-v.w-.16;
  let edge=shoulder;
  for(const other of cars){
    if(other===v||(other===hero&&rear))continue;
    const now=other.z-v.z,later=now+.52*(other.v-launch);
    if(now*later>0&&Math.min(Math.abs(now),Math.abs(later))>6.5)continue;
    const here=side*other.x,there=other===hero?here:side*other.target;
    if(Math.max(here,there)>x)
      edge=Math.min(edge,Math.min(here,there)-other.w-v.w-.95);
  }
  if(resume&&edge<=Math.abs(v.target)+.1)return;
  const travel=Math.max(0,edge-x);
  const strength=clamp(severity/32,.35,1);
  // Use both the normal impulse and the corner's angular kick. Reserve
  // a full diagonal of clearance and keep boxed cars on the short slide.
  const kick=severity+Math.min(7,Math.abs(v.omega)*1.4);
  const spin=rear&&!resume&&edge===shoulder&&travel>4&&kick>37;
  v.target=v.x+side*travel;
  v.slide=.84;v.stun=0;v.skid=Math.max(v.skid,.88);
  if(spin){
    const duration=clamp(1.11-(kick-37)*.009+.00012*(v.mass-1510),.89,1.17);
    v.spin={duration,elapsed:0,start:side*v.yaw};
    v.slide=duration+.48;
    v.skid=Math.max(v.skid,duration+.16);
  }
  v.vx=side*(7+5.5*strength)*Math.min(1,travel/2);
  v.omega=side*(2.6+3.2*strength)*Math.min(1,travel/1.75);
  v.v=launch;
  v.boxed=rear&&travel<2.8;
  // If a car occupies the shoulder, resume turning out once it clears.
  v.waiting=edge<shoulder?severity:0;
}

function spinOut(car,hero,h){
  const turn=car.spin,side=Math.sign(car.target);
  const t0=turn.elapsed/turn.duration;
  turn.elapsed=Math.min(turn.duration,turn.elapsed+h);
  const t=turn.elapsed/turn.duration;
  // Integrate a single outward revolution, easing as the tyres regain
  // grip. Use the angular increment so the +/-pi wrap never flips torque.
  const phase=u=>u*(1+u-u*u);
  car.omega=side*(2*Math.PI-turn.start)*(phase(t)-phase(t0))/h;
  const diagonal=Math.hypot(car.l,car.w);
  const edge=7.96-diagonal-.1;
  const room=edge-side*car.x;
  car.vx=side*Math.min(11.5,Math.max(0,room*12));
  // Carry the car ahead until its rear corner has cleared the Volvo.
  car.v=approach(car.v,car.cruise,t<.57?.35:1.28,h);
  const gap=car.z-(hero.z-hero.v*h);
  if(gap>0&&Math.abs(car.x-hero.x)<diagonal+hero.w+.12)
    car.v=Math.max(car.v,hero.v+5*(diagonal+hero.l+.28-gap));
  car.slide-=h;
}

function slideOut(car,h){
  const side=Math.sign(car.target),room=Math.max(0,(car.target-car.x)*side);
  car.slide=Math.max(0,car.slide-h);
  car.v=approach(car.v,car.cruise,.97,h);
  // Aim into the skid, then straighten as the rear catches up. Reserve
  // space for the front bumper so it keeps moving out as yaw unwinds.
  const speed=clamp(approach(side*car.vx,11.5,13,h),0,8*room);
  car.vx=side*speed;
  const heading=1.28*Math.atan2(speed,car.v);
  const yaw=side*car.yaw, rate=side*car.omega;
  const next=rate+(150*(heading-yaw)-18*rate)*h;
  // Straighten just before the centre reaches its final position.
  const limit=Math.asin(clamp(.75*(room-speed*h-.035)/car.l,0,.46));
  const angle=clamp(yaw+next*h,0,limit);
  car.omega=side*(angle-yaw)/h;
  if(!car.slide)car.vx=car.omega=0;
}

function steerVolvo(car,h){
  // A short tap trims the line. Build full lock over the first tenth
  // of a second, but let countersteering bite immediately.
  const keys=car.steer!==null;
  if(!keys||!car.steer)car.input=0;
  else{
    if(car.input*car.steer<=0)car.input=car.steer*.36;
    car.input=clamp(car.input+car.steer*h*6.4,-1,1);
  }
  const limit=14.35-.025*Math.max(0,car.v-speeds.cruise);
  const request=keys?car.input*limit:clamp((car.target-car.x)*7,-limit,limit);
  // Don't drive the tyre straight back into the same door. Give back
  // lock as soon as the panels clear, or immediately when steering away.
  let demand=request;
  if(car.alongside){
    const b=car.alongside,side=Math.sign(b.x-car.x);
    const gap=Math.abs(b.x-car.x)-radius(car,1,0)-radius(b,1,0);
    car.scrape-=h;
    if(car.scrape<=0||Math.abs(b.z-car.z)>radius(car,0,1)+radius(b,0,1)||gap>.7)
      car.alongside=null;
    else if(request*side>0)demand=side*Math.min(Math.abs(request),Math.max(0,gap-.12)*10);
  }
  const lateral=clamp(demand,Math.min(0,(-6.78-car.x)*8),Math.max(0,(6.78-car.x)*8));
  const prev=car.vx;
  // Steer toward a heading with a critically damped yaw response. A key
  // reversal loads the opposite front tyre faster than a fresh turn.
  const heading=clamp(Math.atan2(lateral,car.v),-.4,.4);
  const turnIn=keys&&car.steer&&lateral===request&&lateral*car.vx>=0;
  const k=turnIn?23:28;
  const error=car.yaw-heading, spring=car.omega+k*error, decay=Math.exp(-k*h);
  car.omega=(car.omega-k*spring*h)*decay;
  car.yaw=heading+(error+spring*h)*decay;
  // The XC90's axles are 1.47 m either side of the origin. Roll the
  // rear axle along its heading and derive the centre's velocity from
  // the rotation about it. Only an impact adds independent sideslip.
  const c=Math.cos(car.yaw), halfBase=1.47;
  // While braking, don't let the return stroke pull the centre back
  // across the line when the player has released the controls.
  if(!lateral&&car.yaw*car.omega<0&&Math.abs(halfBase*car.omega)>Math.abs(car.v*Math.sin(car.yaw)))
    car.omega=-car.v*Math.sin(car.yaw)/halfBase;
  car.slip=approach(car.slip,0,car.stun?12:22,h);
  car.vx=(car.v*Math.sin(car.yaw)+halfBase*car.omega)/c+car.slip;
  const lock=Math.atan2(2*halfBase*car.omega,Math.max(16,car.v/c));
  car.wheel=approach(car.wheel,clamp(lock,-.18,.18),32,h);
  // Sprung weight transfer follows acceleration, including the return
  // stroke when the driver releases or reverses the steering.
  const lean=clamp((car.vx-prev)/h*.00072,-.079,.079);
  car.rollRate+=((lean-car.roll)*255-20*car.rollRate)*h;
  car.roll+=car.rollRate*h;
  car.pitchRate+=(-340*car.pitch-15*car.pitchRate)*h;
  car.pitch+=car.pitchRate*h;
}

export function simulate(cars,dt,boost,braking,onImpact) {
  // Cap relative travel per step even during boost or dropped frames.
  const steps=Math.max(1,Math.ceil(dt*120)), h=dt/steps;
  for(let step=0;step<steps;step++){
    for(const car of cars){
      const hero=!car.kind;
      car.stun=Math.max(0,car.stun-h);
      car.skid=Math.max(0,car.skid-h);
      car.impact=approach(car.impact,0,6,h);
      car.brake=approach(car.brake,0,4,h);
      if(hero){
        const want=braking?speeds.brake:boost?speeds.boost:speeds.cruise;
        car.v=approach(car.v,want,braking?2.5:boost?2.45:1.05,h);
        if(braking)car.brake=1;
        steerVolvo(car,h);
      }else if(car.spin){
        spinOut(car,cars[0],h);
      }else if(car.slide>0){
        if(car.waiting&&car.slide<.6)evade(cars,cars[0],car,car.waiting,car.boxed,true);
        slideOut(car,h);
      }else if(!car.stun){
        let speed=car.cruise;
        for(const front of cars){
          if(front===car||front.z<=car.z||front.z-car.z>23||Math.abs(front.x-car.x)>2)continue;
          speed=Math.min(speed,Math.max(0,front.v+(front.z-car.z-11)*1.6));
        }
        if(speed<car.v-1)car.brake=1;
        car.v=approach(car.v,speed,speed<car.v?2.6:.46,h);
        car.vx=approach(car.vx,clamp((car.target-car.x)*1.45,-4,4),2.6,h);
        car.omega=approach(car.omega,0,5,h);
        car.yaw=approach(car.yaw,Math.atan2(car.vx,Math.max(14,car.v)),3.5,h);
      }else{
        car.vx=approach(car.vx,0,1.48,h);
        car.v=approach(car.v,0,.12+.47*Math.abs(Math.sin(car.yaw)),h);
        car.omega=approach(car.omega,0,1.18,h);
      }
      if(car.boxed){
        // With less than a car width available, carry the hit forward
        // until the bumpers clear. Never pull the Volvo off its line.
        const player=cars[0],gap=car.z-(player.z-player.v*h)-car.l-player.l;
        if(gap>2||gap<-.5||Math.abs(car.x-player.x)>car.w+player.w+.2)
          car.boxed=false;
        else car.v=Math.max(car.v,player.v+(.75-gap)*4);
      }
      car.x+=car.vx*h;car.z+=car.v*h;
      if(!hero){
        if(!car.spin)car.omega=clamp(car.omega,-6,6);
        car.yaw+=car.omega*h;
        car.yaw=Math.atan2(Math.sin(car.yaw),Math.cos(car.yaw));
        if(car.spin&&car.spin.elapsed>=car.spin.duration){
          car.spin=null;
          car.omega=0;
        }
      }
    }
    for(let i=0;i<cars.length;i++){
      const a=cars[i];
      for(let j=i+1;j<cars.length;j++){
        const b=cars[j],before=a.v,sideSpeed=a.vx,turn=a.omega,hit=contact(a,b,h);
        if(hit){
          if(!a.kind&&Math.abs(hit.nx)>.72){
            const side=Math.sign(hit.nx);
            a.alongside=b;a.scrape=.32;
            // Release the loaded front tyre instead of grinding along
            // the other door. Preserve the relative separation impulse.
            const relief=clamp(side*a.vx+hit.severity*.24,0,hit.severity*1.75);
            a.vx-=side*relief;
          }
          if(!a.kind&&b.z>a.z){
            // The contact solver conserves momentum. Apply arcade drive
            // assist separately, carrying both cars forward together to
            // preserve their separation speed and avoid repeated impacts.
            if(!braking&&a.v<before){
              const carry=(before-a.v)*(boost?.78:.69);
              a.v+=carry;b.v+=carry;
            }
          }
          if(!a.kind&&hit.severity>2.2&&!b.slide)
            evade(cars,a,b,hit.severity,hit.nz>.72&&b.z>a.z&&before>a.v);
          if(!a.kind){
            const offset=clamp((hit.x-a.x)/a.w,-1,1);
            const load=clamp(hit.severity/30,0,1);
            a.pitchRate=clamp(a.pitchRate+hit.nz*load*1.16,-1.4,1.4);
            a.rollRate=clamp(a.rollRate-offset*Math.min(1,hit.severity*.09),-1.5,1.5);
          }
          onImpact(a,b,hit);
        }
        if(!a.kind){
          a.slip=clamp(a.slip+a.vx-sideSpeed,-7,7);
          a.omega=turn+clamp(a.omega-turn,-1.3,1.3);
        }
      }
      contain(a,onImpact);
    }
  }
}
