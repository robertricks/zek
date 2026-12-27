// Run node tools/check-headwinds.cjs http://127.0.0.1:8766/ against a local
// development server. Uses the game clock and ordinary aiming, no HP edits.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function test() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width:1280, height:720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const url = new URL('?scene=14&boss=headwinds&doc=1', process.argv[2]);
    async function start() {
      await page.goto(url.href);
      await page.waitForFunction(() => !document.querySelector('#boot') || document.querySelector('#boot.ready'));
      if (await page.locator('#boot.ready').count()) await page.click('#boot');
      await page.getByRole('heading', { name:'HEADWINDS' }).waitFor();
      await page.evaluate(() => { window.__G.manual = true; });
      await page.getByRole('button', { name:'Go', exact:true }).click();
      await page.waitForFunction(async () => (await import('./audio.js')).probe().recording === 'docheadwinds');
    }
    await start();
    const motion=await page.evaluate(async () => {
      const { G, C, step } = await import('./core.js');
      const { battle:b, RK } = G.scene.userData.dog;
      // Leave the gun idle through four passes, including a damage roll.
      // Check world-space paths separately from camera following and shake.
      let previous;
      const peak = {};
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
      for (let i=0;i<1560;i++) {
        G.keys.clear();
        if (i<560 && b.gust) G.keys.add(b.gust.side>0?'KeyA':'KeyD');
        step(1/60);
        sample(i);
        if (i===94 && RK.filter(m=>m.on).length!==3) throw Error('Missing opening salvo');
        if (i%60===0) await new Promise(r=>setTimeout(r,0));
      }
      return {peak,passes:b.seq};
    });
    console.log(motion);
    assert.ok(motion.passes>=4);
    for (const [key,limit] of Object.entries({boss:.38,plane:.74,camera:.76,look:.012,roll:.03})) {
      assert.ok(motion.peak[key].jump<limit, key+' discontinuity at '+motion.peak[key].frame);
    }
    await start();
    const result = await page.evaluate(async () => {
      const { G, C, step, draw, toScreen } = await import('./core.js');
      const { battle:b, E:targets, RK } = G.scene.userData.dog;
      const events = new Set();
      let returned = false, lastForm = 0;
      for (let frame=0; frame<3600 && G.mgDone; frame++) {
        if (b.form < lastForm) throw Error('Transformation reversed');
        lastForm = b.form;
        events.add(b.act);
        if (RK.some(r => r.returning)) returned = true;
        if (!returned && b.flight>5.7) throw Error('Opening salvo could not be reflected');
        G.keys.clear();
        if (b.gust) {
          G.keys.add(b.gust.side > 0 ? 'KeyA' : 'KeyD');
          if (b.gust.cleared) events.add('bank');
        }
        if (!b.two && !returned && RK.some(r=>r.on && r.p.z<21)) G.keys.add('ShiftLeft');
        if (b.locked) G.keys.add(b.lockLane>=0?'KeyD':'KeyA');
        if (b.act==='crossfire' && b.fired && Math.abs(b.lane-b.lockLane)>.53 && b.bonus>0) events.add('dodge');
        if (!targets[4].hp) events.add('disarm');
        if (b.act==='punch' && b.t>2) G.keys.add('ShiftRight');
        if (b.two && b.bonus>0) events.add('counter');
        const target = targets[4].st==='fly' ? targets[4] : targets.find(t => t.st==='fly');
        // Let the mech show its whole move set before finishing it.
        G.mouse.down = !!target && returned && (!b.two || events.has('salvo') || b.act==='beam');
        if (G.mouse.down) {
          const p = toScreen(target.p);
          G.mouse.nx = p.x / innerWidth * 2 - 1;
          G.mouse.ny = 1 - p.y / innerHeight * 2;
        }
        const forward=C.look.clone().sub(C.pos).normalize();
        const wasTransforming=b.act==='transform';
        step(1/30);
        if (wasTransforming || b.act==='transform' || (b.two && b.seq===0)) {
          const angle=forward.angleTo(C.look.clone().sub(C.pos));
          if (!(angle<.05)) throw Error('Transformation camera jumped by '+angle);
        }
        if (frame%12===0) { draw(); await new Promise(r=>setTimeout(r,0)); }
      }
      G.mouse.down=false;
      G.keys.clear();
      return { events:[...events], returned, finished:!G.mgDone, transformed:b.form===1, plates:b.broken, gone:b.gone };
    });
    console.log(result);
    for (const key of ['patrol','bank','crossfire','disarm','dodge','transform','punch','counter','beam','salvo','down']) {
      assert.ok(result.events.includes(key), key);
    }
    assert.equal(result.plates,4);
    assert.ok(result.gone);
    assert.ok(result.returned && result.transformed && result.finished);
    await page.waitForFunction(() => window.__G.stats.jet?.includes('Headwinds'));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

test().catch(e => { console.error(e); process.exitCode=1; });
