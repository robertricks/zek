// Run with a local preview URL. Set SCENE_PREVIEWS to save the two views per chapter.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const dir=process.env.SCENE_PREVIEWS;
async function run(){
  if(dir) fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message); errors.push(e.message)});
    page.on('console',m=>{if(/WebGL.*ERROR|THREE.*NaN|Shader Error/i.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{let seed=301;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
    await page.goto(process.argv[2]);
    await page.waitForFunction(()=>!document.querySelector('#boot')||document.querySelector('#boot.ready'),null,{timeout:60000});
    if(await page.locator('#boot.ready').count())await page.click('#boot');
    await page.waitForFunction(()=>{if(window.__G?.scene){__G.manual=true;return true;}});
    const totals=[];
    // Sample a detail in each set independently of camera and character motion.
    const subjects=['Twinkling stars','Pool float','Accent light','Ecliptic','Accent light',
      'Hall lighting','Sweep hand','Linen curtain','Hall lighting','Sweep hand',
      'Steam over the range','Fruit fly','Charger indicator','Billiard light',
      'Hanging dartboard sign','Gliding flock','Commuter flight','Roof plant and lightning rods'];
    const motion=[];
    for(let i=0;i<=17;i++){
      if(i){
        await page.evaluate(()=>window.previousScene=__G.scene.uuid);
        if(i===1) await page.click('#ch');
        else await page.keyboard.press('Escape');
        await page.locator('.chapters button[data-i="'+(i-1)+'"]').click();
        await page.waitForFunction(j=>window.__scene===j-1 && __G.scene && __G.scene.uuid!==previousScene,i);
      }
      const samples=[];
      for (const frame of [0,1]){
        const metrics=await page.evaluate(async count=>{
          const {renderer,G,step,draw}=await import('./core.js');
          const info=renderer.info;
          info.autoReset=false;
          for(let j=0;j<count;j++){step(1/30); await Promise.resolve();}
          info.reset();
          draw();
          let meshes=0;
          G.scene.traverseVisible(o=>{
            if(!o.isMesh)return;
            meshes++;
            if (!o.matrixWorld.elements.every(Number.isFinite)) throw Error('Invalid transform '+o.name);
          });
          return {calls:info.render.calls,triangles:info.render.triangles,meshes};
        },frame?93:48);
        assert.ok(metrics.calls>0 && metrics.triangles>0);
        totals.push(metrics);
        // Sample at both existing frames. Character reveals deliberately
        // freeze scene time for part of the second shot.
        samples.push(await page.evaluate(name=>{
          const obj=__G.scene.getObjectByName(name);
          if(!obj)return null;
          return [...obj.matrixWorld.elements,obj.material.emissiveIntensity??0,
            obj.instanceMatrix?.version??0,obj.geometry.attributes.color?.version??0];
        },subjects[i]));
        if(dir)await page.screenshot({path:path.join(dir,i+'-'+frame+'.png')});
      }
      console.log(i,...totals.slice(-2).map(t=>t.calls+'/'+t.triangles));
      if(samples.includes(null)||samples.flat().some(v=>!Number.isFinite(v))||
        samples[0].every((v,k)=>v===samples[1][k]))motion.push([i,subjects[i]]);
      assert.deepEqual(errors,[]);
    }
    if(dir)fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify(totals));
    // Check a full stride and the transition back to idle on both body types.
    const gait=await page.evaluate(async()=>{
      const {makeZek,makePerson}=await import('./models.js');
      return [makeZek(),makePerson('ben')].map(c=>{
        c.walk=1;
        let gap=0,travel=0;
        for(let i=0;i<120;i++){
          c.update(1/60);
          c.root.updateMatrixWorld(true);
          const l=c.footL.matrixWorld.elements, r=c.footR.matrixWorld.elements;
          gap=Math.max(gap,Math.abs(Math.min(l[13],r[13])-.07));
          travel=Math.max(travel,Math.abs(l[14]-r[14]));
        }
        c.walk=0;
        for(let i=0;i<60;i++)c.update(1/60);
        const rest=Math.abs(c.footL.rotation.x)+Math.abs(c.footR.rotation.x)+Math.abs(c.torso.rotation.y);
        return {gap,travel,rest};
      });
    });
    console.log('Walking and settling',gait);
    assert.deepEqual(motion,[],'Missing or stationary scenery '+JSON.stringify(motion));
    for(const g of gait)assert.ok(g.gap<.012 && g.travel>.38 && g.rest<.001);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
