"use strict";

const backupFormat = "nihongo-journey-progress";

function checkBackup(data) {
  function requireValue(valid) {
    if (!valid) throw Error("備份資料不完整或格式錯誤，請重新選擇檔案。");
  }
  const integer = (v, min = 0, max = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(v) && v >= min && v <= max;
  const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const date = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    new Date(v + "T00:00:00Z").toJSON()?.slice(0, 10) === v;
  const list = (v, valid) => Array.isArray(v) && v.every(valid);
  const map = (v, valid) => object(v) && Object.entries(v).every(([key, value]) => valid(key, value));
  const timestamp = (v) => integer(v) && Number.isFinite(new Date(v).getTime());

  if (data?.format !== backupFormat) throw Error("請選擇由「日語行路」匯出的備份。");
  if (data.version !== 1) throw Error("此版本的日語行路無法讀取這個備份版本。");
  requireValue(typeof data.exportedAt === "string" && new Date(data.exportedAt).toJSON() === data.exportedAt);
  const s = data.learning, book = data.mocks;
  requireValue(object(s) && integer(s.level, 0, 4) && integer(s.answers) && integer(s.minutes, 5, 180));
  requireValue(s.diagnosis === null || integer(s.diagnosis, 0, 4));
  requireValue(list(s.days, date) && list(s.saved, (id) => {
    if (typeof id !== "string" || !/^[0-4]-\d+$/.test(id)) return false;
    const [i, k] = id.split("-");
    return !!words[i][k];
  }));
  requireValue(map(s.best, (id, n) => /^[0-4]-\d+$/.test(id) && integer(n)));
  requireValue(map(s.learned, (id, d) => bank.has(id) && date(d)));
  requireValue(map(s.focusSeen, (id, d) => focusQuestions.has(id) && date(d)));
  requireValue(map(s.review, (id, r) => bank.has(id) && object(r) && date(r.due) &&
    integer(r.step) && (r.misses === undefined || integer(r.misses)) &&
    (r.lastAttemptDay === undefined || date(r.lastAttemptDay))));
  requireValue(list(s.mockFocus, (n) => integer(n)) && s.mockFocus.length === 4);
  const papers = new Set();
  requireValue(map(s.activity, (d, entries) => {
    if (!date(d) || !Array.isArray(entries)) return false;
    for (const e of entries) {
      if (!object(e) || !bank.has(e.id) || !integer(e.minutes) ||
          typeof e.kind !== "string" || (e.correct !== undefined && typeof e.correct !== "boolean") ||
          (e.time !== undefined && !timestamp(e.time)) ||
          (e.previousDay !== undefined && !date(e.previousDay))) return false;
    }
    for (const [kind, items, suffix] of [["mixedQuiz", mixedQuiz, "-s"], ["mixedQuizB", mixedQuizB, "-b"]]) {
      const result = entries.filter((e) => e.kind === kind);
      if (!result.length) continue;
      if (papers.has(kind) || result.length !== items.length || !items.every((item, i) => {
        const e = result[i];
        return e.id === "2-fmixed" + item.key + suffix && integer(e.choice, 0, item.question.options.length - 1) &&
          e.correct === (e.choice === item.question.answer);
      })) return false;
      papers.add(kind);
    }
    return true;
  }));
  requireValue(!papers.has("mixedQuizB") || papers.has("mixedQuiz"));

  const used = new Set();
  function attempt(a) {
    if (!object(a) || !integer(a.level, 0, 4) || !integer(a.form, 0, 2) ||
        a.id !== a.level + "-" + a.form || used.has(a.id) || !timestamp(a.started) ||
        !timestamp(a.deadline) || !integer(a.index, 0, 11) ||
        !list(a.answers, (n) => n === null || integer(n, 0, 3)) || a.answers.length !== 12) return false;
    used.add(a.id);
    return true;
  }
  requireValue(object(book) && list(book.history, (r) => attempt(r) && timestamp(r.ended) &&
    integer(r.total, 0, 12) && typeof r.ready === "boolean" && typeof r.timedOut === "boolean" &&
    list(r.points, (n) => integer(n, 0, 3)) && r.points.length === 4));
  requireValue(s.lastMock === undefined || book.history.some((r) => r.id === s.lastMock));
  requireValue(book.active === null || attempt(book.active));
  return data;
}

function exportProgress() {
  try {
    const raw = localStorage.getItem(storageKey);
    const backup = checkBackup({
      format: backupFormat, version: 1, exportedAt: new Date().toISOString(),
      learning: raw ? { ...defaults(), ...JSON.parse(raw) } : state,
      mocks: readMockBook(),
    });
    const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.download = "日語行路-" + backup.exportedAt.replaceAll(":", "-") + ".json";
    link.href = URL.createObjectURL(file);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  } catch {
    toast("無法匯出完整紀錄，請檢查此瀏覽器的網站資料。");
  }
}

function chooseBackup() {
  session = null;
  show("還原學習進度", '<form id="backup-file-form" aria-labelledby="dialog-title">' +
    '<label for="backup-file">選擇日語行路的 JSON 備份檔</label>' +
    '<input type="file" id="backup-file" name="backup" required accept=".json,application/json">' +
    '<p role="alert"></p><div class="tools"><button class="cta" type="submit">預覽備份</button>' +
    button("close", "取消", "plain") + "</div></form>", "我的手帳");
  const form = dialog.querySelector("form");
  form.onsubmit = async (event) => {
    event.preventDefault();
    const file = form.elements.backup.files[0];
    try {
      const data = checkBackup(JSON.parse(await file.text()));
      if (form.isConnected && dialog.open && form.elements.backup.files[0] === file) previewBackup(data);
    } catch (error) {
      form.querySelector('[role="alert"]').textContent = error instanceof SyntaxError
        ? "無法讀取 JSON，請重新選擇備份檔。" : error.message;
    }
  };
}

function previewBackup(data) {
  const { learning, mocks } = data;
  const when = new Date(data.exportedAt).toLocaleString("zh-TW");
  show("確認還原備份", "<dl><dt>備份日期</dt><dd>" + when + "</dd><dt>學習級別</dt><dd>" +
    curriculum[learning.level].level + "</dd><dt>累計作答（練習與小測）</dt><dd>" + learning.answers +
    " 題</dd><dt>升級模測</dt><dd>已交卷 " + mocks.history.length + " 份" +
    (mocks.active ? "，另有 1 份進行中，沿用原截止時間" : "") +
    "</dd></dl><p>確認後會覆蓋這個瀏覽器目前的日語學習進度。</p>" +
    '<p role="alert"></p><div class="tools">' + button("close", "取消", "plain") +
    '<button class="cta" type="button" id="confirm-restore">確認覆蓋並還原</button></div>', "我的手帳");
  const confirm = dialog.querySelector("#confirm-restore");
  confirm.onclick = async () => {
    confirm.disabled = true;
    try {
      const restore = () => {
        if (!confirm.isConnected || !dialog.open) return;
        replaceProgress(data);
        try {
          for (const paper of ["A", "B"]) sessionStorage.removeItem(mixedDraftKey(paper));
          sessionStorage.setItem("nihongo-restore-notice", "1");
        } catch {}
        location.reload();
      };
      if (navigator.locks) await navigator.locks.request(mockStorageKey, () =>
        navigator.locks.request(storageKey + "-mixed", restore));
      else restore();
    } catch {
      confirm.disabled = false;
      dialog.querySelector('[role="alert"]').textContent = "還原失敗，請檢查瀏覽器的儲存空間後再試一次。";
    }
  };
}

window.addEventListener("pageshow", () => {
  try {
    if (sessionStorage.getItem("nihongo-restore-notice")) {
      sessionStorage.removeItem("nihongo-restore-notice");
      toast("已還原學習進度。");
    }
  } catch {}
});

function replaceProgress(data) {
  // Both localStorage writes are synchronous. If the second exceeds quota,
  // restore the first key before returning control to the page.
  const old = localStorage.getItem(storageKey);
  const learning = JSON.stringify(data.learning), mocks = JSON.stringify(data.mocks);
  localStorage.setItem(storageKey, learning);
  try {
    localStorage.setItem(mockStorageKey, mocks);
  } catch (error) {
    if (old === null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, old);
    throw error;
  }
}
