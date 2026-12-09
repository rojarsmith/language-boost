function questionReviewStore(prefix, title, defaults = {}) {
  const unsaved = new Map();

  function progress(key) {
    if (unsaved.has(key)) return unsaved.get(key);
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(saved?.answers)) return saved;
    } catch {}
    return {answers:[], ...defaults};
  }

  function save(key, record) {
    try { localStorage.setItem(key,JSON.stringify(record)); unsaved.delete(key); }
    catch {
      unsaved.set(key,record);
      const note = document.getElementById('storage-note');
      note.textContent = '瀏覽器無法儲存，'+title+'進度暫時只保留在目前分頁。';
      note.hidden = false;
    }
  }

  function questionKey(examId,id) {
    return prefix + encodeURIComponent(examId) + ':' + id;
  }

  return {questionKey,progress,save};
}

function createQuestionReview({part, prefix, command, title, heading, later, understood, verb, body, getAnswer}) {
  const start = command+'-start';
  const {questionKey,progress,save} = questionReviewStore(prefix,title,{rated:0,understanding:null});

  function items(groups) {
    return groups.flatMap(({exam,items}) => items.filter(({q}) => q.part === part).map(({q,number}) => {
      const key = questionKey(exam.id,q.id);
      return {key, q, number, form:exam.form, record:progress(key)};
    }));
  }

  function next(rows) {
    return rows.find(({record}) => record.understanding === 'later') ||
      rows.find(({record}) => record.answers.length > record.rated) ||
      rows.find(({record}) => !record.answers.length);
  }

  function panel(groups) {
    const rows = items(groups);
    if (!rows.length) return '';
    const deferred = rows.filter(({record}) => record.understanding === 'later').length;
    const done = rows.filter(({record}) => record.understanding === 'understood').length;
    const answered = rows.filter(({record}) => record.answers.length);
    const right = answered.filter(({record}) => record.answers.at(-1).correct).length;
    const row = next(rows);
    return '<div class="lesson"><h4 id="'+command+'-title" tabindex="-1">'+heading+'</h4>'+
      '<p>'+later+' '+deferred+' 題 · '+understood+' '+done+' 題 · 尚未重選 '+(rows.length-answered.length)+' 題</p>'+
      (answered.length ? '<p>各題最近一次重選：答對 '+right+' 題 · 答錯 '+(answered.length-right)+' 題</p>' : '')+
      (row ? '<button type="button" class="action light" id="'+start+'" data-mock="'+start+'">'+
        (row.record.answers.length ? '接續' : '開始')+verb+'</button>' : '')+'</div>';
  }

  function show(row) {
    const {q,form,number,key,record} = row;
    const answer = record.answers.length > record.rated ? record.answers.at(-1) : null;
    const rating = '<div class="result-buttons"><button type="button" class="action" data-mock="'+command+'-understood">'+understood+'</button>'+
      '<button type="button" class="action light" data-mock="'+command+'-later">'+later+'</button></div>';
    const listening = q.mode === 'L';
    const context = listening ? originalRecording(q,command+'-replay') :
      '<p class="passage" lang="en">'+q.material.replaceAll('||','\n')+'</p><h3 class="quiz-prompt" lang="en">'+q.prompt+'</h3>';
    modal(quizHeading(title,form+' 卷 · 第 '+number+' 題 · '+(listening?'聽力':'閱讀')+' Part '+part)+
      '<div data-question-review-key="'+key+'" data-count="'+record.answers.length+'" data-review-return="'+start+'">'+context+
      body(q,answer)+(answer ? rating : '')+'</div>');
    dialog.querySelector(answer ? '.feedback h3' : '#quiz-title').focus();
    if (listening && !answer) dialog.querySelector('audio').play().catch(() => {});
  }

  function handle(control, getGroups) {
    const action = control.dataset.mock;
    if (action === start) {
      if (dialog.open) return;
      const row = next(items(getGroups()));
      if (row) show(row); else render();
      return;
    }
    const view = control.closest('[data-question-review-key]');
    if (!view) return;
    function update() {
      if (!dialog.open || !view.isConnected) return;
      const row = items(getGroups()).find(item => item.key === view.dataset.questionReviewKey);
      if (!row || row.record.understanding === 'understood') { dialog.close(); return; }
      const {record,q,key} = row;
      if (record.answers.length !== Number(view.dataset.count)) { show(row); return; }
      if (action === command+'-replay' && q.mode === 'L') {
        replayRecording(view.querySelector('audio'));
      } else if (action === command+'-answer') {
        if (record.rated === record.answers.length) {
          const response = getAnswer(control,q);
          if (!response) return;
          record.answers.push({...response, correct:response.choice === q.right});
          save(key,record);
        }
        show(row);
      } else if (action === command+'-later' || action === command+'-understood') {
        if (record.rated < record.answers.length) {
          record.understanding = action === command+'-later' ? 'later' : 'understood';
          record.rated = record.answers.length;
          save(key,record);
        }
        dialog.close();
      }
    }
    if (navigator.locks) return navigator.locks.request(view.dataset.questionReviewKey,update);
    update();
  }

  return {prefix, panel, handle, answersFor:(examId,id) => progress(questionKey(examId,id)).answers};
}

const readingReview = createQuestionReview({
  part:7,
  prefix:'peakline-reading-review-v1:', command:'read', title:'拆解閱讀原題', heading:'沒讀懂題意，拆解 Part 7 原題',
  later:'下次再讀', understood:'已讀懂', verb:'拆解',
  body(q,answer) {
    const [task,clue] = readingHints[q.id];
    const hints = '<details><summary>題目要找什麼</summary><p>'+task+'</p>'+
      '<details><summary>回原文找哪個線索</summary><p>'+clue+'</p></details></details>';
    if (answer) return hints+'<div class="feedback"><h3 tabindex="-1">'+(answer.correct?'這次答對了':'這次答錯了')+'</h3>'+
      '<p>你的選擇：'+q.choices[answer.choice]+'</p><p><strong>正解：'+q.choices[q.right]+'</strong></p><p>'+q.why+'</p></div>';
    return hints+'<div class="answer-grid">'+q.choices.map((text,i) => '<button type="button" class="choice" data-mock="read-answer" data-choice="'+i+'">'+
      '<span class="letter">'+String.fromCharCode(65+i)+'</span><span lang="en">'+text+'</span></button>').join('')+'</div>';
  },
  getAnswer(control,q) {
    const choice = Number(control.dataset.choice);
    return Number.isInteger(choice) && q.choices[choice] != null ? {choice} : null;
  }
});
