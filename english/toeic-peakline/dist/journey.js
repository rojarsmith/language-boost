'use strict';
const journey=(()=>{
  const $=id=>document.getElementById(id);
  const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const btn=(text,fn)=>{const n=el('button',text);n.onclick=fn;return n;};
  const date=coachPlan.day,settings='peakline.goals.v1',weekKey='peakline.weeks.v1';
  function read(key,fallback){
    try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}
  }
  async function api(path,body){
    const r=await fetch('/studio/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Peakline':'studio'},body:JSON.stringify(body)});
    if(!r.ok)throw Error('本機服務未完成處理，請稍後重試。');
    return path==='room/speak'?r.blob():r.json();
  }
  const ids=new Map([...questions,...focusQuestions,...mockQuestions].map(q=>[q.id,q]));
  const papers={};
  for(const q of mockQuestions)(papers[q.id[1].toUpperCase()]??=[]).push(q);
  const goals=Object.fromEntries(Object.entries(ability.measures).map(([k,v])=>[k,v[2]]));
  Object.assign(goals,read(settings,{}));
  let archive=[],world,level='B1',focus='clarifying a detail',archiveNote='';
  const activities={
    L:['聽辨關鍵資訊','./#route','checking a detail you heard'],R:['閱讀條件與例外','./#review','explaining conditions and exceptions'],
    grammar:['口說文法複習','studio.html#coach-title','speaking in complete grammatical sentences'],
    clarity:['發音跟讀','listening.html#weaknesses','short phrases with clear word stress'],
    depth:['技術追問','room.html','explaining why a solution works'],impact:['成果表達','room.html','explaining your contribution and the result'],
    pace:['跟讀節奏','listening.html','speaking at a comfortable steady pace'],wait:['生活圈即時接話','#circle','acknowledging and replying promptly'],
    fluency:['延伸回答','studio.html','giving a reason and an example'],weekly:['每週聽辨','#weekly','confirming dates and locations']
  };
  function dashboard(){
    const rooms=[];
    try{
      for(const k of Object.keys(localStorage))if(k.startsWith('peakline.rooms.v1.'))rooms.push(read(k,{}));
    }catch{}
    const data=ability.collect({sessions:read('peakline-toeic-v1',{}).history||[],
      exams:read('peakline-timed-mock-v1',{}).results||[],archive,shadow:read('peakline:shadow:v1',{}),
      rooms,events:world.events.concat(read('peakline.life.v1',{}).events||[]),weeks:read(weekKey,[]),ids,papers});
    const days=+$('period').value,now=ability.snapshot(data,date(1-days),date()),
      old=ability.snapshot(data,date(1-days*2),date(-days));
    const grid=$('skillsGrid');grid.replaceChildren();
    const trend=Array.from({length:6},(_,i)=>{
      const from=date(-41+7*i),to=date(-35+7*i);
      return {from,to,stats:ability.snapshot(data,from,to)};
    });
    for(const [k,[name,unit,defaultGoal,info]] of Object.entries(ability.measures)){
      const first=data.find(d=>d.key===k)?.date;
      const base=first?ability.snapshot(data,first,date(6,new Date(first+'T12:00:00')))[k].value:null;
      const card=el('details'),summary=el('summary',name+' ＋'),v=now[k].value;
      summary.append(el('strong',v===null?'—':v+' '+unit));
      if(v!==null){
        const meter=el('progress');meter.max=1;meter.value=ability.lower.has(k)?Math.min(1,goals[k]/(v||.001)):Math.min(1,v/goals[k]);
        meter.setAttribute('aria-label',name+'目標達成度');summary.append(meter);
      }
      summary.append(el('small','前期 '+(old[k].value??'—')+' · 起始 '+(base??'—')+' · 目標 '+goals[k]));
      card.append(summary,el('p',info+'。本期 '+now[k].n+' 筆。'+(first?'起始週自 '+first+' 起。':'尚未累積紀錄。')));
      const chart=el('div');chart.className='historyBars';
      const max=Math.max(1,...trend.map(t=>t.stats[k].value||0));
      for(const t of trend){
        const row=el('div'),meter=el('meter'),v=t.stats[k].value;
        meter.max=max;meter.value=v||0;meter.setAttribute('aria-label',t.from+' 至 '+t.to);
        row.append(el('small',t.from.slice(5)),meter,el('small',v??'—'));chart.append(row);
      }
      card.append(el('p','近六週 · 每七天一組'),chart);grid.append(card);
    }
    const gaps=ability.priorities(now,goals);
    const rec=growth.recommend(archive);
    level=rec.level;focus=activities[gaps[0]||'weekly'][2];
    localStorage.setItem('peakline.focus.v1',JSON.stringify({level,focus}));
    queueMicrotask(()=>insights.update(data,archive,goals));
    $('advice').textContent='生活圈建議難度 '+level+' · '+rec.reason;
    $('sourceNote').textContent=archiveNote+' · 多人練習 '+rooms.length+' 場 · 生活圈 '+world.events.length+' 站。';
    const links=$('recommend');links.replaceChildren(el('strong',gaps.length?'依目標差距建議先練　':'建立新紀錄　'));
    for(const k of (gaps.length?gaps:['weekly','wait']).slice(0,3)){
      const a=el('a',activities[k][0]+' →');a.href=activities[k][1];a.className='go';links.append(a);
    }
    renderWorld();
  }
  function renderWorld(){
    const e=circle.story({...world,level,focus}),place=$('mission'),map=$('map');
    const select=el('select');select.setAttribute('aria-label','生活圈難度');
    select.add(new Option('自動 · '+level,'auto'));
    for(const l of growth.levels)select.add(new Option(l,l));
    select.value=world.manual||'auto';
    const go=btn('進入這一站 →',()=>{
      try{
        const state=circle.read();
        if(state.events.length!==world.events.length||state.id!==world.id)return location.reload();
        circle.save({...state,id:state.id||crypto.randomUUID(),manual:select.value,focus,level:select.value==='auto'?level:select.value});
        location.href='room.html#circle';
      }catch{$('warning').textContent='請先允許本機網站儲存資料。';}
    });
    go.className='go';
    place.replaceChildren(el('p','第 '+(1+Math.floor(e.n/8))+' 回 · '+e.time+' · 第 '+(e.i+1)+' / 8 站'),
      el('h2',e.place),el('p',e.summary+' '+e.complication),el('p',e.people.join(' · ')+' ｜ '+focus),select,go);
    if(e.past)place.append(el('p',e.past.friend+' 記得你曾提到「'+e.past.note+'」'));
    map.replaceChildren();
    for(const s of circle.scenes){
      const a=el('article');if(s.i===e.i)a.className='here';
      a.append(el('small',s.time+' · '+(s.i===e.i?'目前任務':s.i<e.i?'已完成':'接下來')),
        el('strong',s.place),el('small',s.people.join(' · ')),el('p',s.summary));
      map.append(a);
    }
    $('events').replaceChildren(...world.events.map((ev,i)=>{
      const s=circle.scenes[ev.i],p=el('p',ev.date+' · '+s.place+' · '+s.choices[ev.choice]+' · '+ev.turns+' 次發言');
      if(ev.note)p.append(el('span',' · '+ev.friend+' · '+ev.note),btn('忘記提示',()=>{
        const state=circle.read();if(state.id!==world.id)return location.reload();
        state.events[i].note='';circle.save(state);world=state;renderWorld();
      }));
      return p;
    }).reverse());
  }
  $('clear').onclick=()=>{
    if(confirm('移除此瀏覽器的生活圈進度、提示和統計？另存的對話不受影響。')){
      localStorage.removeItem(circle.store);location.reload();
    }
  };
  $('period').onchange=dashboard;
  $('goals').onclick=()=>{
    const form=$('goalsForm');form.hidden=!form.hidden;
    if(form.hidden)return;
    form.replaceChildren();
    const inputs={};
    for(const [k,[name,unit]] of Object.entries(ability.measures)){
      const label=el('label',name+' '),input=inputs[k]=el('input');
      input.type='number';input.required=true;input.min=.1;input.max=unit==='字／分'?350:100;input.step=.1;input.value=goals[k];
      label.append(input);form.append(label);
    }
    form.append(btn('儲存目標',()=>{
      for(const input of Object.values(inputs))if(!input.reportValidity())return;
      for(const [k,input] of Object.entries(inputs))goals[k]=+input.value;
      localStorage.setItem(settings,JSON.stringify(goals));form.hidden=true;dashboard();
    }));
  };
  async function init(){
    world=circle.read();
    const profile=localStorage.getItem('peakline:archive:profile');
    try{
      if(profile)archive=await api('archive',{action:'list',profile});
      archive.sort((a,b)=>b.ended-a.ended);archiveNote='一對一報告 '+archive.length+' 份';
    }catch{archiveNote='一對一報告暫時無法讀取';}
    dashboard();
    if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  init().catch(()=>{$('warning').textContent='無法讀取學習紀錄，請確認瀏覽器允許本機儲存。';});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  return {$,el,btn,date,read,api,weekKey,dashboard};
})();
