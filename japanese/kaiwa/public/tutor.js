const engineering=[
  ['程式碼審查','engineer','API の互換性と例外処理。変更理由とテスト方針を確認する','後方互換性'],
  ['韌體與硬體整合','engineer','基板とファームウェアの結合試験。起動順序と通信タイムアウトの切り分け','切り分け'],
  ['Bug 追蹤','mayu','再現手順、発生頻度、影響範囲と暫定対策を決める','再現手順'],
  ['客戶技術支援','client','顧客の環境でのみ発生する接続障害。ログの提供をお願いする','調査依頼'],
  ['進度報告','manager','リリース前の進捗、未解決の課題と担当者を報告する','進捗状況'],
  ['規格與交期協商','sophia','仕様変更の工数を見積もり、納期の延期か機能の削減を交渉する','工数見積もり'],
  ['技術簡報','director','新しい設計を提案し、性能と運用コストに関する質問に答える','費用対効果'],
  ['轉職與薪資','hr','転職理由と技術的な実績を述べ、希望年収を交渉する','希望年収']
];
let endpointDelay=0,reviewVersion=0;
function tutorControls(active){
  ui.phone.disabled=busy||!active||!!mic;
  ui.pause.disabled=busy||!!mic;
  ui.tutor.disabled=ui.lang.value!=='ja'||busy;
  ui.recall.disabled=busy||!!mic;
}
function displayReview(parent,index,r){
  const card=tag('div','',parent);
  card.className='feedback';
  const label={major:'需要修正',minor:'可以更自然',ok:'自然',unclear:'請核對辨識文字'}[r.severity];
  tag('strong',label+' · '+r.topic,card);
  tag('div',lines[index]+' → '+r.corrected,card);
  tag('div','口語　'+r.casual+'\n商務　'+r.business,card);
  tag('small',r.reason,card);
  const b=tag('button','加入複習',card);
  b.onclick=()=>run(async()=>{await saveCard(lines[index],(r.corrected+' · '+r.reason).slice(0,600));b.textContent='已加入';});
}
async function coachLine(index){
  const mode=ui.tutor.value,id=sid,v=++reviewVersion;
  ui.advice.replaceChildren();
  if(ui.lang.value!=='ja'||mode==='immersive') return;
  const current=()=>v===reviewVersion&&id===sid&&!finished&&ui.tutor.value===mode;
  if(mode==='strict') ui.advice.textContent='老師批改中…';
  try{
    const r=await api('coach/'+id+'/'+index,{});
    if(!current()) return;
    ui.advice.replaceChildren();
    if(mode==='strict'||r.severity==='major') displayReview(ui.advice,index,r);
  }catch(e){
    if(current()){
      ui.advice.textContent=e.message;
      tag('button','重試批改',ui.advice).onclick=()=>coachLine(index);
    }
  }
}
async function reportReviews(){
  ui.advice.replaceChildren();
  if(ui.lang.value!=='ja') return;
  ui.corrections.replaceChildren();
  const existing=await api('reviews/'+sid);
  for(const r of existing) displayReview(ui.corrections,r.index,r);
  const pending=lines.map((_,i)=>i).filter(i=>i%2&&!existing.some(r=>r.index===i));
  if(pending.length){
    const button=tag('button','逐句檢討其餘 '+pending.length+' 句',ui.corrections);
    button.onclick=()=>run(async()=>{
      for(const i of pending){
        status('課後檢討 · 第 '+((i+1)/2)+' 句');
        await api('coach/'+sid+'/'+i,{});
      }
      await reportReviews();
    });
  }
}
function engineState(r){
  ui.engine.textContent='VOICEVOX · '+r.voiceEngine+'　Whisper · '+r.device.toUpperCase()+' '+r.fallback+'　情感語音 · '+(r.emotion?'已載入':'待機')+'　固定聲線快取 · '+r.voice.currsize+' 段，命中 '+r.voice.hits+' 次';
  ui.models.replaceChildren(...r.models.map(m=>new Option(m,m)));
  ui.bench.disabled=!r.models.length;
}
async function roleHistory(){
  const path='history/'+ui.role.value+'/'+ui.lang.value;
  const rows=await api(path);
  ui.past.replaceChildren();
  tag('small',rows.length+' 次互動 · '+rows.filter(r=>r.memory).length+' 則記憶',ui.past);
  for(const row of rows){
    const entry=tag('details','',ui.past);
    tag('summary',row.created.slice(0,10)+' '+row.scene,entry);
    const field=tag('textarea','',entry);
    field.maxLength=240;
    field.value=row.memory||'';
    for(const action of ['更新','清除記憶']){
      tag('button',action,entry).onclick=()=>run(async()=>{
        if(action!=='更新'&&!confirm('清除此記憶？仍保留原對話與報告。')) return;
        const text=action==='更新'?field.value:'';
        await api('memory/'+row.id,{text});
        if(sid===row.id) ui.memo.textContent=text||'已清除';
        ui.notebook45.hidden=true;
        await roleHistory();
      });
    }
  }
}
function setupTutor(){
  ui.tutor.onchange=()=>{ui.advice.replaceChildren();reviewVersion++;};
  engineering.forEach(([label,role,scene,word],i)=>{
    const key='tech'+i;
    presets[key]=[scene,[...new Set([role,'manager','engineer','sophia','client'])]];
    ui.preset.add(new Option(label,key));
    const b=tag('button',label,ui.tech);
    tag('small',word,b);
    b.onclick=()=>run(async()=>{
      await visit('talk');
      ui.mode.value='group';
      ui.preset.value=key;
      ui.mode.onchange();
      ui.level.value='advanced';
      ui.voices.value='3';
      sceneSound('online');
      await startPractice();
    });
  });
  ui.recall.onclick=()=>run(roleHistory);
  ui.free.onclick=()=>run(async()=>{primed.clear();engineState(await api('release',{}));});
  ui.bench.onclick=()=>run(async()=>{
    const r=await api('benchmark?name='+encodeURIComponent(ui.models.value),{});
    tag('p',r.model+' · '+r.ms+' ms　'+r.answer+(r.limited?'（已達輸出上限）':''),ui.results);
  });
  ui.phone.onclick=()=>run(async()=>{
    interrupt();
    await capture(true);
    const start=Date.now();
    ui.caller.textContent=grouped()?members.map(nickname).join(' · '):roles[ui.role.value].name;
    ui.call.showModal();
    showCall45();
    let wake;
    const wakeCall=async()=>{
      if(!document.hidden&&ui.call.open&&navigator.wakeLock){
        try{wake=await navigator.wakeLock.request('screen');if(!ui.call.open) wake.release();}catch{}
      }
    };
    wakeCall();
    document.addEventListener('visibilitychange',wakeCall);
    ui.elapsed.textContent='0 分 0 秒';
    const timer=setInterval(()=>{
      const s=Math.floor((Date.now()-start)/1000);
      ui.elapsed.textContent=Math.floor(s/60)+' 分 '+s%60+' 秒';
      ui.pulse.classList.toggle('lit',speaking||!player.paused);
      ui.lineState.textContent=error||(speaking?'正在聽你說…':!player.paused?'對方說話中 · 可插話':progress||'已接通 · 請說話');
      ui.live.textContent=ui.subs.value==='blind'?'':ui.draft.textContent||ui.advice.querySelector('.feedback div')?.textContent||'';
      if(!mic) ui.call.close();
    },150);
    ui.call.onclose=()=>{hideCall45();document.removeEventListener('visibilitychange',wakeCall);wake?.release();clearInterval(timer);closeMic();interrupt();};
    ui.hang.onclick=()=>ui.call.close();
  });
}
function readLocal(key,initial){
  try{return JSON.parse(localStorage.getItem('kaiwa42-'+key))??initial;}catch{return initial;}
}
function writeLocal(key,value){
  try{localStorage.setItem('kaiwa42-'+key,JSON.stringify(value));}catch{}
}
async function dailyPlan(){
  await course45();
  const data=await api('lesson'),done=readLocal('plan',{});
  const timings=readLocal('reactions',[]),speech=readLocal('speech',[]);
  const weak=Object.keys(data.topics)[0]||'日常用詞';
  const ranks=drills.map((_,i)=>i).filter(i=>stats[i]?.[1]).sort((a,b)=>stats[a][0]/stats[a][1]-stats[b][0]/stats[b][1]);
  const slow=timings.length>=3&&timings.slice(-3).every(t=>t>4000);
  const drill=slow?2:ranks[0]??4;
  const ex=speech.findLast(s=>s.difference>=80||s.pauses>1)?.example??0;
  const avg=arr=>Math.round(arr.reduce((a,b)=>a+b,0)/arr.length);
  ui.focus.textContent='近期批改 · '+(Object.entries(data.topics).map(([k,n])=>k+' '+n+' 次').join('、')||'尚無錯誤紀錄')+
    (timings.length?'　聽力反應 '+avg(timings)+' ms':'')+(speech.length?'　跟讀平均停頓 '+avg(speech.map(s=>s.pauses))+' 次':'')+'　今日已完成 '+data.completed+' 場日語練習';
  ui.plan.replaceChildren();
  if(done.date!==data.date){
    Object.assign(done,{date:data.date,items:[],ex,drill,weak});
    writeLocal('plan',done);
  }
  const topics=[
    [5,'間隔複習 · '+data.due+' 張到期','cards'],
    [5,'跟讀 · '+exercises[done.ex][0],'lab',()=>{ui.example.value=done.ex;ui.example.onchange();}],
    [5,'聽力 · '+drills[done.drill],'ear',()=>ui.drills.children[done.drill].onclick()],
    [10,'會話 · '+done.weak,'talk',async()=>{
      clearSession();restoreRoom({});ui.lang.value='ja';ui.mission.value='';
      ui.role.value=done.weak==='敬語'?'manager':'teacher';configure();
      ui.tutor.value='strict';
      ui.scene.value='日語口說練習，透過日常問答練習'+done.weak;
      await startPractice();
    }],
    [5,'檢討本日練習報告','talk',async()=>{
      const row=(await api('records')).find(r=>r.done&&r.lang==='ja'&&r.created.startsWith(data.date));
      if(row) await openPractice(row.id);
      else ui.notice.textContent='先結束一場日語練習以產生報告。';
    }]
  ];
  const update=()=>ui.minutes.value=topics.reduce((n,t,i)=>n+(done.items[i]?t[0]:0),0);
  topics.forEach(([time,title,page,action],i)=>{
    const row=tag('div','',ui.plan);
    const box=tag('input','',row);
    box.type='checkbox';box.checked=!!done.items[i];box.setAttribute('aria-label','完成'+title);
    box.onchange=()=>{done.items[i]=box.checked;writeLocal('plan',done);update();};
    tag('small',time+' 分',row);
    tag('button',title,row).onclick=()=>run(async()=>{await visit(page);await action?.();});
  });
  update();
}
