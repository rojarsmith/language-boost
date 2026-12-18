'use strict';
const training=(()=>{
  const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{};}catch{return {};}};
  const due=bank=>Object.entries(bank||{}).filter(([,v])=>v?.due&&v.due<=day()).sort((a,b)=>a[1].due.localeCompare(b[1].due));
  const store='peakline.training.v1';
  function mount(){
    if(location.origin!=='http://127.0.0.1:8765')return;
    const panel=el('section');panel.className='panel training';panel.id='training';
    main.querySelector('.stats')?.after(panel);
    const settings=read(store);
    const priority=j=>j.preparation?.date>=day()?j.preparation.date:'9999';
    let jobs=[];
    try{jobs=Object.keys(localStorage).filter(id=>id.startsWith('peakline.rooms.v1.')).map(id=>[id,read(id)])
      .filter(([,j])=>j.mode==='interview').sort((a,b)=>priority(a[1]).localeCompare(priority(b[1])));}catch{}
    const header=el('div'),summary=el('p'),list=el('div'),bar=el('progress'),budget=el('select'),job=el('select'),note=el('small');
    header.className='trainingHead';
    for(const n of [15,30,45,60,90])budget.add(new Option(n+' 分鐘',n));
    budget.value=[15,30,45,60,90].includes(settings.minutes)?settings.minutes:45;
    job.add(new Option('依最近面試日安排',''));
    for(const [id,item] of jobs)job.add(new Option(item.title,id));
    if(jobs.some(([id])=>id===settings.job))job.value=settings.job;
    budget.setAttribute('aria-label','每日英文時間');job.setAttribute('aria-label','特訓職缺');
    header.append(el('h2','每日英文特訓'),budget,job);
    bar.setAttribute('aria-label','今日已完成分鐘');
    panel.append(header,summary,bar,list,note);
    const links=el('div'),skills=el('a','能力成長與每週基準測驗 →'),world=el('a','進入英文生活圈 →');
    skills.href='journey.html';world.href='journey.html#circle';
    skills.className=world.className='action light';links.append(skills,world);panel.append(links);
    const checked=settings.day===day()?settings.checked||{}:{};
    function save(){
      try{localStorage.setItem(store,JSON.stringify({minutes:+budget.value,job:job.value,day:day(),checked}));}
      catch{note.textContent='瀏覽器無法保留勾選紀錄。';}
    }
    function draw(){
      const [id,item]=jobs.find(([k])=>k===job.value)||jobs[0]||['',{}];
      const weak=due(item.course?.weak),audio=(item.dueAudio||[]).filter(d=>d<=day()).length;
      const date=item.preparation?.date,urgent=date&&date>=day()&&date<=day(7);
      const mistakes=reviewIds().filter(k=>reviewQueue[k].due<=day());
      const spoken=due(read('peakline:coach:v1')),sounds=due(read('peakline:shadow:v1'));
      const mode=mistakes.length?'review':!diagnosed()?'diagnosis':dailyModes().find(m=>!completedToday(m))||'mix';
      const target=spoken[0]?.[0],skill=coachPlan.skills[target]?.[0];
      const tasks=[
        ['toeic','多益聽讀',mistakes.length?'複習 '+mistakes.length+' 道到期錯題':trainingNames[mode],2+Math.min(3,mistakes.length),()=>start(mode)],
        ['speak','日常口說',skill?'用「'+skill+'」完成 '+spoken[0][1].next+' 的情境題':'用英文聊今天的安排，再請教練修正',2+Math.min(3,spoken.length),'studio.html'+(skill?'#coach-title':'')],
        ['shadow','聽力與發音',sounds.length?'重聽並跟讀 '+sounds.length+' 句到期弱點':'選一句私人教材，模仿重音與語調',1+Math.min(2,sounds.length),'listening.html#weaknesses'],
        ['job-'+id,'面試特訓',[date&&date>=day()?date+' 面試':'',weak[0]?.[1].tip||'用具體例子交代個人貢獻',audio?audio+' 段錄音到期':''].filter(Boolean).join(' · '),
          2+Math.min(3,weak.length+audio)+(urgent?4:0),'room.html']
      ];
      const priority=read('peakline.priority.v1');
      if(priority.day===day()&&tasks[priority.task]){
        const task=tasks[priority.task];
        task[3]+=3;
        task[2]='成效回顧建議加強'+priority.label+' · '+task[2];
      }
      tasks.sort((a,b)=>b[3]-a[3]);
      const weight=tasks.reduce((n,t)=>n+t[3],0),minutes=+budget.value;
      let spent=0;
      for(const t of tasks){t[5]=2+Math.floor((minutes-8)*t[3]/weight);spent+=t[5];}
      for(let i=0;i<minutes-spent;i++)tasks[i][5]++;
      function progress(){
        bar.max=minutes;bar.value=tasks.reduce((n,t)=>n+(checked[t[0]]?t[5]:0),0);
        summary.textContent=day()+' · 已勾選 '+bar.value+' / '+minutes+' 分鐘'+(item.title?' · '+item.title:'');
      }
      list.replaceChildren();
      for(const [key,title,desc,,action,time] of tasks){
        const row=el('div'),label=el('label'),tick=el('input'),link=el(typeof action==='string'?'a':'button','開始 →');
        tick.type='checkbox';tick.checked=!!checked[key];tick.onchange=()=>{checked[key]=tick.checked;save();progress();};
        label.append(tick,el('strong',title+' · '+time+' 分'));
        if(typeof action==='string'){
          link.href=action;
          if(action==='room.html'&&id)link.onclick=()=>sessionStorage.setItem('peakline.training.open',id);
        }else link.onclick=action;
        link.className='text-btn';row.append(label,el('span',desc),link);list.append(row);
      }
      note.textContent='依到期弱點與面試日期分配時間。練完請勾選，隔天自動更新。';
      progress();
    }
    budget.onchange=job.onchange=()=>{save();draw();};draw();
  }
  return {mount};
})();
