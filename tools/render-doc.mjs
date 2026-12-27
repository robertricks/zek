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

// Additive accents in sixteenths, two bars per pattern. The song still
// occupies exactly 16 bars of 4/4, even when the drums imply another meter.
// The final number is the backbeat delay in milliseconds.
const grooves = {
  space:      ['332332', '42424', 'ride', 8],
  chill:      ['332332', '332422', 'rim', 13],
  boss:       ['332332', '333322', 'ride', 1],
  trade:      ['242422', '332332', 'tick', 0],
  tuna:       ['323323', '332332', 'wood', 6],
  doom:       ['5353', '5533', 'floor', 10],
  cook:       ['323332', '332233', 'wood', 2],
  code:       ['332332', '233332', 'tick', 5],
  drive:      ['4444', '332332', 'ride', 3],
  bar:        ['332332', '422332', 'rim', 14],
  exec:       ['44233', '33244', 'floor', 5],
  outro:      ['332332', '4444', 'ride', 3],
  headwinds:  ['5533', '3355', 'floor', 2],
  overdrive:  ['333322', '223333', 'ride', 0]
};
function accents(pattern) {
  let step = 0;
  const hits = new Set();
  for (const group of pattern) {
    hits.add(step);
    step += Number(group);
  }
  if (step !== 16) throw Error('Bad accent pattern ' + pattern);
  return hits;
}

// Synthesise at note onset. Cache repeated strikes rather than rendering
// dozens of identical instruments at once in the game.
function instrument(kind, f, duration, random) {
  const out = new Float32Array(round(rate * duration));
  const sustained = ['strings','brass','reed','saw','drive','pulse'].includes(kind);
  const attack = { strings: .096, brass: .016, reed: .013, saw: .005, bass: .003, shaker: .012, swell: .04 }[kind] || .002;
  const release = min(duration * .32, sustained ? .073 : .041);
  let low = 0, last = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, p = tau * t * f, n = random() * 2 - 1;
    const soft = min(1, t / attack, (duration - t) / release);
    const hit = exp(-t * 18), bite = exp(-t * 7);
    // Delayed vibrato and a short scoop into held notes.
    const v = .28 * sin(t * 33) * min(1, max(0, (t - .08) * 6)) + .58 * exp(-t * 68);
    const bright = n - last; last = n;
    let x;
    switch (kind) {
      case 'kick':
        x = tanh(1.65 * sin(tau * (47 * t + 2.2 * (1 - exp(-t * 64)) + .8 * (1 - hit)))) * exp(-t * 10) + .32 * n * exp(-t * 390); break;
      case 'snare':
        low += .35 * (n - low);
        x = (n - low) * (1.06 * exp(-t * 22) + .22 * bite) + .91 * sin(p + 3*(1-hit)) * exp(-t * 23) + .34 * sin(p*1.76)*hit; break;
      case 'rim':
        x = (.77 * sin(2530*t) + .5 * sin(4870*t)) * exp(-t*51) + .57*n*exp(-t*139); break;
      case 'wood':
        x = (sin(p + .62 * hit) + .37 * sin(2.68*p)) * exp(-t*38) + .26*n*exp(-t*180); break;
      case 'floor':
        x = (.81 * sin(p + 3.1*(1-hit)) + .39 * sin(1.52*p)) * exp(-t*6) + .34 * n * exp(-t*66); break;
      case 'tick':
        x = (.61 * sin(8180*t) + .34 * sin(14690*t) + .42 * bright) * exp(-t*78); break;
      case 'ride':
        x = (.34 * bright + .26 * sin(22570*t + 2.8*sin(16112*t)) + .18*sin(35443*t)) * exp(-t*6.4); break;
      case 'shaker':
        x = bright * exp(-t*43); break;
      case 'swell':
        low += .25 * (n - low);
        x = (.35 * bright + low) * (t / duration) ** 2 * min(1, (duration-t)*90); break;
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
        x = sin(p + (.24 + 1.26 * bite) * sin(3.01*p)) * exp(-t * 2.6) + .13 * sin(5.005*p) * bite; break;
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
        low += .12 * (n - low);
        x = .86 * sin(p + v) + .21 * sin(3*(p+v)) + .09 * sin(5*p) + (.15 + .33*hit) * low; break;
      case 'strings':
        x = (.42 * sin(.993*p + v) + .51 * sin(p - v) + .44 * sin(1.007*p) + .18 * sin(1.997*p) + .13 * sin(3.003*p)); break;
      case 'pulse':
        x = .68 * tanh(2 * sin(p + v) + .53 * sin(2*p)) + .28 * sin(1.005*p); break;
      case 'brass':
        x = .69 * tanh(1.6 * sin(p + v) + .86 * sin(2*(p + v))) + .34 * sin(p*1.004) + .25 * sin(3*p)*bite; break;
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
  const [first, second, color, delayMs] = grooves[name];
  const groups = [accents(first), accents(second)];
  const song = originalTracks[['headwinds','overdrive'].includes(name) ? 'boss' : name];
  const beat = 15 / song.bpm, length = round(rate * beat * 256);
  const pair = () => [new Float32Array(length), new Float32Array(length)];
  const drums = pair(), band = pair(), solo = pair(), send = pair(), pump = new Float32Array(length).fill(1);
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
  const hand = ['shuffle', 'island'].includes(feel), quiet = song.wash;
  const snareHz = heavy ? 172 : hand ? 234 : dance ? 202 : 189;
  const swing = i => i % 2 ? song.sw : 0;
  const drumLengths = {
    kick:.38, snare:.33, hat:.09, open:.32, tom:.45, clap:.24, crash:1.4,
    floor:.58, rim:.096, shaker:.11, ride:.68, wood:.16, tick:.09, swell:beat*4
  };
  for (let i = 0; i < 256; i++) {
    const pass = i >> 5, s = i % 32, b = i % 16, u = i % 8;
    const fill = s >= 28 && pass % 2, sparse = pass === 4, finale = pass >= 6;
    const time = (i + swing(i)) * beat;
    const accent = groups[(i >> 4) % 2].has(b);
    const lift = pass === 2 || pass === 6;
    const windup = pass === 3 || pass === 5 || pass === 7;
    const chord = song.ch[s >> 3], bass = song.bass[s], melody = song.lead[s];
    const note = (kind, f, steps, v, pan, wet, offset = 0) =>
      play(band, time + offset, kind, f, steps * beat, v, pan, wet);
    const drum = (kind, v, pan = 0, offset = 0, f = 0) =>
      play(drums, time + offset, kind, kind === 'snare' ? snareHz : f, drumLengths[kind],
        v, pan, kind === 'kick' ? 0 : .085);
    const kick = sparse ? b === 0 : song.k[b] === 'x' || (feel === 'half' && [0,6,11].includes(b)) ||
      (heavy && pass > 0 && [3,9,14].includes(b)) || (finale && b === 14);
    if (kick) {
      drum('kick', (heavy || dance ? .94 : .8) * (b === 0 ? 1.08 : accent ? 1 : .89));
      // Ease into each kick across the seam as well as inside the loop.
      const attack = round(rate * .005), release = min(.32, beat * 2.3);
      for (let j = -attack; j < rate * release; j++) {
        const idx = (round(time * rate) + j + length) % length;
        const env = j < 0 ? 1 + j / attack : (1 - j / (rate * release)) ** 4;
        pump[idx] = min(pump[idx], 1 - (dance ? .57 : .37) * env);
      }
    }
    if (!sparse && (song.s[b] === 'x' || (song.wash && b === 8))) {
      const delay = delayMs / 1000;
      drum('snare', heavy ? .61 : quiet ? .23 : hand ? .32 : .45, -.06, delay);
      if (hand) drum('rim', .33, .22, delay + .004);
      if (dance || (finale && !quiet) || song.clap) drum('clap', .24, .22, delay + .009);
    } else if (!sparse && pass && accent && b % 4 && !quiet) {
      drum('snare', .126, -.23, .004);
    }
    if (!sparse && (song.h[b] === 'x' || b % (quiet ? 4 : 2) === 0)) {
      const hat = hand ? 'shaker' : u === 6 && pass % 2 ? 'open' : 'hat';
      drum(hat, accent ? .205 : b % 4 ? .156 : .112, .35, .002);
    }
    if (!sparse && accent && (!quiet || pass !== 0)) {
      const low = color === 'floor';
      drum(color, (low ? .36 : color === 'tick' ? .114 : .21) * (lift ? 1.14 : .92),
        b < 8 ? -.43 : .38, .003, low ? (u ? 114 : 82) : (u ? 655 : 498));
    }
    if (!sparse && song.perc[b] === 'x' && !accent) drum('shaker', .105, -.51, .004);
    if (feel === 'rush') {
      if (!sparse && [1,5,7,11,13].includes(b)) drum('kick',.63,0);
      if (!sparse && !(u%2)) {
        const f=hz(chord[0]);
        note('drive',f/2,1.65,.36,.54,.09);
        note('drive',f*.501,1.54,.29,-.56,.09,.009);
      }
      if (u===0 || u===6) {
        note('brass',hz(chord[0]),1.81,.28,.3,.13);
        note('brass',hz(chord[2]),1.81,.24,-.3,.13);
      }
      if (!sparse && s === 16 && pass % 2) drum('crash',.23,.33);
    }
    if (feel === 'march' || feel === 'siege') {
      if (!sparse && accent && lift && !quiet) drum('snare', .2, .2, beat / 2);
    }
    // A pickup, a stop before the breakdown, a swell, then a final turnaround.
    if (s === 28 && windup && pass !== 3) drum('swell', quiet ? .135 : .238, -.14);
    if (fill && (pass === 7 || (pass === 3 ? s === 28 : s >= 30))) {
      drum('tom', (quiet ? .2 : .31) + .042 * (s-28), (s-29.5)*.44, 0, [203,167,127,88][s-28]);
      if (!quiet && (heavy || pass === 7)) drum('snare', .185, -.15, beat / 2);
    }
    if (s === 0 && (lift || pass === 0)) drum('crash', quiet ? .103 : .208, -.26);
    if (bass) {
      const f = bass < 37 ? bass * 2 : bass;
      let n = 1;
      while (n < 6 && !song.bass[(i+n)%32]) n++;
      note('bass', f, (n + swing(i+n) - swing(i)) * .94, sparse ? .35 : accent ? .55 : .476, 0, 0);
      if (heavy || (dance && !sparse)) note('drive', bass * 2, 1.55, heavy ? .27 : .14, -.29, .05);
      if (finale && n >= 3) note('bass', f*2, .82, .21, .04, .02, (n-1)*beat);
    }
    if (melody) {
      let sustain = 1;
      while (sustain < 5 && !song.lead[(i+sustain)%32]) sustain++;
      const voice = sparse || pass === 5 ? reply : lead;
      // Articulate the actual swung interval, even on short pairs of notes.
      const span = sustain + swing(i+sustain) - swing(i);
      const gate = (hand || name === 'trade') && sustain < 3 ? .88 : 1.035;
      const strength = (accent ? 1.1 : u % 2 ? .88 : .99) * (lift ? 1.045 : 1);
      const level = voice === 'mallet' ? .54 : voice === 'glass' ? .374 : heavy ? .5 : .417;
      play(solo, time, voice, melody, span * beat * gate, level * strength, -.04, quiet ? .28 : .191);
      if (accent && (lift || heavy)) note('keys', melody * 2, 1.24, .087, .34, .16, .004);
      if (finale || pass === 3) {
        note(reply, melody / 2, span * .94, .19, .25, .17, .009);
        if (u === 0 && !lift) note('glass', melody * 2, 2.1, .073, -.48, .3);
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
    if (pass && !sparse && (i % song.as === 0 || finale) && (!melody || accent || lift)) {
      const arp = chord[song.ap[Math.floor(i/song.as)%song.ap.length]];
      note('keys', hz(arp+12), 1.47, melody ? .078 : .134, -.62 + .23*(u%3), .198);
    }
    // Answer the hook at the end of each two-bar phrase, using its own chord.
    if ([1,3,5,7].includes(pass) && [21,23,26,28,30].includes(s)) {
      const j = {21:0,23:2,26:3,28:2,30:1}[s];
      note(reply, hz(chord[j] + (pass === 7 ? 12 : 0)), 1.84, melody ? .105 : .188, .39, .24);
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
    for (let i=0; i<length; i++) {
      const backing = (band[c][i] + wet[i] * .83) * pump[i];
      out[i*2+c] = tanh(.69 * (drums[c][i] + backing + solo[c][i]));
    }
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
