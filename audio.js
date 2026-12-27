// All sound is synthesised at runtime: no audio files.
import * as Guns from './guns.js';
let last = null; export const probe = () => ({ ac, node: last, LV, mix, low: kit && kit.low }); // for sound checks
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
  try { ac = new A(); build(); warmGuns(); }
  catch (err) { ac?.close().catch(() => {}); ac = master = duckBus = null; console.warn('Audio unavailable', err); }
}
// Everything meets in `mix`, is evened out by a gentle equaliser, held together by a compressor, caught by a limiter, and only then turned up or down.
function build() {
  mix = ac.createGain(); master = ac.createGain(); master.gain.value = loud(); const eq = (type, f, gain, q = .8) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; b.Q.value = q; return b; };
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .012; comp.release.value = .26; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 20; lim.knee.value = 3; lim.attack.value = .003; lim.release.value = .24; /* slow enough not to follow the bass wave by wave, which is what makes it crackle */ const soft = ac.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x), k = .72; cv[i] = Math.sign(x) * (a < k ? a : k + (.97 - k) * Math.tanh((a - k) / (.97 - k))); } soft.curve = cv; soft.oversample = '4x'; const half = ac.createGain(); half.gain.value = .5;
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
function tone(f, d = .1, type = 'square', vol = .3, { to, at = 0, bus, atk = .004 } = {}) {
  if (!ac) return; if (!bus) vol *= lvl; const t = clk() + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + d + .03);
}
function noise(d = .2, vol = .3, f = 1200, { type = 'lowpass', to, at = 0, bus, q = 1, atk = .004 } = {}) {
  if (!ac) return; if (!bus) vol *= lvl; const t = clk() + at, s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  s.connect(b); b.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random() * .5); s.stop(t + d + .03);
}
// Gunfire has its own path: a fast limiter straight to the output, so it stays loud and rough without clipping.
// The takes are made one at a time in quiet moments after the first click; loadGuns() finishes whatever is still missing.
let kit = null; const takes = {}, WANT = [['shot', 7], ['ping', 8], ['thud', 3], ['tail', 1], ['hull', 1], ['cannon', 2], ['blast', 4], ['quake', 2]];
// Every take is brought to the same loudness, judged by its loudest twentieth of a second.
const LEVEL = { shot: .5, thud: .5, ping: .42, tail: .3, hull: .46, cannon: .6, blast: .56, quake: .62 }, even = (L, sr, to) => { const n = sr * .05 | 0; let top = 1e-6, pk = 1e-6; for (const d of L) { let e = 0; for (let i = 0; i < d.length; i++) { e += d[i] * d[i]; if (i >= n) e -= d[i - n] ** 2; if (e > top) top = e; if (Math.abs(d[i]) > pk) pk = Math.abs(d[i]); } } const k = Math.min(to / Math.sqrt(top / n), 1 / pk); for (const d of L) for (let i = 0; i < d.length; i++) d[i] *= k; };
function makeTake() {
  const j = WANT.find(([n, c]) => (takes[n] || (takes[n] = [])).length < c); if (!j) return false; const [n] = j, sr = n === 'shot' || n === 'ping' ? ac.sampleRate : 24000, c = n === 'ping' ? Guns.ping(sr, takes.ping.length > 5) : Guns[n](sr), L = Array.isArray(c) ? c : [c]; even(L, sr, LEVEL[n]); const b = ac.createBuffer(L.length, L[0].length, sr); L.forEach((d, i) => b.copyToChannel(d, i)); takes[n].push(b); return true;
}
const warmGuns = () => { const go = () => { if (makeTake()) setTimeout(next, 220); }, next = () => window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : go(); setTimeout(next, 2500); };
export function loadGuns() {
  if (kit || !ac) return kit; while (makeTake());
  const lim = ac.createDynamicsCompressor(), out = ac.createGain(), inp = ac.createGain(); lim.threshold.value = -9; lim.ratio.value = 14; lim.knee.value = 4; lim.attack.value = .001; lim.release.value = .07; out.gain.value = .8; inp.connect(lim); lim.connect(out); out.connect(effectsOut);
  // The low end has its own path: rumble no speaker can play is cut, then a slow leveller keeps a pile-up of explosions as deep as one.
  const low = ac.createGain(), hp = ac.createBiquadFilter(), lev = ac.createDynamicsCompressor(), lp = ac.createBiquadFilter(), lo = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 36; hp.Q.value = .8; lp.type = 'lowpass'; lp.frequency.value = 1400; lev.threshold.value = -14; lev.knee.value = 8; lev.ratio.value = 10; lev.attack.value = .012; lev.release.value = .32; lo.gain.value = .62; [low, hp, lev, lp, lo, effectsOut].reduce((a, b) => (a.connect(b), b));
  // Keep even the gun reverb on the effects slider.
  const room = ac.createConvolver(), wet = ac.createGain();
  room.buffer = verb.buffer;
  wet.gain.value = .17;
  room.connect(wet); wet.connect(effectsOut);
  return kit = { inp, low, room, ...takes };
}
let deep = []; // the long rumbles still sounding: a new one takes over from the old
function clip(name, vol = 1, { rate = 1, vary = .06, pan = 0, at = 0, cut = 0, wet = 0, low = false } = {}) {
  if (!ac || !loadGuns()) return; const L = kit[name], s = ac.createBufferSource(), g = ac.createGain(), t = clk() + at; s.buffer = L[Math.floor(Math.random() * L.length)]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol * lvl; let n = s;
  if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n.connect(f); n = f; } if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; } n.connect(g); g.connect(low ? kit.low : kit.inp); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(kit.room); } s.start(t); if (name === 'quake') { deep = deep.filter(q => q.ac === ac); for (const q of deep) q.g.gain.setTargetAtTime(q.v * .12, t, .05); deep = [...deep.slice(-3), { g, v: vol * lvl, ac }]; }
}
// The electric motor behind the barrels: a snarl that climbs with their speed. set(speed 0..1, firing)
export function gunMotor() {
  if (!ac || !loadGuns()) return null; const g = ac.createGain(), sh = ac.createWaveShaper(), bp = ac.createBiquadFilter(), am = ac.createGain(), O = [['sawtooth', 1], ['square', 1.007], ['sawtooth', 2.99]].map(([ty, k], i) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = ty; v.gain.value = [.5, .3, .22][i]; o.connect(v); v.connect(am); o.start(); return [o, k]; }), lfo = ac.createOscillator(), lg = ac.createGain();
  lfo.type = 'square'; lg.gain.value = .35; am.gain.value = .6; lfo.connect(lg); lg.connect(am.gain); lfo.start(); sh.curve = Guns.crush; bp.type = 'bandpass'; bp.Q.value = .7; g.gain.value = 0; am.connect(sh); sh.connect(bp); bp.connect(g); g.connect(kit.inp); let off = false;
  return { set(v, hot) { const t = ac.currentTime, f = 34 + v * 128; for (const [o, k] of O) o.frequency.setTargetAtTime(f * k, t, .03); lfo.frequency.setTargetAtTime(6 + v * 28, t, .03); bp.frequency.setTargetAtTime(380 + v * 1700, t, .04); g.gain.setTargetAtTime(v < .02 ? 0 : v * (hot ? .2 : .11), t, .04); }, stop() { if (off) return; off = true; g.gain.setTargetAtTime(0, ac.currentTime, .05); setTimeout(() => { for (const [o] of O) o.stop(); lfo.stop(); g.disconnect(); }, 400); } };
}
export const blip = p => tone(p * (1 + Math.random() * .16), .055, 'triangle', .22);
export const sfx = {
  tick: () => tone(900, .04, 'square', .12),
  go: () => { tone(440, .1); tone(660, .1, 'square', .3, { at: .09 }); tone(880, .22, 'square', .3, { at: .18 }); },
  whoosh: () => noise(.35, .4, 400, { type: 'bandpass', to: 3500, atk: .1 }),
  slam: () => { tone(120, .5, 'sawtooth', .5, { to: 35 }); noise(.35, .5, 1800, { to: 100 }); tone(220, .6, 'sawtooth', .18); tone(277, .6, 'sawtooth', .18); tone(330, .6, 'sawtooth', .18); },
  table: () => { tone(105, .32, 'sine', .95, { to: 42 }); tone(210, .12, 'triangle', .4, { to: 90 }); noise(.09, .8, 700, { to: 160 }); noise(.03, .4, 3200); for (let i = 0; i < 4; i++) tone(2100 + Math.random() * 1900, .16, 'sine', .035, { at: .03 + i * .035 }); },
  good: () => { tone(660, .08); tone(990, .16, 'square', .3, { at: .07 }); },
  bad: () => { tone(200, .28, 'sawtooth', .3, { to: 90 }); },
  stepper: () => { const L = [196, 247, 294, 233, 330, 262]; for (let i = 0; i < 5; i++) tone(L[Math.floor(Math.random() * 6)], .09, 'sawtooth', .025, { at: i * .1 }); noise(.5, .02, 2600, { type: 'bandpass', q: 2 }); },
  quack: () => { for (let i = 0; i < 2; i++) { tone(620, .13, 'sawtooth', .3, { to: 330, at: i * .16 }); noise(.1, .22, 1500, { type: 'bandpass', q: 5, to: 800, at: i * .16 }); } },
  coin: () => { tone(988, .06, 'square', .2); tone(1319, .25, 'square', .2, { at: .06 }); },
  cash: () => { for (let i = 0; i < 5; i++) tone(1200 + i * 220, .1, 'triangle', .22, { at: i * .045 }); },
  hit: () => noise(.09, .35, 900, { to: 200 }),
  fire: () => { noise(.3, .3, 600, { to: 2500 }); tone(300, .2, 'sawtooth', .12, { to: 90 }); },
  ice: () => { for (let i = 0; i < 4; i++) tone(1500 + Math.random() * 1500, .2, 'sine', .14, { at: i * .03 }); },
  zap: () => tone(1400, .12, 'sawtooth', .12, { to: 180 }),
  dash: () => noise(.22, .3, 3000, { type: 'bandpass', to: 500 }),
  boom: () => { noise(1.1, .8, 900, { to: 50 }); tone(90, .8, 'sine', .7, { to: 28 }); },
  death: () => { [220, 208, 196, 147].forEach((f, i) => tone(f, .6, 'sawtooth', .28, { at: i * .28 })); },
  drop: () => { tone(1760, .5, 'sine', .3); tone(2217, .5, 'sine', .22, { at: .06 }); tone(2637, .8, 'sine', .22, { at: .12 }); },
  node: () => { [392, 523, 659, 988].forEach((f, i) => tone(f, .7, 'sine', .22, { at: i * .05 })); tone(98, .6, 'triangle', .4, { to: 65 }); noise(.5, .1, 6000, { type: 'highpass', at: .1 }); },
  magic: () => { for (let i = 0; i < 12; i++) tone(520 * Math.pow(2, i / 6), .3, 'sine', .13, { at: i * .045 }); noise(.8, .13, 1200, { type: 'bandpass', to: 7000, atk: .3 }); },
  inflate: () => { tone(110, .9, 'sawtooth', .13, { to: 430 }); tone(114, .9, 'triangle', .3, { to: 440 }); tone(700, .16, 'sine', .4, { at: .9, to: 1100 }); },
  steam: () => noise(1.1, .4, 5000, { type: 'highpass', atk: .1 }),
  breathIn: () => noise(.3, .2, 900, { type: 'bandpass', to: 2600, atk: .12 }),
  breathOut: (n = 1) => { noise(.5, .42, 1500, { type: 'bandpass', to: 420, atk: .05 }); tone(92 + n * 26, .46, 'triangle', .2, { to: 130 + n * 44 }); },
  squeak: (at = 0) => { const f = 900 + Math.random() * 500; tone(f, .085, 'sawtooth', .07, { to: f * 1.45, at }); tone(f * 1.5, .06, 'triangle', .08, { to: f * 1.1, at: at + .02 }); },
  plug: () => { tone(300, .07, 'sine', .6, { to: 900 }); noise(.03, .4, 3000, { at: .05 }); },
  bark: () => { tone(420, .1, 'sawtooth', .35, { to: 190 }); noise(.08, .25, 1400); tone(400, .12, 'sawtooth', .35, { to: 170, at: .19 }); },
  pour: () => noise(.13, .12, 1600, { type: 'bandpass', q: 3 }),
  kibble: () => noise(.04, .22, 2600, { type: 'bandpass', q: 4 }),
  ring: () => { for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) tone(j % 2 ? 880 : 1100, .07, 'sine', .25, { at: i * .7 + j * .06 }); },
  hang: () => { tone(480, .18, 'sine', .3); tone(360, .3, 'sine', .3, { at: .2 }); },
  crack: () => { noise(.035, .9, 5200, { type: 'highpass' }); tone(1700, .05, 'square', .2, { to: 500 }); noise(1.1, .34, 7000, { type: 'highpass', at: .05 }); },
  clink: () => { for (const [f, d, v] of [[2300, .7, .3], [3150, .8, .2], [4870, .5, .1], [1480, .4, .16]]) tone(f, d, 'sine', v); noise(.03, .5, 5000, { type: 'highpass' }); tone(190, .09, 'sine', .4, { to: 90 }); },
  gulp: () => { tone(150, .1, 'sine', .55, { to: 330 }); tone(420, .05, 'sine', .16, { at: .07, to: 210 }); },
  chop: () => { noise(.06, .5, 2400, { to: 500 }); tone(180, .05, 'square', .15); },
  sizzle: () => noise(.2, .1, 6000, { type: 'highpass' }),
  key: () => noise(.025, .22, 3500, { type: 'bandpass' }),
  splash: () => { noise(.5, .4, 2200, { to: 400 }); for (let i = 0; i < 5; i++) tone(300 + Math.random() * 500, .08, 'sine', .14, { at: .05 + i * .05, to: 1100 }); },
  thunk: () => { noise(.05, .6, 700); tone(150, .1, 'sine', .5, { to: 70 }); },
  dart: () => { noise(.16, .55, 5200, { type: 'bandpass', to: 900, q: .9, atk: .02 }); tone(1500, .1, 'sawtooth', .05, { to: 300 }); },
  dartHit: () => { tone(125, .2, 'sine', 1, { to: 44 }); noise(.045, 1, 1500, { to: 300 }); noise(.012, .7, 6000, { type: 'highpass' }); for (let i = 0; i < 5; i++) tone(340 - i * 12, .045, 'triangle', .14 * (1 - i / 5), { at: .02 + i * .035 }); },
  bull: () => { // a gong, a siren going up, and a jackpot
    tone(98, 1.6, 'sine', .9, { to: 62 }); for (const [f, v] of [[196, .22], [523, .14], [741, .1], [1187, .07]]) tone(f, 1.7, 'triangle', v); noise(.3, .6, 2600, { to: 200 }); tone(420, .5, 'sawtooth', .16, { to: 1680, at: .06 }); tone(424, .5, 'square', .06, { to: 1690, at: .06 });
    [1047, 1319, 1568, 2093, 1568, 2093, 2637, 3136].forEach((f, i) => { tone(f, .22, 'square', .11, { at: .5 + i * .065 }); tone(f * 2, .3, 'sine', .07, { at: .5 + i * .065 }); }); noise(1.4, .3, 1400, { type: 'bandpass', q: .6, atk: .25, at: .3 });
  },
  ton80: () => { // air horns over a stamping crowd
    const horn = (at, d) => { for (const [f, v] of [[466, .13], [470, .13], [587, .1], [699, .1], [233, .16]]) { tone(f * .94, .06, 'sawtooth', v, { at, to: f }); tone(f, d, 'sawtooth', v, { at: at + .05, atk: .01, to: f * .985 }); } noise(d, .1, 1500, { type: 'bandpass', q: 1.4, at }); };
    horn(0, .17); horn(.24, .17); horn(.48, .17); horn(.78, 1.05); tone(70, 1.1, 'sine', 1, { to: 34 }); for (let i = 0; i < 9; i++) { tone(110, .16, 'sine', .8, { to: 48, at: .8 + i * .2 }); noise(.05, .4, 900, { at: .8 + i * .2 }); }
    noise(3, .5, 1200, { type: 'bandpass', q: .5, atk: .5 }); noise(2.6, .2, 2600, { type: 'bandpass', q: .8, atk: .8, at: .2 }); for (let i = 0; i < 12; i++) tone(480 + Math.random() * 600, .34, 'triangle', .06, { at: .2 + Math.random() * 1.8, to: 950 }); [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, .5, 'square', .12, { at: 1.85 + i * .09 }); });
  },
  chalk: () => { for (let i = 0; i < 4; i++) noise(.055, .2, 4200, { type: 'bandpass', q: 3, at: i * .085 }); },
  cheer: () => { noise(1.7, .35, 1300, { type: 'bandpass', q: .6, atk: .3 }); for (let i = 0; i < 6; i++) tone(500 + Math.random() * 500, .3, 'triangle', .06, { at: Math.random() * .8, to: 900 }); },
  horn: () => { tone(370, .35, 'sawtooth', .16); tone(466, .35, 'sawtooth', .16); },
  engine: () => { tone(70, 1.4, 'sawtooth', .3, { to: 190 }); noise(1.2, .2, 300, { to: 900 }); },
  jet: () => { noise(3.4, .55, 300, { type: 'bandpass', to: 2600, q: .7, atk: 1.2 }); tone(140, 3, 'sawtooth', .08, { to: 520 }); },
  gat: (at = 0) => { clip('shot', 1.35 + Math.random() * .15, { vary: .06, at }); if (beat++ % 2 === 0) clip('thud', 1.25, { vary: .05, at, low: true }); }, // every other round hits you in the chest
  gatTail: () => clip('tail', .9, { vary: .04, wet: .5 }),
  ping: (pan = 0) => clip('ping', .8 + Math.random() * .3, { vary: .13, pan, wet: .12 }),
  blast: (size = 1, pan = 0) => { clip('blast', Math.min(1.5, 1.05 * size), { rate: 1.16 - size * .2, pan: pan * .7, wet: .45 }); clip('ping', .45 * size, { rate: .4, pan, vary: .1 }); clip('thud', 1.9 * Math.min(1.4, size), { rate: .78 - size * .12, low: true }); if (size > 1.2) clip('blast', .5, { rate: .72, pan: -pan * .5, at: .19, cut: 900, wet: .7 }); },
  cannon: () => { clip('cannon', 1.25, { vary: .04, wet: .4 }); clip('thud', 2.6, { rate: .62, low: true }); clip('thud', 1.3, { rate: .5, at: .11, low: true }); clip('blast', .5, { rate: .62, cut: 700, wet: .8, at: .05 }); },
  quake: (v = 1, pan = 0, at = 0) => clip('quake', 2.6 * v, { rate: 1, pan: pan * .3, at, low: true }),
  bigBlast: (k = 1, pan = 0, d = 20) => { const v = Math.max(.55, Math.min(1.25, 26 / (d + 10))) * Math.min(1.25, .55 + k * .5); clip('blast', 1.45 * v, { rate: 1.02 - k * .14, pan: pan * .6, wet: .5 }); clip('ping', .5 * v, { rate: .4, pan, vary: .1 }); clip('quake', 2.8 * v, { rate: 1.12 - k * .12, low: true, at: .035 }); clip('thud', 2.6 * v, { rate: .6, low: true, at: .03 }); clip('blast', .75 * v, { rate: .6, pan: -pan * .5, at: .16, cut: 800, wet: .8 }); }, // a crack, a fireball, and the ground moving
  crumble: (pan = 0) => { clip('blast', .7, { rate: .9, pan, cut: 1300, wet: .4 }); clip('thud', 1.8, { rate: .7, low: true }); for (let i = 0; i < 9; i++) { const at = .04 + Math.random() * .7; noise(.05 + Math.random() * .08, .5, 500 + Math.random() * 1800, { type: 'bandpass', q: 1.6, at }); tone(130 + Math.random() * 260, .07, 'triangle', .4, { at, to: 70 }); } },
  crash: () => { clip('blast', 1.1, { rate: 1, wet: .5 }); clip('thud', 2.6, { rate: .6, low: true }); clip('thud', 1.4, { rate: .8, at: .16, low: true }); for (let i = 0; i < 16; i++) { const at = Math.random() * 1.1; noise(.06, .9, 700 + Math.random() * 3200, { type: 'bandpass', q: 2, at }); tone(1800 + Math.random() * 2600, .18, 'sine', .09, { at }); } },
  mech: () => { clip('thud', 2.2, { rate: .5, low: true }); clip('hull', .5, { rate: .6, wet: .6 }); tone(52, 1.5, 'sawtooth', .5, { to: 88, atk: .12 }); tone(53.4, 1.5, 'square', .25, { to: 90, atk: .12 }); noise(1.4, .3, 380, { type: 'bandpass', q: 3, to: 1300, atk: .2 }); clip('thud', 1.6, { rate: .6, at: 1.4, low: true }); },
  charge: () => { tone(70, 2.8, 'sawtooth', .25, { to: 620, atk: .4 }); tone(141, 2.8, 'sine', .4, { to: 1250, atk: .4 }); noise(2.8, .2, 500, { type: 'bandpass', q: 3, to: 5200, atk: 1.6 }); },
  beam: () => { noise(.8, .8, 1900, { type: 'bandpass', q: .6, to: 500 }); tone(110, .8, 'sawtooth', .5, { to: 44 }); tone(1500, .7, 'square', .1, { to: 240 }); clip('thud', 2.2, { rate: .6, low: true }); },
  dirt: (pan = 0) => { clip('blast', .5, { rate: 1.5, pan, cut: 2200, wet: .3 }); noise(.5, .16, 2400, { type: 'bandpass', to: 700, at: .05 }); },
  rip: () => { for (let i = 0; i < 7; i++) noise(.035, .3, 1500 + i * 420, { type: 'bandpass', q: 1.4, at: i * .02 }); tone(520, .16, 'triangle', .3, { to: 130 }); },
  clamp: () => { noise(.03, .5, 2600); tone(210, .11, 'triangle', .5, { to: 90 }); tone(1240, .16, 'sine', .1, { at: .02 }); noise(.16, .12, 5200, { type: 'highpass', at: .04 }); },
  power: () => { tone(90, 1.1, 'sawtooth', .16, { to: 520 }); tone(180, 1.1, 'sine', .3, { to: 1040 }); for (const [i, f] of [523, 784, 1047].entries()) tone(f, .5, 'sine', .2, { at: .85 + i * .07 }); },
  star: () => { tone(2637, .5, 'sine', .3); tone(3951, .9, 'sine', .2, { at: .08 }); },
  farBlast: (pan = 0) => clip('blast', .62, { rate: .8, pan: pan * .8, cut: 1500, wet: .8 }),
  hull: () => { clip('hull', 1.2); clip('blast', 1, { rate: 1.05, wet: .4 }); },
  spin: () => { tone(120, 1.1, 'sawtooth', .1, { to: 620 }); noise(1.1, .14, 700, { type: 'bandpass', q: 3, to: 3200, atk: .3 }); },
  gunUp: () => { tone(70, 1.3, 'sawtooth', .16, { to: 150 }); noise(1.3, .16, 500, { type: 'bandpass', q: 2, to: 1200 }); for (let i = 0; i < 6; i++) noise(.03, .22, 2600, { type: 'bandpass', q: 4, at: i * .2 }); },
  lock: () => { for (let i = 0; i < 4; i++) tone(1180, .06, 'square', .1, { at: i * .12 }); },
  beep: () => tone(1560, .045, 'square', .08),
  rocket: () => { noise(1, .4, 500, { type: 'bandpass', to: 2400, q: .8, atk: .04 }); tone(300, .5, 'sawtooth', .07, { to: 90 }); },
  alarm: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 820, .28, 'square', .14, { at: i * .3 }); },
  buzz: () => { for (let i = 0; i < 40; i++) noise(.03, .05, 260 + (i % 3) * 40, { type: 'bandpass', q: 9, at: i * .05 }); },
  fall: () => tone(1500, 1.15, 'sine', .22, { to: 190 }),
  bonk: () => { tone(520, .1, 'triangle', .5, { to: 180 }); noise(.05, .4, 900); },
  // a round into a padded flight suit, and a sleeve coming away
  thwack: (pan = 0) => { if (ac && loadGuns()) clip('thud', .75, { rate: 1.5, vary: .22, pan }); tone(150 + Math.random() * 40, .11, 'sine', .55, { to: 52 }); noise(.05, .5, 1500 + Math.random() * 900, { to: 260, atk: .001 }); },
  tear: (pan = 0) => { if (ac && loadGuns()) clip('thud', 1, { rate: .85, pan }); noise(.16, .5, 2600, { type: 'bandpass', q: 1.4, to: 700, atk: .002 }); noise(.1, .4, 800, { to: 160, at: .05 }); tone(95, .22, 'sine', .6, { to: 38 }); },
  breakup: (pan = 0) => {
    clip('thud', 1.1, { rate: .78, pan, low: true });
    clip('tail', .55, { rate: 1.28, pan, cut: 3500, at: .045 });
    noise(.22, .5, 2300, { type: 'bandpass', to: 380, q: .8, atk: .002 });
    noise(.44, .24, 4900, { type: 'highpass', to: 1200, atk: .04, at: .025 });
  },
  drum: () => { for (let i = 0; i < 2; i++) { tone(92, .4, 'sine', .8, { to: 46, at: i * .17 }); noise(.05, .3, 400, { at: i * .17 }); } },
  fanfare: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(f, .3, 'square', .2, { at: i * .12 }); tone(f / 2, .3, 'sawtooth', .13, { at: i * .12 }); }); },
  choir: () => { [261, 329, 392, 523, 659].forEach(f => { tone(f, 2.8, 'sawtooth', .05, { atk: .6 }); tone(f * 1.005, 2.8, 'triangle', .11, { atk: .6 }); }); },
  bell: () => { for (let i = 0; i < 3; i++) { tone(1300, .8, 'sine', .3, { at: i * .28 }); tone(2590, .5, 'sine', .14, { at: i * .28 }); } },
};
// Measured levels: how far each sound is turned up or down so that all of its kind come out equally loud.
let beat = 0; const LV = { crumble: .34, crash: .34, mech: .4, charge: .8, beam: .5, tick: 1.7, key: 2.5, chalk: 2, beep: 3, lock: 2.3, hit: 7.6, pour: 5.5, kibble: 4.4, sizzle: 1.2, chop: 2.6, squeak: 2.7, zap: 3.4, thunk: 1.3, gulp: .93, dart: 1, breathIn: 2, breathOut: .98, plug: 1.1, bonk: 1.7, clamp: 1.7, rip: 2.5, dash: 2.2, whoosh: 2.4, splash: 1.5, steam: .45, stepper: 4.8, buzz: 16, go: .89, good: 1, coin: 1, cash: .98, ice: .83, magic: .94, bad: 1.9, ring: 1.2, hang: 1.2, quack: 1.6, bark: 1.8, horn: 2.3, fire: 3.5, inflate: .88, rocket: 2.8, alarm: 2.1, spin: 2.8, gunUp: 1.8, fall: .58, jet: 1.8, engine: 1.2, crack: .69, clink: .44, drop: .51, node: .65, star: .48, bell: .47, choir: .95, cheer: 1.4, fanfare: 1.6, power: 1.1, death: 1.5, slam: 1.5, table: .78, dartHit: .71, drum: .61, boom: 1.1, bull: .6, ton80: .66, hull: .2, blast: .25, cannon: .28, farBlast: .29, dirt: .34, gat: .30, ping: .28, gatTail: .28, thwack: .56, tear: .73, breakup: .86 };
const DUCK = { slam: .5, boom: .9, blast: .7, farBlast: .4, hull: .6, cannon: .45, beam: .6, mech: .5, crumble: .4, gat: .1, breakup: .24, bull: 1.6, ton80: 1.8, fanfare: 1, alarm: 1, crash: 1 }; // the music steps back for these
for (const k of Object.keys(sfx)) {
  const f = sfx[k];
  sfx[k] = (...a) => {
    const was = lvl;
    lvl = LV[k] ?? 1;
    if (DUCK[k] && duckBus && levels.effects) {
      const t = ac.currentTime, g = duckBus.gain;
      // Repeated rounds leave the groove audible. Bigger one-shots get more space.
      g.cancelScheduledValues(t);
      g.setTargetAtTime(k === 'gat' ? .82 : .57, t, .024);
      g.setTargetAtTime(1, t + DUCK[k], .18);
    }
    try { return f(...a); } finally { lvl = was; }
  };
}
// The tank's diesel: chugs at rest, digs in when it moves. set(speed 0..1)
export function tankMotor() {
  if (!ac) return null; const g = ac.createGain(), lp = ac.createBiquadFilter(), am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), O = [['sawtooth', 1, .5], ['square', .5, .4], ['sawtooth', 2.02, .2]].map(([ty, k, v]) => { const o = ac.createOscillator(), q = ac.createGain(); o.type = ty; o.frequency.value = 40 * k; q.gain.value = v; o.connect(q); q.connect(am); o.start(); return [o, k]; }), n = ac.createBufferSource(), ng = ac.createGain();
  n.buffer = noiseBuf; n.loop = true; ng.gain.value = .35; n.connect(ng); ng.connect(am); n.start(); lfo.type = 'triangle'; lfo.frequency.value = 9; lg.gain.value = .4; am.gain.value = .6; lfo.connect(lg); lg.connect(am.gain); lfo.start(); lp.type = 'lowpass'; lp.frequency.value = 240; g.gain.value = 0; am.connect(lp); lp.connect(g); g.connect(sfxBus); let off = false;
  return { set(v) { const t = ac.currentTime; for (const [o, k] of O) o.frequency.setTargetAtTime((38 + v * 44) * k, t, .12); lfo.frequency.setTargetAtTime(9 + v * 13, t, .12); lp.frequency.setTargetAtTime(220 + v * 520, t, .1); g.gain.setTargetAtTime(.2 + v * .16, t, .1); }, stop() { if (off) return; off = true; g.gain.setTargetAtTime(0, ac.currentTime, .15); setTimeout(() => { for (const [o] of O) o.stop(); n.stop(); lfo.stop(); g.disconnect(); }, 900); } };
}
// The bedside clock: four piercing beeps, a breath, repeat, with the plastic case rattling on the desk. Returns stop().
export function clockAlarm() {
  if (!ac) return () => { }; const g = ac.createGain(), bp = ac.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 2900; bp.gain.value = 9; bp.Q.value = 1.4; g.connect(bp); bp.connect(sfxBus); let n = 0;
  const burst = () => { if (!audioOn()) return; const v = Math.min(1, .62 + n++ * .13); for (let i = 0; i < 4; i++) { const at = i * .125; tone(2048, .075, 'square', .13 * v, { at, bus: g, atk: .002 }); tone(4096, .07, 'sine', .1 * v, { at, bus: g, atk: .002 }); tone(1024, .075, 'square', .05 * v, { at, bus: g }); for (let k = 0; k < 3; k++) noise(.014, .3 * v, 420, { type: 'bandpass', q: 5, at: at + k * .025, bus: g }); } };
  burst(); const id = setInterval(burst, 820); let done = false;
  return () => { if (done) return; done = true; clearInterval(id); g.gain.setValueAtTime(0, ac.currentTime); setTimeout(() => bp.disconnect(), 200); };
}
// Running liquid: hiss for the stream, chirping bubbles where it lands. set(flow 0..1, fill 0..1)
export function liquidLoop(fizz = 0) {
  if (!ac) return { set() { }, stop() { } }; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = 'bandpass'; b.Q.value = .8; b.frequency.value = 900; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(sfxBus); s.start(); let nx = 0;
  return {
    set(v, fill = .5) { const t = ac.currentTime; g.gain.setTargetAtTime(v * .16, t, .04); b.frequency.setTargetAtTime(600 + fill * 1500, t, .1); if (v > .1 && t > nx) { nx = t + .025 + Math.random() * .07; const f = (260 + fill * 620) * (.7 + Math.random() * .8); tone(f, .05 + Math.random() * .05, 'sine', .15 * v, { to: f * 1.9 }); } if (fizz && v > .1 && Math.random() < .5) noise(.02, .05 * fizz, 8000, { type: 'highpass' }); },
    stop() { g.gain.setTargetAtTime(0, ac.currentTime, .05); setTimeout(() => { try { s.stop(); } catch { } g.disconnect(); }, 400); },
  };
}

// ---------- music ----------
const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }, mf = m => 440 * Math.pow(2, (m - 69) / 12);
const hz = s => mf(N[s.slice(0, -1)] + (+s.slice(-1) + 1) * 12);
const seq = s => s.trim().split(/\s+/).map(x => x === '.' ? null : hz(x));
const QL = { '': [0, 4, 7, 12], m: [0, 3, 7, 12], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], dim: [0, 3, 6, 9] };
const chord = s => { const m = s.match(/^([A-G]#?)(.*)$/); return QL[m[2]].map(k => { let n = 48 + N[m[1]] + k; while (n > 65) n -= 12; while (n < 52) n += 12; return n; }).sort((a, b) => a - b); };
const T = (bpm, bass, lead, ch, k, s, h, o = {}) => ({ bpm, bass: seq(bass), lead: seq(lead), ch: ch.split(' ').map(chord), k, s, h, bw: 'triangle', lw: 'square', lv: .1, bv: .38, pad: .05, pw: 'sawtooth', arp: .05, aw: 'triangle', ap: [0, 1, 2, 3, 2, 1], as: 2, perc: '', sw: 0, ...o });
const TRACKS = {
  space: T(70, 'C2 . . . . . . . A1 . . . . . . . F1 . . . . . . . G1 . . . . . . .', 'E4 . G4 . B4 . G4 . C4 . E4 . A4 . E4 . F4 . A4 . C5 . A4 . D4 . G4 . B4 . D5 .', 'Cmaj7 Am7 Fmaj7 G7', '', '', '', { lw: 'sine', lv: .2, ld: .9, pad: .085, arp: .045, aw: 'sine', ap: [0, 2, 1, 3], as: 1, wash: 1 }),
  chill: T(84, 'D2 . . D2 . . A1 . G1 . . G1 . . B1 . C2 . . C2 . . G1 . F1 . . F1 . A1 . .', 'F4 . A4 . C5 . . . B4 . G4 . . . D4 . E4 . G4 . B4 . . . A4 . . C5 . . . .', 'Dm7 G7 Cmaj7 Fmaj7', 'x.....x.x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', { lw: 'triangle', lv: .18, ld: .4, pad: .055, arp: .04, aw: 'sine', perc: '..x...x...x..x..', sw: .16 }),
  boss: T(152, 'D2 D2 . D2 D2 . D2 F2 D2 D2 . D2 G2 . F2 . C2 C2 . C2 C2 . C2 D#2 A#1 A#1 . A#1 A1 . A1 .', 'D4 . . F4 . . A4 . G#4 . A4 . F4 . . . C4 . . D#4 . . G4 . F4 . D4 . C#4 . . .', 'Dm Dm Cm A#', 'x.x...x.x.x...x.', '....x.......x..x', 'x.x.x.x.x.x.x.x.', { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .07, pad: .045, arp: .035, aw: 'sawtooth', ap: [0, 2, 3, 2], as: 1, perc: 'x..x..x.x..x..x.' }),
  trade: T(128, 'A1 . A1 . A1 . A1 . F1 . F1 . F1 . F1 . G1 . G1 . G1 . G1 . E1 . E1 . G#1 . G#1 .', 'A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 F5 C5 A4 C5 F5 C5 B4 D5 G5 D5 B4 D5 G5 D5 G#4 B4 E5 B4 G#4 B4 E5 B4', 'Am F G E', 'x...x...x...x...', '....x.......x...', '..x...x...x...x.', { bw: 'sawtooth', bv: .2, lv: .055, pad: .06, stab: '..x..x....x..x..', perc: 'x.xxx.xxx.xxx.xx' }),
  tuna: T(112, 'C2 . G2 . C2 . G2 . F2 . C2 . F2 . C2 . G1 . D2 . G1 . D2 . C2 . G2 . C2 . . .', 'E4 . G4 E4 C5 . G4 . A4 . F4 . C5 . A4 . B4 . G4 . D5 . B4 . C5 . G4 . E4 . . .', 'C F G C', 'x.......x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', { lw: 'triangle', lv: .2, pad: .035, pw: 'triangle', stab: '..x...x...x...x.', arp: .045, sw: .2, perc: '..xx..x...xx..x.' }),
  doom: T(66, 'C2 . . . . . . . C2 . . . . . . . C#2 . . . . . . . B1 . . . . . . .', 'C4 . . . D#4 . . . F#4 . . . F4 . . . C#4 . . . E4 . . . G4 . . . F#4 . . .', 'Cdim Cdim C#dim Bdim', 'x.........x.....', '', '', { bw: 'sawtooth', bv: .22, lw: 'sine', lv: .14, ld: .9, pad: .08, arp: .02, wash: 1 }),
  cook: T(138, 'A1 . E2 . A1 . E2 . D2 . A2 . D2 . A2 . E2 . B2 . E2 . B2 . A1 . E2 . G#1 . E2 .', 'A4 . . C5 B4 . A4 . F4 . . A4 G4 . F4 . E4 . G#4 . B4 . D5 . C5 . A4 . B4 . . .', 'Am Dm E Am', 'x...x...x...x...', '....x..x....x...', 'x.xxx.xxx.xxx.xx', { lw: 'square', lv: .08, pad: .03, stab: '..x...x...x...x.', arp: .04, perc: 'x..x..x.x..x..x.' }),
  code: T(96, 'E2 . . E2 . . E2 . C2 . . C2 . . C2 . D2 . . D2 . . D2 . B1 . . B1 . . B1 .', 'E4 B4 E5 . . B4 . G4 C4 G4 E5 . . G4 . . D4 A4 F#5 . . A4 . . B3 F#4 D5 . . F#4 . .', 'Em7 Cmaj7 D Bm7', 'x.....x...x.....', '....x.......x...', 'x...x...x...x...', { lw: 'triangle', lv: .16, ld: .3, pad: .06, arp: .035, aw: 'sine', as: 1, perc: '..x..x..x..x..x.' }),
  drive: T(118, 'A1 . A1 A1 . A1 . A1 F1 . F1 F1 . F1 . F1 C2 . C2 C2 . C2 . C2 G1 . G1 G1 . G1 . G1', 'A4 . . . E5 . D5 . C5 . . . A4 . . . G4 . . . E5 . D5 . B4 . . . D5 . . .', 'Am F C G', 'x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.', { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .08, ld: .5, pad: .07, arp: .05, aw: 'square', ap: [0, 1, 2, 3], as: 1, clap: 1 }),
  bar: T(104, 'E2 . . E2 G2 . A2 . E2 . . E2 D2 . B1 . A1 . . A1 C2 . D2 . E2 . B1 . E2 . . .', 'B4 . . D5 . . E5 . . . D5 . B4 . A4 . G4 . . A4 . . B4 . . . . . . . . .', 'Em7 Em7 Am7 Em7', 'x.....x.x.......', '....x.......x...', 'x.xxx.xxx.xxx.xx', { lw: 'sawtooth', lv: .06, pad: .035, pw: 'square', stab: '...x..x....x..x.', arp: .03, sw: .22, clap: 1 }),
  exec: T(92, 'G1 . . G1 . . G1 . D#2 . . D#2 . . D2 . C2 . . C2 . . C2 . D2 . . D2 . . F#1 .', 'G3 . A#3 . D4 . . . G4 . . . F4 . D#4 . C4 . D#4 . G4 . . . F#4 . . . D4 . . .', 'Gm D# Cm D', 'x.......x.x.....', '....x.......x...', '..x...x...x...x.', { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .08, ld: .35, pad: .065, arp: .035, aw: 'square', perc: 'x.xx.xx.x.xx.xx.', clap: 1 }),
  outro: T(124, 'F1 F1 . F1 . F1 F1 . G1 G1 . G1 . G1 G1 . A1 A1 . A1 . A1 A1 . C2 C2 . C2 . G1 G1 .', 'C5 . A4 . F4 . A4 C5 D5 . B4 . G4 . B4 D5 E5 . C5 . A4 . C5 E5 G5 . E5 . D5 . C5 .', 'F G Am C', 'x...x...x...x...', '....x.......x...', '..x...x...x...x.', { bw: 'sawtooth', bv: .2, lv: .09, pad: .07, arp: .05, as: 1, clap: 1, perc: 'x.xxx.xxx.xxx.xx' }),
};
// One musical voice: two detuned oscillators through a moving filter, panned, with reverb and echo sends.
function voice(f, d, type, vol, { at = 0, cut = 3000, cut2, q = .8, pan = 0, rv = 0, ec = 0, atk = .006, det = 0, out, hold = 0 } = {}) {
  const t = clk() + at, g = ac.createGain(), b = ac.createBiquadFilter(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(cut, t); if (cut2) b.frequency.exponentialRampToValueAtTime(cut2, t + d); if (p.pan) p.pan.value = pan;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); if (hold) g.gain.setValueAtTime(vol, t + hold); g.gain.exponentialRampToValueAtTime(.0006, t + d);
  for (const c of det ? [-det, det] : [0]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = c; o.connect(b); o.start(t); o.stop(t + d + .05); }
  b.connect(g); g.connect(p); p.connect(out || bus.mus); for (const [k, n] of [[rv, bus.verb], [ec, bus.echo]]) if (k) { const s = ac.createGain(); s.gain.value = k; p.connect(s); s.connect(n); }
}
const kick = (at, v = 1) => { tone(165, .2, 'sine', .85 * v, { to: 43, at, bus: bus.mus }); noise(.012, .3 * v, 3000, { at, bus: bus.mus }); const t = clk() + at, d = bus.duck.gain; d.cancelScheduledValues(t); d.setValueAtTime(.42, t); d.linearRampToValueAtTime(1, t + .2); };
const snare = (at, v = 1, clap) => { noise(.15, .32 * v, 1900, { type: 'highpass', at, bus: bus.mus }); noise(.2, .12 * v, 3200, { type: 'bandpass', at, bus: bus.verb }); tone(205, .09, 'triangle', .28 * v, { to: 140, at, bus: bus.mus }); if (clap) for (const k of [0, .011, .023]) noise(.05, .2 * v, 1500, { type: 'bandpass', q: 1.6, at: at + k, bus: bus.mus }); };
// Notes are queued AHEAD seconds early, so music keeps playing while a new scene is being built. Each track plays through its own
// bus and sends; changing track fades that bus out, which also silences whatever it still had queued.
const AHEAD = 6; let cur = null, stepI = 0, nextT = 0, bus = null, base = null; const clk = () => base === null ? ac.currentTime : base;
function drop() {
  if (!bus) return;
  const old = bus, t = ac.currentTime;
  bus = null;
  for (const g of old.all) {
    if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t);
    else {
      const gain = g.gain.value;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(gain, t);
    }
    g.gain.linearRampToValueAtTime(0, t + .25);
  }
  setTimeout(() => {
    old.all.forEach(g => g.disconnect());
    old.delay.disconnect();
  }, 400);
}
function openBus(track) {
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
  const t = ac.currentTime;
  for (const [out, gain] of [[mus, 1], [rv, 1], [echo, .46]]) {
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(gain, t + .105);
  }
  bus = { mus, verb: rv, echo: delay, delay, duck: mk(mus), all: [mus, rv, echo] };
}
export function music(name) {
  if (name === cur) return;
  cur = name; stepI = nextT = 0;
  drop();
  audioTick();
}
export function audioTick() {
  if (!ac || !cur || ac.state !== 'running') return;
  const t = TRACKS[cur], sp = 60 / t.bpm / 4, now = ac.currentTime; if (!bus || nextT <= now) { nextT = now + .04; if (!bus) openBus(t); }
  base = now;
  try { schedule(t, sp, now); } finally { base = null; }
}
function schedule(t, sp, now) {
  while (nextT < now + AHEAD) {
    const i = stepI, s = i % 32, b16 = i % 16, sec = Math.floor(i / 32) % 4, at = nextT - now + (i % 2 ? sp * t.sw : 0), hum = .84 + Math.random() * .3; // four passes: plain, arpeggio, full, breakdown into a fill
    const b = t.bass[i % t.bass.length], l = t.lead[i % t.lead.length], ch = t.ch[s >> 3], brk = sec === 3 && s < 16 && !t.wash;
    if (b) { voice(b, sp * 2.4, t.bw, t.bv * 1.05, { at, cut: 1100, cut2: 240, q: 2, out: bus.duck }); tone(b, sp * 2.2, 'sine', t.bv * .55, { at, bus: bus.mus }); }
    if (l) { const d = t.ld || .24, pan = Math.sin(i * .7) * .17; voice(l, d + .08, t.lw, t.lv * hum, { at, cut: 3100 + 350 * sec, cut2: 1200, det: t.ld ? 7 : 3, pan, rv: .22, ec: .3 }); if (sec === 2) voice(l / 2, d + .1, 'triangle', t.lv * .6, { at, cut: 2400, pan: -pan, rv: .2 }); if (sec === 2 && s % 4 === 0) voice(l * 2, d * 1.4, 'sine', t.lv * .3, { at, cut: 9000, pan: -.4, rv: .5, ec: .4 }); }
    if (s % 8 === 0) for (const [j, n] of ch.entries()) voice(mf(n), sp * 8.6, t.pw, t.pad * .5, { at, cut: 480 + sec * 160, cut2: 900 + sec * 420, det: 9, pan: (j - 1.5) * .51, rv: .5, atk: sp * 2.2, hold: sp * 6, out: bus.duck });
    if ((sec || t.wash) && i % t.as === 0 && t.arp) { const a = t.ap[Math.floor(i / t.as) % t.ap.length]; voice(mf(ch[a] + 12), .16, t.aw, t.arp * hum, { at, cut: 1500 + 1300 * Math.sin(i * .05) ** 2, pan: i % 4 < 2 ? .5 : -.5, rv: .25, ec: .45 }); }
    if (t.stab && t.stab[b16] === 'x' && sec !== 0) for (const n of ch) voice(mf(n + 12), .11, 'square', .02, { at, cut: 2600, cut2: 700, rv: .3, out: bus.duck });
    if (!brk) { if (t.k[b16] === 'x') kick(at); if (t.s[b16] === 'x') snare(at, 1, t.clap); if (t.h[b16] === 'x') noise(.035, (b16 % 4 ? .078 : .115) * hum, 8200, { type: 'highpass', at, bus: bus.mus }); if (sec > 0 && t.h && b16 % 4 === 2) noise(.16, .055, 9000, { type: 'highpass', at, bus: bus.mus }); }
    if (t.perc && t.perc[b16] === 'x' && sec !== 0) noise(.028, .06 * hum, 5200, { type: 'bandpass', q: 2.4, at, bus: bus.mus });
    if (sec === 3 && s >= 26 && t.s) snare(at, .3 + (s - 26) * .11); if (sec === 0 && s === 0 && i && t.k) noise(1.3, .1, 7000, { type: 'highpass', at, bus: bus.mus }); // fill, then a crash
    if (t.wash && s === 0) noise(sp * 26, .05, 500, { type: 'bandpass', to: 1800, q: .7, atk: sp * 12, at, bus: bus.verb });
    stepI++; nextT += sp;
  }
}
