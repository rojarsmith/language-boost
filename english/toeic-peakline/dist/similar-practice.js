const similarPractice = (() => {
  const prefix = 'peakline-similar-comparison-v1:';
  const stepPrefix = 'peakline-similar-step-v1:';
  const unsaved = new Map();
  const skillByPart = {2:'focus-reply',7:'focus-docs'};
  const verification = createStepVerification({result,save,stepPrefix,stepFields,skillByPart});

  function result(id,namespace=prefix) {
    const key = namespace+id;
    if (unsaved.has(key)) return unsaved.get(key);
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function save(id,record,namespace=prefix) {
    const key = namespace+id;
    try { localStorage.setItem(key,JSON.stringify(record)); unsaved.delete(key); }
    catch {
      unsaved.set(key,record);
      const note = document.getElementById('storage-note');
      note.textContent = '瀏覽器無法儲存，同類新題與回練結果暫時只保留在目前分頁。';
      note.hidden = false;
    }
  }

  function next(part) {
    return similarQuestions.find(q=>q.part===part && !result(q.id));
  }

  function stages(q,record) {
    return '原題：'+shortlist.labels[record.originalStage]+' ／ 新題：'+shortlist.labels[shortlist.stage(q,record)];
  }

  function stepOffer(q,record,inHistory=false) {
    const stage = shortlist.stage(q,record);
    if (record.originalStage==='missed' && stage==='wrong') return '<p>這次已經把正解留在最後兩項</p>';
    if (stage!==record.originalStage || stage==='right') return '';
    const done = result(q.id,stepPrefix);
    const id = inHistory ? ' id="step-'+q.id+'"' : '';
    return '<button type="button" class="action light" data-mock="similar-step" data-item="'+q.id+'"'+id+'>'+
      (done?'已完成回練 · 查看依據':'回練這一步')+'</button>'+
      (done && inHistory ? verification.history(q,record,done) : '');
  }

  function stepFields(q,record) {
    if (record.originalStage==='missed') return q.clues;
    return [{prompt:'當時圈的兩項中，哪一項可以排除？', options:record.pair.map(i=>String.fromCharCode(65+i)+'. '+q.choices[i]),
      right:record.pair.indexOf(record.choice)}];
  }

  function showStep(q,record) {
    const done = result(q.id,stepPrefix);
    const clues = record.originalStage==='missed';
    const listening = q.part===2;
    const fields = stepFields(q,record);
    const context = listening ? '<audio class="audio" controls aria-label="重聽問句" src="audio/'+q.id+'-question.mp3"></audio>' :
      '<p class="passage" lang="en">'+q.material+'</p><p lang="en">'+q.prompt+'</p>';
    const title = clues ? '找線索' : '排除干擾項';
    let content;
    if (done) {
      const recap = fields.map(({prompt,options,right},i)=>{
        const selected = done.answers[i];
        return '<div class="lesson"><h4>'+prompt+'</h4><p>你的判斷：'+options[selected]+'</p><p>'+
          (right===selected?'判斷正確':'正確判斷：'+options[right])+'</p></div>';
      }).join('');
      const evidence = listening ? '<h4>問句與合適的回應</h4><p lang="en">'+q.material+'</p><p lang="en">'+q.choices[q.right]+'</p>' :
        '<h4>原文證據</h4><blockquote lang="en">'+q.evidence+'</blockquote>';
      content = '<h3 data-step-feedback tabindex="-1">回練已完成</h3>'+recap+evidence+
        (clues?'':'<p>'+q.reasons[record.choice]+'</p>')+'<p>'+q.reasons[q.right]+'</p>';
    } else {
      const groups = fields.map(({prompt,options},i)=>'<fieldset class="compare-options"><legend>'+prompt+'</legend>'+
        options.map((option,index)=>'<label><input type="radio" name="step-'+i+'" value="'+index+'" required> <span'+
          (clues?'':' lang="en"')+'>'+option+'</span></label>').join('')+'</fieldset>').join('');
      content = '<form data-step-item="'+q.id+'" aria-labelledby="quiz-title">'+groups+
        '<button type="submit" class="action">送出判斷</button></form>';
    }
    modal(quizHeading(title,'Part '+q.part+' · '+focusSkills[skillByPart[q.part]].name)+
      '<div data-review-return="step-'+q.id+'">'+context+content+'</div>');
    dialog.querySelector(done?'[data-step-feedback]':'#quiz-title').focus();
    if (listening && !done) dialog.querySelector('audio').play().catch(()=>{});
  }

  document.addEventListener('submit',event=>{
    const form = event.target;
    if (!form.matches('form[data-step-item]')) return;
    event.preventDefault();
    const q = similarQuestions.find(item=>item.id===form.dataset.stepItem);
    const record = result(q.id);
    if (!record) return;
    const data = new FormData(form);
    const fields = stepFields(q,record);
    const answers = fields.map((_,i)=>Number.parseInt(data.get('step-'+i),10));
    if (fields.some(({options},i)=>options[answers[i]]==null)) return;
    function finish() {
      if (!dialog.open || !form.isConnected) return;
      if (!result(q.id,stepPrefix)) save(q.id,{answers,completedDay:day()},stepPrefix);
      showStep(q,record);
    }
    if (navigator.locks) navigator.locks.request(stepPrefix+q.id,finish);
    else finish();
  });

  function panel(original,examId,originalStage) {
    const {part} = original;
    if (!focusSkills[skillByPart[part]]?.mockIds.includes(original.id)) return '';
    const source = encodeURIComponent(examId)+':'+original.id;
    const history = similarQuestions.filter(q=>q.part===part).map((q,index)=>{
      const record = result(q.id);
      return record?.source===source ? '<p><span class="meta">新題 '+(index+1)+'</span> · <span>'+stages(q,record)+'</span></p>'+stepOffer(q,record,true) : '';
    }).join('');
    if (originalStage==='right' && !history) return '';
    const anchor = 'similar-'+source;
    let action = '';
    if (originalStage!=='right') {
      action = next(part) ? '<button type="button" class="action light" id="'+anchor+'" data-mock="similar-start">練一題同類新題</button>' :
        '<p class="meta" tabindex="-1" id="'+anchor+'">這類新題已練完</p>';
    }
    return '<section class="lesson" data-similar-source="'+source+'" data-original-stage="'+originalStage+'" data-part="'+part+'">'+
      '<h5>同類新題 · '+focusSkills[skillByPart[part]].name+'</h5>'+history+action+'</section>';
  }

  function show(q,source,originalStage,answer) {
    const listening = q.mode==='L';
    const context = listening ? '<audio class="audio" controls aria-label="同類新題錄音" src="audio/'+q.id+'.mp3"></audio>' :
      '<p class="passage" lang="en">'+q.material+'</p><h3 lang="en">'+q.prompt+'</h3>';
    modal(quizHeading('練一題同類新題','Part '+q.part+' · '+focusSkills[skillByPart[q.part]].name)+
      '<div data-similar-source="'+source+'" data-original-stage="'+originalStage+'" data-review-return="similar-'+source+'">'+
      context+(answer ? '<h3 tabindex="-1" data-stage-result>'+stages(q,answer)+'</h3>'+stepOffer(q,answer) : '')+shortlist.body(q,answer,'similar-answer')+'</div>');
    dialog.querySelector(answer ? '[data-stage-result]' : '#quiz-title').focus();
    if (listening && !answer) dialog.querySelector('audio').play().catch(()=>{});
  }

  function handle(control) {
    const view = control.closest('[data-similar-source]');
    if (!view) return;
    const {similarSource:source,originalStage} = view.dataset;
    if (control.dataset.mock==='similar-step') {
      const q = similarQuestions.find(item=>item.id===control.dataset.item);
      const record = result(q.id);
      if (record?.source===source) showStep(q,record);
      return;
    }
    if (control.dataset.mock==='similar-start') {
      if (dialog.open) return;
      const q = next(Number(view.dataset.part));
      if (q) show(q,source,originalStage); else render();
      return;
    }
    const q = similarQuestions.find(q=>q.id===control.closest('[data-compare-question]')?.dataset.compareQuestion);
    if (!q) return;
    function submit() {
      if (!dialog.open || !control.isConnected) return;
      const response = shortlist.getAnswer(control,q);
      if (!response) return;
      let record = result(q.id);
      if (record && (record.source!==source || record.originalStage!==originalStage)) {
        modal(quizHeading('這題已在其他分頁完成','同類新題')+'<p data-review-return="similar-'+source+'">請回到原題選取剩餘的新題。</p>');
        return;
      }
      if (!record) {
        record = {...response, correct:response.choice===q.right, source, originalStage};
        save(q.id,record);
      }
      show(q,source,originalStage,record);
    }
    if (navigator.locks) return navigator.locks.request(prefix+q.id,submit);
    submit();
  }

  return {prefix,stepPrefix,panel,handle,verification};
})();
