// Run from the repository root with Node and Playwright (set CHROME_CHANNEL
// to chrome to use installed Chrome). No game server or microphone required.
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');

async function check() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let missing = true;
    await page.route('**/*', route => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file) return route.fulfill({ contentType: 'text/html', body: '<button>Play</button>' });
      if (/^[a-z-]+\.js$/.test(file)) return route.fulfill({ contentType: 'text/javascript', body: readFileSync(file) });
      if (!/^score\/(original|doc)[a-z]+\.ogg$/.test(file)) return route.abort();
      if (missing) return route.fulfill({ status: 404, body: 'missing' });
      return route.fulfill({ contentType: 'audio/ogg', body: readFileSync(file) });
    });
    await page.goto('http://localhost/');
    await page.evaluate(async () => {
      window.a = await import('./audio.js');
      document.querySelector('button').onclick = a.unlock;
    });
    await page.click('button');
    await page.waitForFunction(() => a.audioOn());
    const startup = await page.evaluate(() => {
      const { ac } = a.probe();
      Object.defineProperty(ac, 'currentTime', { value: 0, configurable: true });
      try { a.music('space'); a.audioTick(); } finally { delete ac.currentTime; }
      a.music(null);
      const ends = new Map();
      let peak = 0;
      for (const T of [OscillatorNode, AudioBufferSourceNode]) {
        const { start, stop } = T.prototype;
        T.prototype.start = function (...args) {
          if (this.context === ac) {
            ends.set(this, Infinity);
            peak = Math.max(peak, ends.size);
            this.addEventListener('ended', () => ends.delete(this));
          }
          return start.apply(this, args);
        };
        T.prototype.stop = function (t = 0) {
          if (ends.has(this)) ends.set(this, t);
          return stop.call(this, t);
        };
      }
      window.stats = () => ({ active: ends.size, peak });
      window.resetPeak = () => { peak = ends.size; };
      for (let i = 0; i < 12; i++) a.music(i % 2 ? 'trade' : 'boss');
      a.music(null);
      return { voices: ends.size, stale: [...ends.values()].filter(t => t > ac.currentTime + .4).length };
    });
    console.log('12 rapid changes', startup);
    assert.equal(startup.stale, 0);
    await page.evaluate(() => {
      const { ac, node } = a.probe(), meter = ac.createAnalyser();
      node.connect(meter);
      const wave = new Float32Array(meter.fftSize);
      window.peak = () => {
        meter.getFloatTimeDomainData(wave);
        return Math.max(...wave.map(Math.abs));
      };
      window.stall = ms => {
        const end = performance.now() + ms;
        while (performance.now() < end) {} // simulate a synchronous scene build
        return peak();
      };
      a.music('flight');
    });
    await page.waitForTimeout(2600);
    assert.ok(await page.evaluate(() => !a.probe().loop && a.probe().track === 'boss' && peak() > .001), 'missing-file fallback');
    await page.evaluate(() => a.music(null));
    await page.waitForTimeout(700);
    await page.waitForFunction(() => stats().active === 0);
    await page.evaluate(() => { resetPeak(); window.stopFire = a.startBurst(); });
    await page.waitForTimeout(320);
    const shot = await page.evaluate(() => ({ ...stats(), duringStall: stall(850) }));
    console.log('Held trigger', shot);
    assert.ok(shot.duringStall > .01 && shot.active === 1, 'uninterrupted fire from one source');
    const stress = await page.evaluate(async () => {
      for (let frame = 0; frame < 50; frame++) {
        for (let i = 0; i < 3; i++) {
          a.sfx.blast(1.4, .3); a.sfx.bigBlast(1.3, -.3); a.sfx.ping(); a.sfx.dirt(); a.sfx.armorHit(.3);
          if (frame % 4 === 0) a.sfx.crumble();
        }
        await new Promise(r => setTimeout(r, 40));
      }
      stopFire();
      return stats();
    });
    console.log('Overlapping impacts', stress);
    assert.ok(stress.peak < 150, 'bounded concurrent effects, including short fades');
    await page.waitForFunction(() => stats().active === 0, null, { timeout: 6000 });
    // Exercise the chapter-specific mix at the real reload cadence, including
    // overlapping secondary detonations and the directional turret warning.
    const valley = await page.evaluate(async () => {
      resetPeak();
      const motor = a.tankMotor();
      const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
      for (let i = 0; i < 4; i++) {
        const pan = i%2 ? -.7 : .7;
        motor.set(i/3);
        a.sfx.bullGun(i===3);
        a.sfx.bearAim(-pan);
        await wait(110);
        for (let j=0;j<8;j++) {
          a.sfx.woodBreak(pan,10,true);
          a.sfx.valleyBlast(1.15,pan,15);
        }
        await wait(170);
        a.sfx.valleyBlast(1.15,-pan,16);
        a.sfx.bearGun(-pan,24);
        await wait(340);
      }
      motor.stop();
      return { ...stats(), output:peak() };
    });
    console.log('Vietnam combat',valley);
    assert.ok(valley.peak < 100 && valley.output > .001 && valley.output < 1);
    await page.waitForFunction(() => stats().active === 0, null, { timeout: 6000 });
    // Tank chain reaction. One shell can hit a drum, collapse a hut and
    // topple multiple palms. The next cannon shot must still get through.
    const tank = await page.evaluate(async () => {
      resetPeak();
      const engine = a.tankMotor();
      engine.set(.9);
      for (let i = 0; i < 4; i++) {
        a.sfx.cannon();
        for (let j = 0; j < 12; j++) {
          const pan = j % 2 ? -.5 : .5;
          a.sfx.bigBlast(1.3, pan, 12);
          a.sfx.crack(); a.sfx.crumble(pan); a.sfx.dirt(pan);
          a.sfx.farBlast(pan); a.sfx.quake(.45, pan, .12);
        }
        await new Promise(r => setTimeout(r, 620));
      }
      engine.stop();
      return { ...stats(), output: peak() };
    });
    console.log('Tank chain reactions', tank);
    assert.ok(tank.peak < 100 && tank.output > .001, 'bounded tank effects with audible output');
    await page.waitForFunction(() => stats().active === 0, null, { timeout: 6000 });
    missing = false;
    const names = await page.evaluate(async () => Object.keys((await import('./tunes.js')).originalTracks));
    assert.equal(names.length, 12);
    for (const name of names) {
      await page.evaluate(name => a.music(name), name);
      await page.waitForFunction(name => a.probe().loop && a.probe().track === name, name, { timeout: 6000 });
    }
    assert.equal(await page.evaluate(() => a.getDocAudio()), false);
    await page.evaluate(() => a.setDocAudio(true));
    for (const name of [...names, 'flight', 'headwinds', 'overdrive']) {
      await page.evaluate(name => a.music(name), name);
      const key = 'doc' + (name === 'flight' ? 'boss' : name);
      await page.waitForFunction(key => a.probe().recording === key, key, { timeout: 6000 });
    }
    // Switch arrangements while the scene menu holds the audio clock.
    await page.evaluate(() => a.pauseAudio(true));
    await page.waitForFunction(() => !a.audioOn());
    await page.evaluate(() => {
      a.setDocAudio(false);
      a.setDocAudio(true);
      a.setDocAudio(false);
    });
    await page.waitForFunction(() => a.probe().recording === 'originalboss');
    assert.equal(await page.evaluate(() => a.audioOn()), false);
    await page.evaluate(() => a.pauseAudio(false));
    await page.waitForFunction(() => a.audioOn());
    await page.evaluate(() => a.music('trade'));
    await page.waitForFunction(() => a.probe().loop);
    await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => stall(7000) > .001), 'hallway music through a seven-second stall');
    await page.evaluate(() => a.pauseAudio(true));
    await page.waitForFunction(() => !a.audioOn());
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => a.audioOn()), false, 'honor game pause');
    await page.evaluate(() => a.pauseAudio(false));
    await page.waitForFunction(() => a.audioOn());
    await page.evaluate(() => a.probe().ac.suspend());
    await page.waitForFunction(() => a.audioOn(), null, { timeout: 3000 });
    await page.evaluate(() => {
      a.setMix('music', 0);
      window.release = a.startBurst();
      return a.probe().ac.close();
    });
    await page.waitForFunction(() => a.audioOn() && a.probe().loop, null, { timeout: 3000 });
    const restored = await page.evaluate(async () => {
      const { ac, node } = a.probe(), meter = ac.createAnalyser();
      node.connect(meter);
      const wave = new Float32Array(meter.fftSize);
      async function measure() {
        await new Promise(r => setTimeout(r, 300));
        meter.getFloatTimeDomainData(wave);
        return Math.max(...wave.map(Math.abs));
      }
      const firing = await measure();
      release();
      return { firing, stopped: await measure() };
    });
    assert.ok(restored.firing > .01 && restored.stopped < .001, 'held trigger survives replacement and releases cleanly');
    // Render every cue in isolation so a missing layer, bad frequency or
    // silent sample cannot hide under another effect or the score.
    const rendered = await page.evaluate(async () => {
      const effects = {
        ...a.sfx,
        voice: () => a.blip(325),
        alarmClock: a.clockAlarm,
        water: () => a.liquidLoop().set(.95, .4),
        soda: () => a.liquidLoop(1).set(.95, .7),
        skid: () => a.bellySkid().set(.83, 1),
        gunMotor: () => a.gunMotor().set(.9, true),
        tankMotor: () => a.tankMotor().set(.7),
        highwayCruise: () => a.highwaySound().set(.75, 0, false, false, true, 0),
        highwayBoost: () => a.highwaySound().set(1, 9, true, false, false, .5),
        railway: () => a.highwaySound().set(.75,0,false,false,false,0,{dz:0,x:-25.68,listener:0}),
        highwayScrape: () => a.sfx.roadHit(.26, -.7, true, 0, true),
        highwayFishtail: () => {
          a.sfx.roadHit(1, .18, false, .72);
          a.sfx.horn(2, .72, 1);
        },
        turbineHit: () => a.sfx.armorHit(-.35, true),
        dartMiss: () => a.sfx.dartHit(0),
        dartBull: () => a.sfx.dartHit(50, true)
      };
      for (const [name, play] of Object.entries(effects)) {
        const buffer = await a.bounce(() => play(), 4.5);
        for (let channel=0; channel<2; channel++) {
          let peak = 0;
          for (const sample of buffer.getChannelData(channel)) peak = Math.max(peak, Math.abs(sample));
          if (!(peak > .0001 && peak < 1)) throw Error(name + ' channel ' + channel + ' peak ' + peak);
        }
      }
      return Object.keys(effects).length;
    });
    console.log('Audible stereo effect renders', rendered);
    assert.deepEqual(errors, []);
    console.log('Passed all 12 original and 14 Doc loops, live fallback, hallway, pause and audio recovery');
  } finally {
    await browser.close();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
