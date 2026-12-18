let demoSamples;
function waveform(samples,row){
  const g=ui.wave.getContext('2d');
  const step=Math.ceil(samples.length/960);
  g.fillStyle=row?'#b44124':'#17665e';
  let max=.001;
  for(const v of samples) max=Math.max(max,Math.abs(v));
  for(let i=0;i<960;i++){
    let peak=0;
    for(const v of samples.subarray(i*step,(i+1)*step)) peak=Math.max(peak,Math.abs(v));
    const h=peak/max*37;
    g.fillRect(i,row*80+40-h,1,h*2);
  }
}
function segment(samples,range){
  interrupt();
  source?.stop();
  ctx??=new AudioContext({sampleRate:16000});
  ctx.resume();
  const clip=samples.slice(Math.max(0,Math.floor((range[0]-.12)*16000)),Math.ceil((range[1]+.12)*16000));
  source=ctx.createBufferSource();
  source.buffer=ctx.createBuffer(1,clip.length,16000);
  source.buffer.copyToChannel(clip,0);
  source.loop=true;
  source.connect(ctx.destination);
  source.start();
  source.stop(ctx.currentTime+3*clip.length/16000);
}
function contour(series,range){
  const values=series.hz.slice(Math.max(0,Math.round((range[0]-series.offset)*100)),Math.max(0,Math.round((range[1]-series.offset)*100))).filter(Boolean);
  if(values.length<3) return null;
  return 12*Math.log2(values.sort((a,b)=>a-b)[Math.floor(values.length/2)]/series.median);
}
async function compareBeats(){
  waveform(recorded,1);
  const result=await api('prosody',recorded);
  ui.beats.replaceChildren();
  tag('strong','每秒音拍　示範 '+result.referenceRate+' / 跟讀 '+result.rate+'　停頓候選 '+reference.pauses+' / '+own.pauses+' 次',ui.beats);
  tag('small','波形上方是示範，下方是跟讀。相對節奏差達 80 ms 或音高差達 3 個半音時標橘色，供重聽參考。音拍位置為估計，漏字或多讀時可能偏移。',ui.beats);
  const clips=tag('div','',ui.beats);
  let difference=0,matched=0;
  const details45=[];
  for(const unit of result.units){
    const a=contour(reference,unit.ref),b=contour(own,unit.own);
    const tone=a==null||b==null?null:Math.round(b-a);
    details45.push({...unit,tone,a,b});
    const button=tag('button',unit.name+' '+unit.kind,ui.beats);
    difference=Math.max(difference,Math.abs(unit.delta));
    if(Math.abs(unit.delta)>=80||Math.abs(tone)>=3) button.className='flag';
    else matched++;
    tag('small',(unit.delta>0?'+':'')+unit.delta+' ms'+(tone==null?'':' · '+tone+' 半音'),button);
    button.onclick=()=>{
      clips.replaceChildren();
      tag('button',unit.name+' · 示範 ×3',clips).onclick=()=>segment(demoSamples,unit.ref);
      tag('button','跟讀 ×3',clips).onclick=()=>segment(recorded,unit.own);
      tag('button','停止',clips).onclick=()=>source?.stop();
    };
  }
  analyze45(details45,result);
  logOutcome(2,matched/result.units.length);
  writeLocal('speech',[...readLocal('speech',[]),{example:Number(ui.example.value),pauses:own.pauses,difference}].slice(-30));
}
