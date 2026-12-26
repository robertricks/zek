// All sound is synthesised at runtime: no audio files.
let ac = null, master, musicBus, sfxBus, noiseBuf, muted = false;
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); master = ac.createGain(); master.gain.value = muted ? 0 : .8;
  const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = .3; musicBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = .55; sfxBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : .8; }
function tone(f, d = .1, type = 'square', vol = .3, { to, at = 0, bus, atk = .004 } = {}) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + d + .03);
}
function noise(d = .2, vol = .3, f = 1200, { type = 'lowpass', to, at = 0, bus, q = 1, atk = .004 } = {}) {
  if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  s.connect(b); b.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random() * .5); s.stop(t + d + .03);
}
export const blip = p => tone(p * (1 + Math.random() * .16), .055, 'triangle', .22);
export const sfx = {
  tick: () => tone(900, .04, 'square', .12),
  go: () => { tone(440, .1); tone(660, .1, 'square', .3, { at: .09 }); tone(880, .22, 'square', .3, { at: .18 }); },
  whoosh: () => noise(.35, .4, 400, { type: 'bandpass', to: 3500, atk: .1 }),
  slam: () => { tone(120, .5, 'sawtooth', .5, { to: 35 }); noise(.35, .5, 1800, { to: 100 }); tone(220, .6, 'sawtooth', .18); tone(277, .6, 'sawtooth', .18); tone(330, .6, 'sawtooth', .18); },
  good: () => { tone(660, .08); tone(990, .16, 'square', .3, { at: .07 }); },
  bad: () => { tone(200, .28, 'sawtooth', .3, { to: 90 }); },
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
  steam: () => noise(1.1, .4, 5000, { type: 'highpass', atk: .1 }),
  bark: () => { tone(420, .1, 'sawtooth', .35, { to: 190 }); noise(.08, .25, 1400); tone(400, .12, 'sawtooth', .35, { to: 170, at: .19 }); },
  pour: () => noise(.13, .12, 1600, { type: 'bandpass', q: 3 }),
  kibble: () => noise(.04, .22, 2600, { type: 'bandpass', q: 4 }),
  ring: () => { for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) tone(j % 2 ? 880 : 1100, .07, 'sine', .25, { at: i * .7 + j * .06 }); },
  hang: () => { tone(480, .18, 'sine', .3); tone(360, .3, 'sine', .3, { at: .2 }); },
  crack: () => { noise(.05, .7, 5000, { type: 'highpass' }); noise(.7, .4, 7000, { type: 'highpass', at: .05 }); },
  clink: () => { tone(2300, .4, 'sine', .3); tone(3150, .5, 'sine', .22); noise(.04, .4, 5000, { type: 'highpass' }); },
  gulp: () => tone(180, .11, 'sine', .4, { to: 320 }),
  chop: () => { noise(.06, .5, 2400, { to: 500 }); tone(180, .05, 'square', .15); },
  sizzle: () => noise(.2, .1, 6000, { type: 'highpass' }),
  key: () => noise(.025, .22, 3500, { type: 'bandpass' }),
  splash: () => { noise(.5, .4, 2200, { to: 400 }); },
  thunk: () => { noise(.05, .6, 700); tone(150, .1, 'sine', .5, { to: 70 }); },
  cheer: () => { noise(1.7, .35, 1300, { type: 'bandpass', q: .6, atk: .3 }); for (let i = 0; i < 6; i++) tone(500 + Math.random() * 500, .3, 'triangle', .06, { at: Math.random() * .8, to: 900 }); },
  horn: () => { tone(370, .35, 'sawtooth', .16); tone(466, .35, 'sawtooth', .16); },
  engine: () => { tone(70, 1.4, 'sawtooth', .3, { to: 190 }); noise(1.2, .2, 300, { to: 900 }); },
  jet: () => { noise(3.4, .55, 300, { type: 'bandpass', to: 2600, q: .7, atk: 1.2 }); tone(140, 3, 'sawtooth', .08, { to: 520 }); },
  alarm: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 820, .28, 'square', .14, { at: i * .3 }); },
  fanfare: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(f, .3, 'square', .2, { at: i * .12 }); tone(f / 2, .3, 'sawtooth', .13, { at: i * .12 }); }); },
  choir: () => { [261, 329, 392, 523, 659].forEach(f => { tone(f, 2.8, 'sawtooth', .05, { atk: .6 }); tone(f * 1.005, 2.8, 'triangle', .11, { atk: .6 }); }); },
  bell: () => { for (let i = 0; i < 3; i++) { tone(1300, .8, 'sine', .3, { at: i * .28 }); tone(2590, .5, 'sine', .14, { at: i * .28 }); } },
};

const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = s => 440 * Math.pow(2, (N[s.slice(0, -1)] + (+s.slice(-1) + 1) * 12 - 69) / 12);
const seq = s => s.trim().split(/\s+/).map(x => x === '.' ? null : hz(x));
const T = (bpm, bass, lead, k, s, h, o = {}) => ({ bpm, bass: seq(bass), lead: seq(lead), k, s, h, bw: 'triangle', lw: 'square', lv: .1, bv: .38, ...o });
const TRACKS = {
  space: T(70, 'C2 . . . . . . . A1 . . . . . . . F1 . . . . . . . G1 . . . . . . .', 'E4 . G4 . B4 . G4 . C4 . E4 . A4 . E4 . F4 . A4 . C5 . A4 . D4 . G4 . B4 . D5 .', '', '', '', { lw: 'sine', lv: .2, ld: .9 }),
  chill: T(84, 'D2 . . D2 . . A1 . G1 . . G1 . . B1 . C2 . . C2 . . G1 . F1 . . F1 . A1 . .', 'F4 . A4 . C5 . . . B4 . G4 . . . D4 . E4 . G4 . B4 . . . A4 . . C5 . . . .', 'x.....x.x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', { lw: 'triangle', lv: .18, ld: .4 }),
  boss: T(152, 'D2 D2 . D2 D2 . D2 F2 D2 D2 . D2 G2 . F2 . C2 C2 . C2 C2 . C2 D#2 A#1 A#1 . A#1 A1 . A1 .', 'D4 . . F4 . . A4 . G#4 . A4 . F4 . . . C4 . . D#4 . . G4 . F4 . D4 . C#4 . . .', 'x.x...x.x.x...x.', '....x.......x..x', 'x.x.x.x.x.x.x.x.', { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .07 }),
  trade: T(128, 'A1 . A1 . A1 . A1 . F1 . F1 . F1 . F1 . G1 . G1 . G1 . G1 . E1 . E1 . G#1 . G#1 .', 'A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 F5 C5 A4 C5 F5 C5 B4 D5 G5 D5 B4 D5 G5 D5 G#4 B4 E5 B4 G#4 B4 E5 B4', 'x...x...x...x...', '....x.......x...', '..x...x...x...x.', { bw: 'sawtooth', bv: .2, lv: .055 }),
  tuna: T(112, 'C2 . G2 . C2 . G2 . F2 . C2 . F2 . C2 . G1 . D2 . G1 . D2 . C2 . G2 . C2 . . .', 'E4 . G4 E4 C5 . G4 . A4 . F4 . C5 . A4 . B4 . G4 . D5 . B4 . C5 . G4 . E4 . . .', 'x.......x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', { lw: 'triangle', lv: .2 }),
  doom: T(66, 'C2 . . . . . . . C2 . . . . . . . C#2 . . . . . . . B1 . . . . . . .', 'C4 . . . D#4 . . . F#4 . . . F4 . . . C#4 . . . E4 . . . G4 . . . F#4 . . .', 'x.........x.....', '', '', { bw: 'sawtooth', bv: .22, lw: 'sine', lv: .14, ld: .9 }),
  cook: T(138, 'A1 . E2 . A1 . E2 . D2 . A2 . D2 . A2 . E2 . B2 . E2 . B2 . A1 . E2 . G#1 . E2 .', 'A4 . . C5 B4 . A4 . F4 . . A4 G4 . F4 . E4 . G#4 . B4 . D5 . C5 . A4 . B4 . . .', 'x...x...x...x...', '....x..x....x...', 'x.xxx.xxx.xxx.xx', { lw: 'square', lv: .08 }),
  code: T(96, 'E2 . . E2 . . E2 . C2 . . C2 . . C2 . D2 . . D2 . . D2 . B1 . . B1 . . B1 .', 'E4 B4 E5 . . B4 . G4 C4 G4 E5 . . G4 . . D4 A4 F#5 . . A4 . . B3 F#4 D5 . . F#4 . .', 'x.....x...x.....', '....x.......x...', 'x...x...x...x...', { lw: 'triangle', lv: .16, ld: .3 }),
  drive: T(118, 'A1 . A1 A1 . A1 . A1 F1 . F1 F1 . F1 . F1 C2 . C2 C2 . C2 . C2 G1 . G1 G1 . G1 . G1', 'A4 . . . E5 . D5 . C5 . . . A4 . . . G4 . . . E5 . D5 . B4 . . . D5 . . .', 'x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.', { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .08, ld: .5 }),
  bar: T(104, 'E2 . . E2 G2 . A2 . E2 . . E2 D2 . B1 . A1 . . A1 C2 . D2 . E2 . B1 . E2 . . .', 'B4 . . D5 . . E5 . . . D5 . B4 . A4 . G4 . . A4 . . B4 . . . . . . . . .', 'x.....x.x.......', '....x.......x...', 'x.xxx.xxx.xxx.xx', { lw: 'sawtooth', lv: .06 }),
  exec: T(92, 'G1 . . G1 . . G1 . D#2 . . D#2 . . D2 . C2 . . C2 . . C2 . D2 . . D2 . . F#1 .', 'G3 . A#3 . D4 . . . G4 . . . F4 . D#4 . C4 . D#4 . G4 . . . F#4 . . . D4 . . .', 'x.......x.x.....', '....x.......x...', '..x...x...x...x.', { bw: 'sawtooth', bv: .22, lw: 'sawtooth', lv: .08, ld: .35 }),
  outro: T(124, 'F1 F1 . F1 . F1 F1 . G1 G1 . G1 . G1 G1 . A1 A1 . A1 . A1 A1 . C2 C2 . C2 . G1 G1 .', 'C5 . A4 . F4 . A4 C5 D5 . B4 . G4 . B4 D5 E5 . C5 . A4 . C5 E5 G5 . E5 . D5 . C5 .', 'x...x...x...x...', '....x.......x...', '..x...x...x...x.', { bw: 'sawtooth', bv: .2, lv: .09 }),
};
let cur = null, stepI = 0, nextT = 0;
export function music(name) { if (name === cur) return; cur = name; stepI = 0; nextT = 0; }
export function audioTick() {
  if (!ac || !cur || ac.state !== 'running') return;
  const t = TRACKS[cur], sp = 60 / t.bpm / 4; const now = ac.currentTime;
  if (nextT < now) nextT = now + .04;
  while (nextT < now + .14) {
    const at = nextT - now, i = stepI, b = t.bass[i % t.bass.length], l = t.lead[i % t.lead.length], o = { at, bus: musicBus };
    if (b) tone(b, sp * 2.2, t.bw, t.bv, o);
    if (l) { tone(l, t.ld || .22, t.lw, t.lv, o); if (t.ld) tone(l * 1.006, t.ld, t.lw, t.lv * .5, o); }
    if (t.k[i % 16] === 'x') tone(140, .16, 'sine', .8, { to: 42, at, bus: musicBus });
    if (t.s[i % 16] === 'x') noise(.13, .35, 1800, { type: 'highpass', at, bus: musicBus });
    if (t.h[i % 16] === 'x') noise(.035, .12, 7500, { type: 'highpass', at, bus: musicBus });
    stepI++; nextT += sp;
  }
}
