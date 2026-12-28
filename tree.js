// The passive tree: enormous to look at, one click to use. Three nodes glow; pick one and the road to it lights up.
import { TAU, clamp, lerp, G } from './core.js';

// Each level offers a different decision. Keep the trip through the tree to a single click.
const stages = [
  ['Link a support', 'One point to spend. Most of the tree is a commute.', [
    ['➶', 'Greater Multiple Projectiles', 'Q fires 2 extra shots at 15% less damage each.', '#87f599', p=>{p.proj+=2;p.gmp=true;}, 'Take the fork. All five forks.'],
    ['◎', 'Increased Area', '50% wider Cyclone and Frost Nova.', '#91dcff', p=>p.cyc=1.5, 'Jewel radius still misses that one node.'],
    ['✦', 'Unleash', 'Store a repeat of Q every 1.6s, up to 2.', '#b69aff', p=>{p.unleash=true;p.seals=2;}, 'Allocates the same mistake three times.']
  ]],
  ['Take a keystone', 'You saved one point. You just have to level to 104.', [
    ['♥', 'Vaal Pact', 'Instant leech 4% (1% on boss). No life regen.', '#ff7970', p=>p.leech=.04, 'Right past the life regen wheel.'],
    ['◈', 'Mind over Matter', '30% of incoming damage goes to mana first.', '#6cc9ff', p=>p.mom=true, 'The life wheel was too far away.'],
    ['✹', 'Elemental Overload', 'Crits grant 40% more damage for 5s but lose their multiplier.', '#ffba63', p=>p.eo=true, 'Refund the entire crit multi wheel.']
  ]],
  ['Ascendancy', 'Good news! There’s a smaller tree inside the tree.', [
    ['➹', 'Deadeye', '+1 chain, +20% move speed and +30% attack speed.', '#87f599', p=>{p.chain++;p.sp*=1.2;p.as*=1.3;}, 'Pathed around every life node.'],
    ['⚔', 'Slayer', 'Execute enemies at 15% life, including bosses.', '#ff9067', p=>p.cull=true, 'Culls the last 15% of the tree.'],
    ['⚗', 'Pathfinder', 'Gain both flask charges every 4s. Skills cost 35% less.', '#6de6cc', p=>{p.pathfinder=true;p.cost=.65;}, 'Finally, a class named after the hard part.']
  ]],
  ['Reserve an aura', 'You’re one reservation mastery short. As is tradition.', [
    ['✺', 'Anger', 'Reserve 25% mana for 30% more damage.', '#ff9555', p=>p.fire*=1.3, 'Scales with unconnected passives.'],
    ['❄', 'Hatred', 'Reserve 25% mana. Basic hits freeze for 1s.', '#9fe4ff', p=>p.hatred=true, 'For whoever moved the cold mastery.'],
    ['⬡', 'Determination', 'Reserve 25% mana. Take 30% less damage.', '#ffcf63', p=>p.armour=true, 'You found the armour wheel. Eventually.']
  ]],
  ['Trigger support', 'Your cluster jewel has a socket for another cluster jewel.', [
    ['✴', 'Cast on Crit', 'Crit to trigger free Frost Nova. 2s cooldown.', '#84dfff', p=>p.coc=true, 'Time to buy back the crit wheel.'],
    ['↯', 'Cast when Damage Taken', 'Getting hit triggers a free Cyclone. 3s cooldown.', '#ff8563', p=>p.cwdt=true, 'Triggers on opening the passive tree.'],
    ['☄', 'Cast while Channelling', 'Cyclone shoots free aimed volleys every 0.6s.', '#bba1ff', p=>p.cwc=true, 'A circular build needs a circular tree.']
  ]]
];
const FLAVOR = [
  '+10 DEX • STILL 1 SHORT', 'SOCKET FOR MORE TREE', 'LIFE WHEEL AT HOME',
  '7 POINT SHORTCUT', 'OUTSIDE JEWEL RADIUS', 'ANOINT INSTEAD',
  'UNALLOCATE TO CONTINUE', 'TRAVEL NODE #412', 'MOVED LAST PATCH',
  'EXPIRED TIMELESS SEED', 'WRONG SIDE OF THE WHEEL', 'CLUSTER WITHIN A CLUSTER',
  'THE OTHER +30 STR', 'REFUND THE BRIDGE LAST', 'MASTERY ALREADY TAKEN',
  'PATH OF LEAST RESISTS', 'ONE PIXEL OUT OF REACH', 'SURELY THESE CONNECT'
];
const footnotes = [
  '+10 Dexterity. Refund this to unequip your boots.',
  'These two nodes touch. They are not connected.',
  'Jewel socket. Insert a smaller, more expensive tree.',
  'The guide takes this at level 12 and refunds it at 13.',
  'Removing this point disconnects the entire continent.',
  'Thread of Hope reaches every node except this one.',
  'A perfectly rolled Timeless Jewel turns this into a different mistake.',
  'The Scion starts over there. That saves you 34 points and a reroll.',
  'Mastery already allocated on the other side of the tree.',
  'The shortest path involves an amulet and three oils.'
];

let R0 = 1; const rnd = () => { R0 = (R0 * 16807) % 2147483647; return R0 / 2147483647; }; // same tree every time
function build() {
  R0 = 90125; const N = [{ x: 0, y: 0, k: 3, e: [] }], E = []; const link = (a, b, arc = 0) => { if (a === b || N[a].e.includes(b)) return; N[a].e.push(b); N[b].e.push(a); E.push([a, b, arc]); }, add = (x, y, k = 0) => N.push({ x, y, k, e: [] }) - 1;
  const rings = [[0]]; for (let r = 1; r <= 13; r++) { const n = 6 + Math.floor(r * 3.6), R = r * 74, L = []; for (let i = 0; i < n; i++) { if (r > 3 && rnd() < .14) { L.push(-1); continue; } const a = i / n * TAU + r * .17, q = R + (rnd() - .5) * 13; const id = add(Math.cos(a) * q, Math.sin(a) * q); N[id].a = (a % TAU + TAU) % TAU; N[id].r = r; L.push(id); } rings.push(L);
    L.forEach((id, i) => { const nx = L[(i + 1) % n]; if (id >= 0 && nx >= 0 && rnd() < (r < 3 ? .8 : .62)) link(id, nx, R); }); const inn = rings[r - 1].filter(q => q >= 0); L.forEach(id => { if (id < 0) return; const best = inn.reduce((b, q) => Math.hypot(N[q].x - N[id].x, N[q].y - N[id].y) < Math.hypot(N[b].x - N[id].x, N[b].y - N[id].y) ? q : b, inn[0]); if (r === 1 || rnd() < .5 || !N[id].e.length) link(id, best); }); }
  const big = N.length; for (let i = 0; i < 46; i++) { const c = 40 + Math.floor(rnd() * (big - 40)), s = N[c]; if (s.k || N.some(o => o.k === 1 && Math.hypot(o.x - s.x, o.y - s.y) < 118)) continue; const h = Math.hypot(s.x, s.y), ox = s.x + s.x / h * 46, oy = s.y + s.y / h * 46, m = add(ox, oy, 1), W = []; for (let j = 0; j < 7; j++) { const a = Math.atan2(-s.y, -s.x) + j / 7 * TAU; W.push(add(ox + Math.cos(a) * 29, oy + Math.sin(a) * 29, -1)); } W.forEach((w, j) => link(w, W[(j + 1) % 7], -29)); link(c, W[0]); link(W[0], m); link(W[3], m); }
  // guarantee one connected web
  const seen = new Set([0]), q = [0]; while (q.length) { const a = q.shift(); for (const b of N[a].e) if (!seen.has(b)) { seen.add(b); q.push(b); } } N.forEach((n, i) => { n.live = seen.has(i); });
  const S = 2, W = 2300, cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d'); g.translate(W / 2, W / 2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * 560, y = Math.sin(a) * 560, q2 = g.createRadialGradient(x, y, 0, x, y, 430); q2.addColorStop(0, ['rgba(150,40,30,.3)', 'rgba(150,120,30,.24)', 'rgba(40,130,60,.26)', 'rgba(30,120,140,.26)', 'rgba(50,60,170,.3)', 'rgba(130,40,140,.26)'][i]); q2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q2; g.fillRect(-W / 2, -W / 2, W, W); }
  // Bake the star chart and socket relief once. Only the chosen paths animate.
  for(let i=0;i<6100;i++){
    const x=W*(rnd()-.5),y=W*(rnd()-.5),r=.26+rnd()**5*1.6;
    g.fillStyle=i%2?'#d6d5f76a':'#acecff52';g.fillRect(x,y,r,r);
    if(i%61===0){
      g.fillStyle='#e7c67183';g.fillRect(x-4,y,9,1);g.fillRect(x,y-4,1,9);
    }
  }
  function disc(x,y,r,fill,stroke,w=1){
    g.beginPath();g.arc(x,y,r,0,TAU);
    if(fill){g.fillStyle=fill;g.fill();}
    if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke();}
  }
  for(const r of [150,330,560,800,1050]){
    disc(0,0,r,null,'#ad885650',1.5);disc(0,0,r-10,null,'#ad885633');
    g.save();g.fillStyle='#dbb77655';
    for(let i=0;i<180;i++){g.rotate(TAU/180);g.fillRect(r-9,0,i%5?3:9,1.25);}
    g.restore();
  }
  for(const [w,col] of [[6,'#110e14'],[3.6,'#765532'],[1.3,'#c7a465']]){
    g.lineWidth=w;g.strokeStyle=col;
    for(const e of E)path(g,N,e);
  }
  N.forEach(({x,y,k},i)=>{
    if(!i)return;
    const notable=k===1,r=notable?16:k<0?5.6:8;
    const rim=g.createLinearGradient(x,y-r,x,y+r);
    for(const [t,c] of [[0,'#ffebac'],[.4,'#9a6e36'],[.69,'#473124'],[1,'#dca565']])rim.addColorStop(t,c);
    disc(x,y,r+2,rim,'#1b1212',2);
    const color=notable?'#e59b37':['#ce543b','#d4ae4f','#40b584','#4095de'][i%4];
    const gem=g.createRadialGradient(x-r*.28,y-r*.38,.1,x,y,r);
    gem.addColorStop(0,'#ffffea');gem.addColorStop(.24,color);gem.addColorStop(1,'#070d18');
    disc(x,y,r-1.4,gem,'#1e1514',1.7);
    if(notable){
      g.fillStyle='#fff2cc';g.font='bold 20px Georgia';g.textAlign='center';
      g.fillText(['✧','☽','✦','⊕'][i%4],x,y+7);
    }
  });
  g.font = '800 15px Cinzel'; g.textAlign = 'center'; let f = 0; N.forEach(n => { if (n.k === 1 && f < 40) { g.lineWidth=4;g.strokeStyle='#0a0a0a';g.strokeText(FLAVOR[f % FLAVOR.length], n.x,n.y+53);g.fillStyle = 'rgba(230,205,140,.83)'; g.fillText(FLAVOR[f++ % FLAVOR.length], n.x, n.y + 53); } });
  return { N, E, img: cv, W, on: new Set([0]), lit: [] };
}
function path(g, N, [a, b, arc]) { const p = N[a], q = N[b]; g.beginPath(); if (arc > 0) { let u = Math.atan2(p.y, p.x), v = Math.atan2(q.y, q.x), d = (v - u + TAU) % TAU; if (d > Math.PI) { [u, v] = [v, u]; d = TAU - d; } g.arc(0, 0, (Math.hypot(p.x, p.y) + Math.hypot(q.x, q.y)) / 2, u, u + d); g.moveTo(p.x, p.y); } else { g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); } g.stroke(); }

let T = null; export const resetTree = () => { T = null; };
export function openTree(mg, hero, lvl, sound, onDone) {
  T = T || build(); const { N } = T;
  // breadth-first from everything already taken, then three nodes in three different directions
  const prev = new Map(), dist = new Map(), q = [...T.on]; q.forEach(i => dist.set(i, 0)); while (q.length) { const a = q.shift(); for (const b of N[a].e) if (!dist.has(b)) { dist.set(b, dist.get(a) + 1); prev.set(b, a); q.push(b); } }
  const last = T.tip ? N[T.tip] : N[0], cand = [...dist.keys()].filter(i => !T.on.has(i) && dist.get(i) >= 2 && dist.get(i) <= 5).map(i => ({ i, d: Math.hypot(N[i].x - last.x, N[i].y - last.y) })).filter(o => o.d > 105 && o.d < 330).sort((a, b) => (N[b.i].k === 1) - (N[a.i].k === 1) || a.d - b.d), S = [];
  for (const gap of [190, 130, 80, 30]) for (const c of cand) if (S.length < 3 && !S.some(o => Math.hypot(N[o].x - N[c.i].x, N[o].y - N[c.i].y) < gap)) S.push(c.i); S.sort((a, b) => N[a].x - N[b].x);
  const [title, joke, options] = stages[Math.min(lvl-2,stages.length-1)];
  const picks = options.slice(0,S.length), roads = S.map(i => { const r = [i]; while (!T.on.has(r[0])) r.unshift(prev.get(r[0])); return r; });
  const d = mg.ui(`<canvas></canvas><div class="ptop"><b>Lv ${lvl}  ◆  ${title}</b><span>${joke}</span></div><div class="pcards">${picks.map((o, i) => `<button data-i="${i}" style="--c:${o[3]}"><em>${i + 1}</em><i>${o[0]}</i><b>${o[1]}</b><span>${o[2]}</span><small>${o[5]}</small></button>`).join('')}</div>`, 'ptree exile-tree');
  const c = d.querySelector('canvas'), g = c.getContext('2d'), cards = [...d.querySelectorAll('.pcards button')], xs = [last.x, ...S.map(i => N[i].x)], ys = [last.y, ...S.map(i => N[i].y)], mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2; let hov = -1, chosen = -1, t = 0, ct = 0, z = 0, cx = 0, cy = 0, W = 1, H = 1, pan = null, ox = 0, oy = 0, zz = 1;
  const fit = () => { const dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); }; fit(); mg.listen(window, 'resize', fit); const far = () => Math.min(W, H) / 2050, near = () => Math.min(W / (Math.max(...xs) - Math.min(...xs) + 190), Math.max(120,H - 325) / (Math.max(...ys) - Math.min(...ys) + 190), 2.1);
  const scr = i => [W / 2 + (N[i].x - cx) * z, H * .39 + (N[i].y - cy) * z], hit = e => S.findIndex(i => { const [x, y] = scr(i); return Math.hypot(e.clientX - x, e.clientY - y) < 46; });
  const caption=d.querySelector('.ptop span');
  function inspect(e) {
    hov=hit(e);
    c.style.cursor=hov>=0?'pointer':'grab';
    let line=joke;
    if(hov>=0){
      const travel=roads[hov].length-2;
      line=travel+' travel node'+(travel===1?'':'s')+'. '+(travel===1?'Practically next door.':'We refunded the scenic route.');
    }else{
      const x=(e.clientX-W/2)/z+cx, y=(e.clientY-H*.39)/z+cy;
      const id=N.findIndex(n=>Math.hypot(n.x-x,n.y-y)<(n.k===1?21:12));
      if(id>=0)line=id===0?'You are here. The guide starts on the opposite side.':footnotes[id%footnotes.length];
    }
    if(caption.textContent!==line)caption.textContent=line;
  }
  c.onpointerdown=e=>{
    const h=hit(e); if(h>=0)return take(h);
    inspect(e);pan=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId);
  };
  c.onpointermove=e=>{
    if(pan&&z){ox-=(e.clientX-pan[0])/z;oy-=(e.clientY-pan[1])/z;pan=[e.clientX,e.clientY];}
    else inspect(e);
  };
  c.onpointercancel=c.onpointerup=()=>{pan=null;};
  c.onpointerleave=()=>{hov=-1;caption.textContent=joke;};
  c.onwheel = e => { e.preventDefault(); zz = clamp(zz * (e.deltaY > 0 ? .88 : 1.13), .3, 2); };
  cards.forEach((b, i) => { b.onpointerenter = () => { hov = i; }; b.onpointerleave = () => { hov = -1; }; b.onclick = () => take(i); }); const key = e => { if (G.pause || e.repeat || e.target.closest?.('#tools, #menu')) return; const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && i < S.length && t > .5) { e.preventDefault(); e.stopImmediatePropagation(); take(i); } }; addEventListener('keydown', key, true); mg.offs.push(() => removeEventListener('keydown', key, true));
  const take = i => { if (chosen >= 0) return; chosen = i; ct = 0; cards.forEach((b, j) => b.classList.toggle(j === i ? 'on' : 'off', true)); sound('passive'); };
  const road = (r, k, col, w, blur) => { const n = (r.length - 1) * k; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = blur; for (let i = 0; i < r.length - 1 && i < n; i++) { const e = T.E.find(e => (e[0] === r[i] && e[1] === r[i + 1]) || (e[1] === r[i] && e[0] === r[i + 1])); path(g, N, e); } g.shadowBlur = 0; };
  const off = mg.update(dt => {
    t += dt; const k = 1 - Math.pow(1 - clamp((t - .25) / .8, 0, 1), 3); z = lerp(far(), near() * zz, k); cx = lerp(0, mx + ox, k); cy = lerp(0, my + oy, k); g.fillStyle = '#060d15'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H * .39); g.scale(z, z); g.translate(-cx, -cy); g.drawImage(T.img, -T.W / 2, -T.W / 2);
    for (const r of T.lit) road(r, 1, '#ffd98a', 6, 14);
    for (const i of T.on) {
      if (i === 0) continue;
      const n = N[i];
      g.fillStyle = '#ffd98a';
      g.beginPath(); g.arc(n.x, n.y, n.k === 1 ? 17 : 9, 0, TAU); g.fill();
    }
    S.forEach((id, i) => { const n = N[id], o = picks[i], hot = hov === i || chosen === i, b = 1 + Math.sin(t * 5 + i) * .07; if (chosen >= 0 && chosen !== i) g.globalAlpha = Math.max(.15, 1 - ct * 4); road(roads[i], 1, hot ? o[3] : 'rgba(255,240,200,.55)', hot ? 7 : 4, hot ? 24 : 0); if (chosen === i) { road(roads[i], clamp(ct / .5, 0, 1), '#ffffff', 9, 30); } const R = (hot ? 34 : 29) * b; g.shadowColor = o[3]; g.shadowBlur = 29; const lens=g.createRadialGradient(n.x,n.y+9,1,n.x,n.y,R);lens.addColorStop(0,o[3]+'88');lens.addColorStop(1,'#050915');g.fillStyle=lens; g.beginPath(); g.arc(n.x, n.y, R, 0, TAU); g.fill(); g.lineWidth = 5; g.strokeStyle = o[3]; g.stroke(); g.shadowBlur = 0;
      for(const r of [R-5,R+5]){g.beginPath();g.arc(n.x,n.y,r,0,TAU);g.strokeStyle='#ebcb8c';g.lineWidth=1.6;g.stroke();} g.font = `${R * 1.05}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(o[0], n.x, n.y + 2); g.font = '700 21px Cinzel'; g.fillStyle = o[3]; g.beginPath(); g.arc(n.x + R * .8, n.y - R * .8, 13, 0, TAU); g.fill(); g.fillStyle = '#140d05'; g.fillText(i + 1, n.x + R * .8, n.y - R * .8 + 1); g.textBaseline = 'alphabetic'; g.globalAlpha = 1; });
    // Draw the whole starting badge above the preview paths and selection flash.
    g.fillStyle = '#ffd98a';
    g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill();
    g.fillStyle = '#1f8f4b';
    g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill();
    g.fillStyle = '#f3cfaa';
    g.beginPath(); g.arc(0, 3, 14, 0, TAU); g.fill();
    g.fillStyle = '#0a0a0a';
    g.fillRect(-7, -3, 4, 8); g.fillRect(3, -3, 4, 8);
    g.restore();
    cards.forEach((b, i) => b.classList.toggle('hot', hov === i));
    if (chosen >= 0 && (ct += dt) > .85) { off(); const r = roads[chosen]; r.forEach(i => T.on.add(i)); T.lit.push(r); T.tip = S[chosen]; const pick=picks[chosen];
      if(lvl===5){hero.reserve=Math.floor(hero.mm*.25);hero.mm-=hero.reserve;hero.mp=hero.mm;}
      pick[4](hero);hero.build.push(pick[1]); d.remove(); removeEventListener('keydown', key, true); onDone(picks[chosen]); }
  });
}
