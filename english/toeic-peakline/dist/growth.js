'use strict';
const growth = (() => {
  const categories={plan:'待追蹤',event:'生活事件',interest:'興趣',feeling:'感受',preference:'互動偏好',study:'學習目標',topic:'話題',closed:'已結束，不再提起'};
  const levels=['A1','A2','B1','B2','C1'];
  function note(text,date) {
    const rules=[
      ['preference',/\b(please (speak|call|correct|ask|use)|i prefer|speak more slowly)\b/i],
      ['study',/\b(toeic|learn|practice|pronunciation|grammar|vocabulary)\b/i],
      ['feeling',/\bi (feel|felt)\b|\bi(?:'m| am| was) (?:very |so )?(worried|nervous|happy|sad|excited|tired|stressed)\b/i],
      ['plan',/\b(i(?: will|['’]ll| plan| need to| have to|['’]m going to)|tomorrow|next (week|month)|deadline|by (monday|tuesday|wednesday|thursday|friday))\b/i],
      ['interest',/\b(i (?:really )?(?:love|like|enjoy)|favorite|favourite|hobby)\b/i],
      ['event',/\b(yesterday|last|today|interview|meeting|trip|went|finished|started|moved)\b/i]
    ];
    return {text,date,kind:rules.find(([,pattern])=>pattern.test(text))?.[0]||'topic'};
  }
  function recall(notes,role,query,history) {
    const tokens=s=>new Set(s.toLowerCase().match(/[a-z]{4,}/g)||[]);
    const terms=tokens(query);
    const priorities={Emily:['study','preference'],Jessica:['event','feeling','interest'],Victoria:['plan','event']}[role];
    const score=(n,i)=>[...tokens(n.text)].filter(w=>terms.has(w)).length*6+
      (priorities.includes(n.kind)?3:0)+(n.kind==='plan'?2:0)+(n.pinned?2:0)+4/(i+1);
    return notes.filter(n=>n.kind!=='closed'&&!history.includes(n.text)).reverse()
      .map((n,i)=>({n,rank:score(n,i)})).sort((a,b)=>b.rank-a.rank)
      .slice(0,6).map(x=>x.n).sort((a,b)=>notes.indexOf(a)-notes.indexOf(b));
  }
  function trim(notes) {
    let left=100;
    return notes.slice().reverse().filter(n=>n.pinned || left-- > 0).reverse();
  }
  const words=s=>s.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g)||[];
  function stats(r) {
    const all=r.samples.flatMap(s=>words(s.answer));
    const voiced=r.samples.filter(s=>s.seconds>0);
    const skills={};
    for(const f of r.fixes) skills[f.skill]=(skills[f.skill]||0)+1;
    return {turns:r.samples.length,words:all.length,unique:new Set(all).size,
      seconds:voiced.reduce((n,s)=>n+s.seconds,0),spoken:voiced.flatMap(s=>words(s.answer)).length,
      grammar:r.fixes.filter(f=>f.kind==='grammar').length,skills,
      reviews:Number(!!r.applied && r.outcome==='pass'),replays:r.replays,
      help:r.samples.filter(s=>/\b(how (do|can) (i|you) say|what does .+ mean|can you repeat|say (that|it) again|don['’]t understand|need help|slow down)\b/i.test(s.answer)).length};
  }
  function totals(rows) {
    const sum=k=>rows.reduce((n,r)=>n+r.stats[k],0);
    const turns=sum('turns'),count=sum('words'),seconds=sum('seconds'),grammar=sum('grammar');
    const skills={};
    for(const r of rows) for(const [k,n] of Object.entries(r.stats.skills)) skills[k]=(skills[k]||0)+n;
    return {sessions:rows.length,turns,count,seconds,grammar,skills,help:sum('help'),replays:sum('replays'),
      avg:turns?count/turns:null,errors:count?100*grammar/count:null,
      rate:seconds>=5?60*sum('spoken')/seconds:null,reviews:sum('reviews')};
  }
  function recommend(rows) {
    const recent=[];
    for(const row of rows) {
      recent.push(row);
      if(totals(recent).turns>=20) break;
    }
    const t=totals(recent);
    if(t.turns<5 || !t.count) return {level:'B1',reason:'累積 5 次發言後開始調整'};
    const support=(t.help+t.replays/2)/t.turns;
    const repeated=Object.values(t.skills).some(n=>n>=3);
    let i=t.avg<4?0:t.avg<8?1:t.avg<15?2:t.avg<23?3:4;
    if(t.errors>=8 || support>=0.5 || repeated) i--;
    if(t.errors>=15 || support>=1) i--;
    return {level:levels[Math.max(0,i)],reason:'近期 '+t.turns+' 次發言，平均 '+t.avg.toFixed(1)+' 字，求助 '+t.help+' 次，重播 '+t.replays+' 次，每百字文法修正 '+t.errors.toFixed(1)+' 項'+(repeated?'，有重複弱點':'')};
  }
  return {categories,note,recall,trim,stats,totals,recommend,levels};
})();
if(typeof module!=='undefined') module.exports=growth;
