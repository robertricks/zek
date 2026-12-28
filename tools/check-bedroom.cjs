// node tools/check-bedroom.cjs http://127.0.0.1:8879/
// Record all passes, including the shadow map and bloom, at the actual camera cuts.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=process.env.BEDROOM_PREVIEWS;
async function run(){
  if(dir)fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/WebGL.*ERROR|THREE.*NaN|Shader Error/i.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{let seed=301;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
    await page.goto(new URL('?scene=2',process.argv[2]).href);
    await page.waitForFunction(()=>!document.querySelector('#boot')||document.querySelector('#boot.ready'),null,{timeout:60000});
    if(await page.locator('#boot.ready').count())await page.click('#boot');
    await page.waitForFunction(()=>{if(window.__G?.scene&&window.__scene===1){__G.manual=true;return true;}});
    const results=[];
    const motion=await page.evaluate(async()=>{
      const {G,step,draw}=await import('./core.js');
      const banks=[];
      G.scene.traverse(o=>{if(o.name==='Cooling rotors')banks.push(o)});
      const display=G.scene.getObjectByName('Monitor battle');
      const copy=m=>Array.from(m.instanceMatrix.array);
      const start=banks.map(copy);
      const hero=[];
      for(let i=0;i<12;i++){
        step(1/60);await Promise.resolve();
        draw();
        const a=display.instanceMatrix.array;
        hero.push(a[37*16+12]);
      }
      window.count=6;
      const fans=banks.map((bank,k)=>{
        const m=copy(bank),b=start[k];
        const housing=bank.parent.getObjectByName('Fan housings').instanceMatrix.array;
        for(let i=0;i<m.length;i+=16){
          for(let j=8;j<=14;j++){
            if(m[i+j]!==b[i+j]||m[i+j]!==housing[i+j])throw Error('Fan wandered off axis');
          }
          if(m[i]===b[i]&&m[i+1]===b[i+1])throw Error('Stationary rotor');
        }
        return bank.count;
      });
      return {fans,frames:new Set(hero).size};
    });
    console.log('Motion at 60 Hz',motion);
    assert.deepEqual(motion.fans.sort((a,b)=>a-b),[4,10]);
    assert.equal(motion.frames,12);
    for(const [name,frame] of [['wide',48],['desk',120],['pc',144],['gold',224],['chair',278],['alarm',430]]){
      const report=await page.evaluate(async frame=>{
        const {G,renderer,step,draw}=await import('./core.js');
        const {info}=renderer;
        info.autoReset=false;
        window.count??=0;
        while(window.count<frame-3){step(1/30);await Promise.resolve();window.count++}
        draw();
        const groups={}, render=renderer.renderBufferDirect;
        renderer.renderBufferDirect=function(camera,scene,geometry,material,obj,group){
          let root=obj;
          while(root.parent&&root.parent!==G.scene)root=root.parent;
          const key=(material.isMeshDepthMaterial?'shadow ':'')+(root.name||root.type+root.position.toArray().map(n=>n.toFixed(1)).join(','));
          const a=info.render.calls,b=info.render.triangles;
          render.call(this,camera,scene,geometry,material,obj,group);
          const row=groups[key]??=[0,0];
          row[0]+=info.render.calls-a;row[1]+=info.render.triangles-b;
        };
        info.reset();
        for(let j=0;j<6;j++){step(1/60);await Promise.resolve();draw();}
        window.count+=3;
        renderer.renderBufferDirect=render;
        const stats={calls:info.render.calls/6,triangles:info.render.triangles/6,
          shadowCalls:0,shadowTriangles:0};
        for(const [k,[a,b]] of Object.entries(groups))if(k.startsWith('shadow ')){
          stats.shadowCalls+=a/6;stats.shadowTriangles+=b/6;
        }
        G.scene.traverseVisible(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error('Invalid '+o.name)});
        return {stats,groups};
      },frame);
      console.log(name,JSON.stringify(report.stats));
      results.push({name,...report});
      if(dir)await page.screenshot({path:path.join(dir,name+'.png')});
      assert.deepEqual(errors,[]);
    }
    // The later shots flip the camera around to the large computer and bed.
    for(const [name,eye,target] of [['rack',[-1.4,2.2,1.68],[-.25,2.6,4.28]],['bed',[1.6,2.1,.9],[4.7,.7,1.9]],['screen',[0,1.63,-2.05],[0,1.62,-2.6]]]){
      await page.evaluate(async ([eye,target])=>{
        const {shot,draw,step}=await import('./core.js');
        shot(eye,target,46);
        for(let i=0;i<3;i++){step(1/60);draw()}
      },[eye,target]);
      if(dir)await page.screenshot({path:path.join(dir,name+'.png')});
    }
    if(dir)fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify(results));
    // Removing an arbitrary game from the floor must move the last live
    // slot into the gap and keep its physics identity on the next step.
    const pool=await page.evaluate(async()=>{
      const {makeFlood}=await import('./flood.js');
      const {THREE:T,C}=await import('./core.js');
      const save=C.pos.clone();
      const s=new T.Scene();
      const pile=makeFlood(s,{room:[-4,-4,4,4],solids:[],geos:[new T.BoxGeometry(.31,.41,.06)],
        material:new T.MeshBasicMaterial(),under:null,count:4});
      const batch=s.children.find(o=>o.isInstancedMesh);
      const read=()=>Array.from({length:batch.count},(_,i)=>Math.round(batch.instanceMatrix.array[i*16+12]));
      try{
        C.pos.set(0,10,0);
        const counts=[batch.count];
        for(const x of [-2,0,2])pile.spawn(x,3,0,0,0,0);
        pile.step(1/60);
        counts.push(batch.count);
        C.pos.set(0,3,0);
        pile.step(1/60);
        counts.push(batch.count);
        C.pos.set(0,10,0);
        pile.step(1/60);
        const remaining=read();
        pile.spawn(1,2,0,0,0,0);
        pile.step(1/60);
        counts.push(batch.count);
        return {counts,remaining,refilled:read(),left:pile.left};
      }finally{C.pos.copy(save)}
    });
    assert.deepEqual(pool,{counts:[0,3,2,3],remaining:[-2,2],refilled:[-2,2,1],left:1});
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
