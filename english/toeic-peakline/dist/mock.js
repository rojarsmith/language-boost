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
  let selectedResult = location.hash === '#mock' ? history.state?.blankReviewResult : null;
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

  function pastDeadline(exam, time = Date.now()) {
    return exam?.deadline != null && time >= exam.deadline;
  }

  function closeAttempt(record, time) {
    const exam = record.active;
    const expired = pastDeadline(exam, time);
    record.results.unshift({ ...exam, finished: expired ? exam.deadline : time, expired });
    record.active = null;
    selectedResult = exam.id;
  }

  // Re-read under the same lock across tabs. Never accept an answer at or after the deadline.
  function change(apply, redraw = true) {
    function update() {
      const record = read();
      const now = Date.now();
      if (pastDeadline(record.active, now)) {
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

  function examQuestions(exam) {
    return exam.kind === 'short' ? exam.focusChecks.map(check => shortById.get(check.questionId)) : papers[exam.form];
  }

  function examLabel(exam) {
    return exam.kind === 'short' ? '短版驗證' : exam.form + ' 卷';
  }

  // The suffix is the original question ID; the attempt ID before it is URL-encoded.
  function sourceQuestionLabel(source) {
    const id = source?.split(':').at(-1);
    for (const form of forms) {
      const index = papers[form].findIndex(q=>q.id===id);
      if (index!==-1) return form+' 卷 · 第 '+(index+1)+' 題';
    }
    return '原卷題號未記錄';
  }

  function labels(exam) {
    return examQuestions(exam).map((q, i) => {
      const choice = exam.choices[i];
      return { q, choice, correct: choice === q.right };
    });
  }

  function feedback() {
    const misses = new Map();
    let latest = null;
    // Results are newest first. Only the latest miss of a question starts its review cycle.
    for (const exam of read().results) {
      if (exam.kind === 'short') continue;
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

  function action(label, name, light = false, check) {
    return '<button class="action' + (light ? ' light' : '') + '" data-mock="' + name + '"' +
      (check ? ' data-skill="' + check.type + '" data-drill="' + encodeURIComponent(check.drillId) + '" data-retry="' +
        encodeURIComponent(check.retryOf || '') + '"' : '') + '>' + label + '</button>';
  }

  function title(exam) { return exam.kind === 'short' ? '短版驗證' : '聽讀短模測 ' + examLabel(exam); }

  const skillNames = checks => checks.map(check => focusSkills[check.type].name).join('、');

  function verificationPlan(record, pending, requiredType) {
    const candidates = requiredType ? forms.filter(form => paperTestsSkill(form, requiredType)) : forms;
    const best = recommendFocusPaper(candidates, record.results, pending);
    if (best) return {best};
    const eligible = requiredType ? pending.filter(check => check.type === requiredType) : pending;
    return {checks:selectShortChecks(record.results, eligible)};
  }

  function transferTracking(record) {
    const matched = new Map();
    for (const exam of firstAttemptsThrough(record.results,record.results[0])) {
      if (exam.kind==='short') continue;
      for (const id of exam.stepCheckIds || []) if (!matched.has(id)) matched.set(id,exam);
    }
    const pending = similarPractice.verification.submitted().filter(check=>!matched.has(check.id));
    const types = [...new Set(pending.map(check=>check.type))].map(type=>({type}));
    return {matched,pending,types,best:recommendFocusPaper(forms,record.results,types)};
  }

  function transferArchive(record) {
    const {matched,types,best} = transferTracking(record);
    let offer = '';
    if (best) {
      offer = '<div class="lesson"><h3>回到限時模測</h3><p>'+best.form+' 卷可追蹤：'+skillNames(best.covered)+'。</p>'+
        action('開始 '+best.form+' 卷 · 限時追蹤 '+best.covered.length+' 項技巧','track-'+best.form)+'</div>';
    } else if (types.length) {
      offer = '<p class="lesson">沒有涵蓋待追蹤技巧的新卷，已保留：'+skillNames(types)+'。</p>';
    }
    function outcome(id,type) {
      const exam = matched.get(id);
      if (!exam) return '<p class="meta">限時模測：待追蹤</p>';
      const rows = labels(exam), counts = countFocus(rows,type);
      const blanks = rows.flatMap(({q,choice},index)=>{
        if (choice!=null || !focusSkills[type].mockIds.includes(q.id)) return [];
        return '<button type="button" class="action light" id="blank-'+id+'-'+q.id+'" data-mock="track-blank" data-result="'+
          encodeURIComponent(exam.id)+'" data-question="'+q.id+'">複習第 '+(index+1)+' 題留白</button>';
      });
      return '<p>限時 '+examLabel(exam)+' · 答對 '+counts.right+' 題 ／ 答錯 '+counts.wrong+' 題 ／ 留白 '+counts.blank+' 題</p>'+
        hesitationReview.tracked(exam,rows,type,id)+
        (counts.wrong ? btn('加練'+focusSkills[type].name,'start-'+type,'action light') : '')+blanks.join('');
    }
    return similarPractice.verification.archive(sourceQuestionLabel,offer,outcome);
  }

  function includeTarget(pending, target) {
    if (!target || pending.some(c => c.drillId === target.drillId && c.retryOf === target.retryOf)) return pending;
    return [...pending.filter(c => c.type !== target.type), target];
  }

  function verificationOffer(record = read(), {pending = focusTracking(record).filter(check => !check.exam), showGoal = true, requiredType, exactCheck} = {}) {
    pending = includeTarget(pending, exactCheck);
    if (!pending.length) return '';
    const target = pending.find(check => check.type === requiredType);
    if (requiredType && !target) return '';
    if (record.active) {
      if (!target) return '';
      const exam = record.active;
      const covered = exam.focusChecks?.some(check => check.drillId === target.drillId) && examTestsSkill(exam, requiredType);
      const label = covered ? '前往驗證 · 繼續作答 ' : '繼續作答 ';
      return '<p>' + focusSkills[requiredType].name + (covered ? '已排入進行中的驗證。' : '已待驗證，請先完成進行中的試卷。') + '</p>' +
        action(label + examLabel(exam), 'resume-verification', false, target);
    }
    const {best, checks} = verificationPlan(record, pending, requiredType);
    if (!best) {
      if (!checks.length) return '<p class="lesson">專用題已用完。已保留待驗證技巧：' + skillNames(target ? [target] : pending) + '。</p>';
      const remaining = pending.filter(check => !checks.some(c => c.type === check.type));
      return '<div class="lesson"><b>短版驗證</b><p>' + (target ? '目前沒有涵蓋這項技巧的新卷。' : '目前沒有合適的新卷。') +
        '這次各出 1 題：' + skillNames(checks) + '。</p>' +
        (remaining.length ? '<p>' + (target ? '' : '專用題已用完，') + '保留待驗證：' + skillNames(remaining) + '。</p>' : '') +
        action((target ? '前往驗證 · 短版驗證' : '開始短版驗證') + ' · ' + checks.length + ' 題', 'start-short', false, target) + '</div>';
    }
    const remaining = pending.filter(check => !best.covered.includes(check));
    return '<div class="lesson"><b>推薦驗證卷</b><p>本卷可驗證：' + skillNames(best.covered) + '。限時 8 分鐘。</p>' +
      (remaining.length ? '<p>留待下次驗證：' + skillNames(remaining) + '。</p>' : '') +
      (showGoal ? goalNotice(record.pacingGoal) : '') +
      '<div class="result-buttons">' + action((target ? '前往驗證 · ' : '開始 ') + best.form + ' 卷 · 驗證 ' + best.covered.length + ' 項技巧',
        'verify-' + best.form, false, target) + '</div></div>';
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

  // A recheck names the exact submission it follows. Other drills of the same skill
  // and first attempts that did not test this skill cannot extend this history.
  function linkedExams(record, type, drillId, retryOf) {
    const exams = [];
    for (const exam of firstAttemptsThrough(record.results, record.results[0])) {
      if (exam.focusChecks?.some(c => c.type === type && c.drillId === drillId && c.retryOf === retryOf) && examTestsSkill(exam, type)) {
        exams.push(exam);
        retryOf = exam.id;
      }
    }
    return exams;
  }

  function pendingDrill(record, type, drillId) {
    const last = linkedExams(record, type, drillId).at(-1);
    if (!last) return {type, drillId};
    if (recheckRequested(type, last.id)) return {type, drillId, retryOf:last.id};
    return null;
  }

  function blankFollowup(key, type) {
    const record = read();
    const direct = blankReviews.read(key).verificationLinks || [];
    const drills = state.history.filter(h => h.type === type && h.drillId &&
      (h.blankSources?.includes(key) || direct.some(link => link.drillId === h.drillId)));
    const name = focusSkills[type].name;
    const draft = state.drafts[type];
    if (!drills.length && !draft?.blankSources?.includes(key)) {
      return verificationOffer(record,{requiredType:type}) || btn('加練'+name+'（3 題）','start-'+type);
    }
    let next = '';
    const items = drills.map((drill, index) => {
      const link = direct.find(c => c.drillId === drill.drillId);
      const retryOf = drill.blankSources?.includes(key) ? undefined : link?.retryOf;
      const exams = linkedExams(record, type, drill.drillId, retryOf);
      const score = drill.responses.length ? '加練答對 '+blankReviews.score(drill)+'／'+drill.responses.length+' 題' : '已連結待驗證的加練';
      let lines = '<li><strong>'+score+'</strong>';
      for (const exam of exams) {
        const counts = countFocus(labels(exam), type);
        const check = exam.focusChecks.find(c => c.drillId === drill.drillId && c.type === type);
        lines += '<p>'+(check.retryOf ? '補驗 · ' : '')+examLabel(exam)+' · 答對 '+counts.right+' 題 · 答錯 '+counts.wrong+' 題 · 未作答 '+counts.blank+' 題</p>';
      }
      const last = exams.at(-1);
      const pending = !last || recheckRequested(type,last.id);
      if (pending) {
        const check = {type, drillId:drill.drillId};
        if (last || retryOf) check.retryOf = last?.id || retryOf;
        const active = record.active;
        const covered = active?.focusChecks?.some(c => c.drillId === check.drillId && c.retryOf === check.retryOf) && examTestsSkill(active,type);
        lines += '<p>'+(check.retryOf ? '補驗 · ' : '')+'待驗證'+(covered ? ' · '+examLabel(active) : '')+'</p>';
        if (index === drills.length-1) next = verificationOffer(record,{requiredType:type,exactCheck:check});
      } else if (index === drills.length-1) {
        const counts = countFocus(labels(last),type);
        if (counts.wrong) next += '<button class="action" data-act="start-'+type+'" data-repeat>再加練'+name+'（3 題）</button>';
        if (counts.blank) next += '<button class="action light" data-mock="recheck-'+type+'" data-drill="'+encodeURIComponent(drill.drillId)+
          '" data-result="'+encodeURIComponent(last.id)+'">補驗'+name+'</button>';
      }
      return lines+'</li>';
    }).join('');
    if (draft?.blankSources?.includes(key)) next = '<button class="action" data-act="start-'+type+'" data-repeat>繼續加練'+name+'</button>';
    return (items ? '<section class="lesson"><h3>加練與新題驗證</h3><ol>'+items+'</ol></section>' : '')+next;
  }

  function homeVerification(checks) {
    if (!checks.length) return '';
    const record = read();
    const pending = checks.filter(check => !check.exam);
    let offer = verificationOffer(record, {pending});
    if (record.active && (pending.length || record.active.kind === 'short')) {
      const exam = record.active;
      if (pastDeadline(exam)) {
        queueMicrotask(expire);
        offer = '<p role="status">時間到，正在結算。</p>';
      } else {
        if (exam.kind !== 'short') startClock(exam);
        const covered = pending.filter(check => exam.focusChecks?.some(c => c.drillId === check.drillId)
          && examTestsSkill(exam, check.type));
        const remaining = pending.filter(check => !covered.includes(check));
        offer = '<div class="lesson"><b>' + examLabel(exam) + '進行中</b>' +
          (covered.length ? '<p>本卷可驗證：' + skillNames(covered) + '。</p>' : '') +
          (remaining.length ? '<p>留待下次驗證：' + skillNames(remaining) + '。</p>' : '') +
          '<a class="action" href="#mock">繼續作答 ' + examLabel(exam) + '</a></div>';
      }
    }
    const first = firstAttemptsThrough(record.results, record.results[0]);
    const outcomes = checks.filter(check => check.exam).map(({type, exam}) => {
      const counts = countFocus(labels(exam), type);
      if (!counts.right && correctOnLaterPaper(first, exam.id, type)) return '';
      return '<li class="focus-row"><span>' + focusSkills[type].name + ' · ' + examLabel(exam) + ' · ' +
        verificationStatus(counts) + '</span>' +
        (counts.wrong ? btn('再加練' + focusSkills[type].name, 'start-' + type, 'action light') : '') +
        (counts.blank ? '<button class="action light" data-mock="recheck-' + type + '" data-result="' + encodeURIComponent(exam.id) +
          '" aria-label="下次再驗證' + focusSkills[type].name + '">下次再驗證</button>' : '') + '</li>';
    }).join('');
    return offer + (outcomes ? '<div><h3>最近技巧驗證結果</h3><ul>' + outcomes + '</ul></div>' : '');
  }

  function recentFirstPapers(results) {
    return firstAttemptsThrough(results, results[0]).filter(exam => exam.kind !== 'short').slice(-3).reverse();
  }

  function paperCounts(exam) {
    const counts = {L:{right:0,wrong:0,blank:0}, R:{right:0,wrong:0,blank:0}};
    for (const {q, choice, correct} of labels(exam)) {
      const section = counts[q.mode];
      if (choice == null) section.blank++;
      else if (correct) section.right++;
      else section.wrong++;
    }
    return counts;
  }

  function listeningReadingTrend(record) {
    const recent = recentFirstPapers(record.results);
    const title = '<h2 id="trend-title">最近 3 份新卷的聽讀趨勢</h2>';
    if (!recent.length) return '<section class="panel resource">' + title + '<p class="meta">完成第一份限時模測後，即可查看聽力與閱讀的題數。</p></section>';
    const rows = recent.map(exam => {
      const counts = paperCounts(exam);
      const cells = [counts.L, counts.R].map(s => '<td>'+s.right+'</td><td>'+s.wrong+'</td><td>'+s.blank+'</td>').join('');
      return '<tr><th scope="row"><button class="action light" data-mock="result" data-result="'+exam.id+'">回看 '+examLabel(exam)+'</button></th>'+cells+'</tr>';
    }).join('');
    const metrics = '<th scope="col">答對</th><th scope="col">答錯</th><th scope="col">留白</th>';
    return '<section class="panel resource">'+title+'<p class="meta">依首次交卷時間由近到遠排列，每科各 6 題。</p>'+
      '<div class="trend-scroll" role="region" aria-labelledby="trend-title" tabindex="0"><table class="mock-trend" aria-labelledby="trend-title">'+
      '<colgroup span="1"></colgroup><colgroup span="3"></colgroup><colgroup span="3"></colgroup>'+
      '<thead><tr><th scope="col" rowspan="2">試卷</th><th scope="colgroup" colspan="3">聽力</th><th scope="colgroup" colspan="3">閱讀</th></tr>'+
      '<tr>'+metrics+metrics+'</tr></thead><tbody>'+rows+'</tbody></table></div>'+blankReviewOutcomes(recent,record)+'</section>';
  }

  function landing(record) {
    const lastIndex = forms.indexOf(record.results.find(r => r.kind !== 'short')?.form);
    const next = forms[(lastIndex + 1) % forms.length];
    const offer = verificationOffer(record, {showGoal:false});
    const history = record.results.map(r => {
      const score = labels(r).filter(row => row.correct).length;
      const date = new Date(r.finished).toLocaleString('zh-TW');
      return '<li><span>' + date + ' · ' + examLabel(r) + ' · ' + score + ' / ' + r.choices.length + '</span>' +
        action('查看檢討', 'result-' + r.id, true) + '</li>';
    }).join('');
    return heading('限時模測') +
      '<section class="panel"><h2>8 分鐘聽讀短模測</h2><p class="sub">每卷 12 題，先聽力 6 題，再閱讀 6 題。兩部分共用 8 分鐘。可回頭改答或重播錄音；交卷後才顯示答案與解析。切換頁面或關閉瀏覽器時，時間繼續計算。</p>' +
      goalNotice(record.pacingGoal) + (offer || '<p>建議從 ' + next + ' 卷開始。各卷題目獨立，未作答算錯。</p>') + '<div class="result-buttons">' +
      forms.map(form => action('開始 ' + form + ' 卷', 'start-' + form, !!offer || form !== next)).join('') +
      '</div></section>' + listeningReadingTrend(record) + transferArchive(record) +
      '<section class="panel resource"><h2>模測紀錄</h2>' +
      (history ? '<ul class="score-list">' + history + '</ul>' : '<p class="meta">交卷後，可在這裡查看兩科答對題數與逐題檢討。</p>') + '</section>';
  }

  function questionView(exam) {
    const index = exam.index;
    const paper = examQuestions(exam);
    const q = paper[index];
    const count = exam.choices.filter(Number.isInteger).length;
    const context = q.mode === 'L'
      ? '<audio controls preload="metadata" class="audio" aria-label="題目錄音" src="audio/' + q.id + '.mp3"></audio>'
      : q.material ? '<p class="passage" lang="en">' + q.material.replaceAll('||','\n') + '</p>' : '';
    const options = q.choices.map((choice, i) => {
      const letter = String.fromCharCode(65 + i);
      return '<label class="choice"><input type="radio" name="mock-choice" value="' + i + '"' +
        (exam.choices[index] === i ? ' checked' : '') + '><span lang="en">' + letter + (q.part === 2 ? '' : '. ' + choice) + '</span></label>';
    }).join('');
    return heading(exam.kind === 'short' ? '技巧驗證' : '限時模測') + '<section id="mock-paper" class="panel" data-id="' + exam.id + '" data-index="' + index + '">' +
      '<div class="card-title"><h2 tabindex="-1" id="mock-question-title">' + title(exam) + '</h2>' +
      (exam.kind === 'short' ? '' : '<span class="count">剩餘&nbsp;<b role="timer" id="mock-clock">' +
      clock(exam.deadline - Date.now()) + '</b></span>') + '</div><p>第 ' + (index + 1) + ' / ' + paper.length + ' 題 · ' +
      (q.mode === 'L' ? '聽力' : '閱讀') + ' Part ' + q.part + ' · 已答 <span id="mock-answered">' + count + '</span> 題</p>' +
      (index === 0 ? goalNotice(exam.pacingGoal, '本卷節奏目標') : '') +
      '<progress class="mock-progress" aria-label="已答題數" value="' + count + '" max="' + paper.length + '"></progress>' +
      context + (q.part === 2 ? '<p class="meta">聽完問題與三個回應後，選出最適合的一項。</p>' : '') +
      '<fieldset class="mock-options"><legend lang="en">' + q.prompt + '</legend><div class="answer-grid">' + options + '</div></fieldset>' +
      (exam.kind === 'short' ? '' : '<label class="hesitation-flag" for="mock-hesitant"><input id="mock-hesitant" name="mock-hesitant" type="checkbox"'+
        (exam.hesitant?.includes(index) ? ' checked' : '')+'>我在猶豫</label>') +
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
      && examTestsSkill(r, type)).slice(-3).reverse()
      .map(r => ({id:r.id, kind:r.kind, label:examLabel(r), retryOf:r.focusChecks.find(check => check.type === type).retryOf, ...countFocus(labels(r), type)}));
  }

  function correctOnLaterPaper(first, id, type) {
    const newer = first.slice(first.findIndex(exam => exam.id === id) + 1);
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
      // A correct answer on a later unseen paper also clears priority before another drill.
      if (correctOnLaterPaper(first, recent[0].id, type)) continue;
      candidates.push({type, label:recent[0].label, includesShort:recent.some(r => r.kind === 'short'), wrong, attempts:recent.length});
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
        '<li>' + check.label + ' · ' + verificationStatus(check) + (check.retryOf ? '（補驗）' : '') + '</li>');
      return '<div><h3>' + skill.name + '</h3>' +
        (items.length ? '<ol aria-label="' + skill.name + '驗證紀錄">' + items.join('') + '</ol>'
          : '<p class="meta">尚無驗證紀錄</p>') + '</div>';
    });
    return '<section class="panel resource"><h2>加練成效紀錄</h2><p class="meta">截至本次交卷，各技巧最近 3 次驗證，由新到舊排列。</p>' +
      '<div class="focus-history">' + groups.join('') + '</div></section>';
  }

  function focusOutcome(exam, rows, firstAttempts) {
    if (!exam.focusChecks?.length || firstAttempts.at(-1)?.id !== exam.id) return '';
    const items = exam.focusChecks.map(({type}) => {
      const counts = countFocus(rows, type);
      return '<li class="focus-row"><span>' + focusSkills[type].name + ' · ' + (counts.total
        ? (exam.kind === 'short' ? verificationStatus(counts) : '答對 ' + counts.right + ' / ' + counts.total + ' 題')
        : '本卷未出題，將在下一份新卷繼續追蹤') + '</span>' +
        (counts.wrong ? btn('再加練' + focusSkills[type].name, 'start-' + type, 'action light') : '') + '</li>';
    });
    return '<section class="panel resource"><h2>加練後的同技巧表現</h2><ul>' + items.join('') + '</ul></section>' +
      focusHistory(firstAttempts);
  }

  function pacingCategory(exam, choice, index) {
    if (choice != null) return 'answered';
    return exam.opened.includes(index) ? 'seenBlank' : 'unopened';
  }

  function pacingCounts(exam, rows) {
    if (exam.kind === 'short' || !Array.isArray(exam.opened)) return null;
    const counts = {L:{answered:0, seenBlank:0, unopened:0, right:0}, R:{answered:0, seenBlank:0, unopened:0, right:0}};
    rows.forEach(({q, choice, correct}, index) => {
      const section = counts[q.mode];
      if (correct) section.right++;
      section[pacingCategory(exam, choice, index)]++;
    });
    return counts;
  }

  const modeNames = {L:'聽力', R:'閱讀'};
  const paceNames = {unopened:'未開啟', seenBlank:'看過未答'};
  const goalMetricNames = {...paceNames, blank:'留白'};
  const retryOutcomes = {right:'重做答對', wrong:'重做答錯', pending:'尚未重做'};

  function blankGroup(exam, mode, kind) {
    if (!exam || exam.kind === 'short' || !Array.isArray(exam.opened) ||
        !Object.hasOwn(modeNames, mode) || !Object.hasOwn(paceNames, kind)) return null;
    const ids = labels(exam).filter(({q, choice}, index) =>
      q.mode === mode && pacingCategory(exam, choice, index) === kind).map(({q}) => q.id);
    return {ids, key:blankReviews.key(exam.id, mode, kind), title:examLabel(exam) + ' · ' + modeNames[mode] + ' · ' + paceNames[kind]};
  }

  function reviewOutcomesByGroup(exams, mode) {
    const categories = {...retryOutcomes,...blankReviews.reasonLabels[mode],unmarked:'未標記'};
    const emptyBuckets = () => Object.fromEntries(Object.keys(categories).map(category => [category, []]));
    const buckets = emptyBuckets();
    for (const exam of exams) {
      if (!Array.isArray(exam.opened)) continue;
      for (const kind of Object.keys(paceNames)) {
        const group = blankGroup(exam, mode, kind);
        if (!group.ids.length) continue;
        const progress = blankReviews.read(group.key);
        const items = emptyBuckets();
        // Walk original blanks once. Only the first saved answer for that question counts.
        for (const id of group.ids) {
          const q = byId.get(id);
          const answer = progress.responses.find(r => r.id === id && Number.isInteger(r.choice) && q.choices[r.choice] != null);
          const item = {q, choice:answer?.choice, number:examQuestions(exam).indexOf(q)+1};
          const outcome = answer ? (answer.correct ? 'right' : 'wrong') : 'pending';
          items[outcome].push(item);
          items[(answer && blankReviews.reasonFor(progress,q)) || 'unmarked'].push(item);
        }
        for (const [category, matches] of Object.entries(items)) {
          if (matches.length) buckets[category].push({exam, kind, group, progress, items:matches});
        }
      }
    }
    return buckets;
  }

  function hasNewPaper(results) {
    const used = new Set(results.map(exam => exam.form));
    return forms.some(form => !used.has(form));
  }

  function timeGoal(record, recent, mode, markedGroups) {
    const markedPapers = new Set(markedGroups.map(({exam}) => exam.form)).size;
    if (markedPapers < 2 || record.pacingGoal || !hasNewPaper(record.results)) return null;
    const source = recent[0], baseline = paperCounts(source)[mode];
    if (!baseline.blank) return null;
    return {sourceId:source.id, form:source.form, expired:source.expired, mode, metric:'blank',
      before:baseline.blank, right:baseline.right, markedPapers};
  }

  function blankReviewOutcomes(recent, record) {
    const known = recent.filter(exam => Array.isArray(exam.opened));
    const legacy = recent.filter(exam => !Array.isArray(exam.opened)).map(exam =>
      '<p class="meta">'+examLabel(exam)+' · 無複習紀錄</p>').join('');
    // A storage update can redraw the mock list while the learner is inspecting a category.
    const disclosure = id => '<details id="'+id+'"'+(document.getElementById(id)?.open ? ' open' : '')+'>';
    const sections = Object.entries(modeNames).map(([mode, subject]) => {
      const reasons = {...blankReviews.reasonLabels[mode], unmarked:'未標記'};
      const buckets = reviewOutcomesByGroup(known, mode);
      const suggestion = timeGoal(record, recent, mode, buckets.time);
      const offer = suggestion ? '<div class="lesson"><p>最近 '+recent.length+' 份新卷中，有 '+suggestion.markedPapers+
        ' 卷的'+subject+'標過「時間用完」。以 '+examLabel(suggestion)+'為基準，下一卷'+goalText(suggestion)+'。</p>'+
        '<button type="button" class="action light" data-mock="adopt-time-goal" data-mode="'+mode+'" data-source="'+
        encodeURIComponent(suggestion.sourceId)+'">採用'+subject+'留白目標</button></div>' : '';
      function renderCount([category,label]) {
        const groups = buckets[category];
        const count = groups.reduce((sum, entry) => sum+entry.items.length,0);
        const text = label+' '+count+' 題';
        if (!count) return '<p class="meta">'+text+'</p>';
        const openDirectly = category === 'pending' && groups.length === 1;
        const groupRows = groups.map(({exam,kind,group,progress,items}) => {
          const command = progress.index === group.ids.length ? '查看原題組結果' : progress.started ? '接續複習' : '開始複習';
          const title = examLabel(exam)+' · '+paceNames[kind];
          const trigger = 'trend-'+encodeURIComponent(exam.id)+'-'+mode+'-'+kind+'-'+category;
          const button = '<button type="button" class="action light" id="'+trigger+'" data-mock="trend-blank" data-result="'+encodeURIComponent(exam.id)+
            '" data-mode="'+mode+'" data-kind="'+kind+'" aria-label="'+(openDirectly ? text+' · ' : '')+command+'：'+group.title+'">'+(openDirectly ? text : command)+'</button>';
          if (openDirectly) return button;
          const explanations = category === 'pending' ? '' : items.map(({q,choice,number}) => {
            const body = choice == null ? '<p>尚未重做</p>' :
              answerExplanation(q,choice,number)+blankReasonFields(group.key,progress,q,category);
            return '<div class="lesson"><strong>第 '+number+' 題 · '+q.skill+'</strong>'+body+'</div>';
          }).join('');
          return '<div class="outcome-group"><strong>'+title+' · '+items.length+' 題</strong>'+explanations+button+'</div>';
        }).join('');
        if (openDirectly) return groupRows;
        return disclosure('outcomes-'+mode+'-'+category)+'<summary>'+text+'</summary>'+groupRows+'</details>';
      }
      return '<section><h3>'+subject+'</h3>'+Object.entries(retryOutcomes).map(renderCount).join('')+
        '<h4>留白原因</h4>'+Object.entries(reasons).map(renderCount).join('')+
        (mode === 'L' ? listeningReview.panel(buckets.unclear)+listeningComparison.panel(buckets.unsure) :
          readingReview.panel(buckets.unclear)+readingComparison.panel(buckets.unsure))+offer+'</section>';
    }).join('');
    const adopted = record.pacingGoal ? '<div class="lesson" id="adopted-pacing-goal" tabindex="-1">'+
      goalNotice(record.pacingGoal,'已採用下一卷的節奏目標')+'</div>' : '';
    return disclosure('blank-outcomes')+'<summary>留白題後續</summary>'+adopted+legacy+
      (known.length ? '<div class="outcome-sections">'+sections+'</div>' : '')+comparisonHistory(recent,examQuestions,disclosure)+'</details>';
  }

  function latestBlankGroup() {
    const keys = blankReviews.savedKeys();
    if (!keys.size) return null;
    const exams = new Map(read().results.map(exam => [encodeURIComponent(exam.id), exam]));
    let latest = null;
    for (const key of keys) {
      const [attempt, mode, kind] = key.slice(blankReviews.prefix.length).split(':');
      const exam = exams.get(attempt);
      const group = blankGroup(exam, mode, kind);
      if (!group) continue;
      const progress = blankReviews.read(key);
      if (!progress.started || progress.index >= group.ids.length) continue;
      // Older reviews have no activity timestamp. Prefer a dated interaction, then a newer submission.
      const updatedAt = progress.updatedAt || 0;
      if (!latest || updatedAt > latest.updatedAt || (updatedAt === latest.updatedAt && exam.finished > latest.finished)) {
        latest = {...group, updatedAt, finished:exam.finished, reviewed:progress.responses.length};
      }
    }
    return latest;
  }

  function homeBlankReview() {
    const group = latestBlankGroup();
    if (!group) return '';
    return '<section class="lesson"><h3>留白題複習</h3><p id="home-blank-progress">' + group.title +
      ' · 已複習 ' + group.reviewed + '／' + group.ids.length + ' 題</p>' +
      '<button type="button" class="action light" data-mock="resume-blank" data-group="' + group.key +
      '" aria-describedby="home-blank-progress">繼續複習</button></section>';
  }

  function suggestGoal(exam, counts, record) {
    if (!counts || record.pacingGoal || record.results.some(r => r.pacingGoal?.sourceId === exam.id)) return null;
    if (!hasNewPaper(record.results)) return null;
    for (const metric of ['unopened','seenBlank']) {
      const mode = counts.L[metric] > counts.R[metric] ? 'L' : 'R';
      const before = counts[mode][metric];
      if (before > 0) return {sourceId:exam.id, form:exam.form, expired:exam.expired,
        mode, metric, before, right:counts[mode].right};
    }
    return null;
  }

  function goalText(goal) {
    const target = goal.before === 1 ? '0 題' : (goal.before - 1) + ' 題以內';
    return modeNames[goal.mode] + goalMetricNames[goal.metric] + '從 ' + goal.before + ' 題降至 ' + target;
  }

  function goalNotice(goal, label = '下一份新卷的節奏目標') {
    return goal ? '<p><strong>' + label + '</strong> · ' + goalText(goal) + '</p>' : '';
  }

  function submissionLabel(exam) {
    if (exam.expired) return '時間到，自動交卷';
    return exam.kind !== 'short' && exam.expired === false ? '主動交卷' : '已交卷';
  }

  function countChange(before, after) {
    if (after === before) return '持平';
    return (after > before ? '多 ' : '少 ') + Math.abs(after - before) + ' 題';
  }

  function pacingInterpretation(goal, section, results) {
    if (goal.metric === 'blank') return '';
    const source = results.find(r => r.id === goal.sourceId);
    const baseline = source && pacingCounts(source, labels(source))?.[goal.mode];
    if (!baseline) return '';
    const other = goal.metric === 'seenBlank' ? 'unopened' : 'seenBlank';
    return '<p>' + paceNames[other] + countChange(baseline[other], section[other]) + '。' +
      modeNames[goal.mode] + '已作答 ' + baseline.answered + ' → ' + section.answered + ' 題（' +
      countChange(baseline.answered, section.answered) + '）。</p>';
  }

  function goalReview(exam, counts, record) {
    if (!counts) return '';
    const goal = exam.pacingGoal;
    let review = '';
    if (goal) {
      const section = counts[goal.mode], mode = modeNames[goal.mode];
      const after = goal.metric === 'blank' ? section.seenBlank + section.unopened : section[goal.metric];
      review = '<section class="panel resource"><h2>節奏目標驗收</h2><p><strong>' +
        (after < goal.before ? '已達成目標' : '未達目標') + '</strong> · ' + goalText(goal) + '</p><p>' +
        examLabel(goal) + '（' + submissionLabel(goal) + '） → ' + examLabel(exam) + '（' + submissionLabel(exam) + '）</p><p>' +
        mode + goalMetricNames[goal.metric] + ' ' + goal.before + ' → ' + after + ' 題</p>' +
        pacingInterpretation(goal, section, record.results) + '<p>' +
        mode + '答對 ' + goal.right + ' → ' + section.right + ' 題（' + countChange(goal.right, section.right) + '）</p></section>';
    }
    if (record.pacingGoal) return review + '<div class="lesson" id="adopted-pacing-goal" tabindex="-1">' + goalNotice(record.pacingGoal, '已採用下一卷的節奏目標') + '</div>';
    const suggestion = suggestGoal(exam, counts, record);
    if (!suggestion) return review;
    return review + '<section class="panel resource"><h2>下一卷的節奏目標</h2><p>' + goalText(suggestion) +
      '。下一份新卷交卷後，同時比較' + modeNames[suggestion.mode] + '答對題數。</p>' +
      action('採用這個節奏目標', 'adopt-goal-' + encodeURIComponent(exam.id)) + '</section>';
  }

  function pacingReview(exam, counts) {
    if (exam.kind === 'short') return '';
    const heading = '<h2>作答節奏回顧</h2>';
    if (!counts) return '<section class="panel resource">' + heading + '<p class="meta">無作答節奏紀錄</p></section>';
    function blankCell(mode, kind, count) {
      if (!count) return '0';
      const progress = blankReviews.read(blankReviews.key(exam.id, mode, kind));
      const done = progress.index === count;
      const reviewed = progress.responses.length;
      const action = done ? '查看結果' : progress.started ? '繼續' : '重做';
      const group = modeNames[mode] + paceNames[kind] + '的 ' + count + ' 題';
      const status = done ? '已完成 · 答對 ' + blankReviews.score(progress) + '／' + count + ' 題' :
        '已複習 ' + reviewed + '／' + count + ' 題';
      return '<span class="pacing-count">' + count + '</span><small>' + status + '</small>' +
        '<button type="button" data-mock="redo-' + mode + '-' + kind + '" aria-label="' + action + '：' + group + '">' + action + '</button>';
    }
    const body = Object.entries(counts).map(([mode, {answered, seenBlank, unopened}]) =>
      '<tr><th scope="row">' + modeNames[mode] + '</th><td>' + answered +
      '</td><td>' + blankCell(mode, 'seenBlank', seenBlank) + '</td><td>' + blankCell(mode, 'unopened', unopened) + '</td></tr>').join('');
    return '<section class="panel resource"><table class="pacing"><caption>' + heading + '</caption>' +
      '<thead><tr><th scope="col">科目</th><th scope="col">已作答</th><th scope="col">看過未答</th>' +
      '<th scope="col">未開啟</th></tr></thead><tbody>' + body + '</tbody></table></section>';
  }

  function answerExplanation(q, choice, number) {
    const chosen = choice == null ? '未作答' : q.choices[choice];
    return (q.material ? '<p class="passage" lang="en">' + q.material.replaceAll('||', '\n') + '</p>' : '') +
      (q.mode === 'L' ? '<audio class="audio" controls preload="none" aria-label="重聽第 ' + number + ' 題" src="audio/' + q.id + '.mp3"></audio>' : '') +
      '<p lang="en">' + q.prompt + '</p><p>你的答案：' + chosen + '</p><p><strong>正解：' +
      q.choices[q.right] + '</strong></p><p>' + q.why + '</p>';
  }

  function resultView(exam, record) {
    const rows = labels(exam);
    const counts = pacingCounts(exam, rows);
    const firstAttempts = firstAttemptsThrough(record.results, exam);
    const score = rows.filter(row => row.correct).length;
    const missing = rows.filter(row => row.choice === null).length;
    const byMode = mode => rows.filter(row => row.q.mode === mode && row.correct).length;
    const details = rows.map(({q, choice, correct}, i) => {
      const status = choice === null ? '未作答' : correct ? '答對' : '答錯';
      return '<details id="detail-'+q.id+'"><summary>第 ' + (i + 1) + ' 題 · ' + q.skill + ' · ' + status + '</summary>' +
        answerExplanation(q,choice,i+1)+'</details>';
    }).join('');
    const short = exam.kind === 'short';
    return heading(short ? '短版驗證結果' : '模測結果') + '<section class="panel"><h2 tabindex="-1" id="mock-result-title">' + title(exam) + '</h2><p class="meta">' +
      submissionLabel(exam) + ' · 用時 ' + clock(exam.finished - exam.started) + ' · 未作答 ' + missing +
      ' 題</p><div class="result-number">' + score + ' <small>/ ' + rows.length + ' 題答對</small></div>' +
      (short ? '' : '<p>聽力 ' + byMode('L') + ' / 6　 ·　閱讀 ' + byMode('R') + ' / 6</p><p class="meta">短模測只記錄原始答對題數。</p>') + '<div class="result-buttons">' +
      '<a class="action light" href="#home">查看今日訓練</a><a class="action light" href="#review">開啟錯題本</a>' +
      action('返回模測清單', 'list', true) + (exam.stepCheckIds?.length ? action('回看隔天驗證履歷','transfer-history',true) : '') +
      '</div></section>' + hesitationReview.summary(exam,rows) + pacingReview(exam, counts) + goalReview(exam, counts, record) + focusOutcome(exam, rows, firstAttempts) +
      (short ? '' : focusReview(firstAttempts.filter(r => r.kind !== 'short').slice(-3))) +
      '<section class="panel resource"><h2>逐題檢討</h2>' + details + '</section>';
  }

  function page() {
    clearInterval(timer);
    const record = read();
    if (record.active) {
      if (pastDeadline(record.active)) {
        queueMicrotask(expire);
        return heading('限時模測') + '<p role="status">時間到，正在結算。</p>';
      }
      if (record.active.kind !== 'short') startClock(record.active);
      return questionView(record.active);
    }
    const result = record.results.find(r => r.id === selectedResult);
    return result ? resultView(result, record) : landing(record);
  }

  function matches(exam, element) {
    const paper = element.closest('#mock-paper');
    return paper && exam && exam.id === paper.dataset.id && exam.index === Number(paper.dataset.index);
  }

  document.addEventListener('change', e => {
    const input = e.target;
    if (input.name !== 'mock-choice' && input.name !== 'mock-hesitant') return;
    const checked = input.checked;
    change(record => {
      const exam = record.active;
      if (!matches(exam, input)) return false;
      if (input.name === 'mock-hesitant') {
        if (exam.kind === 'short') return false;
        const marked = new Set(exam.hesitant);
        if (checked) marked.add(exam.index); else marked.delete(exam.index);
        exam.hesitant = [...marked];
        return true;
      }
      exam.choices[exam.index] = Number(input.value);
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
    if (name.startsWith('hesitation-')) {
      if (name === 'hesitation-detail') {
        const detail = document.getElementById(control.getAttribute('aria-controls'));
        if (detail) {detail.open = true; detail.querySelector('summary').focus()}
      } else if (name === 'hesitation-open' && !dialog.open) {
        const record = read();
        const exam = record.results.find(r=>encodeURIComponent(r.id) === control.dataset.result);
        if (exam && !record.active) hesitationReview.open(exam,examQuestions(exam),control);
      }
      return;
    }
    if (name==='track-blank') {
      const record = read();
      const exam = record.results.find(r=>encodeURIComponent(r.id)===control.dataset.result);
      if (!exam || record.active || dialog.open || !Array.isArray(exam.opened)) return;
      const index = examQuestions(exam).findIndex(q=>q.id===control.dataset.question);
      if (index<0 || exam.choices[index]!=null) return;
      const q = examQuestions(exam)[index];
      const group = blankGroup(exam,q.mode,pacingCategory(exam,null,index));
      const progress = await blankReviews.start(group.key,group.ids.length);
      if (dialog.open || screen!=='mock' || selectedResult || read().active) return;
      startBlankReview(group.ids,examLabel(exam)+' · 第 '+(index+1)+' 題',name,group.key,progress,control.id,q.id);
      return;
    }
    if (name.startsWith('step-check-')) {
      await similarPractice.verification.handle(control);
      return;
    }
    if (name==='similar-start' || name==='similar-answer' || name==='similar-step') {
      await similarPractice.handle(control);
      return;
    }
    if (name.startsWith('listen-') || name.startsWith('read-') || name.startsWith('compare-') || name.startsWith('reply-')) {
      function markedGroups(mode,reason) {
        const record = read();
        return location.hash === '#mock' && !record.active && !selectedResult ?
          reviewOutcomesByGroup(recentFirstPapers(record.results),mode)[reason] : [];
      }
      if (name.startsWith('reply-')) await listeningComparison.handle(control,() => markedGroups('L','unsure'));
      else if (name.startsWith('compare-')) await readingComparison.handle(control,() => markedGroups('R','unsure'));
      else if (name.startsWith('read-')) await readingReview.handle(control,() => markedGroups('R','unclear'));
      else listeningReview.handle(name,markedGroups('L','unclear'));
      return;
    }
    const fromHome = name === 'resume-blank';
    const fromTrend = name === 'trend-blank';
    if (fromHome || fromTrend || name.startsWith('redo-')) {
      const [mode, kind] = fromTrend ? [control.dataset.mode,control.dataset.kind] : name.split('-').slice(1);
      const attempt = fromTrend ? decodeURIComponent(control.dataset.result) : selectedResult;
      const group = fromHome ? latestBlankGroup() : blankGroup(read().results.find(result => result.id === attempt), mode, kind);
      if (!group?.ids.length || (fromHome && group.key !== control.dataset.group)) {render();return}
      const progress = await blankReviews.start(group.key, group.ids.length);
      if (dialog.open) return;
      if (fromHome) {
        if (screen !== 'home' || progress.index >= group.ids.length) {render();return}
      } else if (fromTrend) {
        if (screen !== 'mock' || read().active || selectedResult) return;
      } else {
        if (location.hash !== '#mock' || selectedResult !== attempt) return;
        history.replaceState({...history.state, blankReviewResult:attempt}, '');
      }
      startBlankReview(group.ids, group.title, name, group.key, progress, fromTrend ? control.id : null);
      return;
    }
    if (name.startsWith('recheck-')) {
      const type = name.slice(8);
      const record = read();
      const linkedDrill = control.dataset.drill && decodeURIComponent(control.dataset.drill);
      const exam = linkedDrill ? linkedExams(record,type,linkedDrill).at(-1) : focusTracking(record).find(c => c.type === type)?.exam;
      if (!exam || encodeURIComponent(exam.id) !== control.dataset.result || !countFocus(labels(exam), type).blank) return;
      if (!linkedDrill && correctOnLaterPaper(firstAttemptsThrough(record.results, record.results[0]), exam.id, type)) return;
      const key = recheckKey(type, exam.id);
      try { localStorage.setItem(key, '1'); }
      catch {
        unsavedRechecks.add(key);
        const note = document.getElementById('storage-note');
        note.hidden = false;
        note.textContent = '瀏覽器儲存不可用。這次補驗會保留在目前分頁。';
      }
      render();
      if (linkedDrill && blankReview && dialog.open) {showBlankReview();return}
      main.querySelector('[data-mock^="verify-"], [data-mock="start-short"], .lesson a[href="#mock"]')?.focus({preventScroll:true});
      return;
    }
    const verify = name.startsWith('verify-');
    const short = name === 'start-short';
    const resume = name === 'resume-verification';
    const type = control.dataset.skill;
    const drillId = control.dataset.drill && decodeURIComponent(control.dataset.drill);
    const retryOf = control.dataset.retry && decodeURIComponent(control.dataset.retry) || undefined;
    if ((verify || short || resume) && drillId) {
      const check = pendingDrill(read(), type, drillId);
      if (!check || check.retryOf !== retryOf) {
        if (blankReview && dialog.open) showBlankReview(); else render();
        return;
      }
      if (blankReview) await blankReviews.linkVerification(blankReview.key, check);
    }
    if ((verify || short || resume) && dialog.open) {
      // Finish the dialog's close/redraw before moving focus to the first question.
      const closed = new Promise(resolve => dialog.addEventListener('close', resolve, {once:true}));
      dialog.close();
      await closed;
    }
    if ((verify || short || resume) && location.hash !== '#mock') {
      const navigated = new Promise(resolve => window.addEventListener('hashchange', resolve, {once:true}));
      go('mock');
      await navigated;
    }
    if (resume) {render();main.querySelector('#mock-question-title')?.focus();return}
    if (name === 'transfer-history' || name === 'list' || name === 'result' || name.startsWith('result-')) {
      if (history.state?.blankReviewResult) history.replaceState({...history.state, blankReviewResult:null}, '');
      selectedResult = name === 'list' || name === 'transfer-history' ? null : control.dataset.result || name.slice(7);
      render();
      if (name==='transfer-history') {
        const archive = document.getElementById('step-check-archive');
        if (archive) {archive.open=true;archive.querySelector('summary').focus();return}
      }
      main.focus();
      return;
    }
    if (name === 'finish' && !window.confirm('確定交卷？未作答的題目會記為未作答。')) return;
    await change((record, now) => {
      // The learner may have left while the navigation request waited for the storage lock.
      if (location.hash !== '#mock') return false;
      const exam = record.active;
      if (name === 'adopt-time-goal') {
        const mode = control.dataset.mode;
        if (exam || selectedResult || record.pacingGoal || !Object.hasOwn(modeNames,mode)) return false;
        const recent = recentFirstPapers(record.results);
        if (!recent.length || encodeURIComponent(recent[0].id) !== control.dataset.source) return false;
        const suggestion = timeGoal(record,recent,mode,reviewOutcomesByGroup(recent,mode).time);
        if (!suggestion) return false;
        record.pacingGoal = suggestion;
        return true;
      }
      if (name.startsWith('adopt-goal-')) {
        if (exam || record.pacingGoal || name !== 'adopt-goal-' + encodeURIComponent(selectedResult)) return false;
        const source = record.results.find(r => r.id === selectedResult);
        if (!source) return false;
        const suggestion = suggestGoal(source, pacingCounts(source, labels(source)), record);
        if (!suggestion) return false;
        record.pacingGoal = suggestion;
        return true;
      }
      const track = name.startsWith('track-');
      if (verify || track || name.startsWith('start-')) {
        if (exam) return false;
        const form = name.slice(verify ? 7 : 6);
        const exact = drillId && pendingDrill(record, type, drillId);
        if (drillId && (!exact || exact.retryOf !== retryOf)) return false;
        const pending = includeTarget(focusTracking(record).filter(check => !check.exam),exact);
        const requiredType = control.dataset.skill;
        if (requiredType && !pending.some(check => check.type === requiredType)) return false;
        const plan = (short || verify) ? verificationPlan(record, pending, requiredType) : null;
        selectedResult = null;
        if (short) {
          const checks = plan.checks;
          if (!checks?.length) return false;
          record.active = {id:crypto.randomUUID(), kind:'short', started:now, index:0,
            focusChecks:checks, choices:Array(checks.length).fill(null)};
          return true;
        }
        // A different tab may already have used the suggested form.
        if (verify && plan.best?.form !== form) return false;
        const unseen = !record.results.some(r => r.form === form);
        const transfer = unseen && transferTracking(record);
        if (track && transfer?.best?.form!==form) return false;
        record.active = {id: crypto.randomUUID(), form, started: now, deadline: now + duration,
          focusChecks: unseen ? pending : [],
          index: 0, opened: [0], hesitant: [], choices: Array(papers[form].length).fill(null)};
        if (transfer) {
          const ids = transfer.pending.filter(check=>paperTestsSkill(form,check.type)).map(check=>check.id);
          if (ids.length) record.active.stepCheckIds = ids;
        }
        if (unseen && record.pacingGoal) {
          record.active.pacingGoal = record.pacingGoal;
          delete record.pacingGoal;
        }
      } else if (!matches(exam, control)) return false;
      else if (name === 'finish') closeAttempt(record, now);
      else {
        exam.index = Math.max(0, Math.min(exam.choices.length - 1, exam.index + (name === 'next' ? 1 : -1)));
        if (Array.isArray(exam.opened) && !exam.opened.includes(exam.index)) exam.opened.push(exam.index);
      }
      return true;
    });
    if (name.startsWith('adopt-goal-') || name === 'adopt-time-goal') document.getElementById('adopted-pacing-goal')?.focus();
    else document.querySelector('#mock-question-title, #mock-result-title')?.focus();
  });

  // Catch up after sleep or returning from another tab, including a closed-browser timeout.
  function sync() {
    const record = read();
    if (pastDeadline(record.active)) expire();
    else if (location.hash === '#mock') render();
  }
  function syncStorage(e) {
    if (e.key?.startsWith(similarPractice.stepPrefix) || e.key?.startsWith(similarPractice.verification.prefix)) {
      if (!dialog.open && (screen==='home' || main.querySelector('#step-check-archive'))) render();
      return;
    }
    if ([listeningReview.prefix,readingReview.prefix,readingComparison.prefix,listeningComparison.prefix,similarPractice.prefix].some(prefix=>e.key?.startsWith(prefix))) {
      if (!dialog.open && main.querySelector('#blank-outcomes')) render();
      return;
    }
    if (e.key === blankReviews.clockKey) return;
    if (e.key?.startsWith(blankReviews.prefix)) {
      // Closing the quiz redraws its originating page with the saved progress.
      if (dialog.open) {
        if (e.key === blankReview?.key) {
          const progress = blankReviews.read(e.key);
          blankReview.reasons = progress.reasons;
          dialog.querySelectorAll('.blank-reasons').forEach(fields => {
            const reason = blankReviews.reasonFor(progress,byId.get(fields.dataset.question));
            for (const input of fields.querySelectorAll('input')) input.checked = input.value === reason;
          });
          refreshBlankResult();
        }
        return;
      }
      if (screen === 'home' || (location.hash === '#mock' && !document.querySelector('#mock-paper'))) render();
      return;
    }
    if (e.key?.startsWith(recheckPrefix)) {
      if (!document.querySelector('#mock-paper')) render();
      refreshBlankResult();
      return;
    }
    if (e.key !== storageKey) return;
    if (blankReview && dialog.open) {
      const before = JSON.parse(e.oldValue || '{}'), after = JSON.parse(e.newValue || '{}');
      if (before.active?.id !== after.active?.id || before.results?.[0]?.id !== after.results?.[0]?.id) refreshBlankResult();
    }
    if (location.hash !== '#mock') {
      const previous = JSON.parse(e.oldValue || '{}'), next = JSON.parse(e.newValue || '{}');
      if (next.results?.[0]?.id !== previous.results?.[0]?.id || next.active?.id !== previous.active?.id ||
          next.pacingGoal?.sourceId !== previous.pacingGoal?.sourceId) render();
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
  return { page, feedback, verificationOffer, dailyFocusCandidates, focusTracking, homeVerification, homeBlankReview, blankFollowup, answerExplanation };
})();
