// The score has pre-rendered Opus loops and a live sequencer fallback. Effects are synthesized locally.
import { valleyCues, valleyMotor } from './valley-audio.js';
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
// Offline bounces temporarily replace ac. Keep each return bound to its
// own graph, including when a live battle is running during a sound check.
const battleReturns = new WeakMap();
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
  if (key === 'effects' && heldBurst) fireDuck.gain.setTargetAtTime(levels.effects ? fireBed : 1, ac.currentTime, .03);
  const gain = key === 'music' ? musicBus.gain : effectsOut.gain;
  gain.setTargetAtTime(levels[key] / 80 * (key === 'music' ? SCORE_GAIN : 1), ac.currentTime, .02);
  if (key === 'effects') battleReturns.get(ac)?.fader?.gain.setTargetAtTime(levels.effects / 80, ac.currentTime, .02);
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
// The score and standard effects share mix. Chapter 3 has its own dynamics
// and joins at the final soft clipper, before master volume and mute.
function build() {
  mix = ac.createGain(); master = ac.createGain(); master.gain.value = loud(); const eq = (type, f, gain, q = .8) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; b.Q.value = q; return b; };
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .012; comp.release.value = .26; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 20; lim.knee.value = 3; lim.attack.value = .003; lim.release.value = .24; /* slow enough not to follow the bass wave by wave, which is what makes it crackle */ const soft = ac.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x), k = .72; cv[i] = Math.sign(x) * (a < k ? a : k + (.97 - k) * Math.tanh((a - k) / (.97 - k))); } soft.curve = cv; soft.oversample = '2x'; const half = ac.createGain(); half.gain.value = .5;
  [mix, eq('highpass', 30, 0, .7), eq('lowshelf', 95, 1.5), eq('peaking', 330, -2.5), eq('peaking', 2600, 1), eq('highshelf', 7000, -2.5), comp, lim, half, soft, master, ac.destination].reduce((a, b) => (a.connect(b), b)); last = master;
  battleReturns.set(ac, { input: half });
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
// Chapter-local effects use the same mute, effects slider, limiter and offline renderer.
export const effectsBus = () => sfxBus;
export function battleBus() {
  const bus = battleReturns.get(ac);
  if (!bus) return null;
  if (!bus.fader) {
    bus.fader = ac.createGain();
    bus.fader.gain.value = levels.effects / 80;
    bus.fader.connect(bus.input);
  }
  return bus.fader;
}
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
const voiceLimits = { shot: 6, thud: 6, ping: 6, armor: 5, blast: 4, tail: 4, quake: 2, cannon: 2, hull: 2, synth: 48 };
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
let kit = null; const takes = {}, WANT = [['shot', shotCount], ['ping', 8], ['thud', 3], ['armor', 6], ['tail', 1], ['hull', 1], ['cannon', 2], ['blast', 4], ['quake', 2]];
for (const [name] of WANT) takes[name] = [];
function storeTake({ name, channels, rate }) {
  const b = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: rate });
  channels.forEach((data, i) => b.copyToChannel(data, i));
  takes[name].push(b);
  // Worker and fallback deliver the two layers in different orders.
  const ready = name === 'shot' && takes.shot.length === shotCount && takes.thud.length
    || name === 'thud' && takes.thud.length === 1 && takes.shot.length === shotCount;
  if (ready) {
    renderBurst(takes.shot[0].sampleRate).then(buffer => { burstBuffer = buffer; })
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
// Leave the first two rounds at full weight. Ease the sustained fire back
// so hits and the score cut through, including during a main-thread stall.
const sustain = .39, settleTime = .13, fireBed = .96;
const burstLevel = elapsed => sustain + (1 - sustain) *
  Math.exp(-Math.max(0, elapsed - 2 * shotInterval) / settleTime);
function roundLayers(heavy, at, play) {
  const shot = play('shot', heavy ? 1.21 : 1.14, heavy ? 1 : 1.045, .028, at);
  const bass = heavy && play('thud', .73, 1.16, .035, at + .009);
  return [shot, bass];
}
async function renderBurst(rate) {
  const ctx = new OfflineAudioContext(2, Math.round((leadRounds + loopRounds) * shotInterval * rate), rate);
  const stems = ctx.createChannelMerger(2);
  stems.connect(ctx.destination);
  // Repeat the first eight rounds at the end so the overlapping tails match
  // exactly when the loop returns to round nine.
  function layer(name, vol, speed, vary, at) {
    const samples = takes[name], channel = name === 'shot' ? 0 : 1;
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
    roundLayers(i % 2 === 0, i * shotInterval, layer);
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
  if (levels.effects) fireDuck.gain.setTargetAtTime(fireBed, ac.currentTime, .03);
  return burstBuffer ? playBurst(ac.currentTime) : individualRounds(shotInterval);
}

function playBurst(start, onset = start) {
  const src = ac.createBufferSource(), amp = ac.createGain(), split = ac.createChannelSplitter(2);
  src.buffer = burstBuffer;
  src.loop = true;
  src.loopStart = leadRounds * shotInterval;
  src.connect(amp); amp.connect(split);
  split.connect(kit.inp, 0); split.connect(kit.low, 1);
  const duck = fireDuck.gain;
  amp.gain.value = burstLevel(start - onset);
  amp.gain.setTargetAtTime(sustain, Math.max(start, onset + 2 * shotInterval), settleTime);
  src.start(start);
  return () => {
    const now = src.context.currentTime;
    duck.setTargetAtTime(1, now, .18);
    amp.gain.cancelScheduledValues(now);
    amp.gain.setTargetAtTime(0, now, .004);
    src.stop(now + .025);
  };
}

// Direct chapter jumps can beat the worker. Keep firing during warm-up.
function individualRounds(period) {
  const ctx = ac;
  const onset = ctx.currentTime;
  let next = onset, queue = [], stopLoop;
  function pump() {
    if (!audioOn()) return;
    const now = ac.currentTime;
    queue = queue.filter(q => q.at > now);
    if (burstBuffer) {
      clearInterval(timer);
      stopLoop = playBurst(Math.max(next, now), onset);
      return;
    }
    next = Math.max(next, now);
    while (next < now + .18) {
      queue.push({ at: next, sounds: sfx.gat(next - now, burstLevel(next - onset)) });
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
export function gunMotor() {
  if (!ac || !loadGuns()) return null;
  const ctx = ac, amp = ctx.createGain(), filter = ctx.createBiquadFilter(), out = ctx.createGain();
  const voices = [['sawtooth', 1, .39], ['triangle', 1.014, .34], ['sawtooth', 3, .106], ['sine', 5.98, .103]];
  const tones = voices.map(([type, ratio, level]) => {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.value = 35 * ratio;
    v.gain.value = level; o.connect(v); v.connect(amp); o.start();
    return { o, ratio };
  });
  const grit = ctx.createBufferSource(), hiss = ctx.createGain();
  grit.buffer = noiseBuf; grit.loop = true; hiss.gain.value = .13;
  grit.connect(hiss); hiss.connect(amp); grit.start();
  const pulse = ctx.createOscillator(), depth = ctx.createGain();
  pulse.type = 'triangle'; pulse.frequency.value = 6;
  depth.gain.value = .32; amp.gain.value = .63;
  pulse.connect(depth); depth.connect(amp.gain); pulse.start();
  filter.type = 'bandpass'; filter.Q.value = .78;
  filter.frequency.value = 390;
  const sh = ctx.createWaveShaper();
  sh.curve = Guns.crush; amp.connect(sh); sh.connect(filter);
  filter.connect(out); out.gain.value = 0; out.connect(kit.inp);
  let off = false, prev = -1, firing;
  return {
    set(v, hot = false) {
      if (off || (Math.abs(prev - v) < .006 && hot === firing)) return;
      const t = ctx.currentTime, glide = v > prev ? .055 : .105;
      prev = v; firing = hot;
      const f = 35 + v * 132;
      for (const { o, ratio } of tones) o.frequency.setTargetAtTime(f * ratio, t, glide);
      pulse.frequency.setTargetAtTime(6 + 28.5 * v, t, glide);
      filter.frequency.setTargetAtTime(340 + v * (hot ? 990 : 1180), t, glide);
      out.gain.setTargetAtTime(Math.max(0, v - .13) * (hot ? .15 : .095), t, glide);
    },
    stop() {
      if (off) return;
      off = true;
      const t = ctx.currentTime;
      out.gain.setTargetAtTime(0, t, .035);
      for (const { o } of tones) o.stop(t + .55);
      pulse.stop(t + .55); grit.stop(t + .55);
    }
  };
}
export const tankMotor = () => valleyMotor(ac,sfxBus);

// XC90 firing pulses, wind and tyre noise share the effects volume.
export function highwaySound() {
  if (!ac) return { set() {}, stop() {} };
  const ctx = ac, out = ctx.createGain(), engine = ctx.createOscillator();
  const rumble = ctx.createGain(), road = ctx.createBufferSource();
  engine.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(7),
    new Float32Array([0, 1, .43, .19, .24, .065, .04])));
  engine.frequency.value = 80;
  rumble.gain.value = 0;
  engine.connect(rumble).connect(out);
  road.buffer = noiseBuf;
  road.loop = true;
  function band(q, destination=out) {
    const filter = ctx.createBiquadFilter(), level = ctx.createGain();
    filter.type = 'bandpass';
    filter.Q.value = q;
    level.gain.value = 0;
    road.connect(filter).connect(level).connect(destination);
    return { hz: filter.frequency, volume: level.gain };
  }
  const wind = band(.62), tyres = band(2.6);
  // Reuse the road noise source. The bridge vibrates as each wheelset
  // rolls over the centre joint, then the train falls away behind us.
  let railPan, steel, span;
  function railway(t, rail, pace, inside) {
    if(!rail)return;
    const {dz,x,listener}=rail;
    if(Math.abs(dz)>120){
      if(span){
        steel.volume.setTargetAtTime(0,t,.09);
        span.volume.setTargetAtTime(0,t,.09);
        span=steel=null;
      }
      return;
    }
    if(!span){
      railPan=ctx.createStereoPanner();
      railPan.connect(out);
      span=band(1.8,railPan);
      steel=band(4,railPan);
    }
    const range=Math.hypot(dz,Math.max(0,Math.abs(x-listener)-48),14);
    const level=Math.max(0,1-range/120)**2*(inside?.62:1);
    const doppler=1+.18*pace*dz/range;
    const carriage=Math.abs(x-Math.round(x/18.5)*18.5);
    const axle=Math.abs(Math.abs(carriage-6.26)-.92);
    const clack=Math.abs(x)<46?Math.exp(-axle*3.1):0;
    railPan.pan.setTargetAtTime(Math.tanh((listener-x*.65)/range)*.78,t,.065);
    span.hz.setTargetAtTime(154*doppler,t,.085);
    span.volume.setTargetAtTime(level*(.59+.83*clack),t,.028);
    steel.hz.setTargetAtTime((inside?770:1390)*doppler,t,.06);
    steel.volume.setTargetAtTime(level*(.084+.32*clack),t,.019);
  }
  out.connect(sfxBus);
  engine.start();
  road.start();
  let lastTime = -1, highGear = false, stopped = false;
  return {
    set(speedRatio, lateral, boost, brake, inside, skid, rail) {
      const t = ctx.currentTime;
      if (stopped || t - lastTime < .025) return;
      lastTime = t;
      const pace = Math.min(1, Math.max(0, speedRatio));
      railway(t,rail,pace,inside);
      const slip = Math.min(1, Math.abs(lateral) / 15 + skid);
      if (pace > .86) highGear = true;
      if (pace < .78) highGear = false;
      engine.frequency.setTargetAtTime(29 + pace * (highGear ? 104 : 127) + (boost ? 23 : 0), t, .08);
      rumble.gain.setTargetAtTime(boost ? .084 : brake ? .022 : .043, t, .06);
      wind.hz.setTargetAtTime((inside ? 290 : 490) + pace * 530, t, .11);
      wind.volume.setTargetAtTime(pace * pace * (inside ? .056 : .12), t, .12);
      tyres.hz.setTargetAtTime(1100 + pace * 900 - slip * 750, t, .045);
      tyres.volume.setTargetAtTime((.04 * pace + .15 * slip) * (inside ? .48 : 1), t, .04);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      out.gain.setTargetAtTime(0, t, .024);
      engine.stop(t + .18);
      road.stop(t + .18);
    }
  };
}

export function blip(pitch) {
  const f = pitch * (.966 + Math.random() * .094);
  tone(f, .081, 'triangle', .154, { to: f * .88, atk: .006 });
  tone(f * 2, .053, 'sine', .068, { to: f * 2.18, atk: .005 });
  tone(f * 3, .042, 'sine', .026, { to: f * 2.61, at: .009 });
}
// Impacts are fired by the actual rebounds. The abrasive bed follows
// ground speed, so slow frames cannot let it outrun the aircraft.
export function bellySkid() {
  if (!ac) return { set() {}, stop() {} };
  const ctx = ac, out = ctx.createGain(), grind = ctx.createBiquadFilter();
  const src = ctx.createBufferSource(), snag = ctx.createOscillator(), mod = ctx.createGain();
  src.buffer = noiseBuf; src.loop = true; grind.type = 'lowpass'; grind.Q.value = 1.5;
  grind.frequency.value = 1800; out.gain.value = 0;
  src.connect(grind); grind.connect(out); out.connect(sfxBus);
  snag.type = 'triangle'; snag.frequency.value = 32; mod.gain.value = 0;
  snag.connect(mod); mod.connect(out.gain); snag.start(); src.start();
  let off = false;
  return {
    set(speed, pressure) {
      if (off) return;
      const t = ctx.currentTime, level = speed * pressure;
      grind.frequency.setTargetAtTime(290 + speed * 1560, t, .07);
      src.playbackRate.setTargetAtTime(.69 + speed * .52, t, .09);
      snag.frequency.setTargetAtTime(6 + speed * 34, t, .06);
      out.gain.setTargetAtTime(.54 * level, t, .035);
      mod.gain.setTargetAtTime(.29 * level, t, .035);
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
  ...valleyCues({clip, noise, tone}),
  turbineFail: () => {
    // A wobbling pair of rotors winds down into the last rush of air.
    tone(1120, 2.2, 'sine', .102, { to: 322, atk: .45, pan: -.38 });
    tone(1134, 2.1, 'sine', .066, { to: 362, atk: .58, pan: .26 });
    noise(2.42, .52, 620, { type: 'bandpass', to: 1890, atk: 1.82, pan: .21 });
    noise(.86, .58, 520, { type: 'lowpass', at: 1.79, atk: .38, to: 1180 });
    tone(173, 2.28, 'triangle', .25, { to: 79, atk: 1.68 });
  },
  bellyHit: (force = 1, pan = 0) => {
    const rate = 1.32 - force * .54;
    clip('hull', force * .74, { rate, wet: .24, pan });
    clip('thud', force * .675, { rate, low: true });
    noise(.7, force * .938, 3600, { to: 330, at: .018, pan });
    // Crumpling sheet, buckling spars and fragments skipping away.
    for (const [i, f] of [268, 447, 751, 1123].entries()) {
      const side = pan * .5 + (i % 2 ? -.42 : .36);
      if (i > 1 && force < .5) break;
      tone(f * rate, .53 + .072 * i, 'triangle', .18 * force, { at: .024 * i, to: f * .52, pan: side });
      noise(.38, .63 * force, f * 3, { type: 'bandpass', q: 2.8, at: .073 * i, to: f, pan: pan - side });
    }
    if (force < .8) return;
    for (const at of [1.52, 1.719, 1.982, 2.38, 2.832]) {
      noise(.19, (3.3 - at) * .21, 2250, { to: 740, at, pan: Math.sin(at * 24) * .46 });
    }
    clip('quake', .412, { rate: .96, low: true, at: .08 });
    tone(672, 1.45, 'sawtooth', .063, { to: 192, atk: .17, at: .14, pan: -.53 });
    for (let i = 0; i < 7; i++) {
      const at = .113 + .038 * i * i, side = (i % 2 ? 1 : -1) * (.21 + i * .071);
      noise(.09, .47 - .035 * i, 2900, { at, pan: side });
      tone(1970 + Math.random() * 1250, .143, 'sine', .064 - .006 * i, { at, pan: side });
    }
  },
  // Soft sole first, followed by a short ring from the metal tread.
  footfall: (side = 0) => {
    // A heel on a hollow tread, then the toe and a short sole scrape.
    const f = 142 + Math.random() * 21;
    tone(f, .144, 'triangle', .182, { to: 81, pan: side });
    noise(.063, .34, 1930, { to: 390, pan: side, atk: .002 });
    noise(.123, .227, 2540, { type: 'bandpass', q: 1.4, to: 860, at: .028, pan: side });
    tone(f * 3.65, .136, 'sine', .084, { at: .034, pan: side });
  },
  tick: () => {
    tone(980, .046, 'triangle', .19, { to: 750, atk: .001 });
    noise(.018, .14, 3200, { type: 'bandpass', atk: .001 });
  },
  go: () => {
    [392, 587, 784].forEach((f, i) => {
      const at = i * .071;
      tone(f, i === 2 ? .346 : .128, 'triangle', .38, { at });
      tone(f * 2, .109, 'triangle', .12, { at, pan: (i - 1) * .26 });
    });
    tone(175, .235, 'sine', .27, { at: .142, to: 79 });
    noise(.118, .26, 2750, { type: 'bandpass', at: .14, to: 920 });
    tone(1175, .174, 'sine', .14, { at: .172 });
  },
  whoosh: (pan = 0) => {
    noise(.35, .391, 555, { type: 'bandpass', to: 3900, atk: .107, pan: pan ? pan * .22 : -.43 });
    noise(.239, .274, 2800, { type: 'bandpass', to: 350, atk: .04, at: .089, pan: pan || .45 });
  },
  slam: () => {
    tone(163, .318, 'triangle', .377, { to: 49, atk: .003 });
    noise(.141, .5, 2870, { to: 265, atk: .001 });
    tone(93, .468, 'sine', .347, { to: 45, at: .019 });
    // A short metallic ring trails the impact on both sides.
    for (const pan of [-.36, .36]) {
      tone(pan < 0 ? 351 : 358, .285, 'triangle', .109, { at: .018, pan });
      noise(.44, .31, 1100, { type: 'bandpass', to: 310, at: pan < 0 ? .045 : .073, pan });
    }
  },
  table: () => {
    const f = 127 + Math.random() * 11;
    tone(f, .282, 'sine', .517, { to: 68 });
    tone(f * 1.83, .175, 'triangle', .372, { to: 197, atk: .002 });
    noise(.106, .694, 2030, { to: 260, atk: .002 });
    noise(.027, .44, 3600, { atk: .001 });
    [.034, .103, .148, .174].forEach((at, i) => {
      const pan = i % 2 ? .27 : -.2;
      noise(.037, .339 / (i + 1), 2770, { at, pan, atk: .001 });
      tone(722 + Math.random() * 481, .107, 'triangle', .121 / (i + 1), { at, pan });
    });
  },
  good: (delay = 0) => {
    tone(660, .1, 'triangle', .43, { at: delay });
    tone(990, .18, 'triangle', .4, { at: delay + .07 });
    tone(1980, .14, 'sine', .095, { at: delay + .075 });
  },
  bad: () => {
    // Two short, falling buzzer pulses leave the next input clear.
    [294, 196].forEach((f, i) => {
      const at = i * .093;
      tone(f, .135, 'triangle', .245, { at, to: f * .74 });
      tone(f * 1.035, .107, 'square', .052, { at, to: f * .79 });
    });
  },
  stepper: () => {
    const f = 243 + Math.random() * 51;
    tone(f, .216, 'sawtooth', .03, { to: f * 1.74, atk: .059, pan: -.24 });
    tone(f * 1.74, .247, 'triangle', .043, { to: f * .95, at: .183, atk: .044, pan: .26 });
    noise(.4, .061, 1440, { type: 'bandpass', q: 1.65, to: 2690, atk: .086 });
    // The carriage clicks closer together as it picks up speed.
    [0, .071, .12, .154, .181, .39, .422].forEach((at, i) => {
      noise(.032, i === 6 ? .101 : .083, 2400, { at, to: 740, pan: i * .09 - .27, atk: .001 });
    });
  },
  quack: () => {
    const f = 398 + Math.random() * 45;
    [0, .152].forEach((at, i) => {
      const reed = f * (i ? .83 : 1), d = i ? .169 : .131;
      tone(reed, d, 'sawtooth', .133, { at, to: reed * .61, atk: .027 });
      tone(reed * 2.03, d, 'triangle', .159, { at, to: reed * 1.13, atk: .018 });
      noise(d, .472, 1610, { type: 'bandpass', q: 2.7, to: 721, at, atk: .012 });
      tone(reed * 2.86, d * .82, 'sine', .072, { at, to: reed * 1.71, atk: .016 });
    });
  },
  coin: () => {
    tone(988, .074, 'triangle', .3);
    tone(1319, .26, 'sine', .28, { at: .06 });
    tone(3195, .15, 'sine', .09, { at: .061 });
  },
  cash: () => {
    noise(.08, .405, 2480, { to: 528, atk: .001 });
    tone(219, .101, 'triangle', .151, { to: 109 });
    [659, 988, 1319, 1976].forEach((f, i) => {
      const at = .019 + i * .038;
      tone(f, i === 3 ? .412 : .114, 'triangle', .246, { at, pan: .14 * (i - 1.5) });
    });
    noise(.042, .26, 2570, { at: .121, to: 688, atk: .001 });
    tone(1323, .376, 'sine', .154, { at: .14, pan: -.19 });
  },
  hit: () => {
    const f = 175 + Math.random() * 99;
    noise(.08, .187, 1880, { to: 310, atk: .001 });
    tone(f, .084, 'triangle', .068, { to: 96, atk: .002 });
  },
  fire: () => {
    noise(.318, .254, 1270, { to: 2950, atk: .027 });
    tone(217, .184, 'triangle', .091, { to: 64 });
    noise(.168, .146, 3740, { type: 'bandpass', at: .068, to: 1090 });
    noise(.048, .101, 2840, { at: .121 + Math.random() * .066, atk: .001, to: 770 });
  },
  ice: () => {
    noise(.092, .295, 3730, { type: 'bandpass', to: 654, atk: .001 });
    noise(.356, .221, 1770, { type: 'bandpass', to: 4560, atk: .062 });
    [1167, 1783, 2113, 3094, 2637].forEach((f, i) => {
      const at = [0, .012, .033, .079, .133][i], pan = i % 2 ? .39 : -.39;
      tone(f, .325, 'sine', .148, { at, to: f * .947, pan, atk: .002 });
    });
  },
  zap: () => {
    const f = 1230 + Math.random() * 209;
    tone(f, .108, 'triangle', .123, { to: 170, atk: .002 });
    noise(.051, .169, 3830, { type: 'bandpass', to: 820, q: 2, atk: .001 });
  },
  dash: () => {
    noise(.176, .324, 3100, { type: 'bandpass', to: 500, atk: .019, pan: -.34 });
    noise(.142, .28, 1200, { type: 'bandpass', to: 280, at: .031, pan: .38 });
  },
  boom: () => {
    noise(.078, .448, 3660, { to: 480, atk: .001 });
    tone(143, .314, 'triangle', .29, { to: 47, atk: .003 });
    tone(87, .694, 'sine', .392, { to: 37, atk: .026 });
    noise(.824, .63, 1310, { to: 117, atk: .013 });
    noise(.673, .358, 820, { to: 167, at: .094, pan: -.43 });
    noise(.661, .369, 1030, { to: 108, at: .169, pan: .43 });
    noise(.326, .22, 968, { to: 181, at: .306, pan: -.27 });
  },
  death: () => {
    [294, 262, 220, 147].forEach((f, i) => {
      const at = [0, .193, .399, .726][i], d = i === 3 ? .813 : .39;
      tone(f, d, 'triangle', .269, { at, to: f * (i === 3 ? .63 : .969) });
      tone(f / 2, d, 'sine', .169, { at, to: f * (i === 3 ? .315 : .484) });
      tone(f * 2, .233, 'square', .04, { at, atk: .008, pan: i % 2 ? .24 : -.24 });
    });
    noise(.652, .25, 1920, { at: .725, to: 148 });
  },
  drop: () => {
    // An early glint, then a second bell blooms as the light rises.
    [659, 988, 1319, 1976].forEach((f, i) => {
      const at = [0, .046, .111, .21][i];
      tone(f, .872, 'sine', .266, { at, pan: i % 2 ? .29 : -.29 });
      tone(f * 2.02, .369, 'sine', .109, { at });
    });
    noise(.832, .16, 1850, { type: 'bandpass', to: 4630, atk: .166 });
    tone(329, .794, 'triangle', .173, { at: .122, atk: .061 });
  },
  node: () => {
    [392, 523, 659, 988].forEach((f, i) => tone(f, .485, 'sine', .256, { at: i * .041, pan: (i - 1.5) * .21 }));
    tone(147, .326, 'triangle', .276, { to: 98 });
    noise(.19, .171, 1790, { type: 'bandpass', to: 4400, atk: .035 });
  },
  magic: () => {
    [523, 659, 784, 988, 880, 1047, 1319, 1568, 1976, 1760, 2093, 2637].forEach((f, i) => {
      tone(f, .343, 'sine', .154, { at: i * .038 + (i > 7 ? .061 : 0), pan: .42 * Math.sin(i * 1.22) });
    });
    noise(.83, .156, 1420, { type: 'bandpass', to: 5200, atk: .27 });
  },
  inflate: () => {
    // Each stretch catches for a moment before the next rise.
    [115, 171, 259].forEach((f, i) => {
      const at = i * .286;
      tone(f, .431, 'triangle', .25, { at, to: f * 2.13, atk: .062 });
      noise(.418, .267, 784 + i * 263, { at, type: 'bandpass', to: 2110, atk: .094 });
    });
    tone(706, .17, 'sine', .228, { at: .9, to: 1267 });
    tone(1125, .112, 'sine', .154, { at: .966, to: 860 });
  },
  steam: () => {
    noise(.972, .633, 4080, { type: 'bandpass', q: .59, to: 1330, atk: .048, pan: -.24 });
    noise(.921, .362, 2290, { type: 'bandpass', to: 3650, at: .041, atk: .14, pan: .23 });
    noise(.684, .402, 835, { type: 'bandpass', q: 6, to: 1730, atk: .118 });
    tone(965, .73, 'sine', .08, { to: 1630, atk: .16 });
  },
  breathIn: () => {
    noise(.31, .246, 695, { type: 'bandpass', to: 2500, atk: .156 });
    noise(.193, .151, 1580, { type: 'bandpass', q: 2, to: 3200, atk: .094, at: .063 });
  },
  breathOut: (n = 1) => {
    const f = 113 + n * 24;
    noise(.451, .49, 1320, { type: 'bandpass', to: 571, atk: .042 });
    tone(f, .298, 'sine', .058, { to: f * 1.16, atk: .084 });
    noise(.388, .408, f * 7, { type: 'bandpass', q: 1.6, to: f * 3.2, atk: .123, at: .043 });
    noise(.176, .227, 1220, { type: 'bandpass', to: 560, at: .224, atk: .034 });
  },
  squeak: (at = 0) => {
    const f = 747 + Math.random() * 385;
    tone(f, .092, 'triangle', .104, { to: f * 1.48, at, atk: .009 });
    tone(f * 1.38, .062, 'triangle', .07, { to: f * .94, at: at + .035 });
    noise(.087, .104, 1970, { type: 'bandpass', q: 3, at });
  },
  plug: () => {
    tone(357, .081, 'sine', .378, { to: 997 });
    noise(.043, .467, 3150, { at: .04, atk: .001, to: 1070 });
    tone(184, .159, 'triangle', .335, { at: .045, to: 92 });
    tone(690, .057, 'triangle', .141, { at: .053, to: 388 });
  },
  bark: () => {
    const f = 278 + Math.random() * 49;
    [0, .203].forEach((at, i) => {
      const pitch = f * (i ? 1.18 : 1), d = i ? .153 : .185;
      // Begin with a breathy yip and let the throat resonate underneath.
      noise(d, .582, 1560, { type: 'bandpass', q: 1.4, to: 532, at, atk: .006 });
      tone(pitch, d, 'triangle', .227, { to: pitch * .53, at, atk: .014 });
      tone(pitch * 2.09, d * .81, 'sawtooth', .111, { to: pitch, at, atk: .021 });
      noise(d * .8, .402, pitch * 2.64, { type: 'bandpass', q: 3, at, to: pitch * 1.62, atk: .019 });
    });
  },
  pour: () => {
    noise(.194, .103, 2150, { type: 'bandpass', q: 2.2, to: 955, atk: .014 });
    for (const at of [.011, .063, .109]) {
      const f = 370 + Math.random() * 510;
      tone(f, .079, 'sine', .029, { at, to: f * 1.47, pan: Math.random() * .4 - .2 });
    }
  },
  kibble: () => {
    const f = 1390 + Math.random() * 1250;
    noise(.029, .132, f * 1.7, { type: 'bandpass', at: .037, atk: .001 });
    noise(.044, .185, f, { type: 'bandpass', q: 2.7, atk: .001 });
    tone(f * .53, .063, 'triangle', .051, { at: .017, to: f * .38, atk: .001 });
  },
  ring: () => {
    // Alternating bell strikes overlap just enough to keep the phone ringing.
    for (const turn of [0, .7]) for (let i = 0; i < 5; i++) {
      const at = turn + i * .068, f = i % 2 ? 789 : 995;
      tone(f * .5, .216, 'triangle', .076, { at, atk: .008 });
      tone(f, .235, 'sine', .167, { at, atk: .002 });
      tone(f * 2.28, .12, 'sine', .061, { at, atk: .002 });
    }
  },
  hang: () => {
    tone(520, .171, 'sine', .237, { to: 501 });
    tone(389, .25, 'sine', .248, { at: .17, to: 366 });
    noise(.044, .22, 2150, { at: .313, to: 555, atk: .001 });
    tone(185, .09, 'triangle', .16, { at: .317, to: 92 });
  },
  crack: () => {
    noise(.027, .615, 5890, { to: 1700, atk: .001 });
    tone(1580, .068, 'triangle', .26, { to: 485, atk: .001 });
    tone(854 + Math.random() * 40, .184, 'sine', .13, { at: .022 });
    noise(.051, .33, 3100, { at: .038, to: 850, atk: .001 });
    tone(449, .094, 'triangle', .11, { at: .043, to: 362 });
    noise(.94, .314, 5140, { type: 'bandpass', q: .72, to: 2040, at: .04, atk: .02 });
  },
  clink: () => {
    // Two slightly different glasses, one on each side of the table.
    for (const pan of [-.27, .27]) {
      const k = pan < 0 ? 1 : 1.032, at = pan < 0 ? 0 : .008;
      tone(1245 * k, .78, 'sine', .193, { at, pan, atk: .001 });
      tone(2580 * k, .48, 'sine', .158, { at, pan, atk: .001 });
      tone(4280 * k, .321, 'sine', .057, { at, pan, atk: .001 });
    }
    noise(.032, .36, 4900, { atk: .001 });
    tone(203, .088, 'sine', .31, { to: 94 });
  },
  gulp: () => {
    const f = 143 + Math.random() * 41, close = .064 + Math.random() * .023;
    tone(f * 2.6, .092, 'sine', .083, { to: f * 5.4, at: close + .011 });
    tone(f, .116, 'sine', .43, { to: f * 2.1, atk: .009 });
    noise(.15, .394, 950, { type: 'bandpass', q: 2, to: 460, atk: .012 });
    tone(f * 2.4, .065, 'sine', .18, { at: close, to: f * .93 });
  },
  chop: () => {
    noise(.046, .34, 3270, { to: 520, atk: .002 });
    tone(210 + Math.random() * 68, .089, 'triangle', .16, { to: 110, at: .008 });
    tone(544, .045, 'triangle', .087, { at: .021, to: 403, atk: .001 });
    noise(.058, .203, 1720, { at: .026, atk: .002, to: 540 });
  },
  sizzle: () => {
    // One short grain per call. Sustained frying is a stream of these.
    const pop = Math.random() < .35;
    noise(.117, .105, 4580, { type: 'bandpass', q: .72, to: 2800, at: .024 + Math.random() * .04, pan: Math.random() - .5 });
    noise(pop ? .045 : .228, pop ? .176 : .119, 3450 + Math.random() * 2790,
      { type: 'bandpass', q: pop ? 1.3 : .65, atk: pop ? .001 : .011, to: 2380 });
  },
  key: () => {
    noise(.029, .096, 3670, { at: .039 + Math.random() * .015, atk: .001, type: 'bandpass' });
    noise(.024, .15, 3200, { type: 'bandpass', to: 1700, atk: .001 });
    tone(567 + Math.random() * 155, .052, 'triangle', .079, { to: 412, at: .01, atk: .001 });
  },
  splash: () => {
    noise(.57, .415, 2310, { to: 408, atk: .012 });
    noise(.36, .279, 3910, { type: 'bandpass', to: 1100, at: .045, atk: .04 });
    for (let i = 0; i < 5; i++) {
      const f = 302 + 85 * i + Math.random() * 295;
      tone(f, .115 - i * .009, 'sine', .109 - i * .012, { at: .037 + i * i * .021 + Math.random() * .03, to: f * 1.65, pan: Math.random() - .5 });
    }
  },
  thunk: () => {
    noise(.053, .58, 1160, { to: 430, atk: .001 });
    tone(159 + Math.random() * 19, .149, 'sine', .375, { to: 75 });
    tone(435, .098, 'triangle', .165, { to: 294, at: .013 });
  },
  dart: (flight = .2) => {
    // A fingertip flick followed by air across the flights. Clear the last
    // 35 ms so the impact has its own attack, including on the side angle.
    noise(.02, .301, 3870, { type: 'highpass', atk: .001, pan: -.27 });
    noise(flight - .035, .449, 4040, { type: 'bandpass', to: 780, q: .87, atk: flight * .105, pan: -.27 });
    noise(.083, .263, 2320, { type: 'bandpass', to: 920, at: Math.max(0, flight - .118), atk: .019, pan: .27 });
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
    limitVoice('synth', body, env);
    // Tip, compressed sisal and wood. Midrange carries the knock on small speakers.
    noise(.012, .64 * power, 4900, { type: 'highpass', atk: .0006 });
    noise(.071, 1.08 * power, miss ? 2440 : 1650, { to: miss ? 630 : 325, atk: .001 });
    tone(266 * pitch, .109, 'triangle', .45 * power, { to: 163 * pitch, atk: .001 });
    tone(196 * pitch, .136, 'sine', .31 * power, { to: 133 * pitch, at: .009 });
    // The board flexes after the point bites. A short reflection spreads
    // the knock across the cabinet without extending the bass envelope.
    tone(421 * pitch, .174, 'sine', .16 * power, { at: .014, pan: -.3, to: 384 * pitch });
    noise(.117, .36 * power, 1080, { at: .024, pan: .32, type: 'bandpass', q: 1.8, to: 510 });
    if (!miss) for (let i = 0; i < 4; i++) {
      const f = (358 - 12 * i) * pitch;
      tone(f, .052, 'triangle', .15 * power * .65 ** i, { at: .027 + i * .034, to: f * (i % 2 ? 1.06 : .92) });
    }
  },
  bull: () => {
    tone(110, 1.32, 'sine', .56, { to: 65, at: .116 });
    for (const [f, v] of [[196, .26], [523, .18], [741, .12], [1187, .09]]) tone(f, 1.62 - f * .00042, 'sine', v, { atk: .012, at: .116 });
    noise(.24, .5, 2600, { to: 250, at: .116 });
    tone(392, .502, 'triangle', .19, { to: 1568, at: .16, atk: .099 });
    [784, 988, 1175, 1568, 1175, 1568, 1976, 2349].forEach((f, i) => {
      tone(f, i === 7 ? .54 : .22, 'triangle', i === 7 ? .207 : .171, { at: .5 + i * .065, pan: i % 2 ? .25 : -.25 });
    });
    noise(1.27, .29, 1250, { type: 'bandpass', q: .6, atk: .25, at: .29 });
  },
  ton80: () => {
    // Three short horn blasts, then hold the fourth over the crowd.
    for (const [at, lift] of [[0, .75], [.21, .84], [.42, .89], [.78, 1]]) {
      const d = at < .78 ? .21 : 1.04;
      for (const [f, v, pan] of [[233, .24, 0], [466, .178, -.25], [587, .14, .28], [699, .12, -.15]]) {
        tone(f * lift, d, f === 466 ? 'sawtooth' : 'triangle', v, { at, to: f * lift * 1.012, atk: d * .122, pan });
      }
      noise(d, .13, 1670, { type: 'bandpass', q: 1.6, at });
    }
    tone(94, .81, 'sine', .72, { to: 40 });
    for (let i = 0; i < 8; i++) {
      const at = .8 + i * .215, strong = i % 2 === 0;
      tone(134, .183, 'sine', strong ? .61 : .35, { to: 53, at });
      noise(.084, strong ? .38 : .57, strong ? 1100 : 2470, { at, to: 620, pan: strong ? -.17 : .18 });
    }
    noise(2.7, .42, 1200, { type: 'bandpass', q: .55, atk: .48, pan: -.32 });
    noise(2.35, .27, 2180, { type: 'bandpass', q: .78, atk: .71, at: .2, pan: .36 });
    [466, 587, 699, 932, 1175].forEach((f, i) => tone(f, .49, 'triangle', .19, { at: 1.85 + i * .09 }));
  },
  chalk: () => {
    [0, .068, .166, .244].forEach((at, i) => {
      noise(i % 2 ? .075 : .11, .159, 3010 + Math.random() * 1570, { type: 'bandpass', q: 2.4, at, to: i % 2 ? 2400 : 5150, atk: .009 });
    });
    noise(.105, .112, 930, { at: .063, type: 'bandpass', to: 2210, atk: .017 });
    tone(1480 + Math.random() * 311, .076, 'sine', .026, { at: .169, to: 1940, atk: .014 });
  },
  cheer: () => {
    for (const pan of [-.45, .45]) {
      noise(1.8, .249, pan < 0 ? 1100 : 1610, { type: 'bandpass', q: .69, atk: pan < 0 ? .21 : .32, to: 890, pan });
      tone(498 + Math.random() * 222, .56, 'triangle', .068, { at: pan < 0 ? .068 : .29, atk: .134, to: pan < 0 ? 956 : 521, pan });
    }
    for (let i = 0; i < 8; i++) {
      noise(.084, .227 - .01 * i, 1750 + Math.random() * 1210, { at: .11 + i * .086 + Math.random() * .107, to: 770, pan: Math.random() - .5 });
    }
  },
  // A very large man shouting "Wa-ki-pai": one voice through three moving formants, with the k and the p as bursts of breath.
  wakipai: () => {
    if (!ac) return;
    const t = clk() + .02, out = ac.createGain(), throat = ac.createGain(), send = ac.createGain();
    const ramp = (param, keys) => keys.forEach(([at, v], i) => i ? param.linearRampToValueAtTime(v, t + at) : param.setValueAtTime(v, t + at));
    out.gain.value = .9 * lvl; out.connect(sfxBus); send.gain.value = .5; out.connect(send); send.connect(verb);
    ramp(throat.gain, [[0, 0], [.05, .7], [.14, 1], [.3, .9], [.33, .02], [.385, .02], [.42, .95], [.6, .85], [.63, .02], [.69, .02], [.73, 1.1], [1.7, 1], [2.25, 0]]);
    for (const [q, gain, keys] of [
      [5, 1, [[0, 310], [.13, 760], [.3, 720], [.36, 300], [.6, 310], [.68, 480], [.76, 800], [1.3, 780], [1.65, 420], [2.2, 360]]],
      [8, .8, [[0, 640], [.13, 1180], [.3, 1500], [.36, 2200], [.6, 2150], [.68, 1000], [.76, 1220], [1.3, 1260], [1.65, 1960], [2.2, 2000]]],
      [9, .42, [[0, 2200], [.3, 2500], [.6, 2800], [.76, 2550], [2.2, 2700]]]]) {
      const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.Q.value = q; ramp(f.frequency, keys); g.gain.value = gain; throat.connect(f); f.connect(g); g.connect(out);
    }
    for (const [k, v] of [[1, .5], [1.009, .4], [.5, .3]]) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; g.gain.value = v; ramp(o.frequency, [[0, 118 * k], [.2, 168 * k], [.42, 196 * k], [.6, 190 * k], [.76, 236 * k], [1.3, 222 * k], [2.25, 138 * k]]); o.connect(g); g.connect(throat); o.start(t); o.stop(t + 2.3);
    }
    const rasp = ac.createBufferSource(), rg = ac.createGain(); rasp.buffer = noiseBuf; rasp.loop = true; rg.gain.value = .22; rasp.connect(rg); rg.connect(throat); rasp.start(t); rasp.stop(t + 2.3);
    rasp.onended = () => { out.disconnect(); send.disconnect(); };
    noise(.05, .5, 2300, { type: 'bandpass', q: 1.6, at: .385 }); noise(.045, .55, 900, { type: 'bandpass', q: .9, at: .69 });
  },
  horn: (kind = 1, pan = 0, force = .75, inside = false) => {
    if (!ac) return;
    // Offset diaphragm attacks, a sustained blast and a short falling
    // tail as the struck car recedes. SUVs have the lower pair of horns.
    const start = clk() + .078, duration = .115 + .205 * force;
    const pitch = (kind === 2 ? .88 : kind === 3 ? 1.075 : 1) * (.985 + Math.random() * .03);
    const wave = ac.createPeriodicWave(new Float32Array(10),
      new Float32Array([0, .86, 1, .64, .37, .43, .21, .09, .06, .025]));
    const exit = ac.createStereoPanner();
    exit.pan.setValueAtTime(pan * .32, start);
    exit.pan.linearRampToValueAtTime(pan, start + duration);
    exit.connect(sfxBus);
    for (const [hz, delay] of [[401, 0], [507, .012]]) {
      const reed = ac.createOscillator(), env = ac.createGain();
      const t = start + delay, f = hz * pitch, end = t + duration;
      const level = lvl * (.042 + force * .028) * (inside ? .64 : 1);
      reed.setPeriodicWave(wave);
      reed.frequency.setValueAtTime(f * .92, t);
      reed.frequency.exponentialRampToValueAtTime(f, t + .022);
      reed.frequency.linearRampToValueAtTime(f * .977, end);
      reed.frequency.exponentialRampToValueAtTime(f * .9, end + .066);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level, t + .016);
      env.gain.linearRampToValueAtTime(level * .64, end);
      env.gain.exponentialRampToValueAtTime(.0001, end + .082);
      reed.connect(env).connect(exit);
      reed.start(t); reed.stop(end + .09);
      limitVoice('synth', reed, env);
    }
  },
  roadHit: (force = .75, pan = 0, scrape = false, slide = 0, inside = false) => {
    const weight = (.28 + .72 * force) * (inside ? .78 : 1);
    // Initial compression, buckling panels, then loose trim bouncing.
    tone(126, .29, 'sine', .64 * weight, { to: 43, pan: pan * .35 });
    noise(.18, .91 * weight, 1360, { to: 185, pan });
    clip('hull', .36 * weight, { rate: 1.37, at: .024, pan, cut: inside ? 2100 : 5500 });
    if (scrape) {
      noise(.36, .57 * weight, 3150, { type: 'bandpass', q: 1.8, to: 940, pan, atk: .027 });
      noise(.24, .34 * weight, 1820, { type: 'bandpass', q: 7, to: 3430, pan, at: .049 });
    }
    if (slide) {
      const tyre = 1080 + Math.random() * 170;
      noise(.58, .53 * weight, tyre, { type: 'bandpass', q: 13, to: 670, pan: slide, at: .053, atk: .105 });
      noise(.35, .23 * weight, tyre * 1.61, { type: 'bandpass', q: 6, to: 1130, pan: slide, at: .114, atk: .051 });
    }
    if (force > .52) for (let i = 1; i <= 4; i++) {
      const at = .066 + i * i * .022, side = pan + Math.random() * .8 - .4;
      const f = 1560 + Math.random() * 2180;
      noise(.082, .25 * weight / i, f, { type: 'bandpass', q: 2, at, pan: side });
      tone(f, .126, 'sine', .068 * weight / i, { at, pan: side, to: f * .94 });
    }
  },
  engine: () => {
    for (const at of [0, .069, .119, .156]) noise(.084, .38, 655, { at, to: 180 });
    noise(.16, .38, 1150, { to: 380 });
    tone(58, 1.07, 'triangle', .265, { to: 204, atk: .186 });
    tone(117, 1.02, 'sawtooth', .115, { to: 407, atk: .225 });
    noise(1.25, .45, 394, { type: 'bandpass', q: .7, to: 1350, atk: .48 });
    tone(238, .71, 'sawtooth', .069, { at: .53, to: 149, atk: .078 });
    tone(119, .86, 'triangle', .19, { at: .54, to: 74, atk: .09 });
  },
  jet: () => {
    // The rising whine crosses the listener at 1.1 s. Exhaust follows the pitch drop.
    tone(130, 1.62, 'triangle', .09, { to: 298, atk: .76, pan: -.19 });
    tone(522, 1.36, 'sine', .044, { to: 1180, atk: .967, pan: -.26 });
    for (const pan of [-.54, .54]) noise(2.59, .42, 426, { at: pan > 0 ? .234 : 0, type: 'bandpass', to: 2760, q: .62, atk: .963, pan });
    tone(868, 1.63, 'sine', .049, { at: 1.032, atk: .092, to: 254, pan: .43 });
    noise(2.15, .54, 1600, { at: 1.005, atk: .167, to: 128 });
    tone(208, 1.94, 'triangle', .127, { at: 1.067, atk: .143, to: 69, pan: .18 });
  },
  gat: (at = 0, gain = 1) => roundLayers(beat++ % 2 === 0, at, (name, vol, rate, vary, when) =>
    clip(name, vol * gain, { rate, vary, at: when, low: name === 'thud' })),
  gatTail: () => {
    clip('tail', .83, { rate: 1.08, vary: .042, wet: .28 });
    noise(.076, .425, 3300, { type: 'bandpass', to: 880, at: .037 });
    noise(.094, .368, 1610, { at: .228, to: 410, atk: .001 });
    tone(466, .474, 'triangle', .144, { at: .046, to: 115, atk: .032 });
    tone(646, .109, 'triangle', .195, { at: .225, to: 533 });
  },
  armorHit: (pan = 0, exposed = false) => {
    // The reactor housing and turbines transmit more low-end vibration.
    clip('armor', exposed ? .35 : .29, { rate: exposed ? .85 : 1, vary: .09, pan, wet: .13 });
  },
  plateBreak: (pan = 0) => {
    // Stagger the fastener failure, tearing seam and panel hitting the frame.
    clip('armor', .44, { rate: .7, pan, wet: .26 });
    noise(.24, .44, 1520, { type: 'bandpass', q: .78, to: 340, pan, at: .012, atk: .036 });
    clip('thud', .32, { rate: .84, low: true, at: .026 });
    clip('armor', .28, { rate: .57, pan: pan * .5, at: .094, wet: .32 });
  },
  ping: (pan = 0) => {
    tone(1660 + Math.random() * 539, .101, 'sine', .097, { pan, at: .006, to: 885 });
    return clip('ping', .95, { rate: 1.14, vary: .09, pan, wet: .087 });
  },
  blast: (size = 1, pan = 0) => {
    // Small hits are sharper. Large airframes leave a lower, longer wake.
    const mass = Math.min(1.5, Math.max(.5, size));
    clip('blast', Math.min(1.27, mass), { rate: 1.43 - mass * .235, pan: pan * .81, wet: .18, cut: 4700 - 1150 * mass });
    noise(.65, .52 * mass, 2350, { at: .114, atk: .066, pan, to: 224 });
    clip('ping', .345 * mass, { rate: .887, pan, vary: .125, at: .057, cut: 3090 });
    clip('thud', 1.05 * Math.min(1.32, mass), { rate: 1.14 - mass * .186, low: true, at: .021 });
    if (size > 1.2) clip('tail', .68, { rate: .81, pan: -pan * .42, at: .217, cut: 1470, wet: .42 });
  },
  cannon: () => {
    clip('cannon', 1.21, { vary: .026, wet: .24 });
    clip('thud', 1.42, { rate: .89, low: true, at: .021 });
    clip('tail', .71, { rate: .83, cut: 1320, wet: .42, at: .094 });
    noise(.247, .55, 1330, { type: 'bandpass', at: .175, atk: .049, to: 480 });
    clip('ping', .416, { rate: .684, at: .322, cut: 2020 });
  },
  quake: (v = 1, pan = 0, at = 0) => {
    clip('quake', 1.02 * v, { rate: 1.12, pan: pan * .24, at, low: true });
    noise(1.23, .5 * v, 684, { type: 'bandpass', q: .6, to: 135, pan, at: at + .071, atk: .133 });
  },
  bigBlast: (k = 1, pan = 0, d = 20) => {
    const near = Math.min(1, 26 / (d + 10)), v = Math.max(.37, near) * Math.min(1.2, .55 + k * .5);
    const mass = Math.min(2, k);
    clip('blast', .749 * v, { rate: 1.07 - mass * .13, pan: pan * .78, wet: .36 - near * .164, cut: 525 + 2570 * near ** 2 });
    clip('ping', .31 * v * near, { rate: .69, pan, cut: 700 + near * 2000, vary: .12, at: .08 + .12 * (1 - near) });
    clip('quake', .956 * v, { rate: 1.24 - mass * .133, low: true, at: .028 });
    clip('tail', .44 * v, { rate: .81, pan: -pan * .5, at: .14 + .19 * (1 - near), cut: 580 + 1190 * near, wet: .53 });
  },
  crumble: (pan = 0) => {
    // The impact, then an avalanche of smaller stones. Keep the metal scrap out.
    clip('thud', .795, { rate: 1.02, low: true, pan });
    clip('tail', .56, { rate: 1.26, pan, cut: 1700, wet: .29 });
    noise(.58, .842, 2390, { to: 350, pan });
    for (let i = 0; i < 7; i++) {
      const at = .046 + i * i * .024 + Math.random() * .056, p = pan * .62 + Math.random() * .74 - .37;
      noise(.164, .912 - i * .085, 1150 + Math.random() * 2650, { to: 420, at, pan: p, atk: .001 });
      tone(188 + i * 28 + Math.random() * 136, .105, 'triangle', .4 - .033 * i, { at, to: 97, pan: p });
    }
  },
  crash: () => {
    // Ceiling gives way, armour hits the floor, dust settles.
    clip('tail', .68, { rate: .95, wet: .34 });
    clip('thud', 1.23, { rate: 1.034, low: true });
    clip('hull', .694, { rate: 1.21, at: .157 });
    noise(.82, .77, 4320, { type: 'bandpass', q: .69, to: 490 });
    for (let i = 0; i < 9; i++) {
      const at = .095 + i * i * .017 + Math.random() * .06, pan = Math.random() * 1.5 - .75;
      noise(.157, .96 - i * .082, 2200 + Math.random() * 3900, { type: 'bandpass', q: 1.1, at, pan });
      const f = 1820 + Math.random() * 2180;
      tone(f, .21, 'sine', .126 - i * .01, { at, pan, to: f * .97 });
    }
  },
  mech: () => {
    clip('thud', .97, { rate: .865, low: true });
    clip('hull', .46, { rate: .953, wet: .24 });
    tone(81, 1.38, 'sawtooth', .256, { to: 162, atk: .37 });
    tone(244, 1.46, 'triangle', .26, { to: 490, atk: .48 });
    noise(1.29, .751, 425, { type: 'bandpass', q: 1.2, to: 1880, atk: .74 });
    clip('ping', .455, { rate: .617, at: 1.354 });
    clip('thud', .92, { rate: .9, at: 1.4, low: true });
  },
  charge: () => {
    tone(81, 2.84, 'triangle', .215, { to: 564, atk: 1.23 });
    tone(164, 2.85, 'sine', .151, { to: 1128, atk: 2.06 });
    noise(2.83, .312, 621, { type: 'bandpass', q: 1.24, to: 3870, atk: 2.42 });
    // The beam fires at 2.9 seconds. The accelerating pulse ends just before it.
    for (const at of [.35, .89, 1.34, 1.7, 1.99, 2.22, 2.4, 2.54, 2.65, 2.73]) {
      const f = 278 + at * 224, intensity = at / 2.73;
      tone(f, .098, 'triangle', .08 + intensity * .062, { at, to: f * .91 });
      tone(f * 1.5, .075, 'sine', .057, { at, to: f * 1.41, pan: Math.sin(at * 15) * .28 });
    }
  },
  beam: () => {
    // The plane hit supplies the bass. The ray stays visible for 700 ms.
    noise(.685, .895, 2510, { type: 'bandpass', q: .6, to: 420, atk: .018 });
    tone(1128, .33, 'sawtooth', .264, { to: 85 });
    tone(564, .59, 'triangle', .36, { to: 42, atk: .074 });
    for (const pan of [-.56,.56]) {
      tone(164 + pan * 6, .68, 'sawtooth', .089, { to: 128, at: .058, atk: .16, pan });
      noise(.52, .43, 730, { type: 'bandpass', q: 1.8, at: .18, to: 1730, atk: .22, pan });
    }
    for (const [i, pan] of [-.42, .42, -.28, .28].entries()) {
      const at = .088 + i * .125;
      tone(683 - 57 * i, .224, 'triangle', .179, { to: 151, at, pan });
      noise(.218, .52, 3070, { type: 'bandpass', to: 740, at, pan });
    }
  },
  dirt: (pan = 0) => {
    noise(.157, 1.09, 1620, { to: 325, pan, atk: .002 });
    tone(143 + Math.random() * 54, .152, 'triangle', .57, { to: 65, pan });
    for (const at of [.034, .097, .201]) {
      noise(.136, .67 - at * 1.38, 1340 + Math.random() * 2140, { to: 680, at: at + Math.random() * .025, pan });
    }
  },
  rip: () => {
    noise(.227, .268, 4130, { type: 'bandpass', to: 820, atk: .059 });
    for (const [i, at] of [0, .035, .064, .086, .103, .114].entries()) {
      noise(.047, .28, 1890 + i * 567, { type: 'bandpass', q: 1.2, at, atk: .001, pan: i * .14 - .35 });
    }
    tone(285, .12, 'triangle', .171, { to: 73, at: .127 });
  },
  clamp: () => {
    const f = 572 + Math.random() * 97;
    noise(.048, .478, 3090, { to: 470 });
    tone(201, .157, 'triangle', .285, { to: 79 });
    tone(f, .144, 'triangle', .105, { at: .058 });
    tone(f * 2.34, .124, 'sine', .061, { at: .058 });
    noise(.063, .37, 3200, { type: 'bandpass', at: .058 });
    noise(.231, .19, 4200, { type: 'bandpass', to: 2200, at: .062, atk: .032 });
  },
  power: () => {
    tone(85, .89, 'triangle', .205, { to: 587, atk: .274 });
    tone(173, .93, 'sawtooth', .057, { to: 1175, atk: .364 });
    noise(.9, .21, 908, { type: 'bandpass', to: 3820, atk: .46 });
    for (const [i, f] of [294, 440, 587, 880].entries()) {
      tone(f, .57, 'triangle', .118 + i * .009, { at: .63 + i * .067, pan: i * .2 - .3 });
      tone(f * 2, .27, 'sine', .057, { at: .63 + i * .067 });
    }
    tone(147, .6, 'sine', .18, { at: .831, atk: .014 });
  },
  star: () => {
    tone(1175, .72, 'sine', .26);
    tone(2349, .34, 'triangle', .173, { pan: -.26 });
    tone(3521, .63, 'sine', .089, { at: .068, pan: .27 });
    tone(1760, .89, 'sine', .224, { at: .122 });
  },
  farBlast: (pan = 0) => {
    // A distant pressure wave without the ringing metal of a close hit.
    clip('tail', .73, { rate: .77, pan: pan * .8, cut: 794, wet: .54 });
    clip('thud', .619, { rate: .91, pan: pan * .58, cut: 576, at: .046 });
    clip('tail', .371, { rate: .675, pan: -pan * .37, cut: 483, wet: .32, at: .283 });
  },
  hull: () => {
    clip('hull', 1.32, { rate: 1.034, vary: .071 });
    clip('ping', .712, { rate: .884, at: .041, wet: .18, cut: 3770 });
    noise(.438, .645, 2490, { type: 'bandpass', to: 470, at: .084 });
  },
  spin: () => {
    tone(93, 1.06, 'sawtooth', .05, { to: 487, atk: .535 });
    tone(186, 1.09, 'triangle', .065, { to: 977, atk: .623 });
    noise(1.07, .193, 641, { type: 'bandpass', q: 1.2, to: 2400, atk: .58 });
    for (const [i, at] of [0, .169, .302, .41, .5, .58, .648, .702, .75, .795, .835].entries()) {
      noise(.053, .221, 1630 + i * 69, { type: 'bandpass', at, to: 880 });
      tone(182 + i * 18, .049, 'triangle', .061 + i * .003, { at, to: 139 });
    }
  },
  gunUp: () => {
    tone(73, 1.21, 'triangle', .149, { to: 158, atk: .191 });
    tone(227, 1.25, 'sawtooth', .052, { to: 472, atk: .486 });
    noise(1.15, .351, 1510, { type: 'bandpass', q: .9, to: 660, atk: .42 });
    for (const at of [0, .21, .4, .55, .71, .9, 1.12]) {
      noise(.071, .295, 2350, { type: 'bandpass', q: 1.2, at, to: 620 });
      tone(401 + at * 94, .068, 'triangle', .082, { at, to: 211 });
    }
    tone(202, .196, 'triangle', .229, { at: 1.14, to: 84 });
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
  rocket: (pan = 0) => {
    // Rail clack, nozzle ignition, then the rising exhaust whine.
    noise(.036, .32, 4360, { type: 'highpass', pan, atk: .001 });
    noise(.091, .416, 2830, { pan, to: 655, atk: .002 });
    tone(129, .36, 'sine', .158, { to: 56, pan, at: .026, atk: .034 });
    tone(218, .281, 'triangle', .109, { to: 83 });
    noise(.76, .327, 979, { type: 'bandpass', to: 3420, q: .71, atk: .122, pan });
    tone(721 + Math.random() * 154, .585, 'sine', .042, { to: 263, atk: .154, pan: pan * .65 });
    noise(.46, .24, 2170, { type: 'bandpass', to: 437, at: .243, atk: .052, pan: pan * .35 });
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
      const f = 154 + i * 11;
      tone(f, .171, 'triangle', .0078, { at, to: f * 1.17, atk: .018 });
      noise(.161, .032, f * 4.6, { type: 'bandpass', to: f * 8, q: 1.6, at, atk: .026 });
    }
  },
  fall: () => {
    // The barrage shell lands at 1.05 seconds.
    tone(1540, 1.032, 'sine', .164, { to: 191, atk: .36 });
    tone(1589, 1.044, 'sine', .113, { to: 181, atk: .67 });
    noise(1.021, .49, 2380, { type: 'bandpass', q: .71, to: 515, atk: .76 });
    noise(.317, .565, 2830, { type: 'bandpass', to: 713, atk: .158, at: .72 });
  },
  bonk: () => {
    tone(412, .099, 'triangle', .319, { to: 152 });
    noise(.048, .41, 1460, { to: 511 });
    tone(689, .271, 'sine', .162, { to: 247, at: .012 });
    tone(389, .154, 'triangle', .132, { to: 675, at: .114 });
  },
  // Each stage gets a different envelope and follows the pilot across the stereo field.
  thwack: (pan = 0) => {
    clip('thud', .385, { rate: 1.96, vary: .097, pan });
    noise(.053, .929, 3120 + Math.random() * 1350, { to: 440, atk: .001, pan });
    tone(351 + Math.random() * 92, .078, 'triangle', .43, { to: 83, pan });
  },
  tear: (pan = 0) => {
    clip('thud', .343, { rate: 1.39, pan, at: .015 });
    noise(.197, .916, 3720, { type: 'bandpass', q: .74, to: 421, atk: .005, pan });
    for (const at of [.023, .067, .147]) noise(.083, .768, 4490 - at * 11000, { to: 474, at, pan, atk: .001 });
    tone(294, .194, 'triangle', .33, { to: 89, at: .026, pan });
  },
  breakup: (pan = 0) => {
    clip('thud', .52, { rate: 1.12, pan, low: true });
    clip('tail', .47, { rate: 1.37, pan, cut: 2900, at: .041 });
    noise(.168, .946, 3410, { type: 'bandpass', to: 360, q: .71, atk: .002, pan });
    for (const side of [-.38, .38]) {
      const p = pan * .6 + side;
      noise(.649, .622, 4350, { type: 'bandpass', q: .62, to: 839, atk: .077, at: .04, pan: p });
      noise(.185, .41, 4150, { to: 480, at: .118 + side * .086, pan: p });
    }
  },
  // A snare roll that builds until the trick.
  snare: (sec = 1.6) => {
    const n = Math.round(sec * 21);
    for (let i = 0; i < n; i++) {
      const at = i / n * sec, v = .1 + .3 * (i / n) ** 1.6, pan = i % 2 ? .16 : -.16;
      noise(.062, v, 2600, { type: 'bandpass', q: .7, at, pan, atk: .002 });
      tone(196 + i % 2 * 9, .05, 'triangle', v * .5, { at, to: 150, pan });
    }
  },
  drum: () => {
    // A very small kick gets the doctor's full attention.
    for (const [at, f, v] of [[0, 125, .54], [.144, 94, .69]]) {
      tone(f, .44, 'sine', v * .94, { to: 54, at });
      tone(f * 2.17, .246, 'triangle', v * .45, { to: 118, at });
      noise(.06, .484, 970, { at, to: 241 });
    }
  },
  fanfare: () => {
    for (const [at, f] of [[0, 523], [.085, 659], [.169, 784], [.325, 1175], [.434, 1047]]) {
      const last = at === .434, d = last ? .711 : .186;
      tone(f, d, 'triangle', .21, { at, atk: .008, pan: -.2 });
      tone(f / 2, d, 'sawtooth', .105, { at: at + .009, atk: .015, pan: .2 });
      if (last) for (const note of [659, 784]) tone(note, d, 'sine', .096, { at, pan: note === 659 ? -.32 : .32 });
    }
    tone(174, .317, 'triangle', .157, { to: 82 });
    tone(131, .63, 'triangle', .193, { at: .434 });
    for (const at of [.249, .336, .434]) noise(.128, .132, 3100, { type: 'bandpass', at });
    noise(.566, .139, 5080, { type: 'bandpass', q: .66, to: 2500, at: .435 });
  },
  choir: () => {
    for (const [i, f] of [196, 262, 330, 392, 523].entries()) {
      const at = i * .063, pan = (i - 2) * .33;
      tone(f * .993, 2.47, 'triangle', .118, { atk: .46, at, pan, to: f * 1.007 });
      tone(f * 1.005, 2.55, 'sine', .078, { atk: .61, at, pan: -pan, to: f * .995 });
      const partial = f * [4, 3, 2, 2, 2][i];
      tone(partial, 2.19, 'sine', .042, { atk: .79, at: at + .09, pan });
    }
    noise(2.09, .067, 1370, { type: 'bandpass', to: 2590, atk: .49 });
    for (const [i, f] of [784, 1047, 1319].entries()) tone(f, 1.53, 'sine', .052, { at: .93 + i * .06, atk: .36 });
  },
  bell: () => {
    for (const [i, at] of [0, .272, .571].entries()) {
      const v = i === 1 ? .77 : 1;
      noise(.039, .433 * v, 3990, { type: 'bandpass', at });
      for (const [f, d, gain] of [[651, 1.11, .182], [1307, .88, .227], [1967, .6, .115], [2764, .45, .082], [3620, .29, .056]]) {
        tone(f, d, 'sine', gain * v, { at, pan: (i - 1) * .19 });
      }
    }
  },
};
// Measured levels: how far each sound is turned up or down so that all of its kind come out equally loud.
let beat = 0; const LV = { bellyHit: .8, bigBlast: .58, quake: .63, crumble: .34, crash: 0.28, mech: 0.31, charge: .8, beam: 0.78, tick: 1.7, key: 2.5, chalk: 2, beep: 3.6, lock: 2.8, hit: 5.9, pour: 5.5, kibble: 4.4, sizzle: 1.2, chop: 2.6, squeak: 2.7, zap: 3.4, thunk: 1.3, gulp: .93, dart: 1.19, breathIn: 2, breathOut: .98, plug: 1.1, bonk: 1.7, clamp: 1.7, rip: 2.5, dash: 2.7, whoosh: 3.1, splash: 1.5, steam: 0.58, stepper: 6, buzz: 16, go: .89, good: 1, coin: 1, cash: .98, ice: .83, magic: 1.2, bad: 1.9, ring: 1.2, hang: 1.2, quack: 1.28, bark: 1.8, horn: 2.3, wakipai: 2.3, fire: 3.5, inflate: .88, rocket: 2.45, alarm: 2.1, spin: 2.8, gunUp: 1.8, fall: .58, jet: 1.8, engine: 0.99, crack: .69, clink: 0.53, drop: .51, node: .65, star: .48, bell: 0.61, choir: .95, cheer: 1.85, fanfare: 1.6, power: 1.1, death: 0.93, slam: 1.2, table: .78, dartHit: .87, drum: .61, boom: 1.1, bull: .6, ton80: .66, hull: .2, blast: 0.2, cannon: 0.19, farBlast: .24, dirt: 0.55, gat: .30, ping: .28, gatTail: .28, thwack: .56, tear: .73, breakup: 0.72 };
const DUCK = { bullGun:.18, bullHit:.13, dartHit: .105, wakipai: 1.7, bellyHit: .58, slam: .5, boom: .9, blast: .7, farBlast: .4, hull: .6, cannon: .45, beam: .6, mech: .5, crumble: .4, breakup: .24, bull: 1.6, ton80: 1.8, fanfare: 1, alarm: 1, crash: 1 }; // the music steps back for these
// Several destroyed objects can report the same impact on one frame.
// Coalesce those calls before allocating nodes or restarting music ducking.
const spacing = {
  roadHit:.105, horn:.52,
  valleyBlast:.115, bearGun:.085, bullHit:.1, bearHit:.055, clayHit:.085, woodBreak:.095,
  blast: .075, bigBlast: .09, farBlast: .12, quake: .15, crumble: .18,
  armorHit: .035, plateBreak: .09, crack: .08, dirt: .065, hull: .12, ping: .032, tear: .05, thwack: .04, breakup: .09,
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
    if (DUCK[k] && duckBus && levels.effects) {
      const t = ac.currentTime, g = duckBus.gain;
      // Keep the separate sustained-fire envelope independent of impact ducking.
      g.cancelScheduledValues(t);
      g.setTargetAtTime(.57, t, k === 'dartHit' ? .007 : .024);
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
  // A short piezo chirp sets the clock case ringing. Bake both the case
  // and its early desk reflection into the same sample-accurate four pulses.
  const accents = [1, .81, .88, .94];
  for (let beat = 0; beat < accents.length; beat++) {
    const onset = Math.round(beat * rate / 8);
    for (let i = 0; i < rate * .19; i++) {
      const t = i / rate, phase = tau * (t * (1710 + beat * 7) + .46 * (1 - Math.exp(-180*t)));
      const env = accents[beat] * Math.min(1, t / .002) * Math.min(1, (.19 - t) / .015);
      const chirp = Math.exp(-t*34) * (.171*Math.sin(phase) + .049*Math.sin(2*phase));
      const shell = Math.exp(-t*25) * (.061*Math.sin(t*tau*423) + .046*Math.sin(t*tau*864));
      wave[onset+i] += env * (chirp + shell);
      wave[onset+i+Math.round(rate*.021)] += env * .2 * (shell - chirp);
    }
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
  // Give the pour a continuous body between the individual bubble sounds.
  // The noise already feeding the glass also excites a narrow cavity resonance.
  const cavity = ac.createBiquadFilter(), body = ac.createGain();
  cavity.type = 'bandpass'; cavity.Q.value = fizz ? 3 : 5;
  body.gain.value = fizz ? .48 : .81;
  src.connect(cavity); cavity.connect(body); body.connect(out);
  return {
    set(v, fill = .5) {
      if (off) return;
      const t = ac.currentTime;
      v = Math.min(1, Math.max(0, v));
      fill = Math.min(1, Math.max(0, fill));
      if (v !== prev) out.gain.setTargetAtTime(v * (.16 + fizz * .014), t, .033);
      if (Math.abs(height - fill) > .01) {
        stream.frequency.setTargetAtTime(660 + fill * 1340 + fizz * 720, t, .07);
        glass.frequency.setTargetAtTime(fizz ? 4700 + fill * 1500 : 320 + fill * 480, t, .09);
        cavity.frequency.setTargetAtTime((fizz ? 460 : 195) / Math.sqrt(1.13 - fill), t, .063);
        height = fill;
      }
      prev = v;
      if (v <= .1 || t < next) return;
      next = t + .042 + Math.random() * .055;
      const f = (fizz ? 600 + fill * 760 : 258 + fill * 510) * (.76 + Math.random() * .53);
      tone(f, fizz ? .043 : .091, 'sine', (fizz ? .069 : .112) * v, {
        to: f * (fizz ? 1.94 : 1.48), pan: Math.random() * .32 - .16
      });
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
