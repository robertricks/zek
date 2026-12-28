// node tools/check-drive.mjs [http://127.0.0.1:8767/] after node tools/serve.cjs
// The optional browser check follows the real chapter, keyboard and mouse path.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { vehicle, contact, simulate, lanes, speeds } from '../drive-physics.js';
import { DriveBudget } from '../drive-budget.js';

{
  const budget=new DriveBudget();
  const sample=(fps,n)=>{for(let i=0;i<n;i++)budget.sample(1/fps);};
  const start=budget.pixels;
  sample(60,119);budget.sample(.082);budget.sample(3);
  assert.equal(budget.pixels,start,'one hitch or a background tab should not change detail');
  sample(55,4);
  assert.ok(budget.pixels<start,'sustained misses must reduce load within four frames');
  sample(30,120);
  assert.equal(budget.pixels,960*540,'stay at minimum load when the device is struggling');
  sample(60,600);
  assert.equal(budget.pixels,960*540,'avoid bouncing up at the vsync limit');
  sample(100,640);
  assert.equal(budget.pixels,1120*630,'recover one tier with sustained headroom');
  assert.equal(new DriveBudget().pixels,start,'reset on chapter restart');
  const views=new DriveBudget();
  for(let i=0;i<730;i++)views.sample(.008);
  views.changeView();
  for(let i=0;i<100;i++)views.sample(.008);
  assert.equal(views.pixels,start,'do not upscale based on the previous camera');
  for(let i=0;i<700;i++)views.sample(.008);
  assert.equal(views.pixels,1920*1080,'restore full resolution on a fast device');
}

const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} != ${y}`);
for(const side of [-1,1]){
  const a=vehicle(0,0,0,44), b=vehicle(1,side*.82,4.6,16);
  const momentum=a.v*a.mass+b.v*b.mass;
  const impact=contact(a,b);
  assert.ok(impact.severity>15);
  assert.ok(b.v>16&&a.v<44);
  assert.ok(Math.abs(b.omega)>.1);
  close(a.v*a.mass+b.v*b.mass,momentum);
  close(a.vx*a.mass+b.vx*b.mass,0);
  assert.equal(contact(a,b),undefined);
  const c=vehicle(2,side*1.9,0,44),d=vehicle(0,0,0,44);
  d.vx=side*9;
  const swipe=contact(d,c);
  close(swipe.nx,side);
  assert.ok(c.vx*side>0);
}
const angled=vehicle(0,0,0,44);
const near=vehicle(3,2.12,1.77,20);
assert.equal(contact(angled,near),undefined);
angled.yaw=.29;angled.vx=10;
assert.ok(contact(angled,near),'Rotating a front corner into an adjacent car should register');

function rearHit(hz){
  const hero=vehicle(0,lanes[1],0,60),sedan=vehicle(1,hero.x,11,15);
  let hit=0;
  for(let i=0;i<hz*4;i++)simulate([hero,sedan],1/hz,true,false,(_,__,h)=>{hit=Math.max(hit,h.severity);});
  assert.ok(hit>40,'Fast boost collision missed');
  assert.ok(hero.z>sedan.z+5,'Centred rear hit trapped the player');
  return hero.z;
}
close(rearHit(20),rearHit(60));
// Accelerating during an oblique impact used to trap the outside corner
// of the Volvo for a second hit as the other car finished spinning.
for(const side of [-1,1])for(const kind of [1,2,3]){
  const x=side*1.875,hero=vehicle(0,x+side*.65,0,48),other=vehicle(kind,x,0,14);
  other.z=hero.l+other.l+.01;
  let hits=0;
  for(let i=0;i<120;i++){
    simulate([hero,other],1/60,true,false,()=>hits++);
    if(i===10)assert.ok(other.spin,'A hard accelerating hit should spin the car');
  }
  assert.equal(hits,1);
  assert.ok(!other.spin&&side*other.x>6.7&&hero.z>other.z);
}
// Track both bumpers through an outward turn, including near misses
// where only the last few centimetres of the bumper overlap.
for(const hz of [20,60,120])for(const kind of [1,2,3])for(const boost of [false,true]){
  for(const x of lanes)for(const offset of [-1.8,-.65,0,.65,1.8]){
    if(Math.abs(x+offset)>6.78)continue;
    const start=boost?speeds.boost:speeds.cruise;
    const hero=vehicle(0,x+offset,0,start),other=vehicle(kind,x,0,15);
    other.z=hero.l+other.l+.01;
    const side=Math.sign(x),outer=Math.abs(x)>3.75;
    let hits=0,dive=0,rebound=0,lastNose=0,lastCentre=0;
    let spinning=false,lastYaw=0,rotation=0;
    for(let i=1;i<=(spinning?2:1)*hz;i++){
      simulate([hero,other],1/hz,boost,false,()=>hits++);
      spinning||=!!other.spin;
      const turn=other.yaw-lastYaw;
      rotation+=side*Math.atan2(Math.sin(turn),Math.cos(turn));
      lastYaw=other.yaw;
      dive=Math.max(dive,hero.pitch);
      rebound=Math.min(rebound,hero.pitch);
      assert.ok(hero.v>start*(boost?.89:.86),'Rear impact killed forward speed');
      const centre=side*(other.x-x),lead=side*other.l*Math.sin(other.yaw);
      const nose=centre+lead,tail=centre-lead;
      assert.ok(centre>=lastCentre-1e-5,'Moved back toward the centre');
      if(!spinning)assert.ok(lead>=-1e-6&&nose>=lastNose-1e-5,'Fishtail turned back toward the centre');
      else{
        const reach=other.w*Math.abs(Math.cos(other.yaw))+Math.abs(lead);
        assert.ok(Math.abs(other.x)+reach<7.96,'Spinning car clipped the barrier');
        assert.ok(rotation>=0&&rotation<2*Math.PI+.35,'Spun in the wrong direction or kept spinning');
      }
      lastNose=nose;lastCentre=centre;
      if(i===hz/10)assert.ok(centre>(outer?.38:.9)&&nose-tail>(outer?.45:.8),
        'Front bumper should swing toward the shoulder first');
      if(i===hz*.3)assert.ok(centre>(outer?.8:2.9),'Insufficient outward travel');
    }
    if(outer)assert.ok(!spinning,'No room to spin in the outside lane');
    else if(boost)assert.ok(spinning,'High momentum hit failed to start a spin');
    if(spinning)assert.ok(Math.abs(rotation-2*Math.PI)<.05&&!other.spin,'Failed to complete a full spin');
    assert.ok(Math.abs(other.yaw)<.05&&Math.abs(other.x-other.target)<.12&&side*other.x>6.7);
    assert.ok(dive>.025&&rebound<-.003&&Math.abs(hero.pitch)<.001,'Suspension failed to settle');
    assert.equal(hits,1,'Repeat contact on a single rear strike');
  }
}
for(const side of [-1,1])for(const ahead of [0,13]){
  const hero=vehicle(0,side*1.875,0,speeds.cruise),other=vehicle(1,hero.x,4.71,15);
  const cars=[hero,other,vehicle(2,side*5.625,other.z+ahead,20)];
  let hits=0;
  for(let i=0;i<60;i++){
    simulate(cars,1/60,false,false,()=>hits++);
    assert.ok(side*other.x>=1.875&&side*other.yaw>=-1e-6&&!other.spin);
    if(Math.abs(other.z-cars[2].z)<6)assert.ok(side*other.x<3.1,'Swing into an occupied lane');
  }
  assert.equal(hits,1);
  assert.ok(side*other.x>5.5,'Should continue outward once the lane clears');
}
// Sideswipes from the shoulder must wait for the Volvo to clear.
for(const side of [-1,1])for(const approach of [-1,1]){
  const suv=vehicle(2,side*1.875,4,22);
  const hero=vehicle(0,suv.x+side*approach*2.3,0,speeds.cruise);
  let hits=0;
  for(let i=0;i<120;i++){
    hero.steer=i<22?-side*approach:0;
    simulate([hero,suv],1/120,false,false,()=>hits++);
    assert.ok(suv.yaw*side>=-1e-6,'Sideswipe pointed the nose toward traffic');
    if(i===23&&approach>0)assert.ok(suv.waiting&&side*suv.x<2);
  }
  assert.equal(hits,1);
  assert.ok(side*suv.x>6.5,'Sideswipe failed to carry the car out to the shoulder');
}
for(const side of [-1,1]){
  const car=vehicle(0,0,0,30);
  const run=n=>{for(let i=0;i<n;i++)simulate([car],1/60,false,false,()=>assert.fail('Steered into rail'));};
  car.steer=side;run(18);
  const release=car.x;
  car.steer=0;run(30);
  assert.ok(Math.abs(car.x-release)<.6&&Math.abs(car.x-side*3.75)<.25);
  car.steer=-side;run(120);
  assert.ok(-side*car.x>6.5&&car.v>47&&car.v<49&&Math.abs(car.z-119.2)<.3,'Unexpected cruise pace');
  car.steer=0;
  const start=car.z;
  for(let i=0;i<120;i++)simulate([car],1/60,true,false,()=>{});
  assert.ok(car.v>64&&car.v<65&&Math.abs(car.z-start-122.2)<.3,'Unexpected boost pace');
}
for(const hz of [20,60,120])for(const side of [-1,1]){
  const driver=()=>vehicle(0,0,0,speeds.cruise);
  const run=(car,steer,time)=>{
    car.steer=steer;
    for(let i=0;i<Math.round(time*hz);i++)simulate([car],1/hz,false,false,()=>assert.fail('Rail contact'));
  };
  const tap=driver();
  run(tap,side,.05);run(tap,0,.4);
  assert.ok(side*tap.x>.24&&side*tap.x<.38,'Fine steering tap too weak or too sharp');
  const dodge=driver();
  for(let i=0;i<Math.round(hz*.3);i++){
    run(dodge,side,1/hz);
    // Velocity normal to the rear tyre, including chassis rotation.
    const slip=dodge.vx*Math.cos(dodge.yaw)-dodge.v*Math.sin(dodge.yaw)-1.47*dodge.omega;
    assert.ok(Math.abs(slip)<.01,'Rear axle sliding sideways during steering');
  }
  assert.ok(side*dodge.yaw>.25&&Math.abs(dodge.wheel)<.02,'Front wheels should unwind on the new heading');
  run(dodge,-side,.05);
  assert.ok(side*dodge.vx<0,'Direction change too slow');
  run(dodge,-side,.25);run(dodge,0,.4);
  assert.ok(Math.abs(dodge.x)<.12&&Math.abs(dodge.roll)<.003,'Dodge should settle back on line');
  const pointer=driver();
  pointer.target=side*3.75;
  for(let i=0;i<hz;i++){
    run(pointer,null,1/hz);
    assert.ok(side*pointer.x<3.76,'Mouse steering overshot');
  }
  assert.ok(Math.abs(pointer.x-pointer.target)<.01);
  const hero=driver(),suv=vehicle(2,side*2.3,5,22);
  hero.steer=side;
  let hits=0;
  for(let i=0;i<hz*.25;i++)simulate([hero,suv],1/hz,false,false,()=>hits++);
  assert.equal(hits,1,'Repeated impacts during a single sideswipe');
  assert.ok(hero.v>47&&side*suv.x>2.5);
  hero.steer=-side;
  simulate([hero,suv],.05,false,false,()=>{});
  assert.ok(side*hero.vx<0,'Scrape prevented steering away');
}
const player=vehicle(0,6.7,0,38);
player.target=9;
for(let i=0;i<50;i++)simulate([player],.05,false,true,()=>{});
assert.ok(player.x<=7.96-player.w&&player.v<21);
console.log('Contact, momentum, steering bounds, braking and boost checks passed');

if(process.argv[2]){
  const {chromium}=createRequire(import.meta.url)('playwright');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL});
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    const errors=[];
    const textures=new Set();
    page.on('response',res=>{
      const file=new URL(res.url()).pathname;
      if(!file.startsWith('/freeway-assets/'))return;
      if(res.ok())textures.add(file);
      else errors.push(file+' returned '+res.status());
    });
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());});
    await page.goto(new URL('?scene=12',process.argv[2]).href);
    await page.waitForFunction(()=>!document.querySelector('#boot')||document.querySelector('#boot.ready'));
    if(await page.locator('#boot.ready').count())await page.click('#boot');
    await page.waitForFunction(()=>{
      if(!window.__G?.scene)return false;
      window.__G.manual=true;return true;
    });
    await page.evaluate(async()=>{
      const {G,step,draw,renderer}=await import('./core.js');
      const rail=window.railTrace={visible:false,approaches:0,passes:0,last:Infinity};
      window.framesOfDrive=async(n,stop)=>{
        for(let i=0;i<n&&!stop?.();i++){
          step(1/60);
          await Promise.resolve();
          if(G.scene.userData.drive){
            rail.root??=G.scene.getObjectByName('River line viaduct').parent;
            const {visible,position}=rail.root;
            if(visible&&!rail.visible)rail.approaches++;
            if(visible&&rail.last>0&&position.z<=0)rail.passes++;
            rail.visible=visible;
            rail.last=position.z;
          }
        }
        draw();
        if(renderer.getContext().getError())throw Error('GL error during drive');
      };
      await window.framesOfDrive(2700,()=>!!document.querySelector('.ready'));
    });
    await page.getByRole('button',{name:'Go',exact:true}).click();
    const run=n=>page.evaluate(n=>window.framesOfDrive(n),n);
    const checkStance=braking=>page.evaluate(braking=>{
      const car=window.__G.scene.children.find(o=>o.grips&&o.cabin);
      if(!car||car.wheels.length!==4)throw Error('Missing Volvo wheel assemblies');
      const hull=car.getObjectByName('XC90 shadow hull');
      if(!hull?.castShadow||hull.material.colorWrite||hull.material.depthWrite||hull.geometry.index.count>18000)
        throw Error('Expected a separate low-detail Volvo shadow hull');
      const trim=new Set();
      car.cabin.traverse(o=>{if(o.material?.name)trim.add(o.material.name);});
      if(!trim.has('Padded dash')||!trim.has('Open pore ash'))throw Error('Cabin finishes missing');
      for(const wheel of car.wheels){
        let disc=false,caliper=false;
        const seated=window.__G.scene.userData.drive.cockpit;
        if(car.cabin.visible!==seated)throw Error('Cabin visibility does not match camera');
        wheel.parent.traverse(o=>{
          if(o.isMesh&&o.visible!==(o.castShadow||!seated))throw Error('Wheel detail did not follow camera');
        });
        wheel.traverse(o=>{if(o.material?.name==='Swept brake track')disc=true;});
        wheel.parent.traverse(o=>{
          if(o.material?.name==='Caliper hardware'&&o.parent===wheel.parent)caliper=true;
        });
        if(!disc||!caliper)throw Error('Expected rotating brake track and fixed caliper on every wheel');
        const casters=[];
        wheel.parent.traverse(o=>{if(o.isMesh&&o.castShadow)casters.push(o);});
        if(casters.length!==1||!casters[0].material.bumpMap)throw Error('Expected only the tyre to cast a wheel shadow');
        const hub=wheel.parent.matrixWorld.elements;
        if(Math.abs(hub[13]-car.position.y-.385)>1e-5||Math.abs(hub[5]-1)>1e-5)
          throw Error('Wheel moved off the road during body roll or pitch');
      }
      if(Math.abs(car.groundShadow.matrixWorld.elements[9]-1)>1e-5)
        throw Error('Contact shadow tilted with body');
      if((car.stopLamp.emissiveIntensity>1)!==braking)throw Error('High stop light disagrees with brake');
    },braking);
    const state=()=>page.evaluate(()=>{
      const {hero,nug,fuel,boost,hits,cockpit,near}=window.__G.scene.userData.drive;
      return {x:hero.x,v:hero.v,nug,fuel,boost,hits,cockpit,near};
    });
    // Check both levels of detail as we approach the first row at 51 m,
    // then sample the overlapping bursts just after the last pickup.
    const travelTo=z=>page.evaluate(z=>window.framesOfDrive(180,()=>window.__G.scene.userData.drive.hero.z>=z),z);
    const crossing=()=>page.evaluate(()=>{
      const {time,scene}=window.__G;
      const train=scene.getObjectByName('River line train');
      const bridge=scene.getObjectByName('River line viaduct');
      const shell=scene.getObjectByName('River line carriages');
      if(!train||!bridge||shell?.parent!==train.parent||!shell?.material.map.image.width)
        throw Error('Missing railway, train or carriage glazing');
      const [x,,z]=train.matrixWorld.elements.slice(12);
      if(z!==bridge.matrixWorld.elements[14]||!Number.isFinite(x+z))
        throw Error('Train left the tracks');
      return {time,x,z,visible:bridge.parent.visible,hero:scene.userData.drive.hero.z};
    });
    await travelTo(38);
    const opening=await crossing();
    const crossingAt=opening.z+opening.hero;
    assert.ok(!opening.visible&&Math.abs(crossingAt-900)<30,'Expected one railway near mid-drive, hidden at the start');
    assert.deepEqual(errors,[]);
    await page.waitForFunction(()=>window.__G.scene.getObjectByName('Road nuggets')
      ?.children[0].material.map?.image?.width>0);
    const pickups=await page.evaluate(()=>{
      const group=window.__G.scene.getObjectByName('Road nuggets');
      const batches=group.children.filter(m=>m.geometry.hasAttribute('projection')&&m.name!=='Breading flakes');
      return {
        active:batches.reduce((sum,m)=>sum+m.count,0),
        close:batches.some(m=>m.count&&m.geometry.index.count>9000),
        far:batches.some(m=>m.count&&m.geometry.index.count<3000),
        valid:batches.length===8&&batches.every(m=>{
          const {position,rest,normal,exposure}=m.geometry.attributes;
          return m.castShadow&&m.receiveShadow&&rest?.count===position.count
            &&exposure?.count===position.count&&exposure.array.every(v=>v>0&&v<=1)
            &&exposure.array.some(v=>v<.99)
            &&[position,normal,rest].every(a=>a.array.every(Number.isFinite));
        })
      };
    });
    assert.ok(pickups.active>=3&&pickups.close&&pickups.far&&pickups.valid,'Nugget mapping, occlusion, shadows or detail switch failed');
    const crumbs=()=>page.evaluate(()=>{
      const group=window.__G.scene.getObjectByName('Road nuggets');
      const flakes=group.getObjectByName('Breading flakes'),dust=group.getObjectByName('Breading dust');
      const xs=[],ys=[];
      for(let i=0;i<flakes.count;i++){
        xs.push(flakes.instanceMatrix.array[i*16+12]);
        ys.push(flakes.instanceMatrix.array[i*16+13]);
      }
      return {
        flakes:flakes.count,dust:dust.count,
        spread:Math.max(...xs)-Math.min(...xs),
        height:Math.max(...ys),floor:Math.min(...ys),
        valid:[flakes,dust].every(m=>m.count<=m.instanceMatrix.count
          &&m.instanceMatrix.array.every(Number.isFinite)&&m.instanceColor.array.every(Number.isFinite))
      };
    });
    assert.equal((await crumbs()).flakes,0);
    await travelTo(64);
    assert.ok((await state()).nug>=3);
    const burst=await crumbs();
    assert.ok(burst.valid&&burst.flakes>72&&burst.dust>0&&burst.spread>3
      &&burst.height>1.85&&burst.floor>=.01,'Collection should scatter overlapping bursts above and around the car');
    await page.keyboard.press('v');
    await page.keyboard.down('a');
    await run(15);
    await page.keyboard.up('a');
    const inside=await state();
    assert.ok(inside.cockpit&&inside.x>-1.4);
    await checkStance(false);
    await page.evaluate(async()=>{
      const {G,renderer,draw}=await import('./core.js');
      const {driveBudget,sun}=G.scene.userData;
      const gl=renderer.getContext(),width=gl.drawingBufferWidth;
      for(let i=0;i<20;i++)driveBudget.sample(.03);
      draw();
      if(gl.drawingBufferWidth!==960||sun.shadow.autoUpdate||gl.getError())
        throw Error('Freeway did not shed rendering work under sustained load');
      for(let i=0;i<1900;i++)driveBudget.sample(.01);
      draw();
      if(gl.drawingBufferWidth!==width||!sun.shadow.autoUpdate||gl.getError())
        throw Error('Freeway did not restore detail with headroom');
    });
    await page.evaluate(()=>{
      const car=window.__G.scene.children.find(o=>o.grips&&o.cabin);
      for(const side of ['L','R']){
        const hand=car.getObjectByName('Steering hand '+side);
        if(!hand||hand.matrixWorld.elements.some((x,i)=>Math.abs(x-car.grips[side].matrixWorld.elements[i])>1e-5))
          throw Error('Uncoupled grip '+side);
      }
    });
    await page.keyboard.press('v');
    await page.keyboard.down('Space');
    await run(23);
    await page.keyboard.up('Space');
    const boost=await state();
    assert.ok(!boost.cockpit&&boost.boost&&boost.v>inside.v&&boost.fuel<inside.fuel);
    await page.evaluate(()=>window.framesOfDrive(140,()=>window.__G.scene.userData.drive.hits>0));
    assert.ok((await state()).hits>0);
    await page.mouse.move(1550,520);
    await page.keyboard.down('s');
    await run(70);
    await page.keyboard.up('s');
    const slowed=await state();
    assert.ok(slowed.x<0&&slowed.v<27);
    await checkStance(true);
    await page.evaluate(z=>window.framesOfDrive(3000,()=>window.__G.scene.userData.drive.hero.z>=z),crossingAt-90);
    const approach=await crossing();
    assert.ok(approach.visible&&approach.z>60&&approach.z<110&&Math.abs(approach.x)<59,
      'A train should be entering the span near the midpoint');
    close(opening.z-approach.z,approach.hero-opening.hero);
    await travelTo(crossingAt-50);
    const passing=await crossing();
    close(passing.x-approach.x,15*(passing.time-approach.time));
    close(approach.z-passing.z,passing.hero-approach.hero);
    assert.ok(Math.abs(passing.x)<49,'Train missed the player at the crossing');
    await page.evaluate(()=>window.framesOfDrive(5400,()=>!window.__G.mgDone));
    assert.deepEqual(await page.evaluate(()=>{
      const {approaches,passes,visible}=window.railTrace;
      return {approaches,passes,visible};
    }),{approaches:1,passes:1,visible:false},'Expected just one crossing on the full route');
    await run(8);
    const end=await page.evaluate(()=>({stats:window.__G.stats.drive,hud:!!document.querySelector('.drive-dials')}));
    assert.equal(await page.evaluate(()=>window.__G.scene.getObjectByName('Road nuggets').visible),false);
    assert.match(end.stats,/^\d+ road nuggets$/);
    assert.equal(end.hud,false);
    assert.ok(textures.size>=6,'Missing road, grass or nugget textures');
    await page.evaluate(async()=>{
      const {fleet,roadEffects}=await import('./traffic.js');
      const {vehicle}=await import('./drive-physics.js');
      const {THREE}=await import('./core.js');
      const models=fleet(new THREE.Scene());
      const hero=vehicle(0,0,0,44);
      for(let kind=1;kind<=3;kind++){
        const v=vehicle(kind,0,90,22),model=v.model=models.borrow(kind,0x124479);
        const other=models.borrow(kind,0x902233);
        const skin=m=>m.body.children.find(o=>o.material===m.paint).geometry;
        const original=skin(other);
        if(skin(model)!==original)throw Error('Traffic duplicated undamaged geometry');
        models.position(v,hero);
        if(model.body.visible)throw Error('Distant car still drawing its detailed body');
        const angle=model.axles[0].rotation.x;
        v.z=12;models.position(v,hero);
        if(!model.body.visible||angle===model.axles[0].rotation.x)throw Error('Missing body or stationary wheels');
        v.brake=1;v.yaw=.48;
        models.position(v,hero);
        model.car.updateMatrixWorld(true);
        const pose=model.patch.material.uniforms.pose.value;
        if(Math.abs(model.patch.matrixWorld.elements[0]-1)>1e-5||Math.abs(pose.y-Math.sin(v.yaw))>1e-5)
          throw Error('Road shadow lost sun direction or tyre alignment');
        if(pose.z!==1||model.stop.emissiveIntensity<5||other.stop.emissiveIntensity>1)
          throw Error('Traffic brake lighting failed or leaked into another instance');
        v.yaw=0;
        model.dent(v,{x:.34,z:v.z-v.l,severity:28});
        const position=skin(model).attributes.position.array;
        const before=original.attributes.position.array;
        if(!position.every(Number.isFinite)||!position.some((x,i)=>Math.abs(x-before[i])>.15))
          throw Error('Body panels failed to crumple');
        if(skin(other)!==original)throw Error('Damage propagated to a second car');
        models.retire(v);
        const fresh=models.borrow(kind,0xff3311);
        if(skin(fresh)!==original||fresh.stop.emissiveIntensity>1||fresh.patch.material.uniforms.pose.value.z)
          throw Error('Pooled car kept damage or brake lights');
      }
      const scene=new THREE.Scene(),fx=roadEffects(scene);
      fx.burst({x:0,z:7,severity:28},21,0x336699);
      fx.update(1/60,[hero],false);
      const reflections=scene.getObjectByName('Spark reflections');
      if(!reflections.visible||!reflections.count||reflections.count>reflections.instanceMatrix.count
        ||!reflections.instanceMatrix.array.every(Number.isFinite))throw Error('Missing or invalid spark reflections');
      for(let i=0;i<45;i++)fx.update(1/60,[hero],false);
      if(reflections.visible||reflections.count)throw Error('Impact glow failed to expire');
    });
    assert.deepEqual(errors,[]);
    console.log('Chrome chapter passed',end);
  }finally{await browser.close();}
}
