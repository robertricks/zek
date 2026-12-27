// The score has pre-rendered Opus loops and a live sequencer fallback. Effects are synthesized locally.
import { buildCues } from './cues.js';
import { renderTake } from './takes.js';
import * as Guns from './guns.js';
import { originalScore, originalName, originalTracks } from './tunes.js';
// true: the original score (tunes.js). false: the recorded arrangements in score/.
const ORIGINAL_SCORE = true;
let last = null; export const probe = () => ({ ac, node: last, LV, mix, low: kit && kit.low, track: cur, recording: player?.recording, loop: !!player?.source }); // for sound checks
let ac = null, master, mix, duckBus, fireDuck, musicBus, sfxBus, effectsOut, noiseBuf, verb, muted = false, volume = .8, lvl = 1;
const loud = () => muted ? 0 : volume;
let paused = false;
const SCORE_GAIN = .41;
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
  if (key === 'effects' && heldBurst) fireDuck.gain.setTargetAtTime(levels.effects ? .82 : 1, ac.currentTime, .03);
  const gain = key === 'music' ? musicBus.gain : effectsOut.gain;
  gain.setTargetAtTime(levels[key] / 80 * (key === 'music' ? SCORE_GAIN : 1), ac.currentTime, .02);
}
export function pauseAudio(value) {
  paused = value;
  if (!ac) return;
  if (paused || document.hidden) {
    if (ac.state !== 'closed') ac.suspend().catch(() => {});
  } else unlock();
}

function recoverAudio() {
  if (!ac || paused || document.hidden) return;
  if (ac.state === 'running') audioTick();
  else unlock();
}

export function unlock() {
  if (paused || document.hidden) return;
  if (ac?.state === 'closed') {
    ac.onstatechange = null;
    if (player) fadeOut(player, ac.currentTime);
    heldBurst?.stop();
    player = kit = ac = null;
    voices.clear();
    lastCue.clear();
    deep = [];
  }
  if (ac) {
    // Retry on a gesture or focus change if autoplay or a device change blocked us.
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return;
  }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try {
    ac = new A({ latencyHint: 'interactive' });
    build();
    warmGuns();
    if (heldBurst) heldBurst.stop = beginFire();
    ac.onstatechange = recoverAudio;
    audioTick();
  } catch (err) {
    if (ac) ac.onstatechange = null;
    ac?.close().catch(() => {});
    ac = master = duckBus = null;
    console.warn('Audio unavailable', err);
  }
}
// Everything meets in `mix`, is evened out by a gentle equaliser, held together by a compressor, caught by a limiter, and only then turned up or down.
function build() {
  mix = ac.createGain(); master = ac.createGain(); master.gain.value = loud(); const eq = (type, f, gain, q = .8) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; b.Q.value = q; return b; };
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .012; comp.release.value = .26; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 20; lim.knee.value = 3; lim.attack.value = .003; lim.release.value = .24; /* slow enough not to follow the bass wave by wave, which is what makes it crackle */ const soft = ac.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x), k = .72; cv[i] = Math.sign(x) * (a < k ? a : k + (.97 - k) * Math.tanh((a - k) / (.97 - k))); } soft.curve = cv; soft.oversample = '2x'; const half = ac.createGain(); half.gain.value = .5;
  [mix, eq('highpass', 30, 0, .7), eq('lowshelf', 95, 1.5), eq('peaking', 330, -2.5), eq('peaking', 2600, 1), eq('highshelf', 7000, -2.5), comp, lim, half, soft, master, ac.destination].reduce((a, b) => (a.connect(b), b)); last = master;
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  musicBus = ac.createGain(); musicBus.gain.value = SCORE_GAIN * levels.music / 80; duckBus = ac.createGain(); musicBus.connect(duckBus); fireDuck = ac.createGain(); duckBus.connect(fireDuck); fireDuck.connect(mix);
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
window.addEventListener('focus', recoverAudio);
window.addEventListener('pageshow', recoverAudio);
export const audioOn = () => !!ac && ac.state === 'running';
const turn = () => { if (master) master.gain.setTargetAtTime(loud(), ac.currentTime, .015); };
export function setMuted(m) { muted = m; turn(); }
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); turn(); }
// Renders a sound to a buffer without playing it, to measure how loud it really is.
export async function bounce(fn, sec = 3) {
  const keep = [ac, master, mix, duckBus, fireDuck, musicBus, sfxBus, effectsOut, noiseBuf, verb, last, kit, volume, muted, base, deep, beat], c = new OfflineAudioContext(2, 48000 * sec, 48000); ac = c; kit = null; deep = []; volume = .8; muted = false; base = .4;
  try { build(); fn(); } finally { [ac, master, mix, duckBus, fireDuck, musicBus, sfxBus, effectsOut, noiseBuf, verb, last, kit, volume, muted, base, deep, beat] = keep; } return c.startRendering();
}
// Keep transient load bounded. Retire the oldest tail in the same family
// first, leaving dedicated space for new impacts, gunfire and the score.
const voiceLimits = { shot: 6, thud: 6, ping: 6, blast: 4, tail: 4, quake: 2, cannon: 2, hull: 2, synth: 48 };
const voices = new Map();
function limitVoice(family, source, gain) {
  if (source.context.startRendering) return;
  if (!voices.has(family)) voices.set(family, new Map());
  const group = voices.get(family);
  if (group.size >= voiceLimits[family]) {
    const [old, param] = group.entries().next().value;
    group.delete(old);
    const now = old.context.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
      const value = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(value, now);
    }
    param.linearRampToValueAtTime(0, now + .012);
    old.stop(now + .014);
  }
  group.set(source, gain.gain);
  source.onended = () => group.delete(source);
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
  if (!bus) limitVoice('synth', o, g);
}
function noise(d = .2, vol = .3, f = 1200, { type = 'lowpass', to, at = 0, bus, q = 1, atk = .004, pan = 0 } = {}) {
  if (!ac || !(vol > 0)) return; if (!bus) vol *= lvl; const ctx = bus?.context || ac, t = bus ? at : clk() + at, s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  shape(g, vol, t, atk, d, pan, bus);
  s.connect(b); b.connect(g); s.start(t, Math.random() * .5); s.stop(t + d + .03);
  if (!bus) limitVoice('synth', s, g);
}
// Gunfire has its own path: a fast limiter straight to the output, so it stays loud and rough without clipping.
// Keep the buffers across scene changes. Never block input waiting for a whole kit.
const shotCount = 7;
let kit = null; const takes = {}, WANT = [['shot', shotCount], ['ping', 8], ['thud', 3], ['tail', 1], ['hull', 1], ['cannon', 2], ['blast', 4], ['quake', 2]];
for (const [name] of WANT) takes[name] = [];
function storeTake({ name, channels, rate }) {
  const b = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: rate });
  channels.forEach((data, i) => b.copyToChannel(data, i));
  takes[name].push(b);
  if (name === 'shot' && takes.shot.length === shotCount && takes.thud.length) {
    renderBurst(rate).then(buffer => { burstBuffer = buffer; })
      .catch(err => console.warn('Using individual rounds', err));
  }
}
// Decoded buffers can be reused when a device change replaces the context.
let warming = false;
function warmGuns() {
  if (warming) return;
  warming = true;
  // A blocked worker still leaves a playable kit on restricted web hosts.
  const rate = ac.sampleRate;
  const fallback = () => {
    const next = WANT.find(([name, count]) => takes[name].length < count);
    if (!next) return;
    const [name] = next;
    storeTake(renderTake(name, takes[name].length, rate));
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
  if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n.connect(f); n = f; } if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; } n.connect(g); g.connect(low ? kit.low : kit.inp); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(kit.room); } s.start(t);
  limitVoice(name, s, g);
  if (name === 'quake') { deep = deep.filter(q => q.ac === ac); for (const q of deep) q.g.gain.setTargetAtTime(q.v * .12, t, .05); deep = [...deep.slice(-3), { g, v: vol * lvl, ac }]; }
  return s;
}
// Keep the weapon and the game on the same cadence. Render a varied burst
// once, with the low thumps on their own channel for the existing bass bus.
export const shotInterval = .058;
let burstBuffer;
const leadRounds = 8, loopRounds = 32;
async function renderBurst(rate) {
  const ctx = new OfflineAudioContext(2, Math.round((leadRounds + loopRounds) * shotInterval * rate), rate);
  const stems = ctx.createChannelMerger(2);
  stems.connect(ctx.destination);
  // Repeat the first eight rounds at the end so the overlapping tails match
  // exactly when the loop returns to round nine.
  function layer(samples, channel, at, vol, speed, vary) {
    const take = samples[Math.floor(Math.random() * samples.length)];
    const pitch = speed * (1 + (Math.random() * 2 - 1) * vary);
    const g = ctx.createGain();
    g.gain.value = vol * LV.gat;
    g.connect(stems, 0, channel);
    for (; at < ctx.length / rate; at += loopRounds * shotInterval) {
      const s = ctx.createBufferSource();
      s.buffer = take;
      s.playbackRate.value = pitch;
      s.connect(g);
      s.start(at);
    }
  }
  for (let i = 0; i < loopRounds; i++) {
    const heavy = i % 2 === 0, at = i * shotInterval;
    layer(takes.shot, 0, at, heavy ? 1.24 : 1.15, heavy ? .99 : 1.05, .037);
    if (heavy) layer(takes.thud, 1, at + .009, .76, 1.18, .04);
  }
  return ctx.startRendering();
}

// Scene cleanup keeps the same release handle if the browser replaces the
// audio device while the trigger is held.
let heldBurst = null;
export function startBurst() {
  heldBurst?.stop();
  const burst = heldBurst = { stop: beginFire() };
  return () => {
    if (heldBurst !== burst) return;
    burst.stop();
    heldBurst = null;
  };
}

function beginFire() {
  if (!ac || !loadGuns()) return () => {};
  return burstBuffer ? playBurst(ac.currentTime) : individualRounds(shotInterval);
}

function playBurst(start) {
  const src = ac.createBufferSource(), amp = ac.createGain(), split = ac.createChannelSplitter(2);
  src.buffer = burstBuffer;
  src.loop = true;
  src.loopStart = leadRounds * shotInterval;
  src.connect(amp); amp.connect(split);
  split.connect(kit.inp, 0); split.connect(kit.low, 1);
  const duck = fireDuck.gain;
  if (levels.effects) duck.setTargetAtTime(.82, ac.currentTime, .03);
  src.start(start);
  return () => {
    const now = src.context.currentTime;
    duck.setTargetAtTime(1, now, .18);
    amp.gain.setTargetAtTime(0, now, .004);
    src.stop(now + .025);
  };
}

// Direct chapter jumps can beat the worker. Keep firing during warm-up.
function individualRounds(period) {
  const ctx = ac;
  let next = ctx.currentTime, queue = [], stopLoop;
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
    if (burstBuffer) {
      clearInterval(timer);
      stopLoop = playBurst(Math.max(next, now));
      return;
    }
    next = Math.max(next, now);
    while (next < now + .18) {
      queue.push({ at: next, sounds: sfx.gat(next - now) });
      next += period;
    }
  }
  const timer = setInterval(pump, 60);
  pump();
  return () => {
    clearInterval(timer);
    stopLoop?.();
    if (!stopLoop) fireDuck.gain.setTargetAtTime(1, ctx.currentTime, .18);
    for (const q of queue) if (q.at > ctx.currentTime)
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
    : [['sawtooth', 1, .44], ['triangle', 1.012, .35], ['sawtooth', 3, .13], ['sine', 5.98, .12]];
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
  depth.gain.value = diesel ? .39 : .37; amp.gain.value = .63;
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
      const t = ctx.currentTime, glide = diesel ? .115 : v > prev ? .055 : .105;
      prev = v; firing = hot;
      const f = diesel ? 48 + v * 46 : 35 + v * 132;
      for (const { o, ratio } of tones) o.frequency.setTargetAtTime(f * ratio, t, glide);
      pulse.frequency.setTargetAtTime(diesel ? 8 + 15 * v : 6 + 29 * v, t, glide);
      filter.frequency.setTargetAtTime(diesel ? 245 + v * 680 : 380 + v * 1240, t, glide);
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
  tone(f, .079, 'triangle', .15, { to: f * .84, atk: .006 });
  tone(f * 2, .055, 'sine', .068, { to: f * 2.23, atk: .005 });
  tone(f * 3, .049, 'sine', .034, { to: f * 2.61, at: .012 });
}
// Impacts are fired by the actual rebounds. The abrasive bed follows
// ground speed, so slow frames cannot let it outrun the aircraft.
export function bellySkid() {
  if (!ac) return { set() {}, stop() {} };
  const ctx = ac, out = ctx.createGain(), grind = ctx.createBiquadFilter();
  const src = ctx.createBufferSource(), snag = ctx.createOscillator(), mod = ctx.createGain();
  src.buffer = noiseBuf; src.loop = true; grind.type = 'lowpass'; grind.Q.value = 1.9;
  grind.frequency.value = 1800; out.gain.value = 0;
  src.connect(grind); grind.connect(out); out.connect(sfxBus);
  snag.type = 'triangle'; snag.frequency.value = 32; mod.gain.value = 0;
  snag.connect(mod); mod.connect(out.gain); snag.start(); src.start();
  let off = false;
  return {
    set(speed, pressure) {
      if (off) return;
      const t = ctx.currentTime, level = speed * pressure;
      grind.frequency.setTargetAtTime(260 + speed * 1630, t, .07);
      snag.frequency.setTargetAtTime(6 + speed * 31, t, .06);
      out.gain.setTargetAtTime(.58 * level, t, .035);
      mod.gain.setTargetAtTime(.38 * level, t, .042);
    },
    stop() {
      if (off) return;
      off = true;
      mod.gain.setTargetAtTime(0, ctx.currentTime, .012);
      release(src, out); snag.stop(ctx.currentTime + .06);
    }
  };
}
export const sfx = {
  turbineFail: () => {
    // A wobbling pair of rotors winds down into the last rush of air.
    tone(1120, 2.2, 'sine', .11, { to: 355, atk: .44, pan: -.36 });
    tone(1134, 2.1, 'sine', .07, { to: 328, atk: .52, pan: -.29 });
    noise(2.45, .63, 630, { type: 'bandpass', to: 2240, atk: 1.82, pan: .21 });
    noise(.86, .62, 420, { type: 'lowpass', at: 1.79, atk: .38, to: 1300 });
    tone(173, 2.28, 'triangle', .25, { to: 79, atk: 1.68 });
  },
  bellyHit: (force = 1, pan = 0) => {
    const rate = 1.32 - force * .54;
    clip('hull', force * .81, { rate, wet: .24, pan });
    clip('thud', force * .79, { rate, low: true });
    noise(.7, force * 1.08, 3600, { to: 330, at: .018, pan });
    // Crumpling sheet, buckling spars and fragments skipping away.
    for (const [i, f] of [276, 421, 736, 1175].entries()) {
      const side = i % 2 ? -.42 : .36;
      tone(f * rate, .64 + .084 * i, 'triangle', .18 * force, { at: .024 * i, to: f * .52, pan: side });
      noise(.38, .63 * force, f * 3, { type: 'bandpass', q: 2.8, at: .08 * i, to: f, pan: -side });
    }
    if (force < .8) return;
    for (const at of [1.61, 1.78, 2.06, 2.13, 2.35, 2.64, 2.91]) {
      noise(.19, (3.3 - at) * .21, 2250, { to: 740, at, pan: Math.sin(at * 24) * .46 });
    }
    clip('quake', .48, { rate: .93, low: true, at: .08 });
    tone(672, 1.45, 'sawtooth', .074, { to: 218, atk: .17, at: .14, pan: -.53 });
    for (let i = 0; i < 9; i++) {
      const at = .16 + .023 * i * i, side = (i % 2 ? 1 : -1) * (.21 + i * .071);
      noise(.09, .47 - .035 * i, 2900, { at, pan: side });
      tone(1780 + Math.random() * 920, .23, 'sine', .08 - .006 * i, { at, pan: side });
    }
  },
  // Soft sole first, followed by a short ring from the metal tread.
  footfall: (side = 0) => {
    // A heel on a hollow tread, then the toe and a short sole scrape.
    const f = 142 + Math.random() * 21;
    tone(f, .127, 'sine', .128, { to: 81, pan: side });
    noise(.057, .277, 2010, { to: 390, pan: side, atk: .002 });
    noise(.111, .173, 2820, { type: 'bandpass', q: 1.4, to: 860, at: .028, pan: side });
    tone(f * 3.65, .162, 'triangle', .071, { at: .034, pan: side });
  },
  tick: () => {
    tone(980, .046, 'triangle', .19, { to: 750, atk: .001 });
    noise(.018, .14, 3200, { type: 'bandpass', atk: .001 });
  },
  go: () => {
    [392, 587, 784].forEach((f, i) => {
      const at = i * .078;
      tone(f, i === 2 ? .31 : .118, 'triangle', .38, { at });
      tone(f * 2, .115, 'square', .055, { at, pan: (i - 1) * .26 });
    });
    tone(175, .235, 'sine', .27, { at: .156, to: 72 });
    noise(.118, .26, 2750, { type: 'bandpass', at: .15, to: 1030 });
    tone(1175, .174, 'sine', .14, { at: .181 });
  },
  whoosh: () => {
    noise(.34, .35, 420, { type: 'bandpass', to: 3600, atk: .085, pan: -.28 });
    noise(.25, .21, 2650, { type: 'bandpass', to: 350, atk: .04, at: .09, pan: .32 });
  },
  slam: () => {
    tone(172, .36, 'triangle', .43, { to: 49, atk: .003 });
    noise(.153, .54, 3300, { to: 265, atk: .001 });
    tone(82, .54, 'sine', .41, { to: 45, at: .019 });
    // A short metallic ring trails the impact on both sides.
    for (const pan of [-.36, .36]) {
      tone(pan < 0 ? 381 : 387, .39, 'triangle', .109, { at: .018, pan });
      noise(.44, .31, 1100, { type: 'bandpass', to: 310, at: pan < 0 ? .055 : .089, pan });
    }
  },
  table: () => {
    const f = 127 + Math.random() * 11;
    tone(f, .315, 'sine', .61, { to: 68 });
    tone(f * 1.83, .209, 'triangle', .411, { to: 197, atk: .002 });
    noise(.104, .78, 1740, { to: 260, atk: .002 });
    noise(.027, .44, 3600, { atk: .001 });
    [.041, .12, .165, .191].forEach((at, i) => {
      const pan = i % 2 ? .27 : -.2;
      noise(.037, .339 / (i + 1), 2770, { at, pan, atk: .001 });
      tone(834 + Math.random() * 311, .09, 'triangle', .121 / (i + 1), { at, pan });
    });
  },
  good: (delay = 0) => {
    tone(660, .1, 'triangle', .43, { at: delay });
    tone(990, .18, 'triangle', .4, { at: delay + .07 });
    tone(1980, .14, 'sine', .095, { at: delay + .075 });
  },
  bad: () => {
    // Two short, falling buzzer pulses leave the next input clear.
    [262, 174].forEach((f, i) => {
      const at = i * .106;
      tone(f, .153, 'triangle', .31, { at, to: f * .74 });
      tone(f * 1.052, .121, 'square', .074, { at, to: f * .79 });
    });
  },
  stepper: () => {
    const f = 202 + Math.random() * 38;
    tone(f, .218, 'sawtooth', .025, { to: f * 1.74, atk: .059, pan: -.24 });
    tone(f * 1.74, .266, 'triangle', .031, { to: f * .95, at: .183, atk: .044, pan: .26 });
    noise(.436, .047, 1300, { type: 'bandpass', q: 1.65, to: 2690, atk: .086 });
    // The carriage clicks closer together as it picks up speed.
    [0, .071, .12, .154, .181, .39, .422].forEach((at, i) => {
      noise(.032, i === 6 ? .079 : .055, 2400, { at, to: 740, pan: i * .09 - .27, atk: .001 });
    });
  },
  quack: () => {
    const f = 425 + Math.random() * 42;
    [0, .164].forEach((at, i) => {
      const reed = f * (i ? .83 : 1), d = i ? .147 : .122;
      tone(reed, d, 'sawtooth', .152, { at, to: reed * .65, atk: .024 });
      tone(reed * 2.03, d, 'triangle', .159, { at, to: reed * 1.13, atk: .018 });
      noise(d, .433, 1540, { type: 'bandpass', q: 2.7, to: 721, at, atk: .012 });
      tone(reed * 2.86, d * .82, 'sine', .063, { at, to: reed * 1.84, atk: .016 });
    });
  },
  coin: () => {
    tone(988, .074, 'triangle', .3);
    tone(1319, .26, 'sine', .28, { at: .06 });
    tone(3195, .15, 'sine', .09, { at: .061 });
  },
  cash: () => {
    noise(.074, .35, 1940, { to: 528, atk: .001 });
    tone(219, .101, 'triangle', .151, { to: 109 });
    [659, 988, 1319, 1976].forEach((f, i) => {
      const at = .023 + i * .041;
      tone(f, i === 3 ? .372 : .102, 'triangle', .221, { at, pan: .14 * (i - 1.5) });
    });
    noise(.042, .26, 2570, { at: .128, to: 755, atk: .001 });
    tone(1324, .362, 'sine', .138, { at: .152, pan: -.19 });
  },
  hit: () => {
    const f = 195 + Math.random() * 80;
    noise(.069, .23, 1470, { to: 310, atk: .001 });
    tone(f, .076, 'sine', .061, { to: 96, atk: .002 });
  },
  fire: () => {
    noise(.331, .315, 1170, { to: 2950, atk: .027 });
    tone(241, .212, 'triangle', .108, { to: 64 });
    noise(.13, .152, 3570, { type: 'bandpass', at: .068, to: 1090 });
    noise(.048, .101, 2840, { at: .113, atk: .001, to: 770 });
  },
  ice: () => {
    noise(.087, .258, 3820, { type: 'bandpass', to: 654, atk: .001 });
    noise(.35, .185, 1740, { type: 'bandpass', to: 4560, atk: .062 });
    [1167, 1783, 2113, 3094, 2637].forEach((f, i) => {
      const at = [0, .012, .033, .079, .133][i], pan = i % 2 ? .39 : -.39;
      tone(f, .29, 'sine', .124, { at, to: f * .98, pan, atk: .001 });
    });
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
    noise(.084, .51, 3920, { to: 480, atk: .001 });
    tone(134, .344, 'triangle', .327, { to: 47, atk: .003 });
    tone(83, .83, 'sine', .47, { to: 37, atk: .026 });
    noise(.9, .729, 1240, { to: 117, atk: .013 });
    noise(.847, .41, 698, { to: 167, at: .094, pan: -.43 });
    noise(.812, .42, 961, { to: 108, at: .169, pan: .43 });
    noise(.338, .233, 923, { to: 181, at: .306, pan: -.27 });
  },
  death: () => {
    [294, 262, 220, 147].forEach((f, i) => {
      const at = [0, .211, .42, .775][i], d = i === 3 ? .762 : .447;
      tone(f, d, 'triangle', .298, { at, to: f * (i === 3 ? .63 : .969) });
      tone(f / 2, d, 'sine', .184, { at, to: f * (i === 3 ? .315 : .484) });
      tone(f * 2, .233, 'square', .048, { at, atk: .008, pan: i % 2 ? .24 : -.24 });
    });
    noise(.652, .25, 1920, { at: .774, to: 170 });
  },
  drop: () => {
    // An early glint, then a second bell blooms as the light rises.
    [659, 988, 1319, 1976].forEach((f, i) => {
      const at = [0, .057, .123, .251][i];
      tone(f, .83, 'sine', .24, { at, pan: i % 2 ? .29 : -.29 });
      tone(f * 2.02, .408, 'sine', .122, { at });
    });
    noise(.832, .142, 1690, { type: 'bandpass', to: 4630, atk: .166 });
    tone(329, .758, 'triangle', .152, { at: .122, atk: .061 });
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
    // Each stretch catches for a moment before the next rise.
    [115, 171, 259].forEach((f, i) => {
      const at = i * .29;
      tone(f, .427, 'triangle', .263, { at, to: f * 2.13, atk: .062 });
      noise(.366, .191, 713 + i * 263, { at, type: 'bandpass', to: 2110, atk: .094 });
    });
    tone(644, .161, 'sine', .263, { at: .9, to: 1267 });
    tone(1079, .09, 'sine', .137, { at: .966, to: 860 });
  },
  steam: () => {
    noise(.971, .49, 4360, { type: 'bandpass', q: .59, to: 1330, atk: .048, pan: -.24 });
    noise(.867, .284, 2160, { type: 'bandpass', to: 3650, at: .041, atk: .14, pan: .23 });
    noise(.61, .317, 760, { type: 'bandpass', q: 6, to: 1730, atk: .118 });
    tone(965, .784, 'sine', .064, { to: 1630, atk: .16 });
  },
  breathIn: () => {
    noise(.3, .2, 760, { type: 'bandpass', to: 2500, atk: .125 });
    noise(.22, .14, 1700, { type: 'bandpass', q: 2, to: 3200, atk: .094, at: .063 });
  },
  breathOut: (n = 1) => {
    const f = 113 + n * 24;
    noise(.453, .429, 1360, { type: 'bandpass', to: 571, atk: .042 });
    tone(f, .438, 'triangle', .102, { to: f * 1.42, atk: .071 });
    noise(.352, .349, f * 4, { type: 'bandpass', q: 3.4, to: f * 6, atk: .106, at: .076 });
    noise(.155, .197, 1340, { type: 'bandpass', to: 560, at: .224, atk: .034 });
  },
  squeak: (at = 0) => {
    const f = 812 + Math.random() * 350;
    tone(f, .078, 'triangle', .103, { to: f * 1.48, at, atk: .009 });
    tone(f * 1.38, .054, 'triangle', .065, { to: f * .94, at: at + .035 });
    noise(.074, .078, 1850, { type: 'bandpass', q: 3, at });
  },
  plug: () => {
    tone(344, .077, 'sine', .438, { to: 997 });
    noise(.036, .409, 2890, { at: .04, atk: .001, to: 1070 });
    tone(184, .137, 'triangle', .328, { at: .045, to: 92 });
    tone(690, .057, 'triangle', .141, { at: .053, to: 388 });
  },
  bark: () => {
    const f = 304 + Math.random() * 43;
    [0, .182].forEach((at, i) => {
      const pitch = f * (i ? 1.13 : 1), d = i ? .141 : .159;
      // Begin with a breathy yip and let the throat resonate underneath.
      noise(d, .511, 1650, { type: 'bandpass', q: 1.4, to: 532, at, atk: .006 });
      tone(pitch, d, 'triangle', .269, { to: pitch * .56, at, atk: .014 });
      tone(pitch * 2.09, d * .81, 'sawtooth', .132, { to: pitch, at, atk: .021 });
      noise(d * .8, .347, pitch * 2.64, { type: 'bandpass', q: 3, at, to: pitch * 1.62, atk: .019 });
    });
  },
  pour: () => {
    noise(.19, .078, 2010, { type: 'bandpass', q: 2.2, to: 955, atk: .014 });
    for (const at of [.012, .058, .087]) {
      const f = 370 + Math.random() * 510;
      tone(f, .064, 'sine', .022, { at, to: f * 1.47, pan: Math.random() * .4 - .2 });
    }
  },
  kibble: () => {
    const f = 1400 + Math.random() * 1050;
    noise(.025, .105, f * 1.8, { type: 'bandpass', at: .037, atk: .001 });
    noise(.038, .16, f, { type: 'bandpass', q: 2.7, atk: .001 });
    tone(f * .53, .053, 'triangle', .042, { at: .017, to: f * .38, atk: .001 });
  },
  ring: () => {
    // Alternating bell strikes overlap just enough to keep the phone ringing.
    for (const turn of [0, .7]) for (let i = 0; i < 6; i++) {
      const at = turn + i * .06, f = i % 2 ? 789 : 995;
      tone(f * .5, .25, 'triangle', .06, { at, atk: .008 });
      tone(f, .21, 'sine', .153, { at, atk: .002 });
      tone(f * 2.28, .112, 'sine', .073, { at, atk: .002 });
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
    noise(.051, .33, 3100, { at: .038, to: 850, atk: .001 });
    tone(449, .094, 'triangle', .11, { at: .043, to: 362 });
    noise(.85, .335, 5600, { type: 'bandpass', q: .59, to: 2740, at: .04, atk: .02 });
  },
  clink: () => {
    // Two slightly different glasses, one on each side of the table.
    for (const pan of [-.27, .27]) {
      const k = pan < 0 ? 1 : 1.053, at = pan < 0 ? 0 : .011;
      tone(1210 * k, .64, 'sine', .193, { at, pan, atk: .001 });
      tone(2620 * k, .53, 'sine', .158, { at, pan, atk: .001 });
      tone(4320 * k, .42, 'sine', .071, { at, pan, atk: .001 });
    }
    noise(.032, .36, 4900, { atk: .001 });
    tone(203, .088, 'sine', .31, { to: 94 });
  },
  gulp: () => {
    const f = 152 + Math.random() * 44;
    tone(f * 3, .079, 'sine', .105, { to: f * 5.8, at: .078 });
    tone(f, .116, 'sine', .43, { to: f * 2.1, atk: .009 });
    noise(.149, .35, 1080, { type: 'bandpass', q: 2, to: 460, atk: .012 });
    tone(f * 2.4, .065, 'sine', .18, { at: .066, to: f * .93 });
  },
  chop: () => {
    noise(.055, .31, 2860, { to: 520, atk: .002 });
    tone(210 + Math.random() * 43, .072, 'triangle', .16, { to: 110, at: .008 });
    tone(544, .045, 'triangle', .087, { at: .021, to: 403, atk: .001 });
    noise(.055, .24, 2040, { at: .022, atk: .001 });
  },
  sizzle: () => {
    // One short grain per call. Sustained frying is a stream of these.
    const pop = Math.random() < .35;
    noise(.075, .084, 4700, { type: 'highpass', at: .032 + Math.random() * .04, pan: Math.random() - .5 });
    noise(pop ? .058 : .196, pop ? .158 : .114, 3450 + Math.random() * 2790,
      { type: 'bandpass', q: pop ? 1.3 : .65, atk: pop ? .001 : .011, to: 2380 });
  },
  key: () => {
    noise(.023, .102, 4680, { at: .043, atk: .001, type: 'bandpass' });
    noise(.024, .15, 3200, { type: 'bandpass', to: 1700, atk: .001 });
    tone(480 + Math.random() * 160, .039, 'triangle', .079, { to: 412, at: .01, atk: .001 });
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
  dart: (flight = .2) => {
    // A fingertip flick followed by air across the flights. Clear the last
    // 35 ms so the impact has its own attack, including on the side angle.
    noise(.021, .34, 4150, { type: 'highpass', atk: .001, pan: -.27 });
    noise(flight - .035, .45, 4400, { type: 'bandpass', to: 780, q: .93, atk: .018, pan: -.27 });
    noise(.077, .28, 2600, { type: 'bandpass', to: 920, at: flight - .118, atk: .012, pan: .18 });
    tone(1350, .095, 'triangle', .068, { to: 410, atk: .007 });
  },
  dartHit: (points = 20, opponent = false) => {
    if (!ac) return;
    const big = points >= 50, miss = !points;
    const power = (opponent ? .77 : 1) * (big ? 1.14 : miss ? .65 : 1);
    const pitch = (big ? .93 : miss ? 1.24 : 1) * (.97 + Math.random() * .06);
    const t = clk(), body = ac.createOscillator(), env = ac.createGain();
    // The low board mode needs time to ring. A single exponential release
    // loses most of the thump before the pitch sweep reaches the low end.
    body.frequency.setValueAtTime(143 * pitch, t);
    body.frequency.exponentialRampToValueAtTime(89 * pitch, t + .021);
    body.frequency.exponentialRampToValueAtTime(54 * pitch, t + .198);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1.08 * power * lvl, t + .002);
    env.gain.exponentialRampToValueAtTime(.52 * power * lvl, t + .049);
    env.gain.exponentialRampToValueAtTime(.0001, t + .235);
    body.connect(env); env.connect(sfxBus); body.start(t); body.stop(t + .24);
    // Tip, compressed sisal and wood. Midrange carries the knock on small speakers.
    noise(.014, .73 * power, 5200, { type: 'highpass', atk: .0006 });
    noise(.064, 1.1 * power, 1640, { to: 325, atk: .001 });
    tone(266 * pitch, .109, 'triangle', .45 * power, { to: 163 * pitch, atk: .001 });
    tone(196 * pitch, .136, 'sine', .31 * power, { to: 133 * pitch, at: .009 });
    if (!miss) for (let i = 0; i < 4; i++) {
      const f = (345 - 14 * i) * pitch;
      tone(f, .052, 'triangle', .15 * power * .65 ** i, { at: .027 + i * .034, to: f * .93 });
    }
  },
  bull: () => {
    tone(110, 1.32, 'sine', .56, { to: 65, at: .116 });
    for (const [f, v] of [[196, .26], [523, .18], [741, .12], [1187, .09]]) tone(f, 1.55, 'sine', v, { atk: .012, at: .116 });
    noise(.24, .5, 2600, { to: 250, at: .116 });
    tone(435, .53, 'triangle', .22, { to: 1630, at: .16, atk: .099 });
    [784, 988, 1175, 1568, 1175, 1568, 1976, 2349].forEach((f, i) => {
      tone(f, i === 7 ? .49 : .23, 'triangle', .18, { at: .5 + i * .065, pan: i % 2 ? .25 : -.25 });
    });
    noise(1.27, .29, 1250, { type: 'bandpass', q: .6, atk: .25, at: .29 });
  },
  ton80: () => {
    // Three short horn blasts, then hold the fourth over the crowd.
    for (const [at, lift] of [[0, .75], [.21, .84], [.42, .89], [.78, 1]]) {
      const d = at < .78 ? .21 : 1.04;
      for (const [f, v, pan] of [[233, .18, 0], [466, .16, -.25], [587, .14, .28], [699, .12, -.15]]) {
        tone(f * lift, d, 'sawtooth', v, { at, to: f * lift * 1.012, atk: d * .16, pan });
      }
      noise(d, .13, 1670, { type: 'bandpass', q: 1.6, at });
    }
    tone(94, .81, 'sine', .72, { to: 40 });
    for (let i = 0; i < 9; i++) {
      const at = .8 + i * .2, strong = i % 2 === 0;
      tone(134, .183, 'sine', strong ? .61 : .35, { to: 53, at });
      noise(.084, strong ? .38 : .57, strong ? 1100 : 2470, { at, to: 620, pan: strong ? -.17 : .18 });
    }
    noise(2.7, .42, 1200, { type: 'bandpass', q: .55, atk: .48, pan: -.32 });
    noise(2.35, .27, 2180, { type: 'bandpass', q: .78, atk: .71, at: .2, pan: .36 });
    [466, 587, 699, 932, 1175].forEach((f, i) => tone(f, .49, 'triangle', .19, { at: 1.85 + i * .09 }));
  },
  chalk: () => {
    [0, .068, .166, .244].forEach((at, i) => {
      noise(i % 2 ? .075 : .11, .151, 3450 + Math.random() * 1300, { type: 'bandpass', q: 2.4, at, to: i % 2 ? 2400 : 5150, atk: .009 });
    });
    noise(.105, .112, 930, { at: .063, type: 'bandpass', to: 2210, atk: .017 });
    tone(1610, .081, 'sine', .032, { at: .169, to: 2170, atk: .014 });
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
    for (const at of [0, .063, .11, .147]) noise(.084, .31, 480, { at, to: 180 });
    noise(.16, .38, 1150, { to: 380 });
    tone(62, .96, 'triangle', .29, { to: 170, atk: .12 });
    tone(125, .95, 'sawtooth', .13, { to: 343, atk: .17 });
    noise(1.25, .43, 320, { type: 'bandpass', q: .7, to: 1350, atk: .48 });
    tone(205, .68, 'sawtooth', .069, { at: .53, to: 149, atk: .078 });
    tone(113, .79, 'triangle', .19, { at: .54, to: 74, atk: .09 });
  },
  jet: () => {
    // Turbine whine, wide exhaust and receding wake.
    tone(142, 1.86, 'triangle', .105, { to: 360, atk: .55 });
    tone(562, 1.65, 'sine', .048, { to: 1390, atk: .86 });
    for (const pan of [-.55, .55]) noise(2.7, .394, 340, { at: pan > 0 ? .27 : 0, type: 'bandpass', to: 2150, q: .7, atk: 1.05, pan });
    tone(728, 1.33, 'sine', .057, { at: 1.09, atk: .098, to: 245, pan: .58 });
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
    noise(.092, .31, 1380, { at: .172, to: 410, atk: .001 });
    tone(514, .38, 'triangle', .132, { at: .046, to: 115, atk: .032 });
    tone(701, .115, 'triangle', .29, { at: .04, to: 654 });
  },
  ping: (pan = 0) => {
    tone(1430 + Math.random() * 470, .16, 'sine', .13, { pan, at: .006, to: 885 });
    return clip('ping', .91, { rate: 1.23, vary: .12, pan, wet: .12 });
  },
  blast: (size = 1, pan = 0) => {
    clip('blast', Math.min(1.34, size), { rate: 1.51 - size * .23, pan: pan * .77, wet: .24, cut: 3250 });
    noise(.58, .41 * size, 2110, { at: .18, atk: .053, pan, to: 258 });
    clip('ping', .49 * size, { rate: .81, pan, vary: .15, at: .075 });
    clip('thud', 1.14 * Math.min(1.32, size), { rate: 1.11 - size * .17, low: true, at: .017 });
    if (size > 1.2) clip('tail', .61, { rate: .78, pan: -pan * .5, at: .19, cut: 1150, wet: .5 });
  },
  cannon: () => {
    clip('cannon', 1.29, { vary: .03, wet: .33 });
    clip('thud', 1.61, { rate: .82, low: true, at: .014 });
    clip('tail', .68, { rate: .74, cut: 1450, wet: .51, at: .065 });
    noise(.224, .45, 1480, { type: 'bandpass', at: .175, atk: .049, to: 480 });
    clip('ping', .46, { rate: .57, at: .37, cut: 1820 });
  },
  quake: (v = 1, pan = 0, at = 0) => {
    clip('quake', 1.13 * v, { rate: 1.19, pan: pan * .3, at, low: true });
    noise(1.12, .39 * v, 520, { type: 'bandpass', q: .6, to: 135, pan, at: at + .14, atk: .1 });
  },
  bigBlast: (k = 1, pan = 0, d = 20) => {
    const near = Math.min(1, 26 / (d + 10)), v = Math.max(.37, near) * Math.min(1.2, .55 + k * .5);
    clip('blast', .78 * v, { rate: 1.04 - k * .11, pan: pan * .68, wet: .3, cut: 490 + 1870 * near ** 2 });
    clip('ping', .31 * v, { rate: .64, pan, vary: .1, at: .08 + .12 * (1 - near) });
    clip('quake', 1.04 * v, { rate: 1.21 - k * .12, low: true, at: .035 });
    clip('tail', .44 * v, { rate: .81, pan: -pan * .5, at: .14 + .19 * (1 - near), cut: 1720, wet: .61 });
  },
  crumble: (pan = 0) => {
    // The impact, then an avalanche of smaller stones. Keep the metal scrap out.
    clip('thud', .85, { rate: .96, low: true, pan });
    clip('tail', .56, { rate: 1.26, pan, cut: 1700, wet: .29 });
    noise(.47, .89, 2800, { to: 350, pan });
    for (let i = 0; i < 8; i++) {
      const at = .05 + i * i * .016 + Math.random() * .056, p = pan * .62 + Math.random() * .74 - .37;
      noise(.148, .98 - i * .06, 1150 + Math.random() * 2650, { to: 420, at, pan: p, atk: .001 });
      tone(190 + Math.random() * 170, .105, 'triangle', .4 - .033 * i, { at, to: 97, pan: p });
    }
  },
  crash: () => {
    // Ceiling gives way, armour hits the floor, dust settles.
    clip('tail', .68, { rate: .95, wet: .34 });
    clip('thud', 1.34, { rate: .97, low: true });
    clip('hull', .64, { rate: 1.29, at: .19 });
    noise(.72, .82, 5200, { type: 'bandpass', q: .69, to: 490 });
    for (let i = 0; i < 11; i++) {
      const at = .095 + i * i * .011 + Math.random() * .06, pan = Math.random() * 1.5 - .75;
      noise(.14, 1.1 - i * .078, 2200 + Math.random() * 3900, { type: 'bandpass', q: 1.1, at, pan });
      const f = 2280 + Math.random() * 2330;
      tone(f, .26, 'sine', .132 - i * .01, { at, pan, to: f * .97 });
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
    tone(81, 2.84, 'triangle', .245, { to: 564, atk: .74 });
    tone(164, 2.85, 'sine', .173, { to: 1128, atk: 1.81 });
    noise(2.83, .27, 500, { type: 'bandpass', q: 1.24, to: 3870, atk: 2.42 });
    // The beam fires at 2.9 seconds. The accelerating pulse ends just before it.
    for (const at of [.35, .89, 1.34, 1.7, 1.99, 2.22, 2.4, 2.54, 2.65, 2.73]) {
      const f = 278 + at * 224;
      tone(f, .098, 'triangle', .127, { at, to: f * .84 });
      tone(f * 1.5, .075, 'sine', .052, { at, to: f * 1.41 });
    }
  },
  beam: () => {
    // The plane hit supplies the bass. The ray stays visible for 700 ms.
    noise(.65, .87, 2900, { type: 'bandpass', q: .6, to: 420, atk: .018 });
    tone(1128, .39, 'sawtooth', .32, { to: 85 });
    tone(564, .47, 'triangle', .32, { to: 42, atk: .074 });
    for (const [i, pan] of [-.42, .42, -.28, .28].entries()) {
      const at = .105 + i * .117;
      tone(683 - 57 * i, .23, 'sawtooth', .136, { to: 151, at, pan });
      noise(.22, .44, 3420, { type: 'bandpass', to: 740, at, pan });
    }
  },
  dirt: (pan = 0) => {
    noise(.14, 1.14, 1790, { to: 325, pan, atk: .002 });
    tone(152 + Math.random() * 38, .152, 'triangle', .57, { to: 65, pan });
    for (const at of [.038, .097, .178]) {
      noise(.114, .56, 1700 + Math.random() * 2350, { to: 680, at: at + Math.random() * .025, pan });
    }
  },
  rip: () => {
    noise(.24, .244, 4600, { type: 'bandpass', to: 820, atk: .059 });
    for (const [i, at] of [0, .013, .031, .055, .087, .138].entries()) {
      noise(.047, .28, 4400 - i * 531, { type: 'bandpass', q: 1.2, at, atk: .001, pan: i * .14 - .35 });
    }
    tone(285, .12, 'triangle', .164, { to: 68, at: .132 });
  },
  clamp: () => {
    const f = 614 + Math.random() * 140;
    noise(.051, .52, 3400, { to: 470 });
    tone(201, .135, 'triangle', .312, { to: 79 });
    tone(f, .144, 'triangle', .105, { at: .058 });
    tone(f * 2.24, .113, 'sine', .073, { at: .058 });
    noise(.063, .37, 3200, { type: 'bandpass', at: .058 });
    noise(.19, .13, 5200, { type: 'highpass', at: .062, atk: .032 });
  },
  power: () => {
    tone(85, .89, 'triangle', .24, { to: 587, atk: .215 });
    tone(173, .93, 'sawtooth', .066, { to: 1175, atk: .31 });
    noise(.9, .18, 720, { type: 'bandpass', to: 3820, atk: .46 });
    for (const [i, f] of [294, 440, 587, 880].entries()) {
      tone(f, .5, 'triangle', .137, { at: .63 + i * .067, pan: i * .2 - .3 });
      tone(f * 2, .27, 'sine', .057, { at: .63 + i * .067 });
    }
    tone(147, .6, 'sine', .179, { at: .837 });
  },
  star: () => {
    tone(1175, .61, 'sine', .28);
    tone(2349, .38, 'triangle', .19, { pan: -.26 });
    tone(3521, .83, 'sine', .14, { at: .068, pan: .27 });
    tone(1760, .71, 'sine', .19, { at: .122 });
  },
  farBlast: (pan = 0) => {
    // A distant pressure wave without the ringing metal of a close hit.
    clip('tail', .77, { rate: .81, pan: pan * .81, cut: 920, wet: .69 });
    clip('thud', .58, { rate: .88, pan: pan * .7, cut: 690, at: .032 });
    clip('tail', .35, { rate: .63, pan: -pan * .49, cut: 520, wet: .4, at: .33 });
  },
  hull: () => {
    clip('hull', 1.44, { vary: .09 });
    clip('ping', .78, { rate: .78, at: .052, wet: .28 });
    noise(.46, .57, 3300, { type: 'bandpass', to: 470, at: .084 });
  },
  spin: () => {
    tone(93, 1.06, 'sawtooth', .059, { to: 486, atk: .44 });
    tone(186, 1.09, 'triangle', .061, { to: 977, atk: .49 });
    noise(1.07, .16, 695, { type: 'bandpass', q: 1.2, to: 2400, atk: .58 });
    for (const [i, at] of [0, .169, .302, .41, .5, .58, .648, .702, .75, .795, .835].entries()) {
      noise(.063, .26, 1720, { type: 'bandpass', at, to: 880 });
      tone(224 + i * 14, .048, 'triangle', .088, { at, to: 139 });
    }
  },
  gunUp: () => {
    tone(73, 1.21, 'triangle', .157, { to: 146, atk: .144 });
    tone(227, 1.25, 'sawtooth', .064, { to: 447, atk: .37 });
    noise(1.15, .31, 1650, { type: 'bandpass', q: .9, to: 660, atk: .42 });
    for (const at of [0, .21, .4, .55, .71, .9, 1.12]) {
      noise(.071, .31, 2550, { type: 'bandpass', q: 1.2, at, to: 620 });
      tone(484, .063, 'triangle', .082, { at, to: 211 });
    }
    tone(202, .176, 'triangle', .22, { at: 1.14, to: 84 });
    noise(.128, .37, 3160, { at: 1.149, to: 610 });
  },
  lock: () => {
    for (const [i, f] of [934, 1110, 1320, 1320].entries()) {
      const at = [0, .124, .227, .311][i];
      tone(f, i === 3 ? .14 : .082, 'triangle', .123, { at, atk: .007 });
      tone(f * 2, .056, 'sine', .048, { at });
    }
  },
  // At closest approach these repeat every 90 ms.
  beep: () => {
    tone(1590, .071, 'sine', .086, { atk: .013 });
    tone(2385, .046, 'sine', .031, { atk: .007 });
  },
  rocket: () => {
    noise(.083, .39, 2820, { to: 655, atk: .002 });
    tone(233, .26, 'triangle', .096, { to: 83 });
    noise(.68, .32, 1140, { type: 'bandpass', to: 3750, q: .78, atk: .147 });
    tone(844 + Math.random() * 122, .51, 'sine', .049, { to: 263, atk: .154 });
    noise(.42, .19, 2260, { type: 'bandpass', to: 437, at: .243, atk: .052 });
  },
  alarm: () => {
    for (let i = 0; i < 4; i++) {
      const f = i % 2 ? 555 : 740, at = i * .28;
      tone(f, .248, 'triangle', .147, { at, atk: .042, to: f * .91 });
      tone(f * 2.01, .16, 'sine', .054, { at, atk: .014, to: f * 1.91 });
      tone(f / 2, .257, 'sawtooth', .057, { at, atk: .027, to: f * .45 });
    }
  },
  buzz: () => {
    // A caffeine flutter with a little electrical hum.
    for (const [i, at] of [0, .274, .482, .681, .83, .966, 1.089, 1.199, 1.298, 1.401, 1.523].entries()) {
      const f = 163 + i * 9;
      tone(f, .171, 'triangle', .0083, { at, to: f * 1.1, atk: .018 });
      noise(.189, .034, f * 5, { type: 'bandpass', to: f * 8, q: 1.6, at, atk: .026 });
    }
  },
  fall: () => {
    // The barrage shell lands at 1.05 seconds.
    tone(1700, 1.032, 'sine', .183, { to: 165, atk: .25 });
    tone(1742, 1.044, 'sine', .103, { to: 161, atk: .649 });
    noise(.991, .44, 2090, { type: 'bandpass', q: .71, to: 515, atk: .76 });
    noise(.317, .49, 3100, { type: 'bandpass', to: 713, atk: .158, at: .72 });
  },
  bonk: () => {
    tone(408, .092, 'triangle', .319, { to: 152 });
    noise(.048, .41, 1460, { to: 511 });
    tone(741, .258, 'sine', .162, { to: 247, at: .012 });
    tone(389, .154, 'triangle', .113, { to: 629, at: .142 });
  },
  // Each stage gets a different envelope and follows the pilot across the stereo field.
  thwack: (pan = 0) => {
    clip('thud', .44, { rate: 1.85, vary: .13, pan });
    noise(.072, .86, 2500 + Math.random() * 1060, { to: 440, atk: .001, pan });
    tone(292 + Math.random() * 84, .086, 'triangle', .43, { to: 83, pan });
  },
  tear: (pan = 0) => {
    clip('thud', .412, { rate: 1.33, pan });
    noise(.159, .87, 4280, { type: 'bandpass', q: .74, to: 421, atk: .005, pan });
    for (const at of [.026, .055, .106]) noise(.063, .711, 3100, { to: 474, at, pan, atk: .001 });
    tone(294, .183, 'triangle', .388, { to: 89, at: .026, pan });
  },
  breakup: (pan = 0) => {
    clip('thud', .57, { rate: 1.09, pan, low: true });
    clip('tail', .45, { rate: 1.52, pan, cut: 3100, at: .056 });
    noise(.178, .89, 3150, { type: 'bandpass', to: 360, q: .71, atk: .002, pan });
    for (const side of [-.38, .38]) {
      const p = pan * .6 + side;
      noise(.623, .52, 4930, { type: 'bandpass', q: .62, to: 839, atk: .103, at: .043, pan: p });
      noise(.185, .41, 4150, { to: 480, at: .118 + side * .086, pan: p });
    }
  },
  drum: () => {
    // A very small kick gets the doctor's full attention.
    for (const [at, f, v] of [[0, 125, .54], [.144, 94, .69]]) {
      tone(f, .42, 'sine', v, { to: 54, at });
      tone(f * 2.41, .209, 'triangle', v * .45, { to: 118, at });
      noise(.062, .51, 843, { at, to: 241 });
    }
  },
  fanfare: () => {
    for (const [at, f] of [[0, 523], [.085, 659], [.169, 784], [.325, 1175], [.434, 1047]]) {
      const last = at === .434, d = last ? .627 : .196;
      tone(f, d, 'triangle', .215, { at, atk: .012, pan: -.2 });
      tone(f / 2, d, 'sawtooth', .12, { at: at + .007, atk: .015, pan: .2 });
      if (last) for (const note of [659, 784]) tone(note, d, 'sine', .088, { at });
    }
    tone(174, .317, 'triangle', .157, { to: 82 });
    tone(131, .63, 'triangle', .193, { at: .434 });
    for (const at of [.249, .336, .434]) noise(.128, .132, 3100, { type: 'bandpass', at });
    noise(.54, .076, 5600, { type: 'highpass', at: .435 });
  },
  choir: () => {
    for (const [i, f] of [196, 262, 330, 392, 523].entries()) {
      const at = i * .063, pan = (i - 2) * .33;
      tone(f * .987, 2.47, 'triangle', .118, { atk: .46, at, pan, to: f * 1.035 });
      tone(f * 1.009, 2.55, 'sine', .078, { atk: .61, at, pan: -pan, to: f * .995 });
      const partial = f * [4, 3, 2, 2, 2][i];
      tone(partial, 2.19, 'sine', .049, { atk: .88, at: at + .09, pan });
    }
    noise(2.09, .067, 1370, { type: 'bandpass', to: 2590, atk: .49 });
    for (const [i, f] of [784, 1047, 1319].entries()) tone(f, 1.49, 'sine', .058, { at: .93 + i * .06, atk: .36 });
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
let beat = 0; const LV = { bigBlast: .68, quake: .77, crumble: .34, crash: 0.28, mech: 0.31, charge: .8, beam: 0.78, tick: 1.7, key: 2.5, chalk: 2, beep: 3.6, lock: 2.8, hit: 5.9, pour: 5.5, kibble: 4.4, sizzle: 1.2, chop: 2.6, squeak: 2.7, zap: 3.4, thunk: 1.3, gulp: .93, dart: 1.19, breathIn: 2, breathOut: .98, plug: 1.1, bonk: 1.7, clamp: 1.7, rip: 2.5, dash: 2.7, whoosh: 3.1, splash: 1.5, steam: 0.58, stepper: 6, buzz: 16, go: .89, good: 1, coin: 1, cash: .98, ice: .83, magic: 1.2, bad: 1.9, ring: 1.2, hang: 1.2, quack: 1.28, bark: 1.8, horn: 2.3, fire: 3.5, inflate: .88, rocket: 2.45, alarm: 2.1, spin: 2.8, gunUp: 1.8, fall: .58, jet: 1.8, engine: 0.99, crack: .69, clink: 0.53, drop: .51, node: .65, star: .48, bell: 0.61, choir: .95, cheer: 1.85, fanfare: 1.6, power: 1.1, death: 0.93, slam: 1.2, table: .78, dartHit: .87, drum: .61, boom: 1.1, bull: .6, ton80: .66, hull: .2, blast: 0.2, cannon: 0.19, farBlast: .24, dirt: 0.55, gat: .30, ping: .28, gatTail: .28, thwack: .56, tear: .73, breakup: 0.72 };
const DUCK = { dartHit: .105, bellyHit: .58, slam: .5, boom: .9, blast: .7, farBlast: .4, hull: .6, cannon: .45, beam: .6, mech: .5, crumble: .4, gat: .1, breakup: .24, bull: 1.6, ton80: 1.8, fanfare: 1, alarm: 1, crash: 1 }; // the music steps back for these
// Several destroyed objects can report the same impact on one frame.
// Coalesce those calls before allocating nodes or restarting music ducking.
const spacing = {
  blast: .075, bigBlast: .09, farBlast: .12, quake: .15, crumble: .18,
  crack: .08, dirt: .065, hull: .12, ping: .032, tear: .05, thwack: .04, breakup: .09,
  boom: .075, gatTail: .08
};
const lastCue = new Map();
for (const k of Object.keys(sfx)) {
  const f = sfx[k];
  sfx[k] = (...a) => {
    if (ac && !ac.startRendering && spacing[k]) {
      const now = ac.currentTime;
      if (now - (lastCue.get(k) ?? -Infinity) < spacing[k]) return;
      lastCue.set(k, now);
    }
    const was = lvl;
    lvl = LV[k] ?? 1;
    if (DUCK[k] && duckBus && levels.effects && (k !== 'gat' || !a[0])) {
      const t = ac.currentTime, g = duckBus.gain;
      // Repeated rounds leave the groove audible. Bigger one-shots get more space.
      g.cancelScheduledValues(t);
      g.setTargetAtTime(k === 'gat' ? .82 : .57, t, k === 'dartHit' ? .007 : .024);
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
  stream.type = 'bandpass'; stream.Q.value = fizz ? .68 : 1.38; stream.frequency.value = 880;
  out.gain.value = 0;
  src.connect(stream); stream.connect(out); out.connect(sfxBus); src.start();
  // The glass resonates under the pour. A second, quieter band carries
  // the low gurgle of water or the fine hiss above a carbonated drink.
  const glass = ac.createBiquadFilter(), bed = ac.createGain();
  glass.type = 'bandpass'; glass.Q.value = fizz ? .88 : 3.2;
  glass.frequency.value = fizz ? 5100 : 390;
  bed.gain.value = fizz ? .42 : .94;
  src.connect(glass); glass.connect(bed); bed.connect(out);
  let next = 0, off = false, prev = -1, height = -1;
  return {
    set(v, fill = .5) {
      if (off) return;
      const t = ac.currentTime;
      if (v !== prev) out.gain.setTargetAtTime(v * (.17 + fizz * .015), t, .033);
      if (Math.abs(height - fill) > .01) {
        stream.frequency.setTargetAtTime(660 + fill * 1340 + fizz * 720, t, .07);
        glass.frequency.setTargetAtTime(fizz ? 4700 + fill * 1500 : 320 + fill * 480, t, .09);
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
  // Two bars per line, grouped by chord.
  chill: T(94,
    'D2 . . A1 . . C2 .   G1 . . . B1 . . D2   C2 . . G1 . . B1 .   A1 . E2 . . . C#2 .',
    '. . F4 A4 . . E4 .   . . D4 . . . B3 .   . . E4 G4 . . B4 .   . . A4 . G4 . . .',
    'Dm7 G7 Cmaj7 A7', 'x.....x.x....x..', '....x.......x...', '..x...x.x.x...x.',
    { lw: 'triangle', lv: .16, ld: .45, bv: .32, pad: .057, arp: .033, aw: 'sine', ap: [2, 1, 3, 0], as: 4, perc: '...x.....x...x..', sw: .2 }),
  boss: T(162,
    'D2 D2 . A1 . D2 . F2   A#1 . F2 A#1 . . A1 .   G1 G1 . D2 . G2 . F2   A1 . E2 . A1 . C#2 .',
    'D4 . . A4 . . F4 .   . . D4 . F4 . . .   G4 . . D5 . . A#4 .   A4 . . E4 . C#4 . .',
    'Dm A# Gm A7', 'x..x.x..x..x..x.', '....x.......x...', 'x.x...x.x.x..xx.',
    { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .103, ld: .29, pad: .05, arp: .038, aw: 'triangle', ap: [0, 2, 1, 2], as: 2, perc: '..x...x...x....x' }),
  trade: T(138,
    'A1 . . A2 . E2 . G2   F2 . . C2 . . E2 .   D2 . . A1 . C2 . D2   E2 . . B1 . . G#1 .',
    '. A4 C5 . . E5 . C5   . A4 . . . C5 . .   . F4 A4 . . D5 . A4   . G#4 . B4 . . . .',
    'Am7 Fmaj7 Dm7 E7', 'x...x...x...x...', '....x.......x...', '..x...x...x...x.',
    { bw: 'sawtooth', bv: .21, lw: 'square', lv: .074, ld: .17, pad: .05, arp: .033, ap: [0, 2, 3, 1], as: 1, stab: '...x..x....x..x.', perc: '.x.....x.x...x..' }),
  tuna: T(124,
    'C2 . . . G2 . . B1   A1 . E2 . G2 . . .   D2 . . . A1 . . C2   G1 . D2 . B1 . . .',
    'E4 . G4 . . G4 C5 .   . . B4 A4 . . . .   F4 . A4 . . A4 D5 .   . . B4 . G4 . D4 .',
    'C Am7 Dm7 G7', 'x.......x.....x.', '....x.......x...', 'x.x...x.x.x...x.',
    { lw: 'triangle', lv: .18, ld: .29, bv: .33, pad: .044, pw: 'triangle', stab: '..x...x...x...x.', arp: .03, aw: 'sine', as: 4, perc: '...x.x.....x....', sw: .28 }),
  doom: T(76,
    'C2 . . C2 . . . .   G#1 . . . . . D#2 .   F1 . . F2 . . . .   G1 . . . . . B1 .',
    'G4 . . . . D#4 . .   . . D4 . . . D#4 .   G#4 . . . . C4 . .   . . B3 . . . . .',
    'Cm G#maj7 Fm G7', 'x..x............', '', '',
    { bw: 'sawtooth', bv: .225, lw: 'sine', lv: .16, ld: 1.05, pad: .09, arp: .028, aw: 'sine', ap: [0, 3, 2, 1], as: 4, wash: 1 }),
  cook: T(144,
    'A1 . . E2 . . A2 .   C2 . . F2 . . E2 .   B1 . . E2 . . G#2 .   A2 . E2 . . . C2 B1',
    '. . A4 C5 . B4 A4 .   . . C5 . A4 . . .   . . G#4 B4 . A4 G#4 .   A4 . . E4 . . . .',
    'Am Fmaj7 E7 Am', 'x..x..x.x.....x.', '....x.......x...', '..x...x.x.x...x.',
    { lw: 'square', lv: .072, ld: .18, bv: .35, pad: .04, stab: '.x.....x...x..x.', arp: .032, as: 2, perc: 'x....x....x....x', sw: .06 }),
  code: T(116,
    'E2 . . B1 . . E2 .   C2 . . G1 . . D2 .   A1 . . E2 . . G2 .   B1 . . F#2 . . D#2 .',
    'B4 . . G4 . . E4 .   . . . G4 A4 . B4 .   C5 . . A4 . . E4 .   F#4 . . D#4 . . . .',
    'Em Cmaj7 Am7 B7', 'x.....x.x..x....', '....x.......x...', 'x..x..x.x..x..x.',
    { lw: 'triangle', lv: .157, ld: .38, bv: .33, pad: .061, arp: .04, aw: 'sine', ap: [0, 2, 1, 3, 2, 1], as: 2, perc: '..x..x.......x..', sw: .09 }),
  drive: T(134,
    'A1 . A2 . . E2 A1 .   F2 . F1 . . C2 E2 .   C2 . C3 . . G2 C2 .   G1 . G2 . . D2 B1 .',
    'E5 . . . . C5 . B4   A4 . . . . . G4 .   E4 . . . . G4 . C5   B4 . . . . D5 . .',
    'Am7 Fmaj7 C G', 'x...x...x...x...', '....x.......x...', '..x...x...x...xx',
    { bw: 'sawtooth', bv: .214, lw: 'sawtooth', lv: .089, ld: .49, pad: .065, arp: .039, aw: 'triangle', ap: [0, 1, 2, 1, 3, 1, 2, 1], as: 1, clap: 1 }),
  bar: T(112,
    'E2 . . G2 A2 . A#2 B2   A2 . E2 . C#2 . . D2   E2 . . B1 D2 . E2 .   B1 . F#2 . A2 . D#2 .',
    '. . G4 . . A4 A#4 B4   . . . . . A4 G4 .   . . D5 . . B4 A4 .   . . F#4 . . . . .',
    'Em7 A7 Em7 B7', 'x.....x.x..x....', '....x.......x...', 'x.x...x.x.x...x.',
    { lw: 'sawtooth', lv: .064, ld: .26, bv: .32, pad: .042, pw: 'triangle', stab: '...x..x....x....', arp: .025, aw: 'sine', as: 4, sw: .26, clap: 1 }),
  exec: T(116,
    'G1 . . D2 . . G2 .   F2 . . . A#1 . D2 .   D#2 . . A#1 . . G1 .   D2 . . A1 . . F#1 .',
    'G3 . . D4 . . A#3 .   . . F4 . D4 . . .   G4 . . D#4 . . A#3 .   . . A4 . F#4 . . .',
    'Gm A# D#maj7 D7', 'x.......x..x....', '....x.......x...', 'x...x...x...x..x',
    { bw: 'sawtooth', bv: .226, lw: 'sawtooth', lv: .083, ld: .46, pad: .071, arp: .035, aw: 'triangle', ap: [0, 2, 1, 3], as: 2, perc: '..xx......xx..x.' }),
  outro: T(138,
    'C2 . . G2 . C3 . B1   A1 . E2 . A2 . . G2   F2 . . C2 . A1 . F2   G1 . D2 . G2 . B1 .',
    'G4 . . D5 . B4 . .   A4 . . E5 . C5 . .   A4 . C5 . . E5 D5 .   B4 . . D5 . . . .',
    'Cmaj7 Am7 Fmaj7 G7', 'x...x...x...x...', '....x.......x...', '..x...x...x..xx.',
    { bw: 'sawtooth', bv: .212, lw: 'square', lv: .076, ld: .35, pad: .067, arp: .045, aw: 'triangle', ap: [0, 2, 1, 3, 2, 1], as: 2, clap: 1, perc: 'x..x..x....x...x' }),
};
const ANSWERS = {
  chill: 'A4 . . C5 . D5 . A4 . B4 . D5 . . F5 . E5 . . B4 . C5 . G4 A4 . . C#5 E5 . . .',
  boss: 'D5 . D5 A4 . D5 F5 E5 D5 . . A#4 . F5 D5 . G5 . G5 D5 . G5 F5 D5 E5 . . C#5 E5 G5 E5 C#5',
  trade: 'E5 . C5 E5 . G5 . E5 . C5 . E5 F5 . A5 . F5 . D5 F5 . A5 . F5 E5 . D5 B4 . G#4 B4 .',
  tuna: 'C5 . . G4 . C5 E5 . E5 . E5 . C5 . A4 B4 C5 . . A4 . D5 F5 . . . D5 B4 G4 . B4 .',
  doom: 'C5 . . G4 . . C5 . D#5 . . G4 . . D#5 . F5 . . C5 . . G#4 . G4 . B4 . D5 . . .',
  cook: 'E5 . C5 B4 A4 . . C5 F5 . E5 C5 A4 . C5 . B4 . G#4 B4 D5 . E5 G#5 A5 . E5 . C5 . B4 A4',
  code: 'E5 . B4 E5 . F#5 G5 . E5 . . C5 . B4 G4 . A4 . E5 C5 . E5 A5 . F#5 . . D#5 . C5 B4 .',
  drive: 'A4 . C5 . . E5 . G5 A5 . . . . G5 E5 . G5 . E5 . . C5 . E5 D5 . . B4 . G4 B4 D5',
  bar: 'E5 . . D5 . B4 D5 . C#5 . . A4 . G4 A4 . . B4 D5 . . D5 E5 . F#5 . . D#5 . B4 A4 .',
  exec: 'D5 . D5 G4 . A#4 D5 . F5 . . D5 A#4 . D5 . G5 . G5 D#5 . A#4 D5 . F#5 . E5 D5 . A4 F#4 .',
  outro: 'C5 . . G5 . E5 . B4 C5 . . A5 . G5 E5 . F5 . C5 . . E5 F5 A5 G5 . . D5 . B4 D5 .',
};
for (const name of Object.keys(TRACKS)) {
  const t = TRACKS[name];
  t.answer = seq(ANSWERS[name]);
  t.long = ['boss', 'trade', 'cook', 'drive', 'outro'].includes(name);
}
// Four recurring tunes anchor the chapters. A scene keeps its own rhythm
// section and its own two-bar reply. The signature returns after the break.
const original = { ...TRACKS };
const choices = buildCues(mf);
const family = (name, backing, theme, shift, changes = {}) => {
  const source = original[theme], ratio = 2 ** (shift / 12);
  const signature = source.lead.map(f => f && f * ratio);
  // Follow the signature's harmony without losing the backing's bass rhythm.
  const bass = backing.bass.map((f, i) => {
    if (!f) return null;
    const chord = source.ch[i >> 3];
    const root = chord[0] + shift;
    const next = [root, root + 7, root + 12, chord[1] + shift, chord[3] + shift]
      .map(m => mf(m - 12))
      .flatMap(n => [n / 2, n, n * 2])
      .filter(n => n >= 39 && n <= 138);
    return next.reduce((a, b) => Math.abs(Math.log(b / f)) < Math.abs(Math.log(a / f)) ? b : a);
  });
  TRACKS[name] = { ...backing, ...changes, signature, themeBass: bass,
    themeChords: source.ch.map(c => c.map(n => n + shift)), backing };
};

// The credits resolve the opening leap, with a lighter statement at the
// mansion and a more insistent one under the stock ticker and board vote.
family('space', choices.space, 'outro', 0, { wash: 1, pad: .075 });
family('manor', choices.manor, 'outro', 2);
family('trade', original.trade, 'outro', -3);
family('board', original.exec, 'outro', -5, { bpm: 128, clap: 1, long: true, as: 1 });

// Home and friends. Keep the offbeat pickup even as the lead changes.
family('chill', choices.room, 'tuna', -1);
family('office', original.chill, 'tuna', 2, { bpm: 108 });
family('ben', original.bar, 'tuna', -3, { bpm: 118, lw: 'triangle', lv: .161, sw: .21 });

// Timed challenges and the trip to the airport.
family('cook', original.cook, 'drive', 0);
family('code', original.code, 'drive', -5, { bpm: 121 });
family('bar', original.bar, 'drive', -5, { bpm: 122, arp: .035 });
family('exec', original.exec, 'drive', -2);

// Danger. Strip the riff down for the call, push it up for the air battle
// and bring it down to the treads for the emergency landing.
family('rage', choices.rage, 'boss', 2, { k: 'xx..x...xx..x.x.', h: '..x...x...x...x.' });
family('doom', original.doom, 'boss', -2, { bpm: 86 });
family('flight', original.boss, 'boss', 2, { bpm: 173, as: 1, arp: .055, aw: 'square', lw: 'square', lv: .083 });
family('landing', choices.landing, 'boss', -2, {
  bpm: 154, k: 'x..x..x.x.....x.', s: '........x.......',
  h: '..x...x...x..xx.', perc: 'x..x..x...x...xx'
});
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
  const band = t.backing || t;
  const battle = band === original.boss || t.style === 0;
  const sprint = band === original.trade || band === original.cook || t.style === 1;
  const highway = band === original.drive || band === original.outro || t.style === 2;
  const march = band === original.exec || t.style === 3;
  const title = t === TRACKS.space;
  const urgent = battle || sprint || highway || march;
  const force = urgent ? 1 : title ? .68 : .78;
  let stepI = 0;
  // One musical voice: two detuned oscillators through a moving filter, panned, with reverb and echo sends.
  function voice(f, d, type, vol, { at = 0, cut = 3000, cut2, q = .8, pan = 0, rv = 0, ec = 0, atk = .006, det = 0, out, hold = 0 } = {}) {
    const t = at, g = ac.createGain(), b = ac.createBiquadFilter(), p = pan && ac.createStereoPanner ? ac.createStereoPanner() : g; b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(cut, t); if (cut2) b.frequency.exponentialRampToValueAtTime(cut2, t + d); if (p.pan) p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); if (hold) g.gain.setValueAtTime(vol, t + hold); g.gain.exponentialRampToValueAtTime(.0006, t + d); g.gain.linearRampToValueAtTime(0, t + d + .01);
    for (const c of det ? [-det, det] : [0]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = c; o.connect(b); o.start(t); o.stop(t + d + .05); }
    b.connect(g); if (p !== g) g.connect(p); p.connect(out || bus.mus); for (const [k, n] of [[rv, bus.verb], [ec, bus.echo]]) if (k) { const s = ac.createGain(); s.gain.value = k; p.connect(s); s.connect(n); }
  }
  // Pitch falls quickly to the drum's fundamental. The low tail stays in
  // tune while the click and midrange knock cut through gunfire.
  function kick(at, v = force) {
    const skin = ac.createOscillator(), env = ac.createGain();
    skin.frequency.setValueAtTime(184, at);
    skin.frequency.exponentialRampToValueAtTime(61, at + .024);
    skin.frequency.exponentialRampToValueAtTime(47, at + .17);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(.79 * v, at + .003);
    env.gain.exponentialRampToValueAtTime(.34 * v, at + .067);
    env.gain.exponentialRampToValueAtTime(.0001, at + .215);
    skin.connect(env); env.connect(bus.mus); skin.start(at); skin.stop(at + .22);
    noise(.022, .37 * v, 3800, { at, atk: .001, bus: bus.mus });
    tone(246, .072, 'triangle', .26 * v, { to: 102, at, bus: bus.mus });
    const d = bus.duck.gain;
    d.cancelScheduledValues(at); d.setValueAtTime(.32, at);
    d.linearRampToValueAtTime(1, at + Math.min(.17, sp * 1.6));
  }
  function snare(at, v = 1, clap) {
    v *= force;
    if (battle || march) {
      tone(168, .28, 'sine', .39 * v, { to: 131, at, bus: bus.mus });
      noise(.32, .46 * v, 940, { type: 'bandpass', q: 1.4, at: at + .006, bus: bus.mus });
    }
    if (t === TRACKS.cook) {
      // A struck pan on the backbeat.
      for (const f of [574, 903, 1277]) tone(f, .15, 'sine', .087 * v, { at, pan: .36, bus: bus.mus });
    }
    noise(.19, .38 * v, 1750, { type: 'highpass', at, bus: bus.mus });
    noise(.25, .15 * v, 3200, { type: 'bandpass', at, bus: bus.verb });
    tone(225, .14, 'triangle', .34 * v, { to: 162, at, bus: bus.mus });
    if (clap || urgent) for (const k of [0, .012, .026]) {
      noise(.069, .19 * v, 1550, { type: 'bandpass', q: 1.5, at: at + k, pan: k ? .32 : -.32, bus: bus.mus });
    }
  }
  function tom(at, n, level) {
    const f = [186, 148, 124, 92][n];
    tone(f * 1.34, .23, 'sine', level, { at, to: f * .8, pan: .5 - n * .31, bus: bus.mus });
    noise(.069, level * .6, 1880, { at, bus: bus.mus });
  }

  // Two independent amp channels. Saturate the root and fifth together
  // before filtering the pick transient, leaving the sub bass clean.
  function amp(pan) {
    const input = ac.createGain(), drive = ac.createWaveShaper(), cab = ac.createBiquadFilter();
    const level = ac.createGain();
    input.gain.value = 6;
    drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i - 512) / 134));
    cab.frequency.value = 2950; cab.Q.value = .56; level.gain.value = .139;
    input.connect(drive); drive.connect(cab); cab.connect(level);
    if (ac.createStereoPanner) {
      const p = ac.createStereoPanner(); p.pan.value = pan; level.connect(p); p.connect(bus.duck);
    } else level.connect(bus.duck);
    return input;
  }
  const amps = battle ? [amp(-.72), amp(.72)] : null;
  function powerChord(f, at, ring) {
    for (let i = 0; i < amps.length; i++) {
      const pick = at + .009 * i, len = sp * (ring ? 3.3 : 1.36);
      const opts = { at: pick, hold: len * .46, cut: 2350, cut2: ring ? 1470 : 370, out: amps[i] };
      const root = f * (i ? 1.004 : .996);
      voice(root, len, 'sawtooth', .34, opts);
      voice(root * 1.5, len, 'sawtooth', .25, opts);
    }
  }
  return function schedule(until, skipTo = 0) {
    stepI = Math.max(stepI, skipTo);
    while (stepI < until) {
      const nextT = start + stepI * sp;
      const i = stepI, s = i % 32, b16 = i % 16, sec = Math.floor(i / 32) % 4, at = nextT + (i % 2 ? sp * t.sw : 0), hum = .84 + Math.random() * .3; // four passes: plain, arpeggio, full, breakdown into a fill
      const reprise = t.long && (i & 128) !== 0;
      const answer = reprise ? sec !== 2 : sec === 2;
      // A A B A / C B A A. A is the recurring two-bar hook. B and C
      // use the chapter chords, so its reply can leave the theme's key.
      const theme = t.signature && (reprise ? sec >= 2 : sec !== 2);
      const reply = t.signature ? (reprise && sec === 0 ? t.answer : t.lead) : (answer ? t.answer : t.lead);
      const line = theme ? t.signature : reply;
      const bass = theme ? t.themeBass : t.bass;
      const b = bass[s], l = line[s], ch = (theme ? t.themeChords : t.ch)[s >> 3];
      const brk = sec === 3 && s < 8 && !urgent && !t.wash;
      if (b) {
        const accent = s % 4 ? .88 : 1.08, gate = bass[(i + 1) % bass.length] ? 1.2 : 2.6;
        if (urgent) voice(b * 2, sp * 1.35, 'sawtooth', .092 * accent, { at, hold: .045, cut: 1740, cut2: 335, out: bus.duck });
        voice(b, sp * gate, t.bw, t.bv * accent, { at, hold: sp * .52, cut: brk ? 540 : 1220, cut2: 220, q: 1.2, out: bus.duck });
        tone(b, sp * gate, 'sine', t.bv * .54, { at, bus: bus.mus });
      }
      // Open the filters for the response, with a wide double behind the hook.
      // Two adjoining combat cues need distinct attacks. Start the tantrum
      // with clipped bass hits. Let the tank answer in the lower register.
      const tantrum = t === TRACKS.rage && sec === 0 && s < 16;
      const treads = t === TRACKS.landing;
      if (l && tantrum) {
        for (const dt of [0, sp]) voice(l / 2, .105, 'square', dt ? .108 : .194,
          { at: at + dt, hold: .035, cut: 1750, cut2: 280, pan: dt ? .32 : -.32 });
      } else if (l) {
        if (treads && s >= 16) {
          voice(l / 2, sp * 3.6, 'sawtooth', .132,
            { at, hold: sp * 2, cut: 540, cut2: 1450, det: 8, pan: .25 });
        }
        const d = t.ld || .24, pan = Math.sin(i * .7) * .16;
        const hold = urgent ? Math.min(sp * 1.32, d * .48) : d * .18;
        voice(l, d + .08, t.lw, t.lv * hum, { at, hold, cut: 3400 + 440 * sec, cut2: 1350, det: 6, pan, rv: .18, ec: .21 });
        if (battle || highway || march) {
          // Sustain across rests, leaving an articulation before the next note.
          const beats = line[s + 1] ? 1 : line[s + 2] ? 2 : line[s + 3] ? 3 : 4;
          voice(l, beats * sp + .082, 'sawtooth', march ? .071 : .059,
            { at: at + .012, hold: beats * sp * .76, atk: .022, det: 13, cut: 2450, cut2: 4600, pan: -.24, rv: .26, ec: .12 });
        }
        // Short mallet answers in the fishing game, clear of the hook.
        if (t === TRACKS.code && s % 4 === 0) {
          voice(l * 2.007, .145, 'sine', .091, { at, atk: .002, pan: -.32, rv: .29 });
        }
        if (t.style === 3 && s % 8 === 0) {
          voice(l * .996, .22, 'sawtooth', .092, { at, atk: .032, hold: .082, cut: 580, cut2: 3020, pan: .31 });
        }
        if (urgent || answer || title) {
          voice(l / 2, d + .09, urgent ? 'square' : 'triangle', urgent ? .062 : .08,
            { at: at + .008, hold, cut: 1650, cut2: 730, pan: -pan * 3, rv: .13 });
        }
        if (answer && l < 700 && s % 4 === 0) voice(l * 2, d, 'sine', .05, { at, cut: 9000, pan: -.42, rv: .4, ec: .26 });
      }
      // Let the high strings answer the lead in the gaps on the second pass.
      if (t.signature && sec === 1 && !l && s % 2 === 0) {
        const back = mf(ch[[2,1,3,2][(s>>1)%4]] + (reprise ? 24 : 12));
        voice(back, sp * 1.7, 'triangle', .096, { at, cut: 4200, pan: .43, rv: .26, ec: .28 });
      }
      // Offset the stereo chord attacks so the kick owns the downbeat.
      const hit = tantrum ? 'xx..x...xx..x...' :
        treads ? 'x.....x.x.....x.' : battle ? (reprise ? 'x.x..xx.x.x..x.x' : 'x..x.x..x..x..x.') :
        march ? 'x.....x.x..x....' : highway ? '..x...x...x...x.' : '';
      if (battle && hit[b16] === 'x') {
        const root = mf(ch[0]);
        powerChord(root > 135 ? root / 2 : root, at, b16 === 0 || b16 === 8);
      } else if (hit[b16] === 'x') {
        const len = sp * (march ? 3.4 : highway ? 2.1 : 1.7);
        for (const side of [-1, 1]) {
          const f = mf(ch[side === 1 ? 2 : 0]);
          voice(f, len, 'sawtooth', .075, { at: at + (side === 1 ? .017 : .004),
            hold: len * .4, cut: 1750, cut2: 630, det: 9, pan: side * .64, out: bus.duck });
        }
      }
      if (highway && !(i % 2)) {
        // Alternating bright and muted high strings over the octave bass.
        const note = mf(ch[[0, 2, 3, 1][(i >> 1) % 4]] + 12);
        voice(note, sp * 2.23, 'sawtooth', .045, { at, hold: .068, cut: 3600, cut2: 810,
          pan: i % 4 ? .62 : -.62, ec: .29, rv: .16 });
      }
      if (t === TRACKS.trade && i % 2 && (s < 24 || reprise)) {
        const f = mf(ch[[2, 1, 0, 1][(i >> 1) % 4]] + 24);
        voice(f, sp * .98, 'triangle', .088, { at, cut: 4800, pan: (i % 4 - 2) * .35 });
      }
      if (sprint && (i % 4 === 2 || (reprise && i % 4 === 3))) {
        voice(mf(ch[(i >> 1) % 4] + 12), sp * 1.2, 'square', .046,
          { at, cut: 3900, cut2: 800, pan: b16 < 8 ? -.52 : .52, ec: .14 });
      }
      if (t === TRACKS.landing && (b16 === 0 || b16 === 6 || b16 === 14)) tom(at, b16 ? 2 : 3, .42);
      if (t === TRACKS.flight && b16 % 4 === 2) {
        const high = mf(ch[(b16 >> 2) % 4] + 24);
        voice(high, sp * 1.5, 'triangle', .13, { at, pan: b16 < 8 ? -.55 : .55, ec: .27 });
      }
      if (t === TRACKS.doom && sec >= 1 && (b16 === 8 || b16 === 10)) {
        tom(at, 3, b16 === 8 ? .38 : .26);
      }
      if (march && (b16 === 3 || b16 === 10)) tom(at, b16 === 3 ? 2 : 3, .35);
      if (reprise && battle && b16 % 4 === 2 && t.k[b16] !== 'x') kick(at, .68);
      if (s % 8 === 0) for (const [j, n] of ch.entries()) voice(mf(n), sp * 8.6, t.pw, t.pad * .5, { at, cut: 480 + sec * 160, cut2: 900 + sec * 420, det: 9, pan: (j - 1.5) * .51, rv: .5, atk: sp * 2.2, hold: sp * 6, out: bus.duck });
      if ((sec || t.wash) && i % t.as === 0 && t.arp) { const a = t.ap[Math.floor(i / t.as) % t.ap.length]; voice(mf(ch[a] + 12), .16, t.aw, t.arp * hum, { at, cut: 1500 + 1300 * Math.sin(i * .05) ** 2, pan: i % 4 < 2 ? .5 : -.5, rv: .25, ec: .45 }); }
      if (t.stab && t.stab[b16] === 'x' && sec !== 0) for (const n of ch) voice(mf(n + 12), .11, 'square', .02, { at, cut: 2600, cut2: 700, rv: .3, out: bus.duck });
      if (!brk) { if (t.k[b16] === 'x') kick(at); if (t.s[b16] === 'x') snare(at, 1, t.clap); if (t.h[b16] === 'x') noise(.035, (b16 % 4 ? .078 : .115) * hum, 8200, { type: 'highpass', at, bus: bus.mus }); if (!brk && sec > 0 && t.h && b16 % 4 === 2) noise(.16, .055, 9000, { type: 'highpass', at, bus: bus.mus }); }
      if (t.perc && t.perc[b16] === 'x' && sec !== 0) noise(.028, .06 * hum, 5200, { type: 'bandpass', q: 2.4, at, bus: bus.mus });
      if (sec === 3 && s >= 26 && t.s && (s % 2 === 0 || s === 31)) {
        if (urgent) tom(at, [0, 0, 1, 1, 2, 3][s - 26], .36 + (s - 26) * .038);
        else snare(at, .3 + (s - 26) * .11);
      }
      if (urgent && sec === 3 && s === 24) noise(sp * 8, .14, 1100, { at, to: 8900, atk: sp * 7.6, type: 'bandpass', bus: bus.mus });
       if (sec === 2 && s === 0 && t.k) noise(1.3, .1, 7000, { type: 'highpass', at, bus: bus.mus }); // fill, then a crash
      if (t.wash && s === 0) noise(sp * 26, .05, 500, { type: 'bandpass', to: 1800, q: .7, atk: sp * 12, at, bus: bus.verb });
      stepI++;
    }
  };
}

function scheduleTrack(original, ctx, out, room, track, start) {
  // The restored score was mixed for a .3 music bus.
  return original
    ? originalScore(ctx, { musicBus: out, verb: room, noiseBuf, level: .3 / SCORE_GAIN }, track, start)
    : sequencer(ctx, out, room, track, start);
}

async function renderLoop(track, impulse, cancelled, original) {
  // The original six-note arpeggios line up with the 128-step arrangement
  // every third pass. Preserve those variations before wrapping the tail.
  const steps = original ? (track.ap.length === 6 ? 384 : 128) : (track.long ? 256 : 128);
  const rate = 32000, length = Math.round(rate * steps * 15 / track.bpm);
  const ctx = new OfflineAudioContext(2, length + 4 * rate, rate);
  const room = ctx.createConvolver(), wet = ctx.createGain();
  room.buffer = impulse;
  wet.gain.value = .55;
  room.connect(wet); wet.connect(ctx.destination);
  const schedule = scheduleTrack(original, ctx, ctx.destination, room, track, 0);
  // A bar of lookahead bounds the number of active nodes. Offline rendering
  // with an entire long arrangement connected at once can take tens of seconds.
  const block = 16, sp = 15 / track.bpm;
  schedule(block);
  let stop = ctx.suspend((block - 1) * sp);
  const rendering = ctx.startRendering();
  for (let i = block; i < steps; i += block) {
    await stop;
    if (cancelled()) {
      await ctx.resume();
      await rendering;
      return null;
    }
    schedule(i + block);
    if (i + block < steps) stop = ctx.suspend((i + block - 1) * sp);
    await ctx.resume();
  }
  const rendered = await rendering;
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
let docAudio = false, duel = null;
try { docAudio = localStorage.getItem('zekDocAudio') === '1'; } catch {}
// A preview link can audition the new mix without changing the saved preference.
if (new URLSearchParams(location.search).get('doc') === '1') docAudio = true;
export const getDocAudio = () => docAudio;
export function setDocAudio(enabled) {
  if (docAudio === enabled) return;
  docAudio = enabled;
  try { localStorage.setItem('zekDocAudio', enabled ? '1' : '0'); } catch {}
  if (cur && player) prepare(cur, player).catch(console.warn);
}
const recording = name => docAudio ? 'doc' + (duel || name) : (ORIGINAL_SCORE ? 'original' : '') + name;
function fadeOut(p, time) {
  p.request?.abort();
  clearInterval(p.timer);
  if (!p.out) return;
  if (p.room) p.room.gain.setTargetAtTime(0, time, .03);
  const gain = p.out.gain;
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(time);
  else {
    const value = gain.value;
    gain.cancelScheduledValues(time);
    gain.setValueAtTime(value, time);
  }
  gain.linearRampToValueAtTime(0, time + .12);
  p.source?.stop(time + .13);
  p.schedule?.stop?.(time + .13);
  setTimeout(() => {
    p.schedule?.dispose?.();
    p.out.disconnect();
    p.room?.disconnect();
  }, 220);
}
function output(start, level = 1) {
  const out = ac.createGain();
  out.connect(musicBus);
  out.gain.value = 0;
  out.gain.setValueAtTime(0, start);
  out.gain.linearRampToValueAtTime(level, start + .12);
  return out;
}
function playLoop({ buffer, level, key }, start, offset = 0) {
  const source = ac.createBufferSource(), out = output(start, level);
  source.buffer = buffer;
  source.loop = true;
  source.connect(out);
  source.start(start, offset % buffer.duration);
  player = { source, out, start: start - offset, recording: key };
}
// The shipped loops are these same arrangements rendered once. AudioBuffer
// playback stays on the audio thread, including during shader compilation.
export async function renderScore(name, cancelled = () => false, original = false) {
  if (!impulse) {
    const ctx = new OfflineAudioContext(2, 32000 * 2, 32000);
    const src = ctx.createBufferSource();
    src.buffer = verb.buffer;
    src.connect(ctx.destination); src.start();
    impulse = await ctx.startRendering();
  }
  return renderLoop((original ? originalTracks : TRACKS)[name], impulse, cancelled, original);
}
async function loadLoop(key, signal) {
  if (loops.has(key)) return loops.get(key);
  const response = await fetch(new URL('./score/' + key + '.ogg', import.meta.url), { signal });
  if (!response.ok) throw Error('Missing score ' + key);
  const bytes = await response.arrayBuffer();
  if (signal.aborted) return;
  const buffer = await ac.decodeAudioData(bytes);
  if (signal.aborted) return;
  // Both renderers reserve 12 dB of headroom for the shared mixer.
  const loop = { buffer, level: 4, key };
  if (loops.size >= 3) loops.delete(loops.keys().next().value);
  loops.set(key, loop);
  return loop;
}

// A/B changes keep playing the previous mix until the same beat is ready.
// Each change supersedes any in-flight download or decode, even during pause.
async function prepare(name, intro) {
  intro.request?.abort();
  const request = intro.request = new AbortController();
  const key = recording(name), signal = request.signal;
  if (intro.recording === key) return;
  let loop;
  try {
    loop = await loadLoop(key, signal);
  } catch (err) {
    if (signal.aborted || player !== intro) return;
    if (docAudio) {
      console.warn('Doc audio unavailable, keeping the original', err);
      if (intro.source) return;
      try { loop = await loadLoop('original' + name, signal); } catch { return; }
    } else if (!ORIGINAL_SCORE) {
      const buffer = await renderScore(name, () => signal.aborted);
      if (buffer) loop = { buffer, level: 1, key };
    }
  }
  if (!loop || signal.aborted || intro !== player) return;
  const t = Math.max(intro.start, ac.currentTime + .016);
  fadeOut(intro, t);
  playLoop(loop, t, intro.source || intro.schedule ? t - intro.start : 0);
}

export function music(name) {
  const wasDuel = duel;
  duel = name === 'headwinds' || name === 'overdrive' ? name : null;
  if (duel) name = 'boss';
  if (ORIGINAL_SCORE) name = originalName(name);
  if (name === cur && duel !== wasDuel && docAudio && player) prepare(name, player).catch(console.warn);
  if (name === cur) return;
  if (player) fadeOut(player, ac.currentTime);
  player = null;
  cur = name;
  audioTick();
}
export function audioTick() {
  if (!ac || !cur || paused || document.hidden || player?.source || ac.state !== 'running') return;
  const track = (ORIGINAL_SCORE ? originalTracks : TRACKS)[cur], now = ac.currentTime;
  if (!player) {
    const start = now + .035;
    if (loops.has(recording(cur))) return playLoop(loops.get(recording(cur)), start);
    player = { start, timer: setInterval(audioTick, 85) };
    prepare(cur, player).catch(err => console.warn('Continuing with live score', err));
  }
  // On a slow connection play the opening live until the loop is decoded.
  // Skip overdue notes after a stall instead of starting them all at once.
  // Prime the original immediately, before a first frame can block fetch callbacks.
  if (!ORIGINAL_SCORE && now < player.start + .085) return;
  if (!player.schedule) {
    if (!ORIGINAL_SCORE) player.start = now + .02;
    player.out = output(player.start);
    player.room = ac.createGain();
    player.room.connect(verb);
    player.schedule = scheduleTrack(ORIGINAL_SCORE, ac, player.out, player.room, track, player.start);
  }
  const step = (now - player.start) * track.bpm / 15;
  const ahead = ORIGINAL_SCORE ? 1.5 : .85;
  player.schedule(Math.ceil(step + ahead * track.bpm / 15), Math.floor(step));
}
