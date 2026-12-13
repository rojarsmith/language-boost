const exercises=[
  ['長音','おばさん、おばあさん。','注意第二個詞的「ばあ」要多一拍。'],
  ['促音','来て、切って。','「切って」的「っ」要留出一拍。'],
  ['撥音','新聞を読みます。','留意「しんぶん」裡兩次撥音的時長。'],
  ['拗音','今日は病院に行きます。','「きょ」「びょ」各占一拍。'],
  ['語調','今日は何をしましたか？','比較問句尾端的音高和停頓。'],
  ['職場敬語','少々お待ちいただけますか。','練習自然分段，避免逐字停頓。']
];
let missions,profileVersion=0,gpuTimer,profileLoading=false;
function tag(name,text,parent){
  const el=document.createElement(name);
  el.textContent=text;
  parent.append(el);
  return el;
}
async function initTools(){
  missions=await api('missions');
  for(const [id,m] of Object.entries(missions)) ui.mission.add(new Option(m.title,id));
  ui.mission.onchange=()=>{
    const m=missions[ui.mission.value];
    if(m) ui.role.value=m.role;
    clearSession();
    configure();
    if(m){
      ui.scene.value=m.title;
      ui.goals.hidden=false;
      ui.goals.textContent=m.goals.join(' → ');
    }
  };
  ui.save.onclick=()=>run(async()=>{
    await api(profilePath(),{note:ui.note.value,style:ui.style.value});
    ui.saved.textContent=' 已儲存';
  });
  ui.add.onclick=()=>run(()=>saveCard(ui.front.value,ui.back.value));
  ui.rewrite.onclick=()=>run(async()=>{
    if(!ui.front.value.trim()) throw Error('請先填入要練習的原句');
    ui.added.textContent='正在準備建議…';
    const result=await api('rewrite/'+sid,{text:ui.front.value});
    ui.back.value=result.text;
    ui.added.textContent='請核對內容，確認後再加入複習';
  });
  for(const button of document.querySelectorAll('nav button')){
    button.onclick=()=>run(async()=>{
      interrupt();
      clearLab();
      clearInterval(gpuTimer);
      for(const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed',String(b===button));
      for(const page of document.querySelectorAll('.page')) page.hidden=page.id!==button.dataset.page;
      if(!ui.cards.hidden||!ui.stats.hidden) await dashboard();
      if(!ui.stats.hidden){
        await gpu();
        gpuTimer=setInterval(()=>gpu().catch(()=>ui.gpu.textContent='無法取得顯卡資訊'),5000);
      }
    });
  }
  setupLab();
}
function profilePath(){return 'profile/'+ui.role.value+'/'+ui.lang.value;}
async function loadProfile(){
  const version=++profileVersion;
  profileLoading=true;
  ui.note.value=ui.style.value=ui.saved.textContent='';
  ui.save.disabled=true;
  try{
    const profile=await api(profilePath());
    if(version!==profileVersion) return;
    ui.note.value=profile.note;
    ui.style.value=profile.style;
  }catch{ui.saved.textContent='無法讀取角色設定';}
  finally{if(version===profileVersion){profileLoading=false;controls();}}
}
function showTask(task){
  ui.goals.replaceChildren();
  ui.goals.hidden=!task;
  if(!task) return;
  tag('strong',task.complete?'任務達成':task.title+' · '+task.items.filter(g=>g.done).length+'/3',ui.goals);
  task.items.forEach((g,index)=>{
    const label=tag('label','',ui.goals);
    const box=tag('input','',label);
    box.type='checkbox';
    box.checked=g.done;
    box.disabled=finished;
    label.append(' '+g.goal+'　'+g.example);
    box.onchange=()=>{
      if(busy){box.checked=g.done;return;}
      run(async()=>showTask(await api('goal/'+sid,{index,done:box.checked})));
    };
  });
  tag('small',task.twist?'臨時狀況 · '+task.twist:'依關鍵詞估計，可自行勾選修正。',ui.goals);
}
async function saveCard(front,back){
  if(!front.trim()||!back.trim()) throw Error('請填入問題和參考答法');
  await api('cards/'+sid,{front,back});
  ui.added.textContent='已加入，可在錯題複習查看';
}
function suggest(row){
  ui.suggest.replaceChildren();
  ui.front.value=lines.at(-2)||'';
  for(const card of row.suggestions||[]){
    tag('div',card.front+' → '+card.back,ui.suggest);
    const add=tag('button','確認後加入錯題',ui.suggest);
    add.onclick=()=>run(async()=>{await saveCard(card.front,card.back);add.textContent='已加入';});
  }
}
async function dashboard(){
  const data=await api('dashboard');
  const count=data.cards.filter(c=>c.due<=data.today).length;
  ui.due.textContent='今日待複習 '+count+' 張 · 共 '+data.cards.length+' 張';
  ui.deck.replaceChildren();
  if(!data.cards.length) ui.deck.textContent='練習時可在紀錄下方建立複習卡，結束後也能查看建議錯題。';
  for(const card of data.cards){
    const row=tag('details','',ui.deck);
    tag('summary',(card.due<=data.today?'今天':card.due)+'　'+card.front,row);
    tag('div',card.back,row);
    for(const [rating,label] of [['again','再練一次'],['pass','答對了'],['delete','刪除']]){
      if(card.due>data.today&&rating!=='delete') continue;
      tag('button',label,row).onclick=()=>run(async()=>{
        if(rating==='delete'&&!confirm('刪除這張複習卡？')) return;
        await api('rate/'+card.id+'/'+rating,{});
        await dashboard();
      });
    }
  }
  ui.summary.replaceChildren();
  for(const [title,v] of [['完成練習',data.sessions],['回答次數',data.turns],['達成任務',data.missions],['到期複習',count]]){
    const group=tag('div','',ui.summary);
    tag('b',v,group);
    tag('div',title,group);
  }
  ui.trend.replaceChildren();
  tag('h3','最近七個練習日的回答次數',ui.trend);
  const days=Object.entries(data.days).slice(0,7);
  for(const [day,v] of days){
    const line=tag('div','',ui.trend);
    tag('span',day,line);
    tag('i','',line).style.width=100*v/Math.max(1,...days.map(d=>d[1]))+'%';
    tag('span',v+' 次',line);
  }
  ui.speed.replaceChildren();
  for(const [name,key] of [['語音辨識','asr'],['送出到第一個字','token'],['送出到第一段語音','audio']]){
    const values=metrics.map(m=>m[key]).filter(Number.isFinite);
    tag('div',name+' · '+(values.length?Math.round(values.reduce((x,y)=>x+y)/values.length)+' ms（平均 '+values.length+' 次）':'尚無資料'),ui.speed);
  }
}
async function gpu(){
  const g=await api('gpu');
  ui.gpu.textContent=g.name+(g.total?' · GPU '+g.load+'% · 顯存 '+g.used+' / '+g.total+' MiB':'');
  ui.vram.max=g.total||1;
  ui.vram.value=g.used||0;
}
