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

  function show(q,record,returnId) {
    const item = similarQuestions.find(i=>i.id===record.item);
    const context = q.mode==='L' ? '<audio class="audio" controls aria-label="驗證題錄音" src="audio/'+q.id+'.mp3"></audio>' :
      '<p class="passage" lang="en">'+q.material+'</p><h3 lang="en">'+q.prompt+'</h3>';
    const recap = record.answer ? trail(item,result(item.id),completion(item),{q,record}) : '';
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
    function update() {
      if (!control.isConnected) return;
      let record = result(id,prefix);
      if (command==='step-check-review') {
        if (record?.answer) show(q,record,control.id);
        return;
      }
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

  return {prefix,home,history,handle};
}
