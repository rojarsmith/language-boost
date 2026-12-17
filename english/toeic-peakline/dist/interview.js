'use strict';
// Kept inside the selected room's opt-in snapshot. No shared applicant profile.
const interview=(()=>{
  const stages=[
    ['招募初談','Sophie Olivia','Explore motivation, relevant experience and the target job.'],
    ['行為面試','Olivia Sophie','Ask for a STAR example of conflict, teamwork or leadership.'],
    ['技術面試','Rachel Chloe','Test the most relevant technical claim, its baseline, method and measurable result.'],
    ['系統設計','Nora Lily','Set a realistic system design problem from the JD. Explore constraints, scaling and failure modes.'],
    ['多人面試','Rachel Olivia Victoria','Cross-check a specific earlier answer from technical, team and delivery perspectives.'],
    ['主管面談','Victoria Ella','Probe ownership, prioritization, tradeoffs and business value.'],
    ['薪資協商','Sophie Olivia','Practice negotiating compensation, scope and benefits. Use hypothetical terms only, never invent an actual offer.']
  ];
  const labels={grammar:'文法',star:'STAR 結構',depth:'技術深度',fit:'職缺契合',impact:'成果說服力',consistency:'前後一致',relevance:'切題度'};
  const coaches=['Emily Jessica','Jessica Emily','Rachel Chloe','Victoria Ava','Nora Mia Olivia','Sophie Rachel'];
  const contexts=['guided rephrasing','an informal explanation over dinner','a technical deep dive','an executive briefing','a skeptical panel','a different hypothetical role'];
  const intervals=[1,1,2,3,7,16];
  const day=(offset=0)=>{
    const d=new Date();d.setDate(d.getDate()+offset);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node;};
  let state=null;
  function begin(){
    if(!$('resume').value.trim()||!$('jd').value.trim()){
      $('profile').open=true;status('請先填入英文履歷和 JD。');
      $(!$('resume').value.trim()?'resume':'jd').focus();return;
    }
    stop();closeMic();
    state={stage:0,history:[],weak:{},context:$('scene').value,drill:null,done:false};
    enter();
  }
  function enter(){
    prep.clearFocus();
    stop();closeMic();lines=[];round=0;report='';$('answer').value='';
    resetTiming();
    takes.discard();takes.release();
    $('answer').disabled=false;
    const drill=state.weak[state.drill];
    const [name,team,goal]=stages[state.stage];
    members=(drill?coaches[drill.step]:team).split(' ');
    const instruction=drill?'Train '+state.drill+' in '+contexts[drill.step]+'. Ask for a new example without attributing unverified experience. Focus: '+drill.tip:
      'Stage '+(state.stage+1)+'/7. '+goal;
    $('scene').value=(instruction+'\n'+state.context).slice(0,800);
    panel(drill?1:state.stage===4?2:1);draw();
    $('dashboard').scrollIntoView({block:'start'});
    status((drill?'特訓 · '+labels[state.drill]:name)+'，請按開場或直接回答。');
  }
  function prior(){
    if(!state)return '';
    const drill=state.weak[state.drill];
    const claims=state.history.filter(h=>!h.drill).map(h=>{
      const answers=h.lines.filter(l=>l.speaker==='You');
      const pick=answers.find(a=>/\d/.test(a.text))||answers.at(-1);
      return (h.stage+1)+'. '+pick.text.slice(0,165);
    });
    if(drill)claims.unshift('Practice example: '+drill.answer.slice(0,170));
    return claims.join('\n').slice(0,1400);
  }
  function record(result){
    const now=day(),target=state.drill;
    const rows=result.scores.filter(r=>labels[r.id]&&(r.id!=='consistency'||state.history.length));
    if(!rows.length||target&&!rows.some(r=>r.id===target))throw Error('尚未取得目標能力評分，請補充回答後再評。');
    for(const row of rows){
      if(target&&row.id!==target)continue;
      let w=state.weak[row.id];
      if(!w&&row.score>=80)continue;
      if(!w)w=state.weak[row.id]={step:0,due:day(1),attempts:0};
      Object.assign(w,row);
      if(target){
        w.attempts++;
        if(row.score>=80)w.step++;
        else w.step=0;
        w.due=w.step===intervals.length?null:day(intervals[w.step]);
      }else if(!w.due&&row.score<80){w.step=0;w.due=day(1);}
    }
    state.history.push({stage:state.stage,drill:target,day:now,scene:$('scene').value,lines:[...lines],...result,scores:rows});
    state.done=true;
    prep.daily();
    report='英文改寫\n'+result.revision+'\n\n下一題\n'+result.next;
    draw();
    status('已完成本輪評估。請按儲存以保留進度與複習日期。');
    $('dashboard').scrollIntoView({block:'start'});
  }
  function advance(){
    if(!state.done)return;
    if(state.drill){
      state.drill=null;
      const last=state.history.filter(h=>!h.drill).at(-1);
      lines=[...last.lines];report=last.revision+'\n\n'+last.next;
      members=stages[state.stage][1].split(' ');
      $('scene').value=last.scene||stages[state.stage][2];
      panel();draw();return;
    }
    if(state.stage<6){state.stage++;state.done=false;enter();}
  }
  function render(){
    $('beginCourse').hidden=!!state||mode()!=='interview'||!!lines.length;
    $('beginCourse').disabled=!!busy||!members.length;
    $('dashboard').hidden=!state;
    $('report').textContent=state?'完成本輪並評分':'結束並產生報告';
    if(!state){
      for(const id of ['archive','practice','metrics','delivery','phase'])$(id).replaceChildren();
      return;
    }
    $('setup').disabled=true;
    if(state.done)for(const id of ['mic','send','start','report','answer'])$(id).disabled=true;
    $('advance').hidden=!state.done||(!state.drill&&state.stage===6);
    $('advance').disabled=!!busy;
    $('advance').textContent=state.drill?'返回面試紀錄':'進入下一階段';
    $('phase').textContent=state.drill?'特訓 · '+labels[state.drill]:
      state.done&&state.stage===6?'七階段已完成':(state.stage+1)+' / 7　'+stages[state.stage][0];
    $('steps').replaceChildren(...stages.map(([name],i)=>{
      const li=el('li',(state.history.some(h=>!h.drill&&h.stage===i)?'✓ ':'')+name);
      if(i===state.stage)li.setAttribute('aria-current','step');
      return li;
    }));
    const history=state.history,all=history.flatMap(h=>h.scores);
    $('metrics').replaceChildren();
    for(const [id,label] of Object.entries(labels)){
      const attempts=all.filter(a=>a.id===id),r=attempts.at(-1);
      if(!r){$('metrics').append(el('p',label+' · 待評'));continue;}
      const detail=el('details','');
      const trend=attempts.slice(-4).map(a=>a.score).join(' → ');
      detail.append(el('summary',label+' · '+trend),el('blockquote',r.answer),el('p',r.why),el('p',r.tip));
      $('metrics').append(detail);
    }
    const spoken=history.flatMap(h=>h.lines).filter(l=>l.speaker==='You'&&l.duration);
    $('delivery').textContent=spoken.length?'錄音語速約 '+Math.round(spoken.reduce((n,l)=>n+l.text.split(/\s+/).length,0)*60/spoken.reduce((n,l)=>n+l.duration,0))+' 字／分（含停頓）':'語速待測，請用麥克風回答。';
    const waits=spoken.map(l=>l.wait).filter(Number.isFinite);
    if(waits.length)$('delivery').append('　平均接話時間 '+(waits.reduce((a,b)=>a+b)/waits.length/1000).toFixed(1)+' 秒（從播放完畢到你開始說話）。');
    $('practice').replaceChildren();
    const cards=Object.values(state.weak).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'));
    if(!cards.length)$('practice').append(el('p','有低於 80 分的項目時會自動排入特訓。'));
    for(const card of cards){
      const b=button(labels[card.id]+' · '+(card.due?coaches[card.step].split(' ')[0]+' · '+(card.due<=day()?'今日複習':card.due):'已掌握'),()=>{
        state.drill=card.id;state.done=false;enter();
      });
      b.disabled=!!busy||!!state.drill||!card.due||!state.done;
      $('practice').append(b,el('p',card.tip));
    }
    $('archive').replaceChildren();
    for(const h of history.slice().reverse()){
      const item=el('details','');
      item.append(el('summary',h.day+' · '+(h.drill?'特訓 '+labels[h.drill]:stages[h.stage][0])));
      for(const l of h.lines){
        item.append(el('p',l.speaker+'　'+l.text));
        if(l.refs?.length)item.append(career.citations(l.refs));
      }
      for(const r of h.scores)item.append(el('strong',labels[r.id]+' '+r.score),el('blockquote',r.answer),el('p',r.why+' '+r.tip));
      item.append(el('p',h.revision),el('p',h.next));$('archive').append(item);
      for(const c of h.checks||[])item.append(el('strong',c.kind),el('blockquote',c.answer),el('p',c.quote),el('p',c.reason),el('p',c.question));
    }
  }
  document.getElementById('beginCourse').onclick=begin;document.getElementById('advance').onclick=advance;
  function due(course,audio=[]){
    return Object.values(course?.weak||{}).filter(w=>w.due&&w.due<=day()).length+audio.filter(d=>d<=day()).length;
  }
  return {render,prior,record,due,get state(){return state;},restore(s){state=s||null;$('answer').disabled=false;}};
})();
