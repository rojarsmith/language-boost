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
let roles={},accents={},members=[],lines=[],report='',saved='',busy=null,round=0;
const regions={us:'美國',ca:'加拿大',uk:'英國',au:'澳洲',in:'印度',jp:'日本',sg:'新加坡',de:'德國',fr:'法國',ie:'愛爾蘭',north:'英格蘭北部'};
const feelings={warm:'溫和',happy:'愉快',concern:'關切',firm:'堅定',role:'自然'};
const status=msg=>$('status').textContent=msg;
const styleNotes={
  neutral:'依照情境及面試官職責接續提問。',
  us:'先說成果，再用 STAR 說明你的決定與量測基準。',
  jp:'說明如何取得共識、確認品質與回報風險。',
  eu:'說明工程取捨、資料隱私和不同團隊的意見。',
  sg:'在多個市場間分配時程、確定優先順序與交接方式。',
  uk:'用具體事例回應職能要求，再反思可以改善的地方。',
  de:'釐清需求與驗收標準，說明故障如何重現、修正及驗證。'
};
function updateStyle(){
  $('styleNote').textContent=styleNotes[$('stylePreset').value];
}
$('stylePreset').onchange=updateStyle;updateStyle();
const mode=()=>presets[$('preset').selectedIndex][1];
const button=(text,click)=>{
  const b=document.createElement('button');
  b.textContent=text;b.onclick=click;return b;
};
presets.forEach(([label],i)=>$('preset').add(new Option(label,i)));
async function request(path,data,signal,raw=false,onFirst=null){
  const headers={'X-Peakline':'studio','Content-Type':raw?'application/octet-stream':'application/json'};
  if(onFirst)headers.Accept='application/x-ndjson';
  if(path==='listen') headers['X-Peakline-Mode']='live';
  const response=await fetch('/studio/'+path,data===undefined?{signal}:
    {method:'POST',headers,body:raw?data:JSON.stringify(data),signal});
  if(!response.ok){
    const reason=await response.json().catch(()=>({}));
    throw Error(typeof reason.detail==='string'?reason.detail:'本機服務無法完成請求，請檢查輸入或重新整理。');
  }
  if(onFirst&&response.headers.get('content-type')?.includes('application/x-ndjson')){
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
    let pending='';
    while(true){
      const {done,value}=await reader.read();signal.throwIfAborted();
      if(done)break;
      pending+=value;
      const packets=pending.split('\n');pending=packets.pop();
      for(const packet of packets){
        if(!packet.trim())continue;
        const item=JSON.parse(packet);
        if(item.first)onFirst(item);
        if(item.text)return item;
      }
    }
    throw Error('未收到完整發言，請重試。');
  }
  const value=await (path==='room/speak'?response.blob():response.json());
  signal?.throwIfAborted();
  return value;
}
function controls(){
  $('setup').disabled=!!busy||!!lines.length||!members.length;
  $('locked').hidden=!lines.length;
  $('stop').disabled=!busy&&!recording&&!carry.length&&!timer&&!cueJob&&!cueTimer;
  $('start').textContent=lines.length?'請下一輪發言':'請主持人開場';
  $('start').disabled=$('send').disabled=$('mic').disabled=!members.length;
  $('report').disabled=!lines.some(l=>l.speaker==='You')||!!busy;
  $('replay').disabled=!lines.some(l=>l.speaker!=='You');
  $('save').disabled=!!busy||!members.length;
  $('model').disabled=$('refresh').disabled=!!busy;
  $('flow').disabled=$('engine').disabled=!!busy;
  $('warm').disabled=!!busy||!members.length||$('engine').value==='cpu';
  $('remove').disabled=!saved;
  $('preset').disabled=!!lines.length;
  $('probe').disabled=!!busy;
  $('auto').disabled=!!busy;
  $('reviewTakes').hidden=mode()!=='interview';
  career.lock();
  interview.render();
  prep.update();
  $('stylePreset').disabled=$('expressive').disabled=!!busy;
  circle.update();
  life.update();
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
    const b=button((i?'':'主持 · ')+name+' · '+(regions[accents[name]]||'英語')+' ▶',()=>replay([preview(name)]));
    b.title='試聽 '+name;b.dataset.name=name;$('stage').append(b);
  });
  $('count').value=Math.min(count,members.length);
  controls();
}
function preset(){
  const [,type,scene,names]=presets[$('preset').selectedIndex];
  $('scene').value=scene;members=names.split(' ');
  $('profile').hidden=type!=='interview';
  if(type!=='interview'){clearDocuments();career.restore();takes.reset();prep.restore();}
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
    else box.append(button(line.speaker+' ▶',()=>replay([line])), ' '+(feelings[line.mood]||'自然'));
    box.append(document.createElement('br'),en);$('log').append(box);
    if(line.refs?.length)box.append(career.citations(line.refs));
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
    expressive:$('expressive').checked,style:mode()==='interview'?$('stylePreset').value:'neutral',
    history:lines.slice(-100).map(({speaker,text})=>({speaker,text})),
    ...(mode()==='interview'?{...prep.options(),resume:$('resume').value,jd:$('jd').value,prior:interview.prior(),sources:career.selectedIds()}:{})};
}
function list(){
  $('saved').replaceChildren(new Option('新練習',''));
  for(const id of Object.keys(localStorage).filter(k=>k.startsWith(key))){
    try{
      const item=JSON.parse(localStorage[id]),due=interview.due(item.course,item.dueAudio);
      $('saved').add(new Option(item.title+(due?' · 今日特訓 '+due+' 項':''),id));
    }catch{}
  }
  $('saved').value=saved;
}
function load(id){
  circle.leave();
  life.leave();
  stop();closeMic();clearDocuments();
  takes.reset();career.restore();
  resetTiming();
  $('answer').value='';$('title').value='';$('preset').value='0';
  lines=[];round=0;report='';saved=id;
  interview.restore(null);
  prep.restore();resetPace();
  $('stylePreset').value='neutral';$('expressive').checked=true;updateStyle();
  if(id){
    const item=JSON.parse(localStorage.getItem(id));
    $('stylePreset').value=item.style||'neutral';$('expressive').checked=item.expressive!==false;updateStyle();
    interview.restore(item.course);
    career.restore(item.sources);
    takes.reset(item.bestAnswers);
    if(item.audio)takes.restore(id);
    $('preset').value=item.preset;
    for(const k of ['scene','title','resume','jd']) $(k).value=item[k]||'';
    members=item.members;lines=item.lines;report=item.report;round=lines.at(-1)?.round||0;
    $('profile').hidden=mode()!=='interview';panel(item.count);
    prep.restore(item.preparation);
    if(item.circleSession&&mode()!=='interview')circle.enter(item.circleSession);
  }else preset();
  draw();status(id?'已載入，可直接接續練習。':'已開新練習。');
  try{list();}catch{status('瀏覽器不允許本機儲存，可繼續臨時練習。');}
}
$('save').onclick=async()=>{
  if(members.length<2)return status('請至少選兩位。');
  const title=$('title').value.trim()||presets[$('preset').selectedIndex][0]+' '+new Date().toLocaleString();
  const id=saved||key+crypto.randomUUID();
  try{
    const {history,model,...data}=session();
    const audio=takes.count();
    const dueAudio=takes.due();
    const snapshot=JSON.stringify({...data,circleSession:circle.checkpoint(),audio,dueAudio,bestAnswers:takes.best(),course:interview.state,preparation:prep.save(),title,preset:$('preset').value,count:+$('count').value,lines,report},
      (k,v)=>k==='refs'?undefined:v);
    if(audio||saved&&JSON.parse(localStorage.getItem(saved)||'{}').audio)await takes.save(id);
    localStorage.setItem(id,snapshot);
    saved=id;$('title').value=title;list();controls();status('已儲存。續練後請再按儲存以更新進度。');
  }catch{status('無法儲存，請檢查瀏覽器儲存空間。');}
};
$('reset').onclick=()=>{if(confirm('開始新練習？未儲存的內容會清除。'))load('');};
$('saved').onchange=()=>{
  if(confirm('切換練習？未儲存的內容會清除。'))load($('saved').value);
  else $('saved').value=saved;
};
$('remove').onclick=async()=>{
  if(saved&&confirm('刪除本場練習、履歷、錄音及報告？獨立的知識庫不受影響。')){
    const id=saved;
    if(JSON.parse(localStorage.getItem(id)||'{}').audio){
      try{await takes.remove(id);}catch{return status('錄音刪除失敗，練習仍保留。');}
    }
    localStorage.removeItem(id);if(saved===id)load('');
  }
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
  catch(e){if(!controller.signal.aborted){controller.abort();status(e.message);}}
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
      career.clear();
    });
  };
}
async function refresh(){
  try{
    const info=await request('room'),previous=$('model').value;
    roles=info.roles;accents=info.accents||{};
    $('model').replaceChildren(...info.models.map(m=>new Option(m,m)));
    if(info.models.length&&info.models.every(m=>m.startsWith('llama.cpp/')||m.startsWith('ollama/'))){
      $('model').prepend(new Option('請選擇信任的本機模型',''));
      $('model').value='';
    }
    if(info.models.includes(previous))$('model').value=previous;
    else if(info.models.includes('qwen/qwen3.5-9b'))$('model').value='qwen/qwen3.5-9b';
    if(!members.length){preset();try{list();}catch{status('瀏覽器不允許本機儲存，可繼續臨時練習。');return;}}
    status(!info.models.length?'請啟動 LM Studio、llama-server 或 Ollama 並載入模型，再重新整理模型。':
      $('model').value?'已連接本機模型。點選成員可試聽。':'請先確認並選擇信任的本機模型。');
  }catch(e){status(e.message);}
}
let autoWarmed=false;
let manualModel=false;
$('model').addEventListener('change',()=>{manualModel=true;life.ready();});
async function manage(){
  $('gpu').textContent='檢查本機服務…';
  try{
    const result=await request('room/auto',{});
    if(!result.models.every(name=>[...$('model').options].some(o=>o.value===name)))await refresh();
    const alias='llama.cpp/peakline-9b';
    if(result.managed&&result.models.includes(alias)&&[...$('model').options].some(o=>o.value===alias)&&!manualModel&&!busy)$('model').value=alias;
    const free=result.gpu.free;
    $('gpu').textContent=(result.managed?'專用推論 · GPU '+result.layers+' 層':'沿用現有服務')+
      (free!=null?' · 可用 '+free+' MiB':'')+(result.gpu.temperature!=null?' · '+result.gpu.temperature+' °C':'')+(result.models.length>1?' · 已有多個模型，建議避免重複載入':'');
    if(!autoWarmed&&!busy&&members.length){
      autoWarmed=true;
      const asr=await request('room/warm-asr',{});
      if(!busy&&free>=5200&&$('engine').value==='auto'){
        const job=await prepare(preview(members[0]),new AbortController().signal);
        if(job)while(!(await job.reader.read()).done){}
      }else if(!busy)await request('room/speak',preview(members[0]));
      $('gpu').textContent+=' · 已預熱辨識 '+(asr.device||'');
    }
  }catch(e){$('gpu').textContent=e.message;}
}
$('auto').onclick=manage;
$('refresh').onclick=refresh;
const results=new Map();
$('probe').onclick=()=>{
  if(!$('model').value)return status('請先選擇模型。');
  closeMic();
  run(async signal=>{
    status('本機模型測速中…');
    const {model,median}=await request('room/probe',{name:$('model').value},signal);
    results.set(model,median);
    const sorted=[...results].sort((a,b)=>a[1][0]-b[1][0]);
    $('benchmarks').replaceChildren(...sorted.map(([name,[first,total,size]],i)=>{
      const p=document.createElement('p');
      p.textContent=(!i&&sorted.length>1?'首段最快 · ':'')+name+' · 首段 '+first+' ms · 完整 '+total+' ms · 約 '+size+' 字元';
      return p;
    }));
    status('已完成測速。');
  });
};
let output,originTime=0,spokenDuration=0,silenceStart=0;
let lastAudio=0,waitTime;
function resetTiming(){
  lastAudio=originTime=spokenDuration=0;waitTime=undefined;$('latency').textContent='';
}
function heard(){
  if(originTime){
    const ms=Math.round(performance.now()-originTime);
    $('latency').textContent='最後語音至開始播放約 '+ms+' ms';
    measure(timings,ms,'distribution','接話','輪');
    originTime=0;
  }
}
audio.addEventListener('playing',heard);
function unlock(){
  ambience.beforePlay();
  if($('engine').value==='auto'){
    output??=new AudioContext();
    output.resume().catch(()=>{});
  }
}
const preview=speaker=>({speaker,text:"Hi, I'm "+speaker+". It's good to meet you."});
function prepare(line,signal){
  if($('engine').value==='cpu')return null;
  const start=performance.now();
  return fetch('/studio/room/stream',{method:'POST',headers:{'Content-Type':'application/json','X-Peakline':'studio'},
    body:JSON.stringify(line),signal}).then(async response=>{
      if(!response.ok)return null;
      const reader=response.body.getReader(),first=await reader.read();
      if(first.done)return null;
      return {reader,first,latency:Math.round(performance.now()-start)};
    }).catch(()=>null);
}
$('engine').onchange=controls;
$('warm').onclick=()=>run(async signal=>{
  await request('room/warm-asr',{},signal);
  for(const name of members){
    status('預熱 '+name+'…');
    const job=await prepare(preview(name),signal);
    if(!job){
      await request('room/speak',preview(name),signal);
      status('辨識與 CPU 語音已預熱，顯存不足時會以 Kokoro 回覆。');return;
    }
    while(!(await job.reader.read()).done)signal.throwIfAborted();
    signal.throwIfAborted();
  }
  status('已預熱本場聲線，可開始對話。');
});
async function streamAudio(job,signal,rate=1){
  if(!job)return false;
  const reader=job.reader,sources=new Set();
  let next=0,odd,finish;
  const ended=new Promise(resolve=>{finish=resolve;});
  const halt=()=>{for(const s of sources)s.stop();finish();};
  signal.addEventListener('abort',halt,{once:true});
  const sink=ambience.start(output);
  try{
    while(true){
      const {done,value}=job.first||await reader.read();
      job.first=null;
      signal.throwIfAborted();
      if(done)break;
      const bytes=new Uint8Array(value.length+(odd===undefined?0:1));
      if(odd!==undefined)bytes[0]=odd;
      bytes.set(value,bytes.length-value.length);
      odd=bytes.length%2?bytes.at(-1):undefined;
      const pcm=new Int16Array(bytes.buffer,0,bytes.length>>1);
      if(!pcm.length)continue;
      const buf=output.createBuffer(1,pcm.length,24000),data=buf.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=pcm[i]/32768;
      const s=output.createBufferSource();s.buffer=buf;s.connect(sink);
      s.onended=()=>sources.delete(s);sources.add(s);
      if(!next){
        $('perf').textContent='Qwen3-TTS · 合成請求至首段音訊 '+job.latency+' ms';
        measure(synthesis,job.latency,'synthesisStats','合成含排隊','段');
      }
      s.playbackRate.value=rate;
      next=Math.max(next,output.currentTime+.025);s.start(next);heard();next+=buf.duration/rate;
    }
    if(sources.size){
      const last=[...sources].at(-1);
      last.onended=finish;
      await ended;
    }
    signal.throwIfAborted();
    return !!next;
  }catch(e){halt();if(next||signal.aborted)throw e;return false;}
  finally{signal.removeEventListener('abort',halt);ambience.stop();}
}
async function play(line,signal,prepared){
  active(line.speaker);status(line.speaker+' 正在發言…');
  const job=await (prepared||prepare(line,signal));
  signal.throwIfAborted();
  const rate=life.rate(line);
  if(await streamAudio(job,signal,rate))return;
  $('perf').textContent=$('engine').value==='cpu'?'Kokoro · CPU':'Qwen3-TTS 暫時無法使用，已改用 Kokoro · CPU';
  const blob=await request('room/speak',line,signal);
  const url=URL.createObjectURL(blob);
  try{
    audio.src=url;
    audio.playbackRate=rate;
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
  unlock();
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
function specialist(text){
  const topics=[
    [/\b(board|voltage|oscilloscope|hardware)\b/i,['Grace','Rachel']],
    [/\b(firmware|spi|uart|interrupts?|embedded|driver)\b/i,['Chloe','Rachel']],
    [/\b(regression|test cases?|reproduce|qa)\b/i,['Mia','Zoe']],
    [/\b(architecture|scalability|latency|database)\b/i,['Nora','Rachel']],
    [/\b(code|refactor|function|api|software)\b/i,['Lily','Rachel']],
    [/\b(deadline|schedule|deliverables?)\b/i,['Ella','Victoria']],
    [/\b(conflict|teamwork|disagreement)\b/i,['Olivia','Victoria']],
    [/\b(salary|recruitment|motivation)\b/i,['Sophie','Olivia']]
  ];
  for(const [pattern,names] of topics){
    const name=names.find(n=>members.includes(n));
    if(name&&pattern.test(text))return name;
  }
}
const timings=[],synthesis=[];
function measure(samples,ms,id,label,unit){
  samples.push(ms);
  if(samples.length>50)samples.shift();
  const sorted=[...samples].sort((a,b)=>a-b),at=p=>sorted[Math.ceil(sorted.length*p)-1];
  $(id).textContent=label+'最近 '+sorted.length+' '+unit+' · P50 '+at(.5)+' ms · P95 '+at(.95)+' ms';
}
let forecast=null;
function cancelForecast(){
  forecast?.controller.abort();forecast=null;
}
function rotation(answer){
  const previous=lines.findLast(l=>l.speaker!=='You');
  const named=answer.match(new RegExp('\\b('+members.join('|')+')\\b','i'))?.[0];
  const target=$('next').value||members.find(m=>m.toLowerCase()===named?.toLowerCase());
  const level=mode()==='interview'?prep.options().pressure:0;
  const natural=level>=4||$('flow').value==='natural';
  const expert=natural&&answer&&(!interview.state||interview.state.stage===4&&!interview.state.drill)?specialist(answer):null;
  const first=target||expert?members.indexOf(target||expert):members.indexOf(previous?.speaker)+1;
  const limit=level>=4?Math.min(members.length,level-2):+$('count').value;
  const group=Array.from({length:natural?members.length:limit},(_,i)=>members[(first+i)%members.length]);
  return {natural,limit,group,level};
}
function predict(answer){
  if(!members.length||!$('model').value||!$('scene').value.trim())return;
  cancelForecast();
  const {natural,limit,group}=rotation(answer),speaker=group[0],base=session();
  base.history=[...base.history,{speaker:'You',text:answer}].slice(-100);
  const payload={...base,speaker,natural,remaining:limit>1?group.slice(1):[]};
  payload.relationship=life.relationship(speaker,answer);
  const controller=new AbortController(),signal=controller.signal;
  const job=forecast={controller,key:JSON.stringify(payload),started:performance.now()};
  const stage=part=>{
    if(signal.aborted||job.part)return;
    job.firstAt=performance.now();job.part=part;
    if($('sound').checked&&$('engine').value!=='cpu'){
      job.audio=prepare({speaker,text:part.first,mood:part.mood},signal);
    }
    job.deliver?.(part,job.audio);
  };
  job.reply=request('room/turn',payload,signal,false,stage).then(reply=>{
    if(!job.part)stage({first:reply.text,mood:reply.mood});
    return reply;
  });
  job.reply.catch(()=>{if(forecast===job)cancelForecast();});
}
function respond(answer='',fromMic=false){
  if(!ready())return;
  takes.release();
  originTime=fromMic?silenceStart:0;
  if($('sound').checked)unlock();
  const {natural,limit,group,level}=rotation(answer);
  const early=fromMic?forecast:null;
  if(early)forecast=null;
  $('next').value='';round++;report='';
  if(answer){
    pauseAt=0;
    prep.answered();
    takes.commit(lines.findLast(l=>l.speaker!=='You')?.text||'',answer);
    lines.push({speaker:'You',text:answer,round,date:circle.day(),duration:spokenDuration||undefined,wait:waitTime});
    waitTime=undefined;lastAudio=0;
    spokenDuration=0;
    $('answer').value='';
  }
  run(async signal=>{
    draw();
    let failed=false;
    const ask=async i=>{
      const speaker=group[i],payload={...session(),speaker,natural,remaining:i+1>=limit?[]:group.slice(i+1)};
      payload.relationship=life.relationship(speaker,answer);
      const cached=!i&&early&&early.key===JSON.stringify(payload)&&$('ahead').checked;
      if(!i&&early&&!cached)early.controller.abort();
      const started=cached?early.started:performance.now();
      let firstAt=0;
      let prefix='',playing;
      const deliver=(part,prepared)=>{
        firstAt ||= cached?early.firstAt:performance.now();
        if(i||prefix||!$('sound').checked||$('engine').value==='cpu')return;
        prefix=part.first;
        playing=play({speaker,text:prefix,mood:part.mood},signal,prepared).then(()=>true,()=>false);
      };
      if(cached){
        signal.addEventListener('abort',()=>early.controller.abort(),{once:true});
        early.deliver=deliver;
        if(early.part)deliver(early.part,early.audio);
      }
      const reply=await (cached?early.reply:request('room/turn',payload,signal,false,deliver));
      if(!i&&fromMic)$('pace').textContent+=' · 首段回覆 '+Math.round((firstAt||performance.now())-started)+' ms';
      const line={speaker,text:reply.text,mood:reply.mood||'role',round,refs:reply.refs};
      const rest=prefix&&line.text.startsWith(prefix)?line.text.slice(prefix.length).trim():line.text;
      return {line,next:reply.next,playing,rest,prepared:$('sound').checked&&rest?prepare({...line,text:rest},signal):null};
    };
    let pending=ask(0);
    for(const [i,speaker] of group.entries()){
      active(speaker);status(speaker+' 正在思考…');
      const {line,next,prepared,playing,rest}=await pending;
      signal.throwIfAborted();
      lines.push(line);draw();
      if(natural){
        if((next==='You'&&level<4)||i>=2||i+1>=limit)group.length=i+1;
        else if(group.indexOf(next)>i)group.splice(i+1,0,...group.splice(group.indexOf(next),1));
      }
      if(group[i+1]){
        pending=ask(i+1);
        pending.catch(()=>{}); // May reject during audio, before the next await.
      }
      if($('sound').checked){
        try{
          if(playing&&!await playing)failed=true;
          signal.throwIfAborted();
          if(rest){
            if(playing&&$('expressive').checked)await breath(line.mood==='concern'?240:115,signal);
            await play({...line,text:rest},signal,prepared);
          }
          if(group[i+1]&&$('expressive').checked)await breath(line.mood==='firm'?125:210,signal);
        }catch{signal.throwIfAborted();failed=true;}
      }
    }
    lastAudio=!failed&&stream&&$('sound').checked?performance.now():0;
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
    if(interview.state){
      status('依本輪回答評估能力與安排複習…');
      const result=await request('room/assess',{...session(),stage:interview.state.stage,target:interview.state.drill||''},signal);
      if(prep.options().pressure>=3)result.checks=await prep.audit(signal);
      signal.throwIfAborted();
      interview.record(result);
      return;
    }
    status('正在整理練習報告，最多分析最近 100 則發言…');
    const result=await request('room/report',session(),signal);
    if(mode()==='interview'&&prep.options().pressure>=3)await prep.audit(signal);
    signal.throwIfAborted();
    report=(result.used<lines.length?'依模型容量，僅分析最近 '+result.used+' 則發言。\n\n':'')+
      result.text.replace(/^#{1,6}\s+/gm,'').replace(/\*\*([^*]+)\*\*/g,'$1');
    draw();status('報告已完成。若要保留，請按儲存。');
    $('result').scrollIntoView({block:'nearest'});
  });
};

// Keep capturing while Whisper is working. Any new speech invalidates a pending send.
let carry=[];
function breath(ms,signal){
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
    const cancel=()=>{clearTimeout(id);reject(signal.reason);};
    const id=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},ms);
    signal.addEventListener('abort',cancel,{once:true});
  });
}
let cueTimer,cueJob,lastCue=-Infinity,cueIndex=0;
function silenceCue(){
  clearTimeout(cueTimer);cueTimer=null;
  if(cueJob){cueJob.abort();cueJob=null;active('');}
}
function acknowledge(id){
  if(!$('backchannel').checked||!$('sound').checked||held||!stream||performance.now()-lastCue<14000)return;
  cueTimer=setTimeout(async()=>{
    cueTimer=null;
    if(id!==version||busy||recording||loud||held||!stream||performance.now()-lastCue<14000)return;
    const speaker=lines.findLast(l=>l.speaker!=='You')?.speaker||members[0];
    const text=['Mm-hmm.','I see.','Mm.'][cueIndex++%3];
    const job=cueJob=new AbortController();
    lastCue=performance.now();
    try{
      unlock();
      await play({speaker,text,mood:'warm'},job.signal);
    }catch{}finally{
      if(cueJob===job){cueJob=null;active('');controls();status('我會等你繼續說。');}
    }
  },1250);
}
$('backchannel').onchange=$('sound').onchange=silenceCue;
let held=false,extraPause=0,pauseAt=0,asrJob=null;
function resetPace(){
  held=false;extraPause=0;pauseAt=0;
  $('hold').setAttribute('aria-pressed','false');$('hold').textContent='我還在想';$('pace').textContent='';
}
$('hold').onclick=()=>{
  silenceCue();
  cancelForecast();
  held=!held;
  clearTimeout(timer);timer=null;
  $('hold').setAttribute('aria-pressed',String(held));
  $('hold').textContent=held?'恢復自動接話':'我還在想';
  $('pace').textContent=held?'暫停自動送出，仍可繼續說或手動送出。':'請繼續說或手動送出。';
  if(held&&busy)stop();
};
function learnPause(){
  if(!pauseAt)return;
  const gap=performance.now()-pauseAt;
  if(gap>280&&gap<4800)extraPause=Math.min(1250,.65*extraPause+.35*Math.max(0,gap-380));
  pauseAt=0;
}
let stream,ctx,node,recording=false,frames=[],pre=[],quiet=0,loud=0,version=0,micVersion=0,timer;
function discard(){
  cancelEarlyASR();
  silenceCue();
  cancelForecast();partialJob?.abort();partialJob=null;$('partial').textContent='';
  asrJob?.abort();asrJob=null;
  clearTimeout(timer);timer=null;carry=[];version++;frames=[];pre=[];quiet=loud=0;recording=false;
}
function closeMic(){
  clearInterval(gpuTimer);$('gpuLive').textContent='';
  resetPace();
  micVersion++;discard();
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  if(node){node.port.onmessage=null;node.disconnect();node=null;}
  ctx?.close();ctx=null;
  $('mic').setAttribute('aria-pressed','false');$('mic').textContent='開啟免按鍵';
  controls();
}
let partialJob=null;
let gpuTimer;
async function monitorGpu(){
  const id=micVersion;
  if(!stream||document.hidden)return;
  try{
    const {gpu}=await request('runtime',{});
    if(id===micVersion&&gpu)$('gpuLive').textContent='GPU '+gpu.util+'% · 可用 '+gpu.free+' MiB'+
      (gpu.temperature==null?'':' · '+gpu.temperature+' °C');
  }catch{}
}
async function transcribe(samples,job){
  const pcm=new Float32Array(samples.length*samples[0].length);
  samples.forEach((f,i)=>pcm.set(f,i*f.length));
  const offline=new OfflineAudioContext(1,Math.round(pcm.length*16000/ctx.sampleRate),16000);
  const source=offline.createBufferSource();
  source.buffer=offline.createBuffer(1,pcm.length,ctx.sampleRate);
  source.buffer.copyToChannel(pcm,0);source.connect(offline.destination);source.start();
  const buffer=await offline.startRendering();
  job.signal.throwIfAborted();
  const {text}=await request('listen',buffer.getChannelData(0).buffer,job.signal,true);
  return {text,buffer};
}
async function recognize(id,samples,early){
  const job=asrJob=early?.job||new AbortController();
  const {text,buffer}=await (early?.result||transcribe(samples,job));
  if(id!==version)return;
  carry=[];
  takes.capture(text,buffer.getChannelData(0));
  spokenDuration+=Math.max(.1,samples.length*.02-tail*.02);
  const previous=$('answer').value.trim();
  const answer=turnPolicy.join((previous+' '+text).trim(),previous&&turnPolicy.classify(previous)==='unfinished'?[previous]:[]);
  $('answer').value=answer;
  const delay=turnPolicy.delay(turnPolicy.classify(answer),$('tempo').value,extraPause);
  const elapsed=performance.now()-silenceStart;
  $('pace').textContent='辨識耗時約 '+Math.round(early?.duration??Math.max(0,elapsed-tail*20))+' ms · '+(held||!Number.isFinite(delay)?'等待你說完':'停頓門檻 '+Math.round(delay)+' ms');
  if(held||!Number.isFinite(delay)||answer.length>2000){
    if(!Number.isFinite(delay)&&answer.length<=2000)acknowledge(id);
    controls();status(answer.length>2000?'請將回答縮短至 2000 字元。':'我會等你說完，也可以按送出回答。');
    return;
  }
  status('等你接著說…');
  if($('ahead').checked&&turnPolicy.classify(answer)==='complete')predict(answer);
  timer=setTimeout(()=>{
    if(id===version&&!held){pauseAt=0;extraPause*=.9;respond(answer,true);}
  },Math.max(60,delay-elapsed));controls();
}
const tail=8;
let earlyASR=null;
function cancelEarlyASR(){earlyASR?.job.abort();earlyASR=null;}
$('ahead').onchange=()=>{cancelEarlyASR();cancelForecast();partialJob?.abort();$('partial').textContent='';};
function frame({data}){
  let energy=0;for(const x of data)energy+=x*x;
  const voice=energy/data.length>.00045;
  if(!recording){
    pre.push(data);if(pre.length>14)pre.shift();
    loud=voice?loud+1:0;
    if(loud===2&&cueJob)silenceCue();
    const threshold=busy?3:4;
    if(loud<threshold)return;
    learnPause();
    if(lastAudio){waitTime=Math.max(0,performance.now()-lastAudio-threshold*20);lastAudio=0;}
    const start=carry.concat(pre);
    stop();recording=true;frames=start;controls();status('正在聽…');return;
  }
  frames.push(data);quiet=voice?0:quiet+1;
  if(voice)cancelEarlyASR();
  if(quiet===3&&frames.length>=24&&$('ahead').checked&&!partialJob){
    const job=new AbortController();
    const result=transcribe(frames.slice(),job);
    const started=performance.now(),pending=earlyASR={job,result};
    result.then(()=>{pending.duration=performance.now()-started;},()=>{});
    result.catch(()=>{if(earlyASR?.job===job)cancelEarlyASR();});
  }
  if(!quiet&&frames.length%160===0&&!partialJob&&$('ahead').checked){
    const job=partialJob=new AbortController();
    transcribe(frames.slice(-320),job).then(({text})=>{
      if(!job.signal.aborted)$('partial').textContent='… '+text;
    }).catch(()=>{}).finally(()=>{if(partialJob===job)partialJob=null;});
  }
  if(quiet>=tail||frames.length>=2000){
    silenceStart=performance.now()-quiet*20;
    pauseAt=silenceStart;
    const early=earlyASR;earlyASR=null;
    const samples=frames;discard();carry=samples.length<1900?samples:[];controls();status('正在辨識英文…');
    const id=version;
    recognize(id,samples,early).catch(e=>{if(id===version){carry=[];status(e.message);}});
  }
}
$('mic').onclick=async()=>{
  takes.release();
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
    clearInterval(gpuTimer);gpuTimer=setInterval(monitorGpu,30000);
    controls();
    ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination);
    $('mic').setAttribute('aria-pressed','true');$('mic').textContent='關閉免按鍵';
    status('麥克風已開啟，可直接說英文。');
  }catch(e){if(id===micVersion){closeMic();status('麥克風無法啟用，請檢查權限。');}}
};
$('answer').oninput=()=>{if(!$('answer').value.trim())takes.discard();resetTiming();discard();controls();};
window.addEventListener('pagehide',()=>{stop();closeMic();});
controls();
Promise.all([career.init(),refresh()]).then(()=>{
  try{
    const id=sessionStorage.getItem('peakline.training.open');
    sessionStorage.removeItem('peakline.training.open');
    if(location.hash==='#life'&&members.length&&!busy&&!lines.length)life.enter();
    else if(location.hash==='#circle'&&members.length&&!busy&&!lines.length)circle.enter();
    else if(id?.startsWith(key)&&localStorage.getItem(id)&&!busy&&!lines.length){
      load(id);
      if(JSON.parse(localStorage[id]).dueAudio?.length)$('reviewTakes').open=true;
      $('prep').scrollIntoView({block:'start'});
    }
  }catch{status('可從本機練習紀錄選擇職缺。');}
  manage().then(life.ready);
});
