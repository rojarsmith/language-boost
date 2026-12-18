const presets={
  office:['專案進度會議，討論測試風險與交期',['manager','engineer','client','sophia']],
  dinner:['下班後在居酒屋聚餐，討論週末行程',['mayu','aoi','hina']],
  panel:['軟體工程師面試，依序討論經驗、技術和協作',['hr','engineer','director']],
  custom:['和朋友一起討論旅行計畫',['partner','rin']]
};
let members=[],turns=[];
const warmed=new Set();
const primed=new Set();
let primeTimer;
function primeVoice(role){
  clearTimeout(primeTimer);
  if(remoteDevice||primed.has(role)) return;
  let index=0;
  async function tick(){
    if(ui.talk.hidden||ui.role.value!==role||grouped()||ui.voice.value!=='voicevox') return;
    if(!busy&&!mic&&player.paused){
      try{
        if(!(await api('prime/'+role+'/'+index,{})).ready) return;
        if(++index===6){primed.add(role);return;}
      }catch{return;}
    }
    if(ui.role.value===role) primeTimer=setTimeout(tick,1200);
  }
  primeTimer=setTimeout(tick,1600);
}
async function prepareVoices(keys){
  for(const key of keys){
    if(warmed.has(key)||!roles[key]?.speaker) continue;
    warmed.add(key);
    try{
      if(!(await api('prepare-voice/'+key,{})).ready) warmed.delete(key);
    }catch{warmed.delete(key);}
  }
}
const grouped=()=>ui.mode.value==='group';
const nickname=k=>roles[k].name.split('・')[0];

function roomControls(active){
  const group=grouped(),locked=busy||!!active;
  ui.mode.disabled=ui.preset.disabled=locked;
  ui.groupSetup.hidden=ui.roomBar.hidden=!group;
  for(const item of [ui.lang,ui.mission,ui.role,ui.voice]) item.parentElement.hidden=group;
  ui.note.closest('details').hidden=group;
  ui.preview.hidden=group||ui.lang.value!=='ja'||!roles?.[ui.role.value]?.speaker;
  ui.preview.disabled=busy||!!mic;
  ui.target.disabled=ui.voices.disabled=busy||finished;
  for(const b of ui.roster.children) b.disabled=locked;
  for(const b of ui.cast.children) b.disabled=busy||!!mic;
  if(group){
    ui.moodLabel.hidden=true;
    ui.start.disabled ||= members.length<2||members.some(k=>!roles[k].speaker);
  }
}
function highlight(key){
  ui.now.textContent=key?'正在發言 · '+roles[key].name:'';
  for(const b of ui.cast.children) b.classList.toggle('active',b.dataset.role===key);
}
function roster(){
  prepareVoices(members.slice());
  ui.roster.replaceChildren();
  ui.cast.replaceChildren();
  const unavailable=members.some(k=>!roles[k].speaker);
  ui.rosterInfo.textContent=unavailable?'請啟動 VOICEVOX 後重新整理':members.length+' / 5 位 · 至少選兩位';
  for(const key of Object.keys(roles)){
    const n=members.indexOf(key);
    const b=tag('button',(n<0?'':(n+1)+' ')+nickname(key),ui.roster);
    b.title=roles[key].name;
    b.setAttribute('aria-pressed',String(n>=0));
    b.onclick=()=>{
      if(n<0&&members.length>=5){ui.rosterInfo.textContent='已有五位，請先取消一位';return;}
      clearSession();
      if(n>=0) members.splice(n,1); else members.push(key);
      ui.preset.value='custom';
      roster();
    };
  }
  ui.target.replaceChildren(new Option('自動輪替／依姓名點名',''));
  for(const key of members){
    const b=tag('button','▷ '+roles[key].name,ui.cast);
    b.dataset.role=key;
    b.title='試聽固定聲線';
    const v=voice45(key).voice;
    tag('small',v==='voicevox'?'VOICEVOX:'+(roles[key].speaker||'未連線'):v==='qwen'?'Qwen3-TTS':voices.ja[v],b);
    b.onclick=()=>run(()=>preview(key));
    ui.target.add(new Option(roles[key].name,key));
  }
  ui.voices.value=String(Math.min(2,members.length||1));
  for(const opt of ui.voices.options) opt.disabled=Number(opt.value)>members.length;
  ui.credit.textContent='每位角色固定使用上方日語聲線。可點姓名試聽。';
  controls();
}
function setupRooms(){
  ui.preview.onclick=()=>run(()=>preview(ui.role.value));
  ui.preset.onchange=()=>{
    clearSession();
    const [scene,cast]=presets[ui.preset.value];
    ui.scene.value=scene;
    members=cast.slice();
    roster();
  };
  ui.mode.onchange=()=>{
    ui.mission.value='';
    ui.lang.value='ja';
    if(grouped()) ui.preset.onchange();
    else{members=[];clearSession();configure();}
  };
}
function restoreRoom(row){
  members=row.members||[];
  turns=row.turns||[];
  ui.mode.value=members.length?'group':'solo';
  if(grouped()){
    ui.preset.value='custom';
    roster();
  }
}
async function preview(key){
  return replayParts([{role:key,text:'こんにちは。今日はよろしくお願いします。'}]);
}
async function replayParts(parts){
  interrupt();
  const ticket=generation;
  for(const part of parts){
    const blob=await api('speak',castSpeech45(part.role,part.text));
    if(ticket!==generation) return;
    highlight(part.role);
    await playBlob(blob,parseFloat(ui.rate.value));
    if(part!==parts.at(-1)) await waitEnded();
    if(ticket!==generation) return;
  }
}
function drawParts(i){
  for(const part of turns[i/2]){
    const button=tag('button','▷ '+roles[part.role].name,ui.log);
    button.className='who';
    button.onclick=()=>run(()=>replayParts([part]));
    tag('p',finished||!ui.hide.checked||i===revealed?part.text:'♫　聽一聽，再回答',ui.log);
  }
}
