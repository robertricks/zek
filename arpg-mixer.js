// The Audit Chamber's effects console. All values in the table are dBFS
// for the strongest 80 ms of a stereo sample, before its strip EQ.
import { battleBus } from './audio.js';

const strips={
  lightning:{
    levels:{bolt:-19,chain:-20,pierce:-25},
    highpass:73,eq:[[180,2],[440,-3],[1380,3],[3900,-2]],room:.21
  },
  cast:{
    levels:{cast:-19},
    highpass:62,eq:[[210,-2],[670,4],[1700,-2]],lowpass:6000,room:.31
  },
  blades:{
    levels:{spin:-19,blade:-20,swing:-25,arrow:-24,draw:-25},
    highpass:98,eq:[[540,2],[1500,-4],[3200,1.5]],lowpass:6900,room:.23
  },
  impact:{
    levels:{hit:-29,crit:-25,kill:-30,guard:-24,land:-24,shatter:-24,burst:-28},
    highpass:95,eq:[[300,1.5],[710,-4],[2350,1]],lowpass:5100,room:.13
  },
  fire:{
    levels:{ignite:-21,vaal:-16,quake:-16,meteor:-19,crash:-18,defeat:-16,death:-17},
    highpass:35,eq:[[110,2.5],[370,-3],[1250,-3]],lowpass:3100,room:.34
  },
  hero:{
    levels:{freeze:-18,dash:-18,parry:-17,wound:-18,health:-23,mana:-23,step:-34},
    highpass:47,eq:[[250,1],[650,-1.5],[3200,1]],room:.21
  },
  danger:{
    levels:{snort:-20,rush:-20,curse:-22,heal:-23,magma:-21,spawn:-27,
      hammer:-18,storm:-19,focus:-16.5,shield:-19,salvo:-19,beam:-18,barrage:-19},
    highpass:48,eq:[[190,1.5],[580,-1],[1600,2]],room:.26
  },
  boss:{
    levels:{summon:-17,phase:-17,break:-17},
    highpass:38,eq:[[150,1],[330,-2]],room:.38
  },
  feedback:{
    levels:{ready:-23,level:-21,passive:-24,overdrive:-23,loot:-29,take:-31,
      craft:-23,corrupt:-21,mirror:-20,fizzle:-29,tick:-34},
    highpass:80,eq:[[480,1],[3600,-2]],room:.12
  }
};
const routes=new Map();
for(const [strip,{levels}] of Object.entries(strips)){
  for(const [name,db] of Object.entries(levels))routes.set(name,{strip,level:10**(db/20)});
}

// Measure once when printing each take. A quiet variant or a long, mostly
// silent tail should never change the perceived strength of the next hit.
export function prepare(name,channels,rate){
  const [left,right]=channels,window=Math.round(rate*.08);
  let sum=0,highest=0;
  for(let i=0;i<left.length;i++){
    sum+=left[i]**2+right[i]**2;
    if(i>=window)sum-=left[i-window]**2+right[i-window]**2;
    if(sum>highest)highest=sum;
  }
  // Bake take matching into the cached waveform. The live fader then
  // depends only on the cue and its distance, including during overlap.
  const reference=.1,scale=reference/Math.sqrt(highest/(2*window));
  for(const channel of channels){
    for(let i=0;i<channel.length;i++)channel[i]*=scale;
  }
  const {strip,level}=routes.get(name);
  return {channels,rate,strip,gain:level/reference};
}

function filter(ctx,type,hz,db=0){
  const node=ctx.createBiquadFilter();
  node.type=type;node.frequency.value=hz;node.gain.value=db;
  node.Q.value=type==='peaking' ? .86 : -3; // Web Audio high/low-pass Q is in dB.
  return node;
}

// A diffuse early reflection and a longer, darker wash in one stereo IR.
// Leave the first 20 ms dry so the leading edge stays distinct in a pack.
function room(ctx,output){
  const ir=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*.84),ctx.sampleRate);
  const damping=1-Math.exp(-2*Math.PI*2400/ctx.sampleRate);
  let seed=493;
  for(let ch=0;ch<2;ch++){
    const data=ir.getChannelData(ch);
    let energy=0,warm=0;
    for(let i=0;i<data.length;i++){
      const t=i/ctx.sampleRate-.02;
      if(t<=0)continue;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      warm+=damping*(noise-warm);
      const early=noise*Math.min(1,t/.009)*Math.exp(-t*28);
      const late=warm*Math.min(1,t/.065)*Math.exp(-t*8.3);
      data[i]=(early+late)*Math.min(1,(data.length-i)/(.04*ctx.sampleRate));
      energy+=data[i]**2;
    }
    const scale=1/Math.sqrt(energy);
    for(let i=0;i<data.length;i++)data[i]*=scale;
  }
  const verb=ctx.createConvolver();
  verb.normalize=false;verb.buffer=ir;
  verb.connect(filter(ctx,'highpass',135)).connect(filter(ctx,'lowpass',4100)).connect(output);
  return verb;
}

// Local peak protection has no attack/release envelope. A blast can round
// off another blast's peak without changing the gain of a warning or shot.
const knee=Float32Array.from({length:2049},(_,i)=>{
  const x=i/1024-1,a=Math.abs(x);
  return a<=.4?x:Math.sign(x)*(.4+.23*Math.tanh((a-.4)/.23));
});
const consoles=new WeakMap();
function consoleFor(output){
  if(consoles.has(output))return consoles.get(output);
  const ctx=output.context,inputs={},ambience=room(ctx,output);
  for(const [name,strip] of Object.entries(strips)){
    const input=filter(ctx,'highpass',strip.highpass);
    inputs[name]=input;
    let tail=input;
    for(const [hz,db] of strip.eq)tail=tail.connect(filter(ctx,'peaking',hz,db));
    if(strip.lowpass)tail=tail.connect(filter(ctx,'lowpass',strip.lowpass));
    const peaks=ctx.createWaveShaper(),send=ctx.createGain();
    peaks.curve=knee;send.gain.value=strip.room;
    tail.connect(peaks).connect(output);
    tail.connect(send).connect(ambience);
  }
  const mixer={inputs,bank:new Map()};
  consoles.set(output,mixer);
  return mixer;
}

// A pack can report the same event once per monster. Collapse duplicate
// reports in a simulation tick only. Projectiles carry their own contact
// identity from the collision code, even if two casts land on one tick.
const pack=new Set(['hit','crit','kill','guard','ignite','burst','shatter','chain',
  'beam','meteor','quake','loot','take','spawn','magma','swing','draw','arrow','heal',
  'curse','snort','rush','crash']);
const offsets={hit:.006,crit:.009,chain:.014,kill:.026,shatter:.018,loot:.042,take:.03};
const clampPan=x=>Math.max(-.65,Math.min(.65,x));

export function battleMixer(listener,frame,sample,variants){
  let output,mixer,seed=19,closed=false;
  const takes=new Map(),last=new Map();
  function sound(name,at=listener,flight){
    if(closed)return;
    const bus=battleBus();
    if(!bus)return;
    if(bus!==output){
      output=bus;mixer=consoleFor(bus);
      last.clear();takes.clear();
    }
    const ctx=bus.context,t=ctx.currentTime;
    if(pack.has(name)&&!(name==='ignite'&&flight)){
      const tick=frame?frame():t;
      if(last.get(name)===tick)return;
      last.set(name,tick);
    }
    const take=variants.has(name)?((takes.get(name)??-1)+1)%3:0;
    takes.set(name,take);
    const key=name+take;
    if(!mixer.bank.has(key)){
      const {channels,rate,strip,gain}=sample(name,take);
      const buffer=ctx.createBuffer(2,channels[0].length,rate);
      channels.forEach((data,ch)=>buffer.copyToChannel(data,ch));
      mixer.bank.set(key,{buffer,strip,gain});
    }
    const voice=mixer.bank.get(key);
    const x=at.x-listener.x,z=at.z-listener.z;
    const src=ctx.createBufferSource(),level=ctx.createGain(),pan=ctx.createStereoPanner();
    src.buffer=voice.buffer;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    src.playbackRate.value=flight?.pitch??(.95+.1*seed/4294967296);
    // The camera looks down -Z. Keep centred feedback stable, push the
    // rotating blade wider, and follow launches out to the collision.
    const local=voice.strip==='feedback';
    const distance=local?0:Math.max(0,Math.hypot(x,z)-3);
    level.gain.value=voice.gain*Math.max(.8,1-distance*.018);
    pan.pan.value=local?0:clampPan(x*(name==='blade' ? .2 : .077));
    if(flight?.angle!==undefined){
      pan.pan.setValueAtTime(pan.pan.value,t);
      pan.pan.linearRampToValueAtTime(.59*Math.sin(flight.angle),t+.27);
    }
    src.connect(level).connect(pan).connect(mixer.inputs[voice.strip]);
    src.start(t+(offsets[name]||0));
    if(name==='cast'||name==='bolt')return {pitch:src.playbackRate.value};
  }
  // Reject stale callbacks on replay or exit. Web Audio releases one-shot
  // sources at their natural end while the shared room finishes ringing out.
  sound.close=()=>{closed=true;};
  return sound;
}
