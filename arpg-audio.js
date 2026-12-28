// The Audit Chamber. Print short stereo buffers once and play a single
// source per event, regardless of how many layers made the sound.
import { battleMixer, prepare } from './arpg-mixer.js';

const rate=32000,tau=Math.PI*2,cache=new Map();
const variants=new Set(['bolt','pierce','chain','cast','ignite','hit','kill','crit','blade','step','shatter','burst','meteor']);
function print(name,take){
  const mid=new Float32Array(rate*2),side=new Float32Array(mid.length);
  let end=0,seed=183+take*743;
  for(const ch of name)seed=(31*seed+ch.charCodeAt(0))>>>0;
  // Local random stream, independent of game state and enemy spawns.
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pitch=.94+.12*rng();

  // A soft, wide band of air with moving edges. Compensate for bandwidth
  // so the rumble carries as much energy as a much wider band of hiss.
  function air(at,len,vol,from,to,attack=.003,width=.32){
    const start=Math.round(at*rate),n=Math.min(mid.length-start,Math.round(len*rate));
    // Keep the quick grit grains tight. Give the longer air layers time
    // to carry the weight of the hit after the initial crack.
    const rise=Math.max(1,attack*rate),decay=Math.exp(-(len<.1?5:3.8)/(n-rise));
    const glide=(to/from)**(1/n);
    let f=from*pitch,lo=0,body=0,slow=0,other=0,otherLo=0,env=1;
    let motion=1,goal=1;
    for(let j=0;j<n;j++,f*=glide){
      const i=start+j,k=Math.min(.91,6*f/(rate+3*f));
      const z=k*.18;
      // Two smooth poles on top, one high pass below. No resonant peaks.
      lo+=k*(rng()*2-1-lo);body+=k*(lo-body);slow+=z*(body-slow);
      other+=k*(rng()*2-1-other);otherLo+=k*.5*(other-otherLo);
      if(!(j%379))goal=.47+rng()*.91;
      motion+=(goal-motion)*.007;
      if(j>rise)env*=decay;
      const g=vol*env*motion*Math.min(1,j/rise,(n-j)/90)/Math.sqrt(k);
      mid[i]+=(body-slow)*g;
      side[i]+=(other-otherLo)*width*g;
    }
    end=Math.max(end,start+n);
  }

  // Fast downward pressure transient. The second and third harmonics put
  // the weight of the hit in the low mids as well as the subwoofer range.
  function body(at,size,vol){
    const start=Math.round(at*rate),n=Math.round(rate*.41*size);
    let ph=0,env=1,bend=1;
    const fall=Math.exp(-4.35/n),drop=Math.exp(-19/n);
    for(let j=0;j<n;j++,env*=fall,bend*=drop){
      const f=(66+156*bend)*pitch/size;
      ph+=tau*f/rate;
      const x=Math.sin(ph)+env*(.59*Math.sin(2*ph+.49)+.32*Math.sin(3*ph+.22));
      mid[start+j]+=Math.tanh(x*1.14)*vol*env*Math.min(1,j/41,(n-j)/96);
    }
    end=Math.max(end,start+n);
  }
  function grit(at,len,n,f,level){
    for(let i=0;i<n;i++){
      const t=rng(),v=f*(.55+rng()*.79);
      air(at+t*t*len,.014+.077*rng(),level*(1-t*.72),v,v*.29,.0005,.67);
    }
  }
  function strike(at,size=1,vol=1){
    body(at,size,vol*.78);
    air(at,.039*size,vol*1.24,4400,800,.00065,.1);
    air(at,.162*size,vol*1.95,1510/size,353/size,.002,.15);
    air(at+.006,.315*size,vol*1.57,518/size,136/size,.012,.17);
  }
  function surge(at,size,vol){
    // The rolling tail and the first pressure wave come from different
    // noise streams. Keep the very bottom centred for mono playback.
    air(at,size*.72,vol*1.46,380/size,80,.048*size,.1);
    air(at,size*.51,vol,920,224,.034*size,.52);
    air(at+.056*size,size*.69,vol*.74,1870,280,.065*size,.58);
  }
  const sweep=(at,len,vol,from,to)=>air(at,len,vol,from,to,len*.32,.48);
  function crack(at,count,vol){
    grit(at,.128,count,2020,vol);
    grit(at+.031,.318,count,6550,vol*.52);
    air(at,.068,vol,5500,2350,.001,.73);
  }
  // Soft, pitched breath for magical cues. Ease in and move continuously,
  // without a struck fundamental or a set of ringing overtones.
  function bloom(at,len,vol,from,to){
    const start=Math.round(at*rate),n=Math.round(len*rate);
    let phase=0;
    for(let j=0;j<n;j++){
      const t=j/n;
      phase+=tau*(from+(to-from)*(1-(1-t)**3))/rate;
      const env=vol*Math.min(1,t*9)*(1-t)**2;
      mid[start+j]+=env*(Math.sin(phase)+.22*Math.sin(phase*2+.31));
      side[start+j]+=env*.24*Math.sin(phase*1.012);
    }
    end=Math.max(end,start+n);
  }
  function boon(f,vol=1){
    sweep(0,.42,vol*.85,490,2120);
    bloom(.012,.43,.32*vol,f*.57,f);
    bloom(.065,.48,.15*vol,f*1.31,f*1.5);
  }
  // A diffuse trail for fast spells. Individual short grains cross each
  // other in pitch, without settling into a sustained, ringing note.
  function trail(at,len,f,to,vol){
    for(let i=0;i<16;i++){
      const t=i/16,v=f*(to/f)**t*(.76+.52*rng());
      bloom(at+len*t*.67,len*(.22+rng()*.23),vol*(1-t*.8),v,v*(.76+.41*rng()));
    }
  }
  // Sweep a narrow band of turbulent air through the attack. With the
  // broadband impact underneath, this stays legible over a pack of hits.
  function jet(at,len,vol,from,to,rise,q=1.4){
    const start=Math.round(at*rate),n=Math.round(len*rate);
    const glide=(to/from)**(1/n);
    let f=from*pitch,x1=0,x2=0,y1=0,y2=0;
    for(let j=0;j<n;j++,f*=glide){
      const w=tau*f/rate,a=Math.sin(w)/(2*q);
      const x=rng()*2-1;
      const y=(a*(x-x2)+2*Math.cos(w)*y1-(1-a)*y2)/(1+a);
      x2=x1;x1=x;y2=y1;y1=y;
      const t=j/n,env=t<rise?t/rise:((1-t)/(1-rise))**1.65;
      mid[start+j]+=vol*env*y/Math.sqrt(a);
    }
    end=Math.max(end,start+n);
  }
  function flask(f){
    air(0,.096,.87,1610,578);
    air(.022,.33,.8,880,320,.024);
    for(let i=0;i<6;i++){
      const x=f*(.68+.78*rng());
      bloom(.03+i*.033,.061+.068*rng(),.36,x,x*1.64);
    }
  }
  cues[name]({body,air,grit,strike,surge,sweep,crack,bloom,boon,flask,trail,jet});
  // Stereo width comes from independent turbulent motion, never from
  // delayed copies of the attack. Taper the last few samples before reuse.
  const left=new Float32Array(end),right=new Float32Array(end);
  for(let i=0;i<end;i++){
    const fade=Math.min(1,(end-i)/176);
    // Leave headroom for the initial crack. The console matches takes
    // after printing, so the source needn't run into saturation for level.
    left[i]=Math.tanh((mid[i]+side[i])*.48)*fade;
    right[i]=Math.tanh((mid[i]-side[i])*.48)*fade;
  }
  return [left,right];
}

// Sound design only. The mixer owns level, placement and routing.
export const cues={
  step:({air,grit})=>{air(0,.136,1.25,465,134);grit(.008,.064,6,1940,.33);},
  // The bolt snaps down in pitch. Chain answers with a higher double
  // crack, the fire cast builds from the low mids into a rising roar.
  bolt:({air,body,trail,bloom,jet})=>{
    air(0,.044,.61,3660,1470,.001);body(0,.74,.54);
    jet(.001,.119,.63,2490,890,.085,2.4);
    trail(.012,.17,1690,630,.165);bloom(.005,.122,.34,1270,364);
    air(.014,.168,.56,1030,228,.011);
  },
  // Pick up the bolt's last pitch on contact, even on a killing blow.
  pierce:({jet,air,body})=>{
    jet(0,.072,.83,920,2740,.08,2.4);
    air(0,.052,1.25,4200,900,.001);body(.003,.57,.36);
  },
  chain:({air,grit,trail,jet})=>{
    grit(0,.096,11,4660,.76);air(0,.115,1.38,3710,430,.001);
    jet(0,.067,.85,2650,4300,.04,2);jet(.043,.086,.68,4200,2050,.05,2);
    air(.037,.108,.82,2110,441,.002);trail(.011,.161,690,3010,.16);
  },
  cast:({body,sweep,air,grit,trail,jet})=>{
    body(0,.83,.46);air(0,.17,.78,934,230,.01);trail(.014,.31,285,1030,.295);
    jet(.003,.194,.69,480,1650,.29);
    air(.04,.36,.57,1320,1720,.091,.19);
    sweep(.017,.25,.93,1530,245);grit(.018,.185,14,3650,.31);
  },
  ignite:({air,body,surge,grit,jet})=>{
    jet(0,.088,.81,1650,290,.06);
    body(.004,1.11,.87);air(0,.138,1.72,1190,193,.002);
    surge(.002,.48,1.06);grit(.033,.235,19,1850,.41);
  },
  spin:({body,air,sweep})=>{
    body(.008,.94,.58);air(0,.193,1.7,820,299,.011);
    sweep(.003,.338,2.27,3480,572);sweep(.087,.37,1.45,1300,181);
  },
  blade:({sweep,air,trail,jet})=>{
    sweep(0,.154,1.28,2620,698);air(.018,.137,1.26,780,222,.021);
    jet(0,.142,.69,3750,1360,.31,1.18);trail(.018,.16,1140,301,.27);
  },
  freeze:({strike,crack,sweep,trail})=>{
    strike(0,1.14,.98);crack(.016,18,.68);sweep(.012,.55,.89,1380,5380);
    trail(.026,.48,1070,3630,.165);trail(.088,.46,2190,5840,.102);
  },
  shatter:({strike,crack,grit,trail})=>{
    strike(0,.85,.73);crack(.008,23,.85);grit(.014,.122,18,850,.9);trail(.008,.295,3190,1420,.176);
  },
  dash:({air,body,sweep,trail})=>{
    body(0,.89,.56);sweep(0,.146,1.22,570,3470);trail(.011,.221,627,190,.225);
    air(.019,.248,1.65,2990,207,.04,.56);sweep(.008,.234,1.74,845,114);
  },
  land:({strike,grit})=>{strike(0,.78,.78);grit(.012,.14,9,1380,.47);},
  parry:({strike,crack,sweep,trail})=>{
    strike(0,1.14);crack(.012,12,.72);sweep(0,.32,1.46,3100,180);
    trail(.012,.368,390,1840,.31);
  },
  ready:({boon,body})=>{body(0,.87,.44);boon(493);},
  vaal:({air,surge,body,strike,grit})=>{
    air(0,.12,1.83,2360,158,.028);strike(.039,1.28,1.42);
    surge(.05,1.38,1.8);body(.146,1.59,.71);grit(.1,.561,40,2570,.74);
  },
  burst:({air,strike,grit})=>{strike(0,.86,.93);air(.01,.26,1.34,1058,173);grit(0,.148,15,1020,.65);},
  health:({flask})=>flask(237),
  mana:({flask,sweep})=>{flask(408);sweep(.036,.4,.68,710,2480);},
  wound:({strike,air,grit})=>{strike(0,1.23,1.35);air(.004,.29,1.85,1590,178);grit(.018,.121,14,1230,.82);},
  // Stacking a full bass transient for every hit, crit and kill hid the spell.
  hit:({air,body})=>{body(0,.61,.39);air(0,.047,1.34,2400,570,.0008);air(.003,.094,1.38,940,326);},
  crit:({body,grit,air})=>{body(0,.86,.67);grit(.004,.084,13,2980,1.02);air(0,.129,1.6,2040,315,.001);},
  kill:({grit,air})=>{air(.006,.161,1.1,940,238);grit(.012,.157,18,1230,1.18);},
  guard:({sweep,body})=>{body(0,.85,.6);sweep(0,.22,1.65,1910,380);},
  break:({strike,crack,surge})=>{strike(0,1.22);crack(.005,28,.97);surge(.036,.72,1.26);},
  swing:({sweep})=>{sweep(0,.198,1.28,2920,495);sweep(.014,.16,1.05,839,183);},
  draw:({grit,sweep})=>{grit(0,.27,22,1480,.6);sweep(0,.438,1.13,418,1960);},
  arrow:({air,grit})=>{air(0,.095,1.47,2820,425);air(.008,.22,.99,4370,717,.031);grit(0,.063,7,1550,.63);},
  heal:({boon})=>boon(610),
  curse:({air,bloom})=>{air(0,.48,1.64,1486,134,.04);bloom(0,.4,.46,358,99);bloom(.039,.32,.21,285,85);},
  snort:({air,grit,bloom})=>{
    air(0,.455,2.26,242,822,.074);grit(.01,.243,19,756,1.09);
    bloom(.006,.429,.58,88,151);bloom(.045,.419,.33,104,166);
  },
  rush:({air,sweep,grit})=>{air(0,.42,1.93,1390,171,.036);sweep(.005,.31,1.51,338,2780);grit(.012,.31,15,710,.86);},
  crash:({strike,surge,grit})=>{strike(0,1.35);surge(.015,.65,1.23);grit(.022,.328,28,1630,.92);},
  spawn:({sweep,grit})=>{sweep(0,.61,1.39,277,1110);grit(.05,.32,15,1470,.43);},
  summon:({strike,surge,bloom})=>{
    strike(0,1.49);surge(.011,1.61,1.41);bloom(.021,1.17,.53,164,58);bloom(.018,.91,.33,201,67);
  },
  phase:({sweep,strike,grit,bloom})=>{strike(0,1.15);bloom(.01,.72,.46,78,230);sweep(0,.65,1.85,375,2810);grit(.05,.41,22,2030,.74);},
  hammer:({body,sweep,bloom})=>{body(0,1.1,.73);sweep(0,.89,2.26,298,1510);bloom(.015,.79,.61,71,192);},
  storm:({air,grit})=>{air(0,.88,1.91,490,3610,.21);grit(.004,.67,36,3710,.67);},
  focus:({bloom,air})=>{air(0,.91,1.53,264,2240,.43);bloom(.07,.93,.44,158,740);bloom(.12,.91,.26,179,757);},
  shield:({body,sweep,bloom})=>{body(0,.87,.69);body(.21,1.22,.77);sweep(.009,.74,1.85,1830,367);bloom(.18,.61,.51,258,113);},
  salvo:({sweep,body})=>{for(let i=0;i<3;i++){sweep(i*.194,.231,1.34,647,2280);body(i*.194,.92-.11*i,.59);}},
  barrage:({strike,air,grit})=>{strike(0,1.06);air(.022,.45,1.53,890,3490,.052);grit(.015,.31,29,3020,.61);},
  beam:({air,strike,bloom})=>{strike(0,1.19);air(0,.56,1.73,4010,513,.019);bloom(0,.39,.45,710,113);},
  quake:({strike,surge,grit})=>{strike(0,1.44,1.43);surge(.012,1.26,1.62);grit(.03,.48,30,1540,.91);},
  meteor:({strike,surge,grit})=>{strike(0,1.09);surge(.014,.62,1.3);grit(.01,.266,23,3290,.54);},
  level:({boon,sweep,body})=>{body(0,1.04,.77);sweep(0,.55,1.36,371,2730);boon(392,1.27);},
  passive:({boon,air})=>{air(0,.089,1.34,1270,310);boon(554,1.1);},
  overdrive:({sweep,bloom})=>{bloom(0,.43,.58,79,308);sweep(0,.49,1.51,315,2670);},
  loot:({air,bloom})=>{air(0,.113,.69,2660,690);bloom(.007,.197,.29,617,837);},
  take:({grit,air})=>{grit(0,.085,8,1620,.64);air(.002,.118,.74,879,211);},
  craft:({boon,strike})=>{strike(0,.66,.72);boon(467,1.1);},
  corrupt:({sweep,strike,bloom,grit})=>{strike(0,1.12);sweep(0,.48,1.78,2300,192);bloom(.008,.47,.49,315,63);grit(0,.37,20,940,.9);},
  defeat:({strike,surge,grit,body})=>{
    strike(0,1.49,1.39);surge(.025,1.64,1.93);
    strike(.224,1.18,.87);body(.35,1.53,.61);grit(.071,.91,54,2050,.83);
  },
  mirror:({bloom,sweep})=>{
    bloom(.207,1.03,.38,221,522);bloom(.308,.95,.29,515,784);
    bloom(.448,.89,.17,750,1044);sweep(.219,1.03,1,630,3600);
  },
  death:({bloom,surge,strike})=>{strike(0,1.27);surge(.032,1.28,1.33);bloom(.054,1.07,.68,148,42);},
  fizzle:({grit,air})=>{grit(0,.123,11,1320,.66);air(0,.161,1.17,685,135);},
  magma:({air,grit})=>{air(0,.83,1.64,340,2100,.36);grit(.015,.61,33,2850,.59);},
  tick:({air})=>air(0,.077,1.09,1890,344,.001)
};

function sample(name,take){
  const key=name+take;
  if(!cache.has(key))cache.set(key,prepare(name,print(name,take),rate));
  return cache.get(key);
}

export function warmCourt(){
  const queue=Object.keys(cues).map(name=>[name,0]);
  for(const name of variants)queue.push([name,1],[name,2]);
  function chunk(){
    const until=performance.now()+4;
    do sample(...queue.shift());while(queue.length&&performance.now()<until);
    if(queue.length)setTimeout(chunk,12);
  }
  if(!cache.size)chunk();
}

export function courtSound(listener,frame){
  return battleMixer(listener,frame,sample,variants);
}
