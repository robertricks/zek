// 3D pixel budgets for a 16:9 viewport. The DOM (including the HUD) stays
// at native resolution. Each freeway scene owns its own timing history.
const pixels=[1920*1080,1440*810,1280*720,1120*630,960*540];

export class DriveBudget {
  tier=1;
  frames=0;
  late=0;
  elapsed=0;
  headroom=0;
  settle=0;
  get pixels(){return pixels[this.tier];}

  changeView(){
    // Chase-camera timings don't predict how expensive the dashboard
    // and mirror will be. Don't carry a pending upscale into the switch.
    this.frames=this.elapsed=this.late=this.headroom=0;
  }

  sample(seconds){
    // Ignore background tabs and scene changes. Allow for timestamp
    // quantisation on 60 Hz displays without accepting sustained 55 Hz.
    if(!(seconds>0&&seconds<.25))return;
    // Don't count allocation of the new render targets against that tier.
    if(this.settle){this.settle--;return;}
    this.frames++;
    this.elapsed+=seconds;
    if(seconds>.01685)this.late++;
    if(this.frames<20&&this.late<4)return;
    const old=this.tier,avg=this.elapsed/this.frames;
    if(this.late>=4||(this.late>=2&&avg>.017)){
      this.tier=Math.min(pixels.length-1,old+1);
      this.headroom=0;
    }else{
      // Require actual headroom before increasing resolution. A clean
      // 60 Hz vsync alone doesn't prove a more expensive tier will fit.
      // The last jump to 1080p adds 78% more pixels.
      const threshold=old===1?.009:.0135;
      this.headroom=avg<threshold&&this.late<=1?this.headroom+this.elapsed:0;
      if(this.headroom>6){
        this.tier=Math.max(0,old-1);
        this.headroom=0;
      }
    }
    this.frames=this.elapsed=this.late=0;
    if(this.tier!==old)this.settle=2;
  }
}
