function createStepVerification({result,save,stepPrefix,stepFields,skillByPart}) {
  const prefix = 'peakline-next-day-check-v1:';
  const skill = q => focusSkills[skillByPart[q.part]].name;

  // Undated legacy steps wait until the calendar day after this installation first sees them.
  function completion(item) {
    const step = result(item.id,stepPrefix);
    if (step && !step.completedDay && !step.observedDay) {
      step.observedDay = day();
      save(item.id,step,stepPrefix);
    }
    return step;
  }
  document.addEventListener('DOMContentLoaded',()=>similarQuestions.forEach(completion),{once:true});

  function checks() {
    return stepVerificationQuestions.map(q=>({q,record:result(q.id,prefix)}));
  }

  function plan() {
    const today = day();
    const pool = checks();
    const current = pool.find(({record})=>record && !record.answer) ||
      pool.find(({record})=>record?.finishedDay===today);
    if (current) return {...current,item:similarQuestions.find(item=>item.id===current.record.item)};
    const pending = [];
    for (const item of similarQuestions) {
      const done = completion(item);
      const since = done?.completedDay || done?.observedDay;
      if (since && since<today && result(item.id) && !pool.some(({record})=>record?.item===item.id)) pending.push({item,since});
    }
    pending.sort((a,b)=>a.since.localeCompare(b.since));
    for (const {item} of pending) {
      const free = pool.find(({q,record})=>q.part===item.part && !record);
      if (free) return {...free,item};
    }
    return pending.length ? {exhausted:true} : null;
  }

  function home() {
    const offer = plan();
    if (!offer) return '';
    const title = '<h3>隔天新題驗證</h3>';
    if (offer.exhausted) return '<div class="lesson">'+title+'<p>同技巧驗證題已用完，保留待驗證紀錄。</p></div>';
    const {q,item,record} = offer;
    const label = record?.answer ? '查看今日驗證結果' : record ? '繼續今日驗證' : '開始今日驗證';
    return '<div class="lesson">'+title+'<p>Part '+q.part+' · '+skill(q)+' · 1 題</p>'+
      '<button type="button" class="action light" data-mock="step-check-open" id="daily-step-check" data-item="'+item.id+'" data-check="'+q.id+'">'+label+'</button></div>';
  }

  function interpretation(before,after) {
    if (after==='right') return before==='missed' ? '這次已把正解圈進兩項，也選出了正解。' : '這次成功排除干擾項，選出了正解。';
    if (after==='wrong') return before==='missed' ? '這次已把正解留在最後兩項，接下來練排除干擾項。' : '能把正解圈進兩項，最後取捨仍要練排除干擾項。';
    return before==='wrong' ? '上次圈到了正解，這次在圈選時漏掉了；先回練找線索。' : '這次仍在圈選時漏掉正解，繼續練找線索。';
  }

  function trail(item,original,done,check) {
    const letter = i=>String.fromCharCode(65+i);
    const first = '首次判斷：'+shortlist.labels[shortlist.stage(item,original)]+'（圈選 '+original.pair.map(letter).join('、')+'，最後選 '+letter(original.choice)+'）';
    const fields = stepFields(item,original);
    const recap = fields.map(({prompt,options,right},i)=>{
      const selected = done.answers[i];
      return '<li>'+prompt+'　當時選了「'+options[selected]+'」。'+
        (selected===right?'判斷正確。':'正確判斷是「'+options[right]+'」。')+'</li>';
    }).join('');
    let outcome = '<p>隔天新題驗證：待驗證</p>';
    if (check?.record.answer) {
      const {q,record} = check;
      const after = shortlist.stage(q,record.answer);
      outcome = '<p>隔天新題驗證：'+shortlist.labels[after]+'（圈選 '+record.answer.pair.map(letter).join('、')+'，最後選 '+letter(record.answer.choice)+'）</p>'+
        '<p>'+interpretation(original.originalStage,after)+'</p>';
    } else if (!checks().some(({q,record})=>q.part===item.part && (!record || record.item===item.id))) {
      outcome = '<p>隔天新題驗證：同技巧驗證題已用完，保留待驗證紀錄。</p>';
    }
    return '<div class="lesson"><p>'+first+'</p><p>回練內容：'+(original.originalStage==='missed'?'找線索':'排除干擾項')+'</p><ul>'+recap+'</ul>'+outcome+'</div>';
  }

  function history(item,original,done) {
    const check = checks().find(({record})=>record?.item===item.id);
    return trail(item,original,done,check)+(check?.record.answer ?
      '<button type="button" class="text-btn" id="history-'+check.q.id+'" data-mock="step-check-review" data-check="'+check.q.id+'">回看驗證依據</button>' : '');
  }

  function submitted() {
    return checks().filter(({record})=>record?.answer)
      .map(({q})=>({id:q.id,type:skillByPart[q.part]}));
  }

  function archive(sourceLabel,trackingOffer,timedOutcome) {
    const pool = checks(); // One storage key per dedicated question, written on first submission.
    const dateLabel = date => /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '日期未記錄';
    const sections = [2,7].map(part=>{
      const recent = pool.filter(({q,record})=>q.part===part && record?.answer)
        .sort((a,b)=>(b.record.finishedDay || '').localeCompare(a.record.finishedDay || '')).slice(0,3);
      const counts = {missed:0,wrong:0,right:0};
      const rows = recent.map(({q,record})=>{
        const stage = shortlist.stage(q,record.answer);
        counts[stage]++;
        const label = dateLabel(record.finishedDay)+' · '+sourceLabel(result(record.item)?.source);
        return '<li><button type="button" class="text-btn" id="archive-'+q.id+'" data-mock="step-check-review" data-check="'+q.id+'">'+
          label+' · '+shortlist.labels[stage]+'</button>'+timedOutcome(q.id,skillByPart[part])+'</li>';
      }).join('');
      const summary = Object.entries(counts).map(([stage,n])=>shortlist.labels[stage]+' '+n+' 題').join(' ／ ');
      return '<section><h3>Part '+part+' · '+focusSkills[skillByPart[part]].name+'</h3><p>'+summary+'</p>'+
        (rows?'<ul>'+rows+'</ul>':'<p class="meta">尚無已送出的驗證。</p>')+'</section>';
    }).join('');

    const waiting = [], exhausted = [];
    for (const item of similarQuestions) {
      const done = result(item.id,stepPrefix), original = result(item.id);
      if (!done || !original) continue;
      const check = pool.find(({record})=>record?.item===item.id);
      if (check?.record.answer) continue;
      const noQuestions = !check && !pool.some(({q,record})=>q.part===item.part && !record);
      const date = check ? '開題 '+dateLabel(check.record.startedDay) :
        done.completedDay ? '回練 '+dateLabel(done.completedDay) : '回練日期未記錄';
      const status = check ? ' · 已開題' : '';
      (noQuestions?exhausted:waiting).push('<li>'+date+' · '+sourceLabel(original.source)+' · Part '+item.part+' '+skill(item)+status+'</li>');
    }
    const pending = (title,rows)=>rows.length?'<h4>'+title+'</h4><ul>'+rows.join('')+'</ul>':'';
    const open = document.getElementById('step-check-archive')?.open;
    return '<details class="panel resource" id="step-check-archive"'+(open?' open':'')+'><summary>隔天驗證履歷</summary>'+
      '<p class="meta">每項技巧列出最近 3 次已送出的驗證。點選紀錄可回看判斷與依據。</p>'+
      trackingOffer+'<div class="outcome-sections">'+sections+'</div><h3>待驗證紀錄</h3>'+
      (pending('未送出',waiting)+pending('題庫已用完',exhausted) || '<p class="meta">目前沒有待驗證紀錄。</p>')+'</details>';
  }

  function show(q,record,returnId) {
    const item = similarQuestions.find(i=>i.id===record.item);
    const context = q.mode==='L' ? '<audio class="audio" controls aria-label="驗證題錄音" src="audio/'+q.id+'.mp3"></audio>' :
      '<p class="passage" lang="en">'+q.material+'</p><h3 lang="en">'+q.prompt+'</h3>';
    const original = item && result(item.id), done = item && result(item.id,stepPrefix);
    const recap = !record.answer ? '' : original && done ? trail(item,original,done,{q,record}) :
      '<p class="meta">這筆驗證缺少首次判斷或回練紀錄。</p>';
    modal(quizHeading('隔天新題驗證','Part '+q.part+' · '+skill(q))+'<div data-review-return="'+returnId+'">'+
      context+shortlist.body(q,record.answer,'step-check-answer')+recap+'</div>');
    dialog.querySelector(record.answer?'.feedback h3':'#quiz-title').focus();
    if (q.mode==='L' && !record.answer) dialog.querySelector('audio').play().catch(()=>{});
  }

  function handle(control) {
    const command = control.dataset.mock;
    const id = control.dataset.check || control.closest('[data-compare-question]')?.dataset.compareQuestion;
    const q = stepVerificationQuestions.find(item=>item.id===id);
    if (!q) return;
    if (command==='step-check-review') {
      const record = result(id,prefix);
      if (record?.answer) show(q,record,control.id);
      return;
    }
    function update() {
      if (!control.isConnected) return;
      let record = result(id,prefix);
      if (command==='step-check-open') {
        if (dialog.open) return;
        const offer = plan();
        if (offer?.q?.id!==id || offer.item.id!==control.dataset.item) {render();return}
        if (!record) {
          record = {item:offer.item.id,startedDay:day()};
          save(id,record,prefix);
        }
      } else {
        if (!dialog.open || !record) return;
        if (!record.answer) {
          const choice = shortlist.getAnswer(control,q);
          if (!choice) return;
          record = {...record,finishedDay:day(),answer:{...choice,correct:choice.choice===q.right}};
          save(id,record,prefix);
        }
      }
      show(q,record,'daily-step-check');
    }
    if (navigator.locks) return navigator.locks.request(prefix,update);
    update();
  }

  return {prefix,home,history,archive,handle,submitted};
}
