'use strict';
const journal = (() => {
  const el=id=>document.getElementById(id);
  const node=(tag,text)=>{
    const n=document.createElement(tag);
    n.textContent=text;
    return n;
  };
  const status=el('archive-status'), difficulty=el('difficulty'), retain=el('retain');
  const preferences=[difficulty,retain,el('initiative'),el('speed')];
  let profile,rows=[],suggestion=growth.recommend([]),show,version=0;
  const request=(action,id,report)=>post('archive',{action,profile,id,report});
  const level=()=>difficulty.value==='auto'?suggestion.level:difficulty.value;
  function rate() {
    const speed=el('speed').value;
    return speed==='auto'?{A1:.8,A2:.9,B1:1,B2:1.05,C1:1.1}[level()]:Number(speed);
  }
  function describe() {
    el('level-info').textContent='目前 '+level()+' · '+rate()+'×　'+(difficulty.value==='auto'?'依已保存報告調整':'手動指定');
    el('player').playbackRate=rate();
  }
  function dashboard() {
    rows.sort((a,b)=>b.ended-a.ended);
    suggestion=growth.recommend(rows);
    describe();
    el('recommendation').textContent='建議難度 '+suggestion.level+' · '+suggestion.reason;
    const period=(start,end)=>growth.totals(rows.filter(r=>r.date>=coachPlan.day(start)&&r.date<=coachPlan.day(end)));
    const recent=period(-29,0),previous=period(-59,-30);
    el('metrics').replaceChildren(...[['近 30 天對話',recent.sessions+' 場'],['發言',recent.turns+' 次'],
      ['通過複習',recent.reviews+' 項'],['有聲時間',recent.seconds?recent.seconds.toFixed(1)+' 秒':'—']].map(([title,value])=>{
        const card=node('div',title);
        card.append(node('strong',value));
        return card;
      }));
    const entries=[['sessions','對話場次'],['turns','發言次數'],['avg','平均字數／次'],['errors','文法修正／百字'],
      ['rate','語速（字／分）'],['help','求助次數'],['replays','重播次數'],['reviews','通過複習']];
    el('trend-body').replaceChildren(...entries.map(([key,label])=>{
      const tr=document.createElement('tr'),title=node('th',label);
      title.scope='row';
      tr.append(title);
      for(const t of [recent,previous]) {
        const v=t[key];
        tr.append(node('td',!t.sessions||v===null?'—':Number(v.toFixed(1))));
      }
      return tr;
    }));
    const top=Object.entries(recent.skills).sort((a,b)=>b[1]-a[1]).slice(0,3);
    el('frequent').textContent='近 30 天常見修正 · '+(top.map(([k,n])=>coachPlan.skills[k][0]+' '+n+' 次').join('、')||'尚無修正紀錄');
  }
  function entry(r) {
    const details=document.createElement('details'),box=document.createElement('div');
    const remove=node('button','刪除此報告');
    remove.className='action light';
    remove.disabled=busy;
    remove.onclick=async()=>{
      if(!confirm('永久刪除此份報告並更新成長統計？')) return;
      try {
        await request('delete',r.id);
        el('results').querySelector('[data-id="'+r.id+'"]')?.remove();
        await refresh();
      } catch(e) {status.textContent=e.message}
    };
    details.append(node('summary',new Date(r.ended).toLocaleString('zh-TW')+' · '+r.role+' · '+r.title+' · '+r.level),box,remove);
    let loaded=false;
    details.ontoggle=async()=>{
      if(!details.open||loaded) return;
      box.textContent='讀取中…';
      try {
        const record=await request('read',r.id);
        show(record,box,record.applied,true);
        loaded=true;
      } catch(e) {box.textContent=e.message}
    };
    return details;
  }
  async function refresh() {
    if(!profile) return;
    const revision=++version;
    try {
      const list=await request('list');
      if(revision!==version) return;
      rows=list;
      dashboard();
      status.textContent='本機共 '+rows.length+' 份 · 請保留此瀏覽器的網站資料以便存取。';
      el('archive').replaceChildren(...rows.map(entry));
    } catch(e) {status.textContent='歷史報告讀取失敗。'+e.message}
  }
  async function save(report,box) {
    if(!report.retain) return;
    const {samples,parts,...data}=report;
    // Only corrected sentences and tips are persisted, never the full transcript.
    const record={...data,parts:parts.map(({tip})=>({tip}))};
    try {
      if(!profile) throw Error('瀏覽器儲存空間不可用。');
      await request('save',record.id,record);
      box.append(node('p','已保存到本機。'));
      await refresh();
    } catch(e) {
      const retry=node('button','重試保存');
      retry.className='action light';
      retry.onclick=()=>{retry.remove();save(report,box)};
      box.append(node('p','尚未保存。'+e.message),retry);
    }
  }
  function init(renderReport) {
    show=renderReport;
    try {
      const key='peakline:archive:profile';
      if(!localStorage.getItem(key)) localStorage.setItem(key,crypto.randomUUID());
      profile=localStorage.getItem(key);
      el('profile-code').value=profile;
      el('recover').onclick=async()=>{
        const code=prompt('請輸入先前保存的報告存取碼。')?.trim();
        if(!code || code===profile) return;
        if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(code)) {
          status.textContent='存取碼格式不正確。';
          return;
        }
        try {
          const records=await post('archive',{action:'list',profile:code});
          if(!records.length) {status.textContent='此電腦沒有對應的報告。';return}
          if(!confirm('切換到另外 '+records.length+' 份報告？請先備份目前存取碼。此頁會重新載入，未完成的對話和分析會遺失。')) return;
          localStorage.setItem(key,code);
          location.reload();
        } catch {status.textContent='無法連結舊報告。'}
      };
      for(const input of preferences) {
        const setting='peakline:studio:'+input.id;
        const v=localStorage.getItem(setting);
        if(input.type==='checkbox') input.checked=v!=='false';
        else if([...input.options].some(o=>o.value===v)) input.value=v;
        input.addEventListener('change',()=>{
          describe();
          try {localStorage.setItem(setting,input.type==='checkbox'?input.checked:input.value)}
          catch {status.textContent='設定無法保存。'}
        });
      }
    } catch {retain.checked=false;status.textContent='無法保存設定及報告，請允許網站儲存。'}
    dashboard();
    return refresh();
  }
  return {init,save,level,rate};
})();
