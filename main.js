import { G, $, start, resetScope, runScene, ui, sfx, setMoney, music } from './core.js';
import { titleScene, mansionScene, bedroomScene, rageScene, tradeScene } from './scenes1.js';
import { arpgScene } from './arpg.js';
import { tunaScene, callScene, benScene } from './scenes2.js';
import { kitchenScene, laptopScene } from './scenes3.js';
import { driveScene, dartsScene, jetScene } from './scenes4.js';
import { boardScene, finaleScene } from './scenes5.js';

const CH = [
  ['Oracle Manor', mansionScene, 25000], ['The gaming room', bedroomScene, 25000], ['Path of Exile', arpgScene, 25000], ['That was lag', rageScene, 25000],
  ['Puts and calls', tradeScene, 25000], ['Tuna time', tunaScene, 1e13], ['DOC DOC DOC', callScene, 1e13], ['A cold one with Ben', benScene, 1e13],
  ['Haute cuisine', kitchenScene, 1e13], ['Graph grammar fishing', laptopScene, 1e13], ['The Volvo', driveScene, 1e13], ['Darts with Dad', dartsScene, 1e13],
  ['Zek Force One', jetScene, 1e13], ['The AMD board', boardScene, 1e13], ['Whoops', finaleScene, 1e13],
];
let jump = null;
function picker() {
  const d = ui(`<div class="sheet"><h3>Pick a scene</h3><div class="chapters">${CH.map((c, i) => `<button data-i="${i}">${i + 1}. ${c[0]}</button>`).join('')}</div><br><button class="btn alt" data-x="1">Back</button></div>`, 'modal');
  d.onclick = e => { const b = e.target.closest('button'); if (!b) return; sfx.tick(); if (b.dataset.x) return d.remove(); jump(+b.dataset.i); };
}
async function play(from) {
  for (let i = from; i < CH.length;) {
    const [name, fn, money] = CH[i]; $('#chapter').textContent = name; document.body.classList.remove('nohud'); if (i !== 5 || G.money < 1e12) setMoney(money);
    window.__scene = i;
    const to = await Promise.race([runScene(fn).then(() => i + 1), new Promise(r => { jump = r; })]); i = to;
  }
}
async function main() {
  await Promise.race([Promise.all(['40px Bungee', '800 40px Cinzel', '500 40px Cinzel', '40px "Pixelify Sans"'].map(f => document.fonts.load(f))).catch(() => { }), new Promise(r => setTimeout(r, 4000))]);
  window.__started = true; $('#boot').remove(); start();
  const q = new URLSearchParams(location.search).get('scene'); let first = q === null ? null : Math.max(0, Math.min(CH.length - 1, (+q || 1) - 1));
  for (; ;) {
    if (first === null) { G.stats = {}; const r = await Promise.race([runScene(() => titleScene(picker)).then(() => 0), new Promise(r => { jump = r; })]); first = r; }
    await play(first); first = null; resetScope(); music(null);
  }
}
window.__jump = i => jump(i);
main();
