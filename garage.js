// Zek's garage: five cars on a slow carousel. One notch of the scroll wheel brings the next one round.
import { THREE, V, G, C, TAU, lerp, damp, newScene, shot, camTo, ease, onUpdate, fade, cine, wait, say, minigame, music, sfx, setBloom, setGloss } from './core.js';
import * as K from './models.js';
import { exterior, tailor } from './volvo-detail.js';
import { leather } from './freeway.js';
import { breadbox, doorstop, mozzarelli, eldorito } from './rides.js';
const { mat, glow, box, cyl, plane, grp, sign, lamp, M, fuse } = K;

export const RIDES = [
  { id: 'volvo', name: 'VOLVO XC90', sub: '2027  /  Safety first', color: '#9fb8d0', quip: 'Seven seats, five stars, one nugget in the cup holder.', stats: [58, 100, 82, 96], line: 'The Volvo. Statistically, I cannot die.', brag: 'BUILT IN SWEDEN', y: .95, burst: 0x305789 },
  { id: 'breadbox', make: breadbox, name: 'THE BREADBOX', sub: 'Climbs mountains  /  Parks at Kroger', color: '#58d29a', quip: 'Aerodynamics of a bank vault. Comes with a nugget cooler.', stats: [46, 88, 100, 71], line: 'The Breadbox. There is a cooler on the roof.', brag: 'BUILT LIKE A FRIDGE', y: 1.1, burst: 0x0d5238 },
  { id: 'doorstop', make: doorstop, name: 'THE DOORSTOP', sub: 'Stainless steel  /  Four polygons', color: '#d7e0e8', quip: 'Bulletproof. Not fingerprint proof.', stats: [84, 63, 90, 12], line: 'The Doorstop. It loaded in low detail and I kept it.', brag: 'NOT EVEN A SMUDGE', y: .95, burst: 0x9ba1a6 },
  { id: 'mozzarelli', make: mozzarelli, name: 'MOZZARELLI 12', sub: 'Twelve cylinders  /  Zero cup holders', color: '#ff7a4a', quip: 'Zero to sixty in 2.4 seconds. Getting out of it takes ten minutes.', stats: [100, 21, 4, 38], line: 'The Mozzarelli. Mom thinks it is a rental.', brag: 'THAT WAS CARBON FIBER', y: .62, burst: 0xff3a08 },
  { id: 'eldorito', make: eldorito, name: "ELDORITO '59", sub: 'Two fins  /  No airbags  /  All chrome', color: '#ff8fbd', quip: 'Four miles to the gallon. Eighteen feet of car.', stats: [52, 9, 76, 100], line: 'The Eldorito. Older than my dad and twice as shiny.', brag: 'THEY DO NOT MAKE THEM LIKE THIS', y: .75, burst: 0xff5f9e },
];
const BARS = ['Speed', 'Safety', 'Nugget storage', "Mom's approval"], N = RIDES.length, R = 7.3, STEP = TAU / N;
const CSS = `<style>
#ui .garage{position:absolute;inset:0;pointer-events:none;color:#f6f9fc;text-shadow:0 1px 6px #000;--c:#9fb8d0}
.garage .card{position:absolute;left:max(3.4vw,18px);bottom:max(4.6vh,18px);width:min(46vw,620px)}
.garage h2{font:400 clamp(30px,5.4vw,76px)/.92 var(--disp);color:#fff;text-shadow:0 4px 0 #000,0 0 26px #000}
.garage .sub{font:400 clamp(13px,1.35vw,19px)/1.2 var(--disp);color:var(--c);margin:12px 0 8px}
.garage .quip{font-size:clamp(16px,1.55vw,22px);line-height:1.25;max-width:32em}
.garage .side{position:absolute;right:max(3.4vw,18px);bottom:max(4.6vh,18px);width:min(27vw,310px)}
.garage .stat{display:flex;justify-content:space-between;font-size:clamp(14px,1.2vw,17px);margin-top:9px}
.garage .side i{display:block;height:6px;margin-top:4px;background:#ffffff2e;border-radius:3px;overflow:hidden}
.garage .side em{display:block;height:100%;background:var(--c);transform-origin:left;transform:scaleX(0);transition:transform .55s cubic-bezier(.2,.8,.2,1),background .4s}
.garage button{pointer-events:auto;cursor:pointer}
.garage .take{margin-top:18px;width:100%}
.garage .turn{position:absolute;top:44%;width:58px;height:58px;border-radius:50%;background:#0d121ccc;border:2px solid #ffffff55;color:#fff;font:400 26px/1 var(--disp);transition:border-color .2s,transform .1s}
.garage .turn:hover,.garage .turn:focus-visible{border-color:var(--c)}.garage .turn:active{transform:scale(.92)}
.garage .prev{left:max(2vw,12px)}.garage .next{right:max(2vw,12px)}
.garage .dots{position:absolute;left:50%;top:max(15px,2.4vh);transform:translateX(-50%);display:flex;gap:4px}
.garage .dots button{background:none;border:0;padding:9px 5px}.garage .dots button::before{content:'';display:block;width:24px;height:6px;border-radius:3px;background:#ffffff40;transition:background .25s,width .25s}
.garage .dots button.on::before{background:var(--c);width:44px}
.garage .how{position:absolute;left:50%;top:calc(max(15px,2.4vh) + 31px);transform:translateX(-50%);font-size:clamp(14px,1.3vw,18px);white-space:nowrap;opacity:.9}
@media (max-width:760px),(orientation:portrait){.garage .card{width:auto;right:18px;bottom:214px;text-align:center}.garage .quip{margin:0 auto}.garage .side{left:18px;width:auto;display:grid;grid-template-columns:1fr 1fr;gap:0 18px}.garage .take{grid-column:1/3;margin-top:14px}.garage .turn{top:36%;width:50px;height:50px}.garage .dots{top:62px}.garage .how{top:92px}}
@media (max-height:520px){.garage .dots{left:max(3.4vw,18px);transform:none}.garage .how{left:max(3.4vw,18px);transform:none}.garage .card{bottom:14px}.garage .side{bottom:18px}.garage .sub{margin:6px 0 3px}.garage .stat{margin-top:4px}.garage .take{margin-top:9px;padding:8px 16px}.garage .turn{top:26%}}
@media (prefers-reduced-motion:reduce){.garage .side em{transition:none}}
</style>`;

function hall(s) { // a dark round hall: wet floor, a softbox halo over the front stand, light slats round the wall
  const floor = plane(60, 60, mat(0x14171c, { roughness: .42, metalness: .35 }), 0, 0, -R, s); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const set = grp(0, 0, -R, s), wall = mat(0x12151b, { roughness: .6, metalness: .3, side: 2 }), slat = mat(0x20262f, { roughness: .35, metalness: .6 }), cool = glow(0xcfe4ff, 1.5), warm = glow(0xffc489, 1.3), halo = glow(0xeaf4ff, 2.4);
  M(new THREE.CylinderGeometry(16, 16, 8.4, 60, 1, true, Math.PI * .5, Math.PI), wall, 0, 4.2, 0, set); for (let i = 0; i <= 40; i++) { const a = Math.PI * (1 + i / 40), q = grp(Math.cos(a) * 15.8, 0, Math.sin(a) * 15.8, set); q.rotation.y = -a - Math.PI / 2; box(.34, 8.2, .3, slat, 0, 4.1, 0, q); if (i % 4 === 2) box(.06, 6.4, .05, i % 8 === 2 ? warm : cool, .62, 3.9, .1, q); }
  for (const [r, y, m] of [[15.6, .16, cool], [15.6, 7.6, cool]]) { const t = M(new THREE.TorusGeometry(r, .03, 6, 90, Math.PI), m, 0, y, 0, set); t.rotation.x = Math.PI / 2; t.rotation.z = Math.PI; t.rotation.x = -Math.PI / 2; t.rotation.z = 0; }
  for (const [r, w] of [[3.5, .09], [2.7, .045]]) { const t = M(new THREE.TorusGeometry(r, w, 10, 90), halo, 0, 5.3, R, set); t.rotation.x = Math.PI / 2; } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; cyl(.012, .012, 3, slat, Math.cos(a) * 3.5, 6.8, R + Math.sin(a) * 3.5, set, 6); }
  const hub = cyl(2.2, 2.6, .5, slat, 0, .25, 0, set, 60); hub.receiveShadow = true; const rim = M(new THREE.TorusGeometry(2.24, .03, 8, 80), warm, 0, .5, 0, set); rim.rotation.x = Math.PI / 2;
  fuse(set); set.traverse(o => { o.castShadow = false; }); const t = sign("ZEK'S GARAGE", { w: 9, h: 1.5, fg: '#ffffff', size: 170, em: 1.15 }); t.position.set(0, 4.35, -R - 15.1); s.add(t);
}

// Shows the cars and resolves with { ride, v, shell, z }: the Volvo that does the driving, the body he picked, and Zek.
export async function pickRide() {
  const s = newScene({ bg: 0x06070a, fog: [0x06070a, 17, 40], amb: .13, env: .55, sun: .7, sunPos: [3, 8, 5], area: 6 }); setBloom(.28, 1.05); setGloss({ reflect: .75, floorY: .03 }); music('drive'); hall(s);
  const v = K.makeVolvo(0x27466b, { env: 'studio', shine: .8, interior: true }); v.tails.emissiveIntensity = .3; leather(v); exterior(v); v.welcome.value = 1;
  const ring = grp(0, 0, -R, s), stands = RIDES.map((r, i) => {
    const a = i * STEP, g = grp(Math.sin(a) * R, 0, Math.cos(a) * R, ring), lit = glow(new THREE.Color(r.color), .5), turn = grp(0, .06, 0, g), car = r.make ? r.make({ env: 'studio', shine: .8 }) : v; turn.add(car); lit.toneMapped = true;
    cyl(3.12, 3.2, .06, mat(0x1a1e25, { roughness: .3, metalness: .6 }), 0, .03, 0, g, 90).castShadow = false; const e = M(new THREE.TorusGeometry(3.14, .02, 8, 110), lit, 0, .056, 0, g); e.rotation.x = Math.PI / 2; e.castShadow = false; return { r, g, turn, car, lit, spin: .35, on: 0, lamp: r.make ? 2.4 : 2.3 };
  });
  // Only the car in front throws a real shadow; the others stand on their painted one. Small parts never need to.
  for (const q of stands) { q.cast = []; q.car.traverse(o => { if (!o.isMesh || !o.castShadow) return; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > .3) q.cast.push(o); else if (q.r.make) o.castShadow = false; }); q.casts = true; }
  const sun = s.userData.sun; sun.shadow.autoUpdate = false; let late = 1;
  lamp(s, 0xcfe2ff, 26, -4, 4.1, 3.4, 12); lamp(s, 0xffe6cc, 26, 4, 4.1, 3.4, 12); lamp(s, 0xffffff, 30, 0, 4.4, -4.4, 14);
  const z = K.makeZek(); tailor(z); s.add(z.root); z.root.position.set(3.4, 0, 1.5); z.root.rotation.y = -1.9; z.setFace('smug');
  let at = 0, ang = STEP * 1.6, look = RIDES[0].y, tick = 0; const wrap = i => ((i % N) + N) % N, cur = () => stands[wrap(at)];
  onUpdate(dt => {
    ang = damp(ang, at * STEP, 4.6, dt); ring.rotation.y = -ang; const near = Math.round(ang / STEP); if (near !== tick) { tick = near; sfx.tick(); }
    stands.forEach((q, i) => { const me = i === wrap(at); q.on = damp(q.on, me ? 1 : 0, 5, dt); if (me) q.spin += dt * .13; else q.spin = damp(q.spin, .35, 2, dt); q.turn.rotation.y = q.spin + ang; q.lit.emissiveIntensity = lerp(.4, 1.9, q.on); q.car.lamps.emissiveIntensity = q.lamp * lerp(.12, 1, q.on); q.car.tails.emissiveIntensity = lerp(.25, 1.3, q.on); const near = q.on > .03; if (near !== q.casts) { q.casts = near; for (const o of q.cast) o.castShadow = near; } });
    late += dt; if (late > .03) { late = 0; sun.shadow.needsUpdate = true; }
    look = damp(look, cur().r.y, 4, dt); C.look.y = lerp(.42, .6, look); z.update(dt);
  });
  cine(true); const tall = innerHeight > innerWidth, eye = tall ? [0, 2.3, 9.6] : [0, 1.95, 8.3], aim = [0, .5, 0], lens = tall ? 44 : 41; shot([-5.4, .8, 6.2], [0, .7, -1.5], 40); fade(0, .7); await camTo(eye, aim, lens, 2.3, ease.soft);
  await say('zek', 'I should pick a car. Slowly. Like a rich person.', { char: z, face: 'smug' });
  const id = await minigame({ title: 'PICK A RIDE', fallback: null, immediate: true }, (mg, done) => {
    document.body.classList.add('nohud'); const el = mg.ui(`${CSS}<div class="dots">${RIDES.map((r, i) => `<button data-i="${i}" aria-label="${r.name}"></button>`).join('')}</div><div class="how">${matchMedia('(pointer:coarse)').matches ? 'Swipe to browse' : 'Scroll to browse, Enter to take it'}</div><button class="turn prev" aria-label="Previous car">&#9664;</button><button class="turn next" aria-label="Next car">&#9654;</button><div class="card" aria-live="polite"><h2></h2><div class="sub"></div><div class="quip"></div></div><div class="side">${BARS.map(b => `<div><div class="stat"><span>${b}</span><b></b></div><i><em></em></i></div>`).join('')}<button class="btn green take">Take this one</button></div>`, 'garage');
    const q = x => el.querySelector(x), all = x => [...el.querySelectorAll(x)]; let sum = 0, last = -1, down = null;
    const paint = () => { const { r } = cur(); el.style.setProperty('--c', r.color); q('h2').textContent = r.name; q('.sub').textContent = r.sub; q('.quip').textContent = r.quip; all('.side em').forEach((e, i) => { e.style.transform = `scaleX(${r.stats[i] / 100})`; }); all('.stat b').forEach((e, i) => { e.textContent = r.stats[i]; }); all('.dots button').forEach((b, i) => b.classList.toggle('on', i === wrap(at))); };
    const go = d => { at += d; const c = cur(); for (const q of stands) if (q.spin > Math.PI) q.spin -= TAU; sfx.whoosh(); z.setFace(c.r.id === 'doorstop' ? 'w' : 'smug'); paint(); }, to = i => { let d = i - wrap(at); if (d > N / 2) d -= N; if (d < -N / 2) d += N; if (d) go(d); }, take = () => done(wrap(at));
    mg.listen(window, 'wheel', e => { if (G.pause || e.target.closest?.('#menu,#tools')) return; const n = (e.deltaY || e.deltaX) * (e.deltaMode ? 33 : 1); if (Math.sign(n) !== Math.sign(sum)) sum = 0; sum += n; if (Math.abs(sum) < 40 || G.real - last < .2) return; go(Math.sign(sum)); sum = 0; last = G.real; });
    mg.key({ ArrowRight: () => go(1), ArrowDown: () => go(1), KeyD: () => go(1), KeyS: () => go(1), ArrowLeft: () => go(-1), ArrowUp: () => go(-1), KeyA: () => go(-1), KeyW: () => go(-1), ...Object.fromEntries(RIDES.map((_, i) => ['Digit' + (i + 1), () => to(i)])) });
    mg.listen(window, 'keydown', e => { if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !G.pause && !e.target.closest?.('button')) { e.preventDefault(); take(); } });
    mg.listen(window, 'pointerdown', e => { down = e.target.closest?.('button,#vol,#tools,#menu') ? null : { x: e.clientX, y: e.clientY }; });
    mg.listen(window, 'pointerup', e => { if (!down) return; const d = e.clientX - down.x; if (Math.abs(d) > 42 && Math.abs(d) > Math.abs(e.clientY - down.y)) go(d < 0 ? 1 : -1); else if (Math.abs(d) < 8 && e.clientY < innerHeight * .62) { const k = e.clientX / innerWidth; if (k < .27) go(-1); else if (k > .73) go(1); } down = null; });
    q('.prev').onclick = e => { e.currentTarget.blur(); go(-1); }; q('.next').onclick = e => { e.currentTarget.blur(); go(1); }; q('.dots').onclick = e => { const b = e.target.closest('button'); if (b) { b.blur(); to(+b.dataset.i); } }; q('.take').onclick = take; paint();
  });
  document.body.classList.remove('nohud'); if (id !== null) at += id - wrap(at); else { at = Math.round(at / N) * N; } const { r, car } = cur(); cine(true); sfx.engine(); C.shake = .03; z.pose('jump'); wait(.45).then(() => z.pose('stand'));
  camTo([-2.6, 1.15, 6.1], [0, r.y * .8, .2], 40, 1.5, ease.soft); await say('zek', r.line, { char: z, face: 'smug' }); await fade(1, .4, '#000');
  // Take what the next scene needs off its stand before this hall is torn down.
  for (const q of stands) for (const o of q.cast) o.castShadow = true;
  for (const o of [v, car, z.root]) { o.removeFromParent(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); } v.welcome.value = 0; return { ride: r, v, shell: r.make ? car : null, z };
}
