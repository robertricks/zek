// Gun, metal and explosion sounds. Each one is worked out sample by sample and driven hard into distortion, then kept as a
// short recording. Several takes of each, so automatic fire never sounds like one click on repeat.
const { sin, exp, tanh, random, PI, floor, min, max } = Math, W2 = PI * 2, rr = (a, b) => a + random() * (b - a), nz = () => random() * 2 - 1;
const fade = (a, sr, ms = 12) => { const n = min(a.length, sr * ms / 1000 | 0); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; };

// One round: supersonic crack, chewed-up blast, chest thump, then the bolt slamming home.
export function shot(sr) {
  const a = new Float32Array(sr * .17 | 0), f0 = rr(.92, 1.08), td = rr(.021, .027), R = [1130, 1870, 2950, 4310].map(f => f * rr(.94, 1.06)); let lp = 0, p = 0, p2 = 0, ph = 0, hold = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / sr, w = nz(); if (i % 9 === 0) hold = nz(); lp += (w - lp) * (.62 * exp(-t / .02) + .07); ph += W2 * (58 + 175 * exp(-t / .011)) * f0 / sr;
    let x = (w - p) * exp(-t / .0032) * 1.5 + lp * exp(-t / .03) * 3 + sin(ph) * exp(-t / .036) * 1.05 + hold * exp(-t / .045) * 1.1; p = w;
    if (t > td) { const u = t - td; x += (sin(W2 * R[0] * u) + sin(W2 * R[1] * u) * .8 + sin(W2 * R[2] * u) * .6 + sin(W2 * R[3] * u) * .4) * exp(-u / .008) * .42 + w * exp(-u / .003) * .5; }
    x = (tanh(x * 3.1 + .18) - .178) * .8 + (hold * .22 + (w - p2) * .12) * exp(-t / .038); p2 = w; a[i] = x * min(1, t / .0004) * exp(-max(0, t - .05) / .045) * .92;
  }
  return fade(a, sr);
}
// A bullet going through sheet metal: crunch, then a sour ring. Some skip off with a whine.
export function ping(sr, skip) {
  const a = new Float32Array(sr * (skip ? .42 : .24) | 0), f = rr(520, 1150), Q = [1, 1.47, 2.09, 2.56, 3.39, 4.63].map(k => [k * f * rr(.98, 1.02), .075 / k ** .6, .6 / k ** .35, rr(0, W2)]); let lp = 0, ph = 0, hold = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / sr, w = nz(); if (i % 6 === 0) hold = w; lp += (w - lp) * .5; let x = lp * exp(-t / .006) * 2.4 + hold * exp(-t / .018) * .7; for (const [q, d, v, o] of Q) x += sin(W2 * q * t + o) * exp(-t / d) * v * .7;
    x += sin(W2 * 130 * t) * exp(-t / .02) * .9; if (skip) { ph += W2 * (900 + 2600 * exp(-t / .13)) / sr; x += sin(ph + sin(ph * .013) * 2) * exp(-t / .12) * min(1, t / .02) * .5; } a[i] = tanh(x * 1.9) * .8;
  }
  return fade(a, sr);
}
// A jet blowing up: crack, double thump, fireball roar, crackling fire, falling scrap. Two channels.
export function blast(sr, len = 2.9) {
  const n = sr * len | 0, L = new Float32Array(n), R = new Float32Array(n), scrap = [...Array(12)].map(() => ({ at: rr(.16, 1.7), f: rr(420, 1900), d: rr(.03, .13), v: rr(.12, .42), p: random() })), t2 = rr(.075, .11); let ph = 0, ph2 = 0; const st = [L, R].map(a => ({ a, b: 0, c: 0, hold: 0, k: 0, kv: 0 }));
  for (let i = 0; i < n; i++) {
    const t = i / sr; ph += W2 * (27 + 92 * exp(-t / .07)) / sr; let sub = sin(ph) * exp(-t / .5) * 1.5; if (t > t2) { const u = t - t2; ph2 += W2 * (24 + 60 * exp(-u / .09)) / sr; sub += sin(ph2) * exp(-u / .62) * 1.1; }
    st.forEach((s, ch) => {
      const w = nz(); if (i % 13 === 0) s.hold = nz(); s.b += (w - s.b) * (.6 * exp(-t / .07) + .1 * exp(-t / .5) + .016); s.c += (s.b - s.c) * .4; if (random() < 120 * exp(-t / .75) / sr) s.k = random() ** 2 * 1.5; s.k *= .9935;
      let x = w * exp(-t / .004) * 1.7 + s.c * (exp(-t / .22) * 3.4 + exp(-t / .85) * 2.6) + sub + s.hold * exp(-t / .3) * 1.1 + w * exp(-t / .2) * .8 + w * s.k * .8 * exp(-t / .8);
      for (const q of scrap) if (t > q.at && t < q.at + q.d * 6) { const u = t - q.at, e = exp(-u / q.d) * q.v * (ch ? q.p : 1 - q.p); x += (sin(W2 * q.f * u) + sin(W2 * q.f * 1.53 * u) * .7 + sin(W2 * q.f * 2.71 * u) * .45) * e; }
      s.a[i] = tanh(x * (1.15 + 1.9 * exp(-t / .3))) * .95 * min(1, t / .0005) * (t > len - .5 ? (len - t) / .5 : 1);
    });
  }
  return [L, R];
}
// Our own plane taking a hit: the hull buckles and rattles.
export function hull(sr) {
  const n = sr * 1.5 | 0, a = new Float32Array(n), F = [71, 109, 166, 251, 397, 613]; let b = 0, r = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, w = nz(), bend = 1 - .14 * (1 - exp(-t / .35)); b += (w - b) * .12; let x = w * exp(-t / .006) * 1.6 + b * exp(-t / .16) * 4; F.forEach((f, k) => { x += sin(W2 * f * bend * t + sin(W2 * 6.3 * t) * .6) * exp(-t / (.55 / (1 + k * .5))) * .75; }); if (floor(t * 34) !== r) { r = floor(t * 34); } const u = t * 34 % 1; x += w * exp(-u * 9) * exp(-t / .4) * .7; a[i] = tanh(x * 1.7) * .85; }
  return fade(a, sr, 60);
}
// The roll of thunder left hanging when the trigger is let go.
export function tail(sr) {
  const n = sr * 1.5 | 0, mk = () => { const a = new Float32Array(n); let b = 0; for (let i = 0; i < n; i++) { const t = i / sr; b += (nz() - b) * (.3 * exp(-t / .16) + .025); const slap = 1 + .8 * exp(-(((t - .17) / .03) ** 2)) + .5 * exp(-(((t - .36) / .05) ** 2)); a[i] = tanh(b * 5 * exp(-t / .33) * slap) * .7 * min(1, t / .004); } return fade(a, sr, 80); }; return [mk(), mk()];
}
export const crush = (() => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = tanh(x * 5) * .86 + sin(x * 19) * .1; } return c; })();
