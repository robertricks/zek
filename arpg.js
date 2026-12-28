// Zek's one map before the market opens.
import { V, G, C, FX, TAU, rand, pick, clamp, damp, newScene, onUpdate, minigame,
  mouseOnPlane, toScreen, music, shake, fade, cine, setBloom, shot } from './core.js';
import * as K from './models.js';
import { openTree, resetTree } from './tree.js';
import { spells } from './arpg-art.js';
import { courtSound, warmCourt } from './arpg-audio.js';
import { chamber } from './arpg-stage.js';
import { equip } from './arpg-models.js';
import { bestiary } from './arpg-creatures.js';
import { interfaceFor } from './arpg-hud.js';

const R=17, distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const offset=(o,a,d)=>({x:o.x+Math.sin(a)*d,z:o.z+Math.cos(a)*d});
function bound(o,r=.48){
  const d=Math.hypot(o.x,o.z);
  if(d>R-r){o.x*=(R-r)/d; o.z*=(R-r)/d;}
  return o;
}

export async function arpgScene(){
  warmCourt();
  const s=newScene({bg:0x071417,fog:[0x0c2227,19,40],amb:.52,env:.32,sun:2.28,
    sunPos:[-12,13,-9],sunColor:0xf9f1d9,area:20});
  setBloom(.41,.99); music('boss'); const stopFire=chamber(s,R);
  const hero=K.makeZek('exile'); s.add(hero.root); hero.speed=18;
  const cape=equip(hero),art=bestiary(s),judge=art.judge();
  // Install the spell lights and materials before the scene's shader warmup.
  // Changing the light count on Go can stall the first casts for seconds.
  const fx=spells(s,R);
  for(const shape of ['ring','slash','fire','fumes','wind','undertow','wake','flare','comet','spear','shard','ember','beam','ash','seal','nova','warning']){
    fx.recycle(fx.mesh(shape,0xffffff,0,0,0));
  }
  for(const type of ['imp','husk'])art.monster(type).recycle();
  const light=K.lamp(s,0xffcc91,6,0,3,0,14);
  const stopHero=onUpdate(dt=>{hero.update(dt);cape();});
  if(!document.querySelector('link[href="./arpg.css"]')){
    const link=document.createElement('link');
    link.rel='stylesheet';link.href='./arpg.css';document.head.append(link);
  }
  // The opponent on the title screen returns for the final wave.
  judge.m.position.set(2.25,0,-1.4);judge.m.rotation.y=-.36;
  hero.root.position.set(.48,0,1.83);hero.root.rotation.y=.29;
  light.position.set(1,2.6,3.6);
  const pose={phase:1};
  let t=0;
  const stopIntro=onUpdate(dt=>{
    t+=dt;judge.animate(pose,t);judge.crown.rotation.z=t*.32;
    judge.body.position.y=.17+.13*Math.sin(t*2);
    for(const h of judge.hands)h.rotation.x=-.57+.19*Math.sin(t*1.74);
  });
  cine(false); shot([0,3.25,11.1],[0,2.34,0],35); fade(0,.7);
  const playing=minigame({title:'Path of Exile',art:'arpg',fallback:{kills:0},
    how:'WASD or click to move. Hold right click or Q to fire. R spins, E freezes, Space dashes twice. Dodge a hit for Onslaught.'},
    (mg,done)=>{
      stopIntro();judge.m.visible=false;
      hero.root.position.set(0,0,0);hero.root.rotation.y=0;
      light.position.set(0,3,0);
      run(s,hero,light,mg,done,{...art,judge:()=>judge},fx);
    });
  const intro=document.querySelector('.ready:has(.sheet)');
  intro.classList.add('exile-ready');
  intro.querySelector('.art').innerHTML='<span>◆</span> The Audit Chamber <span>◆</span>';
  const out=await playing;
  stopIntro();stopHero();stopFire();
  if(out.retry)return arpgScene();
  G.stats.arpg=out.won?`${out.kills} kills, boss down`:`${out.kills} kills`;
  await fade(1,.5,'#000');
}

const types={
  husk:  {hp:49, sp:2.45,r:.48,size:1,   color:0x819a79,xp:1},
  imp:   {hp:34, sp:4.9, r:.38,size:.78, color:0xc93e26,xp:1},
  archer:{hp:42, sp:3,   r:.45,size:1,   color:0xa66a38,xp:1},
  ram:   {hp:143,sp:3.1, r:.7, size:1.38,color:0x934338,xp:2},
  scribe:{hp:92, sp:3.2, r:.51,size:1.1, color:0x188678,xp:2},
  rare:  {hp:265,sp:2.6, r:.8, size:1.56,color:0x893cb8,xp:4},
  ward:  {hp:154,sp:0,r:.67,size:1,color:0x4576ee,xp:0},
  boss:  {hp:8900,sp:2.8,r:1.43,xp:0}
};
const packs=[
  'husk husk imp husk imp husk imp',
  'imp archer husk imp archer imp husk husk imp',
  'ram husk husk archer imp husk imp ram husk',
  'scribe husk imp archer imp husk husk imp archer rare',
  'ram imp imp imp husk ram imp archer husk imp imp husk',
  'archer scribe ram archer imp imp husk rare imp husk archer',
  'rare ram ram scribe imp imp imp husk husk imp archer archer',
  'ram scribe rare husk imp imp ram archer imp husk rare husk imp imp'
];
const dashDuration=.15;
const cooldown={Q:.46,R:3.7,E:4.7,Space:1.55}, cost={Q:8,R:20,E:21,Space:0};
const soulCost=20;
function inZone(z,o){
  if(!z.half){
    const d=distance(o,z);
    return d<z.r&&(!z.hole||d>z.r*.43);
  }
  const x=o.x-z.x,d=o.z-z.z,c=Math.cos(z.angle),v=Math.sin(z.angle);
  return Math.abs(x*c-d*v)<z.r&&Math.abs(x*v+d*c)<z.half;
}
const prizes=[
  ['#edd487','Chaos Orb','+1 Chaos Orb',p=>p.chaos++],
  ['#ff8b53','Leather Belt • T1 life','+24 life',p=>{p.max+=24;p.hp=Math.min(p.max,p.hp+65);}],
  ['#94caff','Glassblower’s Bauble','+1 flasks',p=>{p.fl=Math.min(3,p.fl+1);p.fm=Math.min(3,p.fm+1);}],
  ['#dea1ff','Orb of Regret','Skills ready',(p,cd)=>{for(const key in cooldown)cd[key]=0;p.dashes=2;}]
];

function run(s,hero,light,mg,done,art,fx){
  resetTree();
  const p={x:0,z:0,hp:340,max:340,mp:120,mm:120,sp:7.9,dashes:2,onslaught:0,lvl:1,xp:0,need:10,fire:1,
    proj:3,as:1,leech:0,cyc:1,freeze:1,cost:1,face:0,fl:3,fm:3,inv:0,over:0,build:[],chain:1,reserve:0,overload:0,seals:0,chaos:0,staff:0,vx:0,vz:0};
  const state={filter:false,curse:0,wave:0,kills:0,boss:null,streak:0,chain:0,flash:0,won:false,cooldown,best:0};
  const sound=courtSound(p,()=>G.time);
  const pending=new Map();
  let dragging=false,dashLock=0;
  const cd={Q:0,R:0,E:0,Space:0,auto:0};
  const ui=interfaceFor(mg,act), react=ui.chat.react;
  const foes=[], shots=[], zones=[], loot=[], blades=[];
  let dash=null,camX=0,camZ=0,castPose=0,soulWave=null,reinforcements=null;
  state.souls=0;state.soulCost=soulCost;state.dodges=0;state.discharges=0;
  let novaPending=false,trigger=0,echo=0,repeats=0,seal=0,flask=0,repeatAim=0;
  let timer=0,waveTime=0,paused=false,ended=false,target=null,spin=0,spinTick=0,tipTime=0;
  let mirror=null,epilogue=0,claimed=false,stride=0,zoom=1,held=false,lookAhead=0,rightCast=false;
  const ring=fx.mesh('ring',0x6bffef,0,.09,0);
  const vortex=fx.mesh('undertow',0x7cbbb0,0,.14,0);
  vortex.visible=false;
  const guide=fx.mesh('ring',0xffdb83,0,.08,0);
  for(let i=0;i<3;i++)blades.push(fx.mesh('slash',i===0?0xeefff6:0x92b9ae,0,.2,0));
  // Keep Zek locatable when passing under the boss or a dense pack.
  const locator=fx.mesh('ring',0x77ffdb,0,.1,0);
  locator.material.depthTest=false;locator.renderOrder=9;locator.scale.setScalar(.82);
  G.hero=p; s.userData.arpg={state,foes,shots,zones,loot};
  document.body.classList.add('nohud');
  mg.offs.push(()=>{
    sound.close();
    document.body.classList.remove('nohud');
    resetTree();
    if(G.hero===p)delete G.hero;
    delete s.userData.arpg;
  });
  function tip(msg,seconds=2.6){ui.tip(msg);tipTime=seconds;}
  function nearest(o,range,skip){
    let best=null;
    if(state.boss?.guard&&o===p){
      for(const f of foes)if(f.type==='ward'&&f.hp>0&&distance(o,f)<range){best=f;range=distance(o,f);}
      if(best)return best;
    }
    for(const f of foes){
      if(f.hp<=0||f===skip)continue;
      const d=distance(o,f)-f.D.r;
      if(d<range){best=f;range=d;}
    }
    return best;
  }
  function spawn(type,at){
    const D=types[type], model=type==='boss'?art.judge():type==='ward'?art.totem():art.monster(type,D);
    const hp=D.hp*(type==='boss'?1:1+.17*(state.wave-1));
    const f={...bound(at,D.r),...model,type,D,hp,max:hp,cd:rand(.7,1.6),phase:1,turn:0,
      side:pick([-1,1]),seed:rand(TAU),hit:0,ice:0,wind:0,cast:'',action:null,damage:0};
    if(type!=='boss')f.m.scale.setScalar(D.size);
    f.m.visible=true; f.m.position.set(f.x,0,f.z); f.body.rotation.set(0,0,0);
    f.m.rotation.y=heading(f,p);
    f.bm.emissive.setHex(0); foes.push(f);
    if(type==='rare'){
      f.mod=pick(['Magma Barrier','Soul Eater','Hasted']);
      f.tag=document.createElement('div'); f.tag.className='nemesis';
      f.tag.textContent=f.mod;ui.h.append(f.tag);
    }
    fx.pulse(f,0xc282ff,D.r*1.7,.55);
    FX.emit(V(f.x,.25,f.z),{n:7,color:0x985aff,up:2,life:.6,size:.32});
    return f;
  }
  function nextWave(){
    waveTime=0;
    const a=Math.hypot(p.x,p.z)>6?heading(p,{x:0,z:0}):rand(TAU);
    if(state.wave===packs.length){
      const boss=state.boss=spawn('boss',offset(p,p.z>-9?Math.PI+rand(-.45,.45):a,6.2));
      boss.cd=.65; sound('summon',boss); shake(.29); react('boss',null,true);
      fx.burst(boss,0xff531c,44); fx.pulse(boss,0xff6225,5,.65);
      p.fl=p.fm=3; p.mp=p.mm; p.hp=p.max;
      tip('Flasks refilled   ◆   Dodge the red zones');
      return;
    }
    const group=packs[state.wave++].split(' ');
    // A second front breaks up the opening volley. Telegraphed portals stay
    // in world space so the player can rush one or line up a cleave.
    const flank=bound(offset(p,a+Math.PI,5.7),2.3);
    if(distance(flank,p)<4)Object.assign(flank,bound(offset(p,a+1.5,5.8),2.3));
    reinforcements={...flank,in:1.15,types:state.wave<3?['husk','imp','imp']:
      state.wave<6?['ram','imp','husk','imp','imp']:['ram','archer','husk','imp','imp','imp','husk']};
    fx.portal(flank);sound('spawn',flank);
    group.forEach((type,i)=>{
      const angle=a+(i%2?1:-1)*(state.wave===1?.48:1.03)+rand(-.52,.52);
      let pos=bound(offset(p,angle,rand(5.2,8.8)),1);
      if(distance(pos,p)<4.8)pos=offset(p,a,rand(5.4,9));
      spawn(type,pos);
    });
    if(state.wave===2)tip('R pulls packs in   ◆   E freezes them',2);
    if(state.wave===3)react('ram');
    if(state.wave===4)react('scribe',null,true);
  }
  function reinforce(dt){
    if(!reinforcements)return;
    const group=reinforcements;
    group.in-=dt;
    if(group.in>0)return;
    sound('spawn',group);
    group.types.forEach((type,i)=>{
      const f=spawn(type,offset(group,TAU*i/group.types.length,1.1));
      f.cd=rand(.35,.9);
    });
    fx.burst(group,0xba65ff,20);reinforcements=null;
  }

  function drop(f){
    const prize=f.type==='rare'||Math.random()<.33?prizes[0]:pick(prizes), el=document.createElement('div');
    el.className='loot'; el.style.color=prize[0]; el.textContent=prize[1];
    const sparkle=fx.mesh('shard',0xffca55,f.x,.27,f.z);
    sparkle.scale.set(.096,.221,.096);sparkle.rotation.x=0;
    const o={x:f.x,z:f.z,el,prize,age:0,sparkle};
    el.onpointerdown=()=>{target=o;};
    ui.h.append(el); loot.push(o);
    fx.pulse(o,0xffb84c,1.3); sound('loot',o);
  }
  function collect(dt){
    const placed=[];
    const reveal=keys.has('AltLeft')||keys.has('AltRight');
    for(let i=loot.length-1;i>=0;i--){
      const o=loot[i]; o.age+=dt;
      if(distance(o,p)<(o===mirror?1.28:1.65)||o.age>11){
        if(o===mirror){
          claimed=true; epilogue=Math.min(epilogue,3); react('pickup',null,true); tip('Mirror secured   ◆   Saving…');
          fx.burst(p,0xffec98,46); o.beam.visible=false; sound('level');
        }else if(o.age<=11){
          o.prize[3](p,cd); ui.text(p,o.prize[2],o.prize[0],true,2.4); react('loot',o.prize[1]); sound('take');
        }
        if(o.sparkle)fx.recycle(o.sparkle);
        o.el.remove(); loot.splice(i,1); continue;
      }
      o.el.hidden=o!==mirror&&!reveal&&(state.filter||!!state.boss||distance(o,p)>6.5||placed.length>=4);
      if(o.sparkle){
        o.sparkle.visible=!o.el.hidden;o.sparkle.rotation.y=o.age*3;
        o.sparkle.position.y=.31+.096*Math.sin(o.age*5);
      }
      if(o.el.hidden)continue;
      const q=toScreen(V(o.x,.45,o.z));
      for(let j=0;j<placed.length;j++){
        if(placed.some(v=>Math.abs(v.x-q.x)<116&&Math.abs(v.y-q.y)<24))q.y-=24;
        else break;
      }
      if(o!==mirror&&!reveal&&(q.x<Math.min(380,innerWidth*.29)||q.y>innerHeight-146||q.y<85)){
        o.el.hidden=true;continue;
      }
      placed.push(q); o.el.style.left=q.x+'px';o.el.style.top=q.y+'px';
    }
  }
  function ouch(amount,why){
    if(p.inv>0||ended||state.won)return;
    if(state.boss){
      amount*=1+state.curse*.32;
      state.curse=Math.min(4,state.curse+1);
      if(state.curse===1)tip('Vulnerability   ◆   Dash to cleanse',2.2);
    }
    amount=Math.round(amount*(state.mods===3?1.3:1)*(p.armour?.7:1));
    if(p.mom){
      const taken=Math.min(Math.floor(p.mp),Math.round(amount*.3));
      p.mp-=taken;amount-=taken;
    }
    if(p.cwdt&&trigger<=0){spin=1.95;spinTick=0;trigger=3;sound('spin');}
    p.hp=Math.max(0,p.hp-amount); p.inv=.23; state.flash=.72;
    hero.setFace('worry'); shake(Math.min(.21,amount*.004)); sound('wound');
    ui.text(p,'−'+amount,'#ff7777',true,2.35);
    if(!p.hp)finish(why);
    else if(p.hp<p.max*.26)react('critical',Math.ceil(p.hp),true);
  }
  function gainSouls(n){
    if(state.souls===soulCost||soulWave||state.won)return;
    state.souls=Math.min(soulCost,state.souls+n);
    if(state.souls===soulCost){
      fx.pulse(p,0xff3278,2.2);sound('ready');
      tip('V   ◆   Vaal Detonate ready',1.8);
    }
  }
  function hurt(f,amount,color='#ffe49e',canShatter=true){
    if(f.hp<=0||ended||state.won)return;
    const crit=Math.random()<.15;
    if(crit&&p.eo)p.overload=5;
    if(crit&&p.coc&&trigger<=0)novaPending=true;
    // Apply the totem shield as soon as the first threshold breaks, even
    // if the boss is still committed to a charge or recovering from it.
    const shielded=f.guard||(f===state.boss&&f.phase===1&&f.hp<=f.max*2/3);
    const defence=(shielded?.14:1)*(f.stagger>0?1.45:1);
    const damage=amount*defence*p.fire*(1+p.staff/100)*(crit&&!p.eo?1.85:1)*(p.over>0?1.25:1)*(p.overload>0?1.4:1);
    p.hp=Math.min(p.max,p.hp+Math.min(f.hp,damage)*p.leech*(f===state.boss?.25:1));
    f.hp=Math.max(0,f.hp-damage); f.hit=.105;
    // Shotgun volleys read as one impact, including their critical damage.
    f.damage+=damage;
    if(!f.hitColor||crit)f.hitColor=crit?'#ff9a52':color;
    f.crit ||= crit;
    if(p.cull&&f.hp<f.max*.15)f.hp=0;
    if(shielded)sound('guard',f);
    else if(f.hp>0)sound(crit?'crit':'hit',f);
    if(f===state.boss){
      const threshold=Math.floor((f.max-f.hp)/250);
      gainSouls(threshold-(f.threshold||0));f.threshold=threshold;
      if(!f.hp)victory();
      return;
    }
    if(f.hp)return;
    state.kills++; p.xp+=f.D.xp;gainSouls(1);
    state.streak++; state.chain=3; state.best=Math.max(state.best,state.streak);
    if(state.streak%12===0&&p.over<=0){
      p.over=2.5; p.mp=p.mm; cd.Q=0; fx.pulse(p,0xffdc61,3); sound('overdrive');
      tip('Overdrive   ◆   Free skills & +25% damage',2); react('spree',state.streak);
    }
    if(state.kills%9===0){p.fl=Math.min(3,p.fl+1);p.fm=Math.min(3,p.fm+1);}
    f.fallen=true;
    if(f.mod==='Magma Barrier'){
      sound('magma',f);mark(f,2.6,1.1,55,'The rare died. Its on-death effect did not.',{meteor:true});
    }
    for(const rare of foes)if(rare.mod==='Soul Eater'&&rare.hp>0&&distance(rare,f)<7){
      rare.souls=Math.min(6,(rare.souls||0)+1);rare.cd-=.15;
      rare.m.scale.setScalar(rare.D.size+rare.souls*.095);fx.streak(f,rare,0xe861ff);
    }
    fx.burst(f,f.ice>0?0xb2dfff:0xb88249,12);
    sound(f.ice>0?'shatter':f.type==='ward'?'guard':'kill',f);
    if(!state.boss&&(f.type==='rare'||Math.random()<.095*(1+.4*state.mods)))drop(f);
    if(f.ice>0&&canShatter){
      fx.pulse(f,0x67dfff,2.7);
      for(const other of foes)if(distance(f,other)<2.7)hurt(other,33,'#abedff',false);
    }
  }
  function level(){
    p.lvl++; p.xp-=p.need; p.need=10+5*p.lvl; p.max+=26; p.hp=p.max; p.mm+=p.reserve?6:8;if(p.reserve)p.reserve+=2;p.mp=p.mm;
    paused=true; ui.h.hidden=true;releaseInputs(); G.mouse.down=false; sound('level'); fx.pulse(p,0xffda73,3);
    openTree(mg,p,p.lvl,sound,choice=>{
      paused=false; ui.h.hidden=false;G.mouse.down=false; react('passive',choice[1],true);
      tip(choice[1]+'   ◆   '+choice[2]);
    });
  }

  function bolt(o,a,speed,color,dmg,foe=false,r=.16,blast=0,cast=null){
    const shot=fx.projectile(o.x,o.z,a,r,color,foe,blast);
    const flight=foe?null:cast?cast.flight:sound('bolt',o,{angle:a});
    shots.push({x:o.x,z:o.z,vx:speed*Math.sin(a),vz:speed*Math.cos(a),color,dmg,foe,r,blast,...shot,age:0,cast,flight});
  }
  function projectiles(dt){
    for(let i=shots.length-1;i>=0;i--){
      const b=shots[i], from={x:b.x,z:b.z};
      b.age+=dt; b.x+=dt*b.vx;b.z+=dt*b.vz;
      let gone=b.age>(b.foe?3:1.45)||Math.hypot(b.x,b.z)>R+1;
      // Sweep fast missiles in short steps, including frames at the engine's dt cap.
      const steps=Math.ceil(distance(from,b)/.31);
      for(let j=1;j<=steps&&!gone;j++){
        const pos={x:from.x+(b.x-from.x)*j/steps,z:from.z+(b.z-from.z)*j/steps};
        if(b.foe){
          if(distance(pos,p)<(dash?1.15:.35)+b.r){
            gone=true;
            if(dash){dash.parries++;fx.burst(pos,0xb79bff,7);}
            else ouch(b.dmg,'Forgot to cap projectile resistance.');
          }
          continue;
        }
        const f=nearest(pos,b.r+.08);
        if(!f)continue;
        gone=true;
        // Retire before damage so victory cleanup cannot reclaim a fading trail.
        shots.splice(i,1);
        fx.contact(b,pos);
        if(b.blast){
          // Only merge nearly coincident contacts from this cast. Splash
          // damage on a neighbour must never suppress its own detonation.
          const {hits,impacts}=b.cast;
          if(!impacts.some(o=>timer-o.time<.075&&distance(o,pos)<b.blast*.55)){
            impacts.push({...pos,time:timer});
            fx.impactFire(pos,b.blast);
            sound('ignite',pos,b.flight);
          }
          for(const q of foes)if(distance(q,pos)<b.blast+q.D.r){
            const frozen=q.ice>0;
            // Reward covering a pack. Additional blasts in one cast graze
            // targets already hit instead of multiplying single-target DPS.
            const repeat=hits.has(q);
            if(frozen&&q.hp>0&&!repeat)fx.fragments(q);
            hurt(q,b.dmg*(repeat?.34:1)*(frozen?1.55:1),frozen?'#b0f8ff':'#ffe49e');
            hits.add(q);
          }
        }else{
          sound('pierce',pos,b.flight);
          if(p.hatred)freeze(f,1);
          hurt(f,b.dmg,'#acdeff');
          let prev=f;
          const struck=new Set([f]);
          for(let hop=0;hop<p.chain+state.mods;hop++){
            let next=null,range=3.1;
            for(const q of foes)if(!struck.has(q)&&q.hp>0&&distance(prev,q)<range){next=q;range=distance(prev,q);}
            if(!next)break;
            if(p.hatred)freeze(next,1);
            fx.streak(prev,next,0x73cfff,.08);sound('chain',next); hurt(next,b.dmg*.65,'#82caff');
            struck.add(next);prev=next;
          }
        }
      }
      if(state.won)return;
      if(!gone){
        fx.fly(b,b);
        if(b.age<.08||Math.sin(b.age*85)>0)fx.spray(b.m.position,b.foe?0xff6938:b.color,b.blast?3:1,.23);
      }else if(shots[i]===b){
        fx.recycle(b.m);fx.recycle(b.tail);fx.recycle(b.glow);shots.splice(i,1);
      }
    }
  }

  const keys=G.keys;
  function direction(){
    const x=+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft'));
    const z=+(keys.has('KeyS')||keys.has('ArrowDown'))-+(keys.has('KeyW')||keys.has('ArrowUp'));
    return x||z?V(x,0,z).normalize():null;
  }
  function volley(a){
    castPose=.17;
    fx.ignite(p,a);
    const cast={hits:new Set(),impacts:[],flight:sound('cast',p,{angle:a})};
    for(let i=0;i<p.proj;i++)bolt(p,a+(i-(p.proj-1)/2)*.158,28,0xff771e,p.gmp?28.9:34,false,.21,1.8,cast);
    hero.pose('point',true);
  }
  function freeze(f,duration){
    if(f===state.boss||f.type==='ward'){f.ice=.45;return;}
    if(f.ice<=0)fx.iceCage(f);
    f.ice=Math.max(f.ice,duration);f.action=null;f.rush=null;f.body.rotation.x=0;f.wind=0;f.cd=.6;
  }
  function frost(){
    fx.frost(p,5.6*p.cyc);sound('freeze');shake(.07);
    for(let i=0;i<56;i++){
      const a=i*TAU/56;
      FX.emit(V(p.x,.48,p.z),{n:2,dir:V(Math.sin(a)*13*p.cyc,.2,Math.cos(a)*13*p.cyc),color:[0xa8d5f4,0xffffff],life:.42,drag:1.6,size:.103,speed:.55});
    }
    const before=state.kills;
    for(const f of foes)if(f.hp>0&&distance(p,f)<5.6*p.cyc+f.D.r){
      freeze(f,2);
    }
    for(const f of foes)if(f.ice>0&&distance(p,f)<5.6*p.cyc+f.D.r)hurt(f,36,'#87dcff');
    if(state.kills-before>=3)react('shatter',state.kills-before,true);
  }

  function supports(dt){
    if(p.unleash&&(seal-=dt)<=0){p.seals=Math.min(2,p.seals+1);seal=1.6;}
    if(repeats>0&&(echo-=dt)<=0){volley(repeatAim);echo=.13;repeats--;}
    if(p.pathfinder&&(flask-=dt)<=0){p.fl=Math.min(3,p.fl+1);p.fm=Math.min(3,p.fm+1);flask=4;}
    p.overload-=dt;
    // Resolve triggered spells outside hit iteration so a crit cannot recursively trigger itself.
    if(novaPending){novaPending=false;trigger=2;frost();}
    trigger-=dt;
    if(p.cwc&&spin>0&&trigger<=0){
      const victim=nearest(p,14);
      if(victim){volley(heading(p,victim));trigger=.6;}
    }
  }
  // A single outward front. Each victim explodes once, with capped splash on
  // neighbours so dense packs reward grouping without recursively exploding.
  function detonate(dt){
    const wave=soulWave;
    wave.age+=dt;
    const radius=Math.min(10,wave.age*21);
    for(const f of foes){
      if(f.hp<=0||wave.hit.has(f)||distance(f,wave)>radius+f.D.r)continue;
      wave.hit.add(f);sound('burst',f);fx.burst(f,0xff236d,17);
      fx.pulse(f,0xff3859,2.5,.26);
      hurt(f,f===state.boss?360:135,'#ff8196');
      for(const other of foes){
        if(other===f||other.hp<=0||distance(other,f)>2.5+other.D.r)continue;
        const n=wave.splash.get(other)||0;
        if(n>=3)continue;
        wave.splash.set(other,n+1);hurt(other,45,'#ff719f');
      }
    }
    if(radius===10)soulWave=null;
  }
  // Test the cursor ray against each enemy's upright body, including the
  // part of a tall target that projects well beyond its feet.
  function hovered(floor){
    if(!floor)return null;
    const mid=mouseOnPlane(1);
    if(!mid)return null;
    const dx=mid.x-floor.x,dz=mid.z-floor.z,len=dx*dx+dz*dz;
    let best=null,score=1;
    for(const f of foes){
      if(f.hp<=0)continue;
      const x=f.x-floor.x,z=f.z-floor.z;
      const h=f===state.boss?4.6:f.type==='ram'?1.45:1.86*f.D.size;
      const y=clamp((x*dx+z*dz)/(len||1),0,h);
      const d=((x-y*dx)**2+(z-y*dz)**2)/(f.D.r+.14)**2;
      if(d<score){best=f;score=d;}
    }
    return best;
  }
  function aimAngle(hotbar){
    const point=hotbar?nearest(p,16):mouseOnPlane();
    return point?heading(p,hotbar?point:hovered(point)||point):p.face;
  }
  function dashAngle(hotbar){
    const mv=direction(),cursor=hotbar?target:mouseOnPlane();
    if(mv)return Math.atan2(mv.x,mv.z);
    if(cursor)return heading(p,cursor);
    const enemy=nearest(p,12);
    return enemy?heading(enemy,p):p.face;
  }
  function startDash(a){
    if(p.dashes===2)cd.Space=cooldown.Space;
    p.dashes--;dashLock=.30;
    const end=bound(offset(p,a,5));
    dash={x:p.x,z:p.z,end,age:0,parries:0,cut:new Set(),
      evade:zones.some(z=>z.delay-z.age<=.35&&inZone(z,p)&&!(z.owner?.ice>0))};
    target=null;p.face=a;p.inv=.36;sound('dash',end);
    if(state.curse){state.curse=0;ui.text(p,'Cleansed','#80ffec',true);}
  }
  function moveDash(dt){
    const d=dash;
    d.age+=dt;
    const t=Math.min(1,d.age/dashDuration),k=1-(1-t)**1.6;
    p.x=d.x+(d.end.x-d.x)*k;p.z=d.z+(d.end.z-d.z)*k;
    fx.dashTrail(d,p,t);
    for(const f of foes){
      if(d.cut.has(f)||distance(p,f)>1+f.D.r)continue;
      d.cut.add(f);hurt(f,spin?58:25,'#d59aff');
    }
    if(t<1)return;
    dash=null;
    if(state.won||(!d.parries&&!d.evade)){sound('land');return;}
    state.dodges++;p.onslaught=2.4;cd.Q=0;p.mp=Math.min(p.mm,p.mp+20);gainSouls(3);
    fx.pulse(p,0xce86ff,3);sound('parry');shake(.07);
    ui.text(p,'Riposte!','#e9c8ff',true,2.5);
    if(d.parries)react('dash',d.parries);
    const victims=foes.filter(f=>f.hp>0&&distance(p,f)<12).sort((a,b)=>distance(p,a)-distance(p,b));
    for(const f of victims.slice(0,4)){
      fx.lightning(p,f,0xe8afff);hurt(f,95,'#e9c8ff');
    }
  }
  function act(key,hotbar=false,repeat=false,angle=null){
    if(paused||ended||state.won||G.pause)return;
    if(key==='V'){
      if(state.souls<soulCost||soulWave)return;
      state.souls=0;state.discharges++;
      tip('Vaal Detonate   ◆   Souls spent',.7);
      soulWave={x:p.x,z:p.z,age:0,hit:new Set(),splash:new Map()};
      fx.discharge(p);sound('vaal');shake(.22);
      react('vaalSkill');return;
    }
    if(key==='Space'&&dash)return;
    if(key==='Z'){sound('tick');state.filter=!state.filter;tip(state.filter?'Loot hidden   ◆   Hold Alt to see drops':'Loot filter off   ◆   RIP frames');return;}
    if(key==='C'){reroll();return;}
    if(key==='F'){corrupt();return;}
    if(key==='1'||key==='2'){
      const life=key==='1', stock=life?'fl':'fm';
      if(!p[stock]||(life?p.hp>=p.max:p.mp>=p.mm))return;
      p[stock]--; sound(life?'health':'mana');
      if(life)p.hp=Math.min(p.max,p.hp+p.max*.55);else p.mp=p.mm;
      fx.burst(p,life?0xff3832:0x497cff); if(!p[stock])react('flask');
      return;
    }
    const wait=key==='Space'?Math.max(dashLock,p.dashes?0:cd.Space):cd[key];
    if(wait>0){
      // Only buffer a deliberate press. Releasing a sustained cast stops it immediately.
      if(!repeat&&wait<=.135)pending.set(key,{hotbar,angle:key==='Space'?dashAngle(hotbar):key==='Q'?aimAngle(hotbar):null});
      return;
    }
    pending.delete(key);
    const price=p.over>0?0:cost[key]*p.cost;
    if(p.mp<price){
      if(!repeat||tipTime<=0){sound('fizzle');tip('Out of mana   ◆   2 to flask',1);}
      return;
    }
    p.mp-=price;
    if(key!=='Space')cd[key]=cooldown[key];
    if(key==='Q'){
      p.face=angle??aimAngle(hotbar);
      volley(p.face);
      if(p.seals){repeatAim=p.face; repeats=p.seals;p.seals=0;echo=.13;}
    }
    if(key==='R'){spin=1.95;spinTick=0;sound('spin');}
    if(key==='E')frost();
    if(key==='Space')startDash(angle??dashAngle(hotbar));
  }
  mg.key({KeyQ:()=>act('Q'),KeyR:()=>act('R'),KeyE:()=>act('E'),Space:()=>act('Space'),KeyV:()=>act('V'),
    Digit1:()=>act('1'),Digit2:()=>act('2'),KeyF:()=>act('F'),KeyC:()=>act('C'),KeyZ:()=>act('Z')});
  const qButton=ui.h.querySelector('[data-k=Q]');
  qButton.addEventListener('pointerdown',()=>{held=true;});
  function releaseInputs(){
    pending.clear();held=rightCast=dragging=false;target=null;
  }
  for(const event of ['blur','pointercancel'])mg.listen(window,event,releaseInputs);
  mg.listen(window,'pointerup',()=>{held=rightCast=dragging=false;});
  // Mouse events deliver both buttons independently when moving and firing together.
  mg.listen(window,'mouseup',e=>{
    if(e.button===2)rightCast=false;
    if(e.button===0)held=dragging=false;
  });
  function trackDestination(){
    const floor=mouseOnPlane(),focus=hovered(floor);
    target=floor&&!focus?bound(floor):null;
    return focus;
  }
  mg.listen(window,'mousedown',e=>{
    if(e.target.id!=='gl'||paused||ended||G.pause)return;
    if(e.button===2){rightCast=true;act('Q');}
    if(e.button===0){dragging=true;trackDestination();}
  });

  function player(dt){
    if(!state.won)for(const [key,input] of pending){
      if(key==='Space'?dashLock<=0&&(p.dashes||cd.Space<=0):cd[key]<=0)
        act(key,input.hotbar,false,input.angle);
    }
    const mv=direction();
    const focus=dragging?trackDestination():null;
    if(mv)target=null;
    const speed=p.sp*(p.onslaught>0?1.2:1);
    let dx=(mv?.x||0)*speed*dt,dz=(mv?.z||0)*speed*dt;
    if(target){
      const gap=distance(target,p),k=Math.min(1,speed*dt/(gap||1));
      dx=(target.x-p.x)*k;dz=(target.z-p.z)*k;
      if(gap<=speed*dt)target=null;
    }
    guide.visible=!!target;
    if(target){guide.position.set(target.x,.08,target.z);guide.scale.setScalar(.3);}
    const oldX=p.x,oldZ=p.z,travelling=!!dash;
    if(dash)moveDash(dt);
    else {p.x+=dx;p.z+=dz;bound(p);}
    p.vx=(p.x-oldX)/dt;p.vz=(p.z-oldZ)/dt;
    const running=Math.hypot(p.vx,p.vz)>.1;
    castPose-=dt;
    hero.walk=running?Math.min(1.85,speed*.18):0;
    if(!travelling&&running&&!spin){
      stride+=Math.hypot(p.x-oldX,p.z-oldZ);
      if(stride>=1.74){stride-=1.74;sound('step');}
    }
    const firing=held||rightCast||keys.has('KeyQ');
    if(running&&!travelling&&castPose<=0&&!firing)p.face=Math.atan2(dx,dz);
    if(!state.won){
      supports(dt);
      if(firing){
        const angle=aimAngle(held);
        if(!travelling)p.face=angle;
        act('Q',held,true,angle);
      }
      const aim=focus||nearest(p,9.5);
      if(aim&&cd.auto<=0&&distance(p,aim)<13){
        const angle=heading(p,aim);cd.auto=.35/(p.as*(p.onslaught>0?1.2:1));
        if(!running&&!firing&&castPose<=0)p.face=angle;
        bolt(p,angle,30,0x69ffb5,21);
        if(!spin&&castPose<=0)hero.pose('point');
      }else if(cd.auto<.15&&!spin&&castPose<=0)hero.pose('stand');
    }
    if(spin>0){
      spin=Math.max(0,spin-dt); spinTick-=dt; hero.root.rotation.y+=dt*23; hero.pose('cheer');
      const r=p.cyc*2.65;
      vortex.position.set(p.x,.14,p.z);vortex.scale.setScalar(r*1.11);
      vortex.material.opacity=.42*Math.min(1,spin*7);
      for(const f of foes){
        if(f.action||f.rush||f===state.boss||f.type==='ward'||f.type==='ram')continue;
        const gap=distance(f,p);
        if(gap>1.25&&gap<r+2)walk(f,heading(f,p),Math.min(8,(gap-1.25)*5),dt);
      }
      const sweep=spinTick<=0;
      if(sweep){
        spinTick+=.16;
        sound('blade',offset(p,hero.root.rotation.y,r));
        for(const f of foes)if(distance(f,p)<r+f.D.r)hurt(f,21,'#7affc5');
      }
      for(let i=0;i<3;i++){
        const m=blades[i];m.position.set(p.x,.44+i*.22,p.z);m.scale.setScalar(r*(1-i*.067));
        m.material.opacity=Math.min(1,spin*8);
        m.rotation.set(-Math.PI/2+.15*Math.sin(timer*10+i*2),.1*Math.cos(timer*10+i*2),timer*14+i*TAU/3);
        const pos=offset(p,m.rotation.z+2.38+Math.PI/2,r*(1-i*.067));
        if(sweep)fx.spray(pos,0xe4fffa,5,.59);
      }
      if(!spin)hero.pose('stand');
    }else{
      const delta=p.face-hero.root.rotation.y;
      hero.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(travelling?1:1-Math.exp(-dt*29));
    }
    vortex.visible=spin>0;
    for(const m of blades)m.visible=spin>0;
    ring.position.set(p.x,.09,p.z); ring.scale.setScalar(.76); ring.material.color.setHex(p.over>0?0xffcf40:0x52ffce);
    hero.root.position.set(p.x,dash?Math.sin(dash.age/dashDuration*Math.PI)*.38:0,p.z);
    const roll=dash?Math.sin(dash.age/dashDuration*Math.PI):0;
    hero.root.rotation.z=-.26*roll;
    hero.root.rotation.x=.43*roll-(spin?0:Math.max(0,castPose)*.58);
    if(p.onslaught>0&&running&&!dash)fx.spray(p,0xfeb342,2,.31,.33);
    light.position.set(p.x,3.2,p.z+1);
    locator.position.set(p.x,.12,p.z);
    locator.visible=!!dash||foes.some(f=>distance(p,f)<f.D.r+1.6);
  }

  const craft=document.createElement('button');
  craft.className='craft';craft.hidden=true;craft.onclick=()=>act('C');ui.h.append(craft);
  function reroll(){
    if(!p.chaos)return;
    const old=p.staff;
    p.chaos--;
    const roll=Math.random();
    p.staff=roll<.08?45:roll<.35?28:roll<.73?18:8;
    fx.pulse(p,0xffdd77,2);sound('craft');
    ui.text(p,'Staff  +'+p.staff+'% damage','#ffde82',true,2.7);
    react(p.staff<old?'brick':'craft',p.staff,true);
  }
  // One optional corruption per pair of waves. Modifiers stack and persist on the boss.
  const mods=['Fleet · 20% faster monsters','Splitting · extra projectiles','Savage · 30% more damage'];
  state.mods=0;
  const vaal=document.createElement('button');
  vaal.className='vaal'; ui.h.append(vaal);vaal.onclick=()=>act('F');
  function corrupt(){
    if(state.boss||state.mods>=Math.min(3,Math.ceil(state.wave/2)))return;
    state.mods++; fx.pulse(p,0xff1875,5,.6); shake(.13);sound('corrupt');
    tip(`Corrupted ×${state.mods}   ◆   +1 chain, +40% item quantity`);
    react('vaal',state.mods,true); vaal.hidden=true;
  }
  function mapButton(){
    craft.hidden=state.won||!p.chaos;
    const msg='C · Reroll staff ×'+p.chaos+'  (+'+p.staff+'%)';
    if(craft.textContent!==msg)craft.textContent=msg;
    vaal.hidden=!!state.boss||state.mods>=Math.min(3,Math.ceil(state.wave/2));
    if(!vaal.hidden&&vaal.dataset.mod!==String(state.mods)){
      vaal.dataset.mod=state.mods;
      vaal.innerHTML=`<b>F · Vaal the map</b>${mods[state.mods]}<span>+1 chain · +40% quantity</span>`;
    }
  }
  function fan(f,a,n,speed,dmg,step,all=false){
    sound(f===state.boss?'barrage':f.type==='archer'?'arrow':'curse',f);
    if(state.mods>=2)n+=2;
    for(let i=0;i<n;i++){
      const angle=all?a+i*TAU/n:a+(i-(n-1)/2)*step;
      bolt(f,angle,speed,0xff2857,dmg,true,all?.23:.18);
    }
  }
  function mark(at,r,delay,dmg,why,extra={}){
    const zone={x:at.x,z:at.z,r,delay,dmg,why,age:0,...extra};
    zone.art=fx.warning(zone); zones.push(zone);
  }
  function lane(at,angle,half,r,delay,dmg,why,owner,rush=false){
    mark(at,r,delay,dmg,why,{angle,half,owner,rush});
  }
  function hazards(dt){
    for(let i=zones.length-1;i>=0;i--){
      const z=zones[i]; z.age+=dt;
      const cancel=z.owner&&(z.owner.hp<=0||z.owner.ice>0);
      if(!cancel&&z.age<z.delay){z.art.update(z.age/z.delay);continue;}
      z.art.remove();zones.splice(i,1);
      if(cancel)continue;
      if(z.rush)continue; // Contact is swept along the lane while the attacker moves.
      fx.impact(z);sound(z.half?'beam':z.meteor?'meteor':'quake',z);shake(.115);
      if(inZone(z,p))ouch(z.dmg,z.why);
    }
  }

  function walk(f,a,speed,dt){
    const step=speed*dt*(state.mods>=1?1.2:1);
    f.x+=Math.sin(a)*step; f.z+=Math.cos(a)*step;
  }
  function windup(f,duration,action){
    f.action=action;f.wind=duration;f.duration=duration;
  }
  function charge(f,a,d,delay){
    const boss=f===state.boss;
    const end=bound(offset(f,a,d+(boss?3.6:1.9)),f.D.r),half=distance(f,end)/2;
    const width=boss?1.44:.91;
    lane(offset(f,a,half),a,half,width,delay,0,'',f,true);
    sound('snort',f);
    if(boss)f.cast='Shield Charge • Dodge, then punish';
    windup(f,delay,()=>{
      f.rush={end,width,age:0,hit:false,x:f.x,z:f.z,duration:clamp(half/13,.2,.48)};
      sound('rush',f);
    });
  }
  function rush(f,dt){
    const r=f.rush,boss=f===state.boss;
    r.age+=dt;
    const k=Math.min(1,r.age/r.duration),x=f.x,z=f.z;
    f.x=r.x+(r.end.x-r.x)*k;f.z=r.z+(r.end.z-r.z)*k;
    const dx=f.x-x,dz=f.z-z;
    const t=clamp(((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1),0,1);
    if(!r.hit&&Math.hypot(x+t*dx-p.x,z+t*dz-p.z)<r.width){
      r.hit=true;
      if(dash)dash.parries++;
      else ouch(boss?82:38,boss?'Patch Notes ran straight through your build.':'Stood in the Rhoa lane.');
    }
    f.body.rotation.x=.3;
    fx.streak(r,f,0xff6621,r.width*.64,.21,.16);
    if(k===1){
      f.rush=null;f.body.rotation.x=0;
      fx.burst(f,0xff8754,boss?24:10);shake(boss?.19:.05);sound('crash',f);
      if(boss){
        f.stagger=1.25;f.cast='Staggered • +45% damage';f.cd=1.6;
        fx.pulse(f,0xffdb83,2.6,.54);
      }
    }
  }
  function monster(f,dt,d,a){
    if(f.action){
      f.wind-=dt;f.body.rotation.x=-.31*(1-f.wind/f.duration);
      f.bm.emissive.setHex(0xab3214);
      if(f.wind<=0){
        const attack=f.action;f.action=null;f.body.rotation.x=0;
        attack();
      }
      return;
    }
    f.m.rotation.y=a;
    const speed=f.D.sp*(f.mod==='Hasted'?1.75:1), type=f.type;
    if(type==='archer'||type==='scribe'){
      // Keep a firing arc. Step around the player instead of backing into the wall.
      const forward=d>7.4?1:d<4.8?-.85:0;
      walk(f,a+Math.atan2(f.side*.78,forward),speed,dt);
      if(Math.hypot(f.x,f.z)>R-1.25)walk(f,Math.atan2(-f.x,-f.z),speed*1.2,dt);
      if(f.cd>0||d>10)return;
      if(type==='scribe'){
        const ally=foes.filter(q=>q!==f&&q.hp>0&&q.hp<q.max&&q!==state.boss&&distance(q,f)<6)
          .sort((u,v)=>u.hp/u.max-v.hp/v.max)[0];
        if(ally){
          f.cd=2.4;fx.streak(f,ally,0x3aff90,.08,1,.54);
          windup(f,.52,()=>{
            if(ally.hp<=0||distance(ally,f)>7)return;
            ally.hp=Math.min(ally.max,ally.hp+ally.max*.38);fx.pulse(ally,0x30ff91,1.5);
            sound('heal',ally);ui.text(ally,'Regen','#42ff9d');
          });
          return;
        }
      }
      const lead=Math.min(.43,d/15), aim=heading(f,{x:p.x+p.vx*lead,z:p.z+p.vz*lead});
      f.cd=2.16;f.side*=-1;
      fx.streak(f,offset(f,aim,Math.min(10,d+2)),0xff414e,.038,.13,.44);
      sound('draw',f);
      windup(f,.42,()=>fan(f,aim,type==='archer'?1:3,7.6,16,.24));
    }else if(type==='ram'&&d<9&&d>1.6&&f.cd<=0){
      f.cd=3.7;charge(f,a,d,.66);
    }else if(type==='rare'&&f.cd<=0&&d<8){
      sound('draw',f);f.cd=2.9;windup(f,.5,()=>{fan(f,a,8+(f.souls||0),5.5,18,0,true);fx.pulse(f,0xd853ff,2);});
    }else if(d>f.D.r+.79){
      const flank=type==='imp'&&d>2.3?f.side*.78:0;
      walk(f,a+flank,speed,dt);
    }else if(f.cd<=0){
      f.cd=1.42;
      sound('swing',f);
      windup(f,.33,()=>{
        if(distance(f,p)<f.D.r+1.04)ouch(type==='imp'?9:type==='ram'?22:14,'A white mob got the last hit. Again.');
      });
    }
  }
  function wardAI(f,dt){
    f.body.rotation.y+=dt*2.6;
    f.body.position.y=.16*Math.sin(timer*4);
    if(f.cd<=0){
      f.cd=.16; fx.streak(f,state.boss,0x4baaff,.105,1.96,.22);
      fx.pulse(f,0x4babff,1.12,.38);
    }
  }
  function bossAI(f,dt,d,a){
    if(f.stagger>0){
      f.stagger-=dt;f.body.rotation.x=.37;
      if(f.stagger<=0){f.cast='';f.body.rotation.x=0;}
      return;
    }
    const targetPhase=f.hp>f.max*2/3?1:f.hp>f.max/3?2:3;
    const phase=f.guard?f.phase:Math.min(f.phase+1,targetPhase);
    // Honour committed attacks. A phase change used to erase a charge
    // between painting its lane and launching the boss.
    if(phase!==f.phase&&!f.action){
      f.phase=phase;f.turn=0;f.cd=.86;f.action=null;f.cast=phase===2?'New mod • Additional projectiles':'Enraged • No logout macro';
      f.core.emissive.setHex(phase===2?0x7cbeef:0xff3912);
      fx.pulse(f,0xff4534,7,.8);sound('phase',f);shake(.19);if(phase===3)react('last',null,true);
      if(phase===2){
        for(const k of [-1,1]){
          const ward=spawn('ward',offset(p,a+k*1.45,5.4));
          ward.cd=0;
        }
        f.guard=true;react('ward',null,true);
      }
      for(let i=0;i<phase+1;i++)spawn(i===0?'ram':'imp',offset(f,a+TAU*i/(phase+1),2.65));
    }
    if(f.guard&&!foes.some(q=>q.type==='ward'&&q.hp>0)){
      f.guard=false;fx.burst(f,0x67caff,24);sound('break',f);ui.text(f,'Shield broken','#a0f2ff',true);
    }
    f.crown.rotation.z+=dt*(phase*.45+(f.action?2:0));
    f.body.position.y=.21+.16*Math.sin(timer*3);
    f.m.rotation.y=a;
    for(const arm of f.hands)arm.rotation.x=damp(arm.rotation.x,f.action?-1.76:-.4,7,dt);
    if(f.action){
      f.wind-=dt;
      if(f.wind<=0){
        const finishCast=f.action;f.action=null;f.cast='';finishCast();
      }
      return;
    }
    if(d>3.8)walk(f,a,f.D.sp+phase*.57,dt);
    if(f.cd>0)return;
    const rotation=[['slam','charge','nova','rain'],['beam','nova','charge','rain'],['donut','charge','rain','beam','nova']];
    const pattern=rotation[phase-1], move=pattern[f.turn++%pattern.length];
    f.cd=2.8-phase*.36;
    const delay=1.24-phase*.09;
    const warn=(name,action=()=>{})=>{
      sound(({nova:'salvo',beam:'focus',donut:'shield',slam:'hammer'})[move]||'storm',f);
      f.cast=name;windup(f,delay,action);
    };
    if(move==='charge'){
      charge(f,a,d,.79);
    }else if(move==='nova'){
      warn('GMP • Dash through the barrage',()=>{
        fan(f,a,10+phase*3,5.7,29,0,true);fx.pulse(f,0xff5326,3.4);
      });
    }else if(move==='beam'){
      warn('Divine Ire • Sidestep');
      for(const k of [-1,0,1]){
        lane(offset(p,a+Math.PI/2,k*4.25),a,15,.92,delay,88,'Divine Ire removed your defensive layers.');
      }
    }else if(move==='donut'){
      warn('Proximity shield • Get inside');
      mark(f,8.3,delay,105,'Proximity shield. You were not proximate.',{hole:true});
    }else if(move==='slam'){
      warn('Nerf hammer • Move!');
      mark(p,2.9,delay,96,'Your build was adjusted mid-map.');
    }else{
      warn('Firestorm • Keep moving');
      for(let i=0;i<5;i++){
        const pos=i?offset(p,a+i*TAU/4,3.5):p;
        mark(pos,1.92,delay+i*.16,46,'You found the ground effect under the other ground effect.',{meteor:true});
      }
    }
  }
  function enemies(dt){
    for(const f of foes){
      if(f.hp<=0||ended||state.won)continue;
      if(f.tag){
        const q=toScreen(V(f.x,3.1,f.z));
        f.tag.style.left=q.x+'px'; f.tag.style.top=q.y+'px'; f.tag.style.setProperty('--life',f.hp/f.max*100+'%');
      }
      f.hit-=dt; f.ice-=dt; if(f.ice<=0||f===state.boss)f.cd-=dt;
      f.bm.emissive.setHex(f.hit>0?0xff8744:f.ice>0?0x197bb8:0);
      const d=distance(f,p), a=heading(f,p);
      if(f.rush)rush(f,dt);
      else if(f===state.boss){
        bossAI(f,dt,d,a);
        // Clear the player silhouette even during a cast. Its warning stays locked.
        if(d<2.9&&!f.rush&&!f.action)walk(f,a+Math.PI,Math.min(13,(2.9-d)*12),dt);
      }
      else if(f.type==='ward')wardAI(f,dt);
      else if(f.ice<=0)monster(f,dt,d,a);
      if(f!==state.boss&&f.type!=='ward'&&!f.action&&!f.rush){
        f.body.rotation.x=f.hit>0?-.33*f.hit/.105:damp(f.body.rotation.x,0,16,dt);
        for(const o of foes){
          if(o===f||o.hp<=0)continue;
          const gap=(o.D.r+f.D.r)*.93-distance(f,o);
          if(gap>0)walk(f,heading(o,f),gap*9,dt);
        }
      }
      if(f.ice<=0&&f.type!=='ward')f.animate(f,timer);
      bound(f,f.D.r); f.m.position.set(f.x,0,f.z);
    }
  }

  function victory(){
    state.won=true;state.curse=0;state.kills++;epilogue=7;
    const boss=state.boss;
    fx.burst(boss,0xffcf46,72);fx.pulse(boss,0xff852a,7,.8);
    sound('defeat',boss);shake(.32);hero.setFace('shock');
    react('mirror',null,true);
    for(const f of foes){f.hp=0;f.m.visible=f===boss;}
    fx.collapse(boss);
    for(const shot of shots)for(const mesh of [shot.m,shot.tail,shot.glow])fx.recycle(mesh);
    for(const z of zones)z.art.remove();
    for(const o of loot){o.el.remove();if(o.sparkle)fx.recycle(o.sparkle);}
    loot.length=zones.length=shots.length=0;
    spin=0;releaseInputs();G.mouse.down=false;
    const pos=offset(p,Math.hypot(p.x,p.z)>7?Math.atan2(-p.x,-p.z):heading(p,boss),4.4);
    const el=document.createElement('div'); el.className='loot mirror';el.textContent='Mirror of Kalandra';
    const beam=fx.mesh('beam',0xffcf51,pos.x,3.6,pos.z);beam.rotation.set(0,0,0);
    beam.scale.set(.77,3.6,1);beam.material.opacity=.96;
    mirror={...pos,el,beam,age:0};sound('mirror',mirror); loot.push(mirror);ui.h.append(el);
    el.onpointerdown=()=>{target=mirror;};
    tip('Boss slain   ◆   Grab the Mirror!',7);
  }
  function finish(why){
    if(ended)return;
    ended=true;music(null);G.ts=.32;
    hero.setFace('dead');hero.pose('jump');sound('death');shake(.35);
    FX.boom(V(p.x,1,p.z),1.25);
    let wait=0;
    const off=mg.update((dt,now,real)=>{
      wait+=real;hero.root.rotation.x=-Math.min(1.5,wait*2.6);
      if(wait<.9)return;
      off();G.ts=1;ui.h.hidden=true;
      const {kills,won,best,mods}=state;
      const d=mg.ui(`<h3>${won?'Map cleared':'You have died'}</h3><p>${why}</p>
        <p>Level ${p.lvl} · ${kills} slain · ${best} best streak · ${mods*40}% increased quantity</p>
        <div class="mob"></div><div class="row"><button class="btn red">Rage quit</button>
        <button class="btn alt">One more map</button></div>`,'died audit'+(won?' win':''));
      d.querySelector('.red').onclick=()=>done({kills,lvl:p.lvl,won,claimed});
      d.querySelector('.alt').onclick=()=>done({retry:true});
      const chat=d.querySelector('.mob');
      const comments=[
        [won?'Support':'HardcoreHank',won?'Death confirmed. Boss kill stands.':'Have you tried six defensive layers?'],
        ['LeagueStartLarry',won?(claimed?'He linked the Mirror in chat. I SAW IT.':'The loot filter was not the problem.'):'He had six portals. Those count.'],
        ['MirrorMike',claimed?'@Zek hi, is the Mirror still available?':'Can I have your scarabs?'],
        ['UberCarryBot',`WTS ${won?'rollback protection':'boss carry'} 5 div. No refunds.`],
        ['TouchedGrassOnce','See you in 12 minutes.']
      ];
      let delay=0;
      const stop=mg.update(dt=>{
        if((delay-=dt)>0)return;
        const [name,msg]=comments.shift(),row=document.createElement('div');
        row.innerHTML='<b>'+name+'</b> '+msg;chat.append(row);sound('tick');delay=.9;
        if(!comments.length)stop();
      });
    });
  }
  hero.pose('stand');nextWave();mapButton();react('start');
  tip('E freezes   ◆   Kill frozen packs to shatter them',5);
  C.fn=dt=>{
    zoom=damp(zoom,state.boss&&!state.won?1.24:1,2.5,dt);
    const bossOffset=state.boss&&!state.won?clamp((state.boss.z-p.z)*.34,-2.8,1.8):0;
    lookAhead=damp(lookAhead,bossOffset,5,dt);
    camX=damp(camX,p.x,17,dt);camZ=damp(camZ,p.z,17,dt);
    C.pos.set(camX,13.1*zoom,camZ+lookAhead+10.95*zoom);C.look.set(camX,.5,camZ+lookAhead-.45);
    C.fov=42; C.hand=0;
  };
  mg.update(dt=>{
    if(paused||ended||!dt)return;
    timer+=dt;
    state.flash=Math.max(0,state.flash-dt*1.8);p.inv-=dt;
    if(!state.won&&state.flash<=0)hero.setFace('w');
    if((tipTime-=dt)<=0)ui.tip('');
    if((state.chain-=dt)<=0)state.streak=0;
    for(const key in cd)cd[key]-=dt;
    dashLock-=dt;
    if(p.dashes<2&&cd.Space<=0){
      p.dashes++;
      if(p.dashes<2)cd.Space+=cooldown.Space;
    }
    p.onslaught=Math.max(0,p.onslaught-dt);
    if(p.onslaught>0)cd.Q-=dt*.2;
    p.over=Math.max(0,p.over-dt);
    p.hp=Math.min(p.max,p.hp+dt*(p.leech?0:2.5));p.mp=Math.min(p.mm,p.mp+dt*12);
    reinforce(dt);
    player(dt);
    if(soulWave&&!state.won)detonate(dt);
    if(!state.won){enemies(dt);if(!ended)projectiles(dt);if(!ended)hazards(dt);}
    if(ended)return;
    for(let i=foes.length-1;i>=0;i--){
      const f=foes[i];
      if(f.damage){
        ui.text(f,Math.round(f.damage),f.hitColor,f.crit,f.D.r*1.4+1);
        f.damage=0;f.hitColor=null;f.crit=false;
      }
      if(f.hp<=0){
        f.tag?.remove();
        if(f.fallen&&f.type!=='ward'&&f.ice<=0)art.fall(f);
        else if(f.type!=='boss')f.recycle();
        foes.splice(i,1);
      }
    }
    collect(dt);art.remains(dt);fx.tick(dt);ui.chat.tick(dt);
    if(state.won){
      epilogue-=dt;
      if(!claimed){
        FX.emit(V(mirror.x,.32,mirror.z),{n:2,color:0xffe68b,up:2,life:.9,size:.18});
        if(epilogue<2)react('lost',null,true);
      }
      if(epilogue<=0)finish(claimed?'You have died. Instance rolled back to one frame before pickup.':'You have died. Instance expired with one Mirror on the floor.');
    }else if(!state.boss){
      waveTime+=dt;
      if(p.xp>=p.need&&p.lvl<6&&!dash&&!soulWave)level();
      else if(!reinforcements&&!(p.xp>=p.need&&p.lvl<6)){
        const finalPack=state.wave===packs.length;
        if(!foes.length||(!finalPack&&waveTime>1.8&&foes.length<=3)||
          (waveTime>6&&foes.length<=7)||(waveTime>10&&foes.length<14))nextWave();
      }
    }
    mapButton();ui.paint(p,state,cd,cost);
  });
}
