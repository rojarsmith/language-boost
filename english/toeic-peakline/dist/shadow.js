'use strict';
const shadowUI=(()=>{
  const el=id=>document.getElementById(id);
  const {key,labels}=shadowPlan;
  const jobKey='peakline:material:job';
  const node=(tag,text,cls)=>{
    const item=document.createElement(tag);
    item.textContent=text;
    if(cls) item.className=cls;
    return item;
  };
  let sets=[],job,selected;
  const read=()=>JSON.parse(localStorage.getItem(key)||'{}');
  function change(mutator) {
    const bank=read();
    const outcome=mutator(bank);
    localStorage.setItem(key,JSON.stringify(bank));
    history();
    return outcome;
  }
  function history(){
    let bank;
    try {bank=read()} catch {el('due-summary').textContent='無法讀取弱點庫';return}
    const items=Object.entries(bank).filter(([,v])=>sets.some(s=>s.id===v.library&&s.lines[v.line]));
    const due=items.filter(([,v])=>v.due&&v.due<=coachPlan.day());
    el('due-summary').textContent='發音弱點庫 · 今日 '+due.length+' 句 / 共練習 '+items.length+' 句';
    const list=el('practice-history');
    list.replaceChildren();
    const repeated=new Map();
    for(const [id,v] of items.sort((a,b)=>(a[1].due||'z').localeCompare(b[1].due||'z'))){
      const lesson=sets.find(s=>s.id===v.library);
      const text=lesson.lines[v.line].en;
      const words=text.toLowerCase().replaceAll('’',"'").match(/[a-z]+(?:'[a-z]+)*|\d+/g)||[];
      const row=node('div','','practice-row');
      for(const h of v.history) for(const issue of h.targets||[]){
        const name=(issue.kind==='extra'?'':(words[issue.pos]||''))+' '+labels[issue.kind];
        repeated.set(name,(repeated.get(name)||0)+1);
      }
      const link=node('a',lesson.title+' · 第 '+(v.line+1)+' 句');
      link.href='listening.html?'+new URLSearchParams({set:v.library,line:v.line});
      const status=v.due?(v.due<=coachPlan.day()?'今天複習':v.due+' 複習')+' · 通過 '+v.step+'/4':v.step===4?'已完成':'已練習';
      row.append(link,node('p',status+' · 累計 '+v.attempts+' 次'));
      if(v.issues.length) row.append(node('small',v.issues.map(x=>(x.kind==='extra'?'':words[x.pos]||'')+' '+labels[x.kind]).join('、')));
      const details=node('details','');
      details.append(node('summary','練習紀錄'));
      for(const h of [...v.history].reverse()) details.append(node('p',h.date+' · 對上 '+h.matches+'/'+h.total+' 字 · '+h.issues+' 項提示'));
      const remove=node('button','移除','linkbtn');
      remove.onclick=()=>{if(confirm('移除此句的紀錄和排程？')) change(b=>delete b[id])};
      row.append(details,remove);
      list.append(row);
    }
    if(!items.length) list.textContent='跟讀後分析一句，就能在這裡查看紀錄。';
    const top=[...repeated].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,5);
    if(top.length) list.prepend(node('p','反覆出現 · '+top.map(([label,n])=>label+' × '+n).join('、')));
  }
  async function post(path,body,headers={},signal) {
    const response=await fetch('/studio/'+path,{method:'POST',body,signal,headers:{
      'Content-Type':'application/json','X-Peakline':'studio',...headers}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw Error(typeof data.detail==='string'?data.detail:'無法處理，請檢查本機服務和教材格式。');
    return data;
  }
  function active(on){
    el('make').disabled=on;
    el('cancel').hidden=!on;
    if(!on){job=null;try{localStorage.removeItem(jobKey)}catch{}}
  }
  async function poll(){
    active(true);
    try {
      while(job){
        const state=await post('material/status',JSON.stringify({id:job}));
        el('job').textContent=state.message;
        if(state.state!=='running'){
          active(false);
          if(state.state==='done'){
            const link=node('a','開啟新教材 →');
            link.href='listening.html?set=lesson-'+state.id;
            el('job').append(' ',link);
          }
          return;
        }
        await new Promise(resolve=>setTimeout(resolve,1400));
      }
    } catch(e){el('job').textContent=e.message;active(false)}
  }
  function init(data){
    sets=data;
    history();
    if(location.hash==='#weaknesses') el('weaknesses').open=true;
    window.addEventListener('storage',e=>{if(e.key===key) history()});
    const file=el('source');
    file.onchange=()=>{
      selected=file.files[0];
      if(selected) el('lesson-title').value=selected.name.replace(/\.[^.]+$/,'').slice(0,100);
      el('speakers').disabled=/\.txt$/i.test(selected?.name||'');
    };
    el('drop').ondragover=e=>e.preventDefault();
    el('drop').ondrop=e=>{e.preventDefault();file.files=e.dataTransfer.files;file.onchange()};
    el('upload').onsubmit=async e=>{
      e.preventDefault();
      if(!selected||job) return;
      const ext=selected.name.split('.').pop().toLowerCase();
      if(selected.size>(ext==='txt'?100000:256*1024**2)){el('job').textContent='超過檔案大小上限。';return}
      el('make').disabled=true;
      el('job').textContent='正在匯入本機服務…';
      try {
        const options=new URLSearchParams({ext,count:el('speakers').value,translate:el('translate').checked});
        const response=await post('material?'+options,selected,{'X-Title':encodeURIComponent(el('lesson-title').value),'Content-Type':'application/octet-stream'});
        job=response.id;
        try {localStorage.setItem(jobKey,job)} catch {}
        poll();
      } catch(error){el('job').textContent=error.message;active(false)}
    };
    el('cancel').onclick=async()=>{
      if(!job) return;
      try {await post('material/status',JSON.stringify({id:job,cancel:true}));el('job').textContent='等待目前步驟完成後取消…'}
      catch(e){el('job').textContent=e.message}
    };
    try{job=localStorage.getItem(jobKey)}catch{}
    if(job){el('maker').open=true;poll()}
  }
  function draw(result){
    const figure=node('figure','');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 360 110');
    svg.setAttribute('aria-hidden','true');
    for(const [data,color] of [[result.reference,'var(--accent)'],[result.take,'var(--turn)']]){
      if(data.curve.length<2) continue;
      const path=document.createElementNS(svg.namespaceURI,'polyline');
      path.setAttribute('points',data.curve.map((p,i)=>(i*350/(data.curve.length-1)+5)+','+(55-4.5*p)).join(' '));
      path.setAttribute('fill','none');
      path.setAttribute('stroke',color);
      path.setAttribute('stroke-width','2.5');
      if(data===result.take) path.setAttribute('stroke-dasharray','6 3');
      svg.append(path);
    }
    const end=v=>v==null?'資料不足':(v>1.5?'上揚':v< -1.5?'下降':'平穩')+' '+v+' 半音';
    figure.append(node('figcaption','句尾語調 · 原音實線 '+end(result.reference.ending)+' ／ 跟讀虛線 '+end(result.take.ending)),svg);
    if(shadowPlan.ending(result)) figure.append(node('p','句尾走向有差異，請放慢速度模仿最後幾個音節。','issue'));
    return figure;
  }
  function show(result,line,verdict,listen){
    const box=el('analysis');
    box.hidden=false;
    box.replaceChildren(node('h2','第 '+(line+1)+' 句 · 逐字分析'),
      node('p','辨識對上 '+result.matches+' / '+result.count+' 字 · '+verdict),
      node('p','聽到的內容 · '+result.heard),draw(result));
    const table=node('table',''),head=table.createTHead().insertRow();
    for(const text of ['原句','辨識','重音差異','提示']){
      const th=node('th',text);th.scope='col';head.append(th);
    }
    const body=table.createTBody();
    for(const row of result.rows){
      const tr=body.insertRow();
      const x=row.reference,y=row.take;
      const diff=x&&y&&row.matched?(y.db-x.db).toFixed(1)+' dB':'—';
      for(const [label,value,span] of [['原音',row.word,x],['跟讀',row.heard,y]]){
        const cell=tr.insertCell();
        if(!span) {cell.textContent=value||'—';continue}
        const replay=node('button',value,'word-replay');
        replay.setAttribute('aria-label','重播'+label+' '+value);
        replay.onclick=()=>listen(label==='原音',span);
        cell.append(replay);
      }
      tr.insertCell().textContent=diff;
      tr.insertCell().textContent=row.flags.map(f=>labels[f]).join('、')||(x&&y?'已對齊':'無對齊');
      if(row.flags.length) tr.className='issue';
    }
    box.append(node('p','點選左欄聽原音，右欄聽自己的跟讀。'),table,node('p','','word-feedback'),node('small','重音欄顯示相對句中音量的差值。語調以各自音高中心比較有聲片段。聲學差異與辨識結果僅供參考，口音、噪音和字幕錯誤都可能影響結果。'));
    const details=node('details','');
    details.append(node('summary','查看發音、音高與時長量測'));
    for(const row of result.rows){
      if(!row.take||!row.reference||!row.matched) continue;
      const describe=v=>Math.round((v.end-v.start)*1000)+' ms ／ '+(v.tone==null?'無音高':v.tone.toFixed(1)+' 半音');
      details.append(node('p',row.word+' · 原音 '+describe(row.reference)+'，跟讀 '+describe(row.take)+'，聲學距離 '+row.distance));
    }
    details.append(node('small','聲學距離以 Wav2Vec2 特徵比對，越小代表兩段聲音越接近。這項數值沒有及格線。'));
    box.append(details);
  }
  function connect(lesson,pause){
    const remove=el('delete-lesson');
    remove.hidden=!lesson.id.startsWith('lesson-');
    remove.onclick=async()=>{
      if(!confirm('刪除本機生成的教材、字幕和此瀏覽器中的跟讀紀錄？')) return;
      try {
        await post('material/delete',JSON.stringify({id:lesson.id.slice(7)}));
        try {change(bank=>{for(const [id,v] of Object.entries(bank)) if(v.library===lesson.id) delete bank[id]})}catch{}
        location.replace('listening.html');
      } catch(e){el('notice').textContent=e.message}
    };
    let task,player,source,requestId=0;
    function stopWord(){
      requestId++;
      source?.stop();
      source=null;
    }
    document.addEventListener('play',stopWord,true);
    window.addEventListener('pagehide',stopWord);
    const evaluate=el('evaluate'),status=el('analysis-status');
    function reset(){
      task?.abort();
      stopWord();
      el('analysis').replaceChildren();
      evaluate.onclick=null;
      evaluate.disabled=true;
      status.textContent='';
      el('analysis').hidden=true;
    }
    function ready(blob,line){
      evaluate.disabled=false;
      evaluate.onclick=async()=>{
        if(evaluate.disabled) return;
        evaluate.disabled=true;
        const signal=(task=new AbortController()).signal;
        status.textContent='正在本機對齊原音與跟讀，首次載入需要一些時間…';
        try{
          const ctx=new OfflineAudioContext(1,1,16000);
          const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());
          const result=await post('shadow?'+new URLSearchParams({library:lesson.id,line}),decoded.getChannelData(0),
            {'Content-Type':'application/octet-stream'},signal);
          if(signal.aborted) return;
          let verdict='無法儲存進度';
          try {verdict=change(bank=>shadowPlan.update(bank,lesson.id,line,result,coachPlan))}catch{}
          const section=lesson.sections[lesson.lines[line].s].name;
          const track=(lesson.tracks.original||lesson.tracks.normal)[section];
          const cue=track.cues.find(c=>c[0]===line);
          let original;
          const listen=async(reference,span)=>{
            stopWord();
            const token=requestId;
            const feedback=el('analysis').querySelector('.word-feedback');
            pause();
            try {
              player ||= new AudioContext();
              await player.resume();
              if(reference&&!original){
                feedback.textContent='讀取原音中…';
                original=fetch('/studio/listening/clip',{method:'POST',signal,
                  headers:{'X-Peakline':'studio','Content-Type':'application/json'},
                  body:JSON.stringify({library:lesson.id,file:track.file})})
                  .then(r=>r.arrayBuffer()).then(raw=>ctx.decodeAudioData(raw));
              }
              const buffer=reference?await original:decoded;
              if(signal.aborted||token!==requestId) return;
              const offset=reference?cue[1]:0;
              source=player.createBufferSource();
              source.buffer=buffer;
              source.connect(player.destination);
              source.start(0,offset+Math.max(0,span.start-.06),span.end-span.start+.12);
              feedback.textContent=reference?'原音 · 逐字重播':'跟讀 · 逐字重播';
            } catch {original=null;feedback.textContent='無法重播，請再試一次。'}
          };
          show(result,line,verdict,listen);
          status.textContent='已完成 · '+result.take.device.toUpperCase()+' · '+verdict+' ';
          const link=node('a','查看逐字分析 ↓');
          link.href='#analysis';
          status.append(link);
        } catch(e){
          if(signal.aborted) return;
          evaluate.disabled=false;
          status.textContent=e.name==='EncodingError'?'錄音過短，請再試一次。':e.message;
        }
      };
      if(el('automatic').checked) evaluate.click();
    }
    return {ready,reset};
  }
  return {init,connect};
})();
