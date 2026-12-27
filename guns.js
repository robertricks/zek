// Gun, metal and explosion sounds. Each one is worked out sample by sample and driven hard into distortion, then kept as a
// short recording. Several takes of each, so automatic fire never sounds like one click on repeat.
const { sin, exp, tanh, random, PI, min, max } = Math, W2 = PI * 2, rr = (a, b) => a + random() * (b - a), nz = () => random() * 2 - 1;
const fade = (a, sr, ms = 12) => { const n = min(a.length, sr * ms / 1000 | 0); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; };

// One round: supersonic crack, chewed-up blast, a shove in the chest, then the bolt slamming home.
export function shot(sr) {
  const a = new Float32Array(sr * .2 | 0), f0 = rr(.94, 1.06), td = rr(.021, .027), R = [1130, 1870, 2950, 4310].map(f => f * rr(.94, 1.06)); let lp = 0, p = 0, ph = 0, hold = 0;
  const grain = max(1, Math.round(sr * .00019));
  for (let i = 0; i < a.length; i++) {
    const t = i / sr, w = nz(); if (i % grain === 0) hold = nz(); lp += (w - lp) * (.5 * exp(-t / .02) + .06); ph += W2 * (56 + 190 * exp(-t / .012)) * f0 / sr;
    const edge = w - p;
    p = w;
    let x = edge * exp(-t / .0032) * 1.1 + lp * exp(-t / .029) * 3.2
      + sin(ph) * exp(-t / .047) * 1.82 + sin(ph * 2) * exp(-t / .027) * .65 + hold * exp(-t / .036) * .91;
    if (t > td) { const u = t - td; x += (sin(W2 * R[0] * u) + sin(W2 * R[1] * u) * .8 + sin(W2 * R[2] * u) * .6 + sin(W2 * R[3] * u) * .4) * exp(-u / .008) * .32 + w * exp(-u / .003) * .4; }
    // Keep the mechanical snap outside the heavy saturation. With 58 ms
    // between rounds the previous shot should be clearing its low end by then.
    x = tanh(x * 2.03) * .84 + (hold * .18 + edge * .092) * exp(-t / .026);
    if (t > td) x += edge * .225 * exp(-(t - td) / .0035);
    a[i] = x * min(1, t / .0004) * exp(-max(0, t - .036) / .028) * .92;
  }
  return fade(a, sr, 20);
}
// Shorten the fundamental between alternating heavy rounds. Preserve the second harmonic on small speakers.
export function thud(sr) {
  const n = sr * .5 | 0, a = new Float32Array(n), f = rr(.96, 1.05); let ph = 0, lp = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; ph += W2 * (43 + 135 * exp(-t / .02)) * f / sr; lp += (nz() - lp) * .03; a[i] = tanh((sin(ph) * exp(-t / .091) * 1.5 + sin(ph * 2 + .4) * exp(-t / .062) * .72 + sin(ph * 3) * exp(-t / .04) * .3 + lp * exp(-t / .07) * 6) * 1.5) * min(1, t / .0012); }
  return fade(a, sr, 60);
}
// A resonant filter, one sample at a time.
const svf = q => { let l = 0, b = 0; return (x, f) => { l += f * b; const h = x - l - q * b; b += f * h; return [l, b, h]; }; }, cf = (hz, sr) => 2 * sin(PI * min(hz, sr / 6.5) / sr);
// A bullet biting into armour: snap, a heavy knock, torn metal, then a spit of fragments. Some skip off with a whine.
export function ping(sr, skip) {
  const a = new Float32Array(sr * (skip ? .5 : .34) | 0), f = rr(310, 640), Q = [1, 1.58, 2.24, 2.92, 4.07, 5.43].map(k => [k * f * rr(.97, 1.03), rr(.05, .085) / k ** .55, .5 / k ** .5, rr(0, W2)]), F = svf(.75), H = svf(1.1), fc = rr(900, 1700), bits = [...Array(9)].map(() => [rr(.012, .15), rr(2600, 6200), rr(.004, .013), rr(.1, .34)]); let ph = 0, pw = 0, lp = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / sr, w = nz(); lp += (w - lp) * .3; ph += W2 * (62 + 190 * exp(-t / .014)) / sr;
    let x = (w - lp) * exp(-t / .0014) * 1.9 + sin(ph) * exp(-t / .031) * 1.1 + F(w, cf(fc * (1 + exp(-t / .01)), sr))[1] * exp(-t / .026) * 2.4 + H(w, cf(420, sr))[0] * exp(-t / .05) * 1.5;
    for (const [q, d, v, o] of Q) x += sin(W2 * q * t + o) * exp(-t / d) * v * .62; for (const [at, q, d, v] of bits) if (t > at) { const u = t - at; if (u < d * 6) x += (sin(W2 * q * u) * .6 + w * .5) * exp(-u / d) * v; }
    if (skip) { pw += W2 * (760 + 2300 * exp(-t / .16)) / sr; x += sin(pw + sin(pw * .011) * 2.4) * exp(-t / .117) * min(1, t / .025) * .33; } a[i] = tanh(x * 1.17) * min(1, t / .00035);
  }
  return fade(a, sr, 25);
}
// A round flattening against a thick, backed plate. A short pressure
// pulse travels through the frame, followed by grit and a loose fastener.
// Bake the layers here so each contact uses just one playback voice.
export function armor(sr) {
  const a = new Float32Array(Math.round(.26 * sr));
  const mass = rr(.9, 1.1), lag = rr(.021, .042), seam = rr(.007, .017);
  const body = svf(.78), crush = svf(.96), grit = svf(1.21);
  const weight = cf(240 * mass, sr), bite = cf(rr(660, 1000), sr), edge = cf(rr(1710, 2360), sr);
  let phase = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / sr, w = nz();
    phase += W2 * mass * (86 + 162 * exp(-t / .008)) / sr;
    const steel = body(w, weight)[1], crunch = crush(w, bite)[1], chips = grit(w, edge)[1];
    const shock = (sin(phase) + .42 * sin(phase * 1.89)) * exp(-t / .044);
    let x = 1.28 * shock + 2.35 * steel * exp(-t / .056);
    x += (1.56 * crunch + .83 * chips + .39 * w) * exp(-t / .007);
    if (t > seam) x += (.95 * crunch + .46 * chips) * exp(-(t - seam) / .017);
    if (t > lag) x += (1.53 * steel + .58 * crunch) * exp(-(t - lag) / .024);
    a[i] = tanh(1.57 * x) * min(1, t / .00065);
  }
  return fade(a, sr, 36);
}
// Something big blowing up: the snap, a punch you feel, a fireball that rolls out and darkens, echoes off the ground, falling scrap. Two channels.
export function blast(sr, len = 3.2) {
  const n = sr * len | 0, mono = new Float32Array(n), scrap = [...Array(16)].map(() => ({ at: rr(.22, 2), f: rr(475, 2400), d: rr(.012, .053), v: rr(.066, .18), p: random() })), t2 = rr(.085, .13), body = svf(.9), low = svf(1.2), mid = svf(.7); let ph = 0, p2 = 0, sw = 1, sg = 1;
  for (let i = 0; i < n; i++) {
    const t = i / sr, w = nz(); if (i % 900 === 0) sg = rr(.55, 1.45); sw += (sg - sw) * .0016; ph += W2 * (33 + 135 * exp(-t / .05)) / sr;
    let x = w * exp(-t / .0022) * 2.2 + sin(ph) * exp(-t / .266) * 1.92; if (t > t2) { const u = t - t2; p2 += W2 * (29 + 70 * exp(-u / .08)) / sr; x += sin(p2) * exp(-u / .37) * 1.11 + w * exp(-u / .006) * .5; }
    x += body(w, cf(230 + 3600 * exp(-t / .16), sr))[0] * (exp(-t / .2) * 2.3 + exp(-t / .75) * 1.5) * sw + mid(w, cf(620 + 900 * exp(-t / .1), sr))[1] * exp(-t / .13) * 1.5 + low(w, cf(120, sr))[0] * exp(-t / .89) * 3.18 * sw; mono[i] = tanh(x * (.75 + .75 * exp(-t / .12)));
  }
  return [[.031, .067, .113], [.041, .059, .131]].map((D, ch) => { // each ear hears its own echoes, fire and scrap
    const a = new Float32Array(n), d = D.map(q => q * sr | 0), hp = svf(1); let k = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, w = nz(); let x = mono[i] + (i > d[0] ? mono[i - d[0]] * .34 : 0) + (i > d[1] ? mono[i - d[1]] * .24 : 0) + (i > d[2] ? mono[i - d[2]] * .2 : 0); if (random() < 46 * exp(-t / .9) / sr) k = random() ** 2; k *= .9955; x += hp(w, cf(1900, sr))[1] * k * .9 * min(1, t / .1);
      for (const q of scrap) if (t > q.at && t < q.at + q.d * 6) { const u = t - q.at; x += (sin(W2 * q.f * u) * .76 + sin(W2 * q.f * 1.53 * u) * .43 + w * 1.12) * exp(-u / q.d) * q.v * (ch ? q.p : 1 - q.p); } a[i] = tanh(x * .82) * min(1, t / .0004) * (t > len - .7 ? (len - t) / .7 : 1); }
    return a;
  });
}
// What a big explosion does to the floor: a long note falling through the bottom of the scale, shoved twice more as the
// fireball breathes, with enough dirt on top for small speakers to suggest what they cannot play.
export function quake(sr) {
  const n = sr * 3 | 0, a = new Float32Array(n), low = svf(1), hits = [[0, 1, 104], [rr(.15, .19), .85, 66], [rr(.42, .55), .6, 48]], ph = [0, 0, 0]; let wob = 1, to = 1;
  for (let i = 0; i < n; i++) { const t = i / sr; if (i % 1300 === 0) to = rr(.5, 1.5); wob += (to - wob) * .0012; let x = 0; hits.forEach(([at, v, top], j) => { if (t < at) return; const u = t - at; ph[j] += W2 * (34 + top * exp(-u / .06)) / sr; x += (sin(ph[j]) + sin(ph[j] * 2 + .5) * .51 * exp(-u / .3) + sin(ph[j] * 3) * .2 * exp(-u / .18)) * v * exp(-u / .488) * min(1, u / .003); }); x += low(nz(), cf(105, sr))[0] * exp(-t / 1) * 4.2 * wob; a[i] = tanh(x * 1.32); }
  return fade(a, sr, 500);
}
// The tank's main gun: a slap, a very deep push, and the breech clanking shut behind it.
export function cannon(sr) {
  const n = sr * 1.7 | 0, a = new Float32Array(n), body = svf(.9), low = svf(1.1), C = [410, 655, 1090, 1720]; let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, w = nz(); ph += W2 * (36 + 150 * exp(-t / .032)) / sr; let x = w * exp(-t / .003) * 2.4 + sin(ph) * exp(-t / .177) * 2.29 + body(w, cf(260 + 3400 * exp(-t / .055), sr))[0] * (exp(-t / .1) * 2.6 + exp(-t / .4)) + low(w, cf(140, sr))[0] * exp(-t / .5) * 2.4; x = tanh(x * 1.15);
    for (const [at, v] of [[.3, .24], [.41, .36]]) if (t > at) { const u = t - at; C.forEach((f, k) => { x += sin(W2 * f * u) * exp(-u / (.05 / (1 + k * .4))) * v * .5; }); x += w * exp(-u / .005) * v; } a[i] = x * min(1, t / .00042); }
  return fade(a, sr, 200);
}
// Our own plane taking a hit: the hull buckles and rattles.
export function hull(sr) {
  const n = sr * 1.5 | 0, a = new Float32Array(n), F = [71, 109, 166, 251, 397, 613]; let b = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, w = nz(), bend = 1 - .14 * (1 - exp(-t / .35)); b += (w - b) * .12; let x = w * exp(-t / .006) * 1.6 + b * exp(-t / .16) * 4; F.forEach((f, k) => { x += sin(W2 * f * bend * t + sin(W2 * 6.3 * t) * .6) * exp(-t / (.432 / (1 + k * .4))) * .75; });
    const u = (t * 29 + 3 * (1 - exp(-t / .21))) % 1;
    x += w * exp(-u * 8) * exp(-t / .357) * .76;
    a[i] = tanh(x * 1.47) * .85 * min(1, t / .0004);
  }
  return fade(a, sr, 60);
}
// The roll of thunder left hanging when the trigger is let go.
export function tail(sr) {
  const n = sr * 1.5 | 0, mk = () => { const a = new Float32Array(n); let b = 0; for (let i = 0; i < n; i++) { const t = i / sr; b += (nz() - b) * (.3 * exp(-t / .16) + .025); const slap = 1 + .95 * exp(-(((t - .136) / .03) ** 2)) + .5 * exp(-(((t - .32) / .05) ** 2)); a[i] = tanh(b * 5 * exp(-t / .301) * slap) * .7 * min(1, t / .004); } return fade(a, sr, 80); }; return [mk(), mk()];
}
export const crush = (() => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = tanh(x * 5) * .86 + sin(x * 19) * .1; } return c; })();
