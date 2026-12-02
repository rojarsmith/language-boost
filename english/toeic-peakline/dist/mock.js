const timedMock = (() => {
  const storageKey = 'peakline-timed-mock-v1';
  const recheckPrefix = 'peakline-focus-recheck-v1:';
  const unsavedRechecks = new Set();
  const duration = 8 * 60 * 1000;
  const forms = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
  const papers = Object.fromEntries(forms.map(form => [
    form, mockQuestions.filter(q => q.id.startsWith('m' + form.toLowerCase()))
  ]));
  let cache = { active: null, results: [] };
  let selectedResult = null;
  let timer = null;
  let memoryOnly = false;
  let expiring = false;

  function read() {
    if (!memoryOnly) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) cache = JSON.parse(raw);
      } catch { memoryOnly = true; }
    }
    return cache;
  }

  function persist(record) {
    cache = record;
    try { localStorage.setItem(storageKey, JSON.stringify(record)); }
    catch { memoryOnly = true; }
    if (memoryOnly) {
      const note = document.getElementById('storage-note');
      note.hidden = false;
      note.textContent = '瀏覽器儲存不可用。請保留此分頁直到交卷。';
    }
  }

  function closeAttempt(record, time) {
    const exam = record.active;
    const expired = time >= exam.deadline;
    record.results.unshift({ ...exam, finished: Math.min(time, exam.deadline), expired });
    record.active = null;
    selectedResult = exam.id;
  }

  // Re-read under the same lock across tabs. Never accept an answer at or after the deadline.
  function change(apply, redraw = true) {
    function update() {
      const record = read();
      const now = Date.now();
      if (record.active && now >= record.active.deadline) {
        closeAttempt(record, now);
        persist(record);
        if (location.hash !== '#mock') render();
        redraw = true;
      } else if (apply(record, now)) {
        persist(record);
      }
      if (location.hash === '#mock' && redraw) render();
    }
    if (navigator.locks) return navigator.locks.request(storageKey, update);
    update();
    return Promise.resolve();
  }

  function expire() {
    if (expiring) return;
    expiring = true;
    change(() => false).finally(() => { expiring = false; });
  }

  function clock(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function labels(exam) {
    return papers[exam.form].map((q, i) => {
      const choice = exam.choices[i];
      return { q, choice, correct: choice === q.right };
    });
  }

  function feedback() {
    const misses = new Map();
    let latest = null;
    // Results are newest first. Only the latest miss of a question starts its review cycle.
    for (const exam of read().results) {
      const scores = {L: 0, R: 0};
      for (const {q, choice, correct} of labels(exam)) {
        if (correct) scores[q.mode]++;
        else if (!misses.has(q.id)) misses.set(q.id, {
          attempt: exam.id, due: day(1, exam.finished), step: 0,
          source: '模測 ' + exam.form + ' 卷 · ' + (choice === null ? '未作答' : '答錯')
        });
      }
      if (!latest) latest = {form: exam.form, ...scores};
    }
    return {latest, misses};
  }

  function startClock(exam) {
    clearInterval(timer);
    const update = () => {
      const remaining = exam.deadline - Date.now();
      if (remaining <= 0) {
        clearInterval(timer);
        expire();
        return;
      }
      const el = document.querySelector('#mock-clock');
      if (el) el.textContent = clock(remaining);
    };
    timer = setInterval(update, 400);
  }

  function action(label, name, light = false) {
    return '<button class="action' + (light ? ' light' : '') + '" data-mock="' + name + '">' + label + '</button>';
  }

  function title(form) { return '聽讀短模測 ' + form + ' 卷'; }

  const skillNames = checks => checks.map(check => focusSkills[check.type].name).join('、');

  function verificationOffer(record = read(), pending = focusTracking(record).filter(check => !check.exam)) {
    if (!pending.length || record.active) return '';
    const best = recommendFocusPaper(forms, record.results, pending);
    if (!best) return '<p class="lesson">目前沒有合適的新卷。已保留待驗證技巧：' + skillNames(pending) + '。</p>';
    const remaining = pending.filter(check => !best.covered.includes(check));
    return '<div class="lesson"><b>推薦驗證卷</b><p>本卷可驗證：' + skillNames(best.covered) + '。限時 8 分鐘。</p>' +
      (remaining.length ? '<p>留待下次驗證：' + skillNames(remaining) + '。</p>' : '') +
      '<div class="result-buttons">' + action('開始 ' + best.form + ' 卷 · 驗證 ' + best.covered.length + ' 項技巧',
        'verify-' + best.form) + '</div></div>';
  }

  // Each request belongs to one outcome. Saving it synchronously survives an immediate reload
  // and never overwrites another tab's requests or changes an exam already in progress.
  const recheckKey = (type, examId) => recheckPrefix + type + ':' + examId;
  function recheckRequested(type, examId) {
    const key = recheckKey(type, examId);
    if (unsavedRechecks.has(key)) return true;
    try { return localStorage.getItem(key) === '1'; } catch { return false; }
  }

  function focusTracking(record = read()) {
    return latestFocusChecks(state.history, record.results, recheckRequested);
  }

  function homeVerification(checks) {
    if (!checks.length) return '';
    const record = read();
    const pending = checks.filter(check => !check.exam);
    let offer = verificationOffer(record, pending);
    if (record.active && pending.length) {
      const exam = record.active;
      if (exam.deadline <= Date.now()) {
        queueMicrotask(expire);
        offer = '<p role="status">時間到，正在結算。</p>';
      } else {
        startClock(exam);
        const covered = pending.filter(check => exam.focusChecks?.some(c => c.drillId === check.drillId)
          && paperTestsSkill(exam.form, check.type));
        const remaining = pending.filter(check => !covered.includes(check));
        offer = '<div class="lesson"><b>' + exam.form + ' 卷進行中</b>' +
          (covered.length ? '<p>本卷可驗證：' + skillNames(covered) + '。</p>' : '') +
          (remaining.length ? '<p>留待下次驗證：' + skillNames(remaining) + '。</p>' : '') +
          '<a class="action" href="#mock">繼續作答 ' + exam.form + ' 卷</a></div>';
      }
    }
    const first = firstAttemptsThrough(record.results, record.results[0]);
    const outcomes = checks.filter(check => check.exam).map(({type, exam}) => {
      const counts = countFocus(labels(exam), type);
      if (!counts.right && correctOnLaterPaper(first, exam.form, type)) return '';
      return '<li class="focus-row"><span>' + focusSkills[type].name + ' · ' + exam.form + ' 卷 · ' +
        verificationStatus(counts) + '</span>' +
        (counts.wrong ? btn('再加練' + focusSkills[type].name, 'start-' + type, 'action light') : '') +
        (counts.blank ? '<button class="action light" data-mock="recheck-' + type + '" data-form="' + exam.form +
          '" aria-label="下次再驗證' + focusSkills[type].name + '">下次再驗證</button>' : '') + '</li>';
    }).join('');
    return offer + (outcomes ? '<div><h3>最近技巧驗證結果</h3><ul>' + outcomes + '</ul></div>' : '');
  }

  function landing(record) {
    const lastIndex = forms.indexOf(record.results[0]?.form);
    const next = forms[(lastIndex + 1) % forms.length];
    const offer = verificationOffer(record);
    const history = record.results.map(r => {
      const score = labels(r).filter(row => row.correct).length;
      const date = new Date(r.finished).toLocaleString('zh-TW');
      return '<li><span>' + date + ' · ' + r.form + ' 卷 · ' + score + ' / 12</span>' +
        action('查看檢討', 'result-' + r.id, true) + '</li>';
    }).join('');
    return heading('限時模測') +
      '<section class="panel"><h2>8 分鐘聽讀短模測</h2><p class="sub">每卷 12 題，先聽力 6 題，再閱讀 6 題。兩部分共用 8 分鐘。可回頭改答或重播錄音；交卷後才顯示答案與解析。切換頁面或關閉瀏覽器時，時間繼續計算。</p>' +
      (offer || '<p>建議從 ' + next + ' 卷開始。各卷題目獨立，未作答算錯。</p>') + '<div class="result-buttons">' +
      forms.map(form => action('開始 ' + form + ' 卷', 'start-' + form, !!offer || form !== next)).join('') +
      '</div></section><section class="panel resource"><h2>模測紀錄</h2>' +
      (history ? '<ul class="score-list">' + history + '</ul>' : '<p class="meta">交卷後，可在這裡查看兩科答對題數與逐題檢討。</p>') + '</section>';
  }

  function questionView(exam) {
    const index = exam.index;
    const paper = papers[exam.form];
    const q = paper[index];
    const count = exam.choices.filter(Number.isInteger).length;
    const context = q.mode === 'L'
      ? '<audio controls preload="metadata" class="audio" aria-label="題目錄音" src="audio/' + q.id + '.mp3"></audio>'
      : q.material ? '<p class="passage" lang="en">' + q.material + '</p>' : '';
    const options = q.choices.map((choice, i) => {
      const letter = String.fromCharCode(65 + i);
      return '<label class="choice"><input type="radio" name="mock-choice" value="' + i + '"' +
        (exam.choices[index] === i ? ' checked' : '') + '><span lang="en">' + letter + (q.part === 2 ? '' : '. ' + choice) + '</span></label>';
    }).join('');
    return heading('限時模測') + '<section id="mock-paper" class="panel" data-id="' + exam.id + '" data-index="' + index + '">' +
      '<div class="card-title"><h2 tabindex="-1" id="mock-question-title">' + title(exam.form) + '</h2><span class="count">剩餘&nbsp;<b role="timer" id="mock-clock">' +
      clock(exam.deadline - Date.now()) + '</b></span></div><p>第 ' + (index + 1) + ' / ' + paper.length + ' 題 · ' +
      (q.mode === 'L' ? '聽力' : '閱讀') + ' Part ' + q.part + ' · 已答 <span id="mock-answered">' + count + '</span> 題</p>' +
      '<progress class="mock-progress" aria-label="已答題數" value="' + count + '" max="' + paper.length + '"></progress>' +
      context + (q.part === 2 ? '<p class="meta">聽完問題與三個回應後，選出最適合的一項。</p>' : '') +
      '<fieldset class="mock-options"><legend lang="en">' + q.prompt + '</legend><div class="answer-grid">' + options + '</div></fieldset>' +
      '<div class="result-buttons">' + (index ? action('上一題', 'prev', true) : '') +
      (index < paper.length - 1 ? action('下一題', 'next') : '') + action('交卷', 'finish', index < paper.length - 1) + '</div></section>';
  }

  function focusReview(recent) {
    const rows = recent.flatMap(labels);
    const stats = Object.entries(focusSkills).map(([type, skill]) => ({
      type, name: skill.name, ...countFocus(rows, type)
    })).sort((a, b) => b.wrong - a.wrong || b.blank - a.blank);
    const mostWrong = stats[0].wrong;
    const recommendation = mostWrong
      ? '優先加練' + stats.filter(s => s.wrong === mostWrong).map(s => '「' + s.name + '」').join('、') + '，答錯 ' + mostWrong + ' 題。'
      : stats.some(s => s.blank) ? '這幾卷在四項技巧中沒有答錯紀錄。可從未作答的技巧開始練習。'
      : '這幾卷考到的技巧題都答對了，可自選技巧加練。';
    return '<section class="panel resource"><h2>弱項加練</h2><p>採計 ' +
      recent.map(r => r.form).join('、') + ' 卷的首次作答（最近 ' + recent.length + ' 份）。</p><p>' + recommendation + '</p>' +
      stats.map(s => '<div class="focus-row"><div><strong>' + s.name + '</strong><div class="meta">' +
        (s.total ? '共 ' + s.total + ' 題 · 答錯 ' + s.wrong + ' 題 · 未作答 ' + s.blank + ' 題' : '這幾卷未出題') +
        '</div></div>' + btn('加練' + s.name + '（3 題）', 'start-' + s.type, 'action light') + '</div>').join('') + '</section>';
  }

  function recentVerifications(firstAttempts, type) {
    return firstAttempts.filter(r => r.focusChecks?.some(check => check.type === type)
      && paperTestsSkill(r.form, type)).slice(-3).reverse()
      .map(r => ({form:r.form, retryOf:r.focusChecks.find(check => check.type === type).retryOf, ...countFocus(labels(r), type)}));
  }

  function correctOnLaterPaper(first, form, type) {
    const newer = first.slice(first.findIndex(exam => exam.form === form) + 1);
    return newer.some(exam => {
      const counts = countFocus(labels(exam), type);
      return counts.total > 0 && counts.right === counts.total;
    });
  }

  function dailyFocusCandidates() {
    const {results} = read();
    const first = firstAttemptsThrough(results, results[0]);
    const candidates = [];
    for (const type of Object.keys(focusSkills)) {
      const recent = recentVerifications(first, type);
      const wrong = recent.filter(check => check.wrong > 0).length;
      if (!recent[0]?.wrong || wrong < 2) continue;
      const form = recent[0].form;
      // A correct answer on a later unseen paper also clears priority before another drill.
      if (correctOnLaterPaper(first, form, type)) continue;
      candidates.push({type, form, wrong, attempts:recent.length});
    }
    return candidates.sort((a, b) => b.wrong - a.wrong);
  }

  function verificationStatus({right, wrong, blank, total}) {
    if (total === 1) return right ? '答對' : wrong ? '答錯' : '未作答';
    return '答對 ' + right + ' 題、答錯 ' + wrong + ' 題、未作答 ' + blank + ' 題';
  }

  function focusHistory(firstAttempts) {
    const groups = Object.entries(focusSkills).map(([type, skill]) => {
      const items = recentVerifications(firstAttempts, type).map(check =>
        '<li>' + check.form + ' 卷 · ' + verificationStatus(check) + (check.retryOf ? '（補驗）' : '') + '</li>');
      return '<div><h3>' + skill.name + '</h3>' +
        (items.length ? '<ol aria-label="' + skill.name + '驗證紀錄">' + items.join('') + '</ol>'
          : '<p class="meta">尚無驗證紀錄</p>') + '</div>';
    });
    return '<section class="panel resource"><h2>加練成效紀錄</h2><p class="meta">截至本次交卷，各技巧最近 3 次新卷驗證，由新到舊排列。</p>' +
      '<div class="focus-history">' + groups.join('') + '</div></section>';
  }

  function focusOutcome(exam, rows, firstAttempts) {
    if (!exam.focusChecks?.length || firstAttempts.at(-1)?.id !== exam.id) return '';
    const items = exam.focusChecks.map(({type}) => {
      const counts = countFocus(rows, type);
      return '<li class="focus-row"><span>' + focusSkills[type].name + ' · ' + (counts.total
        ? '答對 ' + counts.right + ' / ' + counts.total + ' 題'
        : '本卷未出題，將在下一份新卷繼續追蹤') + '</span>' +
        (counts.wrong ? btn('再加練' + focusSkills[type].name, 'start-' + type, 'action light') : '') + '</li>';
    });
    return '<section class="panel resource"><h2>加練後的同技巧表現</h2><ul>' + items.join('') + '</ul></section>' +
      focusHistory(firstAttempts);
  }

  function resultView(exam, results) {
    const rows = labels(exam);
    const firstAttempts = firstAttemptsThrough(results, exam);
    const score = rows.filter(row => row.correct).length;
    const missing = rows.filter(row => row.choice === null).length;
    const byMode = mode => rows.filter(row => row.q.mode === mode && row.correct).length;
    const details = rows.map(({q, choice, correct}, i) => {
      const status = choice === null ? '未作答' : correct ? '答對' : '答錯';
      const chosen = choice === null ? '未作答' : q.choices[choice];
      return '<details><summary>第 ' + (i + 1) + ' 題 · ' + q.skill + ' · ' + status + '</summary>' +
        (q.material ? '<p class="passage" lang="en">' + q.material.replaceAll('||', '\n') + '</p>' : '') +
        (q.mode === 'L' ? '<audio class="audio" controls preload="none" aria-label="重聽第 ' + (i + 1) + ' 題" src="audio/' + q.id + '.mp3"></audio>' : '') +
        '<p lang="en">' + q.prompt + '</p><p>你的答案：' + chosen + '</p><p><strong>正解：' +
        q.choices[q.right] + '</strong></p><p>' + q.why + '</p></details>';
    }).join('');
    return heading('模測結果') + '<section class="panel"><h2 tabindex="-1" id="mock-result-title">' + title(exam.form) + '</h2><p class="meta">' +
      (exam.expired ? '時間到，自動交卷' : '已交卷') + ' · 用時 ' + clock(exam.finished - exam.started) + ' · 未作答 ' + missing +
      ' 題</p><div class="result-number">' + score + ' <small>/ 12 題答對</small></div><p>聽力 ' + byMode('L') +
      ' / 6　 ·　閱讀 ' + byMode('R') + ' / 6</p><p class="meta">短模測只記錄原始答對題數。</p><div class="result-buttons">' +
      '<a class="action light" href="#home">查看今日訓練</a><a class="action light" href="#review">開啟錯題本</a>' +
      action('返回模測清單', 'list', true) + '</div></section>' + focusOutcome(exam, rows, firstAttempts) + focusReview(firstAttempts.slice(-3)) +
      '<section class="panel resource"><h2>逐題檢討</h2>' + details + '</section>';
  }

  function page() {
    clearInterval(timer);
    const record = read();
    if (record.active) {
      if (record.active.deadline <= Date.now()) {
        queueMicrotask(expire);
        return heading('限時模測') + '<p role="status">時間到，正在結算。</p>';
      }
      startClock(record.active);
      return questionView(record.active);
    }
    const result = record.results.find(r => r.id === selectedResult);
    return result ? resultView(result, record.results) : landing(record);
  }

  function matches(exam, element) {
    const paper = element.closest('#mock-paper');
    return paper && exam && exam.id === paper.dataset.id && exam.index === Number(paper.dataset.index);
  }

  document.addEventListener('change', e => {
    const radio = e.target;
    if (radio.name !== 'mock-choice') return;
    change(record => {
      const exam = record.active;
      if (!matches(exam, radio)) return false;
      exam.choices[exam.index] = Number(radio.value);
      const count = exam.choices.filter(Number.isInteger).length;
      document.querySelector('#mock-answered').textContent = count;
      document.querySelector('.mock-progress').value = count;
      return true;
    }, false);
  });

  document.addEventListener('click', async e => {
    const control = e.target.closest('[data-mock]');
    if (!control) return;
    const name = control.dataset.mock;
    if (name.startsWith('recheck-')) {
      const type = name.slice(8);
      const record = read();
      const exam = focusTracking(record).find(c => c.type === type)?.exam;
      if (!exam || exam.form !== control.dataset.form || !countFocus(labels(exam), type).blank) return;
      if (correctOnLaterPaper(firstAttemptsThrough(record.results, record.results[0]), exam.form, type)) return;
      const key = recheckKey(type, exam.id);
      try { localStorage.setItem(key, '1'); }
      catch {
        unsavedRechecks.add(key);
        const note = document.getElementById('storage-note');
        note.hidden = false;
        note.textContent = '瀏覽器儲存不可用。這次補驗會保留在目前分頁。';
      }
      render();
      main.querySelector('[data-mock^="verify-"], .lesson a[href="#mock"]')?.focus({preventScroll:true});
      return;
    }
    const verify = name.startsWith('verify-');
    if (verify && dialog.open) {
      // Finish the dialog's close/redraw before moving focus to the first question.
      const closed = new Promise(resolve => dialog.addEventListener('close', resolve, {once:true}));
      dialog.close();
      await closed;
    }
    if (verify && location.hash !== '#mock') {
      const navigated = new Promise(resolve => window.addEventListener('hashchange', resolve, {once:true}));
      go('mock');
      await navigated;
    }
    if (name === 'list' || name.startsWith('result-')) {
      selectedResult = name === 'list' ? null : name.slice(7);
      render();
      main.focus();
      return;
    }
    if (name === 'finish' && !window.confirm('確定交卷？未作答的題目會以答錯計算。')) return;
    await change((record, now) => {
      const exam = record.active;
      if (verify || name.startsWith('start-')) {
        if (exam) return false;
        const form = name.slice(verify ? 7 : 6);
        const pending = focusTracking(record).filter(check => !check.exam);
        selectedResult = null;
        // A different tab may already have used the suggested form.
        if (verify && recommendFocusPaper(forms, record.results, pending)?.form !== form) return false;
        record.active = {id: crypto.randomUUID(), form, started: now, deadline: now + duration,
          focusChecks: record.results.some(r => r.form === form) ? [] : pending,
          index: 0, choices: Array(papers[form].length).fill(null)};
      } else if (!matches(exam, control)) return false;
      else if (name === 'finish') closeAttempt(record, now);
      else exam.index = Math.max(0, Math.min(papers[exam.form].length - 1, exam.index + (name === 'next' ? 1 : -1)));
      return true;
    });
    document.querySelector('#mock-question-title, #mock-result-title')?.focus();
  });

  // Catch up after sleep or returning from another tab, including a closed-browser timeout.
  function sync() {
    const record = read();
    if (record.active && record.active.deadline <= Date.now()) expire();
    else if (location.hash === '#mock') render();
  }
  function syncStorage(e) {
    if (e.key?.startsWith(recheckPrefix)) {
      if (!document.querySelector('#mock-paper')) render();
      return;
    }
    if (e.key !== storageKey) return;
    if (location.hash !== '#mock') {
      const previous = JSON.parse(e.oldValue || '{}'), next = JSON.parse(e.newValue || '{}');
      if (next.results?.[0]?.id !== previous.results?.[0]?.id || next.active?.id !== previous.active?.id) render();
      return;
    }
    const previous = document.querySelector('#mock-paper')?.dataset.id;
    if (previous && !read().active) selectedResult = previous;
    sync();
  }
  // app.js supplies render() in the next deferred script.
  document.addEventListener('DOMContentLoaded', () => {
    window.addEventListener('storage', syncStorage);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }, {once:true});
  return { page, feedback, verificationOffer, dailyFocusCandidates, focusTracking, homeVerification };
})();
