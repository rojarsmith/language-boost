'use strict';
// PCM is kept out of transcripts, model prompts and localStorage.
const takes=(()=>{
  const field=id=>document.getElementById(id);
  const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  const note=text=>field('takeStatus').textContent=text;
  let clips=[],pending=[],urls=[],version=0,controller,recorder,db,loaded=true;
  function store(key,op,value){
    db??=new Promise((resolve,reject)=>{
      const r=indexedDB.open('peakline.interview.audio',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('rooms');
      r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);
    });
    return db.then(connection=>new Promise((resolve,reject)=>{
      const tx=connection.transaction('rooms',op==='get'?'readonly':'readwrite');
      const table=tx.objectStore('rooms');
      const task=op==='put'?table.put(value,key):table[op](key);
      tx.oncomplete=()=>resolve(task.result);tx.onabort=()=>reject(tx.error);
    }));
  }
  function release(){
    controller?.abort();controller=null;
    if(recorder){
      recorder.onstop=null;
      if(recorder.state!=='inactive')recorder.stop();
      recorder.stream.getTracks().forEach(t=>t.stop());recorder=null;
    }
    for(const a of field('compare').querySelectorAll('audio'))a.pause();
    urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
    field('compare').replaceChildren();
  }
  let bank=[];
  function showBank(){
    const box=field('bestBank');box.replaceChildren();
    if(bank.length)box.append(el('h3','最佳回答庫 · '+bank.length));
    for(const [i,item] of bank.entries()){
      const card=el('details','');
      card.append(el('summary','★ '+(item.question||item.text.slice(0,60))),el('p',item.text),
        button('聽最佳回答',()=>{if(!busy&&!stream)replay([{speaker:'Emily',text:item.text}]);}));
      if(item.question)card.append(button('同題重練',()=>{
        if(busy||stream||!ready()||interview.state?.done)return note('請先關閉麥克風，並在進行中的面試重練。');
        const line={speaker:members[0],text:item.question,round:++round};
        lines.push(line);draw();
        if(field('sound').checked)replay([line]);
        field('answer').focus();
      }));
      card.append(button('移出回答庫',()=>{
        bank.splice(i,1);showBank();note('請再儲存練習以更新回答庫。');
      }));
      box.append(card);
    }
  }
  function reset(items=[]){
    bank=items;showBank();
    version++;release();clips=[];pending=[];loaded=true;
    field('capture').checked=false;field('clips').replaceChildren();note('');
  }
  async function restore(id){
    const token=version;loaded=false;
    try{
      const list=await store(id,'get');
      if(token===version){clips=list||[];loaded=true;render();}
    }catch{if(token===version)note('讀取錄音失敗，請檢查瀏覽器儲存權限。');}
  }
  function capture(text,pcm){
    if(!loaded||!field('capture').checked||mode()!=='interview')return;
    pending.push({text,pcm:Int16Array.from(pcm,x=>Math.round(Math.max(-1,Math.min(1,x))*32767))});
  }
  function commit(question='',answer=''){
    if(!pending.length)return;
    const size=pending.reduce((n,c)=>n+c.pcm.length,0);
    const stage=interview.state?interview.state.stage+1:null;
    if(size>640000){
      for(const part of pending)clips.push({...part,stage,question,day:today(0)});
      pending=[];render();return;
    }
    const pcm=new Int16Array(size);
    let offset=0;
    for(const part of pending){pcm.set(part.pcm,offset);offset+=part.pcm.length;}
    clips.push({text:answer||pending.map(c=>c.text).join(' '),pcm,question,day:today(0),
      stage:interview.state?interview.state.stage+1:null});
    pending=[];render();
  }
  function to64(pcm){
    const bytes=new Uint8Array(pcm.buffer);let raw='';
    for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(raw);
  }
  function player(pcm){
    const header=new ArrayBuffer(44),v=new DataView(header);
    for(const [offset,label] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])
      [...label].forEach((c,i)=>v.setUint8(offset+i,c.charCodeAt(0)));
    for(const [k,n] of [[4,36+pcm.byteLength],[16,16],[24,16000],[28,32000],[40,pcm.byteLength]])v.setUint32(k,n,true);
    for(const [k,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(k,n,true);
    const a=el('audio','');a.controls=true;
    a.src=URL.createObjectURL(new Blob([header,pcm],{type:'audio/wav'}));urls.push(a.src);
    a.onplay=()=>{for(const other of field('compare').querySelectorAll('audio'))if(other!==a)other.pause();};
    return a;
  }
  function render(){
    const list=field('clips');list.replaceChildren();
    for(const [i,c] of clips.entries()){
      const row=el('div','');
      row.append(el('span',(c.stage?'第 '+c.stage+' 階段 · ':'')+c.text),
        button(c.due?(c.due<=today(0)?'今日跟讀':c.due+' 複習'):'回放與分析',()=>show(c)),
        button('移除',()=>{if(confirm('移除此錄音？已儲存的練習須再儲存以更新。')){
          release();clips.splice(i,1);render();
        }}));
      list.append(row);
    }
    note(clips.length?'共 '+clips.length+' 段。儲存練習後才會保留錄音和複習日。':'尚無保留的錄音。');
  }
  function today(n){
    const d=new Date();d.setDate(d.getDate()+n);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  function plot(result){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 320 100');svg.setAttribute('aria-label','原音與示範的相對音高');svg.setAttribute('role','img');
    for(const [key,color] of [['reference','#985213'],['take','#006953']]){
      const values=result[key].curve;
      const line=document.createElementNS(svg.namespaceURI,'polyline');
      line.setAttribute('points',values.map((v,i)=>[i*318/Math.max(1,values.length-1),50-v*4].join(',')).join(' '));
      line.setAttribute('stroke',color);line.setAttribute('stroke-width',2);line.setAttribute('fill','none');svg.append(line);
    }
    return svg;
  }
  function workshop(clip,input){
    const box=el('section','');box.className='rebuild';
    const versions=el('div',''),draft=el('textarea',''),msg=el('p','');
    clip.uid??=crypto.randomUUID();
    const key=clip.question||clip.uid;
    draft.maxLength=600;draft.value=bank.find(item=>item.key===key)?.text||'';
    draft.setAttribute('aria-label','我的最佳回答');
    const listen=text=>{if(!busy&&!stream&&text.trim())replay([{speaker:'Emily',text:text.trim()}]);};
    const paint=()=>{
      versions.replaceChildren();
      const result=clip.rebuilt;
      if(!result)return;
      versions.append(el('p',result.feedback));
      for(const [k,label] of [['grammar','文法修正'],['natural','自然口語'],['senior','資深工程師表達']]){
        if(!result[k])continue;
        const card=el('article','');
        card.append(el('strong',label),el('p',result[k]),button('聽示範',()=>listen(result[k])),
          button('採用此版',()=>{draft.value=result[k];draft.focus();}));
        versions.append(card);
      }
      if(result.refs?.length)versions.append(career.citations(result.refs));
    };
    const rebuild=button('重建三種回答',async()=>{
      if(!input.value.trim()||busy||stream||!ready())return note('請確認逐字稿、模型及麥克風狀態。');
      const token=version,signal=(controller=new AbortController()).signal;
      rebuild.disabled=true;input.disabled=true;msg.textContent='正在本機分析回答…';
      try{
        const answer=input.value.trim();
        const result=await request('room/rebuild',{...session(),history:[],answer,question:clip.question||''},signal);
        if(signal.aborted||token!==version||!box.isConnected)return;
        clip.text=answer;clip.rebuilt=result;clip.due=clip.due||today(1);
        render();paint();msg.textContent='請自行核實事實及個人貢獻。';
      }catch(e){if(!signal.aborted)msg.textContent=e.message;}
      finally{rebuild.disabled=false;input.disabled=false;}
    });
    box.append(el('h3','回答覆盤'),el('p',clip.question||'自由回答'),rebuild,versions,
      el('h3','我的最佳回答'),draft,button('試聽',()=>listen(draft.value)),
      button('更新最佳回答',()=>{
        if(!draft.value.trim())return;
        bank=[{key,text:draft.value.trim(),question:clip.question},...bank.filter(item=>item.key!==key)];
        showBank();msg.textContent='已更新。按「儲存到此瀏覽器」才會保留。';
      }),msg);
    if(clip.question){
      const other=clips.filter(c=>c!==clip&&c.question===clip.question);
      if(other.length)box.append(el('h3','同題歷次錄音'));
      for(const c of other)box.append(el('p',(c.day||'')+' · '+c.text),player(c.pcm),el('p',c.metrics||'尚未分析'));
    }
    if(clip.attempts?.length)box.append(el('p','歷次跟讀'),...clip.attempts.map(s=>el('p',s)));
    paint();return box;
  }
  function show(clip){
    if(busy||stream)return note('請先停止對話並關閉麥克風。');
    release();
    const out=field('compare'),original=player(clip.pcm),input=el('textarea','');
    input.value=clip.text;input.maxLength=2000;input.setAttribute('aria-label','修正原本想說的英文');
    out.append(el('h3','A · 我的原音'),original,button('重複播放原音',e=>{
      original.loop=!original.loop;e.currentTarget.textContent=original.loop?'停止循環':'重複播放原音';
      if(original.loop)original.play().catch(()=>note('請點播放。'));
    }),el('p','請先把誤辨的字改成原本想說的英文，避免把辨識誤差當作發音問題。'),input);
    const details=el('div','');
    const check=button('逐字分析與示範',()=>analyze(clip.pcm,false));
    out.append(check,details,workshop(clip,input));out.scrollIntoView({block:'nearest'});
    async function analyze(pcm,retry){
      if(busy||stream||!input.value.trim())return note('請確認原句並先停止對話。');
      const token=version,signal=(controller=new AbortController()).signal;
      check.disabled=true;input.disabled=true;
      details.replaceChildren(el('p','正在本機對齊音節與量測音高…'));
      try{
        const r=await request('room/acoustics',{text:input.value.trim(),pcm:to64(pcm)},signal);
        if(token!==version||signal.aborted)return;
        if(clip.text!==input.value.trim())delete clip.rebuilt;
        clip.text=input.value.trim();
        const metrics=today(0)+' · '+Math.round(r.count*60*16000/pcm.length)+' 字/分 · 填充詞 '+r.fillers+' · 長停頓 '+r.pauses;
        if(retry)clip.attempts=[...(clip.attempts||[]),metrics].slice(-10);
        else clip.metrics=metrics;
        const issues=shadowPlan.assess(r);
        if(issues.length){clip.step=0;clip.due=today(1);}
        else if(retry&&clip.due&&r.rows.every(w=>w.take&&w.reference)){
          clip.step=(clip.step||0)+1;clip.due=clip.step>=4?null:today([1,3,7,14][clip.step]);
        }
        render();
        const mine=retry?player(pcm):original,demo=player(Uint8Array.from(atob(r.demo),c=>c.charCodeAt(0)));
        details.replaceChildren();
        if(retry)details.append(el('h3','本次跟讀'),mine);
        details.append(el('h3','B · 美式示範'),demo,el('p','辨識結果 · '+r.heard),
          el('p','每分鐘約 '+Math.round(r.count*60*16000/pcm.length)+' 字 · 填充詞 '+r.fillers+' 次 · 詞間停頓超過 0.8 秒 '+r.pauses+' 次'),
          el('p','綠色為你的音高，棕色為示範。句尾變化（半音） '+(r.take.ending??'待測')+' / '+(r.reference.ending??'待測')),plot(r),
          el('p','點單字聽片段。橘框是可複查差異，音量、口音與錄音品質都可能影響判斷。'));
        const tags=[];
        for(const row of r.rows){
          const box=el('div','');box.className='word';
          for(const [key,a,label] of [['take',mine,'A'],['reference',demo,'B']]){
            const span=row[key];if(!span)continue;
            const b=button(label+' '+(label==='A'?row.heard:row.word),()=>{
              a.currentTime=span.start;a.cut=span.end;a.play().catch(()=>note('請使用播放控制項重試。'));
            });
            if(row.flags.length)b.className='flag';
            box.append(b);tags.push({a,b,span});
          }
          box.append(el('small',row.flags.map(k=>shadowPlan.labels[k]||k).join('、')||(!row.take||!row.reference?'無法對齊':'已對齊')));
          if(row.take&&row.reference){
            const fmt=v=>v==null?'—':v.toFixed(1);
            box.append(el('small','相對音高 A/B '+fmt(row.take.tone)+' / '+fmt(row.reference.tone)+' 半音 · 相對音量 '+fmt(row.take.db)+' / '+fmt(row.reference.db)+' dB'));
          }
          details.append(box);
        }
        for(const a of [mine,demo]){
          a.ontimeupdate=()=>{
            if(a.cut&&a.currentTime>=a.cut){a.pause();a.cut=0;}
            for(const tag of tags)if(tag.a===a)tag.b.classList.toggle('current',!a.paused&&a.currentTime>=tag.span.start&&a.currentTime<tag.span.end);
          };
        }
        if(shadowPlan.ending(r))details.append(el('p','句尾語調與示範不同，試著模仿最後幾個音節。'));
        const again=button('錄下跟讀並重新比較',async()=>{
          if(recorder){recorder.stop();return;}
          if(stream||busy)return note('請先停止對話。');
          let mic;
          try{
            mic=await navigator.mediaDevices.getUserMedia({audio:true});
            if(signal.aborted||token!==version)return mic.getTracks().forEach(t=>t.stop());
            const rec=recorder=new MediaRecorder(mic),parts=[];
            rec.ondataavailable=e=>parts.push(e.data);
            rec.onstop=async()=>{
              mic.getTracks().forEach(t=>t.stop());recorder=null;again.disabled=true;
              try{
                const ctx=new OfflineAudioContext(1,16000,16000);
                const buf=await ctx.decodeAudioData(await new Blob(parts).arrayBuffer());
                if(!signal.aborted)await analyze(Int16Array.from(buf.getChannelData(0),x=>Math.max(-1,Math.min(1,x))*32767),true);
              }catch{note('請重新錄製。');}
            };
            rec.start();again.textContent='停止跟讀';check.disabled=true;
            setTimeout(()=>{if(rec.state==='recording')rec.stop();},40000);
          }catch{mic?.getTracks().forEach(t=>t.stop());recorder=null;note('請檢查麥克風權限。');}
        });
        details.append(again);
      }catch(e){if(!signal.aborted)details.replaceChildren(el('p',e.message));}
      finally{check.disabled=false;input.disabled=false;}
    }
  }
  field('capture').onchange=()=>{pending=[];};
  field('forgetAudio').onclick=async()=>{
    if(!confirm('立即清除本場已儲存與暫存的原音？文字仍保留。'))return;
    const id=saved;reset(bank);
    try{
      if(id){
        await store(id,'delete');
        const item=JSON.parse(localStorage.getItem(id));
        if(item){item.audio=0;item.dueAudio=[];localStorage.setItem(id,JSON.stringify(item));list();}
      }
      note('錄音已清除。');
    }catch{note('無法刪除已儲存錄音。');}
  };
  window.addEventListener('pagehide',release);
  return {capture,commit,release,reset,restore,discard(){pending=[];},count:()=>clips.length,due:()=>clips.filter(c=>c.due).map(c=>c.due),
    best:()=>bank,
    save:async id=>{if(!loaded)throw Error('錄音尚未載入');await store(id,'put',clips);},
    remove:id=>store(id,'delete')};
})();
