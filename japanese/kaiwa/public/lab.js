let reference,own,recorded,ctx,source;
const labUrls=[];
function clearLab(){
  demoSamples=reference=own=recorded=null;
  ui.wave.getContext('2d').clearRect(0,0,960,160);
  ui.beats.replaceChildren();
  ui.coach45.replaceChildren();
  if(source){source.stop();source=null;}
  if(ctx){ctx.close();ctx=null;}
  ui.samples.replaceChildren();
  labUrls.splice(0).forEach(u=>URL.revokeObjectURL(u));
  ui.curve.getContext('2d').clearRect(0,0,960,260);
  ui.mineAudio.disabled=true;
  ui.refInfo.textContent='示範';
  ui.ownInfo.textContent='跟讀';
  ui.labState.textContent=ui.diagnosis.textContent='';
}
function plot(){
  const g=ui.curve.getContext('2d');
  g.clearRect(0,0,960,260);
  g.font='16px sans-serif';
  for(const n of [8,4,0,-4,-8]){
    g.fillStyle='#526963';
    g.fillText(n,4,136-13*n);
    g.fillStyle='#d0dfd2';
    g.fillRect(35,130-13*n,920,1);
  }
  for(const [series,color,label,title] of [[reference,'#17665e',ui.refInfo,'示範'],[own,'#b44124',ui.ownInfo,'跟讀']]){
    if(!series) continue;
    label.textContent=title+' '+series.seconds+' 秒 · '+series.median+' Hz';
    g.beginPath();
    g.strokeStyle=color;
    g.lineWidth=3;
    let start=true;
    series.hz.forEach((hz,i)=>{
      if(!hz){start=true;return;}
      const x=35+i*920/(series.hz.length-1),y=130-156*Math.log2(hz/series.median);
      if(start) g.moveTo(x,y); else g.lineTo(x,y);
      start=false;
    });
    g.stroke();
  }
}
async function decode(blob){
  return (await new OfflineAudioContext(1,1,16000).decodeAudioData(await blob.arrayBuffer())).getChannelData(0);
}
function listenBack(){
  if(source) source.stop();
  ctx??=new AudioContext({sampleRate:16000});
  ctx.resume();
  source=ctx.createBufferSource();
  source.buffer=ctx.createBuffer(1,recorded.length,16000);
  source.buffer.copyToChannel(recorded,0);
  source.connect(ctx.destination);
  source.start();
}
function setupLab(){
  exercises.forEach(([label],i)=>ui.example.add(new Option(label,i)));
  ui.example.onchange=()=>{
    clearLab();
    const [,phrase,tip]=exercises[ui.example.value];
    ui.phrase.value=phrase;
    ui.tip.textContent=tip;
  };
  ui.example.onchange();
  ui.phrase.oninput=()=>{clearLab();ui.tip.textContent='自訂跟讀句';};
  ui.sample.onclick=()=>run(async()=>{
    interrupt();
    if(source) source.stop();
    ui.labState.textContent='準備示範…';
    const blob=await api('speak',{voice:'voicevox',text:ui.phrase.value});
    demoSamples=await decode(blob);
    reference=await api('pitch',demoSamples);
    ui.wave.getContext('2d').clearRect(0,0,960,80);
    waveform(demoSamples,0);
    plot();
    await playBlob(blob,1);
    ui.labState.textContent='聽完後按「錄製跟讀」';
  });
  ui.mineAudio.onclick=()=>{interrupt();listenBack();};
  ui.echo.onclick=()=>mic?mic.node.port.postMessage('stop'):run(async()=>{
    if(!reference) throw Error('請先播放示範');
    if(source) source.stop();
    await capture(false,async data=>{
      ui.beats.replaceChildren();
      recorded=data;
      ui.mineAudio.disabled=false;
      ui.labState.textContent='分析音高與辨識文字…';
      own=await api('pitch',data);
      plot();
      ui.wave.getContext('2d').clearRect(0,80,960,80);
      await compareBeats();
      const delta=Math.round((own.seconds/reference.seconds-1)*100);
      ui.diagnosis.textContent='跟讀發聲跨度比示範'+(delta>=0?'長 ':'短 ')+Math.abs(delta)+'%。請重聽並比較長短音與停頓。';
      const r=await api('listen/ja',data);
      ui.diagnosis.textContent+='\n辨識結果 · '+r.text;
      ui.labState.textContent='辨識文字與音高曲線不能直接判定正誤。';
    });
    ui.labState.textContent='正在收音，說完請按停止跟讀。';
  });
  ui.compare.onclick=()=>run(async()=>{
    interrupt();
    clearLab();
    for(const [voice,mood,name] of [['voicevox','warm','VOICEVOX'],['qwen','warm','Qwen 溫柔'],['qwen','happy','Qwen 開心']]){
      ui.labState.textContent='測試 '+name+'…';
      const t=performance.now();
      const blob=await api('speak',{voice,mood,text:ui.phrase.value});
      const elapsed=(performance.now()-t)/1000;
      const samples=await decode(blob);
      const result=await api('pitch',samples);
      const heard=await api('listen/ja',samples);
      const u=URL.createObjectURL(blob);
      labUrls.push(u);
      tag('div',name+' · 合成 '+elapsed.toFixed(2)+' 秒 · 音訊 '+(samples.length/16000).toFixed(2)+' 秒 · 中位音高 '+result.median+' Hz\n辨識文字 · '+heard.text,ui.samples);
      const a=tag('audio','',ui.samples);
      a.src=u;
      a.controls=true;
    }
    ui.labState.textContent='請試聽比較咬字、自然度和情感。首次合成時間包含載入。';
  });
}
