import { G, $, start, resetScope, runScene, sfx, setMoney, music } from './core.js';
import { unlock, audioOn, pauseAudio, getMix, setMix, getDocAudio, setDocAudio } from './audio.js';
import { ICONS, hoodIcon } from './cards.js';
import { titleScene, mansionScene, bedroomScene, rageScene, tradeScene } from './scenes1.js';
import { arpgScene } from './arpg.js';
import { momScene } from './mom.js';
import { tunaScene, callScene, benScene } from './scenes2.js';
import { kitchenScene, laptopScene } from './scenes3.js';
import { driveScene, dartsScene, jetScene } from './scenes4.js';
import { landingScene } from './vietnam.js';
import { boardScene, finaleScene } from './scenes5.js';

const CH = [
  ['Oracle Manor', mansionScene, 25000], ['The gaming room', bedroomScene, 25000], ['Path of Exile', arpgScene, 25000], ['That was lag', rageScene, 25000],
  ['Puts and calls', tradeScene, 25000], ["Mom's office", momScene, 1e13], ['Tuna time', tunaScene, 1e13], ['DOC DOC DOC', callScene, 1e13], ['A cold one with Ben', benScene, 1e13],
  ['Haute cuisine', kitchenScene, 1e13], ['One Piece & fishing', laptopScene, 1e13], ['The garage', driveScene, 1e13], ['Darts with Dad', dartsScene, 1e13],
  ['Zek Force One', jetScene, 1e13], ['Emergency landing', landingScene, 1e13], ['The AMD board', boardScene, 1e13], ['The rats', finaleScene, 1e13],
];
let jump = null;
// The scene picker works from the title and from inside any scene; the game holds still behind it.
const menu = $('#menu'), closeMenu = () => { menu.hidden = true; menu.innerHTML = ''; G.pause = false; pauseAudio(false); };
function picker() {
  if (!menu.hidden) return closeMenu();
  const at = document.body.classList.contains('titleon') ? -1 : window.__scene;
  const mix = Object.entries(getMix()).map(([key, level]) =>
    `<label>${key === 'music' ? 'Music' : 'Effects'}<input type="range" min="0" max="100" data-mix="${key}" value="${level}"><output>${level}%</output></label>`
  ).join('');
  menu.innerHTML = `<div class="sheet"><h3>Pick a scene</h3><div class="chapters">${CH.map((c, i) => `<button data-i="${i}"${i === at ? ' class="now"' : ''}>${ICONS[i]}${i + 1}. ${c[0]}</button>`).join('')}</div><div class="mixer">${mix}<label class="doc"><input type="checkbox" role="switch" id="docAudio" ${getDocAudio() ? 'checked' : ''}><span>doc audio</span><small>TEST</small></label></div><div class="row"><button class="btn alt" data-x="1">${at < 0 ? 'Back' : 'Keep playing'}</button>${at < 0 ? '' : '<button class="btn alt" data-t="1">Title screen</button>'}</div></div>`;
  menu.hidden = false;
  menu.querySelector('.now')?.scrollIntoView({ block: 'nearest' });
  if (at >= 0) { G.pause = true; pauseAudio(true); G.keys.clear(); G.mouse.down = false; }
}
menu.oninput = e => {
  const slider = e.target;
  if (slider.id === 'docAudio') return setDocAudio(slider.checked);
  if (!slider.dataset.mix) return;
  setMix(slider.dataset.mix, slider.valueAsNumber);
  slider.nextElementSibling.textContent = slider.value + '%';
};
menu.onclick = e => { const b = e.target.closest('button'); if (!b) { if (e.target === menu) closeMenu(); return; } sfx.tick(); closeMenu(); if (b.dataset.x) return; jump(b.dataset.t ? -1 : +b.dataset.i); };
$('#btnMenu').onclick = e => { e.currentTarget.blur(); sfx.tick(); picker(); };
addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && (!menu.hidden || !$('#btnMenu').hidden)) { e.preventDefault(); picker(); } });

async function play(from) {
  for (let i = from; i >= 0 && i < CH.length;) {
    const [name, fn, money] = CH[i]; $('#chapter').textContent = name; document.body.classList.remove('nohud', 'titleon'); $('#btnMenu').hidden = false; if ((i !== 5 && i !== 6) || G.money < 1e12) setMoney(money);
    window.__scene = i;
    const to = await Promise.race([runScene(fn).then(() => i + 1), new Promise(r => { jump = r; })]); i = to;
  }
}
// Browsers keep a page silent until it is touched, so the first tap opens the title with its music already playing.
async function gate() {
  unlock(); await new Promise(r => setTimeout(r, 120)); if (audioOn()) return;
  const b = $('#boot'); b.classList.add('ready'); b.innerHTML = `<div>${hoodIcon()}<b>${matchMedia('(pointer:coarse)').matches ? 'Tap to enter' : 'Click to enter'}</b></div>`;
  await new Promise(r => { b.addEventListener('click', r, { once: true }); addEventListener('keydown', r, { once: true }); }); unlock();
}
async function main() {
  await Promise.race([Promise.all(['40px Bungee', '800 40px Cinzel', '500 40px Cinzel', '40px "Pixelify Sans"'].map(f => document.fonts.load(f))).catch(() => { }), new Promise(r => setTimeout(r, 4000))]);
  window.__started = true; const q = new URLSearchParams(location.search).get('scene'); let first = q === null ? null : Math.max(0, Math.min(CH.length - 1, (+q || 1) - 1));
  await gate(); $('#boot').remove(); start();
  for (; ;) {
    if (first === null) { G.stats = {}; document.body.classList.add('titleon'); $('#btnMenu').hidden = true; const r = await Promise.race([runScene(() => titleScene(picker)).then(() => 0), new Promise(r => { jump = r; })]); first = r; }
    await play(first); first = null; resetScope(); music(null);
  }
}
window.__jump = i => jump(i);
main();
