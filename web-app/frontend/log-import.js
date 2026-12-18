import {candidates, keyFor, unpackLogs} from './logs.js';

import {requestAI,screen,fingerprint} from './ai.js';

export const importPanel=`
<details class="log-panel">
  <summary>匯入面試 LOG</summary>
  <p>選取含時間戳的英文逐字稿資料夾。會掃描子資料夾的 .txt 檔，略過截圖、翻譯與回答建議。原檔留在本機，僅儲存加入題庫的問題及教材。</p>
  <div class="ai-options">
    <label><input type="checkbox" id="use-ai"> 使用本機 AI 清洗、語意去重與分級產課</label>
    <div id="ai-config" hidden>
      <p>只送出勾選的提問與既有面試題至本機 LM Studio（1234）。請先移除機密資訊。模型服務可能保留請求紀錄。</p>
      <div class="log-actions"><label>語言模型 <select id="ai-model"></select></label>
        <label>向量模型 <select id="ai-embedding"></select></label>
        <button class="secondary" id="ai-connect">重新連線</button></div>
      <p role="status" id="ai-status"></p><button class="secondary" id="upgrade-logs" hidden>升級已匯入的規則題</button>
    </div>
  </div>
  <div class="log-actions">
    <button type="button" class="primary" id="pick-folder">選擇資料夾</button>
    <input hidden id="folder-input" type="file" webkitdirectory multiple>
    <button type="button" class="secondary" id="pick-files">選取 TXT 檔</button>
    <button type="button" class="secondary" id="pick-pack">加入已生成的教材包</button>
    <input hidden id="pack-input" type="file" accept=".json">
    <input hidden id="logs-input" type="file" accept=".txt" multiple>
  </div>
  <p role="status" id="log-summary"></p>
  <div id="log-preview" hidden>
    <p>可直接修改英文。請先移除個資、機密與辨識錯誤，問題會存入本機與匯出的備份。規則模式套用通用句型，本機 AI 模式逐題生成兩級教材。</p>
    <label><input id="log-all" type="checkbox" checked> 全選</label>
    <div id="log-rows"></div>
    <div class="log-actions"><button class="primary" id="ai-screen" hidden>AI 清洗與去重</button><button class="primary" id="log-save"></button><button class="secondary" id="log-cancel">取消</button></div>
    <p role="status" id="ai-progress"></p><button class="secondary" id="ai-stop" hidden>停止處理</button><p role="alert" id="log-error"></p>
  </div>
</details>`;

export function bindLogs(root,lessons,save,call=requestAI){
  lessons=lessons.slice();
  const get=id=>root.querySelector('#'+id);
  const summary=get('log-summary'),preview=get('log-preview'),rows=get('log-rows'),all=get('log-all'),submit=get('log-save');
  const existing=new Set(lessons.flatMap(l=>[l.scene,l.source||l.scene,...l.followups]).map(keyFor));
  const hashes=new Set(lessons.map(l=>l.originalKey).filter(Boolean));
  const ai=get('use-ai'),analyze=get('ai-screen'),stop=get('ai-stop'),model=get('ai-model'),embedding=get('ai-embedding');
  const status=get('ai-status'),error=get('log-error'),progress=get('ai-progress');
  let screened=false,controller;
  function reset(){
    screened=false;error.textContent='';progress.textContent='';update();
  }
  async function connect(){
    status.textContent='連線中…';
    model.replaceChildren();embedding.replaceChildren();
    try{
      const names=await call({task:'models'});
      for(const name of names){
        const menu=/embed|nomic|bge-/i.test(name)?embedding:model;
        menu.add(new Option(name,name));
      }
      if(!model.length||!embedding.length)throw Error('請先在 LM Studio 準備語言及向量模型。');
      if(names.includes('qwen/qwen3.5-9b'))model.value='qwen/qwen3.5-9b';
      status.textContent='已連線。可先取消勾選部分問題，小批試做。';
    }catch(e){status.textContent=e.message+' 可取消 AI 選項使用規則模式。';}
    update();
  }
  ai.onchange=()=>{if(!ai.checked&&rows.querySelector('[data-upgrade]'))get('log-cancel').click();get('ai-config').hidden=!ai.checked;reset();if(ai.checked)connect();};
  get('ai-connect').onclick=()=>{reset();connect();};
  model.onchange=embedding.onchange=reset;
  stop.onclick=()=>controller?.abort();
  function start(){
    controller=new AbortController();
    error.textContent='';
    for(const el of root.querySelectorAll('button, input, select, textarea'))el.disabled=el!==stop;
    stop.hidden=false;
    const watch=new MutationObserver(()=>{if(!root.isConnected)controller?.abort();});
    watch.observe(root.parentNode,{childList:true});
    return ()=>{watch.disconnect();controller=null;stop.hidden=true;
      for(const el of root.querySelectorAll('button, input, select, textarea'))el.disabled=false;
      update();
    };
  }
  const selected=()=>Array.from(rows.children).filter(row=>row.querySelector('input').checked);
  function read(row){
    const q=row.querySelector('textarea').value.trim().replace(/\s+/g,' ');
    if(!/[a-z]/i.test(q)||q.split(' ').length<3)throw Error('請填入至少三個字的英文問題，或取消勾選。');
    return q;
  }
  analyze.onclick=async()=>{
    const finish=start();
    try{
      const targets=selected();
      const updating=new Set(targets.map(r=>r.dataset.upgrade).filter(Boolean));
      const refs=lessons.filter(l=>!updating.has(l.id)&&l.language==='en'&&l.track==='interview').map(l=>l.source||l.scene);
      const results=await screen(targets.map(read),refs,{model:model.value,embedding:embedding.value},
        s=>progress.textContent=s,controller.signal,call);
      const labels={keep:'保留',duplicate:'語意重複',noise:'雜訊'};
      results.forEach((r,i)=>{
        const row=targets[i];
        row.querySelector('input').checked=r.decision==='keep';
        row.querySelector('textarea').value=r.question;
        row.querySelector('small').textContent=labels[r.decision]+' · '+r.reason+(r.decision==='duplicate'?' · 對照題：'+r.match:'');
      });
      screened=true;
      progress.textContent='AI 已檢查 '+results.length+' 題，保留 '+selected().length+' 題，雜訊 '+results.filter(r=>r.decision==='noise').length+' 題，重複 '+results.filter(r=>r.decision==='duplicate').length+' 題。可修改或重新勾選。';
    }catch(e){progress.textContent='';error.textContent=controller.signal.aborted?'已停止，候選題保留。':e.message;}
    finally{finish();}
  };
  const pack=get('pack-input');
  get('pick-pack').onclick=()=>pack.click();
  pack.onchange=async()=>{
    const file=pack.files[0];
    pack.value='';
    if(!file)return;
    try{
      if(file.size>5*1024*1024)throw Error('教材包超過 5 MiB。');
      const data=JSON.parse(await file.text());
      if(!root.isConnected||controller)return;
      if(data?.format!=='context-lab-lessons-v1'||!Array.isArray(data.lessons)||!data.lessons.every(l=>l?.ai))throw Error('請使用分級教材包。完整備份請在設定頁還原。');
      const added=unpackLogs(data.lessons,lessons).filter(l=>!existing.has(keyFor(l.source))&&!hashes.has(l.originalKey));
      if(!added.length){summary.textContent='沒有新題目，題庫未變更。';return;}
      if(confirm('加入 '+added.length+' 課，跳過 '+(data.lessons.length-added.length)+' 道已匯入問題。現有練習與設定會保留。'))save(added);
    }catch(e){summary.textContent='無法加入教材包。'+e.message;}
  };
  const upgrade=get('upgrade-logs');
  const legacy=lessons.filter(l=>l.series==='logs'&&!l.ai);
  upgrade.hidden=!legacy.length;
  function appendRow(container,question,label,originalKey){
    const row=document.createElement('div');
    row.dataset.originalKey=originalKey;
    row.innerHTML='<label><input type="checkbox" checked> <span></span></label><textarea rows="2" lang="en" maxlength="500" aria-label="編輯英文提問"></textarea><small></small>';
    row.querySelector('span').textContent=label;
    row.querySelector('textarea').value=question;
    container.append(row);
    return row;
  }
  upgrade.onclick=()=>{
    reset();rows.replaceChildren();
    for(const l of legacy){
      const row=appendRow(rows,l.scene,'已匯入 · '+l.title,fingerprint(keyFor(l.scene)));
      row.dataset.upgrade=l.id;
    }
    preview.hidden=false;
    summary.textContent='已載入 '+legacy.length+' 道規則題。勾選要升級的題目，保留原始問題與練習紀錄。未升級的題目仍留在題庫。';
    update();
  };
  const buttons=[get('pick-folder'),get('pick-files')];
  if(!('webkitdirectory' in get('folder-input')))buttons[0].hidden=true;
  buttons.forEach((button,i)=>{
    const input=get(i?'logs-input':'folder-input');
    button.onclick=()=>input.click();
    input.onchange=async()=>{
      reset();
      const files=Array.from(input.files).filter(f=>/\.txt$/i.test(f.name));
      input.value='';
      preview.hidden=true;
      rows.replaceChildren();
      buttons.forEach(b=>b.disabled=true);
      const seen=new Set(existing);
      let segments=0,duplicates=0,failed=0;
      try{
        const fragment=document.createDocumentFragment();
        for(const [i,file] of files.entries()){
          if(!root.isConnected)return;
          summary.textContent='正在分析 '+(i+1)+' / '+files.length+' 份逐字稿…';
          let content;
          try{content=await file.text();}catch{failed++;continue;}
          const result=candidates(content,seen);
          segments+=result.segments;
          duplicates+=result.duplicates;
          for(const {time,question} of result.rows){
            const originalKey=fingerprint(keyFor(question));
            if(hashes.has(originalKey)){duplicates++;continue;}
            appendRow(fragment,question,file.name+' · '+time,originalKey);
          }
        }
        rows.append(fragment);
        summary.textContent=files.length+' 份 TXT · '+segments+' 片段 · 略過 '+(segments-duplicates-rows.childElementCount)+' 段 · 重複 '+duplicates+' 題 · 新增候選 '+rows.childElementCount+' 題'+(failed?' · 無法讀取 '+failed+' 份':'')+
          (!segments?'。請確認檔案內有 [0:00:01.00 --> 0:00:05.00] 英文提問。':!rows.childElementCount?'。沒有新的面試問題。':'');
        preview.hidden=!rows.childElementCount;
        get('log-error').textContent='';
        update();
      }finally{buttons.forEach(b=>b.disabled=false);}
    };
  });
  function update(){
    if(controller)return;
    const count=rows.querySelectorAll('input:checked').length;
    all.checked=count===rows.childElementCount;
    all.indeterminate=count>0&&!all.checked;
    analyze.hidden=!ai.checked||screened;
    analyze.disabled=!count||!model.value||!embedding.value;
    submit.hidden=ai.checked&&!screened;
    submit.disabled=!count;
    submit.textContent=(ai.checked?'產生兩級教材 · ':'產生 ')+count+' 課並加入題庫';
  }
  rows.onchange=update;
  all.onchange=()=>{for(const box of rows.querySelectorAll('input'))box.checked=all.checked;update();};
  get('log-cancel').onclick=()=>{rows.replaceChildren();reset();preview.hidden=true;summary.textContent='';};
  async function generate(){
    const finish=start();
    const targets=selected();
    let done=0;
    try{
      for(const row of targets){
        const source=read(row),key=keyFor(source);
        const old=legacy.find(l=>l.id===row.dataset.upgrade);
        if(!old&&existing.has(key)){row.querySelector('input').checked=false;row.querySelector('small').textContent='題庫已有相同問題';continue;}
        progress.textContent='正在生成 '+(done+1)+' / '+targets.length+' 課 · 已完成的課程已儲存，請保持在本頁。';
        const result=await call({task:'lesson',model:model.value,question:source},controller.signal);
        if(!root.isConnected||controller.signal.aborted)return;
        const lesson=unpackLogs([{source:old?.scene||source,ai:result,originalKey:row.dataset.originalKey}],lessons);
        save(lesson,false);
        if(!old)lessons.push(...lesson);
        else lessons[lessons.indexOf(old)]=lesson[0];
        if(old)legacy.splice(legacy.indexOf(old),1);
        upgrade.hidden=!legacy.length;
        existing.add(key);hashes.add(row.dataset.originalKey);done++;row.remove();
      }
      save([],true);
    }catch(e){
      progress.textContent='已儲存 '+done+' 課。未完成的題目可重試。';
      error.textContent=controller.signal.aborted?'已停止。':e.message;
    }finally{finish();}
  }
  submit.onclick=()=>{
    if(ai.checked)return generate();
    const seen=new Set(existing),questions=[];
    try{
      for(const row of rows.children){
        if(!row.querySelector('input').checked)continue;
        const field=row.querySelector('textarea');
        const question=field.value.trim().replace(/\s+/g,' ');
        if(!/[a-z]/i.test(question)||question.split(' ').length<3){field.focus();throw Error('請填入至少三個字的英文問題，或取消勾選。');}
        const key=keyFor(question);
        if(seen.has(key))continue;
        seen.add(key);questions.push(question);
      }
      if(!questions.length)throw Error('已選問題都在題庫中。');
      save(unpackLogs(questions,lessons));
    }catch(e){get('log-error').textContent=e.message;}
  };
}
