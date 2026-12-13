const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(e=>[e.id,e]));
const voices = {
  ja:{jf_alpha:'Kokoro · Alpha',jf_tebukuro:'Kokoro · Tebukuro',jf_gongitsune:'Kokoro · Gongitsune',jf_nezumi:'Kokoro · Nezumi'},
  en:{af_heart:'美式 · Heart',af_bella:'美式 · Bella',bf_emma:'英式 · Emma'}
};
const player=new Audio();
let roles, sid, lines=[], finished=false, busy=false, revealed=-1;
let mic, speaking=false, audioKey, url, error='', progress='';
function controls(){
  const active=sid&&!finished;
  const manual=mic&&!mic.auto;
  for(const id of ['role','lang','scene','level','start']) ui[id].disabled=busy||!!active;
  for(const id of ['auto','end','mic','send','help','answer']) ui[id].disabled=busy||!active||!!manual;
  ui.mic.disabled=busy||!active||!!mic?.auto;
  if(mic?.auto) ui.auto.disabled=false;
  ui.help.disabled ||= !!mic;
  ui.mic.textContent=manual?'■ 停止錄音':'● 錄音';
  ui.auto.textContent=mic?.auto?'關閉免按鍵':'開啟免按鍵';
  ui.auto.setAttribute('aria-pressed',String(!!mic?.auto));
  ui.send.disabled ||= !!mic;
  ui.answer.disabled ||= !!mic;
  ui.open.disabled=ui.forget.disabled=busy||!!mic||!ui.records.value;
  ui.play.disabled=busy||!sid||!!manual||speaking;
  ui.voice.disabled=busy||!!manual||speaking;
  ui.show.disabled=!sid;
  ui.stop.disabled=player.paused;
  for(const b of ui.log.querySelectorAll('button')) b.disabled=busy||!!mic;
  ui.status.textContent=error||progress||(speaking?'正在收音…':mic?.auto?'免按鍵已開啟 · 說完停頓一秒會自動送出':manual?'正在錄音，最長 30 秒':active?'戴上耳機後可開啟免按鍵，也可打字或錄音':'');
}
function draw(){
  ui.log.replaceChildren();
  if(!lines.length) ui.log.innerHTML='<div id="empty"><b>今日も、話そう。</b>選好角色和情境，開始新對話。<br>先聽一句，再用自己的話回答。</div>';
  lines.forEach((line,i)=>{
    const p=document.createElement('p');
    if(i%2) p.className='mine';
    p.textContent=finished||i%2||!ui.hide.checked||i===revealed?line:'♫　聽一聽，再回答';
    ui.log.append(p);
    if(i%2&&!finished){
      const edit=document.createElement('button');
      edit.textContent='修正辨識文字';
      edit.className='edit';
      edit.onclick=()=>run(async()=>{
        const text=prompt('修正後會用於後續對話及學習報告，已產生的回覆會保留。',line)?.trim();
        if(!text||text===line) return;
        const result=await api('correct/'+sid+'/'+i,{text,count:lines.length});
        lines[i]=result.text;
        draw();
      });
      ui.log.append(edit);
    }
  });
  ui.log.scrollTop=ui.log.scrollHeight;
  controls();
}
function configure(){
  const role=roles[ui.role.value];
  const list=role.scenes;
  ui.ideas.replaceChildren(...list.map(s=>new Option(s,s)));
  ui.scene.value=list[0];
  const options=Object.entries(voices[ui.lang.value]);
  if(ui.lang.value==='ja'&&role.speaker) options.unshift(['voicevox','角色原聲 · '+role.speaker]);
  ui.voice.replaceChildren(...options.map(([k,v])=>new Option(v,k)));
  credit();
}
function credit(){
  ui.credit.textContent=ui.voice.value==='voicevox'?'VOICEVOX:'+roles[ui.role.value].speaker:'Kokoro · 本機語音';
}
function clearSession(){
  player.pause();
  sid=null;
  lines=[];
  finished=false;
  revealed=-1;
  ui.hint.textContent=ui.session.textContent=ui.answer.value='';
  ui.report.hidden=true;
  draw();
}
async function run(fn){
  if(busy) return;
  busy=true;
  error='';
  controls();
  try{await fn();}
  catch(e){error=e.message;}
  finally{progress='';busy=false;controls();}
}
async function api(path,data){
  const raw=data instanceof Float32Array;
  const res=await fetch('/'+path,data===undefined?{}:{method:'POST',headers:{'X-Kaiwa':'1',
    'Content-Type':raw?'application/octet-stream':'application/json'},body:raw?data:JSON.stringify(data)});
  if(!res.ok){
    const detail=(await res.json().catch(()=>({}))).detail;
    throw Error(typeof detail==='string'?detail:'請檢查本機服務或輸入長度');
  }
  return path==='speak'?res.blob():res.json();
}
function status(message){progress=message;controls();}
async function refresh(){
  const rows=await api('records');
  ui.records.replaceChildren(...rows.map(r=>new Option(
    [r.created.replace('T',' '),roles[r.role].name,r.lang,r.scene,r.done?'已完成':'可續練'].join(' · '),r.id)));
  if(sid) ui.records.value=sid;
}
function renderReport(row){
  finished=!!row.report;
  ui.report.hidden=!finished;
  ui.review.textContent=row.report||'';
  ui.memo.textContent=row.memory||'沒有可保存的摘要。';
  draw();
}
async function play(){
  player.pause();
  const data={role:ui.role.value,voice:ui.voice.value,text:lines.at(-1)};
  if(audioKey!==JSON.stringify(data)){
    status('正在合成語音…');
    const blob=await api('speak',data);
    if(url) URL.revokeObjectURL(url);
    player.src=url=URL.createObjectURL(blob);
    audioKey=JSON.stringify(data);
  }
  player.currentTime=0;
  player.playbackRate=parseFloat(ui.rate.value);
  try{await player.play();}catch{throw Error('請點「重播」播放聲音');}
}
async function send(){
  const text=ui.answer.value.trim();
  if(!text) throw Error('請錄音或輸入回答');
  player.pause();
  status('正在思考…');
  const reply=await api('reply/'+sid,{text,count:lines.length});
  lines.push(text,reply.text);
  ui.answer.value=ui.hint.textContent='';
  draw();
  await play();
}
function closeMic(){
  if(!mic) return;
  mic.stream.getTracks().forEach(t=>t.stop());
  mic.node.disconnect();
  mic.context.close();
  mic=null;
  speaking=false;
  controls();
}
async function capture(auto){
  if(!auto) player.pause();
  let stream,context;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
    context=new AudioContext({sampleRate:16000});
    await context.resume();
    await context.audioWorklet.addModule('/capture.js');
    const node=new AudioWorkletNode(context,'capture');
    const source=context.createMediaStreamSource(stream);
    mic={stream,context,node,auto};
    stream.getAudioTracks()[0].onended=()=>{if(mic?.node===node) closeMic();};
    if(!auto) node.port.postMessage('manual');
    node.port.onmessage=({data})=>{
      if(mic?.node!==node) return;
      if(data==='speech'){
        if(busy) return;
        error='';
        speaking=true;
        player.pause();
        controls();
        return;
      }
      if(auto&&!speaking) return;
      speaking=false;
      if(!auto) closeMic();
      run(async()=>{
        node.port.postMessage('hold');
        try{
          status('正在辨識…');
          ui.answer.value=(await api('listen/'+ui.lang.value,data)).text;
          if(auto&&mic?.node===node) await send();
        }catch(e){
          if(ui.answer.value) closeMic();
          throw e;
        }finally{if(mic?.node===node) node.port.postMessage('resume');}
      });
    };
    source.connect(node).connect(context.destination);
  }catch{
    stream?.getTracks().forEach(t=>t.stop());
    context?.close();
    mic=null;
    throw Error('無法錄音，請允許麥克風權限或改用打字');
  }
}
window.addEventListener('pagehide',closeMic);
player.onpause=player.onplay=controls;
ui.stop.onclick=()=>player.pause();
ui.auto.onclick=()=>mic?closeMic():run(()=>capture(true));
ui.mic.onclick=()=>mic?mic.node.port.postMessage('stop'):run(()=>capture(false));
ui.start.onclick=()=>run(async()=>{
  const scene=ui.scene.value.trim();
  if(!scene) throw Error('請輸入練習情境');
  clearSession();
  status('準備對話…');
  const row=await api('begin',{role:ui.role.value,lang:ui.lang.value,level:ui.level.value,scene});
  sid=row.id;
  lines=[row.text];
  ui.session.textContent='已讀取 '+row.recalled+' 則角色記憶';
  draw();
  await refresh();
  await play();
});
ui.end.onclick=()=>run(async()=>{
  closeMic();
  player.pause();
  status('正在整理學習報告…');
  renderReport(await api('finish/'+sid,{}));
  await refresh();
  ui.report.scrollIntoView({behavior:'smooth'});
});
ui.open.onclick=()=>run(async()=>{
  const row=await api('records/'+ui.records.value);
  clearSession();
  sid=row.id;
  ui.role.value=row.role;
  ui.lang.value=row.lang;
  configure();
  ui.scene.value=row.scene;
  ui.level.value=row.level;
  lines=JSON.parse(row.lines);
  ui.session.textContent=row.created.replace('T',' ');
  renderReport(row);
});
ui.forget.onclick=()=>run(async()=>{
  if(!confirm('刪除所選練習的對話、摘要和報告？')) return;
  const id=ui.records.value;
  await api('forget/'+id,{});
  if(sid===id) clearSession();
  await refresh();
});
ui.send.onclick=()=>run(send);
ui.answer.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) ui.send.click();};
ui.rate.onchange=()=>player.playbackRate=parseFloat(ui.rate.value);
ui.lang.onchange=ui.role.onchange=()=>{clearSession();configure();};
ui.scene.oninput=ui.level.onchange=clearSession;
ui.voice.onchange=()=>{credit();if(sid) run(play);};
ui.hide.onchange=()=>{revealed=-1;draw();};
ui.play.onclick=()=>run(play);
ui.show.onclick=()=>{revealed=lines.length-1;draw();};
ui.help.onclick=()=>run(async()=>{status('正在準備提示…');ui.hint.textContent=(await api('hint/'+sid,{})).text;});
run(async()=>{
  roles=await api('roles');
  ui.role.replaceChildren(...Object.entries(roles).map(([k,r])=>new Option(r.name,k)));
  configure();
  draw();
  await refresh();
});
