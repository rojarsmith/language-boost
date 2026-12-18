'use strict';
const insights=(()=>{
  const pref='peakline.analyst.v1',cache='peakline.analysis.v1',plan='peakline.priority.v1';
  const get=id=>document.getElementById(id);
  const select=get('analyst'),output=get('analysis');
  let context,revision=0;
  const date=coachPlan.day;
  function period(data,goals,days){
    const recent=ability.snapshot(data,date(1-days),date()),previous=ability.snapshot(data,date(1-2*days),date(-days));
    const metrics={},flat=[],gaps=ability.priorities(recent,goals).filter(k=>recent[k].n>=3);
    for(const [k,now] of Object.entries(recent)){
      const old=previous[k];
      if(!now.n&&!old.n)continue;
      const enough=now.n>=3&&old.n>=3;
      const change=enough?+(now.value-old.value).toFixed(1):null;
      if(enough&&Math.abs(change)<=goals[k]*.02&&gaps.includes(k))flat.push(k);
      metrics[k]={unit:ability.measures[k][1],current:now.value,n:now.n,previous:old.value,previousN:old.n,change,goal:goals[k]};
    }
    return {metrics,flat,spokenMinutes:[recent,previous].map(s=>+(s.pace.size/60).toFixed(1)),
      gaps};
  }
  function render(result){
    output.replaceChildren();
    for(const [k,title] of Object.entries({week:'本週',month:'本月',exercise:'練習方式',test:'換題驗證'})){
      const p=document.createElement('p');
      const value=k==='test'&&!/^[a-z][^\u3400-\u9fff]*\?$/i.test(result[k])?
        'What changed in your plans today, and how did you respond?':result[k];
      p.textContent=title+' · '+value;output.append(p);
    }
  }
  async function analyse(force=false){
    const id=++revision,model=select.value;
    localStorage.removeItem(plan);
    if(!model||!context){output.textContent='';return;}
    if(!Object.keys(context.month.metrics).length)return output.textContent='尚無近期資料，先完成一場練習。';
    const raw=JSON.stringify(context);
    const apply=result=>{
      const k=context.priorities.includes(result?.priority)?result.priority:context.priorities[0];
      if(k){
        const task=['L','R','weekly'].includes(k)?0:['pace','clarity'].includes(k)?2:['depth','impact'].includes(k)?3:1;
        localStorage.setItem(plan,JSON.stringify({day:date(),task,label:ability.measures[k][0]}));
      }
    };
    apply(null);
    try{
      const saved=JSON.parse(localStorage.getItem(cache)||'null');
      if(!force&&saved?.model===model&&saved.raw===raw){render(saved.result);apply(saved.result);return;}
      output.textContent='本機模型分析中…';
      const result=await journey.api('room/companion',{kind:'analysis',model,context:raw});
      if(id!==revision)return;
      localStorage.setItem(cache,JSON.stringify({raw,model,result}));render(result);apply(result);
    }catch{if(id===revision)output.textContent='本機 AI 暫時無法分析。若有足夠樣本，今日特訓仍依目標差距調整。';}
  }
  function update(data,archive,goals){
    const week=period(data,goals,7),month=period(data,goals,30),skills={};
    for(const r of archive)if(r.date>=date(-29)&&r.date<=date()){
      for(const [k,n] of Object.entries(r.stats?.skills||{}))if(Object.hasOwn(coachPlan.skills,k)&&Number.isFinite(n))skills[k]=(skills[k]||0)+n;
    }
    const recurring=Object.keys(skills).filter(k=>skills[k]>=3);
    const priorities=[...new Set([...week.gaps,...month.gaps])];
    context={day:date(),week,month,recurring,priorities,lowerIsBetter:['grammar','wait'],
      questionTopic:'Ask a realistic workplace or daily planning question that requires giving a reason and an example.'};
    const names=keys=>keys.map(k=>ability.measures[k][0]).join('、');
    get('patterns').textContent=[week,month].map((p,i)=>(i?'近 30 天':'近 7 天')+' 錄音 '+p.spokenMinutes[0]+' 分鐘（前期 '+p.spokenMinutes[1]+'）'+
      (p.flat.length?'，未達標且變化小於等於目標 2% 的項目有'+names(p.flat):'')).join('。')+
      '。兩期各至少三筆才比較。'+(recurring.length?'近月重複三次以上的修正有'+recurring.map(k=>coachPlan.skills[k][0]).join('、')+'。':'')+
      (priorities.length?'建議先練'+names(priorities.slice(0,2))+'。':'');
    analyse();
  }
  select.onchange=()=>{localStorage.setItem(pref,select.value);localStorage.removeItem(cache);analyse();};
  get('analyse').onclick=()=>analyse(true);
  const model=localStorage.getItem(pref);
  if(model)select.add(new Option(model,model,true,true));
  get('scanAnalyst').onclick=async()=>{
    try{
      const {models}=await (await fetch('/studio/room')).json();
      const saved=select.value;
      select.replaceChildren(new Option('關閉',''));
      for(const name of new Set([...models,saved].filter(Boolean)))select.add(new Option(name,name));
      select.value=saved;
      get('scanAnalyst').textContent=models.length?'更新模型清單':'未找到模型，重新載入';
    }catch{get('scanAnalyst').textContent='無法讀取，重試';}
  };
  return {update,period};
})();
