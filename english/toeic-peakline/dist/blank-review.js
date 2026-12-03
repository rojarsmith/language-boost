// A review belongs to one submission and one pacing cell, independently of the scored paper.
const blankReviews = (() => {
  const prefix = 'peakline-blank-review-v1:';
  const unsaved = new Map();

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

  function change(key, edit) {
    function write() {
      const progress = read(key);
      if (!edit(progress)) return progress;
      try { localStorage.setItem(key, JSON.stringify(progress)); }
      catch {
        unsaved.set(key, progress);
        const note = document.getElementById('storage-note');
        note.textContent = '瀏覽器無法儲存，複習進度暫時只保留在目前分頁。';
        note.hidden = false;
      }
      return progress;
    }
    return navigator.locks ? navigator.locks.request(key, write) : write();
  }

  function start(key) {
    return change(key, progress => {
      if (progress.started) return false;
      progress.started = true;
      return true;
    });
  }

  function update(key, index, response) {
    return change(key, progress => {
      // A stale tab can neither replace an answer nor advance the same question twice.
      if (progress.index !== index) return false;
      if (response && progress.responses.length === index) progress.responses.push(response);
      else if (!response && progress.responses[index]) progress.index++;
      else return false;
      return true;
    });
  }

  function score(progress) { return progress.responses.filter(answer => answer.correct).length; }

  return {prefix, key, read, start, update, score};
})();
