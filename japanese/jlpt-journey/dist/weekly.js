"use strict";

// Study logs already use local calendar dates. Do date-only arithmetic in UTC
// so a daylight-saving change never skips or repeats a study day.
function shiftStudyDate(date, days) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function weekMonday(date) {
  const weekday = new Date(date + "T12:00:00Z").getUTCDay();
  return shiftStudyDate(date, -((weekday + 6) % 7));
}
function mockStudyDate(result) {
  const d = new Date(result.ended);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function weeklySummary(course, activity, history, date) {
  const start = weekMonday(date),
    end = shiftStudyDate(start, 6);
  const rows = Array.from({ length: 4 }, () => ({
    practice: 0,
    reviews: 0,
    scored: 0,
    correct: 0,
    delayed: 0,
    delayedCorrect: 0,
    mockCorrect: 0,
    mockTotal: 0,
    blanks: 0,
  }));
  const studyDays = new Set(),
    topics = new Map();
  let minutes = 0,
    practice = 0;
  for (let i = 0; i < 7; i++) {
    const day = shiftStudyDate(start, i);
    for (const item of activity[day] || []) {
      if (item.kind === "focusSignal") continue;
      const [level, lesson, index] = item.id.split("-");
      const unit = course[level];
      const focusTopic = focusQuestions.get(item.id)?.topic;
      if (!focusTopic && (
        !unit ||
        !(lesson === "d"
          ? unit.diagnostic[index]
          : unit.lessons[lesson]?.questions[index])
      ))
        continue;
      const row = rows[questionSkill(course, item.id)];
      const title =
        unit.level +
        " · " +
        (focusTopic?.title || (lesson === "d" ? "診斷題複習" : unit.lessons[lesson].title));
      topics.set(title, (topics.get(title) || 0) + 1);
      studyDays.add(day);
      practice++;
      minutes += item.minutes;
      row.practice++;
      if (item.kind !== "review") continue;
      row.reviews++;
      if (typeof item.correct !== "boolean") continue;
      row.scored++;
      row.correct += Number(item.correct);
      if (item.previousDay && item.previousDay < day) {
        row.delayed++;
        row.delayedCorrect += Number(item.correct);
      }
    }
  }
  const papers = history
    .filter((r) => {
      const day = mockStudyDate(r);
      return day >= start && day <= end;
    })
    .sort((a, b) => a.ended - b.ended);
  for (const paper of papers) {
    studyDays.add(mockStudyDate(paper));
    rows.forEach((row, s) => {
      row.mockCorrect += paper.points[s];
      row.mockTotal += 3;
      row.blanks += paper.answers
        .slice(s * 3, s * 3 + 3)
        .filter((a) => a === null).length;
    });
  }
  // Use the latest submitted paper with responses for scheduling, so a prior
  // low score is not counted again after improvement on a fresh paper.
  const latest = papers.filter((p) => p.answers.some((a) => a !== null)).at(-1);
  const targets = rows.map((r, s) => {
    const delayedEvidence = r.delayed >= 2;
    const samples = delayedEvidence ? r.delayed : r.scored;
    const hits = delayedEvidence ? r.delayedCorrect : r.correct;
    const attempted =
      latest?.answers.slice(s * 3, s * 3 + 3).filter((a) => a !== null)
        .length || 0;
    return {
      review: samples >= 2 && hits / samples < 0.75,
      fresh: attempted > 0 && latest.points[s] < 2,
      hits,
      samples,
      delayedEvidence,
    };
  });
  return {
    start,
    end,
    rows,
    topics: [...topics],
    minutes,
    practice,
    days: studyDays.size,
    papers,
    latest,
    targets,
  };
}
