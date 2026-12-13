// 16 kHz mono. Silero needs consecutive 512-sample frames.
class Capture extends AudioWorkletProcessor {
  constructor(options){
    super();
    this.manual=options.processorOptions.manual;
    this.reset();
    this.port.onmessage=({data})=>{
      if(data==='stop') this.flush();
      if(data==='hold') this.held=true;
      if(data==='resume') this.reset();
    };
  }
  reset(){
    this.buffer=new Float32Array(this.manual?480000:512);
    this.offset=0;
    this.held=false;
  }
  flush(){
    const audio=this.buffer.slice(0,this.offset);
    this.port.postMessage(audio,[audio.buffer]);
    this.offset=0;
    if(this.manual) this.held=true;
  }
  process(inputs){
    const x=inputs[0][0];
    if(!x||this.held) return true;
    this.buffer.set(x,this.offset);
    this.offset+=x.length;
    if(this.offset===this.buffer.length) this.flush();
    return true;
  }
}
registerProcessor('capture',Capture);
