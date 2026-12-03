// Only tag questions whose correct answer actually requires the skill.
const focusSkills = {
  'focus-time': {name: '時間變更', mockIds: ['mg06', 'mk11', 'mm05', 'mo05', 'mp03', 'mq04', 'mr06', 'ms03', 'mt05', 'mu05', 'mv03', 'mw04', 'mx06', 'my03', 'mz05']},
  'focus-reply': {name: '間接回應', mockIds: ['ma02', 'mc02', 'me02', 'mf02', 'mg02', 'mh02', 'mi02', 'mj02', 'mk02', 'ml02', 'mo02', 'mp02', 'mq02', 'mr02', 'ms02', 'mt02', 'mu02', 'mv02', 'mw02', 'mx02', 'my02', 'mz02']},
  'focus-word': {name: '詞性判斷', mockIds: ['ma08', 'me08', 'mf07', 'mg08', 'mi08', 'mj08', 'mk08', 'ml07', 'mn08', 'mo08', 'mp08', 'mq08', 'mr08', 'ms07', 'mt08', 'mu08', 'mv08', 'mw08', 'mx07', 'my07', 'mz08']},
  'focus-docs': {name: '跨文件核對', mockIds: ['ma12', 'mb12', 'mc12', 'md12', 'me12', 'mf12', 'mg12', 'mh12', 'mi12', 'mj12', 'mk12', 'ml12', 'mm12', 'mn12', 'mo12', 'mp12', 'mq12', 'mr12', 'ms12', 'mt12', 'mu12', 'mv12', 'mw12', 'mx12', 'my12', 'mz12']}
};

function blankReviewWeakness(ids, responses) {
  const missed = new Set(responses.filter(r => r.choice != null && r.correct === false).map(r => r.id));
  const counts = new Map();
  // Insert skills in original question order so an equal final count keeps the earlier miss.
  for (const id of ids) {
    if (!missed.has(id)) continue;
    const type = Object.keys(focusSkills).find(type => focusSkills[type].mockIds.includes(id));
    if (type) counts.set(type, (counts.get(type) || 0) + 1);
  }
  let best = null;
  for (const [type, wrong] of counts) {
    if (!best || wrong > best.wrong) best = {type, wrong};
  }
  return best;
}

function selectFocusIds(type, responses) {
  const pool = focusQuestions.filter(q => q.skill === focusSkills[type].name);
  const latest = new Map();
  responses.forEach(({id, correct}, index) => latest.set(id, {correct, index}));
  const ranked = pool.map(({id}) => {
    const last = latest.get(id);
    // Unseen, then last answered incorrectly, then last answered correctly.
    const priority = last ? (last.correct ? 2 : 1) : 0;
    return {id, priority, lastSeen: last?.index ?? -1};
  });
  return ranked.toSorted((a, b) => a.priority - b.priority || a.lastSeen - b.lastSeen)
    .slice(0, 3).map(q => q.id);
}

function countFocus(rows, type) {
  const counts = {right: 0, wrong: 0, blank: 0, total: 0};
  for (const {q, choice, correct} of rows) {
    if (q.focusType !== type && !focusSkills[type].mockIds.includes(q.id)) continue;
    counts.total++;
    if (choice == null) counts.blank++;
    else if (correct) counts.right++;
    else counts.wrong++;
  }
  return counts;
}

// Results are stored newest first. Return first attempts in submission order, up to the selected result.
function firstAttemptsThrough(results, selected) {
  const firstByForm = new Map();
  for (let i = results.length - 1; i >= 0; i--) {
    const exam = results[i];
    const key = exam.kind === 'short' ? exam.id : exam.form;
    if (!firstByForm.has(key)) firstByForm.set(key, exam);
    if (exam.id === selected.id) break;
  }
  return [...firstByForm.values()];
}

function paperTestsSkill(form, type) {
  return focusSkills[type].mockIds.some(id => id.startsWith('m' + form.toLowerCase()));
}

function examTestsSkill(exam, type) {
  return exam.kind === 'short' ? exam.focusChecks.some(check => check.type === type)
    : paperTestsSkill(exam.form, type);
}

function selectShortChecks(results, pending) {
  const used = new Set(results.filter(exam => exam.kind === 'short')
    .flatMap(exam => exam.focusChecks.map(check => check.questionId)));
  const selected = [];
  for (const check of pending) {
    const question = shortQuestions.find(q => q.focusType === check.type && !used.has(q.id));
    if (question) selected.push({...check, questionId:question.id});
  }
  return selected;
}

function latestFocusChecks(history, results, recheckRequested) {
  const measured = new Map();
  for (const exam of firstAttemptsThrough(results, results[0])) {
    for (const check of exam.focusChecks || []) {
      const previous = measured.get(check.drillId);
      if (examTestsSkill(exam, check.type) && (!previous || check.retryOf === previous.id)) {
        measured.set(check.drillId, exam);
      }
    }
  }
  const latest = new Map();
  for (const {type, drillId} of history) {
    if (drillId && Object.hasOwn(focusSkills, type)) latest.set(type, {type, drillId});
  }
  return [...latest.values()].map(check => {
    const exam = measured.get(check.drillId);
    if (!exam) return check;
    if (recheckRequested(check.type, exam.id)) return {...check, retryOf:exam.id};
    return {...check, exam};
  });
}

function recommendFocusPaper(forms, results, pending) {
  const used = new Set(results.map(exam => exam.form));
  let best = null;
  for (const form of forms) {
    if (used.has(form)) continue;
    const covered = pending.filter(check => paperTestsSkill(form, check.type));
    if (covered.length > (best?.covered.length ?? 0)) best = {form, covered};
  }
  return best;
}
