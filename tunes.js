// The original score: twelve tracks played live from these charts, note by note. No audio files.
// audio.js picks between this and the recorded arrangements in score/ with ORIGINAL_SCORE.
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
// Later scenes ask for songs of their own; here they get the track they had before.
const SAME = { manor: 'chill', office: 'chill', ben: 'bar', rage: 'boss', flight: 'boss', landing: 'boss', board: 'exec' };

// level: how loud the whole score sits on the music bus
export function originalScore(ac, { musicBus, verb, noiseBuf, level = 1 }) {
  const gain = (v, ...to) => { const g = ac.createGain(); g.gain.value = v; to.forEach(n => g.connect(n)); return g; }, dry = gain(level, musicBus), room = gain(level, verb);
  // tempo echo, darker on every repeat
  const echo = ac.createDelay(1), fb = gain(.38, echo), lp = ac.createBiquadFilter(); echo.delayTime.value = .3; lp.type = 'lowpass'; lp.frequency.value = 2400; echo.connect(lp); lp.connect(fb); lp.connect(gain(.5, dry, room));
  function tone(f, d = .1, type = 'square', vol = .3, { to, at = 0, bus, atk = .004 } = {}) {
    if (!ac) return; const t = clk() + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + .03);
  }
  function noise(d = .2, vol = .3, f = 1200, { type = 'lowpass', to, at = 0, bus, q = 1, atk = .004 } = {}) {
    if (!ac) return; const t = clk() + at, s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.connect(b); b.connect(g); g.connect(bus); s.start(t, Math.random() * .5); s.stop(t + d + .03);
  }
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
  const drop = () => { if (!bus) return; const o = bus, t = ac.currentTime; bus = null; for (const g of o.all) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + .25); } setTimeout(() => o.all.forEach(g => g.disconnect()), 400); };
  const openBus = () => { const mk = to => { const g = ac.createGain(); g.connect(to); return g; }, mus = mk(dry), rv = mk(room), ec = mk(echo); bus = { mus, verb: rv, echo: ec, duck: mk(mus), all: [mus, rv, ec] }; }; // pads and bass breathe around the kick
  function music(name) { if (name === cur) return; cur = name; stepI = 0; nextT = 0; if (ac) drop(); if (name && echo) echo.delayTime.value = Math.min(.95, 60 / TRACKS[name].bpm * .75); audioTick(); } // queue at once: the first frame of a scene can take seconds
  function audioTick() {
    if (!ac || !cur || ac.state !== 'running') return;
    const t = TRACKS[cur], sp = 60 / t.bpm / 4, now = ac.currentTime; if (nextT < now) { nextT = now + .04; if (!bus) openBus(); echo.delayTime.value = Math.min(.95, 60 / t.bpm * .75); }
    base = now; while (nextT < now + AHEAD) {
      const i = stepI, s = i % 32, b16 = i % 16, sec = Math.floor(i / 32) % 4, at = nextT - now + (i % 2 ? sp * t.sw : 0), hum = .84 + Math.random() * .3; // four passes: plain, arpeggio, full, breakdown into a fill
      const b = t.bass[i % t.bass.length], l = t.lead[i % t.lead.length], ch = t.ch[s >> 3], brk = sec === 3 && s < 16 && !t.wash;
      if (b) { voice(b, sp * 2.4, t.bw, t.bv * 1.05, { at, cut: 1100, cut2: 240, q: 2, out: bus.duck }); tone(b, sp * 2.2, 'sine', t.bv * .55, { at, bus: bus.mus }); }
      if (l) { const d = t.ld || .24, pan = Math.sin(i * .7) * .22; voice(l, d + .08, t.lw, t.lv * hum, { at, cut: 4200, cut2: 1300, det: t.ld ? 7 : 3, pan, rv: .22, ec: .3 }); if (sec === 2) voice(l / 2, d + .1, 'triangle', t.lv * .6, { at, cut: 2400, pan: -pan, rv: .2 }); if (sec === 2 && s % 4 === 0) voice(l * 2, d * 1.4, 'sine', t.lv * .3, { at, cut: 9000, pan: -.4, rv: .5, ec: .4 }); }
      if (s % 8 === 0) for (const [j, n] of ch.entries()) voice(mf(n), sp * 8.6, t.pw, t.pad * .5, { at, cut: 480 + sec * 160, cut2: 900 + sec * 420, det: 9, pan: (j - 1.5) * .42, rv: .5, atk: sp * 2.2, hold: sp * 6, out: bus.duck });
      if ((sec || t.wash) && i % t.as === 0 && t.arp) { const a = t.ap[Math.floor(i / t.as) % t.ap.length]; voice(mf(ch[a] + 12), .16, t.aw, t.arp * hum, { at, cut: 1500 + 1300 * Math.sin(i * .05) ** 2, pan: i % 4 < 2 ? .5 : -.5, rv: .25, ec: .45 }); }
      if (t.stab && t.stab[b16] === 'x' && sec !== 0) for (const n of ch) voice(mf(n + 12), .11, 'square', .02, { at, cut: 2600, cut2: 700, rv: .3, out: bus.duck });
      if (!brk) { if (t.k[b16] === 'x') kick(at); if (t.s[b16] === 'x') snare(at, 1, t.clap); if (t.h[b16] === 'x') noise(.035, .12 * hum, 8200, { type: 'highpass', at, bus: bus.mus }); if (sec > 0 && t.h && b16 % 4 === 2) noise(.16, .055, 9000, { type: 'highpass', at, bus: bus.mus }); }
      if (t.perc && t.perc[b16] === 'x' && sec !== 0) noise(.028, .06 * hum, 5200, { type: 'bandpass', q: 2.4, at, bus: bus.mus });
      if (sec === 3 && s >= 26 && t.s) snare(at, .3 + (s - 26) * .11); if (sec === 0 && s === 0 && i && t.k) noise(1.3, .1, 7000, { type: 'highpass', at, bus: bus.mus }); // fill, then a crash
      if (t.wash && s === 0) noise(sp * 26, .05, 500, { type: 'bandpass', to: 1800, q: .7, atk: sp * 12, at, bus: bus.verb });
      stepI++; nextT += sp;
    }
    base = null;
  }
  return { play: name => music(SAME[name] || name), tick: audioTick, get track() { return cur; } };
}
