const readingReview = (() => {
  const prefix = 'peakline-reading-review-v1:';
  const unsaved = new Map();

  function progress(key) {
    if (unsaved.has(key)) return unsaved.get(key);
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(saved?.answers)) return saved;
    } catch {}
    return {answers:[], rated:0, understanding:null};
  }

  function save(key, record) {
    try { localStorage.setItem(key,JSON.stringify(record)); unsaved.delete(key); }
    catch {
      unsaved.set(key,record);
      const note = document.getElementById('storage-note');
      note.textContent = '瀏覽器無法儲存，閱讀拆解進度暫時只保留在目前分頁。';
      note.hidden = false;
    }
  }

  function items(groups) {
    return groups.flatMap(({exam,items}) => items.filter(({q}) => q.part === 7).map(({q,number}) => {
      const key = prefix + encodeURIComponent(exam.id) + ':' + q.id;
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
    const later = rows.filter(({record}) => record.understanding === 'later').length;
    const done = rows.filter(({record}) => record.understanding === 'understood').length;
    const answered = rows.filter(({record}) => record.answers.length);
    const right = answered.filter(({record}) => record.answers.at(-1).correct).length;
    const row = next(rows);
    return '<div class="lesson"><h4 id="reading-review-title" tabindex="-1">沒讀懂題意，拆解 Part 7 原題</h4>'+
      '<p>下次再讀 '+later+' 題 · 已讀懂 '+done+' 題 · 尚未重選 '+(rows.length-answered.length)+' 題</p>'+
      (answered.length ? '<p>各題最近一次重選：答對 '+right+' 題 · 答錯 '+(answered.length-right)+' 題</p>' : '')+
      (row ? '<button type="button" class="action light" id="read-start" data-mock="read-start">'+
        (row.record.answers.length ? '接續拆解' : '開始拆解')+'</button>' : '')+'</div>';
  }

  function show(row) {
    const {q,form,number,key,record} = row;
    const [task,clue] = readingHints[q.id];
    const answer = record.answers.length > record.rated ? record.answers.at(-1) : null;
    const hints = '<details><summary>題目要找什麼</summary><p>'+task+'</p>'+
      '<details><summary>回原文找哪個線索</summary><p>'+clue+'</p></details></details>';
    const choices = q.choices.map((text,i) => '<button type="button" class="choice" data-mock="read-answer" data-choice="'+i+'">'+
      '<span class="letter">'+String.fromCharCode(65+i)+'</span><span lang="en">'+text+'</span></button>').join('');
    const feedback = answer ? '<div class="feedback"><h3 tabindex="-1">'+(answer.correct?'這次答對了':'這次答錯了')+'</h3>'+
      '<p>你的選擇：'+q.choices[answer.choice]+'</p><p><strong>正解：'+q.choices[q.right]+'</strong></p><p>'+q.why+'</p>'+
      '<div class="result-buttons"><button type="button" class="action" data-mock="read-understood">已讀懂</button>'+
      '<button type="button" class="action light" data-mock="read-later">下次再讀</button></div></div>' : '';
    modal(quizHeading('拆解閱讀原題',form+' 卷 · 第 '+number+' 題 · 閱讀 Part 7')+
      '<div data-reading-key="'+key+'" data-count="'+record.answers.length+'" data-review-return="read-start">'+
      '<p class="passage" lang="en">'+q.material.replaceAll('||','\n')+'</p><h3 class="quiz-prompt" lang="en">'+q.prompt+'</h3>'+
      hints+(answer ? feedback : '<div class="answer-grid">'+choices+'</div>')+'</div>');
    dialog.querySelector(answer ? '.feedback h3' : '#quiz-title').focus();
  }

  function handle(control, getGroups) {
    const action = control.dataset.mock;
    if (action === 'read-start') {
      if (dialog.open) return;
      const row = next(items(getGroups()));
      if (row) show(row); else render();
      return;
    }
    const view = control.closest('[data-reading-key]');
    if (!view) return;
    function update() {
      if (!dialog.open || !view.isConnected) return;
      const row = items(getGroups()).find(item => item.key === view.dataset.readingKey);
      if (!row || row.record.understanding === 'understood') { dialog.close(); return; }
      const {record,q,key} = row;
      if (record.answers.length !== Number(view.dataset.count)) { show(row); return; }
      if (action === 'read-answer') {
        if (record.rated === record.answers.length) {
          const choice = Number(control.dataset.choice);
          if (!Number.isInteger(choice) || q.choices[choice] == null) return;
          record.answers.push({choice, correct:choice === q.right});
          save(key,record);
        }
        show(row);
      } else if (action === 'read-later' || action === 'read-understood') {
        if (record.rated < record.answers.length) {
          record.understanding = action === 'read-later' ? 'later' : 'understood';
          record.rated = record.answers.length;
          save(key,record);
        }
        dialog.close();
      }
    }
    if (navigator.locks) return navigator.locks.request(view.dataset.readingKey,update);
    update();
  }

  return {prefix, panel, handle};
})();
