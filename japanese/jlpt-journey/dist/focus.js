"use strict";

const focusQuestions = new Map();
const focusSources = new Map();
const focusMockSources = new Map();
for (const topic of [...focusBank, ...mixedTopics]) {
  const prefix = topic.level + "-f" + topic.key + "-";
  focusQuestions.set(prefix + "s", { topic, question: topic.starter });
  topic.checks.forEach((question, i) =>
    focusQuestions.set(prefix + i, { topic, question }),
  );
  for (const id of [...topic.sources, prefix + "s"]) focusSources.set(id, topic);
  for (const id of topic.mockSources) focusMockSources.set(id, topic);
}
for (const { key, question, check } of mixedQuizB) {
  const prefix = "2-fmixed" + key + "-";
  const { topic } = focusQuestions.get(prefix + "s");
  focusQuestions.set(prefix + "b", { topic, question });
  focusQuestions.set(prefix + "r", { topic, question: check });
}

// Rebuild from dated evidence so past reports and pre-upgrade mistakes use
// the same rules as today's plan. Unanswered mock items provide no evidence.
function focusProgress(state, history, end) {
  const events = [];
  for (const [date, log] of Object.entries(state.activity)) {
    if (date > end) continue;
    for (const item of log) {
      if (typeof item.correct !== "boolean") continue;
      const topic = focusQuestions.get(item.id)?.topic || focusSources.get(item.id);
      if (topic && (!item.correct || ["focusCheck", "focusPractice", "mixedQuiz", "mixedQuizB"].includes(item.kind)))
        events.push({ ...item, date, topic });
    }
  }
  for (const paper of history) {
    const date = mockStudyDate(paper);
    if (date > end) continue;
    paper.answers.forEach((answer, i) => {
      const topic = focusMockSources.get([paper.level, paper.form, i].join("-"));
      if (topic && answer !== null && answer !== mockBank[paper.level][paper.form][i].answer)
        events.push({ date, time: paper.ended, topic, correct: false });
    });
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || (a.time || 0) - (b.time || 0));
  const progress = new Map();
  for (const e of events) {
    const row = progress.get(e.topic.key) || {
      topic: e.topic, due: null, streak: 0, events: [], used: new Set(),
    };
    row.events.push(e);
    if (e.kind === "focusCheck") {
      row.used.add(e.id);
      row.priority = false;
      row.streak = e.correct ? row.streak + 1 : 0;
      row.due = row.streak >= 2 ? null : shiftStudyDate(e.date, e.correct ? 7 : 3);
    } else if (e.kind === "mixedQuizB") {
      row.bMissed = !e.correct;
      row.priority = row.bMissed && row.events.some((a) => a.kind === "mixedQuiz" && !a.correct);
      row.streak = 0;
      row.due = e.correct ? null : row.priority
        ? shiftStudyDate(weekMonday(e.date), 7)
        : shiftStudyDate(e.date, 3);
    } else if (e.correct) {
      row.due = null;
    } else {
      row.streak = 0;
      const due = shiftStudyDate(e.date, 3);
      if (!row.due || row.due > due) row.due = due;
      if (e.kind === "focusPractice") row.due = due;
    }
    progress.set(e.topic.key, row);
  }
  return [...progress.values()].sort((a, b) =>
    Number(!!b.priority) - Number(!!a.priority) ||
    (a.due || "9999").localeCompare(b.due || "9999") ||
    a.topic.key.localeCompare(b.topic.key),
  );
}

function nextFocusTask(row, exposures, asOf, reservedId) {
  const prefix = row.topic.level + "-f" + row.topic.key + "-";
  const fresh = (id) => !row.used.has(id) && (!exposures?.[id] || exposures[id] > asOf || id === reservedId);
  if (row.bMissed && fresh(prefix + "r")) return { id: prefix + "r", kind: "focusCheck" };
  for (let i = 0; i < row.topic.checks.length; i++) {
    const id = prefix + i;
    if (fresh(id))
      return { id, kind: "focusCheck" };
  }
  return row.topic.mixed ? null : { id: prefix + "s", kind: "focusPractice" };
}
