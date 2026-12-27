// The score has pre-rendered Opus loops and a live sequencer fallback. Effects are synthesized locally.
import { renderTake } from './takes.js';
import * as Guns from './guns.js';
let last = null; export const probe = () => ({ ac, node: last, LV, mix, low: kit && kit.low, track: cur, loop: !!player?.source }); // for sound checks
let ac = null, master, mix, duckBus, musicBus, sfxBus, effectsOut, noiseBuf, verb, muted = false, volume = .8, lvl = 1;
const loud = () => muted ? 0 : volume;
let paused = false;
const levels = { music: 80, effects: 80 };
for (const key of Object.keys(levels)) {
  try {
    const value = localStorage.getItem('zekMix.' + key);
    if (value !== null && +value >= 0 && +value <= 100) levels[key] = +value;
  } catch {}
}
export const getMix = () => ({ ...levels });
export function setMix(key, value) {
  if (!Object.hasOwn(levels, key) || !Number.isFinite(value)) return;
  levels[key] = Math.min(100, Math.max(0, value));
  try { localStorage.setItem('zekMix.' + key, String(levels[key])); } catch {}
  if (!ac) return;
  const gain = key === 'music' ? musicBus.gain : effectsOut.gain;
  gain.setTargetAtTime(levels[key] / 80 * (key === 'music' ? .34 : 1), ac.currentTime, .02);
}
export function pauseAudio(value) {
  paused = value;
  if (!ac) return;
  const action = paused || document.hidden ? ac.suspend() : ac.resume();
  action.catch(() => {}); // A gesture will retry if the browser blocked resume.
}
export function unlock() {
  if (paused || document.hidden) return;
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => { }); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ac = new A({ latencyHint: 'interactive' }); build(); warmGuns(); }
  catch (err) { ac?.close().catch(() => {}); ac = master = duckBus = null; console.warn('Audio unavailable', err); }
}
// Everything meets in `mix`, is evened out by a gentle equaliser, held together by a compressor, caught by a limiter, and only then turned up or down.
function build() {
  mix = ac.createGain(); master = ac.createGain(); master.gain.value = loud(); const eq = (type, f, gain, q = .8) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; b.Q.value = q; return b; };
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .012; comp.release.value = .26; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 20; lim.knee.value = 3; lim.attack.value = .003; lim.release.value = .24; /* slow enough not to follow the bass wave by wave, which is what makes it crackle */ const soft = ac.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x), k = .72; cv[i] = Math.sign(x) * (a < k ? a : k + (.97 - k) * Math.tanh((a - k) / (.97 - k))); } soft.curve = cv; soft.oversample = '2x'; const half = ac.createGain(); half.gain.value = .5;
  [mix, eq('highpass', 30, 0, .7), eq('lowshelf', 95, 1.5), eq('peaking', 330, -2.5), eq('peaking', 2600, 1), eq('highshelf', 7000, -2.5), comp, lim, half, soft, master, ac.destination].reduce((a, b) => (a.connect(b), b)); last = master;
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  musicBus = ac.createGain(); musicBus.gain.value = .34 * levels.music / 80; duckBus = ac.createGain(); musicBus.connect(duckBus); duckBus.connect(mix);
  effectsOut = ac.createGain();
  effectsOut.gain.value = levels.effects / 80;
  effectsOut.connect(mix);
  sfxBus = ac.createGain(); sfxBus.gain.value = .55; sfxBus.connect(effectsOut);
  // a room for everything to sit in
  const len = ac.sampleRate * 2.4 | 0, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += (Math.random() * 2 - 1 - lp) * (.75 - k * .6); b[i] = lp * Math.pow(1 - k, 2.6); } }
  verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .55; verb.connect(vg); vg.connect(musicBus);

}
// A hidden page draws nothing, so hold the sound there too instead of letting the queued music run on by itself.
document.addEventListener('visibilitychange', () => pauseAudio(paused));
export const audioOn = () => !!ac && ac.state === 'running';
const turn = () => { if (master) master.gain.setTargetAtTime(loud(), ac.currentTime, .015); };
export function setMuted(m) { muted = m; turn(); }
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); turn(); }
// Renders a sound to a buffer without playing it, to measure how loud it really is.
export async function bounce(fn, sec = 3) {
  const keep = [ac, master, mix, duckBus, musicBus, sfxBus, effectsOut, noiseBuf, verb, last, kit, volume, muted, base, deep, beat], c = new OfflineAudioContext(2, 48000 * sec, 48000); ac = c; kit = null; deep = []; volume = .8; muted = false; base = .4;
  try { build(); fn(); } finally { [ac, master, mix, duckBus, musicBus, sfxBus, effectsOut, noiseBuf, verb, last, kit, volume, muted, base, deep, beat] = keep; } return c.startRendering();
}
function shape(g, vol, t, atk, d, pan, bus) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(atk, d * .9));
  g.gain.exponentialRampToValueAtTime(Math.min(.0008, vol * .05), t + d);
  g.gain.linearRampToValueAtTime(0, t + d + .006);
  if (pan && g.context.createStereoPanner) {
    const p = g.context.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p); p.connect(bus || sfxBus);
  } else g.connect(bus || sfxBus);
}
function tone(f, d = .1, type = 'square', vol = .3, { to, at = 0, bus, atk = .004, pan = 0 } = {}) {
  if (!ac || !(vol > 0)) return; if (!bus) vol *= lvl; const ctx = bus?.context || ac, t = bus ? at : clk() + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  shape(g, vol, t, atk, d, pan, bus);
  o.connect(g); o.start(t); o.stop(t + d + .03);
}
function noise(d = .2, vol = .3, f = 1200, { type = 'lowpass', to, at = 0, bus, q = 1, atk = .004, pan = 0 } = {}) {
  if (!ac || !(vol > 0)) return; if (!bus) vol *= lvl; const ctx = bus?.context || ac, t = bus ? at : clk() + at, s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  shape(g, vol, t, atk, d, pan, bus);
  s.connect(b); b.connect(g); s.start(t, Math.random() * .5); s.stop(t + d + .03);
}
// Gunfire has its own path: a fast limiter straight to the output, so it stays loud and rough without clipping.
// Keep the buffers across scene changes. Never block input waiting for a whole kit.
let kit = null; const takes = {}, WANT = [['shot', 7], ['ping', 8], ['thud', 3], ['tail', 1], ['hull', 1], ['cannon', 2], ['blast', 4], ['quake', 2]];
for (const [name] of WANT) takes[name] = [];
function storeTake({ name, channels, rate }) {
  const b = ac.createBuffer(channels.length, channels[0].length, rate);
  channels.forEach((data, i) => b.copyToChannel(data, i));
  takes[name].push(b);
}
function warmGuns() {
  // A blocked worker still leaves a playable kit on restricted web hosts.
  const fallback = () => {
    const next = WANT.find(([name, count]) => takes[name].length < count);
    if (!next) return;
    const [name] = next;
    storeTake(renderTake(name, takes[name].length, ac.sampleRate));
    setTimeout(fallback, 140);
  };
  try {
    const worker = new Worker(new URL('./gun-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => storeTake(e.data);
    worker.onerror = () => { worker.terminate(); setTimeout(fallback, 0); };
    worker.postMessage({ want: WANT, sampleRate: ac.sampleRate });
  } catch { setTimeout(fallback, 0); }
}
export function loadGuns() {
  if (kit || !ac) return kit;
  const lim = ac.createDynamicsCompressor(), out = ac.createGain(), inp = ac.createGain(); lim.threshold.value = -9; lim.ratio.value = 14; lim.knee.value = 4; lim.attack.value = .001; lim.release.value = .07; out.gain.value = .8; inp.connect(lim); lim.connect(out); out.connect(effectsOut);
  // The low end has its own path: rumble no speaker can play is cut, then a slow leveller keeps a pile-up of explosions as deep as one.
  const low = ac.createGain(), hp = ac.createBiquadFilter(), lev = ac.createDynamicsCompressor(), lp = ac.createBiquadFilter(), lo = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 36; hp.Q.value = .8; lp.type = 'lowpass'; lp.frequency.value = 1400; lev.threshold.value = -14; lev.knee.value = 8; lev.ratio.value = 10; lev.attack.value = .012; lev.release.value = .32; lo.gain.value = .62; [low, hp, lev, lp, lo, effectsOut].reduce((a, b) => (a.connect(b), b));
  // Short, asymmetric early reflections for weapon hits. The long tail is
  // already in the takes. Avoid initializing a second long convolver on fire.
  const room = ac.createBiquadFilter();
  room.frequency.value = 3200;
  for (const [seconds, side] of [[.044, -.61], [.081, .61]]) {
    const delay = ac.createDelay(.1), wet = ac.createGain();
    delay.delayTime.value = seconds;
    wet.gain.value = .115;
    room.connect(delay); delay.connect(wet);
    if (ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = side; wet.connect(p); p.connect(effectsOut);
    } else wet.connect(effectsOut);
  }
  return kit = { inp, low, room, ...takes };
}
let deep = []; // the long rumbles still sounding: a new one takes over from the old
function clip(name, vol = 1, { rate = 1, vary = .06, pan = 0, at = 0, cut = 0, wet = 0, low = false } = {}) {
  if (!ac || !loadGuns()) return;
  const L = kit[name];
  if (!L.length) {
    if (ac instanceof OfflineAudioContext) storeTake(renderTake(name, 0, ac.sampleRate));
    else {
      // An immediate jump can beat the worker. Give impact feedback on this frame.
      const bright = name === 'ping' || name === 'shot';
      tone(bright ? 590 : 122, .16, 'triangle', vol * .58, { to: bright ? 270 : 53, pan, at });
      noise(.19, vol * .66, bright ? 4300 : 860, { to: 185, pan, at });
      return;
    }
  }
  const s = ac.createBufferSource(), g = ac.createGain(), t = clk() + at; s.buffer = L[Math.floor(Math.random() * L.length)]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol * lvl; let n = s;
  if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n.connect(f); n = f; } if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; } n.connect(g); g.connect(low ? kit.low : kit.inp); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(kit.room); } s.start(t); if (name === 'quake') { deep = deep.filter(q => q.ac === ac); for (const q of deep) q.g.gain.setTargetAtTime(q.v * .12, t, .05); deep = [...deep.slice(-3), { g, v: vol * lvl, ac }]; }
  return s;
}
// Schedule ahead while the trigger is held, without tying the sound to
// individual animation frames. Only cancel rounds that have not yet begun.
export function startBurst(period) {
  if (!ac) return () => {};
  let next = ac.currentTime, queue = [];
  function pump() {
    if (!audioOn()) return;
    const now = ac.currentTime;
    queue = queue.filter(q => q.at > now);
    if (levels.effects && next > now) {
      const gain = duckBus.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(.82, now, .03);
      gain.setTargetAtTime(1, now + .14, .18);
    }
    next = Math.max(next, now);
    while (next < now + .18) {
      queue.push({ at: next, sounds: sfx.gat(next - now) });
      next += period;
    }
  }
  pump();
  const timer = setInterval(pump, 60);
  return () => {
    clearInterval(timer);
    for (const q of queue) if (q.at > ac.currentTime)
      for (const sound of q.sounds) if (sound) sound.stop();
    queue = [];
  };
}

// Use the audio clock for motor acceleration, modulation and shutdown.
// Avoid queuing the same parameter changes on every display refresh.
function motor(diesel) {
  if (!ac || (!diesel && !loadGuns())) return null;
  const ctx = ac, amp = ctx.createGain(), filter = ctx.createBiquadFilter(), out = ctx.createGain();
  const voices = diesel ? [['sawtooth', 1, .46], ['triangle', .5, .32], ['square', 2.02, .15]]
    : [['sawtooth', 1, .44], ['triangle', 1.012, .35], ['sawtooth', 3, .16]];
  const tones = voices.map(([type, ratio, level]) => {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.value = (diesel ? 48 : 35) * ratio;
    v.gain.value = level; o.connect(v); v.connect(amp); o.start();
    return { o, ratio };
  });
  const grit = ctx.createBufferSource(), hiss = ctx.createGain();
  grit.buffer = noiseBuf; grit.loop = true; hiss.gain.value = diesel ? .31 : .13;
  grit.connect(hiss); hiss.connect(amp); grit.start();
  const pulse = ctx.createOscillator(), depth = ctx.createGain();
  pulse.type = 'triangle'; pulse.frequency.value = diesel ? 8 : 6;
  depth.gain.value = diesel ? .39 : .26; amp.gain.value = .63;
  pulse.connect(depth); depth.connect(amp.gain); pulse.start();
  filter.type = diesel ? 'lowpass' : 'bandpass'; filter.Q.value = .78;
  filter.frequency.value = diesel ? 215 : 390;
  if (diesel) amp.connect(filter);
  else {
    const sh = ctx.createWaveShaper();
    sh.curve = Guns.crush; amp.connect(sh); sh.connect(filter);
  }
  filter.connect(out); out.gain.value = 0; out.connect(diesel ? sfxBus : kit.inp);
  let off = false, prev = -1, firing;
  return {
    set(v, hot = false) {
      if (off || (Math.abs(prev - v) < .006 && hot === firing)) return;
      const t = ctx.currentTime, glide = diesel ? .115 : v > prev ? .04 : .08;
      prev = v; firing = hot;
      const f = diesel ? 48 + v * 46 : 35 + v * 132;
      for (const { o, ratio } of tones) o.frequency.setTargetAtTime(f * ratio, t, glide);
      pulse.frequency.setTargetAtTime(diesel ? 8 + 15 * v : 6 + 29 * v, t, glide);
      filter.frequency.setTargetAtTime(diesel ? 245 + v * 680 : 390 + v * 1780, t, glide);
      out.gain.setTargetAtTime(diesel ? .19 + v * .14 : Math.max(0, v - .13) * (hot ? .15 : .095), t, glide);
    },
    stop() {
      if (off) return;
      off = true;
      const t = ctx.currentTime;
      out.gain.setTargetAtTime(0, t, diesel ? .075 : .035);
      for (const { o } of tones) o.stop(t + .55);
      pulse.stop(t + .55); grit.stop(t + .55);
    }
  };
}
export const gunMotor = () => motor(false);
export const tankMotor = () => motor(true);

export function blip(pitch) {
  const f = pitch * (.97 + Math.random() * .11);
  tone(f, .071, 'triangle', .166, { to: f * .89, atk: .006 });
  tone(f * 2, .037, 'sine', .056, { to: f * 2.18, atk: .005 });
}
export const sfx = {
  // Soft sole first, followed by a short ring from the metal tread.
  footfall: (side = 0) => {
    const f = 121 + Math.random() * 15;
    tone(f, .108, 'triangle', .18, { to: 62, pan: side });
    noise(.076, .29, 1350, { to: 280, pan: side, atk: .002 });
    tone(f * 4.1, .139, 'sine', .052, { at: .011, pan: side });
  },
  tick: () => {
    tone(980, .046, 'triangle', .19, { to: 750, atk: .001 });
    noise(.018, .14, 3200, { type: 'bandpass', atk: .001 });
  },
  go: () => {
    [440, 660, 880].forEach((f, i) => {
      const at = i * .09;
      tone(f, i === 2 ? .26 : .12, 'triangle', .43, { at });
      tone(f * 2, .09, 'sine', .12, { at, pan: (i - 1) * .24 });
    });
    tone(220, .21, 'sine', .21, { at: .18, to: 208 });
  },
  whoosh: () => {
    noise(.34, .35, 420, { type: 'bandpass', to: 3600, atk: .085, pan: -.28 });
    noise(.25, .21, 2650, { type: 'bandpass', to: 350, atk: .04, at: .09, pan: .32 });
  },
  slam: () => {
    tone(143, .5, 'triangle', .56, { to: 43 });
    noise(.32, .55, 2450, { to: 140, atk: .002 });
    [220, 277, 330].forEach((f, i) => tone(f, .56, 'triangle', .19, { at: .012 * i, pan: (i - 1) * .24 }));
    noise(.34, .23, 950, { type: 'bandpass', to: 280, at: .076 });
  },
  table: () => {
    tone(112, .31, 'sine', .74, { to: 47 });
    tone(224, .16, 'triangle', .43, { to: 154 });
    noise(.095, .8, 1050, { to: 170, atk: .002 });
    noise(.028, .42, 3600, { atk: .001 });
    // Loose objects bounce at progressively shorter intervals.
    [.038, .1, .14, .164].forEach((at, i) => tone(1380 + Math.random() * 970, .16, 'sine', .08 / (i + 1), { at, pan: i % 2 ? .24 : -.18 }));
  },
  good: () => {
    tone(660, .1, 'triangle', .43);
    tone(990, .18, 'triangle', .4, { at: .07 });
    tone(1980, .14, 'sine', .095, { at: .075 });
  },
  bad: () => {
    tone(210, .27, 'triangle', .33, { to: 94 });
    tone(317, .19, 'sawtooth', .12, { to: 132 });
    tone(143, .14, 'triangle', .2, { at: .14, to: 82 });
  },
  stepper: () => {
    const f = 184 + Math.random() * 56;
    // Accelerate the carriage, coast, then tick against the end stop.
    tone(f, .24, 'sawtooth', .029, { to: f * 1.85, atk: .043, pan: -.24 });
    tone(f * 1.85, .27, 'triangle', .045, { to: f * .78, at: .19, atk: .05, pan: .26 });
    noise(.44, .032, 1400, { type: 'bandpass', q: 2, to: 2650, atk: .13 });
    noise(.043, .061, 1600, { at: .413, pan: .26 });
  },
  quack: () => {
    const f = 490 + Math.random() * 60;
    [0, .16].forEach((at, i) => {
      const reed = f * (i ? .86 : 1);
      tone(reed, .14, 'sawtooth', .21, { at, to: reed * .57, atk: .015 });
      tone(reed * 2, .105, 'triangle', .14, { at, to: reed * 1.46, atk: .012 });
      noise(.1, .3, 1650, { type: 'bandpass', q: 4, to: 900, at });
    });
  },
  coin: () => {
    tone(988, .074, 'triangle', .3);
    tone(1319, .26, 'sine', .28, { at: .06 });
    tone(3195, .15, 'sine', .09, { at: .061 });
  },
  cash: () => {
    noise(.07, .36, 1800, { to: 460 });
    [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i === 4 ? .25 : .1, 'triangle', .23, { at: i * .045, pan: .11 * (i - 2) }));
    tone(2980, .18, 'sine', .076, { at: .18 });
  },
  hit: () => {
    const f = 195 + Math.random() * 80;
    noise(.069, .23, 1470, { to: 310, atk: .001 });
    tone(f, .076, 'sine', .061, { to: 96, atk: .002 });
  },
  fire: () => {
    noise(.27, .31, 870, { to: 2350, atk: .019 });
    tone(288, .22, 'triangle', .13, { to: 80 });
    noise(.08, .1, 3750, { type: 'bandpass', at: .061, to: 1500 });
  },
  ice: () => {
    noise(.15, .26, 3000, { type: 'bandpass', to: 760 });
    [1050, 1580, 2100, 3150].forEach((f, i) => tone(f, .23, 'sine', .15, { at: i * .027, to: f * 1.03, pan: i % 2 ? .38 : -.38 }));
  },
  zap: () => {
    const f = 1170 + Math.random() * 160;
    tone(f, .122, 'triangle', .13, { to: 170, atk: .002 });
    noise(.041, .135, 3400, { type: 'bandpass', to: 820, q: 2, atk: .001 });
  },
  dash: () => {
    noise(.16, .27, 2600, { type: 'bandpass', to: 500, atk: .011, pan: -.21 });
    noise(.135, .23, 820, { type: 'bandpass', to: 280, at: .038, pan: .27 });
  },
  boom: () => {
    noise(.087, .54, 3200, { to: 460, atk: .002 });
    tone(108, .72, 'sine', .56, { to: 39 });
    noise(.94, .67, 970, { to: 135, atk: .016 });
    noise(.75, .33, 580, { to: 180, at: .121, pan: -.34 });
    noise(.76, .32, 710, { to: 110, at: .17, pan: .39 });
  },
  death: () => {
    [220, 208, 196, 147].forEach((f, i) => {
      const at = i * .28;
      tone(f, .6, 'triangle', .34, { at, to: i === 3 ? 119 : f * .97 });
      tone(f * 2.01, .45, 'sawtooth', .093, { at, to: i === 3 ? 238 : f * 1.94, atk: .034 });
    });
    tone(73.5, .58, 'sine', .2, { at: .84, to: 56 });
  },
  drop: () => {
    [880, 1109, 1319].forEach((f, i) => {
      tone(f, .76, 'sine', .25, { at: i * .06, pan: (i - 1) * .27 });
      tone(f * 2, .48, 'sine', .15, { at: i * .06 });
    });
    noise(.57, .11, 2100, { type: 'bandpass', to: 4500, atk: .14 });
  },
  node: () => {
    [392, 523, 659, 988].forEach((f, i) => tone(f, .61, 'sine', .23, { at: i * .05, pan: (i - 1.5) * .15 }));
    tone(147, .33, 'triangle', .32, { to: 98 });
    noise(.2, .13, 1500, { type: 'bandpass', to: 4400, atk: .035 });
  },
  magic: () => {
    [523, 659, 784, 988, 880, 1047, 1319, 1568, 1976, 1760, 2093, 2637].forEach((f, i) => {
      tone(f, .31, 'sine', .13, { at: i * .045, pan: .42 * Math.sin(i * 1.22) });
    });
    noise(.8, .14, 1050, { type: 'bandpass', to: 5200, atk: .27 });
  },
  inflate: () => {
    tone(125, .93, 'triangle', .3, { to: 411, atk: .09 });
    noise(.91, .19, 800, { type: 'bandpass', to: 2400, atk: .28 });
    tone(258, .59, 'triangle', .22, { at: .33, to: 590, atk: .15 });
    tone(702, .17, 'sine', .29, { at: .9, to: 1130 });
  },
  steam: () => {
    noise(1.08, .53, 4600, { type: 'bandpass', q: .55, to: 1800, atk: .08, pan: -.21 });
    noise(.82, .27, 1750, { type: 'bandpass', to: 3600, at: .048, atk: .12, pan: .23 });
    tone(1200, .61, 'sine', .066, { to: 940, atk: .094 });
  },
  breathIn: () => {
    noise(.3, .2, 760, { type: 'bandpass', to: 2500, atk: .125 });
    noise(.22, .14, 1700, { type: 'bandpass', q: 2, to: 3200, atk: .094, at: .063 });
  },
  breathOut: (n = 1) => {
    const f = 108 + n * 24;
    noise(.455, .4, 1580, { type: 'bandpass', to: 490, atk: .056 });
    tone(f, .44, 'triangle', .145, { to: f * 1.45, atk: .045 });
    noise(.34, .23, f * 4, { type: 'bandpass', q: 4, to: f * 6, atk: .1, at: .09 });
  },
  squeak: (at = 0) => {
    const f = 812 + Math.random() * 350;
    tone(f, .078, 'triangle', .103, { to: f * 1.48, at, atk: .009 });
    tone(f * 1.38, .054, 'triangle', .065, { to: f * .94, at: at + .035 });
    noise(.074, .078, 1850, { type: 'bandpass', q: 3, at });
  },
  plug: () => {
    tone(280, .075, 'sine', .51, { to: 885 });
    noise(.033, .36, 2960, { at: .045, atk: .001 });
    tone(195, .08, 'triangle', .22, { at: .049, to: 114 });
  },
  bark: () => {
    const f = 355 + Math.random() * 45;
    [0, .19].forEach((at, i) => {
      const pitch = f * (i ? .9 : 1);
      tone(pitch, .13, 'triangle', .33, { to: pitch * .43, at, atk: .01 });
      tone(pitch * 2.04, .092, 'sawtooth', .125, { to: pitch, at, atk: .012 });
      noise(.123, .38, 1450, { type: 'bandpass', to: 640, at });
    });
  },
  pour: () => {
    noise(.14, .102, 1680, { type: 'bandpass', q: 2.2, to: 955, atk: .014 });
    tone(425 + Math.random() * 250, .071, 'sine', .018, { at: .023, to: 935 });
  },
  kibble: () => {
    const f = 1400 + Math.random() * 1050;
    noise(.038, .173, f, { type: 'bandpass', q: 2.7, atk: .001 });
    tone(f * .48, .046, 'triangle', .048, { at: .017, to: f * .38, atk: .001 });
  },
  ring: () => {
    // Alternating bell strikes overlap just enough to keep the phone ringing.
    for (const turn of [0, .7]) for (let i = 0; i < 6; i++) {
      const at = turn + i * .06, f = i % 2 ? 824 : 1040;
      tone(f, .112, 'sine', .209, { at, atk: .002 });
      tone(f * 2.46, .081, 'sine', .073, { at, atk: .002 });
    }
  },
  hang: () => {
    tone(520, .18, 'sine', .26, { to: 501 });
    tone(389, .27, 'sine', .26, { at: .2, to: 366 });
    noise(.044, .22, 2150, { at: .342, to: 630, atk: .001 });
    tone(185, .09, 'triangle', .16, { at: .345, to: 115 });
  },
  crack: () => {
    noise(.033, .65, 5600, { to: 1700, atk: .001 });
    tone(1580, .068, 'triangle', .26, { to: 485, atk: .001 });
    tone(824, .14, 'sine', .13, { at: .022 });
    noise(1.06, .36, 5600, { type: 'bandpass', q: .59, to: 2740, at: .04, atk: .02 });
  },
  clink: () => {
    // Two slightly different glasses, one on each side of the table.
    for (const pan of [-.27, .27]) {
      const k = pan < 0 ? 1 : 1.036, at = pan < 0 ? 0 : .005;
      tone(1540 * k, .72, 'sine', .193, { at, pan, atk: .001 });
      tone(2410 * k, .63, 'sine', .158, { at, pan, atk: .001 });
      tone(3920 * k, .36, 'sine', .071, { at, pan, atk: .001 });
    }
    noise(.032, .36, 4900, { atk: .001 });
    tone(203, .088, 'sine', .31, { to: 94 });
  },
  gulp: () => {
    const f = 152 + Math.random() * 44;
    tone(f, .108, 'sine', .43, { to: f * 2.1, atk: .009 });
    noise(.091, .35, 890, { type: 'bandpass', q: 2, to: 460, atk: .012 });
    tone(f * 2.4, .065, 'sine', .18, { at: .066, to: f * .93 });
  },
  chop: () => {
    noise(.055, .31, 2860, { to: 520, atk: .002 });
    tone(210 + Math.random() * 43, .072, 'triangle', .16, { to: 110, at: .008 });
    noise(.028, .22, 1340, { at: .022, atk: .001 });
  },
  sizzle: () => {
    // One short grain per call. Sustained frying is a stream of these.
    const pop = Math.random() < .27;
    noise(pop ? .058 : .196, pop ? .164 : .126, 3450 + Math.random() * 2790,
      { type: 'bandpass', q: pop ? 1.3 : .65, atk: pop ? .001 : .011, to: 2380 });
  },
  key: () => {
    noise(.024, .15, 3200, { type: 'bandpass', to: 1700, atk: .001 });
    tone(630 + Math.random() * 180, .039, 'triangle', .079, { to: 412, at: .01, atk: .001 });
  },
  splash: () => {
    noise(.49, .43, 2040, { to: 408, atk: .012 });
    noise(.31, .24, 3750, { type: 'bandpass', to: 1100, at: .045, atk: .04 });
    for (let i = 0; i < 5; i++) {
      const f = 290 + Math.random() * 580;
      tone(f, .096, 'sine', .126 - i * .011, { at: .045 + i * .053 + Math.random() * .024, to: f * 1.65, pan: Math.random() - .5 });
    }
  },
  thunk: () => {
    noise(.053, .58, 1160, { to: 430, atk: .001 });
    tone(169, .117, 'sine', .407, { to: 75 });
    tone(369, .078, 'triangle', .165, { to: 284, at: .019 });
  },
  dart: () => {
    noise(.155, .45, 4180, { type: 'bandpass', to: 840, q: 1.05, atk: .014, pan: -.2 });
    tone(1420, .107, 'triangle', .085, { to: 560, atk: .017, pan: .17 });
  },
  dartHit: () => {
    tone(144, .195, 'sine', .8, { to: 55 });
    noise(.052, .93, 1760, { to: 320, atk: .001 });
    noise(.018, .42, 5130, { atk: .001 });
    // The shaft vibrates as the board absorbs the impact.
    const f = 342 + Math.random() * 50;
    for (let i = 0; i < 4; i++) tone(f, .057, 'triangle', .18 * .64 ** i, { at: .02 + i * .038, to: f * (i % 2 ? 1.1 : .84) });
  },
  bull: () => {
    tone(110, 1.32, 'sine', .67, { to: 65 });
    for (const [f, v] of [[196, .26], [523, .18], [741, .12], [1187, .09]]) tone(f, 1.55, 'sine', v, { atk: .012 });
    noise(.24, .5, 2600, { to: 250 });
    tone(435, .53, 'triangle', .22, { to: 1630, at: .053, atk: .099 });
    [784, 988, 1175, 1568, 1175, 1568, 1976, 2349].forEach((f, i) => {
      tone(f, i === 7 ? .49 : .23, 'triangle', .18, { at: .5 + i * .065, pan: i % 2 ? .25 : -.25 });
    });
    noise(1.27, .29, 1250, { type: 'bandpass', q: .6, atk: .25, at: .29 });
  },
  ton80: () => {
    // Three short horn blasts, then hold the fourth over the crowd.
    for (const at of [0, .24, .48, .78]) {
      const d = at < .78 ? .21 : 1.04;
      for (const [f, v, pan] of [[233, .18, 0], [466, .16, -.25], [587, .14, .28], [699, .12, -.15]]) {
        tone(f, d, 'sawtooth', v, { at, to: f * .967, atk: d * .16, pan });
      }
      noise(d, .13, 1670, { type: 'bandpass', q: 1.6, at });
    }
    tone(94, .81, 'sine', .72, { to: 40 });
    for (let i = 0; i < 9; i++) {
      const at = .8 + i * .2, strong = i % 2 === 0;
      tone(134, .183, 'sine', strong ? .61 : .35, { to: 53, at });
      noise(.084, strong ? .38 : .57, strong ? 1100 : 2470, { at, to: 620, pan: strong ? -.17 : .18 });
    }
    noise(3, .52, 1200, { type: 'bandpass', q: .55, atk: .48, pan: -.32 });
    noise(2.57, .33, 2180, { type: 'bandpass', q: .78, atk: .71, at: .2, pan: .36 });
    [466, 587, 699, 932, 1175].forEach((f, i) => tone(f, .49, 'triangle', .19, { at: 1.85 + i * .09 }));
  },
  chalk: () => {
    [0, .068, .166, .244].forEach((at, i) => {
      noise(i % 2 ? .064 : .082, .172, 3450 + Math.random() * 1300, { type: 'bandpass', q: 2.4, at, to: i % 2 ? 2400 : 5150, atk: .009 });
    });
    tone(1610, .061, 'sine', .032, { at: .169, to: 2170, atk: .014 });
  },
  cheer: () => {
    for (const pan of [-.45, .45]) {
      noise(1.62, .25, pan < 0 ? 1100 : 1610, { type: 'bandpass', q: .69, atk: pan < 0 ? .21 : .32, to: 890, pan });
      tone(580 + Math.random() * 200, .46, 'triangle', .068, { at: pan < 0 ? .068 : .29, atk: .082, to: 1030, pan });
    }
    for (let i = 0; i < 8; i++) {
      noise(.073, .19, 1750 + Math.random() * 940, { at: .1 + i * .109 + Math.random() * .06, to: 770, pan: Math.random() - .5 });
    }
  },
  horn: () => {
    // Let the crash speak before the two reeds bite.
    const k = .97 + Math.random() * .06;
    for (const [f, at] of [[370, .026], [466, .043]]) {
      tone(f * k, .31, 'sawtooth', .12, { at, atk: .036, to: f * k * .93 });
      tone(2 * f * k, .25, 'triangle', .065, { at, atk: .048, to: f * k * 1.9 });
    }
  },
  engine: () => {
    noise(.16, .44, 1150, { to: 380 });
    tone(62, .96, 'triangle', .29, { to: 170, atk: .12 });
    tone(125, .95, 'sawtooth', .13, { to: 343, atk: .17 });
    noise(1.25, .43, 320, { type: 'bandpass', q: .7, to: 1350, atk: .48 });
    tone(101, .79, 'triangle', .21, { at: .54, to: 68, atk: .09 });
  },
  jet: () => {
    // Turbine whine, wide exhaust and receding wake.
    tone(142, 2.3, 'triangle', .105, { to: 360, atk: .55 });
    tone(562, 2.3, 'sine', .048, { to: 1390, atk: .86 });
    for (const pan of [-.55, .55]) noise(2.7, .41, 340, { type: 'bandpass', to: 2150, q: .7, atk: 1.05, pan });
    noise(2.23, .46, 1430, { at: 1.06, atk: .24, to: 145 });
    tone(251, 1.6, 'triangle', .092, { at: 1.12, atk: .14, to: 82 });
  },
  gat: (at = 0) => {
    // 58 ms between rounds. Keep the bolt in the buffered shot.
    const heavy = beat++ % 2 === 0;
    const shot = clip('shot', heavy ? 1.24 : 1.15, { rate: heavy ? .99 : 1.05, vary: .037, at });
    const bass = heavy && clip('thud', .76, { rate: 1.18, vary: .04, at: at + .009, low: true });
    return [shot, bass];
  },
  gatTail: () => {
    clip('tail', .79, { rate: 1.16, vary: .05, wet: .34 });
    noise(.086, .47, 3100, { type: 'bandpass', to: 880, at: .037 });
    tone(701, .115, 'triangle', .29, { at: .04, to: 654 });
  },
  ping: (pan = 0) => clip('ping', .93, { rate: 1.14, vary: .09, pan, wet: .08 }),
  blast: (size = 1, pan = 0) => {
    clip('blast', Math.min(1.34, size), { rate: 1.36 - size * .24, pan: pan * .77, wet: .29 });
    clip('ping', .53 * size, { rate: .74, pan, vary: .15, at: .075 });
    clip('thud', 1.14 * Math.min(1.32, size), { rate: 1.11 - size * .17, low: true, at: .017 });
    if (size > 1.2) clip('tail', .61, { rate: .78, pan: -pan * .5, at: .19, cut: 1150, wet: .5 });
  },
  cannon: () => {
    clip('cannon', 1.29, { vary: .03, wet: .33 });
    clip('thud', 1.61, { rate: .82, low: true, at: .014 });
    clip('tail', .68, { rate: .74, cut: 1450, wet: .51, at: .065 });
    clip('ping', .43, { rate: .68, at: .41, cut: 2250 });
  },
  quake: (v = 1, pan = 0, at = 0) => {
    clip('quake', 1.13 * v, { rate: 1.19, pan: pan * .3, at, low: true });
    noise(1.12, .39 * v, 520, { type: 'bandpass', q: .6, to: 135, pan, at: at + .14, atk: .1 });
  },
  bigBlast: (k = 1, pan = 0, d = 20) => {
    const near = Math.min(1, 26 / (d + 10)), v = Math.max(.37, near) * Math.min(1.2, .55 + k * .5);
    clip('blast', .78 * v, { rate: 1.19 - k * .14, pan: pan * .68, wet: .36, cut: 650 + 6800 * near ** 2 });
    clip('ping', .31 * v, { rate: .64, pan, vary: .1, at: .08 + .12 * (1 - near) });
    clip('quake', 1.04 * v, { rate: 1.21 - k * .12, low: true, at: .035 });
    clip('tail', .44 * v, { rate: .68, pan: -pan * .5, at: .17, cut: 1100, wet: .65 });
  },
  crumble: (pan = 0) => {
    clip('blast', .52, { rate: 1.24, pan, cut: 1450, wet: .27 });
    clip('thud', .86, { rate: .98, low: true });
    for (let i = 0; i < 7; i++) {
      const at = .05 + i * .096 + Math.random() * .07, p = pan * .7 + Math.random() * .58 - .29;
      noise(.13, .74, 860 + i * 355, { type: 'bandpass', q: .8, at, pan: p });
      tone(250 + i * 74, .098, 'triangle', .38 - .034 * i, { at, to: 119, pan: p });
    }
  },
  crash: () => {
    clip('blast', .81, { rate: 1.13, wet: .34 });
    clip('thud', 1.41, { rate: .86, low: true });
    clip('hull', .67, { rate: 1.21, at: .145 });
    for (let i = 0; i < 10; i++) {
      const at = .08 + i * i * .012 + Math.random() * .047, pan = Math.random() * 1.5 - .75;
      noise(.1, .84 - i * .06, 1600 + Math.random() * 3300, { type: 'bandpass', q: 1.3, at, pan });
      tone(1180 + Math.random() * 2500, .31, 'sine', .14 - i * .01, { at, pan });
    }
  },
  mech: () => {
    clip('thud', 1.09, { rate: .83, low: true });
    clip('hull', .44, { rate: .89, wet: .39 });
    tone(78, 1.43, 'sawtooth', .33, { to: 162, atk: .37 });
    tone(236, 1.42, 'triangle', .26, { to: 490, atk: .48 });
    noise(1.29, .67, 360, { type: 'bandpass', q: 1.2, to: 1880, atk: .74 });
    clip('ping', .57, { rate: .52, at: 1.32 });
    clip('thud', .92, { rate: .9, at: 1.4, low: true });
  },
  charge: () => {
    tone(81, 2.84, 'triangle', .28, { to: 564, atk: .68 });
    tone(164, 2.85, 'sine', .22, { to: 1128, atk: 1.62 });
    noise(2.86, .28, 500, { type: 'bandpass', q: 1.4, to: 4200, atk: 2.36 });
    for (const at of [.6, 1.23, 1.74, 2.14, 2.44, 2.65]) tone(283 + at * 202, .19, 'triangle', .11, { at, to: 1128 });
  },
  beam: () => {
    // The plane hit already supplies the bass under the discharge.
    noise(.72, .95, 2900, { type: 'bandpass', q: .6, to: 420, atk: .018 });
    tone(1128, .69, 'sawtooth', .38, { to: 85 });
    tone(564, .68, 'triangle', .41, { to: 42, atk: .09 });
    noise(.51, .41, 4700, { type: 'bandpass', to: 820, at: .19 });
  },
  dirt: (pan = 0) => {
    noise(.11, 1.33, 1980, { to: 380, pan, atk: .002 });
    tone(174, .17, 'triangle', .69, { to: 59, pan });
    noise(.47, .46, 3200, { type: 'bandpass', to: 720, at: .034, atk: .047, pan });
  },
  rip: () => {
    noise(.19, .27, 3300, { type: 'bandpass', to: 820, atk: .051 });
    for (const at of [0, .018, .033, .05, .079, .118]) noise(.032, .29, 1380 + Math.random() * 2800, { type: 'bandpass', q: 1.1, at, atk: .001 });
    tone(404, .138, 'triangle', .2, { to: 115, at: .067 });
  },
  clamp: () => {
    const f = 920 + Math.random() * 192;
    noise(.041, .48, 2400, { to: 670 });
    tone(225, .126, 'triangle', .31, { to: 86 });
    tone(f, .2, 'sine', .118, { at: .047 });
    tone(f * 1.64, .13, 'sine', .071, { at: .047 });
    noise(.16, .16, 4200, { type: 'bandpass', at: .049 });
  },
  power: () => {
    tone(97, 1.08, 'triangle', .25, { to: 784, atk: .28 });
    tone(196, 1.08, 'sawtooth', .079, { to: 1568, atk: .34 });
    noise(.93, .21, 650, { type: 'bandpass', to: 4100, atk: .58 });
    for (const [i, f] of [392, 587, 784, 1175].entries()) tone(f, .43, 'sine', .17 - i * .02, { at: .82 + i * .058, pan: i * .18 - .27 });
  },
  star: () => {
    tone(1175, .61, 'sine', .28);
    tone(2349, .38, 'triangle', .19, { pan: -.26 });
    tone(3521, .83, 'sine', .14, { at: .068, pan: .27 });
    tone(1760, .71, 'sine', .19, { at: .122 });
  },
  farBlast: (pan = 0) => {
    clip('blast', .46, { rate: .95, pan: pan * .83, cut: 1070, wet: .57 });
    clip('tail', .37, { rate: .8, pan: -pan * .36, cut: 820, wet: .44, at: .21 });
  },
  hull: () => {
    clip('hull', 1.44, { vary: .09 });
    clip('ping', .78, { rate: .78, at: .052, wet: .28 });
    noise(.46, .57, 3300, { type: 'bandpass', to: 470, at: .084 });
  },
  spin: () => {
    tone(107, 1.08, 'sawtooth', .066, { to: 572, atk: .33 });
    tone(214, 1.09, 'triangle', .068, { to: 1160, atk: .41 });
    noise(1.07, .19, 730, { type: 'bandpass', q: 1.8, to: 2740, atk: .45 });
    for (const at of [0, .19, .34, .45, .53, .59, .64]) noise(.039, .19, 1570, { type: 'bandpass', at, to: 820 });
  },
  gunUp: () => {
    tone(81, 1.29, 'triangle', .166, { to: 168, atk: .19 });
    tone(247, 1.24, 'sawtooth', .077, { to: 511, atk: .34 });
    noise(1.22, .29, 520, { type: 'bandpass', q: 1.2, to: 1380, atk: .52 });
    for (const at of [0, .21, .4, .55, .71, .9, 1.12]) noise(.062, .26, 2380, { type: 'bandpass', q: 2, at, to: 870 });
    tone(275, .15, 'triangle', .22, { at: 1.13, to: 125 });
  },
  lock: () => {
    for (const [i, f] of [1020, 1020, 1360, 1360].entries()) {
      const at = i * .12;
      tone(f, .09, 'triangle', .134, { at, atk: .009 });
      tone(f * 2, .058, 'sine', .046, { at });
    }
  },
  // At closest approach these repeat every 90 ms.
  beep: () => tone(1630, .063, 'triangle', .112, { to: 1490, atk: .01 }),
  rocket: () => {
    noise(.086, .45, 2950, { to: 710, atk: .002 });
    tone(221, .31, 'triangle', .104, { to: 72 });
    noise(.88, .32, 740, { type: 'bandpass', to: 3250, q: .82, atk: .105 });
    tone(654 + Math.random() * 92, .59, 'sine', .041, { to: 207, atk: .114 });
  },
  alarm: () => {
    for (let i = 0; i < 4; i++) {
      const f = i % 2 ? 584 : 778, at = i * .3;
      tone(f, .269, 'triangle', .16, { at, atk: .026, to: f * .95 });
      tone(f * 2, .194, 'sine', .057, { at, atk: .022, to: f * 1.9 });
    }
  },
  buzz: () => {
    // Low levels here account for the old cue's 16x trim.
    for (const [i, f] of [183, 202, 182, 224, 190].entries()) {
      const at = i * .373;
      tone(f, .46, 'sawtooth', .008, { at, to: f * 1.17, atk: .063 });
      noise(.41, .024, f * 4, { type: 'bandpass', to: f * 6, q: 1.7, at, atk: .074 });
    }
  },
  fall: () => {
    // The barrage shell lands at 1.05 seconds.
    tone(1550, 1.048, 'sine', .235, { to: 252, atk: .18 });
    tone(1581, 1.04, 'sine', .118, { to: 249, atk: .63 });
    noise(1.043, .34, 1640, { type: 'bandpass', to: 640, atk: .78 });
  },
  bonk: () => {
    tone(445, .124, 'triangle', .35, { to: 163 });
    noise(.043, .47, 1460, { to: 511 });
    tone(682, .197, 'sine', .152, { to: 391, at: .023 });
    tone(358, .103, 'triangle', .091, { to: 255, at: .125 });
  },
  // Each stage gets a different envelope and follows the pilot across the stereo field.
  thwack: (pan = 0) => {
    clip('thud', .44, { rate: 1.85, vary: .13, pan });
    noise(.072, .86, 2500 + Math.random() * 1060, { to: 440, atk: .001, pan });
    tone(292 + Math.random() * 84, .086, 'triangle', .43, { to: 83, pan });
  },
  tear: (pan = 0) => {
    clip('thud', .47, { rate: 1.19, pan });
    noise(.138, .86, 3400, { type: 'bandpass', q: .83, to: 830, atk: .002, pan });
    noise(.102, .6, 1900, { to: 450, at: .055, pan });
    tone(254, .199, 'triangle', .42, { to: 79, at: .026, pan });
  },
  breakup: (pan = 0) => {
    clip('thud', .62, { rate: .96, pan, low: true });
    clip('tail', .48, { rate: 1.39, pan, cut: 4200, at: .054 });
    noise(.164, .91, 2850, { type: 'bandpass', to: 470, q: .76, atk: .002, pan });
    for (const side of [-.33, .33]) noise(.52, .32, 5300, { type: 'bandpass', q: .75, to: 1050, atk: .079, at: .043, pan: pan * .65 + side });
  },
  drum: () => {
    for (const [at, f, v] of [[0, 106, .66], [.17, 131, .49]]) {
      tone(f, .38, 'sine', v, { to: 56, at });
      tone(f * 2.72, .158, 'triangle', v * .41, { to: 155, at });
      noise(.052, .45, 1110, { at, to: 270 });
    }
  },
  fanfare: () => {
    for (const [at, f] of [[0, 392], [.104, 523], [.184, 659], [.35, 988], [.46, 880], [.63, 1047]]) {
      const last = at === .63, d = last ? .59 : .25;
      tone(f, d, 'triangle', .24, { at, atk: .016, pan: -.16 });
      tone(f / 2, d, 'sawtooth', .128, { at: at + .008, atk: .019, pan: .16 });
      if (last) tone(784, d, 'sine', .096, { at });
    }
    tone(196, .44, 'triangle', .162, { to: 114 });
    tone(131, .54, 'triangle', .178, { at: .63 });
    noise(.51, .086, 5800, { type: 'highpass', at: .63 });
  },
  choir: () => {
    for (const [i, f] of [196, 262, 330, 392, 523].entries()) {
      const at = i * .057, pan = (i - 2) * .29;
      tone(f, 2.64, 'triangle', .118, { atk: .52, at, pan });
      tone(f * 1.006, 2.55, 'sine', .078, { atk: .71, at, pan: -pan });
      tone(f * 3, 2.34, 'sine', .035, { atk: 1.03, at, pan });
    }
    noise(2.29, .055, 1470, { type: 'bandpass', to: 2860, atk: .67 });
  },
  bell: () => {
    for (const [i, at] of [0, .272, .571].entries()) {
      const v = i === 1 ? .77 : 1;
      noise(.041, .48 * v, 4220, { type: 'bandpass', at });
      for (const [f, d, gain] of [[651, 1, .155], [1307, .89, .25], [1967, .6, .115], [2764, .48, .093], [3620, .34, .074]]) {
        tone(f, d, 'sine', gain * v, { at, pan: (i - 1) * .19 });
      }
    }
  },
};
// Measured levels: how far each sound is turned up or down so that all of its kind come out equally loud.
let beat = 0; const LV = { bigBlast: .68, quake: .77, crumble: .34, crash: 0.28, mech: 0.31, charge: .8, beam: 0.78, tick: 1.7, key: 2.5, chalk: 2, beep: 3.6, lock: 2.8, hit: 5.9, pour: 5.5, kibble: 4.4, sizzle: 1.2, chop: 2.6, squeak: 2.7, zap: 3.4, thunk: 1.3, gulp: .93, dart: 1.56, breathIn: 2, breathOut: .98, plug: 1.1, bonk: 1.7, clamp: 1.7, rip: 2.5, dash: 2.7, whoosh: 3.1, splash: 1.5, steam: 0.58, stepper: 4.8, buzz: 16, go: .89, good: 1, coin: 1, cash: .98, ice: .83, magic: 1.2, bad: 1.9, ring: 1.2, hang: 1.2, quack: 1.6, bark: 1.8, horn: 2.3, fire: 3.5, inflate: .88, rocket: 2.45, alarm: 2.1, spin: 2.8, gunUp: 1.8, fall: .58, jet: 1.8, engine: 0.99, crack: .69, clink: 0.53, drop: .51, node: .65, star: .48, bell: 0.61, choir: .95, cheer: 1.85, fanfare: 1.6, power: 1.1, death: 0.93, slam: 1.2, table: .78, dartHit: .71, drum: .61, boom: 1.1, bull: .6, ton80: .66, hull: .2, blast: 0.2, cannon: 0.19, farBlast: .29, dirt: 0.55, gat: .30, ping: .28, gatTail: .28, thwack: .56, tear: .73, breakup: 0.72 };
const DUCK = { slam: .5, boom: .9, blast: .7, farBlast: .4, hull: .6, cannon: .45, beam: .6, mech: .5, crumble: .4, gat: .1, breakup: .24, bull: 1.6, ton80: 1.8, fanfare: 1, alarm: 1, crash: 1 }; // the music steps back for these
for (const k of Object.keys(sfx)) {
  const f = sfx[k];
  sfx[k] = (...a) => {
    const was = lvl;
    lvl = LV[k] ?? 1;
    if (DUCK[k] && duckBus && levels.effects && (k !== 'gat' || !a[0])) {
      const t = ac.currentTime, g = duckBus.gain;
      // Repeated rounds leave the groove audible. Bigger one-shots get more space.
      g.cancelScheduledValues(t);
      g.setTargetAtTime(k === 'gat' ? .82 : .57, t, .024);
      g.setTargetAtTime(1, t + DUCK[k], .18);
    }
    try { return f(...a); } finally { lvl = was; }
  };
}
// A looping envelope keeps the alarm in time through pauses and slow frames.
export function clockAlarm() {
  if (!ac) return () => {};
  const rate = ac.sampleRate, b = ac.createBuffer(1, Math.round(.82 * rate), rate);
  const wave = b.getChannelData(0), tau = 2 * Math.PI;
  for (let i = 0; i < wave.length; i++) {
    const beat = Math.floor(i / rate * 8), t = i / rate - beat * .125;
    if (beat >= 4 || t > .094) continue;
    const phase = tau * t * (1710 + beat * 7);
    const env = Math.min(1, t / .003) * Math.exp(-t * 36) * Math.min(1, (.094 - t) / .01);
    wave[i] = env * (.19 * Math.sin(phase) + .065 * Math.sin(2 * phase) + .05 * Math.sin(t * tau * 423));
  }
  const source = ac.createBufferSource(), out = ac.createGain(), now = ac.currentTime;
  source.buffer = b; source.loop = true; source.connect(out); out.connect(sfxBus);
  out.gain.setValueAtTime(.66, now); out.gain.linearRampToValueAtTime(1, now + 2);
  source.start();
  return () => release(source, out);
}

function release(source, out) {
  const t = source.context.currentTime;
  const level = out.gain.value;
  out.gain.cancelScheduledValues(t);
  out.gain.setValueAtTime(level, t);
  out.gain.linearRampToValueAtTime(0, t + .042);
  source.stop(t + .05);
}

export function liquidLoop(fizz = 0) {
  if (!ac) return { set() {}, stop() {} };
  const src = ac.createBufferSource(), stream = ac.createBiquadFilter(), out = ac.createGain();
  src.buffer = noiseBuf; src.loop = true;
  stream.type = 'bandpass'; stream.Q.value = .95; stream.frequency.value = 880;
  out.gain.value = 0;
  src.connect(stream); stream.connect(out); out.connect(sfxBus); src.start();
  let next = 0, off = false, prev = -1, height = -1;
  return {
    set(v, fill = .5) {
      if (off) return;
      const t = ac.currentTime;
      if (v !== prev) out.gain.setTargetAtTime(v * (.17 + fizz * .046), t, .033);
      if (Math.abs(height - fill) > .01) {
        stream.frequency.setTargetAtTime(660 + fill * 1340 + fizz * 720, t, .07);
        height = fill;
      }
      prev = v;
      if (v <= .1 || t < next) return;
      next = t + .042 + Math.random() * .055;
      const f = (300 + fill * 590) * (.76 + Math.random() * .53);
      tone(f, .078, 'sine', .117 * v, { to: f * 1.68, pan: Math.random() * .22 - .11 });
      if (fizz) noise(.047, .103 * fizz * v, 6200, { type: 'highpass', at: .018 });
    },
    stop() { if (!off) release(src, out); off = true; }
  };
}

// ---------- music ----------
const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }, mf = m => 440 * Math.pow(2, (m - 69) / 12);
const hz = s => mf(N[s.slice(0, -1)] + (+s.slice(-1) + 1) * 12);
const seq = s => s.trim().split(/\s+/).map(x => x === '.' ? null : hz(x));
const QL = { '': [0, 4, 7, 12], m: [0, 3, 7, 12], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], dim: [0, 3, 6, 9] };
// Keep the octave on triads distinct from the root, even for high roots.
const chord = symbol => {
  const [, root, quality] = symbol.match(/^([A-G]#?)(.*)$/);
  const notes = QL[quality].map(interval => 48 + N[root] + interval);
  if (notes[3] > 68) for (let i = 0; i < notes.length; i++) notes[i] -= 12;
  return notes;
};
const T = (bpm, bass, lead, ch, k, s, h, o = {}) => ({ bpm, bass: seq(bass), lead: seq(lead), ch: ch.split(' ').map(chord), k, s, h, bw: 'triangle', lw: 'square', lv: .1, bv: .38, pad: .05, pw: 'sawtooth', arp: .05, aw: 'triangle', ap: [0, 1, 2, 3, 2, 1], as: 2, perc: '', sw: 0, ...o });
const TRACKS = {
  // Two bars per line, grouped by chord. The title's opening leap returns at the fire.
  space: T(72,
    'C2 . . . . . G2 .   B1 . . . . . E2 .   A1 . . . . . C2 .   D2 . . . G1 . . .',
    'G4 . . D5 . B4 . .   A4 . . . . . G4 .   E4 . . A4 . C5 . .   B4 . . . . D4 . .',
    'Cmaj7 Em7 Am7 G', '', '', '',
    { lw: 'sine', lv: .19, ld: .82, bv: .33, pad: .088, arp: .046, aw: 'sine', ap: [0, 2, 1, 3, 1, 2], as: 2, wash: 1 }),
  chill: T(82,
    'D2 . . A1 . . C2 .   G1 . . . B1 . . D2   C2 . . G1 . . B1 .   A1 . E2 . . . C#2 .',
    '. . F4 A4 . . E4 .   . . D4 . . . B3 .   . . E4 G4 . . B4 .   . . A4 . G4 . . .',
    'Dm7 G7 Cmaj7 A7', 'x.....x.x....x..', '....x.......x...', '..x...x.x.x...x.',
    { lw: 'triangle', lv: .16, ld: .45, bv: .32, pad: .057, arp: .033, aw: 'sine', ap: [2, 1, 3, 0], as: 4, perc: '...x.....x...x..', sw: .2 }),
  boss: T(148,
    'D2 D2 . A1 . D2 . F2   A#1 . F2 A#1 . . A1 .   G1 G1 . D2 . G2 . F2   A1 . E2 . A1 . C#2 .',
    'D4 . . A4 . . F4 .   . . D4 . F4 . . .   G4 . . D5 . . A#4 .   A4 . . E4 . C#4 . .',
    'Dm A# Gm A7', 'x..x.x..x..x..x.', '....x.......x...', 'x.x...x.x.x..xx.',
    { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .067, ld: .29, pad: .05, arp: .038, aw: 'triangle', ap: [0, 2, 1, 2], as: 2, perc: '..x...x...x....x' }),
  trade: T(130,
    'A1 . . A2 . E2 . G2   F2 . . C2 . . E2 .   D2 . . A1 . C2 . D2   E2 . . B1 . . G#1 .',
    '. A4 C5 . . E5 . C5   . A4 . . . C5 . .   . F4 A4 . . D5 . A4   . G#4 . B4 . . . .',
    'Am7 Fmaj7 Dm7 E7', 'x...x...x...x...', '....x.......x...', '..x...x...x...x.',
    { bw: 'sawtooth', bv: .21, lw: 'square', lv: .059, ld: .17, pad: .05, arp: .033, ap: [0, 2, 3, 1], as: 1, stab: '...x..x....x..x.', perc: '.x.....x.x...x..' }),
  tuna: T(116,
    'C2 . . . G2 . . B1   A1 . E2 . G2 . . .   D2 . . . A1 . . C2   G1 . D2 . B1 . . .',
    'E4 . G4 . . G4 C5 .   . . B4 A4 . . . .   F4 . A4 . . A4 D5 .   . . B4 . G4 . D4 .',
    'C Am7 Dm7 G7', 'x.......x.....x.', '....x.......x...', 'x.x...x.x.x...x.',
    { lw: 'triangle', lv: .18, ld: .29, bv: .33, pad: .044, pw: 'triangle', stab: '..x...x...x...x.', arp: .03, aw: 'sine', as: 4, perc: '...x.x.....x....', sw: .28 }),
  doom: T(64,
    'C2 . . C2 . . . .   G#1 . . . . . D#2 .   F1 . . F2 . . . .   G1 . . . . . B1 .',
    'G4 . . . . D#4 . .   . . D4 . . . D#4 .   G#4 . . . . C4 . .   . . B3 . . . . .',
    'Cm G#maj7 Fm G7', 'x..x............', '', '',
    { bw: 'sawtooth', bv: .225, lw: 'sine', lv: .16, ld: 1.05, pad: .09, arp: .028, aw: 'sine', ap: [0, 3, 2, 1], as: 4, wash: 1 }),
  cook: T(136,
    'A1 . . E2 . . A2 .   C2 . . F2 . . E2 .   B1 . . E2 . . G#2 .   A2 . E2 . . . C2 B1',
    '. . A4 C5 . B4 A4 .   . . C5 . A4 . . .   . . G#4 B4 . A4 G#4 .   A4 . . E4 . . . .',
    'Am Fmaj7 E7 Am', 'x..x..x.x.....x.', '....x.......x...', '..x...x.x.x...x.',
    { lw: 'square', lv: .072, ld: .18, bv: .35, pad: .04, stab: '.x.....x...x..x.', arp: .032, as: 2, perc: 'x....x....x....x', sw: .06 }),
  code: T(102,
    'E2 . . B1 . . E2 .   C2 . . G1 . . D2 .   A1 . . E2 . . G2 .   B1 . . F#2 . . D#2 .',
    'B4 . . G4 . . E4 .   . . . G4 A4 . B4 .   C5 . . A4 . . E4 .   F#4 . . D#4 . . . .',
    'Em Cmaj7 Am7 B7', 'x.....x.x..x....', '....x.......x...', 'x..x..x.x..x..x.',
    { lw: 'triangle', lv: .157, ld: .38, bv: .33, pad: .061, arp: .04, aw: 'sine', ap: [0, 2, 1, 3, 2, 1], as: 2, perc: '..x..x.......x..', sw: .09 }),
  drive: T(120,
    'A1 . A2 . . E2 A1 .   F2 . F1 . . C2 E2 .   C2 . C3 . . G2 C2 .   G1 . G2 . . D2 B1 .',
    'E5 . . . . C5 . B4   A4 . . . . . G4 .   E4 . . . . G4 . C5   B4 . . . . D5 . .',
    'Am7 Fmaj7 C G', 'x...x...x...x...', '....x.......x...', '..x...x...x...xx',
    { bw: 'sawtooth', bv: .214, lw: 'sawtooth', lv: .072, ld: .56, pad: .065, arp: .039, aw: 'triangle', ap: [0, 1, 2, 1, 3, 1, 2, 1], as: 1, clap: 1 }),
  bar: T(100,
    'E2 . . G2 A2 . A#2 B2   A2 . E2 . C#2 . . D2   E2 . . B1 D2 . E2 .   B1 . F#2 . A2 . D#2 .',
    '. . G4 . . A4 A#4 B4   . . . . . A4 G4 .   . . D5 . . B4 A4 .   . . F#4 . . . . .',
    'Em7 A7 Em7 B7', 'x.....x.x..x....', '....x.......x...', 'x.x...x.x.x...x.',
    { lw: 'sawtooth', lv: .064, ld: .26, bv: .32, pad: .042, pw: 'triangle', stab: '...x..x....x....', arp: .025, aw: 'sine', as: 4, sw: .26, clap: 1 }),
  exec: T(94,
    'G1 . . D2 . . G2 .   F2 . . . A#1 . D2 .   D#2 . . A#1 . . G1 .   D2 . . A1 . . F#1 .',
    'G3 . . D4 . . A#3 .   . . F4 . D4 . . .   G4 . . D#4 . . A#3 .   . . A4 . F#4 . . .',
    'Gm A# D#maj7 D7', 'x.......x..x....', '....x.......x...', 'x...x...x...x..x',
    { bw: 'sawtooth', bv: .226, lw: 'sawtooth', lv: .083, ld: .46, pad: .071, arp: .035, aw: 'triangle', ap: [0, 2, 1, 3], as: 2, perc: '..xx......xx..x.' }),
  outro: T(126,
    'C2 . . G2 . C3 . B1   A1 . E2 . A2 . . G2   F2 . . C2 . A1 . F2   G1 . D2 . G2 . B1 .',
    'G4 . . D5 . B4 . .   A4 . . E5 . C5 . .   A4 . C5 . . E5 D5 .   B4 . . D5 . . . .',
    'Cmaj7 Am7 Fmaj7 G7', 'x...x...x...x...', '....x.......x...', '..x...x...x..xx.',
    { bw: 'sawtooth', bv: .212, lw: 'square', lv: .076, ld: .35, pad: .067, arp: .045, aw: 'triangle', ap: [0, 2, 1, 3, 2, 1], as: 2, clap: 1, perc: 'x..x..x....x...x' }),
};
export const trackNames = Object.keys(TRACKS);
let base = null;
const clk = () => base === null ? ac.currentTime : base;

// Both the live intro and offline loop use absolute audio-clock timestamps.
// Only the selected track's output connects to the user's music and duck buses.
function sequencer(ac, musicBus, verb, track, start) {
  const mk = to => {
    const g = ac.createGain();
    g.connect(to);
    return g;
  };
  // Each track owns its tempo delay. Changing BPM cannot bend the pitch of
  // echoes that were already sounding during the crossfade.
  const mus = mk(musicBus), rv = mk(verb), delay = ac.createDelay(1);
  delay.delayTime.value = Math.min(.95, 60 / track.bpm * .75);
  const lp = ac.createBiquadFilter(), feedback = mk(delay), echo = mk(musicBus);
  lp.frequency.value = 2400;
  feedback.gain.value = .33;
  delay.connect(lp); lp.connect(feedback); lp.connect(echo); echo.connect(verb);
  echo.gain.value = .46;
  const bus = { mus, verb: rv, echo: delay, duck: mk(mus) };
  const sp = 15 / track.bpm, t = track;
  let stepI = 0;
  // One musical voice: two detuned oscillators through a moving filter, panned, with reverb and echo sends.
  function voice(f, d, type, vol, { at = 0, cut = 3000, cut2, q = .8, pan = 0, rv = 0, ec = 0, atk = .006, det = 0, out, hold = 0 } = {}) {
    const t = at, g = ac.createGain(), b = ac.createBiquadFilter(), p = pan && ac.createStereoPanner ? ac.createStereoPanner() : g; b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(cut, t); if (cut2) b.frequency.exponentialRampToValueAtTime(cut2, t + d); if (p.pan) p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); if (hold) g.gain.setValueAtTime(vol, t + hold); g.gain.exponentialRampToValueAtTime(.0006, t + d); g.gain.linearRampToValueAtTime(0, t + d + .01);
    for (const c of det ? [-det, det] : [0]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = c; o.connect(b); o.start(t); o.stop(t + d + .05); }
    b.connect(g); if (p !== g) g.connect(p); p.connect(out || bus.mus); for (const [k, n] of [[rv, bus.verb], [ec, bus.echo]]) if (k) { const s = ac.createGain(); s.gain.value = k; p.connect(s); s.connect(n); }
  }
  const kick = (at, v = 1) => { tone(165, .2, 'sine', .85 * v, { to: 43, at, bus: bus.mus }); noise(.012, .3 * v, 3000, { at, bus: bus.mus }); const t = at, d = bus.duck.gain; d.cancelScheduledValues(t); d.setValueAtTime(.42, t); d.linearRampToValueAtTime(1, t + .2); };
  const snare = (at, v = 1, clap) => { noise(.15, .32 * v, 1900, { type: 'highpass', at, bus: bus.mus }); noise(.2, .12 * v, 3200, { type: 'bandpass', at, bus: bus.verb }); tone(205, .09, 'triangle', .28 * v, { to: 140, at, bus: bus.mus }); if (clap) for (const k of [0, .011, .023]) noise(.05, .2 * v, 1500, { type: 'bandpass', q: 1.6, at: at + k, bus: bus.mus }); };

  return function schedule(until, skipTo = 0) {
    stepI = Math.max(stepI, skipTo);
    while (stepI < until) {
      const nextT = start + stepI * sp;
      const i = stepI, s = i % 32, b16 = i % 16, sec = Math.floor(i / 32) % 4, at = nextT + (i % 2 ? sp * t.sw : 0), hum = .84 + Math.random() * .3; // four passes: plain, arpeggio, full, breakdown into a fill
      const b = t.bass[i % t.bass.length], l = t.lead[i % t.lead.length], ch = t.ch[s >> 3], brk = sec === 3 && s < 16 && !t.wash;
      if (b) {
        const accent = s % 4 ? .88 : 1.08, gate = t.bass[(i + 1) % t.bass.length] ? 1.2 : 2.6;
        voice(b, sp * gate, t.bw, t.bv * accent, { at, cut: brk ? 540 : 1220, cut2: 220, q: 1.2, out: bus.duck });
        tone(b, sp * gate, 'sine', t.bv * .54, { at, bus: bus.mus });
      }
      if (l) { const d = t.ld || .24, pan = Math.sin(i * .7) * .17; voice(l, d + .08, t.lw, t.lv * hum, { at, cut: 3100 + 350 * sec, cut2: 1200, det: t.ld ? 7 : 3, pan, rv: .22, ec: .3 }); if (sec === 2) voice(l / 2, d + .1, 'triangle', t.lv * .6, { at, cut: 2400, pan: -pan, rv: .2 }); if (sec === 2 && s % 4 === 0) voice(l * 2, d * 1.4, 'sine', t.lv * .3, { at, cut: 9000, pan: -.4, rv: .5, ec: .4 }); }
      if (s % 8 === 0) for (const [j, n] of ch.entries()) voice(mf(n), sp * 8.6, t.pw, t.pad * .5, { at, cut: 480 + sec * 160, cut2: 900 + sec * 420, det: 9, pan: (j - 1.5) * .51, rv: .5, atk: sp * 2.2, hold: sp * 6, out: bus.duck });
      if ((sec || t.wash) && i % t.as === 0 && t.arp) { const a = t.ap[Math.floor(i / t.as) % t.ap.length]; voice(mf(ch[a] + 12), .16, t.aw, t.arp * hum, { at, cut: 1500 + 1300 * Math.sin(i * .05) ** 2, pan: i % 4 < 2 ? .5 : -.5, rv: .25, ec: .45 }); }
      if (t.stab && t.stab[b16] === 'x' && sec !== 0) for (const n of ch) voice(mf(n + 12), .11, 'square', .02, { at, cut: 2600, cut2: 700, rv: .3, out: bus.duck });
      if (!brk) { if (t.k[b16] === 'x') kick(at); if (t.s[b16] === 'x') snare(at, 1, t.clap); if (t.h[b16] === 'x') noise(.035, (b16 % 4 ? .078 : .115) * hum, 8200, { type: 'highpass', at, bus: bus.mus }); if (!brk && sec > 0 && t.h && b16 % 4 === 2) noise(.16, .055, 9000, { type: 'highpass', at, bus: bus.mus }); }
      if (t.perc && t.perc[b16] === 'x' && sec !== 0) noise(.028, .06 * hum, 5200, { type: 'bandpass', q: 2.4, at, bus: bus.mus });
      if (sec === 3 && s >= 26 && t.s && (s % 2 === 0 || s === 31)) snare(at, .3 + (s - 26) * .11); if (sec === 2 && s === 0 && t.k) noise(1.3, .1, 7000, { type: 'highpass', at, bus: bus.mus }); // fill, then a crash
      if (t.wash && s === 0) noise(sp * 26, .05, 500, { type: 'bandpass', to: 1800, q: .7, atk: sp * 12, at, bus: bus.verb });
      stepI++;
    }
  };
}

// Render eight bars in small batches off the live audio graph. The last
// notes, echoes and room reflections wrap onto beat one without a seam.
async function renderLoop(track, impulse, cancelled) {
  const rate = 32000, length = Math.round(rate * 128 * 15 / track.bpm);
  const ctx = new OfflineAudioContext(2, length + 4 * rate, rate);
  const room = ctx.createConvolver(), wet = ctx.createGain();
  room.buffer = impulse;
  wet.gain.value = .55;
  room.connect(wet); wet.connect(ctx.destination);
  const schedule = sequencer(ctx, ctx.destination, room, track, 0);
  for (let i = 8; i <= 128; i += 8) {
    await new Promise(resolve => setTimeout(resolve, 0));
    if (cancelled()) return null;
    schedule(i);
  }
  const rendered = await ctx.startRendering();
  const loop = ctx.createBuffer(2, length, rate);
  for (let i = 0; i < 2; i++) {
    const wave = rendered.getChannelData(i), out = loop.getChannelData(i);
    out.set(wave.subarray(0, length));
    for (let j = length; j < wave.length; j++) out[j - length] += wave[j] * Math.min(1, (wave.length - j) / 512);
  }
  return loop;
}

let cur = null, player = null, impulse;
const loops = new Map();
function fadeOut(p, time) {
  p.request?.abort();
  clearInterval(p.timer);
  if (!p.out) return;
  const gain = p.out.gain;
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(time);
  else {
    const value = gain.value;
    gain.cancelScheduledValues(time);
    gain.setValueAtTime(value, time);
  }
  gain.linearRampToValueAtTime(0, time + .12);
  p.source?.stop(time + .13);
  setTimeout(() => { p.out.disconnect(); p.room?.disconnect(); }, 220);
}
function output(start) {
  const out = ac.createGain();
  out.connect(musicBus);
  out.gain.setValueAtTime(0, start);
  out.gain.linearRampToValueAtTime(1, start + .12);
  return out;
}
function playLoop(buffer, start, offset = 0) {
  const source = ac.createBufferSource(), out = output(start);
  source.buffer = buffer;
  source.loop = true;
  source.connect(out);
  source.start(start, offset % buffer.duration);
  player = { source, out };
}
// The shipped loops are these same arrangements rendered once. AudioBuffer
// playback stays on the audio thread, including during shader compilation.
export async function renderScore(name, cancelled = () => false) {
  if (!impulse) {
    const ctx = new OfflineAudioContext(2, 32000 * 2, 32000);
    const src = ctx.createBufferSource();
    src.buffer = verb.buffer;
    src.connect(ctx.destination); src.start();
    impulse = await ctx.startRendering();
  }
  return renderLoop(TRACKS[name], impulse, cancelled);
}
async function prepare(name, intro) {
  let loop;
  try {
    const url = new URL('./score/' + name + '.ogg', import.meta.url);
    const response = await fetch(url, { signal: intro.request.signal });
    if (!response.ok) throw Error('Missing score');
    loop = await ac.decodeAudioData(await response.arrayBuffer());
    // The encoder reserves 12 dB of headroom before the shared mixer.
    for (let c = 0; c < loop.numberOfChannels; c++) {
      const data = loop.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] *= 4;
    }
  } catch {
    if (player !== intro) return;
    loop = await renderScore(name, () => player !== intro);
  }
  if (!loop || intro !== player) return;
  if (loops.size >= 3) loops.delete(loops.keys().next().value);
  loops.set(name, loop);
  const t = Math.max(intro.start, ac.currentTime + .016);
  fadeOut(intro, t);
  playLoop(loop, t, intro.schedule ? t - intro.start : 0);
}
export function music(name) {
  if (name === cur) return;
  if (player) fadeOut(player, ac.currentTime);
  player = null;
  cur = name;
  audioTick();
}
export function audioTick() {
  if (!ac || !cur || player?.source || ac.state !== 'running') return;
  const track = TRACKS[cur], now = ac.currentTime;
  if (!player) {
    const start = now + .035;
    if (loops.has(cur)) return playLoop(loops.get(cur), start);
    player = { start, request: new AbortController(), timer: setInterval(audioTick, 85) };
    prepare(cur, player).catch(err => console.warn('Continuing with live score', err));
  }
  // On a slow connection play the opening live until the loop is decoded.
  // Skip overdue notes after a stall instead of starting them all at once.
  if (now < player.start + .085) return;
  if (!player.schedule) {
    player.start = now + .02;
    player.out = output(player.start);
    player.room = ac.createGain();
    player.room.connect(verb);
    player.schedule = sequencer(ac, player.out, player.room, track, player.start);
  }
  const step = (now - player.start) * track.bpm / 15;
  player.schedule(Math.ceil(step + .85 * track.bpm / 15), Math.floor(step));
}
