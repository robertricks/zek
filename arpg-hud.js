import { pick, toScreen, V, clamp, rand } from './core.js';

const skills=[
  ['1','Life','#ff5755','M10 3h8v3h-1v5a8 8 0 1 1-6 0V6h-1z M7 17q4-3 7 0t7 0'],
  ['2','Mana','#699aff','M10 3h8v3h-1v6l6 6-9 8-9-8 6-6V6h-1z M8 17l6 5 6-5'],
  ['Q','Fireball','#ff8e35','M14 2c1 8-8 9-6 15l-4-4c-2 8 6 13 10 13 9 0 13-9 8-17l-2 5Q19 6 14 2z M14 25q-6-3 0-10 7 7 0 10'],
  ['R','Cyclone','#45efbd','M4 11C8-3 29 5 19 16Q11 22 11 12 M24 17C20 31-1 23 9 12Q17 6 17 16'],
  ['E','Frost nova','#83dfff','M14 2v24M4 8l20 12M4 20 24 8M10 4l4 4 4-4M10 24l4-4 4 4M4 13l5-2-1-6M20 23l-1-6 5-2M4 15l5 2-1 6M20 5l-1 6 5 2'],
  ['Space','Phase dash · Two charges · Dodge a hit for +20% movement, attack and cast speed','#d7a0ff','M3 4l9 10-9 10 12-10z M13 4l9 10-9 10 13-10z']
];

// Embossed brass mount shared by both reservoirs.
function reservoir(name){
  const id='brass-'+name;
  return `<div class="mount ${name}"><div class="globe ${name}"><i></i><b></b></div>
    <svg viewBox="-84 -84 168 168" aria-hidden="true">
    <defs>
      <linearGradient id="${id}" x1="0" x2=".28" y2="1">
        <stop stop-color="#f8dd9a"/><stop offset=".16" stop-color="#70513b"/><stop offset=".36" stop-color="#d9b07c"/>
        <stop offset=".58" stop-color="#453325"/><stop offset=".8" stop-color="#ad8659"/><stop offset="1" stop-color="#3a2918"/>
      </linearGradient>
    </defs>
    <g stroke="url(#${id})" fill="none">
      <circle r="64" stroke-width="8"/><circle r="69" stroke-width="2"/>
      <circle r="65" stroke="#261c1a" stroke-width="3" stroke-dasharray="1.3 5.08"/>
      <circle r="60" stroke="#f4d091" stroke-width="1.5"/>
    </g>
    ${[-1,1].map(side=>`<g transform="scale(${side} 1)" fill="url(#${id})" stroke="#241b16" stroke-width="1">
      <path d="M-5 -69Q24 -66 41 -83L35 -69Q51 -74 55 -80L49 -62L69 -69L61 -53L79 -56L66 -35Q75 -35 81 -44L69 -9Q66 -56 10 -62Z"/>
      <path d="M18 -64Q59 -68 72 -20Q52 -53 18 -64M41 -61L49 -71L47 -58L60 -63L56 -52L70 -50L62 -42Z"/>
      <path d="M19 65Q55 53 70 12L75 47L61 39L81 69L39 58L43 74L-4 69Z"/>
      <path d="M70 4Q86 36 53 48Q41 62 30 66Q64 68 61 50Q91 31 70 4" />
      <path d="M48 52L57 55L59 63L50 60Z" fill="#fbe0a1"/>
    </g>`).join('')}
    <path d="M0 -81L13 -69L0 -57L-13 -69Z" fill="url(#${id})" stroke="#281c16"/>
    <path d="M0 -76L6 -69L0 -62L-6 -69Z" fill="var(--jewel)" stroke="#fee7aa"/>
    </svg></div>`;
}
function skillIcon(k,path){
  const fill=k==='E'?'none':'url(#glass'+k+')';
  return `<svg viewBox="0 0 28 28" aria-hidden="true">
    <defs><linearGradient id="glass${k}" x2=".26" y2="1">
      <stop stop-color="#fff4cd"/><stop offset=".42" stop-color="var(--gem)"/>
      <stop offset=".78" stop-color="var(--gem)" stop-opacity=".4"/><stop offset="1" stop-color="#150c10"/>
    </linearGradient></defs>
    <path fill="${fill}" fill-rule="evenodd" stroke="var(--gem)" d="${path}"/>
    ${k==='1'||k==='2'?'<path stroke="#fdd896" stroke-width="2" d="M10 4H18M11 7H17"/><path stroke="white" d="M10 15L9 18"/>':''}
  </svg>`;
}
export function interfaceFor(mg,act){
  const h=mg.ui(`
    <div class="wound"></div><div class="ledger"><strong></strong><span></span><i></i></div>
    <div class="bossbar" hidden><span></span><div><i></i></div><strong></strong></div>
    <div class="links"></div><div class="chat"></div><div class="combo"></div><div class="tip"></div>
    ${reservoir('life')}${reservoir('mana')}
    <div class="skills">${skills.map(([k,name,c,path])=>`<button data-k="${k}" style="--gem:${c}" title="${name} (${k})" aria-label="${name}">
      ${skillIcon(k,path)}${k==='Space'?'<span class="charges"><i></i><i></i></span>':''}<em>${k}</em><u></u><small></small></button>`).join('')}</div>
    <button class="souls" data-k="V" aria-label="Vaal Detonate" title="V • Detonate enemies around you. Charge with kills and boss damage."><i></i><b>V</b><span></span></button>
    <div class="xp"><i></i></div><div class="floaters"></div>`,'arpg');
  const elements=new Map(),buttons={},slots=[];
  const get=q=>{
    if(!elements.has(q))elements.set(q,h.querySelector(q));
    return elements.get(q);
  };
  for(const b of h.querySelectorAll('button')){
    const key=b.dataset.k; buttons[key]=b;
    if(key!=='V')slots.push({key,b,shade:b.querySelector('u'),number:b.querySelector('small'),caption:b.querySelector('em')});
    b.onpointerdown=e=>{e.preventDefault();act(key,true);};
    b.onclick=e=>{if(!e.detail)act(key,true);};
  }
  const pips=h.querySelectorAll('.charges i');
  const floating=get('.floaters'),notices=new Map();
  let lane=0;
  function text(o,msg,color='#ffe6a3',big=false,y=1.75){
    if(floating.childElementCount>22&&!big)return;
    const q=toScreen(V(o.x,y,o.z)); if(!q.on)return;
    const d=document.createElement('div'); d.className=big?'dmg big':'dmg'; d.textContent=msg;
    d.style.cssText=`left:${q.x+rand(-13,13)}px;top:${q.y}px;color:${color};font-size:${big?18:14}px`;
    // Keep repeated pickups and status calls in separate lanes from hit numbers.
    const notice=big&&typeof msg==='string'&&!msg.startsWith('−');
    if(notice){
      const prior=notices.get(msg);
      if(prior?.isConnected){
        prior.count++;
        prior.textContent=msg+' ×'+prior.count;
        return;
      }
      d.count=1;notices.set(msg,d);
      d.style.left=clamp(q.x-103,112,innerWidth-112)+'px';
      d.style.top=Math.max(92,q.y-22*(lane++%3))+'px';
      d.classList.add('notice');
    }else if(big){
      d.style.left=q.x+36+'px';
      d.style.top=q.y-14-(lane++%3)*18+'px';
    }
    floating.append(d);
    d.onanimationend=()=>{
      if(notice&&notices.get(msg)===d)notices.delete(msg);
      d.remove();
    };
    while(floating.childElementCount>32)floating.firstChild.remove();
  }
  const label=(el,str)=>{if(el.textContent!==str)el.textContent=str;};
  function paint(p,state,cd,cost){
    for(const [name,val,max] of [['life',p.hp,p.max],['mana',p.mp,p.mm]]){
      get('.'+name+' i').style.height=clamp(val/max*100,0,100)+'%';
      label(get('.'+name+' b'),Math.ceil(val)+' / '+max);
    }
    get('.wound').style.opacity=Math.max(state.flash, p.hp<p.max*.25?.55:0);
    const {wave,kills,boss,streak,chain,won}=state;
    buttons.V.classList.toggle('charged',state.souls===state.soulCost);
    get('.souls i').style.height=(state.souls/state.soulCost*100)+'%';
    label(get('.souls span'),state.souls===state.soulCost?'DETONATE':state.souls+' / '+state.soulCost);
    label(get('.links'),[...p.build,state.curse?'Vulnerability ×'+state.curse+'  •  Space to cleanse':'',p.staff?'Staff  +'+p.staff+'% damage':'',
      p.seals?'Unleash  ◆  '+p.seals+' seals':'',p.overload>0?'Overload  '+p.overload.toFixed(1)+'s':'',
      p.reserve?p.reserve+' mana reserved':'',state.mods?'Corrupted  ×'+state.mods+'   +'+state.mods*40+'% IIQ':''].filter(Boolean).join('\n'));
    label(get('.ledger strong'),won?'Map cleared':boss?'Final encounter':`Wave ${wave} / 8`);
    label(get('.ledger span'),`Lv ${p.lvl}   ◆   ${kills} slain`);
    get('.ledger i').style.width=clamp(chain/3,0,1)*100+'%';
    get('.xp i').style.width=Math.min(1,p.xp/p.need)*100+'%';
    label(get('.combo'),p.onslaught>0?`Onslaught  ·  +20% speed  ·  ${p.onslaught.toFixed(1)}s`:p.over>0?`Overdrive  ·  ${p.over.toFixed(1)}s`:streak>=3?`${streak} kill streak`:'');
    get('.bossbar').hidden=!boss||won;
    if(boss&&!won){
      label(get('.bossbar span'),`Patch Notes  ◆  ${['The Editor','The Hotfix','Final Draft'][boss.phase-1]}`);
      get('.bossbar i').style.width=boss.hp/boss.max*100+'%';
      label(get('.bossbar strong'),boss.guard?'Break the blue totems!  '+(boss.action?boss.cast:''):boss.cast);
    }
    for(let i=0;i<2;i++){
      const fraction=i<p.dashes?1:i===p.dashes?clamp(1-cd.Space/state.cooldown.Space,0,1):0;
      pips[i].style.setProperty('--fill',(fraction*100).toFixed(1)+'%');
      pips[i].classList.toggle('lit',i<p.dashes);
    }
    for(const {key,b,shade,number,caption} of slots){
      const time=key==='Space'&&p.dashes?0:cd[key]||0;
      const charges=key==='1'?p.fl:key==='2'?p.fm:null;
      const empty=charges===0||(p.over<=0&&p.mp<cost[key]*p.cost);
      b.classList.toggle('dry',empty);
      shade.style.height=clamp(time/(state.cooldown[key]||1),0,1)*100+'%';
      label(number,time>0?(Math.ceil(time*10)/10).toFixed(1):'');
      label(caption,charges===null?key:key+' ×'+charges);
    }
  }
  return {h,text,paint,tip:msg=>label(get('.tip'),msg),chat:globalChat(get('.chat'))};
}

// Keep each exchange together. Time-sensitive reactions preempt idle chatter.
function globalChat(box){
  const l='LeagueStartLarry', m='MirrorMike', bot='UberCarryBot', hank='HardcoreHank', mum='Mum', help='Support', t='TouchedGrassOnce';
  const idle=[
    [[l,'Anyone know how to sustain maps?'],[t,'I sustain one. It’s called Strand.']],
    [[hank,'SSF btw.'],[l,'You’re in trade chat.'],[hank,'Just here to tell people.']],
    [[m,'Buying six links, all white.'],[mum,'I emailed six. They turn purple after you click.']],
    [[bot,'Boss carry 5 div.'],[l,'How much if I help?'],[bot,'9 div.']],
    [[t,'Just finished the campaign.'],[l,'How’s the league?'],[t,'It ended.']],
    [[mum,'Zek, what’s a divine worth?'],[l,'In Standard? A memory.']],
    [[l,'POB says 80 million DPS.'],[hank,'Untick “enemy is a normal goat”.']]
  ];
  const heckles={
    'Greater Multiple Projectiles':'Five ways to miss Hillock.',
    'Increased Area':'His Cyclone is now classified as Nearby.',
    Unleash:'He’s saving up casts for PoE 3.',
    'Mind over Matter':'Brave for a man already out of mana.',
    'Vaal Pact':'Tell the Lab traps he said hi.',
    'Elemental Overload':'I’m unticking crit multi in his PoB as we speak.',
    Pathfinder:'His flask macro just filed for unemployment.',
    Deadeye:'A Tornado Shot build without Tornado Shot. Bold.',
    Slayer:'The last 15% of the guide is blank.',
    Anger:'Finally an aura he runs in real life.',
    Hatred:'Shatter ASMR. Turn off the loot filter.',
    Determination:'A defensive aura? In this economy?',
    'Cast on Crit':'This is why the server has a queue.',
    'Cast when Damage Taken':'His rotation is getting hit.',
    'Cast while Channelling':'Cyclone is a delivery service for real spells.'
  };
  const lines={
    vaalSkill:()=>[[l,'Where did the pack go?'],[hank,'Check your XP bar.']],
    craft:n=>[[l,`He chaos spammed +${n}% damage.`],[m,'Have you considered buying the finished item for 1c?']],
    brick:()=>[[hank,'He rolled over the good mod.'],[l,'Crafting tutorial complete.']],
    vaal:n=>[[l,'Vaal or no balls.'],[hank,['You corrupted the tutorial.','Extra proj? On a Rhoa map?','Three damage mods and a Tabula. What could go wrong?'][n-1]]],
    start:()=>[[mum,'One map. Then bed.'],[l,'His bedtime alarm just went off.'],[mum,'That was for yesterday.']],
    shatter:n=>[[l,`He just shattered ${n} at once.`],[mum,'Use the dustpan.']],
    dash:n=>[[hank,`Dodged ${n} with one dash. Clean.`],[help,'We received a complaint from the projectiles.']],
    passive:name=>[[l,`He took “${name}”.`],[hank,heckles[name]]],
    ram:()=>[[hank,'Remember Mud Flats?'],[l,'The Rhoas remember him.']],
    scribe:()=>[[l,'The green one is healing them!'],[mum,'How nice of him.']],
    spree:n=>[[bot,`${n} kills. Are you available for subcontracting?`]],
    flask:()=>[[mum,'Was that water?'],[l,'His third bottle of blood.'],[mum,'So no.']],
    critical:n=>[[hank,`${n} life. Press 1.`],[l,'He’s bargaining with the health bar.']],
    loot:name=>[[m,`@Zek buying your ${name} for 1 scroll`],[m,'Sorry wrong scam.']],
    boss:()=>[[help,'Patch Notes has joined the instance.'],[l,'Does anyone actually read him?']],
    ward:()=>[[l,'Allies cannot die?'],[hank,'Kill the blue totems. The patch notes are behind a paywall.']],
    last:()=>[[bot,'Free carry. Leave loot on ground.'],[l,'Nice try, party allocation is permanent.']],
    mirror:()=>[[m,'IS THAT A MIRROR'],[m,'I CAN DOUBLE IT'],[mum,'Don’t click his link.']],
    pickup:()=>[[help,'Suspicious activity detected.'],[help,'Player acquired an item they wanted.']],
    lost:()=>[[m,'He left it on the floor.'],[mum,'He does that here too.']]
  };
  let queue=[], delay=0, deck=[],clock=0;
  const seen=new Set();
  function react(event,value,priority=false){
    if(seen.has(event)&&event!=='passive'&&event!=='vaal')return;
    if(!priority&&queue.length>2)return;
    seen.add(event);
    if(priority)queue=[];
    queue.push(...lines[event](value)); delay=Math.min(.16,delay);
  }
  function tick(dt){
    clock+=dt;
    while(box.firstChild&&clock-box.firstChild.born>10)box.firstChild.remove();
    if((delay-=dt)>0)return;
    if(!queue.length){
      if(!deck.length)deck=[...idle];
      queue.push(...deck.splice(Math.floor(rand(deck.length)),1)[0]);
    }
    const [who,msg]=queue.shift(), row=document.createElement('div'), name=document.createElement('b');
    name.textContent=who+'  '; name.style.color=who===help?'#83deff':who===mum?'#ff94c5':who===bot?'#bd96ff':'#ffcc80';
    row.append(name,msg); row.born=clock; box.append(row);
    while(box.childElementCount>(innerWidth<800||innerHeight<510?2:5))box.firstChild.remove();
    delay=queue.length?1.02:3.8;
  }
  return {react,tick};
}
