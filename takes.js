import * as Guns from './guns.js';

// Every take is brought to the same loudness, judged by its loudest twentieth of a second.
const LEVEL = { shot: .5, thud: .5, ping: .42, armor: .49, tail: .3, hull: .46, cannon: .6, blast: .56, quake: .62 }, even = (L, sr, to) => { const n = sr * .05 | 0; let top = 1e-6, pk = 1e-6; for (const d of L) { let e = 0; for (let i = 0; i < d.length; i++) { e += d[i] * d[i]; if (i >= n) e -= d[i - n] ** 2; if (e > top) top = e; if (Math.abs(d[i]) > pk) pk = Math.abs(d[i]); } } const k = Math.min(to / Math.sqrt(top / n), 1 / pk); for (const d of L) for (let i = 0; i < d.length; i++) d[i] *= k; };
export function renderTake(name, index, sampleRate) {
  const rate = name === 'shot' || name === 'ping' ? sampleRate : 24000;
  const wave = name === 'ping' ? Guns.ping(rate, index > 5) : Guns[name](rate);
  const channels = Array.isArray(wave) ? wave : [wave];
  even(channels, rate, LEVEL[name]);
  return { name, rate, channels };
}
