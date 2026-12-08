const similarPractice = (() => {
  const prefix = 'peakline-similar-comparison-v1:';
  const unsaved = new Map();
  const skillByPart = {2:'focus-reply',7:'focus-docs'};

  function result(id) {
    if (unsaved.has(id)) return unsaved.get(id);
    try { return JSON.parse(localStorage.getItem(prefix+id)); }
    catch { return null; }
  }

  function save(id,record) {
    try { localStorage.setItem(prefix+id,JSON.stringify(record)); unsaved.delete(id); }
    catch {
      unsaved.set(id,record);
      const note = document.getElementById('storage-note');
      note.textContent = '瀏覽器無法儲存，同類新題結果暫時只保留在目前分頁。';
      note.hidden = false;
    }
  }

  function next(part) {
    return similarQuestions.find(q=>q.part===part && !result(q.id));
  }

  function stages(q,record) {
    return '原題：'+shortlist.labels[record.originalStage]+' ／ 新題：'+shortlist.labels[shortlist.stage(q,record)];
  }

  function panel(original,examId,originalStage) {
    const {part} = original;
    if (!focusSkills[skillByPart[part]]?.mockIds.includes(original.id)) return '';
    const source = encodeURIComponent(examId)+':'+original.id;
    const history = similarQuestions.filter(q=>q.part===part).map((q,index)=>{
      const record = result(q.id);
      return record?.source===source ? '<p><span class="meta">新題 '+(index+1)+'</span> · <span>'+stages(q,record)+'</span></p>' : '';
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
      context+(answer ? '<h3 tabindex="-1" data-stage-result>'+stages(q,answer)+'</h3>' : '')+shortlist.body(q,answer,'similar-answer')+'</div>');
    dialog.querySelector(answer ? '[data-stage-result]' : '#quiz-title').focus();
    if (listening && !answer) dialog.querySelector('audio').play().catch(()=>{});
  }

  function handle(control) {
    const view = control.closest('[data-similar-source]');
    if (!view) return;
    const {similarSource:source,originalStage} = view.dataset;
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

  return {prefix,panel,handle};
})();
