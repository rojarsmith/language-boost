'use strict';
const immersion=(()=>{
  const el=id=>document.getElementById(id);
  const node=(tag,text)=>{
    const n=document.createElement(tag);
    n.textContent=text;
    return n;
  };
  function button(text,fn){
    const b=node('button',text);
    b.type='button';
    b.onclick=fn;
    return b;
  }
  const prefix='peakline:english:';
  function read(key,fallback){
    try{return JSON.parse(localStorage.getItem(prefix+key)??'null')??fallback}
    catch{return fallback}
  }
  function save(key,value){
    try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}
    catch{el('save-note').textContent='瀏覽器空間不足或未允許儲存。';return false}
  }
  const mode=el('subtitle'),auto=el('autosave'),warm=el('prewarm');
  const subtitles=new Map(),samples=[],liveSamples=[];
  let helper,manualRow,sessionId,restoring=false,warming,warmTimer;
  const captions=()=>{
    for(const [row,state] of subtitles){
      const shown=mode.value==='now'||(mode.value==='delay'&&state.delayed)||
        (mode.value==='twice'&&state.count>=2)||(mode.value==='off'&&state.revealed);
      state.p.hidden=state.translate.hidden=!shown;
      state.reveal.hidden=mode.value!=='off';
      state.reveal.textContent=shown?'收起字幕':'顯示字幕';
      state.note.hidden=shown;
      state.note.textContent=mode.value==='twice'?'已聽完 '+state.count+' / 2 次':mode.value==='delay'?'字幕稍後顯示':'字幕已隱藏';
    }
  };
  function caption(row,p,line){
    const state={p,count:0,delayed:false,revealed:false,note:node('small','')};
    state.translate=button('翻譯與文法',()=>study('translate',line));
    state.reveal=button('顯示字幕',()=>{state.revealed=!state.revealed;captions()});
    p.replaceChildren(...line.split(/([a-zA-Z]+(?:['’-][a-zA-Z]+)*)/).map((part,i)=>{
      if(i%2===0) return document.createTextNode(part);
      const word=button(part,()=>study('word',line,part));
      word.className='lookup';
      return word;
    }));
    row.append(state.reveal,state.note,state.translate);
    subtitles.set(row,state);
    state.timer=setTimeout(()=>{state.delayed=true;captions()},3000);
    captions();
  }
  function listened(row){
    const state=subtitles.get(row);
    if(state){state.count++;captions()}
  }
  function close(){
    helper?.abort();
    el('tutor-box').hidden=true;
    el('help-text').textContent='';
    el('add-card').hidden=true;
  }
  function clear(){
    for(const state of subtitles.values())clearTimeout(state.timer);
    subtitles.clear();
    manualRow=null;
    close();
    cancelWarm();
  }
  function cards(){
    const items=read('cards',[]).sort((a,b)=>a.due.localeCompare(b.due));
    const list=el('card-list');
    el('card-title').textContent='單字複習 · 今日 '+items.filter(c=>c.due<=coachPlan.day()).length+' / 共 '+items.length;
    list.replaceChildren();
    for(const item of items){
      const box=node('details','');
      box.append(node('summary',item.term+' · '+item.due),node('p',item.text));
      const update=correct=>{
        if(item.due>coachPlan.day())return;
        item.step=correct?Math.min(4,item.step+1):0;
        item.due=coachPlan.day([1,3,7,14,30][item.step]);
        save('cards',items);cards();
      };
      if(item.due<=coachPlan.day()) box.append(button('記得',()=>update(true)),button('再練習',()=>update(false)));
      box.append(button('移除',()=>{save('cards',items.filter(x=>x!==item));cards()}));
      list.append(box);
    }
  }
  async function study(action,sentence,term=''){
    if(!sentence)return;
    if(typeof session!=='undefined'&&session&&!session.held) el('hold').click();
    opener?.abort();
    close();
    const signal=(helper=new AbortController()).signal;
    el('tutor-box').hidden=false;
    const box=el('help-text'),add=el('add-card');
    box.textContent='本機老師正在整理…';
    try{
      const data=await post('study',{action,sentence,term,level:journal.level()},signal);
      if(signal.aborted)return;
      box.textContent=(term?term+' · ':'')+data.text;
      if(term){
        add.hidden=false;add.disabled=false;add.textContent='加入單字複習';
        add.onclick=()=>{
          const items=read('cards',[]).filter(i=>i.term.toLowerCase()!==term.toLowerCase());
          items.push({term,text:data.text,step:0,due:coachPlan.day(1)});
          add.textContent=save('cards',items)?'已加入明日複習':'無法儲存';
          cards();
        };
      }
    }catch(e){if(!signal.aborted)box.textContent=e.message}
  }
  function controls(){
    for(const id of ['rescue','close-help','add-card'])el(id).disabled=false;
    for(const b of document.querySelectorAll('.lookup'))b.disabled=false;
    for(const state of subtitles.values())state.reveal.disabled=state.translate.disabled=false;
  }

  function sessions(){
    const list=el('sessions');
    list.replaceChildren();
    const items=read('sessions',[]);
    for(const item of items){
      const row=node('div','');
      row.append(node('p',item.role+' · '+item.title+' · '+item.coach.samples.length+' 輪 · '+new Date(item.time).toLocaleString('zh-TW')));
      row.append(button('續練',()=>{
        if(busy||sessionId===item.id)return;
        if(historyLines.length>1&&!confirm('結束並分析目前對話，再繼續這份存檔？'))return;
        const next=people.find(p=>p.name===item.role);
        if(!next?.scenes[item.scene])return;
        restoring=true;
        try{
          choose(next,null,item.scene);
          clear();
          log.replaceChildren();
          historyLines=[];
          for(const [i,line] of item.lines.entries())append(line,!!(i%2),item.tones[i]);
          coach.restore(structuredClone(item.coach));
          sessionId=item.id;
          lock(false,'已恢復對話，可直接接續回答。');
          el('save-note').textContent='已接續 '+item.role+' 的對話，結束分析後會移除此存檔。';
          log.focus();
        }finally{restoring=false}
      }),button('刪除',()=>{
        if(!confirm('刪除這份本機對話存檔？'))return;
        if(sessionId===item.id)sessionId=null;
        save('sessions',read('sessions',[]).filter(x=>x.id!==item.id));sessions();
      }));
      list.append(row);
    }
  }
  function persist(force=false){
    if(!force&&!auto.checked&&!sessionId)return false;
    const snapshot=coach.snapshot();
    if(!snapshot?.samples.length||snapshot.target||interviewing()){
      if(force)el('save-note').textContent='請先在一般情境完成至少一輪。';
      return false;
    }
    const item={id:sessionId||crypto.randomUUID(),role:person.name,scene:scene.selectedIndex,
      title:el('topic').textContent,lines:historyLines,tones:[...log.children].map(r=>r.dataset.tone||'role'),
      time:Date.now(),coach:snapshot};
    if(!save('sessions',[item,...read('sessions',[]).filter(x=>x.id!==item.id)]))return false;
    sessionId=item.id;sessions();
    if(busy)el('sessions').querySelectorAll('button').forEach(b=>b.disabled=true);
    el('save-note').textContent='已在此瀏覽器保存 '+snapshot.samples.length+' 輪。';
    return true;
  }
  function ended(){
    if(sessionId){
      save('sessions',read('sessions',[]).filter(x=>x.id!==sessionId));
      sessionId=null;sessions();
      el('save-note').textContent='對話已結束，存檔已移除。';
    }
  }
  function pause(){
    if(!persist(true))return;
    if(session)hangup('已關閉麥克風並保存對話。',true);
    sessionId=null;
    coach.begin(null);
    reset();
  }

  function latency(ms,liveMs){
    samples.push(Math.round(ms));
    if(samples.length>30)samples.shift();
    const sorted=samples.slice().sort((a,b)=>a-b);
    const pct=n=>sorted[Math.ceil(sorted.length*n)-1];
    el('latency').textContent='近 '+samples.length+' 輪 · P50 '+pct(.5)+' ms · P95 '+pct(.95)+' ms（送出文字到預計播放首段，含語意等待）';
    if(liveMs!=null){
      liveSamples.push(Math.round(liveMs));
      if(liveSamples.length>30)liveSamples.shift();
    }
    if(liveSamples.length){
      const ordered=liveSamples.slice().sort((a,b)=>a-b);
      const quantile=n=>ordered[Math.ceil(ordered.length*n)-1];
      el('latency').textContent+='\n通話停頓至播放估計 · P50 '+quantile(.5)+' ms · P95 '+quantile(.95)+' ms（含辨識與等待）';
    }
  }
  async function runtime(){
    try{
      const r=await post('runtime',{});
      const gpu=r.gpu;
      el('gpu-info').textContent=(gpu?gpu.name+' · 剩餘 '+gpu.free+' / '+gpu.total+' MiB · 使用率 '+gpu.util+'%':'無法讀取 GPU')+
        '\n語音與分析模型 · '+(r.models.join('、')||'未載入')+'\n串流快取 '+r.cache+' 句 · 命中 '+r.hits+' 次'+(r.busy?' · 處理中':'');
      return Object.keys(r.loaded);
    }catch(e){el('gpu-info').textContent=e.message;return []}
  }
  function cancelWarm(){clearTimeout(warmTimer);warming?.abort()}
  function schedule(){
    cancelWarm();
    if(!warm.checked||busy||document.hidden||interviewing()||engine.value==='kokoro'||historyLines.length!==1)return;
    const accent=engine.value==='qwen'&&dialect.value!=='role'?{accent:dialect.value,strength:el('strength').value}:{};
    const role=person;
    const lines=[[historyLines.at(-1),log.lastElementChild?.dataset.tone||'role'],['Could you tell me more?','warm']];
    warmTimer=setTimeout(async()=>{
      if(busy||person!==role||document.hidden||!player.paused||answer.value)return;
      const signal=(warming=new AbortController()).signal;
      try{
        for(const [text,tone] of lines){
          if(signal.aborted||busy)return;
          el('warm-status').textContent='正在準備 '+role.name+' 的語音…';
          const stream=await post('stream',{engine:'fixed',text,voice:role.voice,mood:mood.value==='auto'?tone:mood.value,...accent},signal);
          for await(const _ of stream){if(signal.aborted)return}
        }
        el('warm-status').textContent='開場與常用句已準備好。';
      }catch(e){if(!signal.aborted)el('warm-status').textContent=e.message}
    },3500);
  }
  function init(){
    ambience.attach(player);
    player.addEventListener('ended',()=>listened(manualRow));
    mode.value=read('subtitle','now');
    mode.onchange=()=>{save('subtitle',mode.value);captions()};
    auto.checked=read('auto',false);
    auto.onchange=()=>{save('auto',auto.checked);if(auto.checked)persist();else sessionId=null};
    warm.checked=read('warm',false);
    warm.onchange=()=>{save('warm',warm.checked);schedule()};
    el('pause-save').onclick=pause;
    el('rescue').onclick=()=>study('hint',historyLines.at(-1));
    el('close-help').onclick=close;
    el('performance-panel').ontoggle=()=>{if(el('performance-panel').open)runtime()};
    el('refresh-gpu').onclick=runtime;
    el('release-gpu').onclick=async()=>{
      cancelWarm();
      try{
        await post('release',{});
        for(const value of voices.values())URL.revokeObjectURL(value.url);
        voices.clear();await runtime();
        el('warm-status').textContent='語音模型與快取已釋放。';
      }catch(e){el('warm-status').textContent=e.message}
    };
    el('benchmark').onclick=async()=>{
      const target=el('comparison');
      target.textContent='同題測試 · 請客戶延後兩天交付';
      const names=await runtime();
      if(!names.length)target.append(node('p','LM Studio 尚未載入模型。'));
      for(const name of names){
        try{
          const data=await post('benchmark',{name});
          target.append(node('p',name+' · '+data.ms+' ms\n'+data.text));
        }catch(e){target.append(node('p',e.message))}
      }
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelWarm()});
    sessions();cards();
  }
  return {init,caption,listened,controls,clear,latency,persist,ended,schedule,cancelWarm,
    manual(row){manualRow=row},get restoring(){return restoring},get saved(){return !!sessionId}};
})();
