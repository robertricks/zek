// node tools/bench-headwinds.cjs http://127.0.0.1:8766/ [width] [--no-msaa]
// Drive the normal rAF loop, including adaptive resolution, sound and hitstop.
// Attribute the complete render interval to the preceding frame, including post.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

function summary(rows) {
  const times=rows.map(r=>r.dt).sort((a,b)=>a-b);
  const mean=k=>+(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(2);
  return {frames:rows.length, fps:+(1000*rows.length/times.reduce((a,b)=>a+b,0)).toFixed(1),
    p95ms:+times[Math.ceil(times.length*.95)-1].toFixed(1),
    p99ms:+times[Math.ceil(times.length*.99)-1].toFixed(1), worstMs:+times.at(-1).toFixed(1),
    over33:times.filter(t=>t>33.5).length, over100:times.filter(t=>t>100).length,
    stepMs:mean('step'), drawMs:mean('draw')};
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',
    args:process.platform==='win32'?['--use-angle=d3d11']:[]});
  try {
    const width=Number(process.argv[3])||1600;
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
    page.on('pageerror',e=>console.error(e.message));
    if(process.argv.includes('--no-msaa')) await page.route('**/post.js',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('reduced ? 0 : 4','0');
      await route.fulfill({response,body});
    });
    // Insert timers only into the benchmark tab. drawMs is CPU submission
    // time including any driver stalls, not a GPU timer.
    await page.route('**/core.js',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('step(clamp(raw,',
        'const startFrame=performance.now(); step(clamp(raw,').replace('draw(); lastDraw = now;',
        'const submit=performance.now(); draw(); lastDraw=now; window.recordFrame?.(now,submit-startFrame,performance.now()-submit);');
      assert.ok(body.includes('const startFrame=') && body.includes('window.recordFrame?.'), 'Game loop instrumentation missing');
      await route.fulfill({response,body});
    });
    await page.goto(new URL('?scene=14&boss=headwinds&doc=1',process.argv[2]).href);
    await page.locator('#boot.ready').click();
    await page.waitForFunction(()=>window.__G.scene?.userData.dog?.battle);
    const result=await page.evaluate(async()=>{
      const {G,renderer,toScreen}=await import('./core.js');
      const {probe}=await import('./audio.js');
      const {battle:b,E,T}=G.scene.userData.dog;
      const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      const rows=[];
      let previous,shots=0;
      return new Promise((resolve,reject)=>{
        const limit=setTimeout(()=>reject(Error('Fight timed out at '+b.act)),120000);
        window.recordFrame=(now,step,draw)=>{
          // A slow frame makes a round more likely on the next tick. Assign
          // the interval to the work that preceded it, including the shot.
          if(previous && now>previous.now){
            previous.dt=now-previous.now;
            rows.push(previous);
          }
          previous=null;
          if(b.die){
            clearTimeout(limit);
            G.mouse.down=false;
            G.keys.clear();
            delete window.recordFrame;
            resolve({gpu,rows,shots,audio:probe().ac?.state});
            return;
          }
          if(b.two && G.mouse.down){
            previous={now,step,draw,act:b.act,plates:b.broken,
              round:T.flash===1?'shot':'between shots',
              quality:renderer.domElement.width+'px'+(G.bloom?' bloom':'')};
            if(T.flash===1) shots++;
          }
          G.keys.clear();
          if(b.gust) G.keys.add(b.gust.side>0?'KeyA':'KeyD');
          if(b.act==='tempest') G.keys.add(b.safeSide>0?'KeyA':'KeyD');
          if(b.locked) G.keys.add(b.lockLane>=0?'KeyD':'KeyA');
          if(b.act==='punch' && b.t>2) G.keys.add('ShiftLeft');
          const target=E.find(q=>q.st==='fly')||E[2];
          const p=toScreen(target.p);
          G.mouse.nx=p.x*2/innerWidth-1;
          G.mouse.ny=1-p.y*2/innerHeight;
          G.mouse.down=b.act!=='transform';
        };
      });
    });
    const {gpu,rows,shots,audio}=result;
    assert.ok(rows.length && shots>100,'Missing sustained Gatling fire');
    console.log({gpu,audio,shots,all:summary(rows)});
    const slow=rows.filter(r=>r.dt>40 || r.step>12 || r.draw>20);
    if(slow.length) console.table(slow.sort((a,b)=>b.dt-a.dt).slice(0,3));
    for(const k of ['act','quality','round']) for(const key of new Set(rows.map(r=>r[k]))){
      console.log(key,summary(rows.filter(r=>r[k]===key)));
    }
  } finally {await browser.close();}
})().catch(e=>{ console.error(e);process.exitCode=1; });
