// node tools/bench-valley.cjs http://127.0.0.1:8879/
// Same direct battle, input and fixed simulation steps on each pass.
// Count all passes (including shadows). Submission time is not GPU time.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message); console.error(e.message);});
    page.on('requestfailed',r=>console.warn(r.url().split('?')[0],r.failure()?.errorText));
    await page.addInitScript(()=>{
      let seed=301;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
    await page.goto(new URL('?scene=15&battle=tank',process.argv[2]).href);
    await page.waitForFunction(()=>!document.querySelector('#boot')||document.querySelector('#boot.ready'),null,{timeout:75000});
    if(await page.locator('#boot.ready').count())await page.click('#boot');
    await page.waitForFunction(()=>{if(window.__G?.scene?.userData.dog){__G.manual=true;return true;}});
    await page.mouse.move(640,340);
    const result=await page.evaluate(async profile=>{
      const {G,renderer,step,draw}=await import('./core.js');
      const gl=renderer.getContext(), info=renderer.info;
      info.autoReset=false;
      const rows=[];
      function frames(n,samples) {
        for(let i=0;i<n;i++){
          info.reset();
          const t=performance.now();
          step(1/60);
          const split=performance.now();
          draw();
          if(samples)rows.push([info.render.calls,info.render.triangles,split-t,performance.now()-split]);
        }
      }
      frames(18,false);
      if(profile) {
        const groups=new Map(), render=renderer.renderBufferDirect;
        const {T,E,props,palms}=G.scene.userData.dog;
        const names=new Map([[T.root,'Bull'],...E.map(e=>[e.o,'Bears']),
          ...[...props,...palms].map(q=>[q.o,q.kind||'Palm'])]);
        renderer.renderBufferDirect=function(camera,scene,geo,mat,obj,group){
          let parent=obj;
          while(parent.parent && parent.parent!==G.scene && !names.has(parent))parent=parent.parent;
          const key=names.get(parent)||parent.name||parent.type+' '+G.scene.children.indexOf(parent);
          const g=groups.get(key)||{calls:0,triangles:0,shadow:0};
          g.calls++;
          g.triangles+=(geo.index||geo.attributes.position).count/3*(obj.isInstancedMesh?obj.count:1);
          if(camera.isOrthographicCamera)g.shadow++;
          groups.set(key,g);
          return render.call(this,camera,scene,geo,mat,obj,group);
        };
        draw();
        renderer.renderBufferDirect=render;
        return [...groups].filter(([,v])=>v.calls>4||v.triangles>10000).sort((a,b)=>b[1].calls-a[1].calls);
      }
      const stats=(name,n)=>{
        rows.length=0;
        frames(n,true);
        const mean=i=>+(rows.reduce((sum,r)=>sum+r[i],0)/n).toFixed(2);
        return {name,frames:n,calls:mean(0),triangles:mean(1),stepMs:mean(2),submitMs:mean(3)};
      };
      const idle=stats('opening',45);
      G.keys.add('KeyW');
      G.keys.add('Space');
      const combat=stats('drive and shoot',150);
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
      return {width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,idle,combat};
    },process.argv.includes('--profile'));
    console.log(result);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
