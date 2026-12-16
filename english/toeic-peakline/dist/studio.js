'use strict';
const people = [
  {name:'Emily', title:'美語老師', voice:'af_heart', scenes:[
    ['談昨天的行程', 'Let’s practice the past tense. What did you do after work yesterday?'],
    ['電話改約', 'Imagine you need to reschedule a meeting. How would you ask me politely?']]},
  {name:'Jessica', title:'女朋友', voice:'af_bella', scenes:[
    ['下班後聊天', 'Hey, how was your day? What made you smile?'],
    ['週末出遊', 'We finally have a free weekend! Where should we go together?']]},
  {name:'Victoria', title:'女主管', voice:'bf_emma', scenes:[
    ['專案進度會議', 'We have five minutes before the client calls. What is the biggest risk to our deadline?'],
    ['協商人力', 'You asked for another engineer on your team. What would that help us deliver?']]}
];
const byId = id => document.getElementById(id);
let interview;
if(new URLSearchParams(location.search).has('interview')) {
  try {
    const item=JSON.parse(sessionStorage.getItem('peakline:interview'));
    if(typeof item?.text==='string' && item.text.trim() && item.text.length<=600) {
      interview=item;
      people[2].scenes.push(['電話面試 · 聽力選句',item.text]);
      const back=byId('listening-link');
      back.href='listening.html?'+new URLSearchParams({set:item.set,line:item.id});
      back.textContent='← 回到面試聽力原句';
    }
  } catch {}
}
const interviewing=()=>!!interview && person===people[2] && scene.selectedIndex===2 && scene.value!=='review';
const scene = byId('scene'), player = byId('player'), answer = byId('answer');
const log = byId('dialogue'), mic = byId('mic'), send = byId('send'), statusLine = byId('status');
let person, historyLines, recorder, timer, busy = false;
const voices = new Map();
const engine = byId('engine'), dialect = byId('dialect'), mood = byId('mood');
const tones = {role:'角色原聲',warm:'溫柔安慰',happy:'開心雀躍',concern:'擔心關切',firm:'嚴肅堅定'};
const remember = byId('remember');
const memoryKey = () => 'peakline:memory:v1:'+person.name;
let opener,openingTask;
const initiative=byId('initiative');
function readMemory() {
  if(interviewing()) return {enabled:false,notes:[],lines:[]};
  try {
    const data=JSON.parse(localStorage.getItem(memoryKey())||'{}');
    const notes=growth.trim((data.notes||data.lines?.map(t=>growth.note(t,''))||[])
      .filter(n=>typeof n.text==='string' && Object.hasOwn(growth.categories,n.kind)));
    return {enabled:data.enabled!==false,notes,lines:notes.map(n=>n.text)};
  } catch {return {enabled:false,notes:[],lines:[]}}
}
function showMemory() {
  byId('memory').hidden=interviewing();
  initiative.parentElement.hidden=interviewing();
  const {enabled,notes}=readMemory();
  remember.checked=enabled;
  byId('memory-title').textContent=person.name+' 的記憶 · '+notes.length;
  byId('memory-status').textContent=enabled?'本機記憶已開啟。':'記憶已暫停，不使用舊記憶或新增發言。';
  if(interviewing()) byId('memory-status').textContent='面試練習不讀寫角色記憶。若回答含私人資訊，可在對話下方關閉報告保存。';
  byId('notes').replaceChildren(...notes.reverse().map(n=>{
    const li=document.createElement('li'),remove=document.createElement('button');
    const edit=document.createElement('button'),kind=document.createElement('select');
    const change=next=>{
      const data=readMemory();
      data.notes=growth.trim(data.notes.flatMap(item=>item.text===n.text?(next?[next]:[]):item.text===next?.text?[]:[item]));
      saveMemory(data);
      restoreGreeting();
    };
    remove.textContent='刪除';
    remove.onclick=()=>change(null);
    edit.textContent='編輯';
    edit.onclick=()=>{
      const text=prompt('修正記憶（最多 300 字元）',n.text)?.trim();
      if(text && text!==n.text) change({...n,text:text.slice(0,300)});
    };
    kind.setAttribute('aria-label','記憶分類 · '+n.text);
    for(const [value,label] of Object.entries(growth.categories)) kind.add(new Option(label,value));
    kind.value=n.kind;
    kind.onchange=()=>change({...n,kind:kind.value});
    const pin=document.createElement('button');
    pin.textContent=n.pinned?'取消固定':'固定';
    pin.onclick=()=>change({...n,pinned:!n.pinned});
    for(const control of [remove,edit,kind,pin]) control.disabled=busy;
    li.append(n.date||'較早的對話',kind,document.createElement('br'),n.text,document.createElement('br'),remove,edit,pin);
    return li;
  }));
}
function saveMemory({enabled,notes}) {
  try {
    localStorage.setItem(memoryKey(),JSON.stringify({enabled,notes}));
    showMemory();
  } catch {byId('memory-status').textContent='無法儲存記憶，請確認瀏覽器允許本機儲存。'}
}
remember.onchange=()=>{
  saveMemory({...readMemory(),enabled:remember.checked});
  restoreGreeting();
};
byId('forget').onclick=()=>{
  if(confirm('清除 '+person.name+' 的所有長期記憶？進行中的交談會保留到重新開始。')) {
    saveMemory({enabled:remember.checked,notes:[]});
    restoreGreeting();
  }
};
window.addEventListener('storage',e=>{
  if(e.key===memoryKey()||e.key===null) {showMemory();restoreGreeting()}
});

function turnRequest(text) {
  const {enabled,notes}=readMemory();
  const history=text?[...historyLines.slice(-9),text]:[];
  const selected=enabled?growth.recall(notes,person.name,text||'',history):[];
  return {role:person.name,history,level:journal.level(),topic:byId('topic').textContent,interview:interviewing(),
    memories:selected.map(n=>n.text),dates:selected.map(n=>n.date+' '+n.kind),today:coachPlan.day()};
}
function acceptTurn(text,reply,seconds=0) {
  immersion.cancelWarm();
  coach.record(person.name,historyLines.at(-1),text,seconds);
  append(text,true);
  append(reply.text,false,reply.mood);
  immersion.persist();
  const data=readMemory();
  if(data.enabled) {
    const note=growth.note(text.slice(0,300),coachPlan.day());
    const previous=data.notes.find(n=>n.text===note.text);
    if(previous) Object.assign(note,{pinned:previous.pinned,kind:previous.kind});
    data.notes=growth.trim([...data.notes.filter(n=>n.text!==note.text),note]);
    saveMemory(data);
  }
}

function restoreGreeting() {
  opener?.abort();
  if(!busy && historyLines.length===1 && !answer.value && scene.value!=='review') reset();
}
initiative.onchange=restoreGreeting;
byId('difficulty').onchange=restoreGreeting;
async function personalize() {
  const controller=opener=new AbortController();
  statusLine.textContent=person.name+' 正在準備話題，也可以直接回答目前的開場。';
  await archiveReady;
  if(controller.signal.aborted) return;
  const request=turnRequest();
  try {
    const reply=await post('opening',request,controller.signal);
    if(controller.signal.aborted || answer.value || historyLines.length!==1) return;
    immersion.clear();
    historyLines=[];
    log.replaceChildren();
    append(reply.text,false,reply.mood);
    log.querySelector('button').disabled=busy;
    if(busy)immersion.controls();
    immersion.schedule();
    if(!busy) statusLine.textContent='話題已準備好，可按朗讀或開始免按鍵對話。';
  } catch {
    if(!busy && !controller.signal.aborted) statusLine.textContent='暫時無法產生新話題，使用情境開場。';
  }
}

function updateVoice() {
  const advanced = engine.value !== 'kokoro';
  const fixed = engine.value === 'fixed';
  byId('design').hidden = !advanced;
  byId('accent-options').hidden = fixed;
  byId('voice-help').textContent = fixed
    ? '沿用角色的參考聲音。自動模式會依對話選擇語氣，也可以手動指定後重播。'
    : '口音與情緒為生成提示，效果會因句子而異。按同一句的「朗讀」可比較不同設定。';
  const base = person.voice.startsWith('a') ? '美式' : '英式';
  const accent = advanced && dialect.value !== 'role' ? dialect.selectedOptions[0].text : base;
  byId('accent').textContent = person.name + (fixed ? ' · 固定音色' : ' · ' + accent + '英語');
  player.pause();
  player.removeAttribute('src');
  player.load();
  statusLine.textContent = '聲音已更新。按「朗讀」試聽，對話會保留。';
}
engine.onchange = dialect.onchange = mood.onchange = byId('strength').onchange = ()=>{
  updateVoice();
  immersion.schedule();
};
byId('compare-accent').onclick=async()=>{
  if(busy)return;
  const row=log.lastElementChild;
  const line=historyLines.at(-1);
  await speak(line,row.dataset.tone,row,'role');
  if(player.paused)return;
  const done=new AbortController();
  player.addEventListener('pause',()=>{if(!player.ended)done.abort()},{signal:done.signal});
  player.addEventListener('ended',()=>{
    done.abort();
    if(!busy&&row.isConnected)speak(line,row.dataset.tone,row);
  },{signal:done.signal});
};

function lock(value, message, keepOpening=false) {
  busy = value;
  if(value)immersion.cancelWarm();
  statusLine.textContent = message;
  if(value && !keepOpening) opener?.abort();
  document.querySelectorAll('button,#scene,#answer,fieldset,#remember,#notes select,#difficulty,#initiative,#retain,#speed').forEach(el => el.disabled = value);
  coach.controls(value);
  immersion.controls();
  send.disabled = value || !answer.value.trim();
}
answer.oninput = () => {
  immersion.cancelWarm();
  opener?.abort();
  statusLine.textContent='準備好後送出回答。';
  send.disabled = busy || !answer.value.trim() || answer.value.length > 500;
};
function append(line, mine=false, tone='role') {
  const row = document.createElement('article');
  if (!mine) row.dataset.tone = tone;
  const speaker = document.createElement('strong');
  speaker.textContent = mine ? '你' : person.name;
  row.append(speaker);
  if (mine) row.className = 'mine';
  else {
    const replay = document.createElement('button');
    replay.textContent = '▶ 朗讀';
    let heard=historyLines.length>0;
    replay.onclick = () => {
      if(heard) coach.replay();
      heard=true;
      speak(line,tone,row);
    };
    row.append(replay);
    const cue = document.createElement('small');
    cue.textContent = '建議語氣 · ' + tones[tone];
    row.append(cue);
  }
  const p = document.createElement('p');
  p.lang = 'en';
  p.textContent = line;
  row.append(p);
  if(!mine)immersion.caption(row,p,line);
  log.append(row);
  log.scrollTop = log.scrollHeight;
  historyLines.push(line);
}
function reset(review=null) {
  immersion.clear();
  opener?.abort();
  coach.end();
  updateVoice();
  voices.forEach(item => URL.revokeObjectURL(item.url));
  voices.clear();
  historyLines = [];
  log.replaceChildren();
  answer.value = '';
  scene.querySelector('[data-review]')?.remove();
  if (scene.selectedIndex<0) scene.selectedIndex=0;
  const [title, greeting] = person.scenes[scene.selectedIndex];
  if (review) {
    const option=new Option('間隔複習 · '+coachPlan.skills[review.id][0],'review');
    option.dataset.review='';
    scene.add(option);
    option.selected=true;
  }
  byId('topic').textContent = review ? '間隔複習 · '+coachPlan.skills[review.id][0] : title;
  coach.begin(review);
  showMemory();
  append(review ? review.prompt : greeting,false,review ? 'role' : {Emily:['warm','role'],Jessica:['concern','happy'],Victoria:['firm','role','role']}[person.name][scene.selectedIndex]);
  lock(false, '按「朗讀」聽開場白，再錄音或打字回答。首次載入模型需要一些時間。');
  openingTask=!immersion.restoring && !review && !interviewing() && initiative.checked ? personalize() : null;
  if(!openingTask&&!immersion.restoring)immersion.schedule();
}
function choose(next,review=null,index=0) {
  person = next;
  byId('personality').textContent={Emily:'耐心引導，示範說法並邀你再試。',Jessica:'輕鬆親密，關心你的近況和共同計畫。',Victoria:'直接務實，追問進度、取捨和期限。'}[person.name];
  Array.from(byId('partners').children).forEach((btn,i) => btn.setAttribute('aria-pressed', people[i] === next));
  scene.replaceChildren(...next.scenes.map(([label]) => new Option(label)));
  scene.selectedIndex=index;
  reset(review);
}
for (const item of people) {
  const b = document.createElement('button');
  b.textContent = item.name;
  const title = document.createElement('small');
  title.textContent = item.title;
  b.append(title);
  b.onclick = () => { if (item !== person) choose(item) };
  byId('partners').append(b);
}
scene.onchange = byId('reset').onclick = () => reset();
byId('finish').onclick = () => {
  coach.end(true);
  reset();
};
immersion.init();
const archiveReady=journal.init(coach.show);
if(interview) choose(people[2],null,2);
else choose(people[0]);

async function post(path, payload, signal, mode='manual') {
  const raw = path === 'listen';
  const timeout = AbortSignal.timeout(path==='speak'||path==='stream'||path==='coach'?310000:100000);
  const response = await fetch('/studio/'+path, {
    method:'POST', headers:{'X-Peakline':'studio','X-Peakline-Mode':mode,'Content-Type':raw?'application/octet-stream':'application/json'},
    body:raw ? payload : JSON.stringify(payload), signal:signal ? AbortSignal.any([signal,timeout]) : timeout
  }).catch(() => {throw Error('本機服務未回應，請確認已執行 start-studio.cmd。')});
  if (!response.ok) {
    const detail = (await response.json().catch(()=>({}))).detail;
    const error = Error(typeof detail === 'string' ? detail : '處理失敗，請查看本機服務視窗後再試。');
    error.status = response.status;
    throw error;
  }
  if (path==='stream') return response.body;
  return path === 'speak' ? {url:URL.createObjectURL(await response.blob()),
    device:response.headers.get('X-Voice-Device')} : response.json();
}
const speed = byId('speed');
speed.onchange = () => player.playbackRate = journal.rate();
async function speak(line,tone,row=log.lastElementChild,override=null,started=0) {
  const advanced = engine.value !== 'kokoro';
  const delivery = mood.value === 'auto' ? tone : mood.value;
  const request = {voice:person.voice,text:line,engine:engine.value,
    accent:override??(engine.value==='qwen' ? dialect.value : 'role'),mood:advanced ? delivery : 'role'};
  if(engine.value==='qwen')request.strength=byId('strength').value;
  const key = JSON.stringify(request);
  lock(true,advanced ? 'Qwen3-TTS 正在合成，首次載入或使用 CPU 時可能需等候一分鐘以上。' : '正在合成語音…');
  player.pause();
  ambience.beforePlay();
  try {
    if (!voices.has(key)) {
      voices.set(key,await post('speak',request));
      if (voices.size > 24) {
        const first = voices.keys().next().value;
        URL.revokeObjectURL(voices.get(first).url);
        voices.delete(first);
      }
    }
    const {url,device} = voices.get(key);
    immersion.manual(row);
    player.src = url;
    speed.onchange();
    await player.play().catch(()=>{throw Error('請按播放器的播放鍵聆聽。')});
    if(started)immersion.latency(performance.now()-started);
    const source = advanced ? 'Qwen3-TTS · ' + (device?.startsWith('cuda')?'GPU':'CPU') + ' · ' + tones[delivery] + '。' : '';
    lock(false,source+'輪到你了。可錄音或直接輸入英文。');
  } catch (e) {lock(false,e.message)}
}
send.form.onsubmit = async event => {
  event.preventDefault();
  const text = answer.value.trim();
  if (busy || !text || answer.value.length > 500) return;
  player.pause();
  lock(true,person.name+' 正在回答…');
  try {
    const started=performance.now();
    const reply = await post('chat',turnRequest(text));
    acceptTurn(text,reply);
    answer.value = '';
    await speak(reply.text,reply.mood,log.lastElementChild,null,started);
  } catch (e) {lock(false,e.message)}
};

function stop() {
  clearTimeout(timer);
  if (recorder?.state === 'recording') recorder.stop();
  recorder?.stream.getTracks().forEach(track => track.stop());
  mic.classList.remove('recording');
  mic.textContent = '開始錄音';
  lock(true,'正在辨識英文…');
}
async function transcribe(chunks) {
  try {
    const audio = new OfflineAudioContext(1,1,16000);
    const decoded = await audio.decodeAudioData(await new Blob(chunks).arrayBuffer());
    const result = await post('listen',decoded.getChannelData(0));
    const draft = (answer.value.trim()+' '+result.text).trim();
    answer.value = draft;
    lock(false,draft.length > 500 ? '請縮短到 500 字元再送出。' : '請確認辨識文字，可修改後再送出。');
    answer.oninput();
    answer.focus();
  } catch (e) {lock(false,e.name==='EncodingError'?'錄音太短，請再試一次。':e.message)}
}
mic.onclick = async () => {
  if (recorder?.state === 'recording') return stop();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    lock(false,'此瀏覽器無法錄音，請使用新版 Chrome 或直接打字。');
    return;
  }
  player.pause();
  lock(true,'請允許瀏覽器使用麥克風。');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true}});
    recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach(track=>track.stop());
      mic.classList.remove('recording');
      mic.textContent = '開始錄音';
      transcribe(chunks);
    };
    recorder.start();
    mic.disabled = false;
    mic.textContent = '停止錄音';
    mic.classList.add('recording');
    statusLine.textContent = '錄音中，說完請按停止。最長 40 秒。';
    timer = setTimeout(stop,40000);
  } catch {
    stream?.getTracks().forEach(track=>track.stop());
    lock(false,'無法使用麥克風，請檢查權限或改用打字。');
  }
};
window.addEventListener('pagehide',()=>{
  if (recorder?.state === 'recording') {
    recorder.onstop = null;
    stop();
    lock(false,'錄音已取消。');
  }
  player.pause();
});
