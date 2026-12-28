// node tools/bench-drive.cjs http://127.0.0.1:8767/ [width] [--live | --crossing] [--raw]
// Desktop fixed-step replay. Wall time between rAF callbacks includes browser
// pacing and GPU stalls. CPU step and submission times are not GPU timers.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

function summary(rows){
  const mean=k=>+(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(2);
  const times=rows.map(r=>r.dt).sort((a,b)=>a-b);
  return {frames:times.length,fps:+(1000*times.length/times.reduce((a,b)=>a+b,0)).toFixed(1),
    meanMs:mean('dt'),medianMs:times[Math.floor(times.length/2)],worstMs:times.at(-1),
    p95ms:times.length>=100?times[Math.ceil(times.length*.95)-1]:undefined,
    overBudget:times.filter(t=>t>1000/60).length,over33:times.filter(t=>t>33.5).length,
    widths:[...new Set(rows.map(r=>r.width))],
    ...(rows[0].step===undefined?{}:{stepMs:mean('step'),submitMs:mean('draw'),calls:mean('calls'),triangles:mean('tris')})};
}

// Run the production loop for 600 m, or sample the 400 m around the bridge.
// Attribute each rAF interval to the camera that submitted the frame.
async function liveDrive(crossing){
  const {G,renderer}=await import('./core.js');
  const bridge=crossing?G.scene.getObjectByName('River line viaduct').parent:null;
  const rows={chase:[],cockpit:[]};
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}));
  let previous,begin,switched=false;
  return new Promise((resolve,reject)=>{
    function measure(now){
      begin??=now;
      if(now-begin>(crossing?60000:30000))return reject(Error('Live drive timed out'));
      const d=G.scene.userData.drive;
      if(d){
        const gap=bridge?.position.z;
        if(previous&&now>previous.now&&(!crossing||gap<=280)){
          previous.dt=+(now-previous.now).toFixed(2);
          rows[previous.cockpit?'cockpit':'chase'].push(previous);
        }
        const z=d.hero.z;
        previous={now,z,cockpit:d.cockpit,width:renderer.domElement.width,hits:d.hits};
        for(const [code,held] of [['KeyA',z>60&&z<69],['Space',z>71&&z<164]])
          if(G.keys.has(code)!==held)key(code,held);
        if(!switched&&(crossing?gap<=70:z>275)){key('KeyV',true);key('KeyV',false);switched=true;}
        if(crossing?gap<=-120:z>=600){
          if(renderer.getContext().getError())return reject(Error('WebGL error during live drive'));
          return resolve({rows,state:{z,hits:d.hits,nug:d.nug,quality:G.quality}});
        }
      }
      requestAnimationFrame(measure);
    }
    requestAnimationFrame(measure);
  });
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try{
    const width=Number(process.argv[3])||1920;
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL/i.test(m.text()))errors.push(m.text());});
    await page.addInitScript(()=>{
      let seed=427;
      window.resetSeed=()=>{seed=427;};
      Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    });
    await page.goto(new URL('?scene=12',process.argv[2]).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!document.querySelector('#boot')||document.querySelector('#boot.ready'));
    if(await page.locator('#boot.ready').count())await page.click('#boot');
    await page.waitForFunction(()=>{if(window.__G?.scene){window.__G.manual=true;return true;}});
    const device=await page.evaluate(async()=>{
      const {G,renderer,step,draw}=await import('./core.js');
      const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      renderer.info.autoReset=false;
      let interval;
      window.replay=async n=>{
        const rows=[];
        const tick=()=>new Promise(requestAnimationFrame);
        await tick();
        for(let i=0;i<n;i++){
          renderer.info.reset();
          const start=performance.now();
          step(1/60);
          const middle=performance.now();
          G.scene.userData.driveBudget?.sample(interval);
          draw();
          const end=performance.now();
          const {calls,triangles}=renderer.info.render;
          const d=G.scene.userData.drive;
          await tick();
          const round=t=>Math.round(t*100)/100;
          interval=(performance.now()-start)/1000;
          rows.push({dt:round(interval*1000),tier:G.scene.userData.driveBudget?.tier,width:gl.drawingBufferWidth,
            step:round(middle-start),draw:round(end-middle),
            calls,tris:triangles,z:round(d.hero.z),hits:d.hits,cockpit:d.cockpit});
        }
        if(gl.getError())throw Error('WebGL error during replay');
        return rows;
      };
      let street=false;
      for(let i=0;i<2400&&!document.querySelector('.ready');i++){
        step(1/60);await Promise.resolve();
        // Warm the shaders when the scene changes, as in normal playback.
        if(!street&&G.scene.fog&&G.scene.children.some(o=>o.grips)){draw();street=true;}
      }
      window.resetSeed();
      return {renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
        width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,quality:G.quality};
    });
    const crossing=process.argv.includes('--crossing');
    const live=crossing||process.argv.includes('--live');
    if(live)await page.evaluate(()=>{window.__G.manual=false;});
    await page.getByRole('button',{name:'Go',exact:true}).click();
    if(live){
      const {rows,state}=await page.evaluate(liveDrive,crossing);
      assert.ok(rows.chase.length&&rows.cockpit.length&&state.nug>=3);
      assert.deepEqual(errors,[]);
      console.log(JSON.stringify({chrome:browser.version(),device,state,
        results:{chase:summary(rows.chase),cockpit:summary(rows.cockpit)},
        rows:process.argv.includes('--raw')?rows:undefined}));
      return;
    }
    const run=n=>page.evaluate(n=>window.replay(n),n);
    await run(16);
    await page.waitForFunction(()=>__G.scene.getObjectByName('Road nuggets')?.children[0].material.map.image?.width>0);
    const first=await run(76);
    await page.keyboard.down('a');
    const turn=await run(12);
    await page.keyboard.up('a');
    await page.keyboard.down('Space');
    const impact=await run(110);
    await page.keyboard.up('Space');
    const chase=await run(150);
    await page.keyboard.press('v');
    const switchView=await run(12);
    const cockpit=await run(180);
    await page.keyboard.press('v');
    const restored=await run(6);
    const state=await page.evaluate(()=>{
      const {cars,hero,nug,hits}=__G.scene.userData.drive;
      return {cars:cars.length,z:hero.z,nug,hits,quality:__G.quality,tier:__G.scene.userData.driveBudget?.tier};
    });
    assert.ok(turn.at(-1).z>first.at(-1).z&&state.nug>=3&&state.hits>0&&state.cars>1&&state.quality===1);
    assert.ok(chase.every(r=>!r.cockpit)&&cockpit.every(r=>r.cockpit)&&!restored.at(-1).cockpit);
    assert.deepEqual(errors,[]);
    const rows={first,turn,impact,chase,switchView,cockpit,restored};
    console.log(JSON.stringify({chrome:browser.version(),device,state,results:Object.fromEntries(
      Object.entries(rows).map(([key,values])=>[key,summary(values)])),rows:process.argv.includes('--raw')?rows:undefined}));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
