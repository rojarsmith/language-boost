'use strict';
// Adapted from Kaiwa. The microphone stays on a separate path.
const ambience=(()=>{
const spaces={quiet:'安靜',cafe:'咖啡店',train:'電車',station:'車站',office:'辦公室',bar:'餐廳',rain:'雨天街道',phone:'電話',online:'線上會議'};
let mixer;
const loops=new Map();
function soundBed(kind){
  if(loops.has(kind)) return loops.get(kind);
  const sr=24000,n=sr*12;
  const buffer=mixer.createBuffer(1,n,sr), samples=buffer.getChannelData(0);
  let slow=0,prev=0;
  for(let i=0;i<n;i++){
    const white=Math.random()*2-1;
    slow+=.04*(white-slow);
    const t=i/sr;
    if(kind==='rain') samples[i]=.18*(white-prev)+.36*slow;
    else if(kind==='train') samples[i]=slow*.95+.08*Math.sin(2*Math.PI*86*t);
    else if(kind==='phone'||kind==='online') samples[i]=white*.025;
    else samples[i]=slow*(kind==='office'?.18:.57);
    prev=white;
  }
  function tone(time,duration,hz,volume,noise=0){
    const length=Math.floor(sr*duration);
    for(let i=0;i<length;i++){
      const at=(Math.floor(time*sr)+i)%n;
      const x=i/length;
      samples[at]+=volume*Math.sin(Math.PI*x)*Math.exp(-3*x)*
        (Math.sin(2*Math.PI*hz*i/sr)+noise*(2*Math.random()-1));
    }
  }
  if(kind==='station'){
    [523,659,784,1046,784,659].forEach((f,i)=>tone(.6+.24*i,.7,f,.27));
    for(let i=0;i<20;i++) tone(i*.52,.12,140,.27,.7);
  }
  if(kind==='train') for(let i=0;i<16;i++){
    tone(.75*i,.12,90,.5,.35);tone(.75*i+.11,.08,124,.29,.45);
  }
  if(kind==='office') for(let i=0;i<80;i++) tone(Math.random()*12,.043,500+Math.random()*320,.38,1);
  if(kind==='rain') for(let i=0;i<260;i++) tone(Math.random()*12,.025,900+Math.random()*2100,.13,.4);
  if(['bar','cafe','station'].includes(kind)){
    // Overlapping low harmonics and clinks, without intelligible competing words.
    const count=kind==='bar'?190:85;
    for(let i=0;i<count;i++){
      const t=Math.random()*12, f=120+Math.random()*130;
      for(let h=1;h<=4;h++) tone(t,.38,h*f,.085/h,.08);
    }
    if(kind!=='station') for(let i=0;i<count/10;i++) tone(Math.random()*12,.23,1400+Math.random()*1300,.18);
  }
  for(let i=0;i<n;i++) samples[i]*=Math.min(1,i/300,(n-i)/300);
  loops.set(kind,buffer);
  return buffer;
}

const field=document.getElementById('environment'),volume=document.getElementById('noise');
const demo=document.getElementById('audition');
let normal,live,media,timer;
for(const [key,label] of Object.entries(spaces)) field.add(new Option(label,key));
function graph(ctx){
  const input=ctx.createGain(),clean=ctx.createGain(),band=ctx.createGain(),noise=ctx.createGain();
  const high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter();
  high.type='highpass';low.type='lowpass';
  input.connect(clean).connect(ctx.destination);
  input.connect(high).connect(low).connect(band).connect(ctx.destination);
  noise.connect(ctx.destination);
  let bed;
  function stop(){
    if(bed){bed.stop();bed.disconnect();bed=null}
  }
  function update(play){
    const key=field.value,phone=key==='phone',filter=phone||key==='online';
    clean.gain.value=filter?0:1;
    band.gain.value=filter?1:0;
    high.frequency.value=phone?320:170;
    low.frequency.value=phone?3300:5200;
    noise.gain.setTargetAtTime(Number(volume.value)*.0045,ctx.currentTime,.03);
    if(bed&&bed.kind!==key) stop();
    if(play&&key!=='quiet'&&!bed){
      mixer=ctx;
      bed=ctx.createBufferSource();
      bed.buffer=soundBed(key);bed.kind=key;bed.loop=true;
      bed.connect(noise);bed.start();
    }
  }
  return {ctx,input,update,stop};
}
function prepare(){
  if(!normal){
    const ctx=new AudioContext();
    normal=graph(ctx);
    ctx.createMediaElementSource(media).connect(normal.input);
  }
  normal.ctx.resume().catch(()=>{});
  normal.update(!media.paused);
}
function stopDemo(){
  clearTimeout(timer);timer=null;
  demo.textContent='試聽環境';
  if(media.paused) normal?.stop();
}
function sync(){
  document.getElementById('noise-value').textContent=volume.value+'%';
  normal?.update(!media.paused||!!timer);
  live?.update(true);
}
function attach(audio){
  media=audio;
  media.addEventListener('play',()=>{
    stopDemo();
    if(normal||field.value!=='quiet') prepare();
  });
  media.addEventListener('pause',()=>{normal?.stop();stopDemo()});
  volume.oninput=field.onchange=sync;
  demo.onclick=()=>{
    if(timer) return stopDemo();
    if(field.value==='quiet') return field.focus();
    prepare();
    timer=setTimeout(stopDemo,8000);
    demo.textContent='停止試聽';
    sync();
  };
  window.addEventListener('pagehide',()=>{normal?.stop();live?.stop();stopDemo()});
  sync();
}
function start(ctx){
  stopDemo();normal?.stop();
  live=graph(ctx);live.update(true);
  return live.input;
}
return {attach,start,stop(){live?.stop();live=null},beforePlay(){stopDemo();if(normal||field.value!=='quiet')prepare()}};
})();
