// Offline arranger for the opt-in mix. Node 22+ and ffmpeg, from project root:
// node tools/render-doc.mjs [space boss headwinds ...]
import { execFileSync } from 'node:child_process';
import { originalTracks } from '../tunes.js';

const rate = 48000, tau = 2 * Math.PI;
const { sin, exp, tanh, min, max, round, sqrt } = Math;
const hz = n => 440 * 2 ** ((n - 69) / 12);
// Lead, rhythm section, answer voice, drum feel, target RMS before mixer.
const bands = {
  space:  ['glass', 'strings', 'keys', 'half', .132],
  chill:  ['keys', 'guitar', 'reed', 'shuffle', .143],
  boss:   ['saw', 'drive', 'brass', 'metal', .163],
  trade:  ['pulse', 'brass', 'saw', 'club', .156],
  tuna:   ['mallet', 'guitar', 'reed', 'island', .145],
  doom:   ['reed', 'strings', 'glass', 'march', .14],
  cook:   ['brass', 'keys', 'mallet', 'shuffle', .153],
  code:   ['glass', 'keys', 'pulse', 'break', .15],
  drive:  ['saw', 'guitar', 'keys', 'club', .157],
  bar:    ['guitar', 'keys', 'reed', 'shuffle', .149],
  exec:   ['brass', 'strings', 'keys', 'march', .152],
  outro:  ['pulse', 'guitar', 'brass', 'club', .158],
  headwinds: ['brass', 'drive', 'saw', 'siege', .169],
  overdrive: ['shred', 'drive', 'brass', 'rush', .171]
};

// Synthesise at note onset. Cache repeated strikes rather than rendering
// dozens of identical instruments at once in the game.
function instrument(kind, f, duration, random) {
  const out = new Float32Array(round(rate * duration));
  const sustained = ['strings','brass','reed','saw','drive','pulse'].includes(kind);
  const attack = { strings: .096, brass: .023, reed: .018, saw: .008, bass: .003 }[kind] || .002;
  const release = min(duration * .32, sustained ? .073 : .041);
  let low = 0, last = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, p = tau * t * f, n = random() * 2 - 1;
    const soft = min(1, t / attack, (duration - t) / release);
    const hit = exp(-t * 18), bite = exp(-t * 7);
    const v = .22 * sin(t * 33) * min(1, t * 4);
    const bright = n - last; last = n;
    let x;
    switch (kind) {
      case 'kick':
        x = tanh(1.65 * sin(tau * (47 * t + 2.2 * (1 - exp(-t * 64)) + .8 * (1 - hit)))) * exp(-t * 10) + .32 * n * exp(-t * 390); break;
      case 'snare':
        low += .35 * (n - low);
        x = (n - low) * (1.16 * exp(-t * 19) + .27 * bite) + .82 * sin(1185*t + 3*(1-hit)) * exp(-t * 25) + .27 * sin(2190*t)*hit; break;
      case 'clap':
        x = bright * .54 * (t < .034 ? exp(-180 * (t % .011)) : exp(-16*(t-.034))); break;
      case 'hat': case 'open': case 'crash':
        x = (.52 * bright + .13 * sin(t * 37040 + sin(t * 29101))) * exp(-t * (kind === 'hat' ? 59 : kind === 'open' ? 14 : 3.9)); break;
      case 'tom':
        x = sin(p + 3.4 * (1 - hit)) * exp(-t * 8) + n * .22 * exp(-t * 96); break;
      case 'bass':
        x = .69 * sin(p + .32 * hit) + .42 * tanh(1.5 * sin(2*p + (.16 + bite) * sin(p))) + .15 * sin(3*p) * bite;
        x *= .8 + .2 * bite; break;
      case 'glass':
        x = sin(p + (.35 + 1.9 * bite) * sin(3.01*p)) * exp(-t * 2.9) + .21 * sin(5.005*p) * bite; break;
      case 'keys':
        x = (.83 * sin(p + (1.05 * bite + .2) * sin(2.003*p)) + .26 * sin(p * .997)) * exp(-2.8*t) + .2 * sin(7*p)*hit; break;
      case 'guitar':
        x = (.88 * sin(p) + .44 * sin(p*2.001) + .21 * sin(3*p) + .18 * sin(p*4.01)*bite) * exp(-4*t) + n * .23 * exp(-t*145); break;
      case 'shred': {
        // Two detuned pick attacks, a falling pick transient and delayed vibrato.
        const bend = .23 * sin(35*t) * min(1,t*4) - 1.12 * exp(-64*t);
        const a = p+bend, b = p*.995-bend*.6;
        x = .41*tanh(3.6*(sin(a)+.52*sin(2*a)+.24*sin(3*a))) +
          .39*tanh(2.9*(sin(b)+.33*sin(2*b))) + .18*sin(p*.5) + .19*n*exp(-96*t);
        break;
      }
      case 'drive':
        x = .69 * tanh((1.7 + 3 * bite) * (sin(p) + .59 * sin(1.5*p) + .28 * sin(2.005*p))) * (.52 + .48 * bite) + .13 * n * hit; break;
      case 'mallet':
        x = sin(p) * exp(-8*t) + .54 * sin(p * 4.006) * exp(-24*t) + .22 * sin(p*9) * exp(-44*t); break;
      case 'reed':
        x = .93 * sin(p + v) + .29 * sin(3*(p+v)) + .1 * sin(5*p) + .045 * n; break;
      case 'strings':
        x = (.42 * sin(.993*p + v) + .51 * sin(p - v) + .44 * sin(1.007*p) + .18 * sin(1.997*p) + .13 * sin(3.003*p)); break;
      case 'pulse':
        x = .68 * tanh(2 * sin(p + v) + .53 * sin(2*p)) + .28 * sin(1.005*p); break;
      case 'brass':
        x = .75 * tanh(1.6 * sin(p + v - .85*hit) + .86 * sin(2*p + v - 1.7*hit)) + .37 * sin(p*1.004) + .2 * sin(3*p)*bite; break;
      case 'saw':
        x = 0;
        for (let h = 1; h <= 9; h++) x += (.42 * sin(h * (.995*p+v)) + .4 * sin(h * (1.005*p-v)) + .26 * sin(h*p)) / h;
        x *= .7;
        break;
      default: throw Error(kind);
    }
    out[i] = x * soft;
  }
  return out;
}

// The 32-step hook stays intact. Eight passes trade the lead, thin out for
// a breakdown, then recombine the parts for a full final refrain.
function arrange(name) {
  const [lead, comp, reply, feel, target] = bands[name];
  const song = originalTracks[['headwinds','overdrive'].includes(name) ? 'boss' : name];
  const beat = 15 / song.bpm, length = round(rate * beat * 256);
  const pair = () => [new Float32Array(length), new Float32Array(length)];
  const drums = pair(), band = pair(), send = pair(), pump = new Float32Array(length).fill(1);
  let seed = song.bpm;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const samples = new Map();
  function play(track, at, kind, f, d, vol, pan = 0, wet = .12) {
    const key = [kind, f, d].join('/');
    if (!samples.has(key)) samples.set(key, instrument(kind, f, d, random));
    const wave = samples.get(key), level = vol * (.95 + .1 * random());
    const start = (round(at * rate) + length) % length;
    for (let c = 0; c < 2; c++) {
      const gain = level * sqrt(1 + (c ? pan : -pan));
      for (let j = 0, i = start; j < wave.length; j++, i++) {
        if (i === length) i = 0;
        const x = gain * wave[j];
        track[c][i] += x;
        send[c][i] += x * wet;
      }
    }
  }
  const heavy = ['metal', 'siege','rush'].includes(feel), dance = feel === 'club';
  for (let i = 0; i < 256; i++) {
    const pass = i >> 5, s = i % 32, b = i % 16, u = i % 8;
    const fill = s >= 28 && pass % 2, sparse = pass === 4, finale = pass >= 6;
    const time = (i + (i % 2 ? song.sw || 0 : 0)) * beat;
    const chord = song.ch[s >> 3], bass = song.bass[s], melody = song.lead[s];
    const note = (kind, f, steps, v, pan, wet, offset = 0) =>
      play(band, time + offset, kind, f, steps * beat, v, pan, wet);
    const drum = (kind, v, pan = 0, offset = 0, f = 0) =>
      play(drums, time + offset, kind, f, {kick:.38,snare:.33,hat:.09,open:.32,tom:.45,clap:.24,crash:1.4}[kind],
        v, pan, kind === 'kick' ? 0 : .085);
    const kick = sparse ? b === 0 : song.k[b] === 'x' || (feel === 'half' && [0,6,11].includes(b)) ||
      (heavy && pass > 0 && [3,9,14].includes(b)) || (finale && b === 14);
    if (kick) {
      drum('kick', heavy || dance ? .96 : .8);
      for (let j = 0; j < rate * .26; j++) {
        const idx = (round(time * rate) + j) % length;
        pump[idx] = min(pump[idx], 1 - (dance ? .66 : .44) * exp(-j / (rate * .078)));
      }
    }
    if (!sparse && (song.s[b] === 'x' || (song.wash && b === 8))) {
      drum('snare', heavy ? .55 : .43, -.06, .002);
      if (dance || finale || song.clap) drum('clap', .27, .22, .009);
    }
    if (!sparse && (song.h[b] === 'x' || b % 2 === 0)) {
      drum(u === 6 && pass % 2 ? 'open' : 'hat', b % 4 ? .177 : .12, .35, .003 * random());
    }
    if (song.perc[b] === 'x' || (pass > 0 && !sparse && (b === 3 || b === 11))) {
      drum(feel === 'island' ? 'tom' : 'hat', .104, -.54, .01, 290);
    }
    if (feel === 'rush') {
      if (!sparse && [1,5,7,11,13].includes(b)) drum('kick',.63,0);
      if (!(u%2)) {
        const f=hz(chord[0]);
        note('drive',f/2,1.65,.36,.54,.09);
        note('drive',f*.501,1.54,.29,-.56,.09,.009);
      }
      if (u===0 || u===6) {
        note('brass',hz(chord[0]),1.81,.28,.3,.13);
        note('brass',hz(chord[2]),1.81,.24,-.3,.13);
      }
      if (s===0 || s===16) drum('crash',.23,.33);
    }
    if (feel === 'march' || feel === 'siege') {
      if ([0,3,10,12].includes(b)) drum('tom', .48, b < 8 ? -.52 : .52, .009, b === 10 ? 124 : 82);
      if (finale && b >= 12) drum('snare', .23, .2, beat / 2);
    }
    if (fill) {
      drum('tom', .33 + .045 * (s-28), (s-29.5)*.44, 0, [203,167,127,88][s-28]);
      if (pass === 7 || s >= 30) drum('snare', .215, -.15, beat / 2);
    }
    if (s === 0 && pass % 2 === 0 && !sparse) drum('crash', .25, -.26);
    if (bass) {
      const f = bass < 37 ? bass * 2 : bass;
      let n = 1;
      while (n < 6 && !song.bass[(i+n)%32]) n++;
      note('bass', f, n * .97, sparse ? .35 : .54, 0, 0);
      if (heavy || (dance && !sparse)) note('drive', bass * 2, 1.55, heavy ? .27 : .14, -.29, .05);
      if (finale && n >= 3) note('bass', f*2, .82, .21, .04, .02, (n-1)*beat);
    }
    if (melody) {
      let sustain = 1;
      while (sustain < 5 && !song.lead[(i+sustain)%32]) sustain++;
      const voice = sparse || pass === 5 ? reply : lead;
      note(voice, melody, sustain * .99 + .36, .41, -.07, .26);
      if (finale || pass === 3) {
        note(reply, melody / 2, sustain * .94 + .3, .213, .25, .17, .012);
        if (u === 0) note('glass', melody * 2, 2.5, .093, -.48, .32);
      }
    }
    if (!u) {
      chord.forEach((n,j) => note('strings', hz(n), 9, sparse ? .053 : .075, (j-1.5)*.48, .26));
      if (feel === 'siege' || feel === 'march') note('brass', hz(chord[0]-12), 5.7, .25, .36, .17);
    }
    const stab = feel === 'island' || feel === 'shuffle' ? [2,5,7] : heavy ? [0,3,6] : [0,6];
    if (!sparse && stab.includes(u) && (pass !== 0 || heavy)) {
      chord.slice(0,3).forEach((n,j) => note(comp, hz(n), heavy ? 1.4 : 1.85, .096, .52-j*.075, .16, .004*j));
    }
    if (pass && !sparse && (i % song.as === 0 || finale)) {
      const arp = chord[song.ap[Math.floor(i/song.as)%song.ap.length]];
      note('keys', hz(arp+12), 1.65, .122, -.62 + .23*(u%3), .22);
    }
    // Answer the hook at the end of each two-bar phrase, using its own chord.
    if ([1,3,5,7].includes(pass) && [21,23,26,28,30].includes(s)) {
      const j = {21:0,23:2,26:3,28:2,30:1}[s];
      note(reply, hz(chord[j] + (pass === 7 ? 12 : 0)), 2, .205, .39, .31);
    }
  }
  // Wrap all early reflections, room decay and dotted echoes around the seam.
  const out = new Float32Array(length*2);
  for (let c = 0; c < 2; c++) {
    const wet = new Float32Array(length);
    for (let tap = 0; tap < 30; tap++) {
      const t = tap < 3 ? beat * 3 * (tap+1) : .015 + random() ** 2 * .94;
      const gain = tap < 3 ? .68 ** (tap+1) : (tap%2 ? -1 : 1) * .24 * exp(-3*t);
      const ch = send[(tap+c+1)%2];
      let lp = 0;
      for (let j = 0, k = round(rate*t); j < length; j++,k++) {
        if (k === length) k = 0;
        lp += .42 * (ch[j]-lp);
        wet[k] += gain*lp;
      }
    }
    for (let i=0; i<length; i++) out[i*2+c] = tanh(.79 * (drums[c][i] + (band[c][i] + wet[i])*pump[i]));
  }
  let power = 0;
  for (const v of out) power += v*v;
  const gain = .25 * target / sqrt(power/out.length);
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}

const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(bands)) {
  const samples = arrange(name);
  execFileSync('ffmpeg', ['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0',
    '-c:a','libopus','-b:a','160k','score/doc' + name + '.ogg'], { input: Buffer.from(samples.buffer) });
  console.log('Rendered', name);
}
