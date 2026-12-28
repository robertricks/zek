// The AMD board meeting, the fire, and the rats
import { rooftops, officeWindows, headquarters } from './outdoor-life.js';
import { conference, facade, plaza } from './set-detail.js';
import { THREE, V, G, C, FX, TAU, ease, rand, pick, clamp, lerp, damp, newScene, shot, camTo, orbit, onUpdate, tween, wait, fade, cine, hint, say, reveal, ui, minigame, pop, shake, hitstop, music, sfx, setBloom, fmt, setMoney } from './core.js';
import * as K from './models.js';
import { skyTex } from './scenes1.js';
import { hedgeSuit, makeRuin } from './tank.js';
const { mat, glow, box, rbox, cyl, sph, plane, tex, grp, lamp } = K;

// Zek's calls are good. Every option works, and the board can see it.
const AG = [
  ['1. PRODUCT', 'What do we build next?', [['One chip. Everything on it.', 'Twice the speed. Half the power.'], ['Stack the memory on top.', 'Fastest chip ever tested.'], ['Ship it a year early.', 'Every competitor just sat down.']]],
  ['2. CUSTOMERS', 'Who do we sell to?', [['All ten hyperscalers. Today.', 'All ten said yes.'], ["Rent the chips. Don't sell them.", 'Revenue every month. Forever.'], ['Every country. One each.', '195 orders. Two moons.']]],
  ['3. RESEARCH', 'Forty billion dollars. Where does it go?', [['Fix the drivers.', 'The drivers work. Grown men wept.'], ['Buy the whole fab.', 'Supply problem: gone.'], ['Hire every compiler nerd alive.', 'The software is... good?']]],
  ['4. AI SAFETY', 'Doc has called 400 times today.', [['Ship an off switch.', 'Doc slept for the first time in a year.'], ['No human batteries. In writing.', 'Doc cried. Governments signed it.'], ['Put Doc in charge of safety.', 'Safest chip on Earth.']]],
  ['5. THE CLOSE', 'How do we get past $600?', [['Buy back the shares.', 'Six fifty-eight. It is 11:40.'], ['Announce it all at once.', 'Six fifty-eight. It is 11:40.'], ['I already did it.', 'Six fifty-eight. It is 11:40.']]],
];
const PR = [140, 214.6, 307.2, 416.5, 538.9, 658];
const usd = v => '$' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));

// The same outlines drive the dimensional wall letters and the stock display.
// Coordinates use a 100-unit cap height with the baseline at y = 0.
function boardLogo(scene) {
  const polygon = points => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const a = polygon([[0,0],[42,100],[71,100],[117,0],[89,0],[80,20],[36,20],[28,0]]);
  a.holes.push(polygon([[44,38],[72,38],[57,76]]));
  const m = polygon([[125,0],[125,100],[147,100],[181,63],[215,100],[237,100],
    [237,0],[212,0],[212,62],[183,30],[179,30],[150,62],[150,0]]);
  const d = new THREE.Shape();
  d.moveTo(254,0); d.lineTo(254,100); d.lineTo(298,100);
  d.bezierCurveTo(375,100,375,0,298,0); d.closePath();
  const hole = new THREE.Path();
  hole.moveTo(279,19); hole.lineTo(296,19);
  hole.bezierCurveTo(341,19,341,81,296,81); hole.lineTo(279,81); hole.closePath();
  d.holes.push(hole);
  const arrow = polygon([[369,110],[485,110],[485,-6],[453,26],[453,78],[401,78]]);
  const corner = polygon([[368,-7],[368,32],[400,64],[400,25],[439,25],[407,-7]]);
  const shapes = [a, m, d, arrow, corner];
  const metal = mat(0x78828d, { metalness: .78, roughness: .29 });
  const face = mat(0xf7f9fc, { roughness: .33, emissive: 0xddeaff, emissiveIntensity: .38 });
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: 8, bevelThickness: .85, bevelSize: .72, bevelSegments: 2, curveSegments: 16
  });
  geometry.translate(-242.5, -51.5, 0);
  const letters = K.M(geometry, [face, metal], 0, 3.29, 5.942, scene);
  letters.name = 'AMD wall letters';
  letters.rotation.y = Math.PI;
  letters.scale.setScalar(.00645);
  const logo = new Path2D();
  for (const shape of shapes) {
    for (const path of [shape, ...shape.holes]) {
      const pts = path.getPoints(20);
      logo.moveTo(pts[0].x, pts[0].y);
      for (const pt of pts.slice(1)) logo.lineTo(pt.x, pt.y);
      logo.closePath();
    }
  }
  return ctx => {
    ctx.save(); ctx.translate(30, 62); ctx.scale(.37, -.37);
    ctx.fillStyle = '#f7f9fc'; ctx.fill(logo, 'evenodd'); ctx.restore();
  };
}

let hideP = false;
export async function boardScene() {
  hideP = false;
  const s = newScene({ bg: skyTex('#5fa8e8', '#cfe6f7', '#f5efe0'), amb: .55, env: .4, sun: 1.9, sunPos: [-9, 9, -3], area: 9 }); setBloom(.28, 1); const fl = plane(16, 12, mat(0x2a2d33, { roughness: .25, metalness: .3 }), 0, 0, 0, s); fl.rotation.x = -Math.PI / 2; // the ceiling has a piece in it that will not be there for long
  const HX = 0, HZ = 3.75, RIM = [...Array(15)].map((_, i) => { const a = i / 15 * TAU, r = i % 2 ? .82 : 1.22; return [HX + Math.cos(a) * r * rand(.9, 1.1), HZ + Math.sin(a) * r * rand(.9, 1.1)]; }), path = o => { RIM.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); o.closePath(); return o; }, cs = new THREE.Shape(); cs.moveTo(-8, -6); cs.lineTo(8, -6); cs.lineTo(8, 6); cs.lineTo(-8, 6); cs.closePath(); cs.holes.push(path(new THREE.Path())); const cm = mat(0xe9ebee, { side: 2 }), top = g => { const o = K.M(g, cm, 0, 4.4, 0, s); o.rotation.x = Math.PI / 2; o.castShadow = false; return o; }; top(new THREE.ShapeGeometry(cs)); const plug = top(new THREE.ShapeGeometry(path(new THREE.Shape()))), torn = grp(0, 0, 0, s), rb = mat(0x4a4f57, { metalness: .8, roughness: .5 }); RIM.forEach(([x, y], i) => { const a = Math.atan2(y - HZ, x - HX), b = box(rand(.25, .5), .1, rand(.14, .3), i % 2 ? mat(0xcfd3d8) : mat(0x8b929b, { roughness: 1 }), x, 4.36 - rand(.1), y, torn); b.rotation.set(rand(-.5, .5), -a, rand(-.7, .1)); if (i % 3 === 0) { const w = K.tube([[x, 4.4, y], [x - Math.cos(a) * .12, 4.1, y - Math.sin(a) * .12], [x - Math.cos(a) * .05, rand(3.5, 3.9), y]], .014, rb, torn, false, 10); w.castShadow = false; } }); const ray = K.M(new THREE.CylinderGeometry(.95, 1.5, 4.4, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 }), HX, 2.2, HZ, torn); ray.castShadow = false; torn.visible = false; const ruin = makeRuin(s); const wl = mat(0x2b2f38, { roughness: .9 }); box(16, 4.4, .1, wl, 0, 2.2, 6, s).castShadow = false; box(.1, 4.4, 12, wl, 8, 2.2, 0, s).castShadow = false;
  conference(s);
  const glass=facade(false);
  // The meeting room sits above street level. Anchor the towers on a city
  // floor so their undersides never show through the windows.
  const city=plane(460,460,mat(0x81949d,{roughness:1}),0,-19,0,s);
  city.rotation.x=-Math.PI/2;
  city.castShadow=false;
  const skyline=grp(0,0,0,s);
  const towers=[0xc1c4c3,0xdbd1c2,0xb4c8d0].map(c=>mat(c,{map:glass,roughness:.46}));
  for (let i = 0; i < 9; i++) { box(.1, 4.4, .14, mat(0x15171b), -8 + i * 2, 2.2, -6, s); if (i < 7) box(.14, 4.4, .1, mat(0x15171b), -8, 2.2, -6 + i * 2, s); } for (let i = 0; i < 40; i++) { const h = rand(4, 20), a = i / 40 * Math.PI * 1.1 - 2.9; box(rand(5, 9), h, rand(5, 9), pick(towers), Math.cos(a) * rand(45, 100), h / 2 - 19, Math.sin(a) * rand(45, 100), skyline).castShadow = false; }
  rooftops(s,skyline);
  K.fuse(skyline);
  const wd = mat(0xffffff, { map: K.woodTex([64, 38, 26]), roughness: .18 }); rbox(3, .12, 7, .05, wd, 0, .98, .2, s); rbox(1, .9, 5, .04, mat(0x15171b), 0, .47, .2, s); const og = box(3.02, .03, 7.02, glow(0xff5a10, 1.6), 0, .905, .2, s); og.castShadow = false;
  const drawLogo = boardLogo(s);
  let price = PR[0], hist = [131, 135, 133, 138, 136, 140]; const T = tex(1024, 480, () => { }), drawT = () => { const c = T.g, W = 1024, H = 480; c.fillStyle = '#0a0c12'; c.fillRect(0, 0, W, H); drawLogo(c); c.font = 'bold 46px Arial'; c.textAlign = 'left'; const u = price >= 139, D = hist.slice(-70), top = Math.max(...D) * 1.12 || 1; c.fillStyle = u ? '#3dff8b' : '#ff4b4b'; if (!hideP) c.fillText(usd(price), 244, 62); c.lineWidth = 9; c.strokeStyle = c.fillStyle; c.beginPath(); D.forEach((v, i) => c.lineTo(30 + i / Math.max(24, D.length - 1) * (W - 60), H - 24 - v / top * (H - 120))); c.stroke(); T.needsUpdate = true; }; T.generateMipmaps = false; T.minFilter = THREE.LinearFilter; drawT(); const scr = K.makeMonitor(4.6, 2.15, T); scr.position.set(7.8, 2.6, .2); scr.rotation.y = -Math.PI / 2; scr.children.slice(-2).forEach(o => { o.visible = false; }); s.add(scr);
  const z = K.makeZek('exec'), li = K.makePerson('lisa'), je = K.makePerson('jensen'), suit = hedgeSuit(z), bd = [], tb = []; const dr = grp(-5.6, 0, 5.9, s); box(1.7, 3, .08, mat(0x15171b), 0, 1.5, 0, dr); box(1.45, 2.75, .06, glow(0xe8f2ff, 1.1), 0, 1.38, -.03, dr); const lf = grp(-.72, 0, -.08, dr); rbox(1.44, 2.74, .06, .02, mat(0x5a3a26, { roughness: .4 }), .72, 1.37, 0, lf); je.root.position.set(-5.6, 0, 5.3); je.root.rotation.y = Math.PI; je.root.visible = false; s.add(je.root); z.root.position.set(0, .46, 3.95); z.root.rotation.y = Math.PI; rbox(1, .46, .8, .03, mat(0x15171b, { roughness: .4 }), 0, .23, 4.12, s); box(1.01, .03, .81, glow(0xff5a10, 1.4), 0, .4, 4.12, s).castShadow = false; li.root.position.set(0, 0, -4); s.add(z.root, li.root); for (let i = 0; i < 6; i++) { const k = i % 2 ? 1 : -1, p = K.makePerson('suit'); p.pose('sit', true); p.root.position.set(k * 1.95, -.18, -2 + Math.floor(i / 2) * 2.1); p.root.rotation.y = -k * Math.PI / 2; s.add(p.root); const c = grp(k * 2.05, 0, p.root.position.z, s); c.rotation.y = -k * Math.PI / 2; rbox(.6, .1, .55, .04, mat(0x15171b), 0, .55, 0, c); rbox(.6, .8, .1, .04, mat(0x15171b), 0, 1, -.3, c); cyl(.04, .04, .5, K.chrome(), 0, .28, 0, c); cyl(.28, .3, .04, K.chrome(), 0, .02, 0, c); bd.push(p); tb.push(box(.26, .01, .36, mat(0xffffff), k * 1.1, 1.048, p.root.position.z, s), cyl(.04, .035, .11, new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: .5, roughness: .05 }), k * 1.2, 1.1, p.root.position.z + .4, s)); } tb.forEach(o => { o.y0 = o.position.y; o.vy = 0; o.vr = 0; });
  lamp(s, 0xfff4e4, 14, 0, 4, 1.5, 11); lamp(s, 0xfff4e4, 10, 0, 4, -3, 10); const al = lamp(s, 0xff2010, 0, 0, 3.6, 0, 16); let chaos = 0; const fires = [V(-1, 1.05, 1.6), V(.9, 1.05, -.9), V(5, 0, -3), V(-5, 0, 3), V(-4.6, 0, -3.2), V(4.4, 0, 4)]; z.root.visible = false; onUpdate((dt, t) => { z.update(dt); suit.update(dt); ruin.step(dt); li.update(dt); je.update(dt); bd.forEach(p => p.update(dt)); for (const o of tb) if (o.vy || o.position.y > o.y0) { o.vy -= 9.8 * dt; o.position.y += o.vy * dt; o.rotation.y += o.vr * dt; if (o.position.y <= o.y0) { o.position.y = o.y0; o.vy = o.vy < -.5 ? -o.vy * .3 : 0; } } if (chaos) { al.intensity = (Math.sin(t * 9) + 1) * 26 * chaos; fires.slice(0, Math.ceil(chaos * 6)).forEach(f => FX.fire(f, .7 + chaos * .7)); if (Math.random() < .02) shake(.07); } });
  music('board'); cine(true); shot([-5.6, 2.8, 5.2], [0, 1.2, -1], 52); fade(0, .7, null); hint('AMD headquarters'); await camTo([-3.4, 2.1, 1.5], [0, 1.4, -4], 46, 3, ease.soft); hint(''); await reveal(li, 'LISA OF AMD', 'CEO. Legend.', '#ff6a1a', { dist: 1.85, side: .28 }); shot([1.2, 1.8, -1.4], [0, 1.65, -4], 38); await say('lisa', "AMD's stock price is at $140. And Zek is late.", { char: li });
  // Vietnam to Santa Clara, nonstop
  suit.wear(); shot([.9, 2.15, -2.3], [0, 2.75, 3.9], 50); camTo([.7, 2.1, -1.7], [0, 2.7, 3.9], 48, 1.2, ease.in); sfx.fall(); const dusty = onUpdate(() => { if (Math.random() < .5) FX.emit(V(HX + rand(-.9, .9), 4.35, HZ + rand(-.9, .9)), { n: 1, color: 0xd8dade, speed: .3, life: 1, size: .12, g: 5, glow: false }); shake(.018); }); bd.forEach(p => p.setFace('shock')); await wait(1.05); dusty();
  plug.visible = false; torn.visible = true; z.root.visible = true; z.pose('cheer', true); z.setFace('shock'); const hp = V(HX, 4.2, HZ); ruin.chunks(hp, [0xe9ebee, 0xcfd3d8, 0x8b929b, 0x5b626c], 70, 5.5, .5); FX.emit(hp, { n: 40, color: [0xe4e6ea, 0xb9bdc4], speed: 5, life: 2.2, size: 1.1, grow: 2.6, glow: false, alpha: .6, spread: .8 }); FX.emit(hp, { n: 22, color: [0xffe08a, 0xffffff], speed: 7, life: .8, size: .09, g: 9 }); sfx.crash(); shake(.55); hitstop(.09); await tween(.2, k => { z.root.position.y = lerp(4.6, .46, k); }, ease.in);
  z.pose('crouch', true); sfx.cannon(); shake(.5); for (const o of tb) { o.vy = rand(1.6, 3.6); o.vr = rand(-7, 7); o.position.y += .01; } ruin.chunks(V(0, .5, 3.6), [0x15171b, 0xe9ebee, 0x8b929b], 26, 5, .3); FX.emit(V(0, .5, 3.9), { n: 34, color: [0xd8dade, 0xa9adb4], speed: 6, up: .6, life: 1.9, size: .9, grow: 2.6, glow: false, alpha: .55, spread: .5 }); await wait(1.15); shot([.9, 1.0, 1.5], [0, 1.25, 3.95], 44); camTo([.5, 1.35, 1.35], [0, 1.4, 3.95], 40, 2, ease.soft); z.pose('stand'); z.setFace('smug'); sfx.power(); await wait(.9); await say('zek', 'Sorry I am late. I took the tank.', { char: z }); shot([1.2, 1.8, -1.4], [0, 1.65, -4], 38); await say('lisa', 'We have a door.', { char: li });
  shot([-.9, 1.4, .9], [0, 1.3, 4], 42); camTo([-.6, 1.5, 1], [0, 1.4, 4], 40, 1.4, ease.soft); sfx.dash(); await Promise.all([0, 1, 2].map(i => tween(.45, k => suit.on(i, 1 - k), ease.out)).concat(tween(.45, k => suit.helmet(1 - Math.max(.001, k)), ease.out))); suit.helmet(0); z.shades.visible = false; z.setFace('w'); sfx.clamp(); bd.forEach(p => p.setFace('w')); await wait(.35);
  sfx.thunk(); shot([0, 1.95, .6], [0, 1.9, 4.06], 38); z.shades.visible = true; z.shades.position.y = 1.5; sfx.whoosh(); await tween(.55, k => { z.shades.position.y = 1.5 * (1 - k); z.shades.rotation.z = (1 - k) * .5; }, ease.in); sfx.thunk(); shake(.05); await wait(.35); await reveal(z, 'EXECUTIVE ZEK', 'High business mogul', '#2fbf6b', { dist: 2.35, side: -.25 }); await say('zek', 'We can get it to $600 by lunch.', { char: z }); shot([1.6, 1.8, -1], [0, 1.6, -4], 40); li.setFace('happy'); await say('lisa', 'Floor is yours.', { char: li }); li.setFace('w'); z.pose('podium');
  const cams = [[[-3, 2.7, 5.6], [.5, 1.1, 0], 56], [[3, 2.4, 5.6], [-.3, 1.2, 0], 56], [[1.3, 3.7, 5.7], [0, 1, 0], 58], [[-.9, 2.2, .3], [.1, 1.6, 4.06], 44], [[1.7, 1.7, 1.7], [0, 1.75, 4.06], 40]];
  const r = await minigame({ title: 'BOARD MEETING', how: 'Pick. Slam. Stock goes up.', art: 'board', fallback: { m: [] } }, (mg, done) => {
    let r2 = 1, i = -1, st = '', w = 0, v = 0, ch = null, tm = 0, tgt = PR[0], ti = 0, box1, opt; const m = []; const H = mg.ui('<div class="big" id="px"></div><div class="meter"><i style="background:#2fbf6b;width:0"></i></div><div>Target $600</div>', 'topbox combat stock');
    const show = () => { i++; if (i >= AG.length) return done({ m }); const [a, q, o] = AG[i]; st = 'pick'; tm = 16; const c = cams[i]; C.fn = null; camTo(...c, 1.1); box1 = mg.ui(`<b>${a}</b>${q}`, 'agenda'); opt = mg.ui(o.map((x, k) => `<button data-i="${k}">${x[0]}</button>`).join(''), 'choices'); opt.onclick = e => { const b = e.target.closest('button'); if (b) sel(+b.dataset.i); }; sfx.whoosh(); };
    const sel = k => { if (st !== 'pick') return; ch = AG[i][2][k]; m.push(ch[0]); sfx.tick(); opt.remove(); box1.innerHTML = `<b>${ch[0]}</b>Tap Space or click to slam<div class="meter" style="margin-top:10px"><i id="sl"></i></div>`; st = 'slam'; v = 0; w = .15; z.setFace('smug'); camTo([i % 2 ? -1.15 : 1.15, 2.35, 1.35], [0, 1.72, 3.75], 50, .45); z.reach = { L: { p: FP[0].clone(), w: 0 }, R: { p: FP[1].clone(), w: 0 } }; sa = 9; };
    const FP = [V(-.34, 1.11, 3.46), V(.34, 1.11, 3.46)]; let sa = 9, hitD = true, last = false; // two fists, one table (Zek faces -z, so Zek's left is -x)
    const bang = () => { hitD = true; sfx.table(); shake(.13); hitstop(.045); z.headX = .22; for (const f of FP) FX.emit(f, { n: 9, color: [0xffd27a, 0xffffff], speed: 2.4, up: .8, life: .35, size: .07, g: 5 }); for (const o of tb) { o.vy = rand(.7, 1.5) * (o.position.z > 0 ? 1.2 : .8); o.vr = rand(-3, 3); } bd.forEach(p => { p.headX = -.12; }); if (last) win(); };
    const slam = () => { if (st !== 'slam' || w > 0 || last) return; if (!hitD) bang(); v += .125; sa = 0; hitD = false; if (v >= 1) last = true; };
    const win = () => { last = false; { st = 'res'; w = 3.1; tgt = PR[i + 1]; box1.innerHTML = `<b>PASSED</b>${ch[1]}`; sfx.cash(); sfx.cheer(); pop(i < 4 ? `AMD +${Math.round((PR[i + 1] / PR[i] - 1) * 100)}%` : '$658!', '#7dffa9', mg); bd.forEach((p, k) => { p.setFace('happy'); if (k <= i + 1) p.pose('cheer'); }); li.setFace('happy'); FX.emit(V(0, 2.8, 1), { n: 26 + i * 12, color: [0x2fff8a, 0xffd34a, 0xff8a3a], speed: 4, life: 1.8, size: .13, g: 3 }); wait(1.7).then(() => bd.forEach(p => p.pose('sit'))); } };
    mg.listen(window, 'pointerdown', e => { if (!e.target.closest('#tools')) slam(); }); mg.key({ Space: slam, Digit1: () => sel(0), Digit2: () => sel(1), Digit3: () => sel(2) }); show();
    mg.update(dt => { w -= dt; price = damp(price, tgt, 1.8, dt); if (z.reach && z.reach.L) { sa += dt; const h = sa < .085 ? ease.out(sa / .085) : sa < .15 ? 1 - ((sa - .085) / .065) ** 2 : 0, on = st === 'slam' || sa < .5; z.headX = damp(z.headX || 0, h ? -.16 : 0, 12, dt); bd.forEach(p => { p.headX = damp(p.headX || 0, 0, 8, dt); }); FP.forEach((f, q) => { const r = z.reach[q ? 'R' : 'L']; r.p.set(f.x * (1 + h * .12), f.y + h * .52, f.z + h * .2); r.w = damp(r.w, on ? 1 : 0, 16, dt); }); if (!hitD && sa >= .17) bang(); if (st !== 'slam' && r2 < .02) z.reach = { L: null, R: null }; r2 = z.reach.L ? z.reach.L.w : 0; } if ((ti += dt) > .1) { ti = 0; hist.push(Math.max(.02, price * (1 + rand(-.025, .025)))); drawT(); } const p = H.querySelector('#px'); p.textContent = `AMD ${usd(Math.abs(tgt - price) < .3 ? tgt : price)}`; p.style.color = price >= 139 ? '#7dffa9' : '#ff5b5b'; H.querySelector('i').style.width = clamp((price - 140) / 460 * 100, 0, 100) + '%'; if (st === 'pick' && (tm -= dt) < 0) { pop('ZEK DECIDES', '#ffcf4a', mg); sel(Math.floor(rand(3))); } if (st === 'slam') { v = Math.max(0, v - dt * .1); const e = box1.querySelector('#sl'); if (e) e.style.width = v * 100 + '%'; } if (st === 'res' && w <= 0) { box1.remove(); show(); } });
  });
  G.stats.board = r.m.length ? '$140 to $1,000,000' : '$1,000,000 (briefly)'; price = 658; drawT(); z.reach = { L: null, R: null }; z.headX = 0; cine(true); bd.forEach(p => { p.pose('sit'); p.setFace('happy'); });
  // six hundred to one million
  shot([1.2, 1.8, -1.4], [0, 1.65, -4], 38); await say('lisa', 'Six fifty-eight! Zek, how?', { char: li }); shot([3, 2, .2], [7.8, 2.5, .2], 48); z.setFace('smug'); await say('zek', 'Watch this.', { char: z }); music('trade'); sfx.fanfare(); hideP = true; drawT(); const big = ui('$658.00', 'pop'); big.style.cssText = 'animation:none;top:20%;color:#4dff94;font-size:clamp(34px,9vw,120px)'; camTo([5, 2.4, .2], [7.8, 2.6, .2], 46, 2.6, ease.lin); let n = 0, cut = 0;
  await tween(5, k => { price = Math.pow(10, lerp(Math.log10(658), 6, k)); if (k >= 1) price = 1e6; big.textContent = usd(price).replace(/\.\d+$/, ''); shake(.02 + k * .05); if (++n % 3 === 0) { hist.push(price); drawT(); } if (n % 9 === 0) sfx.coin(); FX.emit(V(rand(-3, 3), 3.6, rand(-3, 4)), { n: 2, color: [0x2fff8a, 0xffd34a, 0xff8a3a, 0xffffff], speed: 1.5, life: 2, size: .13, g: 3 }); if (k > .5 && !cut) { cut = 1; bd.forEach(p => p.pose('cheer')); li.pose('cheer'); li.setFace('happy'); z.pose('cheer'); z.setFace('happy'); shot([-5.6, 3, 5.2], [.4, 1.3, .4], 54); camTo([-3.2, 2.6, 5.4], [.2, 1.3, 0], 50, 2.6, ease.soft); } }, ease.lin);
  sfx.cheer(); sfx.fanfare(); big.textContent = '$1,000,000'; await wait(1.5); big.remove();
  // Jensen walks in
  music(null); sfx.thunk(); shot([-3.2, 1.7, 2.6], [-5.6, 1.4, 5.6], 44); bd.forEach(p => { p.pose('sit'); p.setFace('shock'); }); li.pose('stand'); z.pose('stand'); je.root.visible = true; je.setFace('smug'); await tween(.5, k => { lf.rotation.y = k * 1.9; }, ease.back); je.walk = 1; await tween(1.2, k => { je.root.position.set(lerp(-5.6, -4.3, k), 0, lerp(5.3, 3.6, k)); je.root.rotation.y = lerp(Math.PI, 2.2, k); }, ease.lin); je.walk = 0; shot([.75, 1.75, -2.2], [0, 1.66, -4], 34); await wait(.6); li.setFace('shock'); sfx.bonk(); shake(.06); await camTo([.45, 1.72, -2.75], [0, 1.68, -4], 30, .22); await wait(.95); music('board');
  je.root.rotation.y = 2.35; await reveal(je, 'JENSEN', 'NVIDIA. The jacket.', '#76b900', { dist: 1.95, side: .3 }); shot([-2.4, 1.75, 1.9], [-4.3, 1.62, 3.6], 36); je.pose('shrug'); await say('jensen', 'Lisa is another one of my very good friends!', { char: je, shout: true }); shot([1.2, 1.8, -1.4], [0, 1.65, -4], 38); li.setFace('shock'); await wait(1);
  // and it is gone
  sfx.alarm(); music('boss'); shot([3.4, 2.1, .2], [7.8, 2.5, .2], 48); camTo([5, 2.4, .2], [7.8, 2.6, .2], 44, 2.4, ease.lin); const dn = ui('$1,000,000', 'pop'); dn.style.cssText = big.style.cssText; dn.style.color = '#ff4b4b'; n = 0; await tween(2.2, k => { price = 1e6 * Math.pow(1 - k, 3); if (k >= 1) price = 0; dn.textContent = usd(price).replace(/\.\d+$/, ''); shake(.05); if (++n % 2 === 0) { hist.push(price); drawT(); } }, ease.lin); hist.push(0, 0, 0); drawT(); dn.textContent = '$0'; hideP = false; chaos = 1; sfx.boom(); shake(.35); for (const f of fires) FX.boom(f, 1.1); await wait(1.1); dn.remove();
  bd.forEach(p => { p.pose('rage'); p.setFace('shock'); }); li.pose('shrug'); li.setFace('shock'); je.pose('shrug'); ui('AMD $0 &nbsp; &#9660; 100% &nbsp;&nbsp; TRADING HALTED &nbsp;&nbsp; AMD $0 &nbsp; &#9660; 100% &nbsp;&nbsp; TRADING HALTED &nbsp;&nbsp; AMD $0', 'ticker'); shot([-5.4, 3, 5], [.6, 1.2, -.4], 54); await camTo([-3.6, 2.4, 5.2], [.4, 1.2, 0], 50, 1.8, ease.soft); shot([1.2, 1.8, -1.4], [0, 1.65, -4], 38); await say('lisa', 'ZEK?!', { char: li, shout: true }); music(null); shot([.35, 1.98, 1.9], [0, 1.9, 4.06], 36); z.pose('stand'); z.shades.visible = false; z.setFace('w'); await wait(.9); z.setFace('smug'); await say('zek', 'Good thing I sold this morning.', { char: z }); await say('zek', "I'm a head out. Hehe.", { char: z }); z.setFace('happy'); sfx.steam(); z.root.rotation.y = 0; z.walk = 1.4; tween(1.1, k => { z.root.position.z = 4.06 + k * 1.4; z.root.position.y = .46 * (1 - clamp(k * 2.2 - .8, 0, 1)); }, ease.lin); await wait(.5); await fade(1, .5, '#fff');
}

export async function finaleScene() {
  const s = newScene({ bg: skyTex('#1a0a14', '#a03018', '#ff9040'), fog: [0x6a2414, 40, 190], amb: .4, env: .3, sun: 1.5, sunPos: [-6, 12, 16], sunColor: 0xffc090, area: 16, near: .2 }); setBloom(.6, .9); const g = plane(260, 260, mat(0x33302e, { roughness: .8 }), 0, 0, 0, s); g.rotation.x = -Math.PI / 2; const wk = plane(7, 60, mat(0x6a655f, { roughness: .9 }), 0, .02, 4, s); wk.rotation.x = -Math.PI / 2;
  const wt=officeWindows(), FL=[];
  const slab=mat(0xd8d4cc);
  for(let i=0;i<15;i++){
    const f=grp(0,.8+i*1.6,-24,s);
    const fm=mat(0xffffff,{map:wt,emissiveMap:wt,emissive:0xffffff,emissiveIntensity:.55,roughness:.2,metalness:.3});
    const wall=box(15,1.35,11,fm,0,0,0,f);
    const uv=wall.geometry.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setY(j,(i+uv.getY(j))/15);
    box(15.4,.24,11.4,slab,0,.78,0,f);
    f.v=V(); f.w=V(); FL.push(f);
    f.windows=fm;
  }
  headquarters(FL);
  // the real logo, cut from its own outline and extruded: three letters and the arrow, each on its own dying circuit
  const pg = q => { const h = new THREE.Shape(); q.forEach(([x, y, ...r], i) => { const X = x - 12, Y = 12 - y; if (!i) h.moveTo(X, Y); else if (r.length) h.bezierCurveTo(X, Y, r[0] - 12, 12 - r[1], r[2] - 12, 12 - r[3]); else h.lineTo(X, Y); }); h.closePath(); return h; }, LA = pg([[2, 9.52], [0, 14.48], [1.309, 14.48], [1.679, 13.498], [3.9, 13.498], [4.308, 14.48], [5.646, 14.48], [3.432, 9.52]]), LD = pg([[12.492, 9.52], [12.492, 14.48], [14.549, 14.48], [16.528, 14.48, 17.429, 13.434, 17.429, 12.008], [17.429, 10.648, 16.492, 9.52, 14.682, 9.52]]);
  LA.holes.push(pg([[2.744, 10.703], [3.535, 12.635], [2.008, 12.635]])); LD.holes.push(pg([[13.729, 10.43], [14.521, 10.43], [15.691, 10.43, 16.151, 11.141, 16.151, 12], [16.151, 12.728, 15.779, 13.572, 14.535, 13.572], [13.729, 13.572]]));
  const LM = pg([[6.209, 9.52], [6.209, 14.48], [7.447, 14.48], [7.447, 11.383], [8.785, 12.945], [8.973, 12.945], [10.311, 11.389], [10.311, 14.48], [11.549, 14.48], [11.549, 9.52], [10.47, 9.52], [8.878, 11.365], [7.287, 9.52]]), AR = [pg([[18.324, 9.137], [19.883, 10.697], [22.439, 10.697], [22.439, 13.254], [24, 14.814], [24, 9.137]]), pg([[19.881, 11.01], [18.277, 12.613], [18.277, 14.863], [20.523, 14.863], [22.127, 13.256], [19.881, 13.256]])];
  const lb = grp(0, 1.4, 5.8, FL[8]); box(14.6, 3.7, .12, mat(0x0b0c0f, { roughness: .35, metalness: .4 }), 0, 0, 0, lb); for (const y of [-.75, .75]) box(13.6, .1, .22, mat(0x2a2d33, { metalness: .8, roughness: .4 }), 0, y, .14, lb); const steel = new THREE.MeshBasicMaterial({ vertexColors: true }); // sides carry their own shading, so the fire cannot bleach the depth out
  plaza(s);
  const nightWindows=facade(true);
  [LA, LM, LD, AR].forEach((h, i) => { const fc = new THREE.MeshBasicMaterial({ color: 0xd9d9d9 }), m = new THREE.Mesh(new THREE.ExtrudeGeometry(h, { depth: 1.7, curveSegments: 20, bevelEnabled: true, bevelThickness: .07, bevelSize: .035, bevelOffset: -.035, bevelSegments: 3 }), [fc, steel]); { const G2 = m.geometry, N = G2.attributes.normal, K2 = []; for (let q = 0; q < N.count; q++) { const v = .2 + .13 * N.getY(q) - .09 * N.getX(q); K2.push(v * 1.12, v * .98, v * .92); } G2.setAttribute('color', new THREE.Float32BufferAttribute(K2, 3)); } m.scale.setScalar(.558); m.position.z = .26; m.castShadow = true; lb.add(m); onUpdate((dt, t) => { fc.color.setScalar(fall && Math.sin(t * (29 + i * 5) + i * 2) + Math.sin(t * (41 + i * 7)) > .8 ? .16 : .74); }); }); for (let i = 0; i < 14; i++) { const h = rand(6, 18), k = i % 2 ? 1 : -1; box(9, h, 9, mat(0x514841, { map:nightWindows,emissiveMap:nightWindows,emissive:0xffccaa,emissiveIntensity:.49,roughness:.46 }), k * rand(20, 52), h / 2, -18 - rand(0, 40), s); } for (const k of [-1, 1]) for (let i = 0; i < 5; i++) K.tree(k * 5.4, -9 + i * 4.6, 1.1, s, 0x4a5a2a);
  const z = K.makeZek('exec'); z.shades.visible = true; z.root.position.set(0, 0, -5); z.walk = .62; z.setFace('smug'); s.add(z.root); const li = K.makePerson('lisa'); li.root.position.set(4.1, 0, 1.4); li.root.rotation.y = -2.5; li.setFace('shock'); li.pose('rage', true); s.add(li.root); for (let i = 0; i < 3; i++) { const p = K.makePerson('suit'); p.root.position.set(-4 - i * .8, 0, .5 - i); p.root.rotation.y = 2.6; p.setFace('shock'); p.pose('rage', true); s.add(p.root); onUpdate(dt => p.update(dt)); }
  let fall = 0, burn = .5, bt = 0, flames = 0, embers = 0, smoke = 0; const fp = lamp(s, 0xff6a1a, 260, 0, 9, -14, 60); onUpdate((dt, t) => { z.update(dt); li.update(dt); fp.intensity = 200 + Math.sin(t * 13) * 60 + Math.sin(t * 31) * 40; flames += dt * 60 * (4 * burn + 1);
    while (flames >= 1) { flames--; const p = V(rand(-7, 7), rand(1, FL[14].position.y + 1), -18 + rand(-1, .5)); if (Math.abs(p.y - FL[8].position.y - 1.4) < 2.9) p.x = (p.x < 0 ? -1 : 1) * rand(7.4, 8.2); FX.fire(p, 2.6 * burn + .6); } if (fall) {
      smoke += dt * 48;
      while (smoke >= 1) { smoke--; FX.smoke(V(rand(-14, 14), rand(0, 2), -15 + rand(-4, 5)), 5, 0x3a302a); }
      FL.forEach((f, i) => { if (fall > (14 - i) * .13) { f.windows.emissiveIntensity=0; f.windows.color.setHex(0x433548); f.v.y -= 9 * dt; f.position.addScaledVector(f.v, dt); f.rotation.x += f.w.x * dt; f.rotation.z += f.w.z * dt; const m = .5 + i * .24; if (f.position.y < m) { f.position.y = m; if (f.v.y < -3) { shake(.08); } f.v.multiplyScalar(-.12); f.w.multiplyScalar(.5); } } }); fall += dt; if ((bt -= dt) < 0 && fall < 4) { bt = .4; FX.boom(V(rand(-8, 8), rand(2, 16), -17), 3); sfx.boom(); } } });
  music('outro'); cine(true); shot([0, 1, 6], [0, 1.6, -5], 40); fade(0, .8, null); tween(9, k => { z.root.position.z = -5 + k * 7.6; }, ease.lin); await wait(1.4); FX.boom(V(3, 9, -17), 4); sfx.boom(); shake(.2); await wait(1); FX.boom(V(-4, 14, -17), 4); sfx.boom(); shake(.2); await camTo([1.6, .7, 6.4], [0, 2.6, -8], 46, 1.4); fall = .01; burn = 1; FL.forEach(f => { f.v.set(rand(-1.4, 1.4), 0, rand(-.6, 1.4)); f.w.set(rand(-.12, .2), 0, rand(-.24, .24)); }); shot([-14, 6.5, -5], [.6, 14.6, -18], 42); camTo([-12, 5.6, -5.4], [.4, 11.6, -18], 42, 2.3, ease.soft); shake(.35); sfx.boom(); await wait(.75); G.ts = .5; sfx.boom(); await wait(.95); shot([1.6, .7, 6.4], [0, 2.6, -8], 46); shake(.3); sfx.boom(); await wait(.8); G.ts = 1; await say('lisa', 'ZEEEEEK!', { char: li, shout: true }); shot([.5, 1.35, z.root.position.z + 2.2], [0, 1.45, z.root.position.z], 36); z.walk = 0; await say('zek', 'Hehe.', { char: z }); await reveal(z, 'THE ORACLE', 'of Little Rock', '#ffcf4a', { dist: 2.4, side: .15 });
  burn = 1;
  onUpdate(dt => {
    embers += dt * 155;
    while (embers >= 1) {
      embers--;
      FX.fire(V(rand(-3.4, 3.4), -.2, z.root.position.z + rand(-1.4, -.6)), 1.3);
    }
  }); await camTo([0, 2.2, z.root.position.z + 6], [0, 2.3, z.root.position.z - 4], 48, 1.4); cine(false); document.body.classList.add('nohud'); const S = G.stats, rows = [['Sleep', '0 hours'], ['Path of Exile', S.arpg], ['0DTE', S.trade], ['Tuna', S.tuna], ['Ben', S.ben], ['Dinner', S.cook], ['Game dev', S.dev], ['Commute', S.drive], ['Darts', S.darts], ['Flight', S.jet], ['Vietnam', S.tank], ['Board meeting', S.board]].filter(r => r[1]);
  const o = ui(`<img src="outro.gif" alt="Rats dancing in a pantry"><div class="stats"><h3>A regular day for Zek</h3><dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}<dt>Net worth</dt><dd>$10,000,000,000,000</dd><dt>AMD</dt><dd style="color:#ff7272">$0</dd></dl><div class="row"><button class="btn green" id="ag">Live another day</button><button class="btn alt" id="cp">Copy link</button></div><small>Parody made for friends. Everyone got out fine. Not affiliated with anyone named here. Not financial advice.</small></div>`, 'outro');
  o.querySelector('#cp').onclick = async e => { const b = e.currentTarget, u = location.origin + location.pathname; try { await navigator.clipboard.writeText(u); b.textContent = 'Copied'; } catch { b.textContent = u; b.style.fontSize = '13px'; } }; await new Promise(r => { o.querySelector('#ag').onclick = () => { sfx.go(); r(); }; }); await fade(1, .5, '#000');
}
