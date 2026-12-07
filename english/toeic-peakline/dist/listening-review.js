function originalRecording(q,replayAction) {
  return '<audio class="audio" controls aria-label="原題錄音" src="audio/'+q.id+'.mp3"></audio>'+
    '<button type="button" class="text-btn" data-mock="'+replayAction+'">重播原音</button>';
}

function replayRecording(audio) {
  audio.currentTime = 0;
  audio.play().catch(() => {}); // Native controls remain available if autoplay is blocked.
}

// Each mark belongs to the original submission and question, independently of its retry.
const listeningReview = (() => {
  const prefix = 'peakline-listening-review-v1:';
  const unsaved = new Map();

  function status(key) {
    if (unsaved.has(key)) return unsaved.get(key);
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  function items(groups) {
    return groups.flatMap(({exam,items}) => items.map(({q,number}) => {
      const key = prefix + encodeURIComponent(exam.id) + ':' + q.id;
      return {key, q, number, exam, status:status(key)};
    }));
  }

  function next(rows) {
    return rows.find(row => row.status === 'later') || rows.find(row => row.status !== 'understood');
  }

  function panel(groups) {
    const rows = items(groups);
    if (!rows.length) return '';
    const later = rows.filter(row => row.status === 'later').length;
    const done = rows.filter(row => row.status === 'understood').length;
    return '<div class="lesson"><h4 id="listening-review-title" tabindex="-1">沒聽清楚，精聽原題</h4>'+
      '<p>下次再聽 '+later+' 題 · 尚未精聽 '+(rows.length-done-later)+' 題 · 已聽懂 '+done+' 題</p>'+
      (next(rows) ? '<button type="button" class="action light" id="listen-start" data-mock="listen-start">'+
        (later ? '接續精聽' : '開始精聽')+'</button>' : '')+'</div>';
  }

  function open(row) {
    const {q,number,exam,key} = row;
    const choices = q.choices.map(text => '<li>'+text+'</li>').join('');
    modal(quizHeading('精聽原題',exam.form+' 卷 · 聽力第 '+number+' 題 · Part '+q.part)+
      '<div data-listening-key="'+key+'" data-review-return="listen-start">'+originalRecording(q,'listen-replay')+
      '<details><summary>查看逐字稿與解析</summary><p class="passage" lang="en">'+q.material.replaceAll('||','\n')+'</p>'+
      '<p lang="en">'+q.prompt+'</p><ol type="A" lang="en">'+choices+'</ol><p><strong>正解：'+q.choices[q.right]+
      '</strong></p><p>'+q.why+'</p></details><div class="result-buttons">'+
      '<button type="button" class="action" data-mock="listen-understood">已聽懂</button>'+
      '<button type="button" class="action light" data-mock="listen-later">下次再聽</button></div></div>');
    dialog.querySelector('#quiz-title').focus();
    dialog.querySelector('audio').play().catch(() => {}); // Native controls also allow manual playback.
  }

  function handle(action,groups) {
    const rows = items(groups);
    if (action === 'listen-start') {
      const row = next(rows);
      if (dialog.open) return;
      if (row) open(row); else render();
      return;
    }
    const key = dialog.querySelector('[data-listening-key]')?.dataset.listeningKey;
    if (!dialog.open || !key) return;
    if (!rows.some(row => row.key === key && row.status !== 'understood')) { dialog.close(); return; }
    if (action === 'listen-replay') {
      replayRecording(dialog.querySelector('audio'));
      return;
    }
    if (action !== 'listen-understood' && action !== 'listen-later') return;
    const value = action === 'listen-understood' ? 'understood' : 'later';
    try { localStorage.setItem(key,value); unsaved.delete(key); }
    catch {
      unsaved.set(key,value);
      const note = document.getElementById('storage-note');
      note.hidden = false;
      note.textContent = '瀏覽器無法儲存，精聽進度暫時只保留在目前分頁。';
    }
    dialog.close();
  }

  return {prefix, panel, handle};
})();
