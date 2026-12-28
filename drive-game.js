import { V, C, G, damp, rand, pick, clamp, shake, sfx } from './core.js';
import { nuggetModels } from './nuggets.js';
import { lanes, speeds, vehicle, simulate } from './drive-physics.js';
import { fleet, roadEffects } from './traffic.js';
import { highwaySound } from './audio.js';

const distance=1800;
const colors=[0xcd3021,0xe5e9eb,0x2679bf,0xff9b13,0x667082,0x1f8864,0x882345];

function pickups(scene,crust){
  const models=nuggetModels(scene,crust),position=V(),stash=[];
  let next=0;
  function add(x,z){
    if(stash.length<=33)for(let j=0;j<3;j++)stash.push({x,z:z+j*5,kind:next++%4});
  }
  function update(dt,hero,collect){
    models.begin();
    for(let j=stash.length-1;j>=0;j--){
      const p=stash[j],z=p.z-hero.z;
      position.set(p.x,.92+.12*Math.sin(4*G.time+p.z),z);
      if(Math.abs(z)<2.64&&Math.abs(p.x-hero.x)<1.48){
        models.burst(position,hero);collect();stash.splice(j,1);continue;
      }
      if(z<-8){stash.splice(j,1);continue;}
      models.place(p.kind,position,1.95*G.time+p.z*.71);
    }
    models.finish(dt,hero);
  }
  return {add,update,items:models.items};
}

function dashboard(mg){
  const el=mg.ui(`<style>
    #ui .drive-dials{position:absolute;inset:0;pointer-events:none;font:600 14px Arial,sans-serif;
      font-variant-numeric:tabular-nums;color:#f8fbff;text-shadow:0 1px 5px #000}
    .drive-dials section{position:absolute;bottom:max(21px,env(safe-area-inset-bottom));width:clamp(154px,19vw,254px);
      background:linear-gradient(90deg,#0b1420ef,#0b142098);padding:11px 14px;border-left:3px solid #ffcd54;transform:skew(-6deg)}
    .drive-dials section:first-of-type{left:2.2vw}
    .drive-dials section:last-of-type{right:2.2vw;border-color:#5ee7ff}
    .drive-dials b{font:clamp(17px,1.8vw,28px)/1 var(--disp);color:#ffcd54}
    .drive-dials section:last-of-type b{color:#fff}
    .drive-dials small{letter-spacing:.1em;font-size:10px}
    .drive-dials strong{float:right;color:#8cecff}
    .drive-dials i{display:block;margin-top:8px;height:4px;background:#ffffff38}
    .drive-dials em{display:block;height:100%;background:#ffce55;transform-origin:left}
    .drive-dials section:last-of-type em{background:#58ecff;box-shadow:0 0 9px #29e5ff}
    .drive-dials output{position:absolute;top:17%;left:50%;transform:translateX(-50%) skew(-6deg);
      font:clamp(16px,2.3vw,32px) var(--disp);color:#ffe080;text-align:center;text-shadow:0 2px 3px #240e00,0 0 12px #130e0b}

  </style>
  <section><small>TON 80 TAVERN</small> <strong></strong><i><em></em></i><br><b id="nn">0</b> nuggets</section>
  <section><small>BOOST</small> <strong></strong><i><em></em></i><br><b></b> mph</section>
  <output></output>`,'drive-dials combat');
  const [meters,charge]=el.querySelectorAll('strong'),[route,tank]=el.querySelectorAll('em');
  const [score,speed]=el.querySelectorAll('b'),message=el.querySelector('output');
  const set=(e,s)=>{if(e.textContent!==String(s))e.textContent=s;};
  let end=0;
  function notify(text){
    set(message,text);end=G.time+1;
  }
  function update(state){
    const {hero,nug,fuel,boost}=state;
    set(meters,Math.max(0,Math.ceil(distance-hero.z))+' m');
    set(score,nug);set(speed,Math.round(hero.v*2.23694));
    set(charge,boost?'ACTIVE':Math.round(100*fuel)+'%');
    route.style.transform='scaleX('+Math.min(1,hero.z/distance)+')';
    tank.style.transform='scaleX('+fuel+')';
    if(G.time>end)set(message,'');
  }
  return {update,notify};
}

// Build the pooled meshes while the road is still fading in. Their shaders
// and textures can then be warmed with the rest of the street before Go.
export function prepareDrive(scene,crust){
  return {models:fleet(scene),food:pickups(scene,crust),effects:roadEffects(scene)};
}

export function playDrive(scene,car,street,mg,done,seated,animateCabin,{models,food,effects}){
  const hero=vehicle(0,car.position.x,0,30),cars=[hero];
  const hud=dashboard(mg);
  const state=scene.userData.drive={hero,cars,nug:0,hits:0,fuel:.53,boost:false,near:0,cockpit:false};
  const motor=highwaySound();
  let push=0,kick=0,dive=0,lean=0;
  let lastMouse=G.mouse.nx,spawnAt=0,trailAt=0,lastHit=-1,lockout=false;
  const refill=k=>{state.fuel=Math.min(1,state.fuel+k);};
  function spawn(x,z){
    const v=vehicle(pick([1,2,3]),x,z,rand(15,24));
    v.model=models.borrow(v.kind,pick(colors));cars.push(v);
  }
  spawn(lanes[2],82);spawn(lanes[0],107);spawn(lanes[3],147);
  food.add(lanes[1],51);
  function impact(a,b,hit){
    if(hit.severity<2.2)return;
    const other=b||a;
    if(a.kind)a.model.dent(a,hit);
    if(b)b.model.dent(b,hit);
    effects.burst(hit,other.v,other.model?.paint.color.getHex()??0x305789);
    if(a!==hero)return;
    if(b&&!b.hit){
      b.hit=true;state.hits++;
      hud.notify(hit.severity>23?'BUILT IN SWEDEN':pick(['NOT A SCRATCH','FIVE STARS','SAFETY FIRST']));
    }
    if(G.time-lastHit<.23)return;
    lastHit=G.time;
    shake(Math.min(state.cockpit?.012:.074,.009+hit.severity*.0025));
    // World +X points left. Stereo pan is positive on the right.
    const pan=clamp((hero.x-hit.x)*.68,-.8,.8);
    const force=clamp(hit.severity/32,0,1);
    const slide=b?.slide?-.72*Math.sign(b.target):0;
    sfx.roadHit(force,pan,Math.abs(hit.nx)>.72,slide,state.cockpit);
    if(b&&hit.severity>11)sfx.horn(b.kind,slide||pan,force,state.cockpit);
  }
  function collect(){
    state.nug++;refill(.115);sfx.coin();
  }
  function controls(dt){
    const k=G.keys;
    const key=(k.has('ArrowLeft')||k.has('KeyA')?1:0)-(k.has('ArrowRight')||k.has('KeyD')?1:0);
    if(key||hero.steer){
      hero.steer=key;
      lastMouse=G.mouse.nx;
    }else if(Math.abs(G.mouse.nx-lastMouse)>.002){
      hero.steer=null;
      lastMouse=G.mouse.nx;hero.target=-lastMouse*7.6;
    }
    hero.target=clamp(hero.target,-6.78,6.78);
    const braking=k.has('KeyS')||k.has('ArrowDown');
    const hold=k.has('Space')||k.has('KeyW')||k.has('ArrowUp')||G.mouse.down;
    if(!hold||state.fuel>.28)lockout=false;
    const boost=hold&&!braking&&!lockout&&state.fuel>0;
    if(boost&&!state.boost){sfx.dash();kick=1;}
    state.boost=boost;
    if(boost){
      state.fuel=Math.max(0,state.fuel-dt*.36);
      if(!state.fuel)lockout=true;
    }
    simulate(cars,dt,boost,braking,impact);
    return braking;
  }
  function traffic(){
    if(hero.z>=spawnAt&&cars.length<17){
      const x=pick(lanes);
      if(!cars.some(v=>v.z>hero.z+145&&Math.abs(v.x-x)<2))
        spawn(x,hero.z+175);
      spawnAt=hero.z+rand(24,39);
    }
    if(hero.z>=trailAt){
      const lane=pick(lanes.filter(x=>!cars.some(v=>Math.abs(v.x-x)<1.9&&Math.abs(v.z-hero.z-71)<13)));
      if(lane!==undefined)food.add(lane,hero.z+126);
      trailAt=hero.z+rand(34,49);
    }
    for(let i=cars.length-1;i>0;i--){
      const v=cars[i],z=v.z-hero.z;
      if(!v.passed&&z<0){
        v.passed=true;
        const gap=Math.abs(v.x-hero.x)-v.w-hero.w;
        if(!v.hit&&gap>=0&&gap<.92){
          state.near++;refill(.21);hud.notify('CLOSE CALL  +21%');sfx.whoosh();
        }
      }
      if(z< -15||z>225){
        models.retire(v);cars.splice(i,1);continue;
      }
      models.position(v,hero);
    }
  }
  mg.listen(window,'keydown',e=>{
    if(e.code!=='KeyV'||e.repeat)return;
    state.cockpit=!state.cockpit;
    seated(state.cockpit);
    C.shake=0;
    C.pos.x=hero.x*.8;
  });
  C.fn=dt=>{
    const pace=clamp((hero.v-speeds.brake)/(speeds.boost-speeds.brake),0,1);
    push=damp(push,state.boost?1:0,state.boost?12:5,dt);
    dive=damp(dive,hero.brake,9,dt);
    kick=damp(kick,0,6.5,dt);
    // Follow the direction of travel. A lateral bump shouldn't make
    // the driver look sideways or throw the chase camera across a lane.
    lean=damp(lean,hero.yaw,13,dt);
    // In metres, tied to road travel so braking settles the suspension.
    const ripple=(Math.sin(hero.z*.89)+.46*Math.sin(hero.z*1.57))*(.004+.007*pace);
    if(state.cockpit){
      car.localToWorld(C.pos.set(.347-.34*hero.roll,1.466+.24*ripple,-.235-.022*push+.015*dive+hero.pitch*.91));
      C.look.set(hero.x+.34+lean*.95+hero.yaw*1.42,1.03+.06*push-.055*dive-hero.pitch*1.3,3.51);
      C.roll=car.rotation.z*.44;
      C.hand=.0015;
      C.fov=damp(C.fov,73+7*pace+6*push,14,dt);
      return;
    }
    // Move closer as the lens widens so the Volvo stays prominent.
    // A brief pull back on throttle gives way to the sustained run.
    C.pos.set(damp(C.pos.x,hero.x*.96-hero.yaw*.7,16,dt),
      3.01-.52*pace-.12*push+.075*dive+ripple+hero.pitch*1.4,
      -7.52+1.16*pace-.27*push-.39*kick+.21*dive+hero.pitch*5.1);
    C.look.set(hero.x*.96+lean*1.42+hero.yaw*1.38,1.01+.10*push-.12*dive,8);
    C.fov=damp(C.fov,50+14*pace+6*push+4*kick-2*dive,8,dt);
    C.roll=damp(C.roll,.033*lean+hero.roll*.38,12,dt);C.hand=.004;
  };
  mg.offs.push(()=>{
    for(const v of cars.slice(1))models.retire(v);
    food.items.visible=false;
    effects.hide();
    motor.stop();
    C.fn=null;
    car.rotation.set(0,0,0);car.steer(0);car.setBrake(0);car.roll(0);
    C.roll=0;
  });
  hud.update(state);
  mg.update(dt=>{
    const z=hero.z,braking=controls(dt);
    traffic();food.update(dt,hero,collect);effects.update(dt,cars,state.boost);
    street.advance(hero.z-z,hero.x,hero.yaw,hero.brake);
    motor.set(hero.v/speeds.boost,hero.slip,state.boost,braking,state.cockpit,
      hero.skid*3+Math.abs(hero.roll)*7,street.rail);
    car.position.x=hero.x;
    car.rotation.set(hero.pitch+.017*dive-.012*push,hero.yaw,clamp(hero.roll,-.058,.058),'YXZ');
    car.setBrake(hero.brake);
    car.steer(hero.wheel);car.roll((hero.z-z)/Math.cos(hero.yaw));
    if(state.cockpit){
      car.setRoute(hero.z,distance);
      animateCabin(dt,hero.v,hero.vx);
    }
    hud.update(state);
    if(hero.z>=distance){
      sfx.fanfare();done({nug:state.nug,hits:state.hits});
    }
  });
}
