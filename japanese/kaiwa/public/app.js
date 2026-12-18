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
  ui.focus45.disabled=busy||!!mic||!!active;
  for(const el of [ui.hear45,ui.store45,ui.reset45,ui.devices45])el.disabled=busy||!!mic;
  ui.talk.classList.toggle("inSession",!!active);
  const manual=mic&&!mic.auto;
  for(const id of ['role','lang','scene','level','start','mission']) ui[id].disabled=busy||!!active;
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
  ui.show.disabled=!sid||ui.subs.value==='blind';
  stage();
  ui.stop.disabled=player.paused;
  ui.mood.disabled=ui.voice.disabled;
  ui.role.disabled ||= !!ui.mission.value;
  ui.scene.disabled ||= !!ui.mission.value;
  ui.mission.disabled ||= ui.lang.value!=='ja';
  ui.save.disabled=busy||profileLoading;
  for(const key of ['note','style']) ui[key].disabled=busy||profileLoading;
  ui.addPanel.hidden=!sid;
  for(const b of document.querySelectorAll('nav button')) b.disabled=busy||!!mic;
  for(const id of ['sample','echo','compare','example','phrase']) ui[id].disabled=busy||!!mic;
  if(mic?.lab) ui.echo.disabled=false;
  bookControls();
  ui.echo.textContent=mic?.lab?'停止跟讀':'錄製跟讀';
  if(error&&ui.talk.hidden) ui.notice.textContent=error;
  for(const b of ui.log.querySelectorAll('button')) b.disabled=busy||!!mic;
  roomControls(active);
  tutorControls(active);
  earControls();
  ui.status.textContent=error||progress||(speaking?'正在收音…':mic?.auto?'免按鍵已開啟 · Silero 偵測停頓後自動送出':manual?'正在錄音，最長 30 秒':active?'戴上耳機後可開啟免按鍵，也可打字或錄音':'');
}
function draw(){
  ui.log.replaceChildren();
  if(!lines.length) ui.log.innerHTML='<div id="empty"><b>今日も、話そう。</b>選好角色和情境，開始新對話。<br>先聽一句，再用自己的話回答。</div>';
  lines.forEach((line,i)=>{
    if(grouped()&&i%2===0&&turns[i/2]) return drawParts(i);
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
        coachLine(i);
        showTask(result.task);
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
  if(ui.lang.value==='ja') prepareVoices([ui.role.value]);
  const list=role.scenes;
  ui.ideas.replaceChildren(...list.map(s=>new Option(s,s)));
  ui.scene.value=list[0];
  const options=Object.entries(voices[ui.lang.value]);
  if(ui.lang.value==='ja'&&role.speaker) options.unshift(['voicevox','固定聲線 · '+role.speaker]);
  if(ui.lang.value==='ja') options.push(['qwen','Qwen3-TTS · 情感']);
  ui.voice.replaceChildren(...options.map(([k,v])=>new Option(v,k)));
  ui.actor45.value=ui.role.value;
  editVoice45();
  if(ui.lang.value==='ja') applyVoice45();
  ui.notebook45.hidden=true;
  credit();
  primeVoice(ui.role.value);
  ui.past.replaceChildren();
  loadProfile();
}
function credit(){
  ui.moodLabel.hidden=ui.voice.value!=='qwen';
  if(['style','gpt'].includes(ui.voice.value)){ui.credit.textContent=ui.voice.selectedOptions[0].textContent;return;}
  ui.credit.textContent=ui.voice.value==='qwen'?'情感模式 · 首次合成較慢':ui.voice.value==='voicevox'?'VOICEVOX:'+roles[ui.role.value].speaker:'Kokoro · 本機語音';
}
function clearSession(){
  interrupt();
  sid=null;
  resetCaption();
  activeClip=null;
  listens.clear();delays.clear();
  ui.advice.replaceChildren();
  ui.corrections.replaceChildren();
  showTask(null);
  ui.timing.textContent=ui.front.value=ui.back.value=ui.added.textContent="";
  lines=[];
  turns=[];
  finished=false;
  revealed=-1;
  ui.hint.textContent=ui.session.textContent=ui.answer.value='';
  ui.report.hidden=true;
  draw();
}
async function run(fn){
  if(busy) return;
  ui.notice.textContent='';
  busy=true;
  error='';
  controls();
  try{await fn();}
  catch(e){error=e.message;}
  finally{progress='';busy=false;controls();}
}
async function api(path,data,signal){
  const raw=data instanceof Float32Array;
  const res=await fetch('/'+path,data===undefined?{signal}:{signal,method:'POST',headers:{'X-Kaiwa':'1',
    ...(path==='prosody'?{'X-Phrase':encodeURIComponent(ui.phrase.value)}:{}),
    'Content-Type':raw?'application/octet-stream':'application/json'},body:raw?data:JSON.stringify(data)});
  if(!res.ok){
    if(res.status===401&&remoteDevice){location.reload();throw Error('請重新配對');}
    const detail=(await res.json().catch(()=>({}))).detail;
    throw Error(typeof detail==='string'?detail:'請檢查本機服務或輸入長度');
  }
  if(path!=='speak') return res.json();
  const blob=await res.blob();
  blob.speech=data;
  if(res.headers.has('X-Mouth')) blob.timeline=JSON.parse(res.headers.get('X-Mouth'));
  return blob;
}
function status(message){progress=message;controls();}
async function refresh(){
  const rows=await api('records');
  ui.records.replaceChildren(...rows.map(r=>new Option(
    [r.created.replace('T',' '),(r.grouped?"多人 · ":"")+roles[r.role].name,r.lang,r.scene,r.done?'已完成':'可續練'].join(' · '),r.id)));
  if(sid) ui.records.value=sid;
}
function renderReport(row){
  finished=!!row.report;
  if(finished) rememberSession(null);
  ui.report.hidden=!finished;
  ui.past.replaceChildren();
  ui.review.textContent=row.report||'';
  showTask(row.task);
  suggest(row);
  meetingReport(row);
  ui.memo.textContent=row.memory||'沒有可保存的摘要。';
  draw();
}
let lastVoice;
async function play(){
  if(grouped()) return replayParts(turns.at(-1));
  interrupt();
  const data=speechData(lines.at(-1));
  if(audioKey!==JSON.stringify(data)){
    status('正在合成語音…');
    const blob=lastVoice=await api('speak',data);
    if(url) URL.revokeObjectURL(url);
    player.src=url=URL.createObjectURL(blob);
    audioKey=JSON.stringify(data);
  }
  playingClip(lastVoice,data);
  player.currentTime=0;
  player.playbackRate=speed45(data.role,parseFloat(ui.rate.value));
  try{await player.play();}catch{throw Error('請點「重播」播放聲音');}
}
function closeMic(){
  if(!mic) return;
  clearTimeout(mic.retry);
  mic.stream.getTracks().forEach(t=>t.stop());
  mic.ws?.close();
  mic.node.disconnect();
  mic.context.close();
  mic=null;
  ui.draft.textContent='';
  speaking=false;
  controls();
}
window.addEventListener('pagehide',closeMic);
player.onpause=player.onplay=controls;
player.onended=()=>{highlight(null);controls();};
ui.stop.onclick=interrupt;
ui.auto.onclick=()=>mic?closeMic():run(()=>capture(true));
ui.mic.onclick=()=>mic?mic.node.port.postMessage('stop'):run(()=>capture(false));
ui.start.onclick=()=>run(()=>startPractice());
async function startPractice(day,branch=null){
  const scene=ui.scene.value.trim();
  if(!scene) throw Error('請輸入練習情境');
  clearSession();
  status('準備對話…');
  const group=grouped();
  if(!day&&ui.adapt.checked&&!group) await adaptLevel();
  if(ui.place.value==='auto'&&!day&&ui.environment.value==='quiet') sceneSound(venues[chooseVenue()][1]);
  const row=await api('begin',{branch,role:group?members[0]:ui.role.value,members:group?members:[],lang:ui.lang.value,level:ui.level.value,mission:day||ui.mission.value,scene});
  sid=row.id;
  rememberSession(sid);
  lines=[row.text];
  showChapter(day);
  stage(true);
  turns=row.turns||[];
  showTask(row.task);
  ui.session.textContent=day?'日本生活 · Day '+day.slice(3):group?'多人對話 · '+members.length+' 位 AI': '已讀取 '+row.recalled+' 則角色記憶';
  draw();
  await refresh();
  await play();
}
ui.end.onclick=()=>run(async()=>{
  closeMic();
  interrupt();
  status('正在整理學習報告…');
  renderReport(await api('finish/'+sid,{}));
  await refresh();
  await reportReviews();
  ui.report.scrollIntoView({behavior:'smooth'});
});
ui.open.onclick=()=>run(()=>openPractice(ui.records.value));
async function openPractice(id){
  const row=await api('records/'+id);
  if(row.task?.id?.startsWith('day')&&!itinerary.length) itinerary=await api('journey');
  clearSession();
  sid=row.id;
  rememberSession(sid);
  ui.mission.value=row.task?.id||'';
  ui.role.value=row.role;
  ui.lang.value=row.lang;
  configure();
  restoreRoom(row);
  ui.scene.value=row.scene;
  ui.level.value=row.level;
  lines=JSON.parse(row.lines);
  ui.session.textContent=row.created.replace('T',' ');
  renderReport(row);
  showChapter(row.task?.id);
  if(finished) await reportReviews();
}
ui.forget.onclick=()=>run(async()=>{
  if(!confirm('刪除所選練習的對話、摘要和報告？')) return;
  const id=ui.records.value;
  await api('forget/'+id,{});
  if(sid===id){clearSession();rememberSession(null);}
  ui.past.replaceChildren();
  await refresh();
});
ui.send.onclick=()=>run(send);
ui.answer.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) ui.send.click();};
ui.rate.onchange=()=>player.playbackRate=speed45(activeClip?.role,parseFloat(ui.rate.value));
ui.lang.onchange=ui.role.onchange=()=>{ui.mission.value='';clearSession();configure();};
ui.scene.oninput=ui.level.onchange=clearSession;
ui.mood.onchange=ui.voice.onchange=()=>{credit();if(sid) run(play);};
ui.hide.onchange=()=>{ui.subs.value=ui.hide.checked?'off':'now';ui.subs.onchange();};
ui.play.onclick=()=>run(play);
ui.show.onclick=()=>{revealed=lines.length-1;draw();if(activeClip) revealCaption(activeClip);};
ui.help.onclick=()=>run(async()=>{status('正在準備提示…');ui.hint.textContent=(await api('hint/'+sid,{})).text;});
run(async()=>{
  roles=await api('roles');
  setupConnection();
  setup45();
  setupVisual();
  setupCaption();
  setupMaterial();
  setupGrowth();
  setupTutor();
  setupRooms();
  setupSound();
  await setupEar();
  api("warm",{}).catch(()=>{});
  await initTools();
  ui.role.replaceChildren(...Object.entries(roles).map(([k,r])=>new Option(r.name,k)));
  configure();
  draw();
  await refresh();
});
