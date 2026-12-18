'use strict';
const ability=(()=>{
  const measures={
    L:['多益聽力','%',85,'聽力作答正確率'],R:['多益閱讀','%',85,'閱讀作答正確率'],
    grammar:['文法修正','次／百字',3,'一對一報告的文法修正次數，越少越好'],
    clarity:['跟讀吻合','%',90,'跟讀時辨識符合原句的字詞比例，受收音和辨識誤差影響'],
    depth:['技術英文','分',80,'七階段面試的技術深度評分，滿分 100'],
    impact:['成果表達','分',80,'面試中說明貢獻與成果的評分，滿分 100'],
    pace:['口說語速','字／分',115,'有收音的回答字數除以分鐘，請優先維持清晰'],
    wait:['平均接話','秒',2.5,'對方播放完畢到你開始說，越短越快，思考時間因題目而異'],
    fluency:['平均發言長度','字／次',18,'一對一與生活圈每次回答字數，僅供觀察表達長度'],
    weekly:['每週聽辨','%',85,'固定題型的每週新題首測，另列跟讀結果']
  };
  const lower=new Set(['grammar','wait']);
  function collect({sessions,exams,archive,shadow,rooms,events,weeks,ids,papers}){
    const data=[];
    function add(date,key,value,size=1){
      if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(value)&&Number.isFinite(size)&&size>0)
        data.push({date,key,value,size});
    }
    function mark(date,q,hit){
      if(q&&['L','R'].includes(q.mode))add(date,q.mode,hit?100:0);
    }
    for(const h of sessions)for(const r of h.responses||[])mark(h.day,ids.get(r.id),r.correct);
    for(const e of exams){
      if(e.kind==='short'||!Number.isFinite(e.finished))continue;
      const date=coachPlan.day(0,new Date(e.finished));
      (papers[e.form]||[]).forEach((q,i)=>mark(date,q,e.choices?.[i]===q.right));
    }
    for(const r of archive){
      const s=r.stats||{};
      add(r.date,'grammar',100*s.grammar,s.words);add(r.date,'pace',60*s.spoken,s.seconds);
      add(r.date,'fluency',s.words,s.turns);
    }
    for(const item of Object.values(shadow))for(const h of item.history||[])add(h.date,'clarity',h.matches*100,h.total);
    for(const e of events){
      add(e.date,'pace',60*e.words,e.seconds);add(e.date,'fluency',e.totalWords,e.turns);
      for(const v of e.waits||[])add(e.date,'wait',v/1000);
    }
    for(const room of rooms){
      if(room.circleSession)continue;
      const history=room.course?.history||[];
      for(const stage of history)for(const row of stage.scores||[]){
        if(['depth','impact'].includes(row.id))add(stage.day,row.id,row.score);
      }
      const batches=history.map(h=>[h.day,h.lines]);
      if(!room.course?.done)batches.push([null,room.lines]);
      for(const [date,lines] of batches)for(const l of lines||[]){
        if(l.speaker!=='You'||!l.duration)continue;
        add(l.date||date,'pace',60*l.text.split(/\s+/).length,l.duration);
        if(Number.isFinite(l.wait))add(l.date||date,'wait',l.wait/1000);
      }
    }
    for(const w of weeks){
      add(w.date,'weekly',100*w.correct,3);
      if(w.total)add(w.spokenDate||w.date,'clarity',100*w.matches,w.total);
    }
    return data.sort((a,b)=>a.date.localeCompare(b.date));
  }
  function snapshot(data,from,to){
    return Object.fromEntries(Object.keys(measures).map(key=>{
      const rows=data.filter(r=>r.key===key&&r.date>=from&&r.date<=to);
      const size=rows.reduce((n,r)=>n+r.size,0);
      return [key,{value:size?Math.round(10*rows.reduce((n,r)=>n+r.value,0)/size)/10:null,n:rows.length,size}];
    }));
  }
  function priorities(stats,goals){
    return Object.keys(measures).filter(k=>stats[k].value!==null).map(k=>{
      const gap=(goals[k]-stats[k].value)*(lower.has(k)?-1:1);
      return {k,gap:gap/Math.max(1,goals[k])};
    }).filter(r=>r.gap>0).sort((a,b)=>b.gap-a.gap).map(r=>r.k);
  }
  function monday(date){
    const d=new Date(date+'T12:00:00Z');
    d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
    return d.toISOString().slice(0,10);
  }
  return {collect,snapshot,priorities,measures,lower,monday};
})();
