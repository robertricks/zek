// Run node tools/check-arpg.cjs http://127.0.0.1:PORT/ with Playwright installed.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');

async function main(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    // Repeatable spawn and crit rolls for the input script.
    await page.addInitScript(()=>{let seed=1628; Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);});
    const errors=[];
    page.on('console',msg=>{if(msg.type()==='error'&&msg.text().includes('Shader Error'))errors.push(msg.text());});
    page.on('pageerror',e=>{errors.push(e.message); console.error(e);});
    page.on('requestfailed',r=>console.log(r.url(),r.failure()));
    await page.goto(new URL('?scene=3',process.argv[2]).href);
    await page.waitForFunction(()=>!document.querySelector('#boot')||document.querySelector('#boot.ready'));
    if(await page.locator('#boot.ready').count())await page.click('#boot');
    const go=page.getByRole('button',{name:'Go',exact:true});
    await go.waitFor();
    await page.evaluate(()=>{window.__G.manual=true;});
    const tick=sec=>page.evaluate(async sec=>{const {step}=await import('./core.js');for(let i=0;i<sec*30;i++)step(1/30);},sec);
    const snap=async name=>{
      if(!process.env.ARPG_PREVIEWS)return;
      await page.evaluate(async()=>{(await import('./core.js')).draw();});
      await page.screenshot({path:process.env.ARPG_PREVIEWS+'/'+name+'.png'});
    };
    // The first routes all start at Zek. Locate the portrait by its skin
    // pixels after zoom-in, then sample where all the strokes converge.
    const checkPortrait=async()=>{
      const visible=await page.locator('.ptree canvas').evaluate(canvas=>{
        const {width,height}=canvas;
        const {data}=canvas.getContext('2d').getImageData(0,0,width,height);
        const skin=i=>data[i]===243&&data[i+1]===207&&data[i+2]===170;
        let left=width,right=0,top=height,bottom=0;
        for(let i=0;i<data.length;i+=4){
          if(!skin(i))continue;
          const x=(i/4)%width,y=Math.floor(i/4/width);
          left=Math.min(left,x);right=Math.max(right,x);
          top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        if(right-left<10||bottom-top<10)return false;
        const x=Math.round((left+right)/2),y=Math.round(top+(bottom-top)*.39);
        return skin((y*width+x)*4);
      });
      assert.ok(visible,'A route covers the center of Zek’s portrait');
    };
    await tick(1);
    await page.locator('.exile-ready').waitFor();
    await snap('intro');
    await go.click();await tick(.7);
    // Flasks flank the life orb. Skills and detonate sit by mana.
    // Hit-test the visible controls so an ornamental layer can't eat clicks.
    const checkDock=async()=>{
      const controls=await page.locator('.arpg button[data-k]').evaluateAll(buttons=>buttons.map(b=>{
        const {left,top,width,height}=b.getBoundingClientRect();
        const target=document.elementFromPoint(left+width/2,top+height/2);
        const flask=/^[12]$/.test(b.dataset.k);
        return b.contains(target)&&left>=0&&left+width<=innerWidth&&
          (flask?left+width<innerWidth*.35:left>innerWidth*.56);
      }));
      assert.deepEqual(controls,Array(7).fill(true));
    };
    await checkDock();
    assert.equal(await page.locator('[data-k=Space]').evaluate(b=>getComputedStyle(b).overflow),'visible');
    await page.setViewportSize({width:1920,height:1080});
    await checkDock();
    await page.setViewportSize({width:1280,height:720});
    await page.keyboard.press('f');
    await page.keyboard.down('d');await tick(.11);await page.keyboard.up('d');
    assert.ok(await page.evaluate(()=>__G.hero.x>0&&__G.scene.userData.arpg.state.mods===1));
    const before=await page.evaluate(()=>__G.hero.x);
    await page.mouse.click(815,317,{button:'right'});await tick(.04);
    assert.equal(await page.evaluate(()=>__G.hero.x),before);
    assert.ok(await page.evaluate(()=>__G.scene.userData.arpg.shots.some(s=>
      s.blast&&s.tail.visible&&s.glow.visible&&s.m.visible)));
    await page.keyboard.press('z');
    assert.ok(await page.evaluate(()=>__G.scene.userData.arpg.state.filter));
    await page.keyboard.press('z');
    await snap('play');
    // Drive each branch using the game clock, real key handlers and hotbar. Never edit HP or cooldowns.
    for(const branch of [0,1,2]){
      if(branch){
        await page.getByRole('button',{name:'One more map'}).click();await go.click();await tick(.4);
        assert.equal(await page.evaluate(()=>__G.hero.build.length),0);
      }
      const seen=[];
      await page.evaluate(()=>{window.observedPhases=new Set();window.lastPhaseWarned=false;});
      for(let pass=0;pass<32;pass++){
        const result=await page.evaluate(async branch=>{
          const {G,step}=await import('./core.js');
          const {state,foes,zones}=G.scene.userData.arpg;
          const p=G.hero;
          const key=code=>{for(const event of ['keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(event,{code,bubbles:true}));};
          const button=document.querySelector('[data-k=Q]');
          const report=(stop)=>({stop,level:p.lvl,build:p.build.slice(),hp:Math.ceil(p.hp),kills:state.kills,won:state.won,mods:state.mods,staff:p.staff,discharges:state.discharges});
          for(let i=0;i<4200;i++){
            if(document.querySelector('.audit'))return report('end');
            if(document.querySelector('.ptree')){
              for(let t=0;t<33;t++)step(1/30);
              return report('tree');
            }
            // The first build can burst down the boss before its last
            // telegraph. Hold active skills until we see that attack.
            const watching=!branch&&state.boss?.phase===3&&!window.lastPhaseWarned;
            if(!state.won&&!watching&&i%5===0){
              if(state.curse>0)key('Space');
              if(branch===2&&state.souls===state.soulCost&&foes.length>=5){
                key('KeyV');
                if(state.souls!==0)throw Error('Detonation did not consume its charge');
                if(document.querySelector('.tip').textContent.includes('Detonate ready'))throw Error('Stale detonation cue');
              }
              if(!document.querySelector('.vaal').hidden)key('KeyF');
              if(p.chaos&&p.staff<28)key('KeyC');
              if(p.hp<p.max*.55)key('Digit1');
              if(p.mp<23)key('Digit2');
              if(foes.some(f=>Math.hypot(p.x-f.x,p.z-f.z)<4.7)){key('KeyR');key('KeyE');}
              button.dispatchEvent(new PointerEvent('pointerdown'));
            }else if(state.won){
              document.querySelector('.mirror')?.dispatchEvent(new PointerEvent('pointerdown'));
            }
            step(1/30);
            if(state.boss)window.observedPhases.add(state.boss.phase);
            if(!state.boss||state.won)continue;
            const zone=zones.find(z=>z.age>.4);
            if(zone&&zone.age<.434){
              if(state.boss.phase===3)window.lastPhaseWarned=true;
              return report('phase'+state.boss.phase);
            }
          }
          throw Error('Run stalled');
        },branch);
        const {stop}=result;
        if(stop==='tree'){
          const firstTree=!branch&&result.level===2;
          if(firstTree){await snap('tree');await checkPortrait();}
          const cards=page.locator('.pcards button');
          assert.equal(await cards.count(),3);
          assert.equal(await page.locator('.skills').isVisible(),false);
          if(firstTree){
            await cards.first().hover();
            await tick(.1);
            await checkPortrait();
          }
          if(branch===1)await page.keyboard.press('2');
          else await cards.nth(branch).click();
          if(firstTree){
            await tick(.3);
            await snap('tree-highlight');
            await checkPortrait();
            await tick(.6);
          }else await tick(.9);
        }else if(stop==='end'){
          console.log(result);
          assert.equal(result.level,6);
          assert.equal(result.build.length,5);
          assert.equal(result.mods,3);
          assert.equal(result.won,true);
          assert.deepEqual(await page.evaluate(()=>[...window.observedPhases]),[1,2,3]);
          if(branch===2)assert.ok(result.discharges>0);
          assert.match(await page.locator('.audit').innerText(),/before pickup/);
          break;
        }else{
          if(!branch&&!seen.includes(stop))await snap(stop);
          seen.push(stop);
          await tick(.65);
        }
      }
      assert.ok(await page.locator('.audit').count());
      if(!branch)assert.deepEqual([...new Set(seen)],['phase1','phase2','phase3']);
    }
    await snap('clear');
    await page.getByRole('button',{name:'Rage quit'}).click();
    await tick(.7);
    await page.waitForFunction(()=>window.__scene===3);
    assert.match(await page.evaluate(()=>__G.stats.arpg),/boss down/);
    assert.equal(await page.locator('.arpg,.audit,.ptree').count(),0);
    // Jump back through the actual scene picker. No skills, movement or flasks this time.
    await page.locator('#btnMenu').click();
    await page.locator('#menu [data-i="2"]').click();
    await go.click();
    const failed=await page.evaluate(async()=>{
      const {step}=await import('./core.js');
      for(let i=0;i<4800&&!document.querySelector('.audit');i++){
        document.querySelector('.pcards button')?.click();
        step(1/30);
      }
      return document.querySelector('.audit h3')?.textContent;
    });
    assert.equal(failed,'You have died');
    await page.getByRole('button',{name:'One more map'}).click();
    // Start the input check from its own seed, independent of score playback
    // and previous battles. No random Orb of Regret recharge on the dash route.
    await go.evaluate(button=>button.addEventListener('click',()=>{
      let seed=65;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    },{capture:true,once:true}));
    await go.click();
    // A dash traverses five units over several frames. Spamming it during
    // travel must neither teleport nor restart the dash.
    await page.keyboard.down('d');
    await page.keyboard.press('Space');
    await page.keyboard.up('d');
    const trail=await page.evaluate(async()=>{
      const {G,step,cam}=await import('./core.js');
      const result=[];
      for(let i=0;i<15;i++){
        if(i===3)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
        step(1/60);
        result.push([G.hero.x,cam.position.x]);
      }
      return result;
    });
    assert.ok(trail[0][0]>0&&trail[0][0]<1);
    assert.ok(Math.abs(trail.at(-1)[0]-5)<.01);
    assert.ok(trail.every(([x,c],i)=>!i||(x>=trail[i-1][0]&&Math.abs(c-trail[i-1][1])<1)));
    // A second press just before recovery should retain the heading even
    // after keyup. No third charge, and spending the second doesn't restart recharge.
    await page.keyboard.down('s');await page.keyboard.press('Space');await page.keyboard.up('s');
    await tick(.29);
    await page.keyboard.press('Space');await tick(.21);
    const position=()=>page.evaluate(()=>[__G.hero.x,__G.hero.z,__G.hero.dashes]);
    assert.deepEqual(await position(),[5,5,0]);
    await tick(.84);
    assert.equal((await position())[2],1);
    assert.equal(await page.locator('.charges .lit').count(),1);
    // A quick Q tap near the cooldown boundary should cast exactly once.
    // Observe launches instead of missiles still in flight. Close enemies can
    // absorb a whole volley on its first simulation step.
    await page.evaluate(()=>{
      const shots=__G.scene.userData.arpg.shots;
      window.launches=[];
      shots.push=function(...items){
        for(const s of items)if(s.blast)window.launches.push(s.vx);
        return Array.prototype.push.apply(this,items);
      };
    });
    const launches=()=>page.evaluate(()=>window.launches.splice(0));
    await page.mouse.move(924,340);
    await page.keyboard.press('q');await tick(.36);
    assert.equal((await launches()).length,3);
    await page.keyboard.press('q');await page.mouse.move(285,340);await tick(.13);
    const fresh=await launches();
    assert.ok(fresh.length&&fresh.every(v=>v>0),'released Q retained its aim');
    await tick(.52);
    assert.deepEqual(await launches(),[]);
    // Releasing the left button while holding right keeps firing.
    await page.mouse.down();await page.mouse.down({button:'right'});await tick(.11);
    assert.equal((await launches()).length,3);
    await page.mouse.up();await tick(.39);
    await page.mouse.up({button:'right'});
    assert.equal((await launches()).length,3);
    await page.locator('#btnSkip').click();await tick(.7);
    await page.waitForFunction(()=>window.__scene===3);
    assert.equal(await page.locator('.arpg,.audit,.ptree').count(),0);
    // Project the actual decal vertices into the same along/across axes
    // used for contact damage. Diagonals catch mirrored rotation signs.
    await page.evaluate(async()=>{
      const {THREE,V}=await import('./core.js');
      const {spells}=await import('./arpg-art.js');
      const scene=new THREE.Scene(),fx=spells(scene,17);
      for(const a of [.61,-.78,2.31,-2.24]){
        const x=Math.sin(a),z=Math.cos(a);
        const zone={x:1,z:-3,angle:a,r:.94,half:5.2};
        const warning=fx.warning(zone);
        warning.update(1);
        const lanes=scene.children.filter(m=>m.visible&&m.userData.shape==='lane');
        if(lanes.length!==4)throw Error('Missing lane layers');
        for(const m of lanes){
          m.updateMatrixWorld();
          const pos=m.geometry.attributes.position;
          for(let i=0;i<pos.count;i++){
            const v=V().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
            const dx=v.x-zone.x,dz=v.z-zone.z;
            if(Math.abs(Math.abs(dx*x+dz*z)-zone.half)>.001||
              Math.abs(Math.abs(dx*z-dz*x)-zone.r)>.047)throw Error('Lane misses damage zone');
          }
        }
        warning.remove();
        const shot=fx.projectile(1,-3,a,.2,0xff4422,true,0);
        const heading=V(0,0,1).applyQuaternion(shot.m.quaternion);
        const wake=V(0,-1,0).applyQuaternion(shot.tail.quaternion);
        if(heading.dot(wake)<.9999)throw Error('Detached projectile wake');
        for(const part of [shot.m,shot.tail,shot.glow])fx.recycle(part);
        // A hit within the first frame should leave a visible trail from
        // the cast to the contact, even though the missile has retired.
        for(const blast of [0,1.8]){
          const b={...fx.projectile(1,-3,a,.2,0xff771e,false,blast),blast,color:0xff771e};
          const pos={x:1+x*.43,z:-3+z*.43};
          fx.contact(b,pos);
          fx.tick(1/30);
          const dx=pos.x-b.tail.position.x,dz=pos.z-b.tail.position.z;
          if(b.m.visible||!b.tail.visible||!b.glow.visible||dx*x+dz*z<=0||
              Math.abs(dx*z-dz*x)>.001||b.tail.scale.y>.216||
              Math.hypot(b.glow.position.x-pos.x,b.glow.position.z-pos.z)>.001)
            throw Error('Missing or displaced contact trail');
          fx.tick(.2);
          if(b.glow.visible||b.tail.visible)throw Error('Impact was not recycled');
        }
      }
    });
    // Listen through the production battle return and final master clipper.
    // Test every sound even if a particular boss pattern never rolled in this run.
    const count=await page.evaluate(async()=>{
      const {bounce,battleBus,setMix,getMix,probe,setMuted}=await import('./audio.js');
      const {courtSound,cues}=await import('./arpg-audio.js');
      const names=Object.keys(cues);
      // Inspect each voice before summing. A loud explosion can hide a
      // completely missing hit in a peak or loudness test of the final mix.
      await bounce(()=>{
        const ctx=battleBus().context,play=courtSound({x:0,z:0});
        const create=ctx.createBufferSource.bind(ctx);
        const launched=[];
        ctx.createBufferSource=()=>{
          const src=create(),connect=src.connect.bind(src);
          src.connect=node=>{launched.push({gain:node.gain,pitch:src.playbackRate.value});return connect(node);};
          return src;
        };
        function trigger(time,name){
          Object.defineProperty(ctx,'currentTime',{value:time,configurable:true});
          const n=launched.length;
          play(name);
          if(launched.length!==n+1)throw Error(name+' skipped at '+time);
          return launched[n].gain.value;
        }
        const keys=['bolt','blade','cast','crit','kill','hit','shatter','ignite','freeze'];
        const solo=new Map(keys.map((name,i)=>[name,trigger(i*.5,name)]));
        trigger(5,'hammer');
        for(const name of ['cast','bolt','blade','freeze','ignite','hit','crit','kill','shatter']){
          const gain=trigger(5.01,name);
          if(Math.abs(gain-solo.get(name))>.0001)throw Error(name+' changed level during overlap');
        }
        const n=launched.length;
        for(let i=0;i<20;i++)play('ignite');
        if(launched.length!==n)throw Error('Same-frame area hits stacked');
        // A new hit a single 60 Hz frame later used to disappear for 48 ms.
        trigger(5.01+1/60,'ignite');
        trigger(5.01+1/60,'hit');
        trigger(5.14,'freeze');
        // Separate collisions in one frame can belong to different casts.
        // Both must speak, each with its own launch's pitch variation.
        const a=play('cast',{x:0,z:0},{angle:-1}),b=play('cast',{x:0,z:0},{angle:1});
        const before=launched.length;
        play('ignite',{x:4,z:3},b);
        play('ignite',{x:-4,z:3},a);
        if(launched.length!==before+2||launched[before].pitch!==launched[before-1].pitch||
            launched[before+1].pitch!==launched[before-2].pitch)
          throw Error('Explosion lost its launch cue');
        delete ctx.currentTime;
      },7);
      const mix=await bounce(()=>{
        const play=courtSound({x:0,z:0});
        for(const name of names)play(name);
      },3);
      function check(buf,name){
        for(let ch=0;ch<2;ch++){
          let peak=0,sum=0;
          for(const value of buf.getChannelData(ch)){
            peak=Math.max(peak,Math.abs(value));sum+=value*value;
          }
          if(!(peak>.002&&peak<.99&&sum>.001))throw Error(name+' peak '+peak+' energy '+sum);
        }
      }
      check(mix,'full bank');
      // Leave in the middle of a cast. Already scheduled shots and their
      // reflections must finish, but a stale callback cannot start a new one.
      const ending=close=>bounce(()=>{
        const play=courtSound({x:0,z:0});
        play('bolt');
        if(close){
          play.close();
          play('vaal');
        }
      },1);
      const open=await ending(false),closed=await ending(true);
      for(let ch=0;ch<2;ch++){
        const a=open.getChannelData(ch),b=closed.getChannelData(ch);
        let error=0,reverb=0;
        for(let i=0;i<b.length;i++){
          error+=Math.abs(a[i]-b[i])**2;
          // The dry bolt has finished by 320 ms.
          if(i>.4*closed.sampleRate&&i<.6*closed.sampleRate)reverb+=b[i]**2;
        }
        if(!(error<.00001&&reverb>.0001))throw Error('Clipped bolt or missing room tail: '+error+', '+reverb);
      }
      // Measure how much of the solo waveform survives in the final mix.
      // Separate sound instances keep the crowd and solo pitches identical
      // between renders, so the subtraction removes only the crowd.
      const attacks=['bolt','cast','blade','chain','spin','freeze','dash','vaal'];
      // Leave room to run an entire pack's hit sounds before the attack.
      const lead=.4;
      function renderAttack(attack,waves=0){
        return bounce(()=>{
          const ctx=battleBus().context;
          const at=value=>Object.defineProperty(ctx,'currentTime',{value,configurable:true});
          const play=courtSound({x:0,z:0});
          for(let i=waves-1;i>=0;i--){
            at(lead-i*.04);
            for(const name of ['ignite','hit','kill','crit'])play(name);
            if(waves>1){play('shatter');play('burst');}
          }
          at(lead);
          if(attack)courtSound({x:0,z:0})(attack);
          delete ctx.currentTime;
        },1);
      }
      const crowd=await renderAttack(null,1),pack=await renderAttack(null,5);
      function checkPresence(name,solo,together,background){
        let energy=0,mask=0,dot=0,tail=0,residual=0;
        for(let ch=0;ch<2;ch++){
          const signal=solo.getChannelData(ch),bg=background.getChannelData(ch),out=together.getChannelData(ch);
          for(let i=lead*solo.sampleRate;i<solo.sampleRate*(lead+.18);i++){
            energy+=signal[i]**2;
            mask+=bg[i]**2;
            dot+=signal[i]*(out[i]-bg[i]);
          }
          for(let i=Math.ceil(solo.sampleRate*(lead+.18));i<signal.length;i++){
            tail+=signal[i]**2;
            residual+=signal[i]*(out[i]-bg[i]);
          }
        }
        const retention=20*Math.log10(dot/energy);
        const balance=20*Math.log10(dot/Math.sqrt(energy*mask));
        const dense=background===pack;
        const tolerance=dense ? .2 : 1.5;
        if(!(Math.abs(20*Math.log10(residual/tail))<.25))
          throw Error(name+' lost sustain during overlap');
        if(!(Math.abs(retention)<tolerance&&balance>(dense?-8:-4)&&balance<7))
          throw Error(name+' retained '+retention+' dB, relative to simultaneous impacts '+balance+' dB');
      }
      // A broad low-pass energy check catches a return to the old bright,
      // bodyless attacks. Leave room for the ice and blade transients.
      const weight={bolt:.16,ignite:.42,spin:.21,freeze:.25,dash:.32,guard:.32};
      for(const name of names){
        const buf=await bounce(()=>courtSound({x:0,z:0})(name),2);
        check(buf,name);
        if(attacks.includes(name)||name==='focus'||name==='hammer'){
          const solo=await renderAttack(name);
          if(attacks.includes(name))checkPresence(name,solo,await renderAttack(name,1),crowd);
          checkPresence(name,solo,await renderAttack(name,5),pack);
        }
        if(name in weight){
          const k=1-Math.exp(-2*Math.PI*330/buf.sampleRate);
          let total=0,low=0;
          for(let ch=0;ch<2;ch++){
            let pole=0;
            for(const x of buf.getChannelData(ch)){
              pole+=k*(x-pole);
              total+=x*x;low+=pole*pole;
            }
          }
          if(low/total<weight[name])throw Error(name+' lost its low end: '+low/total);
        }
      }
      // Bypassing shared dynamics must preserve the effects fader and mute.
      const effects=getMix().effects;
      const renderControls=async (level,mute=false)=>{
        const buf=await bounce(()=>{
          battleBus();
          probe().mix.gain.value=0;
          setMix('effects',level);
          setMuted(mute);
          const ctx=battleBus().context;
          Object.defineProperty(ctx,'currentTime',{value:lead,configurable:true});
          courtSound({x:0,z:0})('bolt');
          delete ctx.currentTime;
        },1);
        return Math.sqrt(buf.getChannelData(0).reduce((sum,v)=>sum+v*v,0));
      };
      try{
        const full=await renderControls(80),half=await renderControls(40);
        const off=await renderControls(0),muted=await renderControls(80,true);
        if(!(full>.1&&Math.abs(half/full-.5)<.01&&off<.001&&muted<.001))
          throw Error('Battle return failed volume or routing check');
      }finally{setMix('effects',effects);}
      return names.length;
    });
    console.log(count,'stereo effects rendered');
    assert.deepEqual(errors,[]);
    console.log('Victory, death, replay, skip and story transition passed.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
