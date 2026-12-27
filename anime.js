// The show on the kitchen TV: cel-shaded, inked, and animated on twos like the real thing.
import { TAU, clamp, lerp } from './core.js';

const INK = '#1a1012', SK = ['#fccf9e', '#dd9462'], USK = ['#c78b55', '#8f5930'], BLK = ['#17151c', '#0b0a0f'], RED = ['#dc3028', '#98171d'], W = 768, H = 432;
const cache = new Map(), P2 = d => { if (typeof d !== 'string') return d; let p = cache.get(d); if (!p) { if (cache.size > 1600) cache.clear(); cache.set(d, p = new Path2D(d)); } return p; };
const moved = new Map(), minus = (d, dx, dy) => { const id = typeof d === 'string' ? d + dx + ',' + dy : 0; let q = id && moved.get(id); if (!q) { q = new Path2D(); q.rect(-3000, -3000, 6000, 6000); q.addPath(P2(d), new DOMMatrix([1, 0, 0, 1, dx, dy])); if (id) { if (moved.size > 1600) moved.clear(); moved.set(id, q); } } return q; };
// one shape, two flat tones, a hard edge between them, then the ink line
const cel = (c, d, [a, b], lw = 3, dx = -7, dy = -6) => { const p = P2(d); c.fillStyle = a; c.fill(p); if (dx || dy) { c.save(); c.clip(p); c.fillStyle = b; c.fill(minus(d, dx, dy), 'evenodd'); c.restore(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.stroke(p); } };
const flat = (c, d, f, lw = 0) => { const p = P2(d); c.fillStyle = f; c.fill(p); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(p); } };
const mir = (c, f) => { f(1); c.save(); c.scale(-1, 1); f(-1); c.restore(); };
// a pen stroke that swells in the middle and tapers at both ends
const pen = (c, x0, y0, cx, cy, x1, y1, w = 3, col = INK, one = 0) => { const A = [], B = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1, a = 2 * u * (cx - x0) + 2 * t * (x1 - cx), b = 2 * u * (cy - y0) + 2 * t * (y1 - cy), l = Math.hypot(a, b) || 1, k = w / 2 * (one ? 1 - t : Math.sin(Math.PI * (t * .96 + .02)) ** .7); A.push([x - b / l * k, y + a / l * k]); B.push([x + b / l * k, y - a / l * k]); } c.fillStyle = col; c.beginPath(); A.concat(B.reverse()).forEach(q => c.lineTo(...q)); c.fill(); };
const oval = (c, x, y, a, b, f, lw = 0, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fillStyle = f; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
const put = (c, x, y, s, r, f) => { c.save(); c.translate(x, y); if (r) c.rotate(r); c.scale(s, s); f(); c.restore(); };
const limb = (c, pts, w0, w1, col) => { // tapered arm or leg through a bend
  const [[x0, y0], [cx, cy], [x1, y1]] = pts, A = [], B = []; for (let i = 0; i <= 16; i++) { const t = i / 16, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1, a = 2 * u * (cx - x0) + 2 * t * (x1 - cx), b = 2 * u * (cy - y0) + 2 * t * (y1 - cy), l = Math.hypot(a, b) || 1, k = lerp(w0, w1, t) * (1 + .12 * Math.sin(t * Math.PI)); A.push([x - b / l * k, y + a / l * k]); B.push([x + b / l * k, y - a / l * k]); }
  const p = new Path2D(); A.concat(B.reverse()).forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); p.closePath(); cel(c, p, col, 3, -w0 * .5, -w0 * .42);
};
const txt = (c, s, x, y, z, col = '#fff', o = INK, w = 8, f = 'Bungee') => { c.font = `${z}px ${f}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (w) { c.lineWidth = w; c.strokeStyle = o; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y); };
const sub = (c, s) => txt(c, s, W / 2, 398, 27, '#fff', '#0c0a10', 7, '"Trebuchet MS",Verdana,Arial,sans-serif');
const JP = '"Hiragino Kaku Gothic StdN","Yu Gothic","Noto Sans JP","Noto Sans CJK JP",Meiryo,sans-serif', kana = (c, s, x, y, z, r, a = '#fff', b = '#d11a1f') => put(c, x, y, 1, r, () => { c.font = `900 ${z}px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'miter'; c.miterLimit = 3; c.transform(1, 0, -.18, 1, 0, 0); for (const [w, k] of [[z * .3, '#0c0a10'], [z * .17, b]]) { c.lineWidth = w; c.strokeStyle = k; c.strokeText(s, 0, 0); } c.fillStyle = a; c.fillText(s, 0, 0); });
let sd = 1; const seed = n => { sd = (n * 7919 + 13) % 233280; }, rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
// ---------- effects ----------
const focus = (c, x, y, col, n, r0, t, w = .02) => { seed(Math.floor(t * 12) + n); c.fillStyle = col; c.beginPath(); for (let i = 0; i < n; i++) { const a = (i + rnd()) / n * TAU, k = w * (.25 + rnd() * 1.2), r = r0 * (.8 + rnd() * .75); c.moveTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a - k) * 1100, y + Math.sin(a - k) * 1100); c.lineTo(x + Math.cos(a + k) * 1100, y + Math.sin(a + k) * 1100); } c.fill(); };
const streaks = (c, t, col, n, up, v = 2400) => { seed(n + 3); c.fillStyle = col; for (let i = 0; i < n; i++) { const a = rnd(), l = 120 + rnd() * 340, w = 1 + rnd() * 5, q = ((rnd() * 1500 + t * v) % 1500) - 420; c.beginPath(); if (up) { const x = a * W, y = H - q; c.moveTo(x, y); c.lineTo(x + w, y + l / 2); c.lineTo(x, y + l); c.lineTo(x - w, y + l / 2); } else { const y = a * H; c.moveTo(q, y); c.lineTo(q + l / 2, y - w); c.lineTo(q + l, y); c.lineTo(q + l / 2, y + w); } c.fill(); } };
const grad = (c, L) => { const g = c.createLinearGradient(0, 0, 0, H); L.forEach(([o, k]) => g.addColorStop(o, k)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const plates = new Map(), plate = (id, w, h, f) => { let p = plates.get(id); if (!p) { p = document.createElement('canvas'); p.width = w; p.height = h; const c = p.getContext('2d'); c.lineJoin = 'round'; f(c, w, h); plates.set(id, p); } return p; };
const cumulus = (c, x, y, s, sh = '#a9c8ea', mid = '#dcebf9') => { // towering summer cloud, painted in three flats
  seed(Math.round(x + y * 3)); const B = []; for (let i = 0; i < 26; i++) { const a = rnd(), k = Math.sin(a * Math.PI); B.push([x + (a - .5) * 300 * s, y - rnd() * 150 * s * k, (24 + rnd() * 34) * s * (.6 + k * .6)]); } for (const [col, dx, dy, m] of [[sh, 0, 0, 1], [mid, -5, -8, .93], ['#ffffff', -12, -18, .8]]) { c.fillStyle = col; for (const [a, b, r] of B) { c.beginPath(); c.arc(a + dx * s, b + dy * s, r * m, 0, TAU); c.fill(); } } };
const daySky = () => plate('day', 1536, 432, (c, w) => { const g = c.createLinearGradient(0, 0, 0, 340); g.addColorStop(0, '#0b56b8'); g.addColorStop(.55, '#3f9be8'); g.addColorStop(1, '#c4ecfb'); c.fillStyle = g; c.fillRect(0, 0, w, 432); for (const [x, y, s] of [[150, 330, 1.15], [470, 350, .8], [800, 325, 1.35], [1130, 350, .9], [1400, 335, 1.1]]) cumulus(c, x, y, s); c.fillStyle = 'rgba(255,255,255,.55)'; for (const [x, y, l] of [[250, 60, 210], [330, 84, 120], [900, 50, 260], [1260, 96, 170]]) { c.beginPath(); c.ellipse(x, y, l, 5, -.05, 0, TAU); c.fill(); } });
const sunset = () => plate('sunset', W, H, c => { const g = c.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#6a2a7a'); g.addColorStop(.4, '#e2553f'); g.addColorStop(.8, '#ffb347'); g.addColorStop(1, '#ffe9a0'); c.fillStyle = g; c.fillRect(0, 0, W, H); cumulus(c, 110, 262, .85, '#a4456a', '#f0785a'); cumulus(c, 690, 268, .95, '#a4456a', '#f0785a'); const q = c.createRadialGradient(384, 236, 30, 384, 236, 280); q.addColorStop(0, 'rgba(255,250,214,1)'); q.addColorStop(.28, 'rgba(255,240,170,.95)'); q.addColorStop(.3, 'rgba(255,220,130,.5)'); q.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); });
const sea = (c, y, t, [a, b, f]) => { c.fillStyle = a; c.fillRect(0, y, W, H - y); seed(5); for (let i = 0; i < 70; i++) { const k = rnd(), yy = y + 6 + k * k * (H - y), l = 14 + k * 90, x = ((rnd() * 900 + t * (14 + k * 50)) % 960) - 90; c.fillStyle = i % 3 ? b : f; c.beginPath(); c.ellipse(x, yy, l, 1 + k * 4, 0, 0, TAU); c.fill(); } c.fillStyle = f; c.fillRect(0, y, W, 2.5); };
const DAY = ['#1565b4', '#2f8bd6', '#e9f8ff'], DUSK = ['#8a3350', '#d8653f', '#ffe6a0'];
const impact = (c, x, y, t, inv) => { c.fillStyle = inv ? '#000' : '#fff'; c.fillRect(0, 0, W, H); focus(c, x, y, inv ? '#fff' : '#000', 70, 70, t, .03); };
const puff = (c, x, y, r, col = ['#f6f1e6', '#c9bda8']) => { const p = new Path2D(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; p.moveTo(x + Math.cos(a) * r * .55 + r * .52, y + Math.sin(a) * r * .4); p.arc(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .4, r * .52, 0, TAU); } c.lineWidth = 6; c.strokeStyle = INK; c.stroke(p); c.fillStyle = col[1]; c.fill(p); c.fillStyle = col[0]; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; c.beginPath(); c.arc(x + Math.cos(a) * r * .55 - r * .1, y + Math.sin(a) * r * .4 - r * .13, r * .43, 0, TAU); c.fill(); } };

// ---------- faces ----------
const FACE = 'M-41-20Q-43 10-36 27Q-24 48-7 55Q0 57 7 55Q24 48 36 27Q43 10 41-20Q30-52 0-52Q-30-52-41-20Z';
const eye = (c, x, y, w, h, o = {}) => { // white, iris, two catchlights, and a heavy upper lid
  const k = o.look || 0, s = x < 0 ? -1 : 1, p = o.sharp ? `M${x - w} ${y - (s < 0 ? h * .5 : -h * .05) + (s < 0 ? 0 : 0)}Q${x} ${y - h * 1.05} ${x + w} ${y - (s < 0 ? -h * .05 : h * .5)}Q${x + w * .8} ${y + h * .85} ${x} ${y + h * .85}Q${x - w * .8} ${y + h * .85} ${x - w} ${y - (s < 0 ? h * .5 : -h * .05)}Z` : `M${x - w} ${y}Q${x - w} ${y - h} ${x} ${y - h}Q${x + w} ${y - h} ${x + w} ${y}Q${x + w} ${y + h} ${x} ${y + h}Q${x - w} ${y + h} ${x - w} ${y}Z`;
  flat(c, p, '#fff'); c.save(); c.clip(P2(p)); c.fillStyle = 'rgba(120,130,170,.38)'; c.fillRect(x - w, y - h, w * 2, h * .5); const r = o.r || w * .62; if (o.iris) { oval(c, x + k * w * .4, y + h * .1, r, r * 1.25, o.iris[1]); oval(c, x + k * w * .4, y + h * .3, r * .8, r * .85, o.iris[0]); oval(c, x + k * w * .4, y + h * .08, r * .45, r * .6, INK); } else oval(c, x + k * w * .4, y, r, r * 1.08, INK); oval(c, x + k * w * .4 - r * .35, y - r * .45, r * .34, r * .42, '#fff'); if (r > 4) oval(c, x + k * w * .4 + r * .35, y + r * .5, r * .16, r * .18, '#fff'); c.restore();
  c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(P2(p)); if (o.sharp) pen(c, x - s * w * 1.05, y + h * .05, x, y - h * 1.25, x + s * w * 1.12, y - h * .5, 5.5); else pen(c, x - w * 1.05, y - h * .25, x, y - h * 1.42, x + w * 1.05, y - h * .25, 5); if (o.lash) for (const [a, b] of [[1.0, .55], [1.22, .3], [1.3, .02]]) pen(c, x + s * w * .75, y - h * .5, x + s * w * a, y - h * (b + .35), x + s * w * (a + .3), y - h * (b + .5), 3.2, INK, 1);
};
const mouths = {
  grin(c) { cel(c, 'M-27 25Q0 38 27 25Q29 31 25 37Q15 50 0 50Q-15 50-25 37Q-29 31-27 25Z', ['#fff', '#cfd3e6'], 2.6, 0, -5); pen(c, -25, 34, 0, 46, 25, 34, 2.4); for (const x of [-15, -5, 5, 15]) { c.lineWidth = 1.2; c.strokeStyle = 'rgba(40,30,50,.55)'; c.beginPath(); c.moveTo(x, 30); c.lineTo(x * .92, 48); c.stroke(); } pen(c, -30, 19, -34, 26, -27, 32, 3); pen(c, 30, 19, 34, 26, 27, 32, 3); },
  laugh(c) { const m = 'M-26 20Q0 27 26 20Q33 50 0 53Q-33 50-26 20Z'; flat(c, m, '#5c0d14', 2.8); c.save(); c.clip(P2(m)); oval(c, 0, 52, 17, 12, '#e8686c'); oval(c, 0, 57, 17, 12, '#c84a55'); flat(c, 'M-28 18Q0 26 28 18L26 28Q0 33-26 28Z', '#fff'); c.restore(); c.lineWidth = 2.8; c.strokeStyle = INK; c.stroke(P2(m)); pen(c, -31, 15, -35, 22, -28, 28, 3); pen(c, 31, 15, 35, 22, 28, 28, 3); },
  shut(c) { pen(c, -14, 36, 0, 40, 14, 35, 3.4); }, smile(c) { pen(c, -13, 32, 0, 43, 14, 31, 3.4); },
  teeth(c) { cel(c, 'M-22 27Q0 21 22 27Q24 36 21 41Q0 46-21 41Q-24 36-22 27Z', ['#fff', '#cfd3e6'], 2.6, 0, -4); pen(c, -21, 34, 0, 32, 21, 34, 2.4); for (const x of [-12, -4, 4, 12]) { c.lineWidth = 1.4; c.strokeStyle = INK; c.beginPath(); c.moveTo(x, 25); c.lineTo(x, 43); c.stroke(); } },
  scream(c, t = 0) { const w = Math.sin(t * 40) * 1.5, m = `M-24 18Q0 8 26 18Q${36 + w} 62 0 ${72 + w}Q${-36 - w} 62-24 18Z`; flat(c, m, '#5c0d14', 3); c.save(); c.clip(P2(m)); flat(c, 'M-26 12Q0 6 28 12L26 25Q0 18-24 25Z', '#fff'); oval(c, 0, 72, 21, 19, '#e8686c'); c.restore(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(P2(m)); },
};
// ---------- the captain ----------
// The brim curves behind the ears. The hat and the fringe react separately to the wind.
function hat(c, wind) {
  put(c, 0, wind, 1, wind * .009, () => {
    const crown = 'M-52-31C-51-77-33-94-3-96Q45-99 53-39L38-26Z';
    const brim = 'M-85 3C-80-37-39-64-4-65C43-68 78-32 85 1Q90 20 69 29C35 46-37 44-69 30Q-89 21-85 3Z';
    cel(c,crown,['#eab75e','#b97932'],1.7,-8,-6);
    cel(c,'M-49-55Q-4-85 49-56L52-41Q0-64-52-41Z',['#bf2425','#821a1d'],1.4,-9,-2);
    cel(c,brim,['#f4c76b','#b4783c'],1.75,-4,-4);
    flat(c,'M-82 7C-56-66 45-86 82 6C65 48-64 49-82 7Z','#b77a3d');
    flat(c,'M-71 8C-42-54 38-61 70 10Q11 38-71 8Z','#82502d');
    // Short paired stitches follow the weave. Fixed positions keep the ink stable across cels.
    for (let i=0;i<92;i++) {
      const a = i*2.39996, d = i%4, x = Math.sin(a)*(79-d*4);
      const y = -10-Math.cos(a)*(Math.cos(a)>0?50-d*3:46-d*4);
      pen(c,x,y,x-1.8,y+2,x-1.5,y+4.7,.94,'#70451f');
    }
    for (let i=0;i<26;i++) {
      const x = (i*31%76)-38, y = -91+x*x*.014+(i%4)*4;
      pen(c,x,y,x-1.3,y+2,x-1,y+4,1,'#76451e');
    }
    pen(c,-74,-16,-17,-95,62,-34,2.1,'#ffe4a6');
    pen(c,-50,-46,-10,-79,50,-48,1.35);
  });
}
function luffyHead(c, { mouth = 'grin', eyes = 'open', look = 0, brow = 0, wind = 0, t = 0 } = {}) {
  const w = wind * Math.sin(t*9) * 4;
  hat(c,w*.6);
  flat(c,`M-46 15L-52-4L-61-1Q-57-11-50-23L-59-19Q-46-42-33-42L-38-48L-15-46L-11-55L-5-49L6-53L23-46L29-51L35-43Q48-40 56-25L49-27L${61+w} 1L50-7L54 13L45 9L32 29H-32Z`,'#100e11',1.3);
  mir(c, () => {
    cel(c,'M-35 5C-49-9-52 5-46 16Q-42 25-34 22Z',SK,1.45,-2,-3);
    pen(c,-45,6,-41,4,-40,15,1.2); pen(c,-42,11,-46,13,-40,18,1);
  });
  const jaw = 'M-36-24Q-39-5-34 22Q-32 32-23 38L-6 48Q0 51 6 48L24 38Q34 32 35 19L37-23Q12-51-36-24Z';
  cel(c,jaw,['#f6c5a0','#d58f6a'],1.65,-4,-2);
  c.save(); c.clip(P2(jaw));
  flat(c,'M-42-48H44L36-2Q14-18-2-14L-29-6L-38 8Z','#dd9972');
  if (eyes === 'shadow') flat(c,'M-50-60H50V14Q0 24-50 14Z','#42202c');
  c.restore();
  if (eyes !== 'shadow') {
    const blink = t && Math.abs(t-2.67)<.054;
    for (const sign of [-1,1]) {
      const x=sign*18.5, h=eyes==='wide'?12.9:9.9;
      if (eyes==='happy' || blink) pen(c,x-10,9,x,-6,x+10,9,2.8);
      else {
        oval(c,x,5,11.15,h,'#fffdf9',1.05);
        oval(c,x+look*3,5,eyes==='wide'?2.1:2.94,eyes==='wide'?2.1:3,INK);
        pen(c,x-11,3,x,-h-2,x+11,3,1.2);
      }
      pen(c,sign*31,-9,sign*20,brow?-11:-16,sign*6,brow?-1:-6,brow?2.7:1.55);
    }
    if (brow) mir(c,()=>pen(c,6,-1,4,-3,3,-7,1.2));
  }
  // Short bridge, stitched scar under the left eye.
  pen(c,.2,3,-.1,13,-2,17,1.35); pen(c,-2,17,.1,18,2,17,1.35);
  pen(c,10,18,19,22,29,16,1.25);
  for (const x of [16,24]) pen(c,x-1,16,x,19,x+.8,22,1.35);
  if (mouth==='chew') {
    mir(c,()=>cel(c,'M-31 12Q-57 18-48 37Q-42 47-23 40Q-17 32-31 12Z',SK,1.7,3,-4));
    pen(c,-9,32,0,27,9,32,2);
  } else if (mouth==='grin' || mouth==='teeth') {
    const d = mouth==='grin' ? 'M-28 23Q-7 28 28 23L24 35Q0 44-25 35Z' : 'M-25 26Q-3 20 24 25L23 36Q0 33-23 38Z';
    cel(c,d,['#fffefc','#d2cadd'],1.55,0,-3);
    pen(c,-26,29,0,mouth==='grin'?34:27,25,29,1.2);
    for (const x of [-19,-13,13,19]) pen(c,x,25,x-1,29,x,31,.77);
    mir(c,()=>pen(c,29,21,31,23,29,27,1));
  } else if (mouth==='laugh') {
    put(c,0,4, .84+.07*Math.sin(t*18),0,()=>mouths.laugh(c));
  } else pen(c,-24,27,-4,37,24,26,1.5);
  flat(c,`M-42 8L-44-24L-35-38L-12-47L18-45L40-27L42 10L37 18L36-9L31-2L28-25L${22-w} -6Q22-21 13-34L${13-w} -1L-1-30L-3-19L-6-33L${-10-w} -8L-14-33Q-20-28-20-8L-25-16L-28-2L-33-13L-36 12Z`,'#100e11',1.1);
  for (const x of [-38,-27,-10,5,24,33]) pen(c,x,-34,x-4,-27,x-4-w,-19,1.7,'#2e2731');
  pen(c,-40,-28,-34,-46,-21,-49,1.2);
}
// Foreshortened hand reaching toward the audience, fingers curled under the thumb.
function pointAhead(c) {
  cel(c,'M-21 22Q-38 12-34-1L-28-18Q-26-24-16-21L-18-29Q-16-36-8-36L-20-71C-23-88-3-91 0-77L9-35Q22-28 24-17L32-24C42-32 52-19 43-10L26 7Q17 27 7 30Z',SK,1.65,-5,-8);
  flat(c,'M-17-65Q-9-76 1-68L7-37L-7-34Z','#dd865c');
  cel(c,'M-28-17Q-20-24-15-15L-9-3C-7 7-20 10-24 3L-27-5L-26 3Q-27 8-34 5Z',SK,1.4,-3,-4);
  cel(c,'M-14-25Q-9-34-1-23L7-9Q10-2 1 2L-6 1Z',SK,1.4,-4,-3);
  cel(c,'M4 2L26-17Q30-8 38-8L21 10Q11 11 4 2Z',SK,1.4,-3,-3);
  pen(c,-26,10,-11,19,10,13,1.6); pen(c,5,2,2,10,-6,11,1.1);
  for (const y of [-53,-38]) pen(c,-13,y,0,y+3,7,y-4,1.3);
  pen(c,29,-19,34,-14,38,-14,1.15);
}
const fist = (c, x, y, s = 1, r = 0, col = SK) => put(c, x, y, s, r, () => { cel(c, 'M-19-13Q-12-23 4-22Q21-22 23-9Q25 6 19 16Q8 23-7 21Q-19 17-20 4Z', col, 3, -5, -5); for (const y of [-10, 0, 10]) pen(c, 5, y, 14, y - 1, 23, y + 1, 2.6); pen(c, -16, -4, -4, -8, 3, 2, 3); });
function luffyBody(c, { legs = 0, run = 0 } = {}) {
  if (legs) mir(c, s => { const a = Math.sin(run) * 20 * s; limb(c, [[-22, 250], [-34 + a, 310], [-26 + a * .4, 372]], 14, 9, SK); cel(c, `M${-44 + a * .4} 370H${-14 + a * .4}Q${-10 + a * .4} 384-14 386H-52Q-54 376${-44 + a * .4} 370Z`, ['#9a6a38', '#6a4420'], 2.8, 0, -4); });
  cel(c,'M-13 35H13L15 60Q16 66 31 70L20 103H-20L-31 70Q-16 66-15 60Z',SK,1.7,-3,-6);
  flat(c,'M-13 41L0 49L13 41L14 56Q6 53-5 59L-13 55Z','#bf7553');
  cel(c,'M-55 76L-30 66Q0 81 30 66L55 76L38 142L34 193H-34L-38 142Z',SK,1.8,-8,-4);
  mir(c,()=>{
    pen(c,-20,76,-6,76,-3,82,1.15);
    pen(c,-32,107,-17,116,-4,110,1.3);
    for(const y of [135,153]) pen(c,-16,y,-9,y+3,-2,y,1.2);
  });
  pen(c,0,113,1,147,-1,176,1.3);
  flat(c,'M-27 83L-16 87L-15 91L-8 93L0 101L10 91L13 91L26 81L21 94L13 103L10 110L25 124L19 124L19 129L7 121L0 117L-12 124L-18 123L-22 128L-21 120L-8 110L-13 101L-18 100Z','#c68174',.85);
  mir(c, sign=>{
    cel(c,'M-20 60L-38 67Q-55 67-60 79L-54 114L-48 108L-44 139L-55 185L-52 209L-41 201L-25 207L-23 160L-29 106Q-35 86-20 60Z',['#ba2028','#801420'],1.85,sign>0?-7:7,-4);
    pen(c,-47,114,-39,142,-50,163,1.6,'#65131c');
    pen(c,-46,152,-38,141,-38,136,1.4,'#65131c');
    pen(c,-49,177,-47,167,-37,156,1.2,'#65131c');
    if(sign>0) for (const y of [96,119,142,165]) oval(c,y<122?-33:-29,y,3,3.4,'#f9d65b',1);
  });
  if (legs) { cel(c, 'M-38 194Q0 204 38 194L48 258L8 264L0 226L-8 264L-48 258Z', ['#3c74cc', '#234a92'], 3.2, -8, -3); mir(c, () => cel(c, 'M-52 252Q-28 262-6 256L-6 270Q-30 276-53 266Z', ['#fff', '#b9c4da'], 2.6, 0, -4)); } cel(c, 'M-38 184Q0 196 38 184L41 206Q0 218-41 206Z', ['#f8cf3e', '#c78a1c'], 2, -8, -4);
  for (const y of [191,196,201]) pen(c,-35,y,0,y+6,32,y-1,1.1,'#936016');
  cel(c,'M24 188L41 181Q42 213 55 250L34 258L29 235Z',['#f5cd46','#c78a1c'],1.6,-6,-4);
  pen(c,33,196,35,222,45,246,1.3,'#9e6b1d');
}
// ---------- the sniper ----------
function usoppHead(c, { face = 'brag', t = 0, wind = 0 } = {}) {
  const w = wind * Math.sin(t * 11) * 8 - wind * 16, B = [[-42, -14, 18], [-52, 6, 19], [-54, 28, 18], [-44, 46, 17], [42, -14, 18], [52, 6, 19], [54, 28, 18], [44, 46, 17], [-30, -30, 17], [30, -30, 17]]; for (const [g, f] of [[3, INK], [0, BLK[0]]]) { c.fillStyle = f; for (const [x, y, r] of B) { c.beginPath(); c.arc(x + w * (y + 40) / 80, y, r + g, 0, TAU); c.fill(); } } for (const [x, y] of [[-48, 0], [-50, 24], [-40, 44], [48, 0], [50, 24], [42, 44]]) { const q = x + w * (y + 40) / 80; pen(c, q - 9, y + 3, q - 5, y - 11, q + 8, y - 5, 4, '#4d4a68'); }
  cel(c, 'M-40-20Q-43 12-34 32Q-22 54-6 60Q0 62 6 60Q22 54 34 32Q43 12 40-20Q30-52 0-52Q-30-52-40-20Z', USK, 3.2, -9, -5); const big = face === 'scream' || face === 'sweat';
  if (face === 'dizzy') { c.lineWidth = 3.4; c.strokeStyle = INK; for (const x of [-17, 16]) { oval(c, x, 0, 13, 14, '#fff', 2.4); c.beginPath(); for (let a = 0; a < 15; a += .4) c.lineTo(x + Math.cos(a + t * 6) * a * .72, Math.sin(a + t * 6) * a * .8); c.stroke(); } } else if (big) for (const x of [-18, 17]) { const k = face === 'scream' ? 1.25 : 1; oval(c, x, -3, 14 * k, 18 * k, '#fff', 3); oval(c, x + 1, -2, 2.8, 3, INK); pen(c, x - 13, 14 * k, x, 20 * k, x + 13, 14 * k, 2.4); } else for (const x of [-17,16]) {
    oval(c,x,-2,11,10,'#fff',1.25);
    oval(c,x+2,-2,2.35,2.6,INK);
    pen(c,x-13,-3,x-3,-18,x+11,-6,1.6);
    for(let i=-1;i<=1;i++) pen(c,x+i*5,-11,x+i*6,-14,x+i*7,-16,1.1);
  }
  if (face === 'brag') { pen(c, -32, -17, -18, -28, -7, -19, 6); pen(c, 32, -17, 18, -28, 7, -19, 6); } else { pen(c, -34, -20, -20, -31, -8, -33, 6); pen(c, 34, -20, 20, -31, 8, -33, 6); }
  if (face === 'scream') { mouths.scream(c, t); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const q = (t * 2.4 + i / 3) % 1; put(c, k * (34 + q * 60), -14 - q * 50, 1, k * .9, () => cel(c, 'M0-12Q9 2 0 9Q-9 2 0-12Z', ['#c9f0ff', '#6fc0ee'], 2, 0, 0)); } } else if (face === 'brag') { cel(c, 'M-20 28Q2 36 25 26Q27 46 3 50Q-19 48-20 28Z', ['#fff', '#cfd3e6'], 2.6, 0, -5); pen(c, -18, 38, 3, 44, 24, 36, 2.2); pen(c, -8, 54, 2, 58, 12, 53, 2.4); } else { c.lineWidth = 3.6; c.strokeStyle = INK; c.beginPath(); for (let x = -16; x <= 18; x += 6) c.lineTo(x, 38 + ((x + 16) / 6 % 2 ? 4 : -3) + (big ? Math.sin(t * 50) : 0)); c.stroke(); } if (face === 'sweat') { for (const [x, y] of [[-34, -30], [-26, 30], [36, -24]]) put(c, x, y + (t * 22 % 9), 1, 0, () => cel(c, 'M0-9Q7 1 0 7Q-7 1 0-9Z', ['#c9f0ff', '#6fc0ee'], 1.8, 0, 0)); for (let x = -26; x <= 26; x += 7) pen(c, x, -30, x, -22, x, -14, 1.8, '#3a5a9a'); }
  // The nose sweeps up at the tip. Keep the lower contour clear of the mouth.
  cel(c,'M-5 7Q30 9 69-4C80-8 84 3 75 7Q36 21-2 18Q-9 15-5 7Z',USK,1.85,-1,-4);
  pen(c,7,9,37,8,70,-2,1.5,'#f8cc98');
  pen(c,2,16,-3,14,-4,18,1.6);
  const scarf = 'M-44-23Q-52-62-6-68Q44-74 46-26Q11-36-44-23Z';
  cel(c,scarf,['#cfb250','#957434'],2,-6,-5);
  c.save(); c.clip(P2(scarf));
  for (let x=-80;x<80;x+=14) {
    pen(c,x,-72,x+21,-53,x+32,-16,1.5,'#695233');
    pen(c,x,-75,x-12,-48,x-37,-12,1.5,'#695233');
  }
  c.restore();
  pen(c,-42,-28,-9,-39,43,-30,2,'#695233');
  for(let i=0;i<5;i++) pen(c,-9+i*4,56,-8+i*4,61,-7+i*4,64,1.6);
  oval(c,-39,-1,6,12,'#cd9d43',1.7); oval(c,-39,-1,3.2,8,'#755037',1);
  if (face === 'dizzy') { cel(c, 'M-12-64Q-14-92 6-92Q24-90 20-62Z', ['#f4907c', '#c65a50'], 2.8, -5, -4); for (let q = 0; q < 4; q++) { const a = t * 4 + q / 4 * TAU; star(c, Math.cos(a) * 62, -76 + Math.sin(a) * 15, 11); } }
}
const star = (c, x, y, r) => { const p = new Path2D(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, k = i % 2 ? r * .45 : r; i ? p.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) : p.moveTo(x, y - r); } p.closePath(); cel(c, p, ['#ffe75a', '#e0a020'], 2.4, -2, -2); };
function usoppBody(c, { arms = 'hips', t = 0, cape = 0 } = {}) {
  if (cape) { const w = Math.sin(t * 8) * 12; cel(c, `M-40 70Q${-120 + w} 110 ${-168 + w} ${216 + w}Q${-120 - w} ${196 - w}-92 ${214 + w}Q-60 200-30 206Z`, ['#f0dfae', '#bd9f64'], 3, -10, -8); }
  const F = Math.sin(t * 26) * 34, A = arms === 'flail' ? [[[-44, 84], [-104, 60 + F], [-124, -12 + F * 1.5]], [[44, 84], [104, 60 - F], [124, -12 - F * 1.5]]] : arms === 'thumb' ? [[[-44, 84], [-86, 130], [-48, 166]], [[44, 84], [98, 110], [104, 40]]] : [[[-44, 84], [-116, 128], [-42, 170]], [[44, 84], [116, 128], [42, 170]]];
  cel(c, 'M-14 44H14L17 76H-17Z', [USK[1], USK[1]], 3, 0, 0); limb(c, A[0], 14, 10, USK); cel(c, 'M-50 76Q-22 66 0 68Q22 66 50 76Q50 116 36 146L34 200H-34L-36 146Q-50 116-50 76Z', USK, 3.2, -12, 0); pen(c, -28, 108, -13, 118, -3, 107, 2.6); pen(c, 28, 108, 13, 118, 3, 107, 2.6); cel(c, 'M-26 116H26L38 206H-38Z', ['#8a5c28', '#5a3814'], 3, -9, 0); mir(c, () => { cel(c, 'M-42 72L-28 69L-18 118H-30Z', ['#8a5c28', '#5a3814'], 2.8, -3, 0); oval(c, -23, 122, 5, 5, '#ffd84a', 2); }); cel(c, 'M-38 168Q0 180 38 168V184Q0 196-38 184Z', ['#f5edd6', '#c0b48e'], 2.8, 0, -5); cel(c, 'M22 172h32v32h-32z', ['#e8bc42', '#b07e1c'], 2.8, -6, -5); limb(c, A[1], 14, 10, USK);
  for (const q of A) fist(c, q[2][0], q[2][1], .82, 0, USK); if (arms === 'thumb') cel(c, 'M94 30Q92 4 102 3Q113 4 112 30Z', USK, 2.8, -4, 0);
}
// ---------- the crew, head and shoulders ----------
const bust = (c, col, skin = SK, wide = 1) => { cel(c, 'M-13 42H13L16 74H-16Z', [skin[1], skin[1]], 3, 0, 0); const d = `M${-58 * wide} 88Q${-46 * wide} 70-15 68Q0 80 15 68Q${46 * wide} 70 ${58 * wide} 88L${50 * wide} 230H${-50 * wide}Z`; cel(c, d, col, 3.2, -14, -4); };
const CREW = {
  zoro(c, { shock } = {}) {
    const skin = ['#e7ad79','#b87853'], shirt = ['#f1ebd6','#b9b9ad'];
    bust(c,shirt,skin,1.16);
    cel(c,'M-18 42H18L21 64L36 70L13 94L8 119L-10 104L-32 71L-18 62Z',skin,1.7,-6,-4);
    cel(c,'M-37 66L-15 92L4 102L6 129L-10 122L-16 94L-38 80Z',shirt,1.6,-3,0);
    for (const y of [104,115,124]) oval(c,-4,y,2,2,INK);
    mir(c,()=>cel(c,'M-34 1Q-53-10-45 13Q-41 23-32 21Z',skin,1.6,-3,-2));
    cel(c,'M-36-29L-34 19L-28 34L-8 50H9L28 34L35 16V-27Z',skin,2,-6,-3);
    mir(c,()=>{
      flat(c,'M-30-1L-7 3Q-14 11-26 6Z','#fff',1.5);
      oval(c,-17,3,2.5,shock?3.7:2.3,INK);
      pen(c,-34,-10,-23,-11,-5,0,3.4);
      pen(c,-28,8,-20,12,-13,9,1.1);
    });
    flat(c,'M1 2L-4 20L4 18L0 15Z','#a86c48',1);
    cel(c,'M-19 30Q0 34 23 25Q21 36-7 35Z',['#fff','#d6cfc1'],1.35,0,-1);
    flat(c,'M-41-4L-47-18L-42-21L-53-28L-45-31L-51-40L-35-36L38-31L44-20L37-1L34-11L-32-12Z','#478649',1.7);
    cel(c,'M-42-15Q-44-54-15-55Q30-62 42-37L40-9Q-5-19-42-15Z',['#14281a','#060d0a'],2,-5,-4);
    flat(c,'M-40-13L-53-8L-59 9L-50 7L-54 25L-44 20L-38-6Z','#182c1e',1.5);
    pen(c,-35,-23,5,-22,28,-17,1.4,'#415741');
    for(let i=0;i<3;i++) {
      const x=36+i*4;
      oval(c,x,17,2.3,3,'#ffe065',1);
      cel(c,`M${x-1} 18h2l1 18h-4z`,['#ffd65a','#bc7517'],.85,-1,0);
    }
  },
  nami(c) { const h = ['#f16a35', '#af3422']; cel(c, 'M-40-34Q-55-5-44 30L-54 58L-33 47L-38 65L-21 56L27 59L41 67L37 52L53 60L44 25Q55-11 40-34Z', h, 3.2, -10, -4); bust(c, ['#f7f9ff', '#a8bbe0'], SK, .82); pen(c, -44, 112, 0, 124, 44, 112, 7, '#3f7ed8'); pen(c, -43, 132, 0, 144, 43, 132, 7, '#3f7ed8'); cel(c, 'M-38-20Q-40 10-31 28Q-18 48-5 55Q0 57 5 55Q18 48 31 28Q40 10 38-20Q28-50 0-50Q-28-50-38-20Z', SK, 3, -8, -5); for (const x of [-16, 16]) eye(c, x, 5, 10.5, 13, { iris: ['#c97a3a', '#6a3214'], r: 7.5, lash: 1 }); mir(c, () => pen(c, -27, -14, -17, -20, -8, -15, 3)); pen(c, -1, 19, 3, 21, -1, 23, 2); mouths.smile(c); oval(c, -27, 24, 6, 3, 'rgba(240,110,90,.45)'); oval(c, 27, 24, 6, 3, 'rgba(240,110,90,.45)'); cel(c, 'M-43 26Q-54-52 0-58Q54-52 43 26Q38 4 32-14Q20-20 10-38Q-4-14-30-10Q-38 6-43 26Z', h, 3, -8, -5); for (const x of [-25,-17,-8,0,10,19,26]) {
      const end=x-12;
      cel(c,`M${x} -47Q${end} -32 ${end} -6L${x+5} -36Z`,h,0,-2,-1);
      pen(c,x,-47,end,-29,end,-6,1);
      pen(c,x+2,-45,end+5,-40,end+3,-29,2,'#ffbd7c');
    }
    flat(c,'M-38 78L-20 67L0 99L18 69L39 76L33 101L-34 101Z','#202553',1.3); },
  sanji(c) { bust(c, ['#23253a', '#10111e']); cel(c, 'M-15 70L0 150L15 70Q0 82-15 70Z', ['#6f9fe0', '#3f69ac'], 2.8, -5, 0); cel(c, 'M-5 80H5L9 146L0 156L-9 146Z', ['#1a1a24', '#0c0c12'], 2.2, 0, 0); mir(c, () => cel(c, 'M-15 68L-34 76L-16 126L-4 104Z', ['#2c2f48', '#161828'], 2.6, -4, 0)); cel(c, FACE, SK, 3.2, -9, -5); eye(c, -16, 5, 11, 9, { sharp: 1, iris: ['#4a8fd0', '#1c3c68'], r: 5 }); pen(c, -30, -10, -20, -18, -6, -13, 4); c.lineWidth = 2.6; c.strokeStyle = INK; c.beginPath(); for (let a = 0; a < 8; a += .4) c.lineTo(-30 + Math.cos(a) * a * .62, -7 + Math.sin(a) * a * .62); c.stroke(); pen(c, -2, 15, 5, 20, -3, 22, 2.6); pen(c, -10, 36, 2, 41, 12, 36, 3.4); pen(c, -5, 51, 0, 54, 5, 51, 5, '#c79a3a'); pen(c, 10, 38, 24, 38, 36, 34, 3.6, '#fff'); oval(c, 41, 32, 8, 8, '#f0506a', 2.4); oval(c, 39, 30, 2.4, 2.4, '#ffd0da'); cel(c, 'M-43 14Q-54-54 2-60Q56-54 46 22L38 34Q36 22 30 32Q26 20 20 28Q14 6 8-24Q-10-14-30-20Q-38-6-43 14Z', ['#fbe07a', '#d2a035'], 3.2, -9, -5); for(const x of [-29,-18,-4,6,16,25,33]) {
      const y = x>0? 8 + (x%4)*4 : -12;
      flat(c,`M${x-8} -48Q${x+11} -22 ${x+11} ${y}L${x-6} -20Z`,'#f8d766');
      pen(c,x-8,-48,x+11,-22,x+11,y,1.3);
      pen(c,x-7,-45,x,-37,x+3,-22,2.7,'#fff6ba');
    }
    cel(c,'M-22 29L18 35L17 41Q-16 44-22 29Z',['#fff','#c4c4be'],1.4,0,-1);
    for (const x of [-9,-5,0,4,9]) pen(c,x,48,x+1,50,x+1,53,1.2); },
  chopper(c, o = {}) { mir(c, () => { cel(c, 'M-26-36L-50-66L-46-92L-38-90L-39-70L-24-88L-17-82L-34-62L-16-44Z', ['#8d5a30', '#5a3416'], 2.8, -3, -3); cel(c, 'M-36-4Q-68-22-70-2Q-66 18-38 14Z', ['#a8713f', '#6f4420'], 2.8, -3, -5); }); cel(c, 'M-34 48Q0 38 34 48L40 170H-40Z', ['#a8713f', '#6f4420'], 3, -10, 0); cel(c, 'M-34 112Q0 122 34 112L42 170H-42Z', ['#b06ac0', '#6f3a80'], 3, -8, 0); cel(c, 'M-44-6Q-48 34-28 48Q0 62 28 48Q48 34 44-6Q34-44 0-44Q-34-44-44-6Z', ['#a8713f', '#6f4420'], 3.2, -9, -6); cel(c, 'M-26 18Q-24 0 0 0Q24 0 26 18Q24 48 0 48Q-24 48-26 18Z', ['#eecf9e', '#c99a62'], 0, -5, -4); const wide = o.shock; for (const x of [-21, 21]) wide ? (oval(c, x, -4, 12, 15, '#fff', 2.8), oval(c, x, -3, 2.6, 2.8, INK)) : (oval(c, x, -2, 9.5, 13, INK), oval(c, x - 3, -7, 3.6, 4.6, '#fff'), oval(c, x + 3, 3, 1.8, 2, '#fff')); oval(c, 0, 10, 8, 6, '#2f78d8', 2.6); oval(c, -2, 8, 2.4, 1.8, '#cfe6ff'); if (wide) put(c, 0, 6, .62, 0, () => mouths.scream(c, o.t || 0)); else put(c, 0, 9, .62, 0, () => mouths.laugh(c)); cel(c, 'M-38-22V-70Q0-92 38-70V-22Z', ['#f0608e', '#ab2f5c'], 3.2, -10, -4); cel(c, 'M-62-14Q-40-34 0-34Q40-34 62-14Q34-6 0-8Q-34-6-62-14Z', ['#f0608e', '#ab2f5c'], 3.2, -4, -6); pen(c, -13, -66, 0, -52, 13, -38, 9, '#fff'); pen(c, 13, -66, 0, -52, -13, -38, 9, '#fff'); },
  robin(c) { const h = ['#262237', '#100e1a']; cel(c, 'M-38-34Q-58 20-50 120Q-40 134-30 124H30Q40 134 50 120Q58 20 38-34Z', h, 3.2, 0, 0); bust(c, ['#8a4fc0', '#53297f'], SK, .82); cel(c, 'M-15 70L0 118L15 70Q0 82-15 70Z', SK, 2.6, -4, 0); cel(c, 'M-36-20Q-38 12-30 30Q-17 50-5 57Q0 59 5 57Q17 50 30 30Q38 12 36-20Q28-50 0-50Q-28-50-36-20Z', SK, 3, -8, -5); for (const x of [-15, 15]) eye(c, x, 4, 10, 9, { sharp: 1, iris: ['#5aa6e0', '#1f4a7c'], r: 6, lash: 1 }); mir(c, () => pen(c, -26, -12, -16, -17, -7, -11, 3)); pen(c, -1, 17, 4, 21, -2, 23, 2.2); pen(c, -10, 36, 0, 41, 11, 35, 3.2, '#7a2438'); cel(c, 'M-40 30Q-52-52 0-58Q52-52 40 30Q38-2 28-24Q12-34 0-44Q-12-34-28-24Q-38-2-40 30Z', h, 3, 0, 0); pen(c, -32, -28, -22, -44, -6, -48, 5, '#6a62a0'); pen(c, 32, -28, 26, -40, 16, -46, 4, '#6a62a0'); cel(c, 'M-30-50Q-16-60-4-50Q-6-36-18-36Q-30-38-30-50Z', ['#7a3a5a', '#42182e'], 2.6, 0, -4); cel(c, 'M30-50Q16-60 4-50Q6-36 18-36Q30-38 30-50Z', ['#7a3a5a', '#42182e'], 2.6, 0, -4); },
  franky(c) { bust(c, ['#f0502e', '#a8281a'], SK, 1.5); cel(c, 'M-24 72L-14 190H14L24 72Q0 88-24 72Z', SK, 3, -8, 0); pen(c, -14, 118, 0, 128, 14, 118, 2.8); for (const [x, y] of [[-54, 110], [56, 124], [-44, 156], [48, 168]]) star(c, x, y, 9); mir(c, () => cel(c, 'M-62 112Q-100 106-100 142Q-98 176-60 172Z', ['#4f9ae8', '#2a5fae'], 3.2, -8, -6)); cel(c, 'M-40-24Q-43 8-42 32Q-36 58-14 62H14Q36 58 42 32Q43 8 40-24Q30-52 0-52Q-30-52-40-24Z', SK, 3.2, -10, -5); cel(c, 'M-37-10H-3L-6 9Q-20 17-34 7ZM37-10H3L6 9Q20 17 34 7Z', ['#2a2c3c', '#12131c'], 2.8, 0, 0); pen(c, -31, -5, -24, -6, -18, 6, 3.4, '#aac4ff'); pen(c, 10, -5, 17, -6, 23, 6, 3.4, '#aac4ff'); pen(c, -5, -6, 0, -10, 5, -6, 4); pen(c, -36, -18, -20, -20, -6, -13, 7, '#2f86c4'); pen(c, 36, -18, 20, -20, 6, -13, 7, '#2f86c4'); cel(c, 'M-3 12L6 24H-7Z', [SK[1], SK[1]], 2.4, 0, 0); mouths.grin(c); cel(c, 'M-41-18Q-50-54-30-66Q-34-96-2-98Q40-98 38-66Q50-52 41-18Q28-36 0-36Q-28-36-41-18Z', ['#58bcee', '#2878b4'], 3.2, -10, -5); pen(c, -20, -80, -4, -92, 16, -88, 5, '#cdf0ff'); },
  brook(c) { bust(c, ['#262433', '#100f18'], ['#f4f1e8', '#b7b0c2'], .86); cel(c, 'M-18 72L-30 116L0 96L30 116L18 72Q0 82-18 72Z', ['#ff9a3a', '#c4601a'], 2.8, -5, -4); const p = new Path2D(); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; p.moveTo(Math.cos(a) * 52 + 22, -30 + Math.sin(a) * 40); p.arc(Math.cos(a) * 52, -30 + Math.sin(a) * 40, 22, 0, TAU); } p.moveTo(56, -30); p.ellipse(0, -30, 56, 44, 0, 0, TAU); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(p); c.fillStyle = '#201c26'; c.fill(p); for (const [x, y] of [[-56, -44], [-38, -62], [44, -60], [60, -34]]) pen(c, x - 8, y + 6, x - 4, y - 6, x + 9, y - 6, 4, '#5a5270'); cel(c, 'M-32-12Q-34 18-24 28L-22 50Q0 60 22 50L24 28Q34 18 32-12Q24-38 0-38Q-24-38-32-12Z', ['#fbf8ee', '#b9b2c8'], 3.2, -8, -5); for (const x of [-14, 14]) oval(c, x, 0, 10, 12, '#120e16'); flat(c, 'M0 12L-5 22H5Z', '#120e16'); pen(c, -21, 34, 0, 41, 21, 34, 3); for (const x of [-14, -5, 5, 14]) { c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); c.moveTo(x, 28); c.lineTo(x, 48); c.stroke(); } cel(c, 'M-19-72V-122Q0-130 19-122V-72Z', ['#2b2938', '#100f18'], 3.2, -6, 0); pen(c, -18, -80, 0, -74, 18, -80, 8, '#4a7fe0'); cel(c, 'M-36-68Q0-58 36-68Q38-78 30-78Q0-70-30-78Q-38-78-36-68Z', ['#2b2938', '#100f18'], 3, 0, -4); },
};
// ---------- the ship and the villain ----------
const skull = c => { for (const k of [-1, 1]) { pen(c, -48 * k, -30, 0, 8, 48 * k, 46, 15, '#fff'); } oval(c, 0, 0, 31, 28, '#fff'); c.fillStyle = '#fff'; c.fillRect(-16, 20, 32, 18); for (const x of [-12, 12]) oval(c, x, 2, 8, 9, '#111'); for (const x of [-9, 0, 9]) { c.fillStyle = '#111'; c.fillRect(x - 1.5, 24, 3, 14); } put(c, 0, 14, .72, 0, () => { flat(c, 'M-96-30Q-66-60-20-64H20Q66-60 96-30Q30-10-96-30Z', '#f6cf55'); flat(c, 'M-49-44Q-55-104 0-109Q55-104 49-44Q0-29-49-44Z', '#f6cf55'); flat(c, 'M-51-46Q0-30 51-46L51-68Q0-52-51-68Z', '#dc3028'); }); };
function ship(c, t) {
  const b = Math.sin(t * 2) * 8; cel(c, 'M-10-46h14v-216h-14z', ['#8d5a30', '#5a3416'], 3, -5, 0); cel(c, `M-108-232H100Q${128 + b}-152 94-72H-106Q${-70 + b}-152-108-232Z`, ['#fdfcf6', '#b9c6de'], 3.4, -20, -8); for (const y of [-190, -120]) pen(c, -88, y, 10, y + 12, 104, y - 2, 2, 'rgba(90,110,150,.6)'); put(c, 2 + b * .5, -158, 1.2, 0, () => { oval(c, 0, 4, 60, 54, '#17151c'); skull(c); }); cel(c, `M-4-256V-304L${52 + b * 2}-292L${30 + b}-280L${50 - b}-266L-4-268Z`, ['#24222c', '#0e0d14'], 2.6, 0, 0);
  const hull = 'M-156-62Q-136 34-84 44H104Q154 32 172-48L122-42H-104Z'; cel(c, hull, ['#b87438', '#72401a'], 3.4, -8, -22); c.save(); c.clip(P2(hull)); for (const y of [-20, -2, 16, 32]) pen(c, -150, y, 0, y + 16, 168, y - 2, 2, '#5a3014'); c.restore(); cel(c, 'M-160-70H-94V-42H122L176-56L171-36Q122-20 60-22H-100Q-146-22-156-48Z', ['#f8f0dc', '#bfae90'], 3.2, 0, -9); for (const x of [-74, -24, 26, 76]) { oval(c, x, 6, 10, 10, '#3a1e0c', 3); oval(c, x + 2, 8, 5, 5, '#111'); }
  cel(c, 'M154-46Q180-60 182-94L212-90Q212-50 170-34Z', ['#fbfaf4', '#bfc6d6'], 3, -4, -4); cel(c, 'M166-110Q168-146 202-144Q236-140 234-108Q230-82 202-80Q170-82 166-110Z', ['#fdfdf8', '#bcc6d8'], 3.2, -7, -7); c.lineWidth = 3; c.strokeStyle = '#8a7a6a'; c.beginPath(); for (let a = 0; a < 9; a += .3) c.lineTo(180 + Math.cos(a) * a * 1.6, -114 + Math.sin(a) * a * 1.8); c.stroke(); oval(c, 211, -116, 5.5, 8, '#fff', 2.6); oval(c, 213, -115, 2.4, 3.4, INK); pen(c, 230, -102, 218, -92, 206, -99, 3);
}
function marine(c, { shock = 0, hit = 0, t = 0 } = {}) {
  const uniform = ['#f7f6f2','#b9bfcd'], skin = ['#ad7155','#764536'];
  const blue = ['#24558c','#172649'], green = ['#459579','#26604e'];
  cel(c,'M-173 226L-155 131Q-149 107-112 94L-39 68H39L118 94Q152 106 159 140L173 226Z',uniform,2,-16,-8);
  cel(c,'M-35 32H33L44 76L20 124L-24 119L-43 74Z',skin,2,-6,-7);
  cel(c,'M-58 78L-9 122L-30 212L-2 195L21 213L6 126L58 78L31 73L0 102L-35 72Z',green,2,-6,-4);
  mir(c,()=>{
    cel(c,'M-77 89L-42 68L-9 118L-45 156Z',uniform,1.9,-6,-4);
    for (const off of [0,7]) pen(c,-69+off,85,-46+off,110,-39+off,143,4,'#212e4b');
    for (const x of [-112,-94]) pen(c,x,96,x+4,161,x+11,215,1.4,'#617088');
  });
  put(c,hit*14,Math.sin(t*28)*hit*3,1,hit*.2,()=>{
    mir(c,()=>cel(c,'M-44-14Q-60-23-57-3Q-56 12-43 18Z',skin,2,-3,-5));
    cel(c,'M-46-36Q-43-66-6-67Q43-67 48-35L44 19L37 57L24 70L-20 70L-42 52L-47-12Z',skin,2,-8,-4);
    flat(c,'M-47-22C-52-64-25-73 6-70Q52-70 47-19L39-34L33-43Q-7-38-36-44Z','#221a1c',1.7);
    flat(c,'M-43-2L-31 11L-22 32H21L40 16L38 57L22 71H-22L-42 52Z','#1b151b');
    mir(c,()=>{
      oval(c,20,-7,13,shock||hit?13:6,'white',1.45);
      oval(c,19,-7,2.45,2.85,INK);
      pen(c,6,-22,22,-34,36,-19,4.5);
      pen(c,10,5,23,12,31,6,1.5);
      pen(c,33,18,38,35,35,41,1.55);
    });
    flat(c,'M-3-10L-9 14L-3 19L8 15L4 13Z','#985c44',1.5);
    put(c,0,15,.69,0,()=> (shock||hit ? mouths.scream(c,t) : mouths.teeth(c)));
    const tip = Math.max(0,Math.sin((t-19.9)*2.6))*hit;
    put(c,tip*21,-tip*32,1,tip*.33,()=>{
      cel(c,'M-53-39L-52-71Q-52-94-33-96L27-100Q49-100 51-75L54-38Z',uniform,2,-6,-3);
      for (const x of [-23,-16]) pen(c,x,-96,x+5,-89,x+7,-79,4.5,'#172649');
      cel(c,'M-49-41L-49-74Q0-83 50-75L50-40Z',['#86c7bd','#619296'],1.6,-5,-1);
      txt(c,'MARINE',0,-60,19,'#112e54',INK,0);
      cel(c,'M-54-39Q-10-56 48-42L76-23Q44-25-12-24Q-40-24-54-39Z',uniform,2,-2,-6);
      pen(c,-31,-30,12,-41,67,-28,2,'#22527a');
    });
  });
}
const bigFist = c => { cel(c, 'M-56-30Q-52-56-28-52Q-14-64 2-54Q18-64 32-52Q56-54 58-26Q62 8 50 32Q28 52-4 48Q-38 50-52 28Q-62 0-56-30Z', SK, 4, -9, -9); for (const [x, b] of [[-27, -3], [2, 0], [31, 3]]) pen(c, x, -52, x + b, -20, x + b * .6, 8, 4.4); for (const [x, y] of [[-42, -14], [-13, -18], [17, -18], [45, -12]]) pen(c, x - 11, y, x, y + 7, x + 11, y, 3); for (const x of [-41, -12, 18, 45]) flat(c, `M${x - 9}-40Q${x}-49 ${x + 7}-42Q${x}-40 ${x - 6}-32Z`, 'rgba(255,248,226,.85)'); cel(c, 'M-54 6Q-22-2 16 12Q34 20 28 34Q10 46-26 40Q-52 34-54 6Z', SK, 3.8, -5, -7); pen(c, 8, 15, 20, 18, 21, 28, 3); };
const vign = c => { const g = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 470); g.addColorStop(0, 'rgba(10,0,30,0)'); g.addColorStop(1, 'rgba(10,0,30,.42)'); c.fillStyle = g; c.fillRect(0, 0, W, H); };

function titleMark(c,t) {
  // The rope and medallion settle a few frames after the lettering.
  const k = clamp((t-.1)*3.1,0,1), lift = clamp((t-1.65)/.48,0,1);
  if (!k || lift===1) return;
  put(c,228,165-60*(1-k)**2-36*lift*lift, .38+.34*k+.035*Math.sin(k*Math.PI),0,()=>{
    c.globalAlpha = 1-lift;
    for (const y of [-59,59]) {
      c.fillStyle=INK; c.fillRect(-291,y-5,582,10);
      c.fillStyle='#1e66a5'; c.fillRect(-289,y-3,578,6);
      c.fillStyle='#8cd5ff'; c.fillRect(-288,y-3,576,2);
    }
    const blue = c.createLinearGradient(0,-48,0,48);
    blue.addColorStop(0,'#9aeeff'); blue.addColorStop(.36,'#209cdd');
    blue.addColorStop(.71,'#124a98'); blue.addColorStop(1,'#102554');
    c.save(); c.scale(.88,1.15);
    for (const [w,ink] of [[12,'#10131b'],[7,'#fff8de'],[3,'#0b1e40']]) {
      txt(c,'NE P',-54,3,104,blue,ink,w,'Bungee');
      txt(c,'ECE',211,3,104,blue,ink,w,'Bungee');
    }
    c.restore();
    // Silhouette in place of the I.
    put(c,80,0,.18,0,()=>{
      const red = '#bc162b';
      oval(c,0,-169,81,10,red); oval(c,0,-172,45,36,red);
      flat(c,'M-33-169H33V-113L90-78L45 15L57 95L27 99L32 213H7L0 102L-7 213H-33L-27 99L-58 95L-46 14L-91-78L-33-113Z',red,5);
    });
    put(c,-222,0,1.12+.045*Math.sin(17*t)*Math.exp(-2*t),-.2*(1-k),()=>{
      for(const sign of [-1,1]) {
        for(const [w,col] of [[15,INK],[10,'#fff9df']]) pen(c,-61,sign*56,0,0,61,-sign*56,w,col);
        for(const x of [-61,61]) oval(c,x,sign*56,7,7,'#fff9df',2.5);
      }
      oval(c,0,0,55,55,'#137bc9',3);
      oval(c,0,0,44,44,'#0b1825',2);
      put(c,0,6,.86,0,()=>skull(c));
    });
    const wave = 24*Math.sin(t*11)*Math.exp(-2.4*t);
    c.save();
    for (const [width,color] of [[10,INK],[6,'#c28448'],[5,'#774122']]) {
      if (width === 5) c.setLineDash([1.5,9]);
      c.lineWidth=width; c.strokeStyle=color;
      c.stroke(P2(`M-241 26C-219 ${106+wave} 2 68 117 73S285 98 280 24`));
    }
    c.restore();
  });
}

export const EPISODE_FPS = 15;
export const EPISODE = 31.5, FALL = { brag: 4.0, gust: 7.2, fall: 8.6, hit: 10.1, end: 13.2 };
export function pirateTV(c, CW, CH, time) {
  const t = Math.floor((((time % EPISODE) + EPISODE) % EPISODE) * EPISODE_FPS) / EPISODE_FPS; c.save(); c.scale(CW / W, CH / H); c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.rect(0, 0, W, H); c.clip();
  const sky = (x = 0) => { const p = daySky(), q = ((x % 768) + 768) % 768; c.drawImage(p, -q, 0); };
  if (t < 2.3) { // the ship, the logo
    sky(t * 26); sea(c, 300, t, DAY); const bow = 550 + t * 6;
    put(c, bow, 331 + Math.sin(t * 2) * 6, .72 + t * .018, Math.sin(t * 1.7) * .035, () => { ship(c, t); cel(c, 'M-30-282H22L14-256H-22Z', ['#8d5a30', '#5a3416'], 2.6, -3, -3); put(c, -4, -352, .3, 0, () => { usoppBody(c, { cape: 1, t }); usoppHead(c, {}); }); put(c, 200, -266, .36, 0, () => { limb(c, [[-46, 86], [-86, 128], [-50, 160]], 13, 9, SK); luffyBody(c, { legs: 1 }); limb(c, [[46, 86], [104, 60], [112, -14]], 13, 9, SK); fist(c, 112, -24, .8); luffyHead(c, { mouth: 'laugh' }); }); });
    c.fillStyle = '#f4fcff'; for (let i = 0; i < 16; i++) oval(c, bow - 218 + i * 23 + Math.sin(t * 9 + i) * 5, 363 + Math.sin(i * 2 + t * 7) * 6, 24, 9 + Math.sin(t * 8 + i) * 3, i % 2 ? '#bfe4f8' : '#f6fdff');
    titleMark(c,t);
  } else if (t < FALL.brag) { // the captain laughs into the wind
    const u = t - 2.3; sky(300 + u * 60); sea(c, 330, t, DAY); put(c, 360 + u * 8, 225 + Math.sin(t*7)*4, 1.64 + .08*u, Math.sin(t * 3) * .038, () => { limb(c, [[-46, 86], [-96, 130], [-70, 190]], 14, 10, SK); luffyBody(c); limb(c, [[46, 86], [100, 96], [66, -6]], 14, 10, SK); luffyHead(c, { mouth: u < .48 ? 'shut' : 'laugh', eyes: u < .48 ? 'open' : 'happy', wind: 1, t }); fist(c, 68, -20 + 2*Math.sin(t*9), .81, -.4); }); streaks(c, t, 'rgba(255,255,255,.55)', 8, 0, 900); sub(c, 'Adventure smells like meat!');
  } else if (t < FALL.fall) { // top of the mast
    const u = t - FALL.brag, g = clamp((t - FALL.gust) / 1.3, 0, 1), lean = g * g * .95 + Math.sin(t * 15) * .1 * Math.min(1, g * 3); sky(t * (20 + g * 300)); if (!g) { c.globalAlpha = .55; focus(c, 384, 190, '#fff6c0', 34, 190, t, .05); c.globalAlpha = 1; } else streaks(c, t, 'rgba(255,255,255,.85)', 26, 0, 3400); const z = 1.28 + (u < 3 ? u * .05 : .15);
    put(c, 384 + g * 60, 420, 1, lean, () => put(c, 0, -210 * z + 12, z, 0, () => { usoppBody(c, { t, cape: 1, arms: g > .2 ? 'flail' : 'hips' }); usoppHead(c, { t, face: g > .05 ? 'sweat' : 'brag', wind: g }); })); cel(c, 'M180 372H588L560 450H208Z', ['#a5682f', '#643814'], 3.6, -20, -6); cel(c, 'M168 350H600V376H168Z', ['#c98a48', '#8a5424'], 3.6, 0, -10); for (const x of [250, 330, 410, 490]) pen(c, x, 378, x, 410, x + 2, 440, 3, '#4a280e');
    if (g) { if (g > .15) kana(c, 'ビュオオ', 610, 90, 60, -.12, '#eafaff', '#2a6fb8'); } else { if (u > .9 && u < 1.05) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); } sub(c, u < .9 ? 'I am the great...' : u < 2.1 ? 'CAPTAIN USOPP!' : 'I have 8,000 followers!'); if (u > 1 && u < 2.3) kana(c, 'ドン!!', 632, 116, 84, -.12); }
  } else if (t < FALL.hit) { // all the way down
    const u = t - FALL.fall; grad(c, [[0, '#0b3f96'], [.6, '#3f9be8'], [1, '#bfe9ff']]); const v = u * 2600; for (let i = 0; i < 4; i++) { const y = ((i * 230 - v * .4) % 920 + 920) % 920 - 240; put(c, i % 2 ? 640 : 110, y, 1, 0, () => c.drawImage(plate('puffc', 460, 260, q => cumulus(q, 230, 190, 1)), -230, -190)); } cel(c, 'M560-10H616V442H560Z', ['#8d5a30', '#5a3416'], 3.4, -20, 0); for (let i = 0; i < 5; i++) { const y = ((i * 130 - v) % 650 + 650) % 650 - 100; cel(c, `M550 ${y}H626V${y + 18}H550Z`, ['#5a3416', '#3a1e0a'], 3, 0, -6); } streaks(c, t, 'rgba(255,255,255,.9)', 34, 1, 5200);
    put(c, 350 + Math.sin(t * 40) * 6, 190 + Math.cos(t * 33) * 5, u < .75 ? 1.0 : 2.05, u < .75 ? u * 8.18 : -.16 + Math.sin(t * 22) * .05, () => { usoppBody(c, { t, arms: 'flail', cape: 1 }); usoppHead(c, { t, face: 'scream', wind: 1 }); }); kana(c, 'ギャアアア!!', 590, 70, 56, .08, '#fff', '#2a3fb0'); if (u >= .75) sub(c, 'AAAAAAAAAAAH!');
  } else if (t < FALL.end) { // the deck
    const u = t - FALL.hit, sh = Math.max(0, 1 - u * 2.2), jx = Math.sin(t * 90) * 18 * sh, jy = Math.cos(t * 77) * 16 * sh; if (u < .17) impact(c, 384, 330, t, u > .08); else {
      c.save(); c.translate(jx, jy); sky(80); sea(c, 236, t, DAY); cel(c, 'M-30 232H800V258H-30Z', ['#f8f0dc', '#bfae90'], 3, 0, -9); for (let x = -8; x < W; x += 62) cel(c, `M${x} 258h18v44h-18z`, ['#d29a58', '#8f5c28'], 2.8, -6, 0); const g = c.createLinearGradient(0, 296, 0, H); g.addColorStop(0, '#9a5c28'); g.addColorStop(1, '#d08a48'); c.fillStyle = g; c.fillRect(-30, 298, 840, 160); for (let i = 0; i < 6; i++) { const y = 298 + i * i * 5 + i * 6; c.fillStyle = '#5a3014'; c.fillRect(-30, y, 840, 2 + i * .5); }
      const J = i => -Math.abs(Math.sin(t * 13 + i)) * 12 * Math.max(0, 1 - u * .6); [['nami', 78, .92], ['chopper', 196, .86], ['sanji', 580, .92], ['zoro', 692, .94]].forEach(([k, x, s], i) => put(c, x, 214 + (k === 'chopper' ? 44 : 0) + J(i), s, (x < 384 ? .07 : -.07), () => CREW[k](c, { shock: u < 1.5, t })));
      c.fillStyle = '#d08a48'; c.fillRect(-30, 384, 840, 60); c.fillStyle = '#efb878'; c.fillRect(-30, 384, 840, 6); c.fillStyle = INK; c.fillRect(-30, 381, 840, 3.4); oval(c, 384, 388, 146, 30, '#2a1408', 3.6); if (u < 1.35) { c.save(); c.beginPath(); c.rect(0, 0, W, 394); c.clip(); const w = Math.sin(t * 24) * 10 * Math.max(0, 1 - u * .6); for (const k of [-1, 1]) { limb(c, [[384 + k * 26, 420], [384 + k * 44 + w, 330], [384 + k * 36 + w * k, 236]], 24, 15, ['#8a5c28', '#5a3814']); put(c, 384 + k * 36 + w * k, 226, 1.3, Math.PI, () => cel(c, 'M-14-10H16Q34-2 30 14H-18Q-22 0-14-10Z', ['#4a2e18', '#2a180a'], 3, -4, -4)); } c.restore(); } else { const k = Math.min(1, (u - 1.35) * 5); c.save(); c.beginPath(); c.rect(0, 0, W, 400); c.clip(); put(c, 384, 226 + (1 - k) * 230, 1.2, Math.sin(t * 3) * .05, () => { usoppBody(c, { t, arms: 'thumb' }); usoppHead(c, { t, face: 'dizzy' }); }); c.restore(); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(c, 384 + Math.cos(a) * 146, 390 + Math.sin(a) * 28, 1.15, a * 2, () => cel(c, 'M-10-24L10-20L6 15L-8 13Z', ['#d29a58', '#8f5c28'], 2.6, -4, 0)); } if (u < 1.15) { const q = u / 1.15; for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; puff(c, 384 + s * (70 + i * 22 + q * 120), 384 - (i % 3) * 14 - q * 20, 40 * (1 - q) ** .7 + 1); } }
      for (let i = 0; i < 10; i++) { const a = -Math.PI * (i + .5) / 10, d = u * 520, y = 370 + Math.sin(a) * d + u * u * 760; if (y < 450) put(c, 384 + Math.cos(a) * d, y, 1, u * 9 + i, () => cel(c, 'M-9-22L9-18L6 15L-7 12Z', ['#d29a58', '#8f5c28'], 2.6, -4, 0)); } c.restore(); if (u < 1.15) kana(c, 'ドゴォン!!', 384, 96, 96, -.06, '#ffe45a', '#c8191c'); if (u > .35) sub(c, u < 1.35 ? 'A DOCTOR! WE NEED A DOCTOR!' : u < 1.95 ? '...Oh. That is me.' : 'I meant to do that.'); }
  } else if (t < 17.4) { // the captain, close up
    const u = t - FALL.end; if (u < 1.35) { grad(c, [[0, '#2a0a1a'], [1, '#8f1f22']]); streaks(c, t, 'rgba(255,150,110,.35)', 16, 0, 1500); put(c, 384, 250, 2.6 + u * .12, 0, () => { luffyBody(c); luffyHead(c, { mouth: u > .8 ? 'grin' : 'shut', eyes: 'shadow', wind: 1, t }); }); sub(c, 'I decided a long time ago...'); }
    else if (u < 1.47) impact(c, 384, 216, t, u > 1.41); else { const k = u - 1.47; grad(c, [[0, '#ff8a1e'], [.5, '#ffc53a'], [1, '#fff09a']]); focus(c, 384, 210, '#e8391e', 46, 250, t, .035); focus(c, 384, 210, '#fff', 40, 280, t + 4, .016); const reach = 1-(1-clamp(k/.43,0,1))**3;
      put(c,398,218,1.81+.18*reach+.12*Math.sin(k*2),-.04,()=>{
        limb(c,[[46,85],[115,117],[55,161]],13,9,SK);
        luffyBody(c);
        luffyHead(c,{mouth:k<.48 || k>2.15?'grin':'laugh',wind:1,t,brow:1});
        const x = -62-34*reach, y = 74-60*reach+Math.sin(t*4)*2;
        limb(c,[[-48,86],[-77,90],[x,y]],14,13+8*reach,SK);
        put(c,x,y,.47+.85*reach,-.05,()=>pointAhead(c));
      }); kana(c, 'ドン!!', 606, 92, 98 + Math.max(0, .2 - k) * 500, -.12); sub(c, "I'M GONNA BE KING OF THE PIRATES!"); }
  } else if (t < 22.2) { // stretch, wind up, launch
    const k = t - 17.4; if (k < 1.0) { grad(c, [[0, '#10204a'], [1, '#2f5fae']]); streaks(c, t, 'rgba(190,225,255,.6)', 22, 0, 3000); c.fillStyle = '#08070c'; c.save(); c.beginPath(); c.moveTo(-10, 118); c.lineTo(778, 84); c.lineTo(778, 318); c.lineTo(-10, 352); c.clip(); c.fillStyle = SK[1]; c.fillRect(0, 0, W, H); put(c, 384 + k * 14, 196, 6.4, 0, () => luffyHead(c, { mouth: 'teeth', brow: 1, t })); c.restore(); for (const [a, b] of [[118, 84], [352, 318]]) { c.lineWidth = 9; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(-10, a); c.lineTo(778, b); c.stroke(); } sub(c, 'GUM-GUM...'); }
    else if (k < 1.72) { const q = Math.min(1, (k - 1) / .5); grad(c, [[0, '#1f57b0'], [1, '#8fd0f8']]); streaks(c, t, 'rgba(255,255,255,.85)', 36, 0, -4200 + 9000); put(c, 537, 176, 1.45, -.12, () => { limb(c, [[-46, 86], [-46 - 190 * q, 100 + Math.sin(t * 60) * 5], [-46 - 370 * q, 76]], 14, 9, SK); fist(c, -46 - 370*q, 76, .91, Math.PI); luffyBody(c, { legs: 1, run: .8 }); limb(c, [[46, 86], [104, 100], [128, 44]], 14, 10, SK); fist(c, 130, 34, .95); luffyHead(c, { mouth: 'teeth', brow: 1, look: 1, wind: 1, t }); }); sub(c, 'GUM-GUM...'); }
    else if (k < 2.3) { const q = (k - 1.72) / .58; grad(c, [[0, '#c81a1c'], [1, '#ff7a2a']]); focus(c, 384, 210, '#fff', 60, 120, t, .03); focus(c, 384, 210, '#3a060a', 40, 200, t + 2, .02); put(c, 250, 170, .8, 0, () => { limb(c,[[-50,83],[-125,142],[-64,164]],13,9,SK); fist(c,-64,164,.8); luffyBody(c,{legs:1}); luffyHead(c, { mouth: 'laugh', brow: 1, t }); }); limb(c, [[290, 236], [330, 250], [lerp(330, 400, q), lerp(250, 226, q)]], 14, 14 + q * 120, SK); put(c, lerp(330, 404, q), lerp(250, 214, q), .5 + q * q * 3.1, Math.sin(t * 50) * .03, () => bigFist(c)); if (q > .3) { kana(c, 'ゴムゴムの', 180, 64, 50, -.06, '#ffe45a', '#c8191c'); kana(c, '銃!!', 640, 90, 104, -.1, '#ffe45a', '#c8191c'); } sub(c, 'PISTOL!!'); }
    else if (k < 2.5) impact(c, 420, 210, t, k < 2.37 || k > 2.43); else if (k < 3.7) { const q = k - 2.5, s = Math.max(0, 1 - q * 1.6); c.save(); c.translate(Math.sin(t * 90) * 12 * s, Math.cos(t * 70) * 10 * s); grad(c, [[0, '#ffd23a'], [1, '#ff6a1e']]); focus(c, 330, 220, '#fff', 60, 200, t, .03); focus(c, 330, 220, '#a01414', 30, 280, t + 5, .02); put(c, 470 + q * 40, 214, 1.75, .1 + q * .1, () => marine(c, { hit: 1, t })); limb(c, [[-60, 300], [120, 270], [300, 240]], 40, 44, SK); put(c, 338, 232, 1.35, .5, () => bigFist(c)); c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.9)'; for (const r of [120 + q * 420, 60 + q * 300]) { c.beginPath(); c.ellipse(360, 226, r * .5, r, .2, 0, TAU); c.stroke(); } for (let i = 0; i < 5; i++) put(c, 560 + i * 26 + q * 150, 260 - i * 26 - q * 60, 1.2, 1, () => cel(c, 'M0-10Q8 2 0 8Q-8 2 0-10Z', ['#e6f8ff', '#8fc8ea'], 2, 0, 0)); kana(c, 'ドカァッ!!', 200, 90, 80, -.1, '#fff', '#c8191c'); c.restore(); }
    else { const q = k - 3.7; sky(420); const s = Math.max(.0, 1 - q * 1.5); if (s > .05) { for (let i = 1; i < 6; i++) { c.globalAlpha = .5; oval(c, 470 + q * 230 - i * 24, 230 - q * 260 + i * 24, 20 * s + 5, 15 * s + 4, '#fff'); } c.globalAlpha = 1; put(c, 470 + q * 230, 230 - q * 260, s, q * 12, () => marine(c, { shock: 1, t })); } else { const g = Math.max(0, 1 - Math.abs(q - .82) * 5); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { put(c, 624, 56, 1, i * Math.PI / 2 + q, () => flat(c, `M-7 0L0 ${-20 - 80 * g}L7 0Z`, '#fff')); } kana(c, 'キラーン', 560, 130, 44, -.06, '#fff', '#2a6fb8'); } sub(c, 'We have lost Dave, sir.'); }
  } else if (t < 25.6) { // everyone on deck
    const k = t - 22.2; c.drawImage(sunset(), 0, 0); c.globalAlpha = .35; focus(c, 384, 236, '#fff3c0', 26, 170, Math.floor(t * 2) / 2, .06); c.globalAlpha = 1; sea(c, 290, t, DUSK); const J = i => -Math.abs(Math.sin(k * 6 + i)) * 16, up = (sx, col) => { limb(c, [[sx * 46, 92], [sx * 84, 60], [sx * 66, -24]], 13, 10, col); fist(c, sx * 66, -36, .82, 0); };
    [['franky', 118, 172, .98], ['robin', 248, 168, .92], ['brook', 526, 182, .92]].forEach(([n, x, y, s], i) => put(c, x, y + J(i + 3), s, 0, () => CREW[n](c))); put(c, 652, 176 + J(6), .95, 0, () => { usoppBody(c, { arms: 'hips', t }); usoppHead(c, { t }); }); put(c, 384, 190 + J(7) * 1.3, 1.24, 0, () => { up(-1, SK); up(1, SK); luffyBody(c); luffyHead(c, { mouth: 'laugh', eyes: 'happy', t, wind: 1 }); }); [['zoro', 68, 296, 1.04], ['nami', 208, 306, 1.0], ['chopper', 556, 330, .98], ['sanji', 694, 300, 1.04]].forEach(([n, x, y, s], i) => put(c, x, y + J(i), s, 0, () => CREW[n](c))); c.globalCompositeOperation = 'overlay'; c.fillStyle = 'rgba(255,140,60,.28)'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; sub(c, 'SET SAIL!');
  } else if (t < 28.4) { // the poster
    const u = t - 25.6, k = Math.min(1, u * 5); c.drawImage(plate('wall', W, H, q => { q.fillStyle = '#6d4322'; q.fillRect(0, 0, W, H); seed(9); for (let y = 0; y < H; y += 54) { q.fillStyle = 'rgba(30,12,4,.55)'; q.fillRect(0, y, W, 4); for (let i = 0; i < 16; i++) { const x = rnd() * W, yy = y + 8 + rnd() * 40; pen(q, x, yy, x + 60, yy + rnd() * 6 - 3, x + 120 + rnd() * 80, yy, 2, 'rgba(50,24,8,.5)'); } } }), 0, 0);
    put(c, 384, 216, 1 + (1 - k) * 1.6, -.03 + (1 - k) * .4, () => { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-140, -188, 308, 404); cel(c, 'M-154-200L-60-204L40-199L150-204L153-90L149 20L156 202L60 199L-20 205L-150 202L-154 90Z', ['#ecd29a', '#c9a566'], 3.4, -5, -5); txt(c, 'WANTED', 0, -168, 52, '#3f2410', INK, 0, 'Cinzel,serif'); c.save(); c.beginPath(); c.rect(-122, -140, 244, 206); c.clip(); c.drawImage(daySky(), -300, -250); put(c, -14, -30, 1.3, .05, () => { usoppBody(c, { t: 1 }); usoppHead(c, { t: 1, face: u > 1.3 ? 'sweat' : 'brag' }); }); c.restore(); c.lineWidth = 5; c.strokeStyle = '#3f2410'; c.strokeRect(-122, -140, 244, 206); const F = 'Cinzel,serif'; txt(c, 'DEAD OR ALIVE', 0, 86, 25, '#3f2410', INK, 0, F); txt(c, 'USOPP', 0, 122, 44, '#3f2410', INK, 0, F); txt(c, '30 BERRIES', 0, 166, 38, '#3f2410', INK, 0, F); }); if (u > 1.3) { kana(c, 'ガーン', 650, 110, 70, -.1, '#dfe8ff', '#3a3f8a'); txt(c, 'THIRTY?!', 652, 190, 38, '#fff', '#0c0a10', 9, '"Trebuchet MS",Verdana,Arial,sans-serif'); }
  } else { // meat, then the end card
    const u = t - 28.4, b = Math.abs(Math.sin(u * 8)); if (u < 1.7) { grad(c, [[0, '#ff5a8a'], [1, '#ffc0a0']]); focus(c, 384, 220, '#fff', 44, 230, t, .035); put(c, 384, 190, 2.05, Math.sin(u * 8) * .03, () => { luffyBody(c); luffyHead(c, { mouth: b > .5 ? 'laugh' : 'chew', eyes: b > .5 ? 'wide' : 'happy', t }); put(c, 6 - b * 6, 72 - b * 14, .86, -.2, () => { cel(c, 'M-86-10Q-104-22-96-32Q-84-36-80-22H80Q84-36 96-32Q104-22 86-10Q104 2 96 12Q84 16 80 2H-80Q-84 16-96 12Q-104 2-86-10Z', ['#fdf6e4', '#c9b894'], 3, -4, -5); cel(c, 'M-50-48Q0-70 50-48Q68-10 50 28Q0 50-50 28Q-68-10-50-48Z', ['#c4622e', '#7c3014'], 3.4, -10, -9); pen(c, -34, -32, -6, -48, 26, -40, 8, '#f0a468'); pen(c, -40, -10, -36, -22, -28, -26, 4, '#f0a468'); }); mir(c, () => limb(c, [[-46, 86], [-94, 92], [-78, 58]], 15, 11, SK)); fist(c, -76, 52, .95); fist(c, 80, 40, .95); }); kana(c, 'ガツガツ', 150, 96, 62, -.12, '#fff', '#c8191c'); sub(c, 'MEAT!'); }
    else { c.drawImage(sunset(), 0, 0); sea(c, 290, t, DUSK); put(c, 520, 306, .62, Math.sin(t * 1.5) * .03, () => { ship(c, t); }); c.fillStyle = 'rgba(60,10,50,.3)'; c.fillRect(0, 0, W, H); const k = Math.min(1, (u - 1.7) * 3); c.globalAlpha = k; for (const [w, col] of [[16, '#1a0a1c'], [7, '#8f1f22']]) { c.lineWidth = w; c.strokeStyle = col; c.font = '700 58px Cinzel,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('To Be Continued', 384, 366); } const g = c.createLinearGradient(0, 336, 0, 394); g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#ffb52a'); c.fillStyle = g; c.fillText('To Be Continued', 384, 366); c.globalAlpha = 1; }
  }
  vign(c); c.font = '700 15px "Trebuchet MS",Verdana,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText('EP 1,122', 18, 22); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText('EP 1,122', 18, 22); c.restore();
}
