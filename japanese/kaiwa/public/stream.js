// Queue short utterances as soon as the model produces punctuation.
let generation=0;
const metrics=[];
function interrupt(){
  generation++;
  clearTimeout(captionTimer);
  highlight(null);
  player.pause();
  player.dispatchEvent(new Event('cancelqueue'));
}
function speechData(text){
  return {role:ui.role.value,voice:ui.voice.value,mood:ui.mood.value,text,pitch:ui.lang.value==='ja'?voice45(ui.role.value).tone:0};
}
function timing(){
  const m=metrics.at(-1);
  if(!m) return;
  ui.timing.textContent=[[m.overlap?'停頓期間辨識':'辨識',m.asr],['首字',m.token],['首段合成',m.tts],['首段播放',m.audio],['含停頓估計',m.total]]
    .filter(([,t])=>t!=null).map(([k,t])=>k+' '+Math.round(t)+' ms').join(' · ');
}
function playBlob(blob,rate){
  if(url) URL.revokeObjectURL(url);
  player.src=url=URL.createObjectURL(blob);
  playingClip(blob,blob.speech);
  audioKey=null;
  player.playbackRate=speed45(blob.speech?.role,rate);
  return player.play();
}
function waitEnded(){
  return new Promise(resolve=>{
    const done=()=>{
      for(const ev of ['ended','cancelqueue','error']) player.removeEventListener(ev,done);
      resolve();
    };
    for(const ev of ['ended','cancelqueue','error']) player.addEventListener(ev,done);
  });
}
async function send(asr,overlap=false){
  const text=ui.answer.value.trim();
  if(!text) throw Error('請錄音或輸入回答');
  interrupt();
  const ticket=generation;
  const turnIndex=lines.length+1;
  status('正在思考…');
  const mark=performance.now(), sample={asr,overlap,endpoint:mic?.auto?endpointDelay:0};
  metrics.push(sample);
  if(metrics.length>30) metrics.shift();
  timing();
  const submitted=lines.length,session=sid;
  let res;
  try{
    res=await fetch('/stream/'+sid,{method:'POST',headers:{'X-Kaiwa':'1','Content-Type':'application/json'},
    body:JSON.stringify({text,count:lines.length,target:grouped()?ui.target.value:'',voices:grouped()?Number(ui.voices.value):1})});
  }catch{online44=false;throw Error('連線中斷，已保留回答，連線後將核對紀錄');}
  if(!res.ok){
    await reconcileTurn(session,submitted);
    if(lines.length>submitted) return;
    throw Error('無法接續對話，請從練習紀錄重新開啟');
  }
  let buffer='',sentence='',draft='',final,first,tail=Promise.resolve(),synthesis=Promise.resolve();
  let speaker=null;
  function speak(part){
    if(!part.trim()||ticket!==generation) return;
    // Synthesize one part ahead while the previous part plays.
    const key=speaker;
    const data=key?castSpeech45(key,part.trim()):speechData(part.trim());
    const ready=synthesis=synthesis.then(async()=>{
      if(ticket!==generation) return;
      const before=performance.now();
      try{
        const blob=await api('speak',data);
        blob.turnIndex=turnIndex;
        sample.tts??=performance.now()-before;
        return blob;
      }catch(e){return e;}
    });
    const started=tail.then(async()=>{
      const blob=await ready;
      if(ticket!==generation||!blob) return;
      if(blob instanceof Error) throw blob;
      if(key) highlight(key);
      await playBlob(blob,parseFloat(ui.rate.value));
      if(sample.audio==null){
        sample.audio=performance.now()-mark;
        sample.total=asr!=null?sample.audio+(overlap?0:asr)+sample.endpoint:null;
        timing();
        if(mic?.auto) mic.node.port.postMessage('resume');
      }
    });
    first??=started;
    tail=started.then(()=>ticket===generation&&!player.paused?waitEnded():null).catch(e=>{
      if(ticket===generation){error=e.message;controls();}
    });
  }
  try{
    const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
    while(true){
      const {value,done}=await reader.read();
      if(done) break;
      const records=(buffer+value).split('\n');
      buffer=records.pop();
      for(const line of records){
        const event=JSON.parse(line);
        if(event.error) throw Error(event.error);
        if(event.speaker){
          speak(sentence);
          sentence='';
          speaker=event.speaker;
          draft+=(draft?'\n':'')+nickname(speaker)+'：';
          continue;
        }
        if(event.text){final=event;continue;}
        sample.token??=performance.now()-mark;
        draft+=event.delta;
        if(!ui.hide.checked) ui.draft.textContent=draft;
        sentence+=event.delta;
        let match;
        while((match=sentence.match(/^(.+?[。！？!?\n]|.{2,}?[、，]|.{8,}?\.\s)/u))){
          speak(match[0]);
          sentence=sentence.slice(match[0].length);
        }
      }
    }
    if(!final) throw Error('回覆不完整，請重新開啟練習紀錄');
    speak(sentence);
    if(final.parts){
      turns.push(final.parts);
      ui.target.value='';
    }
    lines.push(text,final.text);
    ui.answer.value=ui.hint.textContent='';
    draw();
    showTask(final.task);
    if(sample.audio==null) status('正在合成第一段語音…');
    await first;
    coachLine(lines.length-2);
  }catch(e){
    interrupt();
    try{
      await reconcileTurn(session,submitted);
      if(lines.length>submitted) return;
    }catch{online44=false;}
    throw e;
  }finally{ui.draft.textContent='';}
}

function openVad(){
  return new Promise((resolve,reject)=>{
    const socket=new WebSocket((remoteDevice?'wss://':'ws://')+location.host+'/vad?pause='+ui.pause.value+'&lang='+ui.lang.value);
    socket.binaryType='arraybuffer';
    const timer=setTimeout(()=>{socket.close();reject(Error('timeout'));},9000);
    socket.onopen=()=>{clearTimeout(timer);resolve(socket);};
    socket.onerror=()=>{clearTimeout(timer);reject(Error('WebSocket'));};
  });
}
async function capture(auto,callback){
  stopBed();
  if(!auto) interrupt();
  let stream,context,ws;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{...(ui.input45.value?{deviceId:{ideal:ui.input45.value}}:{}),channelCount:1,echoCancellation:true,noiseSuppression:true}});
    context=new AudioContext({sampleRate:16000});
    await context.resume();
    await context.audioWorklet.addModule('/capture.js');
    const node=new AudioWorkletNode(context,'capture',{processorOptions:{manual:!auto}});
    const source=context.createMediaStreamSource(stream);
    if(auto){
      status('載入 Silero VAD…');
      ws=await openVad();
    }
    mic={stream,context,node,auto,ws,lab:!!callback};
    if(auto){mic.meter=context.createAnalyser();mic.meter.fftSize=256;source.connect(mic.meter);}
    stream.getAudioTracks()[0].onended=()=>{if(mic?.node===node) closeMic();};
    let partial=false,previewing=false,utterance=0;
    function process(data){
      if(mic?.node!==node) return;
      if(data==='thinking'){
        ui.draft.textContent='還在聽，請繼續…';
        if(!busy&&ui.lang.value==='ja'&&ui.voice.value==='voicevox'&&!grouped()){
          const n=utterance;
          api('speak',{voice:'voicevox',role:ui.role.value,text:'うん。'}).then(blob=>{
            if(n===utterance&&mic?.node===node&&player.paused) playBlob(blob,1).catch(()=>{});
          }).catch(()=>{});
        }
        return;
      }
      if(typeof data==='string'&&data.startsWith('{')) data=JSON.parse(data);
      if(data==='preview'){partial=true;return;}
      if(partial){
        partial=false;
        if(!previewing&&!busy){
          previewing=true;
          const turn=utterance;
          api('listen/'+ui.lang.value+'?preview=true',data).then(result=>{
            if(mic?.node===node&&turn===utterance) ui.draft.textContent='辨識中 · '+result.text;
          }).catch(()=>{}).finally(()=>previewing=false);
        }
        return;
      }
      if(data==='speech'){
        speaking=true;
        error='';
        interrupt();
        controls();
        return;
      }
      utterance++;
      ui.draft.textContent='';
      endpointDelay=data.pause||{quick:448,normal:768,relaxed:1440,adaptive:640}[ui.pause.value];
      node.port.postMessage('hold');
      speaking=false;
      if(busy){
        setTimeout(()=>process(data),60);
        return;
      }
      if(!auto) closeMic();
      run(async()=>{
        try{
          if(callback) return await callback(data);
          status('正在辨識…');
          const start=performance.now();
          ui.answer.value=data.final||(await api('listen/'+ui.lang.value,data)).text;
          if(auto&&mic?.node===node) await send(data.asr??performance.now()-start,!!data.final);
        }catch(e){
          if(auto&&!ui.answer.value&&ui.lang.value==='ja'&&mic?.node===node){
            const retry=await api('speak',{voice:'voicevox',role:ui.role.value,text:'ごめんなさい、もう一度お願いします。'}).catch(()=>null);
            if(retry&&mic?.node===node) await playBlob(retry,1);
          }
          if(ui.answer.value) closeMic();
          if(callback) ui.labState.textContent=e.message;
          throw e;
        }finally{if(mic?.node===node) node.port.postMessage('resume');}
      });
    }
    async function restoreSocket(){
      if(mic?.node!==node) return;
      partial=false;utterance++;speaking=false;
      node.port.postMessage('hold');
      interrupt();
      const attempt=mic.failures=(mic.failures||0)+1;
      if(attempt>7){error='收音無法恢復，請重新開啟免按鍵';closeMic();return;}
      error='收音中斷，正在重新連線 · '+attempt;
      controls();
      mic.retry=setTimeout(async()=>{
        try{
          const next=await openVad();
          if(mic?.node!==node){next.close();return;}
          mic.ws=ws=next;
          bindSocket();
          error='';controls();
          if(!busy) node.port.postMessage('resume');
        }catch{restoreSocket();}
      },Math.min(8000,500*2**(attempt-1)));
    }
    function bindSocket(){
      ws.onmessage=({data})=>{
        if(mic?.node===node) mic.failures=0;
        process(typeof data==='string'?data:new Float32Array(data));
      };
      ws.onclose=restoreSocket;
    }
    if(auto) bindSocket();
    node.port.onmessage=({data})=>{
      if(mic?.node!==node) return;
      if(auto){if(ws.readyState===1) ws.send(data);}
      else process(data);
    };
    source.connect(node).connect(context.destination);
  }catch{
    ws?.close();
    stream?.getTracks().forEach(t=>t.stop());
    context?.close();
    mic=null;
    throw Error('無法收音，請確認麥克風權限與本機服務');
  }
}
