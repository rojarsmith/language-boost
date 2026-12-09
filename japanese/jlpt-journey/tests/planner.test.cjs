const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const root = path.resolve(__dirname, "../dist");
const files = [
  "curriculum.js",
  ...[5, 4, 3, 2, 1].map((n) => "extra-n" + n + ".js"),
  "focus-bank.js",
  "mixed-bank.js",
  "mixed-bank-b.js",
  "mixed.js",
  "focus.js",
  "planner.js",
  "weekly.js",
  "mock-model.js",
  ...[5, 4, 3, 2, 1].map((n) => "mock-n" + n + ".js"),
];
const context = vm.createContext({});
for (const file of files)
  vm.runInContext(readFileSync(path.join(root, file), "utf8"), context, {
    filename: file,
  });
const { course, plan, completed, mocks, begin, finish, apply } =
  vm.runInContext(
    "({course:curriculum, plan:dailyPlan, completed:lessonComplete, mocks:mockBank, begin:startMock, finish:finishMock, apply:applyMockResult})",
    context,
  );
const today = "2026-11-25";
const { summary, monday } = vm.runInContext(
  "({summary:weeklySummary,monday:weekMonday})",
  context,
);
const fresh = () => ({
  level: 0,
  minutes: 25,
  best: {},
  learned: {},
  activity: {},
  review: {},
});
const { focusBank, focusProgress, nextFocusTask } = vm.runInContext(
  "({focusBank, focusProgress, nextFocusTask})", context,
);
const { mixedQuiz, mixedQuizB, gradeMixed, mixedResult, bUnlockTime } =
  vm.runInContext("({mixedQuiz, mixedQuizB, gradeMixed, mixedResult, bUnlockTime})", context);
test("weekly comparisons use both submitted choices and keep remedial questions out of the report", () => {
  const state = { ...fresh(), days: [], answers: 0 };
  const ui = vm.createContext({
    state, mockBook: { history: [] }, document: { addEventListener() {} },
    focusProgress, nextFocusTask, mixedQuizB, mockEscape: String,
  });
  vm.runInContext(readFileSync(path.join(root, "weekly-ui.js"), "utf8"), ui);
  const start = Date.parse("2026-12-04T14:30:00+08:00");
  const wrong = (q, offset) => (q.answer + offset) % q.options.length;
  gradeMixed(state, mixedQuiz.map((t) => wrong(t.question, 1)), "2026-12-04", start);
  gradeMixed(state, mixedQuizB.map((t) => wrong(t.question, 2)), "2026-12-11", start + 7 * 86400000, "B");
  const prior = ui.weeklyFocus("2026-11-30", "2026-12-06", "2026-12-07");
  assert.ok(!prior.includes("對照兩次作答"));
  const snapshot = JSON.stringify(state);
  const report = ui.weeklyFocus("2026-12-07", "2026-12-13", "2026-12-14");
  const comparisons = report.match(/<details class="mistake-comparison">[\s\S]*?<\/details>/g);
  assert.equal(comparisons.length, 6);
  for (const a of mixedQuiz) {
    const b = mixedQuizB.find((t) => t.key === a.key);
    const comparison = comparisons.find((html) => html.includes(a.question.prompt));
    for (const [q, offset] of [[a.question, 1], [b.question, 2]]) {
      assert.ok(comparison.includes(q.prompt) && comparison.includes(q.options[wrong(q, offset)]));
      assert.ok(comparison.includes(q.options[q.answer]));
    }
    assert.equal(b.contrast.readings.length, 2);
    for (const [form, note] of b.contrast.readings) {
      assert.ok(comparison.includes(b.contrast.before + "<strong>" + form + "</strong>" + b.contrast.after));
      assert.ok(comparison.includes(note));
    }
    for (const q of [...a.checks, b.check]) assert.ok(!report.includes(q.prompt) && !report.includes(q.why));
  }
  assert.equal(JSON.stringify(state), snapshot);
});
test("the six mixed quiz questions and their transfer items are exclusive to this paper", () => {
  const otherQuestions = [
    ...course.flatMap((level) => [...level.diagnostic, ...level.lessons.flatMap((u) => u.questions)]),
    ...mocks.flat(2),
    ...focusBank.flatMap((t) => [t.starter, ...t.checks]),
  ];
  const prompts = new Set(otherQuestions.map((q) => q.prompt.trim()));
  assert.deepEqual(new Set(mixedQuiz.map((t) => t.key)), new Set([
    "opportunity", "process", "interval", "selfdecision", "arrangement", "habit",
  ]));
  assert.equal(mixedQuiz.length, 6);
  for (const topic of mixedQuiz) {
    assert.equal(topic.checks.length, 3);
    for (const q of [topic.question, ...topic.checks]) {
      assert.ok(!prompts.has(q.prompt.trim()), q.prompt);
      prompts.add(q.prompt.trim());
      assert.ok(new Set(q.options).size === 4 && q.options[q.answer] && q.why);
    }
  }
  assert.equal(mixedQuizB.length, 6);
  assert.deepEqual(new Set(mixedQuizB.map((t) => t.key)), new Set(mixedQuiz.map((t) => t.key)));
  for (const { question, check } of mixedQuizB) {
    for (const q of [question, check]) {
      assert.ok(!prompts.has(q.prompt.trim()), q.prompt);
      prompts.add(q.prompt.trim());
      assert.ok(new Set(q.options).size === 4 && q.options[q.answer] && q.why);
    }
  }
});
test("paper B unlocks exactly 168 hours after a legacy A submission and credits each form once", () => {
  const s = { ...fresh(), days: [], answers: 0 };
  const time = Date.parse("2026-12-04T20:15:00+08:00");
  const answers = mixedQuizB.map((t) => t.question.answer);
  const opens = time + 7 * 86400000;
  assert.equal(gradeMixed(s, answers, "2026-12-11", opens, "B"), null);
  gradeMixed(s, mixedQuiz.map((t) => t.question.answer), "2026-12-04", time);
  const stored = JSON.parse(JSON.stringify(s));
  assert.equal(bUnlockTime(stored), opens);
  assert.equal(gradeMixed(stored, answers, "2026-12-11", opens - 1, "B"), null);
  assert.equal(gradeMixed(stored, answers.slice(1), "2026-12-11", opens, "B"), null);
  const b = gradeMixed(stored, answers, "2026-12-11", opens, "B");
  assert.ok(b.entries.every((e) => e.correct && e.id.endsWith("-b")));
  assert.deepEqual(gradeMixed(stored, answers.map(() => 0), "2026-12-12", opens + 86400000, "B"), b);
  assert.equal(stored.answers, 12);
  assert.equal(mixedResult(stored).date, "2026-12-04");
  const w = summary(course, stored.activity, [], "2026-12-11");
  assert.equal(w.minutes, 5);
  assert.equal(w.papers.length, 0);
  assert.equal(stored.level, 0);
});
test("today reserves five minutes for pending B across weeks and replaces the reservation with one grade", () => {
  const s = { ...fresh(), days: [], answers: 0, minutes: 9 };
  const start = Date.parse("2026-12-04T14:30:00+08:00");
  const unlock = start + 7 * 86400000;
  const schedule = (date, now) => plan(course, s, date, [], undefined, now);
  const hasPaper = (p) => p.tasks.some((t) => t.kind === "mixedPaperB");
  assert.equal(hasPaper(schedule("2026-12-04", start)), false);
  gradeMixed(s, mixedQuiz.map((t) => t.question.answer), "2026-12-04", start);
  const locked = schedule("2026-12-11", unlock - 1);
  assert.equal(locked.lockedBUntil, unlock);
  assert.equal(hasPaper(locked), false);
  s.activity["2026-12-11"] = [{ id: "0-0-0", kind: "new", minutes: 5, correct: true }];
  const short = schedule("2026-12-11", unlock);
  assert.ok(short.deferB && !hasPaper(short));
  s.minutes = 10;
  assert.deepEqual(Array.from(schedule("2026-12-11", unlock).tasks, t => t.id), ["mixed-b"]);
  const later = "2026-12-21", now = Date.parse(later + "T09:00:00+08:00");
  const p = schedule(later, now);
  assert.equal(p.tasks[0].id, "mixed-b");
  assert.equal(p.spent, 0);
  assert.ok(p.tasks.reduce((n, t) => n + t.minutes, 0) <= s.minutes);
  assert.equal(s.activity[later], undefined);
  const choices = mixedQuizB.map((t) => t.question.answer);
  gradeMixed(s, choices, later, now, "B");
  gradeMixed(s, choices, later, now + 1, "B");
  const done = schedule(later, now + 1);
  assert.equal(done.spent, 5);
  assert.equal(done.log.length, 6);
  assert.ok(!hasPaper(done) && !done.deferB && done.lockedBUntil === null);
  assert.ok(done.tasks.length && done.tasks.every((t) => t.kind === "new"));
  assert.equal(summary(course, s.activity, [], later).minutes, 5);
});
test("a double miss wins the next Monday's limited slot and has a fresh reserved scenario", () => {
  const s = { ...fresh(), days: [], answers: 0, minutes: 5, focusSeen: {} };
  const time = Date.parse("2026-12-04T11:00:00+08:00");
  const responses = (paper, misses) => paper.map(({ key, question: q }) =>
    misses.includes(key) ? (q.answer + 1) % 4 : q.answer);
  gradeMixed(s, responses(mixedQuiz, ["process", "opportunity"]), "2026-12-04", time);
  const prefix = "2-fmixedprocess-";
  for (let i = 0; i < 3; i++) s.focusSeen[prefix + i] = "2026-12-07";
  s.activity["2026-12-07"] = [{ id: prefix + "2", kind: "focusCheck", correct: true, minutes: 2 }];
  gradeMixed(s, responses(mixedQuizB, ["process", "arrangement"]), "2026-12-11", time + 7 * 86400000, "B");
  // This older N5 error and the B-only error also compete for the one available slot.
  s.activity["2026-12-08"] = [{ id: focusBank[0].sources[0], correct: false, minutes: 2 }];
  const before = focusProgress(s, [], "2026-12-10").find((r) => r.topic.key === "mixedprocess");
  assert.equal(before.bMissed, undefined);
  assert.ok(!plan(course, s, "2026-12-13").tasks.some((t) => t.id.startsWith(prefix)));
  const monday = plan(course, s, "2026-12-14").tasks;
  assert.equal(monday[0].id, prefix + "r");
  assert.ok(monday.reduce((n,t) => n + t.minutes, 0) <= 5);
  const rows = focusProgress(s, [], "2026-12-14");
  assert.equal(rows.find((r) => r.topic.key === "mixedarrangement").priority, false);
  assert.equal(rows.find((r) => r.topic.key === "mixedopportunity").due, null);
  s.activity["2026-12-14"] = [{ ...monday[0], correct: true }];
  assert.equal(focusProgress(s, [], "2026-12-14").find((r) => r.topic.key === "mixedprocess").priority, false);
  assert.ok(!plan(course, s, "2026-12-15").tasks.some((t) => t.id === prefix + "r"));
});
test("grading is all-or-nothing and only a missed usage gets a new question three days later", () => {
  const answers = mixedQuiz.map((t) => t.question.answer);
  for (let missed = -1; missed < answers.length; missed++) {
    const s = { ...fresh(), days: [], answers: 0 };
    const choices = answers.slice();
    if (missed >= 0) choices[missed] = (choices[missed] + 1) % 4;
    assert.equal(gradeMixed(s, choices.slice(1), today, 1), null);
    assert.equal(gradeMixed(s, [null, ...choices.slice(1)], today, 1), null);
    assert.deepEqual(s.activity, {});
    const result = gradeMixed(s, choices, today, 1);
    gradeMixed(s, answers, "2026-11-26", 2);
    assert.equal(s.answers, 6);
    assert.deepEqual(s.days, [today]);
    assert.equal(result.entries.filter((e) => e.correct).length, missed >= 0 ? 5 : 6);
    assert.equal(summary(course, s.activity, [], today).minutes, 5);
    assert.equal(s.level, 0);
    const tasks = (date) => plan(course, s, date).tasks.filter((t) => t.id.includes("-fmixed"));
    assert.equal(tasks("2026-11-27").length, 0);
    const due = tasks("2026-11-28");
    assert.equal(due.length, missed >= 0 ? 1 : 0);
    if (missed < 0) continue;
    const prefix = "2-fmixed" + mixedQuiz[missed].key + "-";
    assert.equal(due[0].id, prefix + "0");
    assert.equal(due[0].kind, "focusCheck");
    s.focusSeen = Object.fromEntries(mixedQuiz[missed].checks.map((_, i) => [prefix + i, "2026-11-28"]));
    assert.equal(tasks("2026-11-29").length, 0);
  }
});
test("focus practice uses independent questions with mapped sources and held-out mock forms", () => {
  const prompts = new Set([
    ...course.flatMap((l) => [...l.diagnostic, ...l.lessons.flatMap((u) => u.questions)]),
    ...mocks.flat(2),
  ].map((q) => q.prompt.trim()));
  for (const level of [0, 1]) {
    const topics = focusBank.filter((t) => t.level === level);
    assert.ok(topics.some((t) => t.family === "助詞") && topics.some((t) => t.family === "動詞變化"));
  }
  for (const topic of focusBank) {
    assert.ok(topic.examples.length >= 2 && topic.checks.length >= 4);
    for (const q of [topic.starter, ...topic.checks]) {
      assert.ok(!prompts.has(q.prompt.trim()), q.prompt);
      prompts.add(q.prompt.trim());
      assert.ok(new Set(q.options).size === 4 && q.options[q.answer] && q.why);
    }
    for (const id of topic.sources) {
      const [i, j, k] = id.split("-");
      assert.ok(j === "d" ? course[i].diagnostic[k] : course[i].lessons[j].questions[k]);
    }
    for (const id of topic.mockSources) {
      const [i, j, k] = id.split("-");
      assert.ok(mocks[i][j][k]);
    }
  }
});
test("N3 decision grammar schedules independent scenarios from both entry points", () => {
  const s = fresh();
  s.level = 2;
  const topic = focusBank.find((t) => t.key === "decision");
  assert.equal(topic.level, s.level);
  assert.equal(topic.mockSources.length, 0);
  for (const id of ["2-1-2", "2-fdecision-s"]) {
    s.activity = { "2026-11-27": [{ id, kind: id.endsWith("-s") ? "focusStarter" : "new", correct: false, minutes: 2 }] };
    assert.equal(focusProgress(s, [], "2026-11-27")[0].topic, topic);
    assert.ok(!plan(course, s, "2026-11-29").tasks.some((t) => t.kind === "focusCheck"));
    const first = plan(course, s, "2026-11-30").tasks[0];
    assert.equal(first.kind, "focusCheck");
    assert.equal(first.id, "2-fdecision-0");
    s.activity["2026-11-30"] = [{ ...first, correct: true }];
    const row = focusProgress(s, [], "2026-12-06")[0];
    assert.equal(row.streak, 1);
    assert.equal(row.due, "2026-12-07");
    assert.equal(plan(course, s, row.due).tasks[0].id, "2-fdecision-1");
  }
});
test("N3 habit and ability checks keep their own dates and results beside decision grammar", () => {
  const s = fresh();
  s.level = 2;
  for (const id of ["2-1-0", "2-9-3", "2-fhabit-s"]) {
    s.activity = { "2026-11-27": [
      { id, kind: id.endsWith("-s") ? "focusStarter" : "new", correct: false, minutes: 2 },
      { id: "2-1-2", kind: "new", correct: false, minutes: 2 },
    ] };
    const checks = (date) => plan(course, s, date).tasks.filter((t) => t.kind === "focusCheck");
    assert.equal(checks("2026-11-29").length, 0);
    const due = checks("2026-11-30");
    assert.deepEqual(Array.from(due, (t) => t.id).sort(), ["2-fdecision-0", "2-fhabit-0"]);
    s.activity["2026-11-30"] = due.map((t) => ({ ...t, correct: t.id === "2-fhabit-0" }));
    const rows = focusProgress(s, [], "2026-12-06");
    assert.deepEqual(Array.from(rows, (r) => [r.topic.key, r.streak, r.due]), [
      ["decision", 0, "2026-12-03"], ["habit", 1, "2026-12-07"],
    ]);
    assert.equal(checks("2026-12-07").find((t) => t.id.startsWith("2-fhabit-")).id, "2-fhabit-1");
  }
});
test("N3 opportunity and time-window mistakes trigger their own unseen checks", () => {
  const s = fresh();
  s.level = 2;
  for (const id of ["2-5-1", "2-fopportunity-s"]) {
    s.activity = { "2026-12-04": [
      { id, kind: id === "2-5-1" ? "new" : "focusStarter", correct: false, minutes: 2 },
      { id: "2-1-0", kind: "new", correct: false, minutes: 2 },
    ] };
    const checks = (date) => plan(course, s, date).tasks.filter((t) => t.kind === "focusCheck");
    assert.equal(checks("2026-12-06").length, 0);
    const due = checks("2026-12-07");
    assert.deepEqual(Array.from(due, (t) => t.id).sort(), ["2-fhabit-0", "2-fopportunity-0"]);
    s.activity["2026-12-07"] = due.map((t) => ({ ...t, correct: t.id === "2-fopportunity-0" }));
    const rows = focusProgress(s, [], "2026-12-13");
    assert.deepEqual(Array.from(rows, (r) => [r.topic.key, r.streak, r.due]), [
      ["habit", 0, "2026-12-10"], ["opportunity", 1, "2026-12-14"],
    ]);
    assert.ok(checks("2026-12-14").some((t) => t.id === "2-fopportunity-1"));
  }
});
test("uchi ni tracks an emerging result separately from the existing opportunity history", () => {
  const s = fresh();
  s.level = 2;
  const miss = { kind: "new", correct: false, minutes: 2 };
  s.activity["2026-11-26"] = [{ ...miss, id: "2-5-1" }];
  assert.deepEqual(Array.from(focusProgress(s, [], "2026-11-26"), (r) => r.topic.key), ["opportunity"]);
  s.activity["2026-11-26"].push({ ...miss, kind: "focusStarter", id: "2-fprocess-s" });
  const checks = (date) => plan(course, s, date).tasks.filter((t) => t.kind === "focusCheck");
  assert.equal(checks("2026-11-28").length, 0);
  const due = checks("2026-11-29");
  assert.deepEqual(Array.from(due, (t) => t.id).sort(), ["2-fopportunity-0", "2-fprocess-0"]);
  s.activity["2026-11-29"] = due.map((t) => ({ ...t, correct: t.id === "2-fprocess-0" }));
  const rows = focusProgress(s, [], "2026-11-29");
  assert.deepEqual(Array.from(rows, (r) => [r.topic.key, r.streak, r.due]), [
    ["opportunity", 0, "2026-12-02"], ["process", 1, "2026-12-06"],
  ]);
  assert.deepEqual(Array.from(checks("2026-12-02"), (t) => t.id), ["2-fopportunity-1"]);
  assert.ok(checks("2026-12-06").some((t) => t.id === "2-fprocess-1"));
});
test("focus checks respect dates, exposed items, weekly boundaries, time budget and two separate passes", () => {
  const s = fresh();
  s.minutes = 5;
  s.activity["2026-11-27"] = [{ id: "0-1-0", kind: "new", correct: false, minutes: 2 }];
  const tasks = (date) => plan(course, s, date).tasks;
  assert.ok(!tasks("2026-11-29").some((t) => t.kind === "focusCheck"));
  const first = tasks("2026-11-30")[0];
  assert.equal(first.kind, "focusCheck");
  s.focusSeen = { [first.id]: "2026-11-30" };
  const second = tasks("2026-11-30")[0];
  assert.notEqual(second.id, first.id);
  assert.equal(plan(course, s, "2026-11-30", [], first.id).tasks[0].id, first.id);
  s.activity["2026-11-30"] = [{ ...second, correct: true }];
  assert.ok(!tasks("2026-12-06").some((t) => t.kind === "focusCheck"));
  const third = tasks("2026-12-07")[0];
  assert.equal(third.kind, "focusCheck");
  assert.notEqual(third.id, second.id);
  s.activity["2026-12-07"] = [{ ...third, correct: true }];
  assert.equal(focusProgress(s, [], "2026-12-07")[0].due, null);
  assert.equal(focusProgress(s, [], "2026-11-29")[0].streak, 0);
  assert.equal(focusProgress(s, [], "2026-12-06")[0].streak, 1);
  const week = summary(course, s.activity, [], "2026-12-01");
  assert.equal(week.practice, 1);
  assert.equal(week.minutes, 2);
  assert.equal(week.rows[1].reviews + week.rows[1].mockTotal, 0);
  s.activity["2026-12-07"][0].correct = false;
  assert.equal(focusProgress(s, [], "2026-12-07")[0].due, "2026-12-10");
  s.activity["2026-12-10"] = [{id: "0-1-1", minutes: 4, correct: true, kind: "new"}];
  assert.ok(!tasks("2026-12-10").some((t) => t.kind === "focusCheck"));
  const row = focusProgress(s, [], "2026-12-11")[0];
  row.topic.checks.forEach((_, i) => { s.focusSeen["0-fplace-" + i] = "2026-12-11"; });
  assert.equal(nextFocusTask(row, s.focusSeen, "2026-12-11").kind, "focusPractice");
});
test("only submitted attempted mock mistakes seed a topic and topic checks never consume a mock form", () => {
  const topic = focusBank.find((t) => t.level === 1 && t.mockSources.length);
  const [i, f, n] = topic.mockSources[0].split("-").map(Number);
  const paper = {level: i, form: f, ended: new Date(2026, 10, 27, 12).valueOf(),
    answers: Array(12).fill(null), points: [0, 0, 0, 0]};
  const s = fresh();
  assert.equal(focusProgress(s, [paper], "2026-11-30").length, 0);
  paper.answers[n] = (mocks[i][f][n].answer + 1) % 4;
  assert.equal(focusProgress(s, [paper], "2026-11-30")[0].topic.key, topic.key);
  assert.ok(!plan(course, s, "2026-11-30", [paper]).tasks.some((t) => t.kind === "focusCheck"));
  s.level = 1;
  const snapshot = JSON.stringify(paper);
  assert.equal(plan(course, s, "2026-11-30", [paper]).tasks[0].kind, "focusCheck");
  assert.equal(JSON.stringify(paper), snapshot);
});
test("calendar weeks separate delayed review outcomes, legacy workload and first-seen exam results", () => {
  assert.equal(monday("2027-01-01"), "2026-12-28");
  const s = fresh();
  const review = { id: "0-3-1", kind: "review", minutes: 2 };
  s.activity["2026-11-22"] = [review];
  s.activity["2026-11-23"] = [
    review,
    { ...review, correct: false, previousDay: "2026-11-22" },
    { ...review, correct: true, previousDay: "2026-11-23" },
  ];
  s.activity["2026-11-29"] = [
    { ...review, correct: true, previousDay: "2026-11-23" },
  ];
  s.activity["2026-11-30"] = [review];
  const paper = {
    ended: new Date(2026, 10, 29, 23, 59).valueOf(),
    points: [3, 3, 3, 1],
    answers: [...Array(10).fill(0), null, null],
  };
  const w = summary(
    course,
    s.activity,
    [paper, { ...paper, ended: new Date(2026, 10, 30, 0, 0).valueOf() }],
    "2026-11-25",
  );
  assert.equal(w.practice, 4);
  assert.equal(w.days, 2);
  assert.equal(w.minutes, 8);
  assert.equal(w.papers.length, 1);
  const r = w.rows[3];
  assert.deepEqual(
    [
      r.reviews,
      r.scored,
      r.correct,
      r.delayed,
      r.delayedCorrect,
      r.mockCorrect,
      r.mockTotal,
      r.blanks,
    ],
    [4, 3, 2, 2, 1, 1, 3, 2],
  );
  assert.ok(w.targets[3].fresh && w.targets[3].review);
});
test("weekly evidence changes next week's real plan and then expires, within the same time budget", () => {
  const s = fresh();
  s.minutes = 10;
  const paper = {
    ended: new Date(2026, 10, 27, 10).valueOf(),
    points: [3, 3, 3, 1],
    answers: Array(12).fill(0),
  };
  const review = {
    id: "0-5-0",
    kind: "review",
    minutes: 1,
    correct: false,
    previousDay: "2026-11-24",
  };
  s.activity[today] = [review, { ...review, id: "0-5-1" }];
  for (const j of [0, 1, 4, 5])
    for (let k = 0; k < 3; k++)
      s.review[`0-${j}-${k}`] = { due: "2026-11-25", step: 0 };
  let p = plan(course, s, "2026-11-30", [paper]);
  assert.deepEqual(
    Array.from(p.tasks.slice(0, 6), (t) => Number(t.id.split("-")[1]) % 4),
    Array(6).fill(1),
  );
  assert.equal(p.tasks[6].kind, "new");
  assert.equal(Number(p.tasks[6].id.split("-")[1]) % 4, 3);
  assert.ok(p.tasks.reduce((n, t) => n + t.minutes, 0) <= 10);
  for (const date of ["2026-11-29", "2026-12-07"])
    assert.ok(
      plan(course, s, date, [paper]).weeklyTargets.every(
        (t) => !t.review && !t.fresh,
      ),
    );
});
test("a newer completed paper supersedes an earlier weak result; blanks and unknown history stay explicit", () => {
  const p = {
    ended: new Date(2026, 10, 24, 10).valueOf(),
    points: [1, 2, 2, 3],
    answers: Array(12).fill(0),
  };
  const better = {
    ...p,
    ended: p.ended + 10000,
    points: [3, 2, 2, 0],
    answers: [...Array(9).fill(0), null, null, null],
  };
  const empty = {
    ...p,
    ended: better.ended + 10000,
    points: [0, 0, 0, 0],
    answers: Array(12).fill(null),
  };
  const w = summary(
    course,
    { [today]: [{ id: "0-0-0", kind: "review", minutes: 1 }] },
    [p, better, empty],
    today,
  );
  assert.equal(w.rows[0].mockTotal, 9);
  assert.equal(w.rows[0].mockCorrect, 4);
  assert.equal(w.rows[0].scored, 0);
  assert.ok(w.targets.every((t) => !t.fresh && !t.review));
});
test("all five levels have original IDs, four skill strands, valid questions and matching audio", () => {
  assert.equal(course.length, 5);
  const prompts = new Set();
  course.forEach((level, i) => {
    assert.equal(level.lessons.length, 12);
    level.lessons.forEach((lesson, j) => {
      assert.ok(
        lesson.title && lesson.tip && lesson.example && lesson.translation,
      );
      assert.equal(lesson.questions.length, j < 4 ? 3 : 4);
      lesson.questions.forEach((q, k) => {
        assert.ok(q.why && q.prompt && !prompts.has(q.prompt), q.prompt);
        prompts.add(q.prompt);
        assert.equal(new Set(q.options).size, 4);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4);
        if (j % 4 === 3) {
          assert.ok(q.audio);
          assert.ok(
            existsSync(path.join(root, "audio", [i, j, k].join("-") + ".mp3")),
          );
        }
      });
    });
  });
  assert.equal(prompts.size, 220);
});
test("remaining budget, studied IDs and level boundaries are respected at all input budgets", () => {
  for (let i = 0; i < 5; i++) {
    for (let minutes = 5; minutes <= 180; minutes++) {
      const s = fresh();
      s.level = i;
      s.minutes = minutes;
      s.activity[today] = [{ id: i + "-0-0", kind: "new", minutes: 2 }];
      const p = plan(course, s, today);
      assert.ok(
        p.spent + p.tasks.reduce((n, t) => n + t.minutes, 0) <= minutes,
      );
      assert.equal(new Set(p.tasks.map((t) => t.id)).size, p.tasks.length);
      assert.ok(
        p.tasks.every((t) => t.id.startsWith(i + "-") && t.id !== i + "-0-0"),
      );
    }
  }
});
test("overdue mistakes and weak skills are prioritized without crowding out new material", () => {
  const s = fresh();
  s.minutes = 10;
  for (const j of [1, 5, 9])
    for (let k = 0; k < 3; k++)
      s.review["0-" + j + "-" + k] = { due: today, step: 0, misses: 1 };
  s.review["0-1-2"].due = "2026-11-20";
  s.review["0-1-0"].misses = 4;
  s.review["0-2-0"] = { due: "2026-11-30", step: 1 };
  let p = plan(course, s, today);
  assert.equal(p.tasks[0].id, "0-1-2");
  assert.equal(p.tasks[1].id, "0-1-0");
  assert.equal(p.tasks.find((t) => t.kind === "new").id.split("-")[1] % 4, 1);
  assert.ok(p.tasks.some((t) => t.kind === "new") && p.deferred > 0);
  assert.ok(!p.tasks.some((t) => t.id === "0-2-0"));
  s.activity[today] = [p.tasks[0]];
  p = plan(course, s, today);
  assert.ok(!p.tasks.some((t) => t.id === "0-1-2"));
  assert.equal(plan(course, s, "2026-11-26").tasks[0].id, "0-1-2");
});
test("daily study preserves old credit and waits for an assessment before promotion", () => {
  const s = fresh();
  s.minutes = 5;
  s.best["0-0"] = 3;
  assert.ok(completed(course, s, 0, 0));
  for (let d = 0; d < 350; d++) {
    const date = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
    s.activity[date] = [];
    for (let n = 0; n < 5; n++) {
      const task = plan(course, s, date).tasks[0];
      if (!task) break;
      s.learned[task.id] = date;
      s.activity[date].push(task);
    }
    if (course[0].lessons.every((_, j) => completed(course, s, 0, j))) break;
  }
  assert.equal(s.level, 0);
  assert.ok(course[0].lessons.every((_, j) => completed(course, s, 0, j)));
  assert.ok(
    plan(course, s, "2027-12-25").tasks.every((t) => t.kind === "recall"),
  );
});
test("all 15 held-out papers have 12 unique items and working listening assets", () => {
  const prompts = new Set(
    course
      .flatMap((l) => [
        ...l.diagnostic,
        ...l.lessons.flatMap((u) => u.questions),
      ])
      .map((q) => q.prompt.trim()),
  );
  const scripts = new Set(
    course.flatMap((l) =>
      l.lessons.flatMap((u) => u.questions.map((q) => q.audio).filter(Boolean)),
    ),
  );
  for (const [level, forms] of mocks.entries()) {
    assert.equal(forms.length, 3);
    forms.forEach((qs, form) => {
      assert.equal(qs.length, 12);
      qs.forEach((q, i) => {
        assert.ok(
          q.why && q.options.length === 4 && new Set(q.options).size === 4,
        );
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4);
        assert.ok(!prompts.has(q.prompt.trim()), q.prompt);
        prompts.add(q.prompt.trim());
        if (i >= 9) {
          assert.ok(q.audio && !scripts.has(q.audio));
          scripts.add(q.audio);
          assert.ok(
            existsSync(
              path.join(root, "audio", `mock-${level}-${form}-${i}.mp3`),
            ),
          );
        } else assert.ok(!q.audio);
      });
    });
  }
});
test("a weak section blocks promotion even at 10/12 and changes the budgeted plan", () => {
  const book = { active: null, history: [] },
    s = fresh();
  begin(book, 0, 1000);
  const q = mocks[0][book.active.form];
  book.active.answers = q.map((x, i) => (i <= 1 ? null : x.answer));
  const result = finish(book, 5000);
  assert.equal(result.total, 10);
  assert.equal(result.ready, false);
  apply(s, result);
  assert.equal(s.level, 0);
  assert.equal(s.mockFocus[0], 4);
  s.best = Object.fromEntries(
    course[0].lessons.map((u, j) => ["0-" + j, u.questions.length]),
  );
  const tasks = plan(course, s, today).tasks;
  assert.equal(Number(tasks[0].id.split("-")[1]) % 4, 0);
  assert.equal(tasks[0].kind, "recall");
  s.mockFocus[0]--;
  assert.equal(apply(s, result), false);
  assert.equal(s.mockFocus[0], 3);
});
test("fresh forms, partial timeout, passing boundary, N1 ceiling and no demotion", () => {
  for (let level = 0; level < 5; level++) {
    const book = { active: null, history: [] },
      s = fresh();
    s.level = level;
    for (let n = 0; n < 3; n++) {
      begin(book, level, 1000);
      const a = book.active;
      assert.equal(a.form, n);
      begin(book, level + 1, 2000);
      assert.equal(book.active, a);
      const q = mocks[level][n];
      a.answers = q.map((x, i) =>
        n === 0
          ? i === 1
            ? x.answer
            : null
          : [0, 3, 6].includes(i)
            ? null
            : x.answer,
      );
      const result = finish(book, n === 0 ? a.deadline + 500 : 2000);
      assert.equal(result.timedOut, n === 0);
      assert.equal(result.total, n === 0 ? 1 : 9);
      assert.equal(result.ready, n !== 0);
      apply(s, result);
      assert.equal(s.level, n === 0 ? level : Math.min(4, level + 1));
      assert.equal(finish(book, 3000), null);
    }
    begin(book, level, 4000);
    assert.equal(book.active, null);
    assert.equal(book.history.length, 3);
  }
});
