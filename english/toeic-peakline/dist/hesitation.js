const hesitationReview = (() => {
  const store = questionReviewStore('peakline-hesitation-v1:', '猶豫題複習');
  const types = {2:'focus-reply', 7:'focus-docs'};

  function markedRows(exam, rows) {
    return rows.flatMap((row,index) => exam.hesitant?.includes(index) ? [{...row,number:index+1}] : []);
  }

  function questionLink(exam, row, origin) {
    const {q,number} = row, type = types[q.part];
    const label = '第 '+number+' 題';
    if (!focusSkills[type]?.mockIds.includes(q.id)) return '<button type="button" class="text-btn" data-mock="hesitation-detail" aria-controls="detail-'+
      q.id+'">'+label+' · '+q.skill+'</button>';
    const key = store.questionKey(exam.id,q.id);
    const previous = store.progress(key).answers.at(-1);
    return '<button type="button" class="action light" data-mock="hesitation-open" data-result="'+encodeURIComponent(exam.id)+
      '" data-question="'+q.id+'" id="hesitation-'+origin+'-'+q.id+'">'+label+' · '+focusSkills[type].name+'</button>'+
      (previous ? '<small>上次比較'+(previous.correct?'答對':'答錯')+'</small>' : '');
  }

  function summary(exam, rows) {
    if (exam.kind==='short') return '';
    const marked = markedRows(exam,rows);
    let body = '<p class="meta">'+(exam.hesitant ? '這次沒有標記猶豫題。' : '無猶豫標記紀錄')+'</p>';
    if (marked.length) {
      const groups = [['答對',marked.filter(r=>r.correct)],['答錯',marked.filter(r=>r.choice!=null && !r.correct)],
        ['留白',marked.filter(r=>r.choice==null)]];
      body = groups.map(([label,items])=>'<div><h3>'+label+' '+items.length+' 題</h3>'+
        (items.length ? '<ul>'+items.map(row=>'<li>'+questionLink(exam,row,'result')+'</li>').join('')+'</ul>' : '')+'</div>').join('');
    }
    return '<section class="panel resource" id="hesitation-summary"><h2>優先回看猶豫題</h2>'+body+'</section>';
  }

  function tracked(exam,rows,type,origin) {
    if (!Array.isArray(exam.hesitant)) return '<p class="meta">無猶豫標記紀錄</p>';
    const items = markedRows(exam,rows).filter(({q})=>focusSkills[type].mockIds.includes(q.id));
    const counts = countFocus(items,type);
    const breakdown = items.length ? '（答對 '+counts.right+'、答錯 '+counts.wrong+'、留白 '+counts.blank+'）' : '';
    return '<p>同技巧曾猶豫 '+items.length+' 題'+breakdown+'</p>'+items.map(row=>questionLink(exam,row,origin)).join('');
  }

  function open(exam, questions, control) {
    const index = questions.findIndex(q=>q.id===control.dataset.question);
    const q = questions[index];
    if (!exam.hesitant?.includes(index) || !focusSkills[types[q?.part]]?.mockIds.includes(q.id)) return;
    const key = store.questionKey(exam.id,q.id);
    const origin = control.id;
    function show(record, retry=false) {
      const answer = !retry && record.answers.at(-1);
      const context = q.mode==='L' ? '<audio class="audio" controls aria-label="題目錄音" src="audio/'+q.id+'.mp3"></audio>' :
        '<p class="passage" lang="en">'+q.material.replaceAll('||','\n')+'</p><h3 lang="en">'+q.prompt+'</h3>';
      modal(quizHeading('猶豫題兩項比較',exam.form+' 卷 · 第 '+(index+1)+' 題 · Part '+q.part)+
        '<div data-review-return="'+origin+'">'+context+shortlist.body(q,answer,'hesitation-answer')+
        (answer ? '<button type="button" class="action light" data-mock="hesitation-retry">再比較一次</button>' : '')+'</div>');
      const view = dialog.querySelector('[data-review-return]');
      view.querySelector('[data-mock]').addEventListener('click', event=>{
        if (answer) {show(store.progress(key),true);return}
        const response = shortlist.getAnswer(event.currentTarget,q);
        if (!response) return;
        function submit() {
          if (!dialog.open || !view.isConnected) return;
          const current = store.progress(key);
          if (current.answers.length===record.answers.length) {
            current.answers.push({...response,correct:response.choice===q.right});
            store.save(key,current);
          }
          show(current);
        }
        if (navigator.locks) navigator.locks.request(key,submit); else submit();
      });
      dialog.querySelector(answer ? '.feedback h3' : '#quiz-title').focus();
    }
    show(store.progress(key));
  }

  return {summary,tracked,open};
})();
