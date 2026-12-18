'use strict';
const life=(()=>{
  const key='peakline.life.v1';
  const pairs=['Jessica Lucy','Emily Sophie','Olivia Victoria','Grace Chloe','Rachel Nora','Ava Ella','Emma Zoe','Lily Mia'];
  const settings=[
    ['a delayed train','take a bus','wait for the train'],
    ['a sold-out concert','join the waitlist','pick another show'],
    ['a rainy picnic','move indoors','reschedule'],
    ['an overbooked restaurant','try another place','order takeout'],
    ['a supplier delay','split delivery','switch suppliers'],
    ['a demo outage','use a recording','fix it live'],
    ['a customer complaint','offer a refund','send a replacement'],
    ['a tight release deadline','reduce scope','delay release']
  ];
  const labels={experience:'興趣或經歷',promise:'待辦約定',completed:'已完成',correction:'英文修正'};
  const read=()=>JSON.parse(localStorage.getItem(key)||'{"people":{},"events":[]}');
  const save=s=>localStorage.setItem(key,JSON.stringify(s));
  const el=(tag,t)=>{const n=document.createElement(tag);n.textContent=t||'';return n;};
  const button=(t,fn)=>{const b=el('button',t);b.onclick=fn;return b;};
  let current=null, drafts=[];
  const profile=(s,name)=>s.people[current.lane+'/'+name]??={visits:0,notes:[],rate:1};
  function edit(name,fn){
    try{const state=read();fn(profile(state,name));save(state);profiles();}
    catch{$('lifeStatus').textContent='記憶未更新，請檢查儲存空間。';}
  }
  function profiles(){
    const box=$('profiles'),s=read();box.replaceChildren();
    for(const name of members){
      const p=profile(s,name),rate=el('select');
      for(const v of [.9,1,1.06])rate.add(new Option(v+' 倍速',v));
      rate.value=p.rate;rate.setAttribute('aria-label',name+' 語速');
      rate.onchange=()=>edit(name,x=>x.rate=+rate.value);
      const kept=p.notes.filter(n=>n.kind==='completed').length;
      box.append(el('h3',name+' · '+(p.visits>=5&&kept?'互信':p.visits>=3?'熟悉':p.visits?'認識':'初次見面')+' · '+p.visits+' 次 · 已完成 '+kept+' 項 '+(p.last||'')),rate);
      for(const note of p.notes){
        const row=el('div'),input=el('input');input.maxLength=130;input.value=note.text;
        const change=fn=>edit(name,x=>{const n=x.notes.find(v=>v.id===note.id);if(n)fn(n);});
        row.append(el('span',labels[note.kind]+' '),input,button('更新',()=>{if(input.value.trim())change(n=>n.text=input.value.trim());}),
          button(note.pin?'取消置頂':'置頂',()=>change(n=>n.pin=!n.pin)),
          button('忘記',()=>edit(name,x=>x.notes=x.notes.filter(n=>n.id!==note.id))));
        if(note.kind==='promise')row.append(button('已履約',()=>change(n=>n.kind='completed')));
        box.append(row);
      }
      box.append(button('重設 '+name+' 的關係',()=>{
        if(confirm('清除此角色的記憶、熟悉度與語速？共同決定仍會保留。')){
          const state=read();delete state.people[current.lane+'/'+name];save(state);profiles();
        }
      }));
    }
  }
  function relationship(speaker,answer){
    if(!current||mode()!==current.lane||!members.includes(speaker))return;
    const p=profile(read(),speaker);
    const prior=lines.findLast(l=>l.speaker===speaker)?.mood||p.mood;
    const mood=/\b(failed|lost|worried|sorry|stuck|upset)\b/i.test(answer)?'concern':
      /\b(won|passed|succeeded|excited|fixed)\b/i.test(answer)?'happy':
      prior==='concern'||prior==='happy'||p.visits>=3?'warm':'role';
    const memories=p.notes.filter(n=>n.kind!=='completed').sort((a,b)=>
      Number(!!b.pin)-Number(!!a.pin)||Number(b.kind==='promise')-Number(a.kind==='promise'))
      .slice(0,4).map(n=>n.kind+': '+n.text);
    return {speaker,lane:current.lane,visits:p.visits,kept:p.notes.filter(n=>n.kind==='completed').length,memories,mood};
  }
  function rate(line){
    if(!current||!members.includes(line.speaker))return 1;
    const p=profile(read(),line.speaker);
    return p.rate*($('expressive').checked?({concern:.96,happy:1.025,firm:.985}[line.mood]||1):1);
  }
  function update(){
    if(!current)return;
    $('setup').disabled=$('preset').disabled=$('save').disabled=true;
    $('pair').disabled=$('newPlot').disabled=!!busy||!!lines.length||!!stream;
    $('lifeFinish').disabled=$('extract').disabled=!!busy||!lines.some(l=>l.speaker==='You')||!lines.some(l=>l.speaker!=='You');
  }
  const ai=(kind,data,signal)=>request('room/companion',{kind,model:$('model').value,context:JSON.stringify(data)},signal);
  function choose(force=false){
    const i=+$('pair').value,day=circle.day(),s=read(),lane=i<2?'social':'meeting';
    const past=s.events.filter(e=>e.pair===i),last=past.at(-1);
    current={lane,i,day,n:past.length};
    $('preset').value=i<2?'11':'2';preset();members=pairs[i].split(' ');
    $('flow').value='natural';panel(2);
    $('environment').value=i<2?'cafe':'office';$('environment').dispatchEvent(new Event('change'));
    profiles();update();
    const seed=Math.floor(Date.parse(day)/86400000);
    const [setting,choiceA,choiceB]=settings[(i<2?0:4)+(seed+i+past.length)%4];
    const {level='B1',focus='asking for clarification'}=JSON.parse(localStorage.getItem('peakline.focus.v1')||'{}');
    const previous=last?.choice||'',stamp=[day,i,past.length,level,focus].join('/');
    const agreements=past.slice(-4).filter(e=>e.choice).length;
    const [rapport,direction]=!past.length?['首次合作','Introduce different perspectives.']:
      !previous?['尚待協調','Partners disagree politely about the unresolved issue. Invite a compromise.']:
      agreements>=3?['默契良好','The partners know each other well. Build on each other’s suggestions and share tasks.']:
      ['建立默契','The partners have made a decision together. Check how it worked out.'];
    function show(plot,source){
      current.plot=plot;
      const brief=(previous?'Last decision: '+previous+'. ':'')+plot.situation;
      $('scene').value=(direction+' '+brief+' Discuss '+plot.choiceA+' or '+plot.choiceB+'. Use '+level+' English. Practice '+focus+'. Ask one short question at a time.').slice(0,800);
      $('plot').textContent=source+' · '+level+' · '+members.join(' 和 ')+' '+rapport+' · '+plot.goal+'　'+brief;
      $('decision').replaceChildren(new Option('尚未決定',''),new Option(plot.choiceA,plot.choiceA),new Option(plot.choiceB,plot.choiceB));
    }
    current.model=$('model').value;
    if(!force&&s.cache?.[i]?.stamp===stamp&&s.cache[i].model===current.model)return show(s.cache[i].plot,'今日情境');
    show({situation:'You have '+(10+seed%41)+' minutes to deal with '+setting+'.',choiceA,choiceB,goal:'比較方案，提出理由。'},'備用情境');
    if(!current.model)return;
    run(async signal=>{
      $('lifeStatus').textContent='正在生成今日情境…';
      try{
        const plot=await ai('event',{day,level,focus,setting,context:lane==='meeting'?'workplace':'social',previous,direction,pair:members,recent:past.slice(-3).map(e=>e.situation)},signal);
        signal.throwIfAborted();
        const topic=setting.replace(/^an? /,'');
        if(!plot.situation.toLowerCase().includes(topic)||!plot.choiceA||!plot.choiceB||plot.choiceA===plot.choiceB||past.some(e=>e.situation===plot.situation))throw Error('本次使用備用情境。');
        plot.choiceA=plot.choiceA.slice(0,90);plot.choiceB=plot.choiceB.slice(0,90);
        show(plot,'本機 AI');
        const state=read();(state.cache??={})[i]={stamp,plot,model:$('model').value};save(state);
      }finally{if(!signal.aborted)$('lifeStatus').textContent='可以請主持人開場。';}
    });
  }
  function extract(){
    closeMic();drafts=[];$('drafts').replaceChildren();
    run(async signal=>{
      $('lifeStatus').textContent='整理中…';
      try{
        const replies=lines.filter(l=>l.speaker==='You').slice(-8).map(l=>l.text.slice(0,500));
        const notes=await ai('memory',replies,signal);signal.throwIfAborted();
        for(const [kind,label] of Object.entries(labels)){
          if(!notes[kind])continue;
          const input=el('input');input.value=notes[kind].slice(0,130);input.maxLength=130;
          const row=el('div');row.append(el('span',label),input);
          for(const name of members){
            const box=el('input'),tag=el('label');box.type='checkbox';tag.append(box,name);row.append(tag);
            drafts.push({box,input,kind,name});
          }
          $('drafts').append(row);
        }
        $('lifeStatus').textContent=drafts.length?'請檢查內容並勾選可記住的角色。':'沒有可整理的內容。';
      }catch{if(!signal.aborted)$('lifeStatus').textContent='整理失敗，可重試或略過。';}
    });
  }
  function finish(){
    closeMic();
    try{
      const s=read(),date=circle.day();
      if(s.events.filter(e=>e.pair===current.i).length!==current.n)throw Error();
      for(const name of members){
        const p=profile(s,name);
        p.last=date;p.visits++;p.mood=lines.findLast(l=>l.speaker===name)?.mood||'role';
        for(const d of drafts)if(d.name===name&&d.box.checked&&d.input.value.trim()){
          const text=d.input.value.trim();
          if(!p.notes.some(n=>n.text===text&&n.kind===d.kind))p.notes.unshift({id:crypto.randomUUID(),kind:d.kind,text});
        }
      }
      const answers=lines.filter(l=>l.speaker==='You'),spoken=answers.filter(l=>l.duration);
      const words=rows=>rows.reduce((n,l)=>n+l.text.trim().split(/\s+/).length,0);
      s.events.push({date,pair:current.i,choice:$('decision').value,situation:current.plot.situation,
        turns:answers.length,totalWords:words(answers),seconds:spoken.reduce((n,l)=>n+l.duration,0),
        words:words(spoken),waits:spoken.map(l=>l.wait).filter(Number.isFinite)});
      save(s);location.href='journey.html#life';
    }catch{$('lifeStatus').textContent='未保存，請檢查空間或其他分頁的進度。';}
  }
  function enter(){
    $('lifeCard').hidden=false;
    $('pair').replaceChildren(...pairs.map((v,i)=>new Option((i<2?'生活':'工作')+' · '+v,i)));
    $('pair').value=Math.floor(Date.parse(circle.day())/86400000)%8;
    $('pair').onchange=()=>choose();$('newPlot').onclick=()=>choose(true);
    $('extract').onclick=extract;$('lifeFinish').onclick=finish;
    choose();
  }
  function leave(){current=null;drafts=[];$('drafts').replaceChildren();$('profiles').replaceChildren();$('lifeCard').hidden=true;}
  function ready(){
    if(current&&!lines.length&&!busy&&!stream&&$('model').value&&current.model!==$('model').value)choose();
  }
  return {enter,leave,update,rate,relationship,ready};
})();
