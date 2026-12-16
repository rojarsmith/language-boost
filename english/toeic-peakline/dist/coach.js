'use strict';
const coach = (() => {
  const {key,skills,day,question,update} = coachPlan;
  const el = id=>document.getElementById(id);
  const node = (tag,text,cls) => {
    const n = document.createElement(tag);
    n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function button(text,fn) {
    const b = node('button',text,'action light');
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  let current, locked=false, unavailable=false, running=Promise.resolve();
  const pending = new Set();
  const status = el('coach-status');
  let bank = {};
  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key)||'{}');
      if (!saved || Array.isArray(saved) || typeof saved!=='object') throw Error();
      bank = Object.fromEntries(Object.entries(saved).filter(([k,v])=>Object.hasOwn(skills,k)&&v&&typeof v.next==='string'));
    } catch {
      unavailable=true;
      el('schedule').textContent='無法讀取本機學習進度，本次只在頁面內追蹤。';
    }
  }
  function persist() {
    if (unavailable) return;
    try {localStorage.setItem(key,JSON.stringify(bank))}
    catch {unavailable=true}
  }
  function controls(value) {
    locked=value;
    el('finish').disabled = value || !current?.samples.length;
    el('due').disabled = value || !!current?.target;
    el('skills').querySelectorAll('button').forEach(b=>b.disabled=value);
  }
  function begin(target) {
    current = {target,samples:[],parts:[],replays:0};
    el('review-goal').hidden=!target;
    el('review-goal').textContent = target ?
      '請在第一次回答中練習「'+skills[target.id][0]+'」。結束後會依這次回答判定是否通過。' : '';
    render();
  }
  function record(role,question,answer,seconds=0) {
    if (!current.samples.length) {
      current.id=crypto.randomUUID();
      current.role=role;
      current.level=journal.level();
      current.title=el('topic').textContent;
    }
    current.samples.push({question,answer,seconds});
  }
  function start(id) {
    if (locked || current.target) return;
    read();
    const item = bank[id];
    if (!item?.due || item.due>day()) return render();
    if (current.samples.length && !confirm('結束本次對話並產生報告，再開始複習？')) return;
    const partner = people.find(p=>p.name===item.next);
    choose(partner,{id,version:item.version,prompt:question(id,item)});
    el('dialogue').focus();
  }
  function render() {
    const rows = Object.entries(bank).sort(([,a],[,b])=>(a.due||'z').localeCompare(b.due||'z'));
    const due = rows.filter(([,v])=>v.due && v.due<=day());
    const first = due[0];
    const upcoming = rows.find(([,v])=>v.due);
    el('schedule').textContent = (unavailable?'無法儲存進度，僅本頁有效。':'')+
      (first ? '今天有 '+due.length+' 項待複習，先和 '+first[1].next+' 練習'+skills[first[0]][0]+'。'
        : upcoming ? '下次複習 '+upcoming[1].due+' · '+upcoming[1].next+' · '+skills[upcoming[0]][0]
        : rows.length ? '目前的複習都已完成。' : '完成一次對話後，AI 會為需要練習的技巧安排複習。');
    el('due').hidden=!first;
    el('due').onclick=()=>start(first[0]);
    el('skills').replaceChildren();
    for (const [id,item] of rows) {
      const row=node('div','','skill-row');
      const description=node('div','');
      description.append(node('strong',skills[id][0]+' · 累計 '+item.count+' 次'),
        node('p','通過 '+item.step+'/4 · '+(item.due ? item.due+' 與 '+item.next+' 複習' : '本輪完成')));
      row.append(description);
      if (item.due && item.due<=day() && !current?.target) row.append(button('開始',()=>start(id)));
      row.append(button('移除',()=>{
        if (!confirm('移除「'+skills[id][0]+'」及其排程？')) return;
        read();
        delete bank[id];
        persist();
        render();
      }));
      el('skills').append(row);
    }
    controls(locked);
  }
  function show(report,box,applied,archived=false) {
    const {stats,fixes,target,outcome,assessment} = report;
    const {grammar}=stats;
    box.replaceChildren(node('h3',report.role+' · '+report.title),
      node('p',stats.turns+' 次發言 · '+stats.words+' 個英文單字 · '+stats.unique+' 種不同用字'),
      node('p','文法修正 '+grammar+' 項　自然表達 '+(fixes.length-grammar)+' 項','coach-count'));
    if (target) {
      const verdict = !applied ? '排程已變更，這次不更新進度' :
        {pass:'通過',retry:'明天再練',unclear:'尚未驗證，請再試一次'}[outcome];
      const item = archived ? null : bank[target.id];
      box.append(node('strong',skills[target.id][0]+' · '+verdict),
        node('p',assessment),node('p',!item ? '' : item.due ? '下次複習 '+item.due+' · '+item.next : '四次複習已完成。'));
    }
    for (const fix of fixes) {
      const card=node('div','','fix');
      card.append(node('strong','第 '+fix.turn+' 次發言 · '+skills[fix.skill][0]+' · '+(fix.kind==='grammar'?'文法':'自然表達')));
      const original=fix.source;
      const pairs=[['原句',original],['建議',fix.correction]];
      if (fix.natural!==fix.correction && fix.natural!==original) pairs.push(['更自然',fix.natural]);
      for (const [label,text] of pairs) {
        const line=node('p','');
        const english=node('span',text);
        english.lang='en';
        line.append(node('small',label),english);
        card.append(line);
      }
      card.append(node('p',fix.why,'hint'));
      box.append(card);
    }
    if (!fixes.length) box.append(node('p','這次沒有找到明確需要修改的句子。'));
    box.append(node('h4','下次可以這樣練'));
    for (const tip of [...new Set(report.parts.map(p=>p.tip))].slice(0,3)) box.append(node('p',tip));
  }
  async function analyze(report,box) {
    const {samples,parts,target} = report;
    try {
      // Keep the full first response for grading, but correct individual sentences.
      const splitter = typeof Intl.Segmenter==='function' ? new Intl.Segmenter('en',{granularity:'sentence'}) : null;
      const sentences = samples.flatMap(({question,answer},i)=>{
        const lines=splitter ? Array.from(splitter.segment(answer),s=>s.segment.trim()) : [answer];
        return lines.filter(Boolean).map(text=>({question,answer:text,turn:i+1}));
      });
      for (let i=parts.length*4;i<sentences.length;i+=4) {
        box.textContent = '正在分析第 '+(i+1)+' 至 '+Math.min(i+4,sentences.length)+' 句，共 '+sentences.length+' 句…';
        const items=sentences.slice(i,i+4).map(({question,answer})=>({question,answer}));
        const data={samples:items,target:null};
        if (i===0 && target) {
          data.target=target.id;
          data.review_answer=samples[0].answer;
        }
        parts.push(await post('coach',data));
      }
      report.fixes=parts.flatMap((part,i)=>part.fixes.map(f=>{
        const sentence=sentences[i*4+f.turn-1];
        return {...f,turn:sentence.turn,source:sentence.answer};
      }));
      report.outcome=parts[0].outcome;
      report.assessment=parts[0].assessment;
      if (target && report.outcome==='pass' && report.fixes.some(f=>f.turn===1 && f.skill===target.id)) {
        report.outcome='unclear';
        report.assessment='逐句批改和複習判定不一致，請換一句再試。';
      }
      let applied;
      const commit=()=>{
        if (!unavailable) read();
        applied=update(bank,report);
        persist();
      };
      if (navigator.locks) await navigator.locks.request(key,commit);
      else commit();
      report.applied=applied;
      report.stats=growth.stats(report);
      // The new schedule belongs to the committed review, independent of archive I/O.
      render();
      show(report,box,applied);
      await journal.save(report,box);
      if (document.activeElement===el('report-title') && box===el('results').firstElementChild) {
        el('reports').scrollIntoView({block:'start'});
      }
      status.textContent=pending.size>1 ? '已完成一份報告，其他對話仍在分析。' : '分析完成，已更新個人弱點庫。';
    } catch(e) {
      box.replaceChildren(node('p',e.message),button('重試分析',()=>queue(report,box)));
      status.textContent='分析未完成，尚未更新這份報告的進度。';
    } finally {pending.delete(report.id)}
  }
  function queue(report,box) {
    if (pending.has(report.id)) return;
    pending.add(report.id);
    box.textContent=report.role+' · 等待本機模型分析…';
    status.textContent='正在分析你的英文，完成前請保留此頁面。';
    running=running.then(()=>analyze(report,box));
  }
  function end(focus=false) {
    if (!current?.samples.length) return;
    const report=current;
    immersion.ended();
    report.date=day();
    report.ended=Date.now();
    report.retain=el('retain').checked;
    current=null;
    const box=node('div','','coach-entry');
    box.dataset.id=report.id;
    el('results').prepend(box);
    queue(report,box);
    if (focus) el('report-title').focus();
  }
  window.addEventListener('storage',event=>{if (event.key===key) {read();render()}});
  window.addEventListener('focus',()=>{read();render()});
  setInterval(render,60000);
  read();
  render();
  return {begin,record,end,controls,show,replay:()=>current.replays++,
    snapshot:()=>current,restore:record=>{current=record;render()}};
})();
