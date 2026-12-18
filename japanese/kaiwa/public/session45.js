// Per-device audio preferences. No recordings in localStorage.
function voice45(key){
  return readLocal('voices45',{})[key]||{voice:'voicevox',speed:100,tone:0,mood:'warm'};
}
function castSpeech45(role,text,prefs=voice45(role)){
  return {role,text,voice:prefs.voice,mood:prefs.mood,pitch:prefs.tone};
}
function speed45(role,rate){
  return role&&ui.lang.value==='ja'?rate*voice45(role).speed/100:rate;
}
function applyVoice45(){
  const pref=voice45(ui.role.value);
  if([...ui.voice.options].some(o=>o.value===pref.voice)) ui.voice.value=pref.voice;
  ui.mood.value=pref.mood;
}
function editVoice45(){
  const v=voice45(ui.actor45.value);
  ui.synth45.value=v.voice;ui.speed45.value=v.speed;ui.tone45.value=v.tone;ui.mood45.value=v.mood;
  ui.speed45.oninput();
}
function formVoice45(){
  return {voice:ui.synth45.value,speed:Number(ui.speed45.value),tone:Number(ui.tone45.value),mood:ui.mood45.value};
}
function storeVoice45(reset){
  const key=ui.actor45.value;
  const map=readLocal('voices45',{});
  if(reset) delete map[key];else map[key]=formVoice45();
  writeLocal('voices45',map);
  editVoice45();audioKey=null;
  if(key===ui.role.value&&ui.lang.value==='ja'&&!grouped()){applyVoice45();credit();}
  ui.tuning45.textContent+=reset?' · 已還原':' · 已儲存';
}
async function notes45(){
  const root=ui.notebook45;
  const path='notes45/'+ui.role.value+'/'+ui.lang.value;
  const kinds=['個人','事件','學習','待續','心情'];
  function render(data){
    if(path!=='notes45/'+ui.role.value+'/'+ui.lang.value)return;
    root.hidden=false;root.replaceChildren();
    const send=payload=>run(async()=>render(await api(path,payload)));
    tag('strong',nickname(ui.role.value)+' · '+(data.count>=5?'熟悉':data.count?'認識中':'初識')+' · '+data.count+' 次',root);
    tag('button',data.enabled?'停用記憶':'啟用記憶',root).onclick=()=>send({enabled:!data.enabled});
    tag('small','停用後，一對一對話停止引用和新增記憶。原始對話仍保留。辨識出的片段可自行核對，歷史摘要請在互動歷史另行管理。',root);
    for(const item of [{kind:'個人',body:'',id:0},...data.notes]){
      const block=tag('div','',root);
      const sel=tag('select','',block);
      sel.setAttribute('aria-label','記憶分類');
      for(const k of kinds)sel.add(new Option(k,k));
      sel.value=item.kind;
      const field=tag('textarea','',block);field.placeholder='記下想讓角色記得的事';field.value=item.body;field.maxLength=180;
      tag('button',item.id?'更新':'新增',block).onclick=()=>{
        if(field.value.trim())send({id:item.id,kind:sel.value,body:field.value});
      };
      if(item.id)tag('button','刪除',block).onclick=()=>send({id:item.id});
    }
  }
  render(await api(path));
}
function mode45(){
  const mode=ui.focus45.value;
  if(mode==='custom'){
    ui.talk.classList.remove('blind45');
    ui.subs.value='off';ui.subs.onchange();
    ui.tutor.value='natural';return;
  }
  const board=mode==='board',blind=mode==='blind';
  ui.mode.value=board?'group':'solo';
  if(board)ui.preset.value='office';
  ui.mode.onchange();
  ui.tutor.value=blind?'immersive':mode==='coach'?'strict':'natural';
  ui.subs.value=blind?'blind':mode==='coach'?'now':'off';
  ui.subs.onchange();
  ui.pause.value='adaptive';
  ui.talk.classList.toggle('blind45',blind);
  if(!blind&&ui.art.value==='none')ui.art.value='illustration';
  stage(true);
}
async function devices45(){
  ui.io45.hidden=!ui.io45.hidden;
  if(ui.io45.hidden)return;
  const devices=await navigator.mediaDevices.enumerateDevices();
  for(const [kind,sel] of [['audioinput',ui.input45],['audiooutput',ui.output45]]){
    const current=sel.value;
    sel.replaceChildren(new Option('系統預設',''));
    for(const d of devices.filter(d=>d.kind===kind&&d.deviceId))sel.add(new Option(d.label||'裝置 '+sel.length,d.deviceId));
    sel.value=current;
  }
  if(!('setSinkId' in AudioContext.prototype)){
    ui.output45.disabled=true;
    ui.ioStatus45.textContent='此瀏覽器請使用系統選擇輸出。';
  }
}
async function ttsTable45(){
  const names={voicevox:'VOICEVOX · CPU',vv_cuda:'VOICEVOX · CUDA',vv_dml:'VOICEVOX · DirectML',
    kokoro_cuda:'Kokoro · CUDA',jf_alpha:'Kokoro · CPU',qwen:'Qwen3-TTS',style:'Style-Bert-VITS2',gpt:'GPT-SoVITS'};
  const rows=await api('engines/tts45');
  const root=ui.tts45;
  root.replaceChildren();
  for(const item of rows){
    const box=tag('div','',root);
    tag('strong',names[item.key],box);
    tag('p','P50 '+item.median+' · P95 '+item.tail+' · 首次 '+item.cold+' · RTF '+item.rtf,box);
  }
  const feedback=readLocal('feedback45',{});
  for(const voice of ['voicevox','jf_alpha','qwen','style','gpt']){
    const row=tag('div','',root);row.className='row';
    tag('button','▷ '+names[voice].split(' · ')[0],row).onclick=()=>run(async()=>{
      interrupt();
      const ticket=generation;
      for(const text of ['今日はいい天気ですね。','もう一度お願いします。']){
        const blob=await api('speak',{voice,role:'teacher',text});
        if(generation!==ticket)return;
        await playBlob(blob,1);await waitEnded();
        if(generation!==ticket)return;
      }
    });
    for(const field of ['自然度','一致性']){
      const key=voice+field;
      const sel=tag('select','',row);
      sel.setAttribute('aria-label',names[voice]+field);
      sel.add(new Option(field+' 未評',''));
      for(let i=1;i<=5;i++)sel.add(new Option(field+' '+i,i));
      sel.value=feedback[key]||'';
      sel.onchange=()=>{feedback[key]=sel.value;writeLocal('feedback45',feedback);};
    }
  }
}
function setup45(){
  Object.assign(voices.ja,{style:'Style-Bert-VITS2 · JVNV F1',gpt:'GPT-SoVITS · 合成女聲'});
  for(const k of Object.keys(roles))ui.actor45.add(new Option(roles[k].name,k));
  for(const [k,v] of Object.entries({voicevox:'VOICEVOX · 角色原聲',...voices.ja,qwen:'Qwen3-TTS'}))ui.synth45.add(new Option(v,k));
  for(const o of ui.mood.options)ui.mood45.add(new Option(o.text,o.value));
  ui.actor45.onchange=editVoice45;
  ui.speed45.oninput=ui.tone45.oninput=ui.synth45.onchange=()=>{
    ui.mood45.disabled=ui.synth45.value!=='qwen';
    ui.tuning45.textContent=ui.speed45.value+'% · '+ui.tone45.value+' 半音';
  };
  editVoice45();
  ui.store45.onclick=()=>storeVoice45(false);
  ui.reset45.onclick=()=>storeVoice45(true);
  ui.hear45.onclick=()=>run(async()=>{
    const v=formVoice45();
    interrupt();
    const blob=await api('speak',castSpeech45(ui.actor45.value,'こんにちは。今日はいい天気ですね。',v));
    await playBlob(blob,1);
    player.playbackRate=v.speed/100;
  });
  ui.notes45.onclick=()=>run(notes45);
  ui.focus45.onchange=mode45;
  ui.mode.addEventListener('change',()=>{
    ui.focus45.value=grouped()?'board':'custom';
    ui.talk.classList.remove('blind45');
  });
  ui.devices45.onclick=()=>run(devices45);
  ui.output45.onchange=()=>run(async()=>{
    initMix();await mixer.setSinkId(ui.output45.value);
    ui.ioStatus45.textContent='已切換對話音訊。跟讀與教材可使用系統輸出。';
  });
  function theme(value){
    document.body.classList.toggle('night45',value);
    ui.night45.setAttribute('aria-pressed',String(value));
    writeLocal('night45',value);
  }
  theme(readLocal('night45',false));
  ui.night45.onclick=()=>theme(!document.body.classList.contains('night45'));
  ui.subs.addEventListener('change',()=>{
    if(ui.subs.value!=='blind')ui.talk.classList.remove('blind45');
  });
  ui.audio45.onclick=()=>toggleVideo45(!ui.camera45.hidden);
  ui.again45.onclick=()=>run(play);
  ui.slow45.onclick=()=>run(async()=>{await play();player.playbackRate=.72;});
  ui.translate45.onclick=()=>run(async()=>{
    const clip=activeClip;if(!clip)return;
    ui.gloss45.textContent='翻譯中…';
    const result=await api('explain',{text:clip.text});
    if(clip===activeClip)ui.gloss45.textContent=result.text;
  });
  setupAcademy45();
}
function toggleVideo45(hidden){
  ui.camera45.hidden=hidden;
  ui.pulse.hidden=!hidden;
  ui.audio45.textContent=hidden?'顯示角色':'純語音';
}
let frame45,home45,clip45;
function showCall45(){
  initMix();
  home45=document.createComment('stage');
  ui.stage.before(home45);
  ui.camera45.append(ui.stage);
  toggleVideo45(ui.focus45.value==='blind'||ui.art.value==='none'||ui.focus45.value==='coach');
  ui.translate45.hidden=ui.subs.value==='blind';
  const g=ui.waves45.getContext('2d'),samples=new Uint8Array(256);
  const trail=[[],[]];
  let last=0;
  function draw45(now){
    if(!ui.call.open)return;
    frame45=requestAnimationFrame(draw45);
    if(now-last<42)return;
    last=now;
    if(activeClip!==clip45){
      clip45=activeClip;
      ui.gloss45.textContent='';ui.sub45.replaceChildren();
      if(clip45&&ui.subs.value==='now'){
        const root=tag('div','',ui.sub45),shown=clip45;
        studyLine(root,clip45.text).then(update=>{if(shown===activeClip)shown.callUpdate=update;}).catch(()=>{});
      }
    }
    if(clip45&&player.duration)clip45.callUpdate?.(player.currentTime/player.duration);
    g.clearRect(0,0,600,100);
    for(const [j,meter] of [mic?.meter,analyzer].entries()){
      if(!meter)continue;
      meter.getByteTimeDomainData(samples);
      const height=Math.min(22,Math.max(1,(Math.max(...samples)-128)*.65));
      trail[j].push(height);if(trail[j].length>100)trail[j].shift();
      g.fillStyle=j?'#f6bc8e':'#7ed9bc';
      trail[j].forEach((h,i)=>g.fillRect(i*6,25+j*50-h,4,h*2));
    }
  }
  frame45=requestAnimationFrame(draw45);
}
function hideCall45(){
  cancelAnimationFrame(frame45);
  home45?.replaceWith(ui.stage);
  clip45=null;ui.sub45.replaceChildren();ui.gloss45.textContent='';
}
