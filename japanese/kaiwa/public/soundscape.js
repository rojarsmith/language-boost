// Procedural local sound beds. Only the practice player enters this mix, never the mic.
const spaces={quiet:'安靜',cafe:'咖啡店',train:'電車',station:'車站',office:'辦公室',bar:'居酒屋',rain:'雨天街道',phone:'電話',online:'線上會議'};
let mixer,bed,level,clean,filtered,low,high,remote;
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
function initMix(){
  if(!mixer){
    mixer=new AudioContext();
    const input=mixer.createMediaElementSource(player);
    analyzer=mixer.createAnalyser();analyzer.fftSize=256;
    audioBins=new Uint8Array(analyzer.fftSize);input.connect(analyzer);
    level=mixer.createGain();clean=mixer.createGain();filtered=mixer.createGain();
    high=mixer.createBiquadFilter();high.type='highpass';
    low=mixer.createBiquadFilter();low.type='lowpass';
    input.connect(clean).connect(mixer.destination);
    input.connect(high).connect(low).connect(filtered).connect(mixer.destination);
    level.connect(mixer.destination);
  }
  if(mixer.state==='suspended') mixer.resume();
}
function stopBed(){
  if(bed){bed.stop();bed.disconnect();bed=null;}
  if(ui.audition) ui.audition.textContent='試聽環境';
}
function mixScene(){
  if(!mixer) return;
  const kind=ui.environment.value;
  const band=kind==='phone'||kind==='online';
  clean.gain.value=band?0:1;
  filtered.gain.value=band?1:0;
  high.frequency.value=kind==='phone'?320:170;
  low.frequency.value=kind==='phone'?3300:5200;
  level.gain.value=ui.noise.value/100*.45;
  if(bed&&bed.kind!==kind) stopBed();
  if(!bed&&kind!=='quiet'){
    bed=mixer.createBufferSource();bed.kind=kind;bed.buffer=soundBed(kind);bed.loop=true;
    bed.connect(level);bed.start();
    ui.audition.textContent='停止環境音';
  }
}
function sceneSound(kind){
  ui.environment.value=kind;
  ui.audition.disabled=kind==='quiet';
  if(mixer){
    stopBed();
    mixScene();
    if(player.paused) stopBed();
  }
}
function setupSound(){
  for(const [key,title] of Object.entries(spaces)) ui.environment.add(new Option(title,key));
  ui.noise.oninput=()=>{
    ui.noiseValue.textContent=ui.noise.value+'%';
    if(level) level.gain.setTargetAtTime(ui.noise.value/100*.45,mixer.currentTime,.03);
  };
  ui.audition.disabled=true;
  function previewScene(){
    ui.audition.disabled=ui.environment.value==='quiet';
    initMix();
    mixScene();
    const preview=bed;
    if(preview) setTimeout(()=>{if(preview===bed&&player.paused) stopBed();},10000);
  }
  ui.environment.onchange=previewScene;
  ui.audition.onclick=()=>{if(bed) return stopBed();previewScene();};
  player.addEventListener('play',()=>{
    if(mixer||ui.environment.value!=='quiet'){initMix();mixScene();}
  });
  player.addEventListener('pause',stopBed);
  window.addEventListener('pagehide',stopBed);
}
