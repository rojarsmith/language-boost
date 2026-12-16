'use strict';
// Keep private sentences and audio out of the review store. Resolve words by source index.
const shadowPlan=(()=>{
  const key='peakline:shadow:v1';
  const labels={missing:'可能漏讀',extra:'可能多讀',changed:'辨識不同',sound:'發音待確認',
    weak:'重音偏弱',strong:'重音偏強',ending:'句尾語調'};
  function ending(result) {
    const a=result.reference.ending,b=result.take.ending;
    return a!=null && b!=null && Math.abs(a-b)>=4 && (a*b<=0 || Math.min(Math.abs(a),Math.abs(b))<1.5);
  }
  function assess(result) {
    const issues=[];
    let pos=-1;
    for(const row of result.rows) {
      if(row.word) pos++;
      for(const kind of row.flags) issues.push({pos:Math.max(0,pos),kind});
    }
    if(ending(result)) issues.push({pos:-1,kind:'ending'});
    return issues;
  }
  function update(bank,library,line,result,plan,now=new Date()) {
    const id=library+':'+line, today=plan.day(0,now);
    const issues=assess(result);
    const item=bank[id] ||= {library,line,step:0,due:null,history:[],issues:[],attempts:0};
    const targets=result.rows.filter(r=>r.word);
    const uncertain=item.issues.some(({pos,kind})=>{
      if(kind==='ending') return result.take.ending==null||result.reference.ending==null;
      if(['weak','strong','sound'].includes(kind)){
        const row=targets[pos];
        return !row?.take||!row.reference||Math.min(row.take.clarity,row.reference.clarity)<.35;
      }
      return false;
    });
    let verdict='練習完成';
    if(issues.length){
      item.issues=issues;
      item.step=0;
      item.due=plan.day(plan.gaps[0],now);
      verdict='已排入明日複習';
    } else if(item.due && item.due<=today){
      if(uncertain) verdict='量測不足，保留原排程';
      else {
        item.step++;
        item.due=item.step>=plan.gaps.length?null:plan.day(plan.gaps[item.step],now);
        verdict=item.due?'本次複習通過':'已完成四次複習';
      }
    } else if(item.due) verdict='提前練習，保留原排程';
    item.attempts++;
    item.history=[...item.history,{date:today,matches:result.matches,total:result.count,issues:issues.length,targets:issues}].slice(-20);
    return verdict;
  }
  return {assess,ending,update,key,labels};
})();
if(typeof module!=='undefined') module.exports=shadowPlan;
