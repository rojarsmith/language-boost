// A review belongs to one submission and one pacing cell, independently of the scored paper.
const blankReviews = (() => {
  const prefix = 'peakline-blank-review-v1:';
  const unsaved = new Map();
  const clockKey = prefix + 'clock';
  let lastActivity = 0;
  const reasonLabels = {
    L:{time:'時間用完', unclear:'沒聽清楚', unsure:'聽懂但選不出'},
    R:{time:'時間用完', unclear:'沒讀懂題意', unsure:'讀懂但選不出'}
  };

  function reasonFor(progress, q) {
    const reason = progress.reasons?.[q.id];
    return Object.hasOwn(reasonLabels[q.mode], reason) ? reason : '';
  }

  function key(attempt, mode, kind) {
    return prefix + encodeURIComponent(attempt) + ':' + mode + ':' + kind;
  }

  function read(key) {
    if (unsaved.has(key)) return unsaved.get(key);
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(saved?.responses) && Number.isInteger(saved.index)) return saved;
    } catch {}
    return {index:0, responses:[]};
  }

  function savedKeys() {
    const keys = new Set(unsaved.keys());
    try {
      for (const name of Object.keys(localStorage)) {
        if (name.startsWith(prefix) && name !== clockKey) keys.add(name);
      }
    } catch {}
    return keys;
  }

  function change(key, edit) {
    function write() {
      const progress = read(key);
      if (!edit(progress)) return progress;
      // One ordering across groups and tabs, even for actions in the same millisecond.
      lastActivity = Math.max(Date.now(), lastActivity + 1);
      try {
        lastActivity = Math.max(lastActivity, (Number(localStorage.getItem(clockKey)) || 0) + 1);
        localStorage.setItem(clockKey, String(lastActivity));
        progress.updatedAt = lastActivity;
        localStorage.setItem(key, JSON.stringify(progress));
        unsaved.delete(key);
      }
      catch {
        progress.updatedAt = lastActivity;
        unsaved.set(key, progress);
        const note = document.getElementById('storage-note');
        note.textContent = '瀏覽器無法儲存，複習進度暫時只保留在目前分頁。';
        note.hidden = false;
      }
      return progress;
    }
    return navigator.locks ? navigator.locks.request(clockKey, write) : write();
  }

  function start(key, total) {
    return change(key, progress => {
      if (progress.index >= total) return false;
      progress.started = true;
      return true;
    });
  }

  function update(key, index, id, response, targeted) {
    return change(key, progress => {
      // A stale tab can neither replace an answer nor advance the same question twice.
      if (progress.index !== index && !(targeted && response)) return false;
      const answered = progress.responses.some(r=>r.id===id);
      if (response && !answered) progress.responses.push(response);
      else if (!response && answered) progress.index++;
      else return false;
      return true;
    });
  }

  function score(progress) { return progress.responses.filter(answer => answer.correct).length; }

  function setReason(key, q, reason) {
    return change(key, progress => {
      if (reason && !Object.hasOwn(reasonLabels[q.mode], reason)) return false;
      if (!progress.responses.some(r => r.id === q.id && Number.isInteger(r.choice) && q.choices[r.choice] != null)) return false;
      if (reasonFor(progress, q) === reason) return false;
      if (reason) (progress.reasons ||= {})[q.id] = reason;
      else delete progress.reasons[q.id];
      return true;
    });
  }

  function linkVerification(key, check) {
    return change(key, progress => {
      const links = progress.verificationLinks ||= [];
      if (links.some(link => link.drillId === check.drillId)) return false;
      links.push(check);
      return true;
    });
  }

  return {prefix, clockKey, key, read, savedKeys, start, update, score, linkVerification, reasonLabels, reasonFor, setReason};
})();
