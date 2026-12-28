// Vietnam combat. Use the game's existing effects mixer and voice limits.
// Keep each event short enough for the 620 ms reload and the 170 ms drum chain.
export function valleyCues({clip, noise, tone}) {
  const near = d => 1 / (1 + Math.max(0,d - 6) / 32);
  const jitter = () => .9 + .2*Math.random();
  return {
    villagerSquish(pan=0, level=1, pitch=1) {
      // A soft rubber squeeze with a tiny squeak at the end.
      tone(315*pitch,.147,'sine',.135*level,{to:74*pitch,pan,atk:.008});
      noise(.096,.105*level,1510,{to:320,pan,atk:.009,type:'bandpass'});
      tone(470*pitch,.084,'sine',.056*level,{to:219*pitch,at:.042,pan,atk:.012});
    },
    villagerBoing(pan=0, level=1, pitch=1) {
      // The rebound winds up fast, overshoots, then wobbles to a stop.
      tone(176*pitch,.11,'sine',.103*level,{to:723*pitch,pan,atk:.044});
      tone(553*pitch,.14,'sine',.063*level,{to:286*pitch,at:.072,pan,atk:.015});
      tone(354*pitch,.17,'sine',.036*level,{to:481*pitch,at:.15,pan,atk:.014});
    },
    bullGun(heavy = false) {
      // Muzzle pressure, a single low reflection, then the breech sliding home.
      const rate = heavy ? .82 : 1.06;
      clip('cannon',heavy ? .31 : .25,{rate, vary:.043, cut:4400, wet:.19});
      clip('thud',heavy ? .32 : .19,{rate:rate*.94, low:true, at:.012});
      noise(.15,.48,3640,{to:680, atk:.001});
      noise(.29,heavy ? .38 : .24,740,{at:.085, atk:.025, to:210, pan:-.36});
      noise(.14,.15,2050,{at:.35, atk:.04, to:650, pan:.28, type:'bandpass'});
      clip('armor',.092,{rate:1.85, at:.49, cut:3000, pan:.25});
    },
    valleyBlast(size = 1, pan = 0, distance = 18) {
      // A short earth impact. Reserve the long rumble for the boss.
      const n = near(distance), level = (.38 + .62*n) * Math.min(1.3,size);
      clip('blast',.31*level,{rate:1.65-.22*size, pan, cut:520+2480*n, wet:.16});
      clip('thud',.27*level,{rate:1.18-.16*size, low:true, at:.024});
      noise(.54,.49*level,1100,{at:.05, to:165, atk:.023, pan:-pan*.48});
      if (size>1.6) clip('quake',.22*level,{low:true, at:.04});
    },
    bearAim(pan = 0) {
      // A ratcheting turret followed by a short lock click from that direction.
      noise(.33,.29,540,{to:1510, atk:.1, pan, type:'bandpass'});
      for (const at of [0,.12,.21]) {
        noise(.045,.33,2900,{to:650, at, pan, atk:.001});
        tone(510*jitter(),.063,'sine',.095,{at,pan,to:280});
      }
      clip('armor',.132,{rate:1.68,at:.48,pan,cut:2300});
    },
    bearGun(pan = 0, distance = 26, boss = false) {
      const n = near(distance);
      clip('shot',(.13+.21*n)*(boss ? 1.25 : 1),{rate:boss ? .48 : .67,pan,cut:710+n*2300,wet:.21});
      clip('thud',.09+.12*n,{rate:boss ? .85 : 1.26,pan:pan*.6,at:.017});
      noise(.34,.24*n,1280,{at:.072,atk:.025,pan,to:290});
    },
    bullHit(pan = 0) {
      clip('armor',.38,{rate:.79,pan:pan*.68,wet:.12});
      clip('thud',.17,{rate:1.3,low:true,at:.013});
      // Damped plate resonances inside the hull.
      const pitch = jitter();
      for (const hz of [185,317,693]) tone(hz*pitch,.24,'sine',.11,{pan:pan*.4,at:.009});
      noise(.21,.17,1860,{pan,at:.07,to:270});
    },
    bearHit(pan = 0, distance = 20) {
      const n = near(distance);
      clip('armor',.19+.15*n,{rate:1.18,pan,cut:2600+n*1500,wet:.19});
      clip('ping',.095,{rate:.87,pan,at:.035,cut:2300});
    },
    clayHit(pan = 0, distance = 12) {
      const n = near(distance);
      clip('thud',.2*n,{rate:1.37,pan});
      noise(.28,.58*n,1520,{to:180,pan,atk:.002});
      for (const at of [.054,.107,.19]) {
        noise(.068,.34*n,2700*jitter(),{to:460,at:at*jitter(),pan:pan*.8+Math.random()*.36-.18});
      }
    },
    woodBreak(pan = 0, distance = 9, large = false) {
      const n = near(distance), pitch = jitter();
      // Stagger short cracks and hollow knocks instead of a single impact.
      for (const [i,at] of [0,.026,.091,.176].entries()) {
        const v = n*(1-i*.17);
        noise(.083,.46*v,3800*pitch,{at,pan,atk:.001,to:540});
        tone((350-i*57)*pitch,.108,'sine',.18*v,{at,pan,to:145});
      }
      if (large) {
        clip('thud',.27*n,{rate:.87,pan,at:.14});
        noise(.66,.63*n,2200,{to:245,at:.13,atk:.07,pan});
      }
    },
    valleyIncoming(pan = 0) {
      noise(.83,.21,1160,{to:350,atk:.55,q:2.7,pan,type:'bandpass'});
    },
    bearWave(boss = false) {
      clip('hull',.13,{rate:boss ? .8 : 1.22,cut:1300});
      noise(.55,.24,440,{to:1180,atk:.19,pan:-.28});
      clip('armor',.16,{rate:.9,at:.25,pan:.32});
    }
  };
}

// Two independent looping sources. A firing order with unequal pulses gives
// the engine a rough idle. The links only move when the tank is travelling.
export function valleyMotor(ctx, bus) {
  if (!ctx) return null;
  const sr=24000;
  function loop(count, track) {
    const buffer=ctx.createBuffer(1,2*sr,sr), data=buffer.getChannelData(0);
    for (let beat=0;beat<count;beat++) {
      const start=Math.floor((beat+Math.random()*(track ? .24 : .04))*data.length/count);
      const level=(.79+.21*Math.random()) * (track ? 1 : [1,.64,.82,.55][beat%4]);
      let low=0;
      for (let i=0;i<sr*.12;i++) {
        const t=i/sr, w=2*Math.random()-1;
        low+=(w-low)*(track ? .28 : .062);
        const x=track
          ? (low + .21*Math.sin(4350*t) + .11*Math.sin(7400*t))*Math.exp(-t*102)
            + .39*low*Math.exp(-Math.abs(t-.022)*92) + .23*low*Math.exp(-t*22)
          : (.57*Math.sin(341*t)+.32*Math.sin(714*t)+1.19*low)*Math.exp(-t*27)
            + .46*low*Math.exp(-t*109);
        data[(start+i)%data.length]+=x*level*Math.min(1,i/18)*Math.min(1,(sr*.12-i)/96);
      }
    }
    const src=ctx.createBufferSource(), out=ctx.createGain();
    src.buffer=buffer; src.loop=true; out.gain.value=0;
    src.connect(out); out.connect(bus); src.start();
    return {src,out};
  }
  const engine=loop(80,false), links=loop(26,true);
  let stopped=false, prev=-1;
  return {
    set(speed) {
      if (stopped || Math.abs(prev-speed)<.006) return;
      const t=ctx.currentTime, glide=speed>prev ? .14 : .21;
      prev=speed;
      engine.src.playbackRate.setTargetAtTime(1+.76*speed,t,glide);
      engine.out.gain.setTargetAtTime(.106+.068*speed,t,glide);
      links.src.playbackRate.setTargetAtTime(.44+1.63*speed,t,.06);
      links.out.gain.setTargetAtTime(.125*speed,t,.055);
    },
    stop() {
      if (stopped) return;
      stopped=true;
      for (const {src,out} of [engine,links]) {
        out.gain.setTargetAtTime(0,ctx.currentTime,.053);
        src.stop(ctx.currentTime+.38);
      }
    }
  };
}
