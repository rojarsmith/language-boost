"use strict";

// Keep the fixed paper out of lessons and promotion exams. Stable usage keys
// also keep narrower mixed-paper results separate from older, broader topics.
const mixedTopics = mixedQuiz.map(({ key, title, question, checks }) => ({
  key: "mixed" + key, title, starter: question, checks, level: 2, mixed: true,
  sources: [], mockSources: [],
}));
const mixedPaperMinutes = 5;

function mixedResult(learner, paper = "A") {
  const kind = paper === "B" ? "mixedQuizB" : "mixedQuiz";
  for (const [date, log] of Object.entries(learner.activity)) {
    const entries = log.filter((e) => e.kind === kind);
    if (entries.length) return { date, entries };
  }
  return null;
}

function bUnlockTime(learner) {
  const first = mixedResult(learner);
  if (!first) return null;
  const submitted = first.entries[0].time;
  return (Number.isFinite(submitted) ? submitted : new Date(first.date + "T00:00:00").getTime()) + 7 * 86400000;
}

function gradeMixed(learner, choices, date, time, paper = "A") {
  const existing = mixedResult(learner, paper);
  if (existing) return existing;
  const isB = paper === "B";
  if (isB) {
    const unlock = bUnlockTime(learner);
    if (unlock === null || time < unlock) return null;
  }
  const items = isB ? mixedQuizB : mixedQuiz;
  if (choices.length !== items.length || !items.every(({ question }, i) =>
    Number.isInteger(choices[i]) && choices[i] >= 0 && choices[i] < question.options.length
  )) return null;
  const entries = items.map(({ key, question }, i) => ({
    id: "2-fmixed" + key + (isB ? "-b" : "-s"), kind: isB ? "mixedQuizB" : "mixedQuiz", choice: choices[i],
    correct: choices[i] === question.answer, time,
    // The entire six-question paper counts once toward the five-minute budget.
    minutes: i === 0 ? mixedPaperMinutes : 0,
  }));
  (learner.activity[date] ||= []).push(...entries);
  learner.answers += entries.length;
  if (!learner.days.includes(date)) learner.days.push(date);
  return { date, entries };
}

let mixedUnlockTimer;
function mixedUnlockNotice(unlock) {
  clearTimeout(mixedUnlockTimer);
  mixedUnlockTimer = setTimeout(() => {
    if (page() === "today" || (page() === "route" && viewLevel === 2)) render();
  }, Math.min(Math.max(0, unlock - Date.now()), 2147483647));
  const opens = new Date(unlock).toLocaleString("zh-TW", { dateStyle: "short", timeStyle: "medium", hour12: false });
  return "N3 混合辨析 B 卷於 " + opens + " 開放";
}
function mixedControls() {
  const unlock = bUnlockTime(state);
  const a = button("mixed", mixedResult(state) ? "查看 A 卷結果" : "混合辨析 A 卷 · 6 題／約 5 分鐘", "plain");
  clearTimeout(mixedUnlockTimer);
  if (unlock === null) return a + '<span class="caption">B 卷於 A 卷交卷滿 7 天後開放</span>';
  if (mixedResult(state, "B")) return a + button("mixed-b", "查看 B 卷結果", "plain");
  const delay = unlock - Date.now();
  if (delay <= 0) return a + button("mixed-b", "混合辨析 B 卷 · 6 題／約 5 分鐘", "plain");
  return a + '<span class="caption">' + mixedUnlockNotice(unlock) + "</span>";
}

function showMixed(paper = "A") {
  session = null;
  const result = mixedResult(state, paper);
  const isB = paper === "B";
  const title = "N3 混合辨析小測 " + paper + " 卷";
  if (isB && !result) {
    const unlock = bUnlockTime(state);
    if (unlock === null || Date.now() < unlock) {
      render();
      return;
    }
  }
  if (result) {
    const rows = result.entries.map((entry, i) => {
      const { topic, question } = focusQuestions.get(entry.id);
      return "<details><summary>第 " + (i + 1) + " 題 · " +
        (entry.correct ? "答對" : "答錯") + " · " + mockEscape(topic.title) +
        "</summary><p>" + mockEscape(question.prompt) + "</p><p>你的答案：" +
        mockEscape(question.options[entry.choice]) + "</p>" +
        (entry.correct ? "" : "<p>正解：" + mockEscape(question.options[question.answer]) + "</p>") +
        "<p>" + mockEscape(question.why) + "</p></details>";
    });
    const hits = result.entries.filter((e) => e.correct).length;
    const schedule = hits === result.entries.length ? "全數答對，本卷無需加練。" : isB ?
      "兩卷都答錯的用法從 " + shiftStudyDate(weekMonday(result.date), 7) + "（週一）起優先加練。只在 B 卷答錯的用法從 " + shiftStudyDate(result.date, 3) + " 起安排新題。" :
      "答錯用法從 " + shiftStudyDate(result.date, 3) + " 起依每日時間安排新題。";
    show("答對 " + hits + " / " + result.entries.length + " 題",
      "<p>" + result.date + " 交卷。" + schedule + "</p>" + rows.join("") +
      '<div class="tools"><a class="plain" href="#weekly">查看每週回顧</a></div>', title);
    return;
  }
  let draft = {};
  try { draft = JSON.parse(sessionStorage.getItem(mixedDraftKey(paper))) || {}; } catch {}
  const fields = (isB ? mixedQuizB : mixedQuiz).map(({ question }, i) => {
    const options = question.options.map((text, k) =>
      '<label class="option"><input type="radio" required name="q' + i + '" value="' + k +
      '"' + (draft["q" + i] === String(k) ? " checked" : "") + "><span>" +
      mockEscape(text) + "</span></label>",
    );
    return "<fieldset><legend>第 " + (i + 1) + " 題　" + mockEscape(question.prompt) +
      "</legend>" + options.join("") + "</fieldset>";
  });
  show(title,
    "<p>共 6 題，約 5 分鐘，每題必答。交卷前可修改答案。每卷只計分一次，交卷後可隨時回看考點與解析。</p>" +
    '<form id="mixed-paper" data-paper="' + paper + '" aria-labelledby="dialog-title">' + fields.join("") +
    '<button type="submit" class="cta">交卷並查看結果</button></form>', "文法練習");
}

function mixedDraftKey(paper) {
  return paper === "B" ? "nihongo-n3-mixed-b-draft-v1" : "nihongo-n3-mixed-draft-v1";
}
function saveMixedDraft(form) {
  try { sessionStorage.setItem(mixedDraftKey(form.dataset.paper), JSON.stringify(Object.fromEntries(new FormData(form)))); } catch {}
}

async function submitMixed(form) {
  const data = new FormData(form);
  const paper = form.dataset.paper;
  const choices = (paper === "B" ? mixedQuizB : mixedQuiz).map((_, i) => data.has("q" + i) ? Number(data.get("q" + i)) : null);
  const submit = () => {
    // Re-read inside the lock: two open tabs still credit this fixed paper once.
    let latest = state;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) latest = { ...defaults(), ...JSON.parse(raw) };
    } catch {}
    if (!gradeMixed(latest, choices, day(), Date.now(), paper)) return;
    state = latest;
    save();
    try { sessionStorage.removeItem(mixedDraftKey(paper)); } catch {}
    render();
    if (dialog.open && form.isConnected) showMixed(paper);
  };
  if (navigator.locks) await navigator.locks.request(storageKey + "-mixed", submit);
  else submit();
}
