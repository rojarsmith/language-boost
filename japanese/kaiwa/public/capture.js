// 16 kHz mono. Keep the lead-in so the first consonant survives detection.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.manual=false;
    this.reset();
    this.port.onmessage=({data})=>{
      if(data==='hold') this.held=true;
      if(data==='resume'){this.reset();this.held=false;}
      if(data==='stop') this.finish();
      if(data==='manual') {this.manual=true; this.active=true;}
    };
  }
  reset(){
    this.frames=[];
    this.active=false;
    this.quiet=this.loud=this.length=0;
    this.floor=.002;
  }
  finish(){
    const audio=new Float32Array(this.length);
    let offset=0;
    for(const frame of this.frames){audio.set(frame,offset);offset+=frame.length;}
    this.port.postMessage(audio,[audio.buffer]);
    this.reset();
  }
  process(inputs){
    const x=inputs[0][0];
    if(!x || this.held || (this.manual && !this.active)) return true;
    this.frames.push(x.slice());
    this.length+=x.length;
    let energy=0;
    for(const v of x) energy+=v*v;
    const level=Math.sqrt(energy/x.length);
    if(!this.active){
      while(this.length>sampleRate*.32) this.length-=this.frames.shift().length;
      if(level>Math.max(.012,this.floor*3)){
        this.loud+=x.length;
      }else{
        this.loud=Math.max(0,this.loud-x.length);
        this.floor=.96*this.floor+.04*level;
      }
      if(this.loud>=sampleRate*.085){
        this.active=true;
        this.port.postMessage('speech');
      }
    }else{
      this.quiet=level<Math.max(.008,this.floor*2)?this.quiet+x.length:0;
      if(this.length>=sampleRate*30 || (!this.manual && this.quiet>sampleRate*.95)) this.finish();
    }
    return true;
  }
}
registerProcessor('capture',Capture);
