"use strict";

// Keep the fixed paper out of lessons and promotion exams. Stable usage keys
// also keep narrower mixed-paper results separate from older, broader topics.
const mixedTopics = mixedQuiz.map(({ key, title, question, checks }) => ({
  key: "mixed" + key, title, starter: question, checks, level: 2, mixed: true,
  sources: [], mockSources: [],
}));

function mixedResult(learner) {
  for (const [date, log] of Object.entries(learner.activity)) {
    const entries = log.filter((e) => e.kind === "mixedQuiz");
    if (entries.length) return { date, entries };
  }
  return null;
}

function gradeMixed(learner, choices, date, time) {
  const existing = mixedResult(learner);
  if (existing) return existing;
  if (choices.length !== mixedTopics.length || !mixedTopics.every((t, i) =>
    Number.isInteger(choices[i]) && choices[i] >= 0 && choices[i] < t.starter.options.length
  )) return null;
  const entries = mixedTopics.map((topic, i) => ({
    id: "2-f" + topic.key + "-s", kind: "mixedQuiz", choice: choices[i],
    correct: choices[i] === topic.starter.answer, time,
    // The entire six-question paper counts once toward the five-minute budget.
    minutes: i === 0 ? 5 : 0,
  }));
  (learner.activity[date] ||= []).push(...entries);
  learner.answers += entries.length;
  if (!learner.days.includes(date)) learner.days.push(date);
  return { date, entries };
}

function showMixed() {
  session = null;
  const result = mixedResult(state);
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
    const schedule = hits === result.entries.length ? "全數答對，本卷無需加練。" :
      "答錯用法從 " + shiftStudyDate(result.date, 3) + " 起依每日時間安排新題。";
    show("答對 " + hits + " / " + result.entries.length + " 題",
      "<p>" + result.date + " 交卷。" + schedule + "</p>" + rows.join("") +
      '<div class="tools"><a class="plain" href="#weekly">查看每週回顧</a></div>', "N3 混合辨析小測");
    return;
  }
  let draft = {};
  try { draft = JSON.parse(sessionStorage.getItem(mixedDraftKey)) || {}; } catch {}
  const fields = mixedQuiz.map(({ question }, i) => {
    const options = question.options.map((text, k) =>
      '<label class="option"><input type="radio" required name="q' + i + '" value="' + k +
      '"' + (draft["q" + i] === String(k) ? " checked" : "") + "><span>" +
      mockEscape(text) + "</span></label>",
    );
    return "<fieldset><legend>第 " + (i + 1) + " 題　" + mockEscape(question.prompt) +
      "</legend>" + options.join("") + "</fieldset>";
  });
  show("N3 混合辨析小測",
    "<p>共 6 題，約 5 分鐘。交卷前可修改答案。這份小測只計分一次，交卷後可隨時回看考點與解析。</p>" +
    '<form id="mixed-paper" aria-labelledby="dialog-title">' + fields.join("") +
    '<button type="submit" class="cta">交卷並查看結果</button></form>', "文法練習");
}

const mixedDraftKey = "nihongo-n3-mixed-draft-v1";
function saveMixedDraft(form) {
  try { sessionStorage.setItem(mixedDraftKey, JSON.stringify(Object.fromEntries(new FormData(form)))); } catch {}
}

async function submitMixed(form) {
  const data = new FormData(form);
  const choices = mixedQuiz.map((_, i) => data.has("q" + i) ? Number(data.get("q" + i)) : null);
  const submit = () => {
    // Re-read inside the lock: two open tabs still credit this fixed paper once.
    let latest = state;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) latest = { ...defaults(), ...JSON.parse(raw) };
    } catch {}
    if (!gradeMixed(latest, choices, day(), Date.now())) return;
    state = latest;
    save();
    try { sessionStorage.removeItem(mixedDraftKey); } catch {}
    render();
    if (dialog.open && form.isConnected) showMixed();
  };
  if (navigator.locks) await navigator.locks.request(storageKey + "-mixed", submit);
  else submit();
}
