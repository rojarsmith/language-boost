'use strict';
const $=id=>document.getElementById(id);
const presets=[
  ['多人面試','interview','Interview the candidate for the target job. Start with motivation, then probe a project and its results.','Sophie Rachel Victoria Olivia'],
  ['技術面試','interview','Probe design decisions in a relevant project, failure modes and validation.','Rachel Nora Mia'],
  ['專案例會','meeting','Review milestones, blockers, owners and delivery dates.','Ella Victoria Lily'],
  ['程式碼審查','meeting','Review a pull request that retries failed API calls. Consider duplicate writes and tests.','Rachel Lily Mia'],
  ['軟硬體整合','meeting','Investigate intermittent sensor timeouts on a new board revision. Agree on experiments.','Grace Chloe Mia'],
  ['問題追蹤','meeting','Triage a crash after an update, agree on severity, reproduction steps and next actions.','Mia Lily Ella'],
  ['客戶技術支援','meeting','Troubleshoot a customer deployment and agree on a workaround.','Emma Zoe Chloe'],
  ['需求協商','meeting','Negotiate scope and acceptance criteria for a feature with a tight deadline.','Ava Nora Ella'],
  ['技術簡報','meeting','Listen to my design proposal and challenge the cost and scalability assumptions.','Nora Ava Victoria'],
  ['辦公室閒聊','social','Chat over coffee about weekend plans and invite me to join.','Emily Ava Lucy'],
  ['朋友聚餐','social','Plan a dinner together and negotiate a time and a restaurant.','Jessica Lucy'],
  ['自訂對話','social','Practice a conversation at an international conference.','Emily Lucy']
];
const key='peakline.rooms.v1.';
const audio=new Audio();
ambience.attach(audio);
let roles={},members=[],lines=[],report='',saved='',busy=null,round=0;
const status=msg=>$('status').textContent=msg;
const mode=()=>presets[$('preset').selectedIndex][1];
const button=(text,click)=>{
  const b=document.createElement('button');
  b.textContent=text;b.onclick=click;return b;
};
presets.forEach(([label],i)=>$('preset').add(new Option(label,i)));
async function request(path,data,signal,raw=false){
  const headers={'X-Peakline':'studio','Content-Type':raw?'application/octet-stream':'application/json'};
  if(path==='listen') headers['X-Peakline-Mode']='live';
  const response=await fetch('/studio/'+path,data===undefined?{signal}:
    {method:'POST',headers,body:raw?data:JSON.stringify(data),signal});
  if(!response.ok){
    const reason=await response.json().catch(()=>({}));
    throw Error(typeof reason.detail==='string'?reason.detail:'本機服務無法完成請求，請檢查輸入或重新整理。');
  }
  const value=await (path==='room/speak'?response.blob():response.json());
  signal?.throwIfAborted();
  return value;
}
function controls(){
  $('setup').disabled=!!busy||!!lines.length||!members.length;
  $('locked').hidden=!lines.length;
  $('stop').disabled=!busy&&!recording&&!carry.length&&!timer;
  $('start').textContent=lines.length?'請下一輪發言':'請主持人開場';
  $('start').disabled=$('send').disabled=$('mic').disabled=!members.length;
  $('report').disabled=!lines.some(l=>l.speaker==='You')||!!busy;
  $('replay').disabled=!lines.some(l=>l.speaker!=='You');
  $('save').disabled=!!busy||!members.length;
  $('model').disabled=$('refresh').disabled=!!busy;
  $('remove').disabled=!saved;
  $('preset').disabled=!!lines.length;
}
function panel(count=Number($('count').value)||2){
  $('people').replaceChildren();$('stage').replaceChildren();
  $('next').replaceChildren(new Option('自動輪流',''));$('count').replaceChildren();
  for(const [name,label] of Object.entries(roles)){
    const i=members.indexOf(name);
    const b=button((i<0?'':(i+1)+' · ')+name+' '+label,()=>{
      if(i<0 && members.length===5)return status('最多五位，請先取消一位。');
      if(i>=0 && members.length===1)return status('請先加入另一位。');
      if(i<0)members.push(name);else members.splice(i,1);
      panel();$('people').children[Object.keys(roles).indexOf(name)].focus();
    });
    b.setAttribute('aria-pressed',i>=0);$('people').append(b);
  }
  members.forEach((name,i)=>{
    $('next').add(new Option(name,name));$('count').add(new Option(i+1,i+1));
    const b=button((i?'':'主持 · ')+name+' ▶',()=>replay([{speaker:name,text:"Hi, I'm "+name+". It's good to meet you."}]));
    b.title='試聽 '+name;b.dataset.name=name;$('stage').append(b);
  });
  $('count').value=Math.min(count,members.length);
  controls();
}
function preset(){
  const [,type,scene,names]=presets[$('preset').selectedIndex];
  $('scene').value=scene;members=names.split(' ');
  $('profile').hidden=type!=='interview';
  if(type!=='interview') clearDocuments();
  panel(type==='interview'?1:2);
  status(type==='interview'?'可匯入履歷和 JD，或直接開場。':'已選擇情境，可調整目標與參與者。');
}
$('preset').onchange=preset;
function draw(){
  $('log').replaceChildren();
  for(const line of lines){
    const box=document.createElement('div'),en=document.createElement('span');
    en.lang='en';en.textContent=line.text;
    if(line.speaker==='You'){box.className='mine';box.append('你');}
    else box.append(button(line.speaker+' ▶',()=>replay([line])));
    box.append(document.createElement('br'),en);$('log').append(box);
  }
  $('log').scrollTop=$('log').scrollHeight;
  $('feedback').textContent=report;$('result').hidden=!report;
  controls();
}
function clearDocuments(){
  for(const id of ['resume','jd','cvFile','jdFile'])$(id).value='';
}
function session(){
  return {mode:mode(),scene:$('scene').value.trim(),members,model:$('model').value,
    history:lines.slice(-100).map(({speaker,text})=>({speaker,text})),
    ...(mode()==='interview'?{resume:$('resume').value,jd:$('jd').value}:{})};
}
function list(){
  $('saved').replaceChildren(new Option('新練習',''));
  for(const id of Object.keys(localStorage).filter(k=>k.startsWith(key))){
    try{$('saved').add(new Option(JSON.parse(localStorage[id]).title,id));}catch{}
  }
  $('saved').value=saved;
}
function load(id){
  stop();closeMic();clearDocuments();
  $('answer').value='';$('title').value='';$('preset').value='0';
  lines=[];round=0;report='';saved=id;
  if(id){
    const item=JSON.parse(localStorage.getItem(id));
    $('preset').value=item.preset;
    for(const k of ['scene','title','resume','jd']) $(k).value=item[k]||'';
    members=item.members;lines=item.lines;report=item.report;round=lines.at(-1)?.round||0;
    $('profile').hidden=mode()!=='interview';panel(item.count);
  }else preset();
  draw();status(id?'已載入，可直接接續練習。':'已開新練習。');
  try{list();}catch{status('瀏覽器不允許本機儲存，可繼續臨時練習。');}
}
$('save').onclick=()=>{
  if(members.length<2)return status('請至少選兩位。');
  const title=$('title').value.trim()||presets[$('preset').selectedIndex][0]+' '+new Date().toLocaleString();
  const id=saved||key+crypto.randomUUID();
  try{
    const {history,model,...data}=session();
    localStorage.setItem(id,JSON.stringify({...data,title,preset:$('preset').value,count:+$('count').value,lines,report}));
    saved=id;$('title').value=title;list();controls();status('已儲存。續練後請再按儲存以更新進度。');
  }catch{status('無法儲存，請檢查瀏覽器儲存空間。');}
};
$('reset').onclick=()=>{if(confirm('開始新練習？未儲存的內容會清除。'))load('');};
$('saved').onchange=()=>{
  if(confirm('切換練習？未儲存的內容會清除。'))load($('saved').value);
  else $('saved').value=saved;
};
$('remove').onclick=()=>{
  if(saved&&confirm('刪除本場練習、文件及報告？')){localStorage.removeItem(saved);load('');}
};
function active(name){
  for(const b of $('stage').children)b.classList.toggle('active',b.dataset.name===name);
}
function stop(){
  busy?.abort();busy=null;active('');discard();controls();status('已停止，可以回答。');
}
async function run(fn){
  stop();
  const controller=busy=new AbortController();controls();
  try{await fn(controller.signal);}
  catch(e){if(!controller.signal.aborted)status(e.message);}
  finally{if(busy===controller){busy=null;active('');controls();}}
}
for(const [input,target] of [['cvFile','resume'],['jdFile','jd']]){
  $(input).onchange=()=>{
    const file=$(input).files[0];$(input).value='';
    if(!file)return;
    if(file.size>3000000)return status('檔案請小於 3 MB。');
    run(async signal=>{
      status('正在本機擷取文件…');
      const kind=file.name.split('.').pop().toLowerCase();
      const value=await request('room/document?kind='+encodeURIComponent(kind),file,signal,true);
      $(target).value=value.text;status(value.truncated?'已截取前 24,000 字元，請確認重點。':'已匯入，請確認文字。');
    });
  };
}
async function refresh(){
  try{
    const info=await request('room'),previous=$('model').value;
    roles=info.roles;
    $('model').replaceChildren(...info.models.map(m=>new Option(m,m)));
    if(info.models.includes(previous))$('model').value=previous;
    else if(info.models.includes('qwen/qwen3.5-9b'))$('model').value='qwen/qwen3.5-9b';
    if(!members.length){preset();try{list();}catch{status('瀏覽器不允許本機儲存，可繼續臨時練習。');return;}}
    status(info.models.length?'已連接本機模型。點選成員可試聽。':'請啟動 LM Studio 本機伺服器並載入模型，再重新整理模型。');
  }catch(e){status(e.message);}
}
$('refresh').onclick=refresh;
async function play(line,signal){
  active(line.speaker);status(line.speaker+' 正在發言…');
  const blob=await request('room/speak',line,signal);
  const url=URL.createObjectURL(blob);
  try{
    audio.src=url;
    await new Promise((resolve,reject)=>{
      const cancel=()=>{audio.pause();reject(signal.reason);};
      const clear=()=>signal.removeEventListener('abort',cancel);
      signal.addEventListener('abort',cancel,{once:true});
      audio.onended=()=>{clear();resolve();};
      audio.onerror=()=>{clear();reject(Error('播放失敗，請點名字重播。'));};
      audio.play().catch(e=>{clear();reject(e);});
    });
  }finally{URL.revokeObjectURL(url);}
}
function replay(items){
  ambience.beforePlay();
  run(async signal=>{
    for(const line of items)await play(line,signal);
    status('播放完畢。');
  });
}
$('replay').onclick=()=>{
  const all=lines.filter(l=>l.speaker!=='You');
  replay(all.filter(l=>l.round===all.at(-1).round));
};
function ready(){
  if(members.length<2){status('請至少選兩位成員。');return false;}
  if(!$('scene').value.trim()){status('請輸入練習目標。');return false;}
  if(!$('model').value){status('請載入本機模型並重新整理清單。');return false;}
  return true;
}
function respond(answer=''){
  if(!ready())return;
  if($('sound').checked)ambience.beforePlay();
  const previous=lines.findLast(l=>l.speaker!=='You');
  const named=answer.match(new RegExp('\\b('+members.join('|')+')\\b','i'))?.[0];
  const target=$('next').value||members.find(m=>m.toLowerCase()===named?.toLowerCase());
  const first=target?members.indexOf(target):members.indexOf(previous?.speaker)+1;
  const group=Array.from({length:+$('count').value},(_,i)=>members[(first+i)%members.length]);
  $('next').value='';round++;report='';
  if(answer){
    lines.push({speaker:'You',text:answer,round});
    $('answer').value='';
  }
  run(async signal=>{
    draw();
    let failed=false;
    const ask=speaker=>request('room/turn',{...session(),speaker},signal);
    let pending=ask(group[0]);
    for(const [i,speaker] of group.entries()){
      active(speaker);status(speaker+' 正在思考…');
      const {text}=await pending;
      signal.throwIfAborted();
      const line={speaker,text,round};
      lines.push(line);draw();
      if(group[i+1]){
        pending=ask(group[i+1]);
        pending.catch(()=>{}); // May reject during audio, before the next await.
      }
      if($('sound').checked){
        try{await play(line,signal);}catch{signal.throwIfAborted();failed=true;}
      }
    }
    status(failed?'語音未完整播放，可點名字重播。':'輪到你了。');
  });
}
$('send').onclick=()=>{
  const answer=$('answer').value.trim();
  if(answer.length>2000)return status('請將回答縮短至 2000 字元。');
  if(answer)respond(answer);else status('請先輸入或說出你的回答。');
};
$('answer').onkeydown=e=>{if(e.ctrlKey&&e.key==='Enter')$('send').click();};
$('start').onclick=()=>respond();
$('stop').onclick=stop;
$('report').onclick=()=>{
  if(!ready())return;
  closeMic();
  run(async signal=>{
    status('正在整理練習報告，最多分析最近 100 則發言…');
    const result=await request('room/report',session(),signal);
    report=(result.used<lines.length?'依模型容量，僅分析最近 '+result.used+' 則發言。\n\n':'')+
      result.text.replace(/^#{1,6}\s+/gm,'').replace(/\*\*([^*]+)\*\*/g,'$1');
    draw();status('報告已完成。若要保留，請按儲存。');
    $('result').scrollIntoView({block:'nearest'});
  });
};

// Keep capturing while Whisper is working. Any new speech invalidates a pending send.
let carry=[];
let stream,ctx,node,recording=false,frames=[],pre=[],quiet=0,loud=0,version=0,micVersion=0,timer;
function discard(){
  clearTimeout(timer);timer=null;carry=[];version++;frames=[];pre=[];quiet=loud=0;recording=false;
}
function closeMic(){
  micVersion++;discard();
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  if(node){node.port.onmessage=null;node.disconnect();node=null;}
  ctx?.close();ctx=null;
  $('mic').setAttribute('aria-pressed','false');$('mic').textContent='開啟免按鍵';
  controls();
}
async function recognize(id,samples){
  const pcm=new Float32Array(samples.length*samples[0].length);
  samples.forEach((f,i)=>pcm.set(f,i*f.length));
  const offline=new OfflineAudioContext(1,Math.round(pcm.length*16000/ctx.sampleRate),16000);
  const source=offline.createBufferSource();
  source.buffer=offline.createBuffer(1,pcm.length,ctx.sampleRate);
  source.buffer.copyToChannel(pcm,0);source.connect(offline.destination);source.start();
  const buffer=await offline.startRendering();
  if(id!==version)return;
  const {text}=await request('listen',buffer.getChannelData(0).buffer,undefined,true);
  if(id!==version)return;
  carry=[];
  const answer=($('answer').value+' '+text).trim();
  $('answer').value=answer;
  const delay=turnPolicy.delay(turnPolicy.classify(answer),'adaptive');
  if(!Number.isFinite(delay)||answer.length>2000){
    controls();status(answer.length>2000?'請將回答縮短至 2000 字元。':'我會等你說完，也可以按送出回答。');
    return;
  }
  status('等你接著說…');
  timer=setTimeout(()=>{if(id===version)respond(answer);},Math.max(300,delay-650));controls();
}
function frame({data}){
  let energy=0;for(const x of data)energy+=x*x;
  const voice=energy/data.length>.00045;
  if(!recording){
    pre.push(data);if(pre.length>14)pre.shift();
    loud=voice?loud+1:0;
    if(loud<5)return;
    const start=carry.concat(pre);
    stop();recording=true;frames=start;controls();status('正在聽…');return;
  }
  frames.push(data);quiet=voice?0:quiet+1;
  if(quiet>=35||frames.length>=2000){
    const samples=frames;discard();carry=samples.length<1900?samples:[];controls();status('正在辨識英文…');
    const id=version;
    recognize(id,samples).catch(e=>{if(id===version){carry=[];status(e.message);}});
  }
}
$('mic').onclick=async()=>{
  if(stream){closeMic();status('已關閉麥克風。');return;}
  if(!ready())return;
  const id=++micVersion;
  try{
    const source=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    if(id!==micVersion){source.getTracks().forEach(t=>t.stop());return;}
    stream=source;ctx=new AudioContext();
    await ctx.audioWorklet.addModule('mic-worklet.js');
    if(id!==micVersion)return;
    node=new AudioWorkletNode(ctx,'mic-frames');node.port.onmessage=frame;
    ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination);
    $('mic').setAttribute('aria-pressed','true');$('mic').textContent='關閉免按鍵';
    status('麥克風已開啟，可直接說英文。');
  }catch(e){if(id===micVersion){closeMic();status('麥克風無法啟用，請檢查權限。');}}
};
$('answer').oninput=()=>{discard();controls();};
window.addEventListener('pagehide',()=>{stop();closeMic();});
controls();refresh();
