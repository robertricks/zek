// Run node tools/check-headwinds.cjs http://127.0.0.1:8766/ against a local
// development server. Uses the game clock and ordinary aiming, no HP edits.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function test() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width:1280, height:720 } });
    const errors = [];
    page.on('console', msg=>{
      if (msg.type()==='error' && /shader|WebGLProgram/i.test(msg.text())) errors.push(msg.text());
    });
    page.on('pageerror', e => errors.push(e.message));
    const url = new URL('?scene=14&boss=headwinds&doc=1', process.argv[2]);
    async function start() {
      await page.goto(url.href);
      await page.waitForFunction(() => !document.querySelector('#boot') || document.querySelector('#boot.ready'));
      if (await page.locator('#boot.ready').count()) await page.click('#boot');
      await page.waitForFunction(() => {
        if (!window.__G.scene?.userData.dog?.battle && !document.querySelector('.ready')) return false;
        window.__G.manual = true;
        return true;
      });
      assert.equal(await page.locator('.ready').count(), 0, 'Boss practice starts without a card');
      await page.waitForFunction(async () => (await import('./audio.js')).probe().recording === 'docheadwinds');
    }
    await start();
    // Exercise the keyboard listener and measure the visible gun station.
    // The lane alone used to be correct while the airframe leaned backward.
    async function bankPose() {
      return page.evaluate(async()=>{
        const {G,step,draw,toScreen,V}=await import('./core.js');
        for(let tick=0;tick<29;tick++) step(1/60);
        draw();
        const {T}=G.scene.userData.dog;
        return {x:toScreen(T.R.getWorldPosition(V())).x,roll:T.R.parent.rotation.z};
      });
    }
    await page.keyboard.down('a');
    const leftBank=await bankPose();
    await page.keyboard.up('a');
    await page.keyboard.down('d');
    const rightBank=await bankPose();
    await page.keyboard.up('d');
    const neutral=await bankPose();
    console.log({leftBank,rightBank,neutral});
    assert.ok(leftBank.x<neutral.x-60 && leftBank.roll<0, 'A must bank the jet screen-left');
    assert.ok(rightBank.x>neutral.x+60 && rightBank.roll>0, 'D must bank the jet screen-right');
    await start();
    // Desktop zoom can put the viewport below the old 960px CSS breakpoint.
    for (const [width,height] of [[827,626],[1280,720]]) {
      await page.setViewportSize({width,height});
      const bounds=await page.locator('.flight-hud').boundingBox();
      assert.ok(bounds && bounds.x+bounds.width<width*.26 && bounds.height<145, 'HUD covers firing lane');
    }
    const motion=await page.evaluate(async () => {
      const { THREE, G, C, step, toScreen } = await import('./core.js');
      const { battle:b, RK, E } = G.scene.userData.dog;
      // Leave the gun idle through four passes, including a damage roll.
      // Check world-space paths separately from camera following and shake.
      let previous;
      const maneuvers=new Set();
      let nearest=Infinity, farthest=0, distant=0;
      const holds={volley:0,wind:0};
      let firstApproach;
      const peak = {}, bounds = {left:1,right:0,top:1,bottom:0};
      function sample(frame) {
        const pose = {
          boss: [b.radius*Math.sin(b.a), b.y, b.radius*Math.cos(b.a)],
          plane: [b.lane*8.1], camera: C.pos.toArray(),
          look: C.look.clone().sub(C.pos).normalize().toArray(), roll:[C.roll]
        };
        for (const [key,v] of Object.entries(pose)) {
          if (!previous) break;
          const jump=Math.hypot(...v.map((x,i)=>x-previous[key][i]));
          if (!peak[key] || jump>peak[key].jump) peak[key]={jump,frame};
        }
        previous=pose;
      }
      for (let i=0;i<1800;i++) {
        G.keys.clear();
        if (i<560 && b.gust) G.keys.add(b.gust.side>0?'KeyA':'KeyD');
        const maneuverBefore=b.maneuver;
        step(1/60);
        // Flight time from the first rack release to the shield cue used below.
        if (firstApproach===undefined && RK[0].on && RK[0].p.z<17) firstApproach=RK[0].t;
        // The tick that enters a hold includes the last fraction of travel.
        // sample() still checks that transition for a discontinuity.
        if(previous && maneuverBefore===b.maneuver && holds[b.maneuver]!==undefined && b.t>.16 && b.t<6.13){
          const x=b.radius*Math.sin(b.a), z=b.radius*Math.cos(b.a);
          const [px,py,pz]=previous.boss;
          if(Math.hypot(px-x, py-b.y, pz-z)>.002) throw Error('Jet drift during '+b.maneuver);
          holds[b.maneuver]++;
        }
        sample(i);
        maneuvers.add(b.maneuver);
        const depth=b.radius*Math.cos(b.a);
        if(depth>130) distant++;
        nearest=Math.min(nearest,depth);
        farthest=Math.max(farthest,depth);
        if(i<540) {
          const p=toScreen(E[0].p.clone().lerp(E[1].p,.5));
          bounds.left=Math.min(bounds.left,p.x/innerWidth);
          bounds.right=Math.max(bounds.right,p.x/innerWidth);
          bounds.top=Math.min(bounds.top,p.y/innerHeight);
          bounds.bottom=Math.max(bounds.bottom,p.y/innerHeight);
        }
        if (i===94) {
          const active=RK.filter(m=>m.on);
          if (active.length!==3) throw Error('Missing opening salvo');
          // Measure in rocket space. A bare cylinder can still fly on the
          // correct heading if the fins fail to attach to the model.
          const bounds=new THREE.Box3(), v=new THREE.Vector3();
          const rocket=active[0].o;
          rocket.updateWorldMatrix(true,true);
          const inverse=rocket.matrixWorld.clone().invert();
          rocket.traverseVisible(o=>{
            if(!o.isMesh) return;
            const p=o.geometry.attributes.position;
            for(let j=0;j<p.count;j++){
              bounds.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld).applyMatrix4(inverse));
            }
          });
          if(Math.min(bounds.max.x,-bounds.min.x,bounds.max.y,-bounds.min.y)<.65) {
            throw Error('Missing missile fins');
          }
        }
        if (i%60===0) await new Promise(r=>setTimeout(r,0));
      }
      return {peak,bounds,passes:b.seq,maneuvers:[...maneuvers],nearest,farthest,holds,distant,firstApproach};
    });
    console.log(motion);
    assert.ok(motion.firstApproach>2.25 && motion.firstApproach<2.6, 'Opening missile flight time outside reaction window');
    assert.ok(motion.passes>=4);
    for (const move of ['skim','knife-edge','pull-up','charge','break','dive','roll','rake','climb','hook','slash']) {
      assert.ok(motion.maneuvers.includes(move), 'Missing maneuver '+move);
    }
    assert.ok(motion.nearest>100 && motion.farthest-motion.nearest>32, 'Jet must break off at range');
    assert.ok(motion.distant>1800*.6,'Jet spends too long close to the gunner');
    assert.ok(motion.holds.volley>120 && motion.holds.wind>200,'Missing stationary attacks');
    const {left,right,top,bottom}=motion.bounds;
    assert.ok(left<.28 && right>.72 && top<.36 && bottom>.54,'Interceptor stays too central');
    assert.ok(left>.08 && right<.92 && top>.14 && bottom<.8,'Pass leaves the firing sector');
    for (const [key,limit] of Object.entries({boss:.38,plane:.74,camera:.76,look:.012,roll:.03})) {
      assert.ok(motion.peak[key].jump<limit, key+' discontinuity at '+motion.peak[key].frame);
    }
    await start();
    const result = await page.evaluate(async () => {
      const { G, C, cam, step, draw, toScreen, renderer } = await import('./core.js');
      const { battle:b, E:targets, RK, armor } = G.scene.userData.dog;
      const sky=G.scene.getObjectByName('Tempest sky'), burst=G.scene.getObjectByName('Tempest impact');
      const beam=G.scene.getObjectByName('Reactor beam');
      let firstSize=0;
      const events = new Set();
      const { sfx } = await import('./audio.js');
      for (const key of ['armorHit','plateBreak','ping']) {
        const play=sfx[key];
        sfx[key]=(...args)=>{
          if (b.two && b.act==='open' && !RK.some(r=>r.on)) events.add(key);
          return play(...args);
        };
      }
      const shin=armor.find(p=>p.name==='Shin L'), knee=armor.find(p=>p.name==='Knee L');
      const original = [];
      armor[1].traverse(o=>{
        if(o.isMesh) original.push([o.geometry.attributes.position,o.geometry.attributes.position.array.slice()]);
      });
      // Use simulation time. Hitstop resolves on the next task, and this
      // test advances up to 12 ticks between browser paints.
      const startTime=G.time;
      // Measure submitted work across shadow, scene and post passes.
      // Wall-clock timing depends on the GPU and other open windows.
      const info=renderer.info, reset=info.autoReset;
      let samples=0, calls=0, triangles=0;
      let closest=Infinity, retreat=0;
      info.autoReset=false;
      let returned = false, lastForm = 0, transformStart, phaseTwo;
      for (let frame=0; frame<3600 && G.mgDone; frame++) {
        if (b.die && b.broken>=18 && b.die<.13) events.add('stripped');
        if (b.form < lastForm) throw Error('Transformation reversed');
        lastForm = b.form;
        events.add(b.act);
        if (b.act==='transform') transformStart ??= G.time-startTime;
        if (b.two) {
          phaseTwo ??= G.time-startTime;
          if (b.act==='salvo') retreat=Math.max(retreat,b.radius);
          if (b.act==='punch') closest=Math.min(closest,b.radius);
        }
        if (RK.some(r => r.returning)) returned = true;
        if (!returned && b.flight>5.7) throw Error('Opening salvo could not be reflected');
        G.keys.clear();
        if (b.gust) {
          G.keys.add(b.gust.side > 0 ? 'KeyA' : 'KeyD');
          if (b.gust.cleared) events.add('bank');
        }
        if (!b.two && !returned && RK.some(r=>r.on && r.p.z<17)) G.keys.add('ShiftLeft');
        if (b.locked) G.keys.add(b.lockLane>=0?'KeyD':'KeyA');
        // Keep the gunner centered for the first hit, shield the second,
        // and bank out of the final one.
        if(b.act==='tempest'){
          if(b.n===1 && b.t>1.28) G.keys.add('ShiftLeft');
          if(b.n===2) G.keys.add(b.safeSide>0?'KeyA':'KeyD');
        }
        if (b.act==='crossfire' && b.fired && Math.abs(b.lane-b.lockLane)>.53 && b.bonus>0) events.add('dodge');
        if (!targets[4].hp) events.add('disarm');
        if (RK.some(r=>r.returning && r.perfect)) events.add('perfect');
        if (b.act==='punch' && b.t>1.74 && b.t<1.84) {
          const offset=targets[0].p.clone().sub(targets[1].p);
          const depth=offset.x*Math.sin(b.a)+offset.z*Math.cos(b.a);
          if ((b.combo?depth:-depth)>4) events.add(b.combo?'right coil':'left coil');
        }
        if (b.act==='punch' && b.combo && b.t>2) {
          events.add('follow-up');
          G.keys.add('ShiftRight');
        }
        if (events.has('follow-up') && b.act==='open' && b.bonus>2.6) events.add('counter');
        const focus=b.two && !b.seq && !armor[1].userData.free;
        const targetLeg=b.two && !b.seq && !focus && !shin.userData.free;
        if(!b.seq && b.two && shin.userData.free){
          if(knee.userData.free || !shin.userData.armor.hits) throw Error('Shin damage did not stay local');
          events.add('shin');
        }
        const hits=armor[1].userData.armor.hits;
        if (b.two && !b.seq && hits>4 && hits<16) {
          if (armor.some((panel,i)=>i!==1 && panel.userData.armor.hits)) throw Error('Damage crossed panels');
          if (armor[1].userData.free) throw Error('Early plate release');
          const bent=original.some(([v,start])=>v.array.some((x,i)=>i%3===2 && x-start[i]>.04));
          if (!bent) throw Error('Undamaged shoulder geometry');
          events.add('dent');
        }
        if(b.two && !b.seq && hits===16 && armor[1].userData.free) events.add('shear');
        for(const m of RK) if(m.on && !m.returning && m.t>.05){
          if(m.o.getWorldDirection(m.d.clone()).dot(m.d)<.9999) throw Error('Missile heading drift');
          events.add('track');
        }
        const target = targets[4].st==='fly' ? targets[4] : targets.find(t => t.st==='fly');
        // Let the mech show its whole move set before finishing it.
        // Spare one railgun long enough to verify a dodge, even when
        // the turbines could already be finished with the damage bonus.
        const awaitShot=b.act==='crossfire' && !targets[4].hp && !b.fired;
        G.mouse.down = !!target && !awaitShot && returned && (focus || targetLeg || !b.two || events.has('salvo'));
        if (G.mouse.down) {
          const aim = focus ? armor[1].localToWorld(target.p.clone().set(-1.62,1.3,1.8))
            : targetLeg ? shin.localToWorld(target.p.clone().set(.19,-1.08,.91)) : target.p;
          const p = toScreen(aim);
          G.mouse.nx = p.x / innerWidth * 2 - 1;
          G.mouse.ny = 1 - p.y / innerHeight * 2;
        }
        const forward=C.look.clone().sub(C.pos).normalize();
        const wasTransforming=b.act==='transform';
        const bolt=b.act==='tempest'?b.n:-1;
        const hull=()=>parseInt(document.querySelector('.flight-hud .readout span').textContent);
        const before=bolt>=0?hull():0;
        step(1/30);
        if(bolt>=0 && b.act==='tempest' && b.n>bolt){
          const flare=toScreen(burst.position);
          if(!sky.visible || !burst.visible || !flare.on || flare.x<0 || flare.x>innerWidth || flare.y<0 || flare.y>innerHeight)
            throw Error('Missing on-screen Tempest strike '+b.n);
          if(bolt===0) firstSize=burst.scale.x;
          if(bolt===2 && burst.scale.x<=firstSize) throw Error('Missing Tempest finisher');
          if(bolt===0 && (before<=24?hull()===100:before-hull()===24)) events.add('lightning hit');
          if(bolt===1 && b.shield && hull()===before) events.add('lightning block');
          if(bolt===2 && !b.shield && b.dodged===1 && hull()===before) events.add('lightning dodge');
        }
        // Hull depletion pauses the attack clock during the recovery roll.
        // Inspect the discharge on its own clock, including that case.
        if(b.act==='beam' && b.fired && !events.has('beam hit')){
          draw();
          const tip=beam.localToWorld(targets[2].p.clone().set(0,0,.5));
          const hit=toScreen(tip);
          if(!beam.visible || tip.distanceTo(cam.position)>3.2 || !hit.on || Math.hypot(hit.x-innerWidth/2,hit.y-innerHeight/2)>1 ||
            hit.y-toScreen(targets[2].p).y<innerHeight*.19)
            throw Error('Reactor beam missed the center or failed to extend past the core '+JSON.stringify(hit));
          events.add('beam hit');
        }
        if(b.act==='salvo' && b.t>.6 && (sky.material.uniforms.strength.value || burst.visible)) throw Error('Tempest effects linger into missile flight');
        if (wasTransforming || b.act==='transform' || (b.two && b.seq===0)) {
          const angle=forward.angleTo(C.look.clone().sub(C.pos));
          if (!(angle<.05)) throw Error('Transformation camera jumped by '+angle);
        }
        if (frame%12===0) {
          info.reset();
          draw();
          if (b.two && !b.die && G.mouse.down) {
            samples++;
            calls+=info.render.calls;
            triangles+=info.render.triangles;
          }
          await new Promise(r=>setTimeout(r,0));
        }
      }
      G.mouse.down=false;
      G.keys.clear();
      if(armor.some(p=>!p.userData.free)) throw Error('Armor remained attached to the destroyed rig');
      info.autoReset=reset;
      return { events:[...events], transformStart, phaseTwo, meanCalls:calls/samples, meanTriangles:triangles/samples,
        closest, retreat, returned, finished:!G.mgDone, transformed:b.form===1, plates:b.broken, gone:b.gone };
    });
    console.log(result);
    for (const key of ['patrol','bank','track','crossfire','disarm','dodge','transform','dent','shear','shin','perfect','left coil','right coil','punch','follow-up','counter','beam','salvo','stripped','down']) {
      assert.ok(result.events.includes(key), key);
    }
    assert.ok(result.events.includes('armorHit') && result.events.includes('plateBreak'));
    for(const event of ['beam hit','lightning hit','lightning block','lightning dodge']) assert.ok(result.events.includes(event),event);
    assert.ok(!result.events.includes('ping'), 'No ricochet on direct mech hits');
    assert.equal(result.plates,26);
    assert.ok(result.gone);
    assert.ok(result.returned && result.transformed && result.finished);
    // The cloud layer is one batch. Rendering the individual sprites used
    // to put this run above 340 draws, even with the gunner shadows trimmed.
    assert.ok(result.meanCalls>0 && result.meanCalls<320, 'Excessive draw calls during mech fire');
    assert.ok(result.meanTriangles>0 && result.meanTriangles<125000, 'Excessive triangles during mech fire');
    assert.ok(result.retreat>110 && result.closest<70, 'Missing mech retreat or lunge');
    assert.ok(result.transformStart<12, 'Turbine phase took too long');
    assert.ok(result.phaseTwo-result.transformStart<2.9, 'Airframe separation took too long');
    await page.waitForFunction(() => window.__G.stats.jet?.includes('Headwinds'));
    // Stay on the trigger, even when the fist and reactor are guarded.
    // Parry the punch and block the beam without editing HP.
    await start();
    const pace=await page.evaluate(async()=>{
      const {G,cam,step,toScreen,draw}=await import('./core.js');
      const {battle:b,E}=G.scene.userData.dog;
      const beam=G.scene.getObjectByName('Reactor beam');
      const hull=()=>document.querySelector('.flight-hud .readout span').textContent;
      const track=document.querySelector('.flight-hud .gauge.enemy');
      const readout=document.querySelector('.flight-hud .readout.enemy').lastElementChild;
      const total=E[0].max+E[1].max+E[2].max;
      let warned=false, dodges=0, punched=false, blocked=false, closeFrames=0;
      let begin;
      const attacks=new Set();
      for(let i=0;i<3600 && !b.die;i++){
        const target=E.find(q=>q.st==='fly') || (b.two && E[b.act==='punch'?3:2]);
        G.mouse.down=!!target;
        G.keys.clear();
        if(b.gust) G.keys.add(b.gust.side>0?'KeyA':'KeyD');
        if(b.act==='tempest'){
          G.keys.add(b.safeSide>0?'KeyA':'KeyD');
          dodges=b.dodged;
        }
        if(b.locked) G.keys.add(b.lockLane>=0?'KeyD':'KeyA');
        if(b.act==='punch' && b.t>2) G.keys.add('ShiftLeft');
        if(b.act==='beam' && b.t>2.56) G.keys.add('ShiftLeft');
        if(target){
          const p=toScreen(target.p);
          G.mouse.nx=2*p.x/innerWidth-1;
          G.mouse.ny=1-2*p.y/innerHeight;
        }
        if(b.two){
          begin??=G.time;
          attacks.add(b.act);
        }
        const before=hull(), hp=E[2].hp, act=b.act;
        const guarded=b.firstStorm && ['punch','beam','tempest'].includes(act);
        step(1/60);
        if(guarded && hp!==E[2].hp) throw Error('Reactor damaged during guarded '+act);
        if(act==='punch' && b.act==='open' && b.shield && b.bonus>0) punched=true;
        if(beam.visible && b.firstStorm){
          draw();
          if(!blocked && (!b.shield || hull()!==before)) throw Error('Beam bypassed shield');
          const tip=beam.localToWorld(E[2].p.clone().set(0,0,.5));
          const p=toScreen(tip);
          if(!p.on || tip.distanceTo(cam.position)<=cam.near) throw Error('Beam clipped through the lens');
          if(tip.distanceTo(cam.position)<1) closeFrames++;
          if(Math.hypot(p.x-innerWidth/2,p.y-innerHeight/2)>1) throw Error('Deflected beam missed center');
          blocked=true;
        }
        // Component bars have their own thresholds. The HUD follows the
        // remaining combined health, even when the reactor is closed.
        const percent=b.die?0:b.two?100*E[2].hp/total:100*(E[0].hp+E[1].hp+E[2].max)/total;
        const low=percent>0 && percent<=25;
        if(track.classList.contains('critical')!==low || readout.textContent.startsWith('LOW')!==low)
          throw Error('Enemy health alert out of sync at '+percent+'%');
        if(low && !warned){
          if(getComputedStyle(track).color!=='rgb(255, 64, 88)') throw Error('Low health bar did not turn red');
          warned=true;
        }
        if(i%30===0) await new Promise(r=>setTimeout(r,0));
        else await Promise.resolve();
      }
      return {seconds:G.time-begin,attacks:[...attacks],defeated:!!b.die,warned,dodges,punched,blocked,closeFrames};
    });
    console.log(pace);
    assert.ok(pace.defeated && pace.attacks.includes('salvo'));
    assert.ok(pace.warned, 'Never saw the enemy low health alert');
    assert.ok(pace.punched && pace.blocked,'Sustained fire skipped the opening punch or laser');
    assert.ok(pace.closeFrames>=25,'Beam did not sustain contact near the camera');
    assert.equal(pace.dodges,3,'Could not evade the triple strike');
    // The first laser now runs through charge and discharge, and its
    // former damage window moves to the counterattack after the block.
    assert.ok(pace.seconds>24 && pace.seconds<31,'Unexpected protected opening or cleanup duration');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

test().catch(e => { console.error(e); process.exitCode=1; });
