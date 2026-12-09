"use strict";
let selectedWeek = null;
function focusAction(row, end, earliest) {
  if (!row.due && ["mixedQuiz", "mixedQuizB"].includes(row.events.at(-1).kind)) return "本卷答對，無需加練。";
  if (!row.due) return row.streak >= 2
    ? "已連續答對兩道不同新題，暫停這個考點的加練。"
    : "已完成原考點重練，本輪結束。";
  const next = nextFocusTask(row, state.focusSeen, end);
  if (!next) return "這個用法的補強新題都已看過，下週暫停加題。";
  const date = earliest && earliest > row.due ? earliest : row.due;
  const action = next.kind === "focusCheck"
    ? "安排同考點新題" : "新題已用完，安排原考點重練";
  return date + " 起，" + (row.priority ? "兩卷皆錯，優先" : "") + action + "（依每日時間順延）。";
}
function focusFollowup(topic) {
  const row = focusProgress(state, mockBook.history, day()).find((r) => r.topic === topic);
  if (!row) return "";
  return focusAction(row, day(), day()) + (row.due && topic.level > state.level && !topic.mixed
    ? "此考點會在學習級別達到 " + curriculum[topic.level].level + " 時排入課表。" : "");
}
function mixedMistakeComparison(topic, a, b) {
  if (a?.correct !== false || b?.correct !== false) return "";
  const paperB = mixedQuizB.find((item) => "mixed" + item.key === topic.key);
  if (!paperB) return "";
  // Only submitted paper questions belong here. Remedial scenarios have their
  // own exposure tracking when the learner opens them from the daily plan.
  const papers = [
    { label: "A 卷", question: topic.starter, choice: a.choice },
    { label: "B 卷", question: paperB.question, choice: b.choice },
  ];
  const cards = papers.map(({ label, question, choice }) =>
    "<section><h3>" + label + "</h3><p>" + mockEscape(question.prompt) +
    "</p><p><b>我的選項</b>　" + mockEscape(question.options[choice] ?? "未記錄") +
    "</p><p><b>正解</b>　" + mockEscape(question.options[question.answer]) + "</p></section>"
  );
  const { before, after, readings } = paperB.contrast;
  const examples = readings.map(([grammar, note]) =>
    '<p><span lang="ja">' + mockEscape(before) + "<strong>" + mockEscape(grammar) + "</strong>" +
    mockEscape(after) + "</span><br>" + mockEscape(note) + "</p>"
  );
  return '<details class="mistake-comparison"><summary aria-label="對照兩次作答：' +
    mockEscape(topic.title) + '">對照兩次作答</summary><div class="week-pair comparison-papers">' +
    cards.join("") + "</div><h3>同一情境的兩種說法</h3>" + examples.join("") + "</details>";
}
function weeklyFocus(start, end, next) {
  const rows = focusProgress(state, mockBook.history, end);
  const items = [];
  const mixedItems = [];
  for (const row of rows) {
    const events = row.events.filter((e) => e.date >= start);
    if (!events.length && !row.due && !row.topic.mixed) continue;
    const checks = events.filter((e) => e.kind === "focusCheck");
    const hits = checks.filter((e) => e.correct).length;
    if (row.topic.mixed) {
      const a = row.events.find((e) => e.kind === "mixedQuiz");
      const bIndex = row.events.findIndex((e) => e.kind === "mixedQuizB");
      const b = row.events[bIndex];
      const between = (b ? row.events.slice(0, bIndex) : row.events).filter((e) => e.kind === "focusCheck");
      const later = b ? row.events.slice(bIndex + 1).filter((e) => e.kind === "focusCheck" && e.date >= start) : [];
      const grade = (e) => e ? (e.correct ? "1 / 1" : "0 / 1") + "<small>" + e.date + "</small>" : "尚未交卷";
      const practice = (list) => scoreFraction(list.filter((e) => e.correct).length, list.length);
      const followup = between.length ? practice(between) + "<small>最近 " + between.at(-1).date + "</small>"
        : a?.correct ? "無需加練" : "尚無作答";
      mixedItems.push("<li><b>" + mockEscape(row.topic.title) + '</b><dl class="mixed-scores">' +
        "<div><dt>A 卷</dt><dd>" + grade(a) + "</dd></div><div><dt>三天後補強</dt><dd>" + followup +
        "</dd></div><div><dt>B 卷</dt><dd>" + grade(b) + "</dd></div></dl>" +
        (later.length ? "<div>B 卷後本週補強 " + practice(later) + "</div>" : "") +
        "<div>" + focusAction(row, end, next) + "</div>" + mixedMistakeComparison(row.topic, a, b) + "</li>");
      continue;
    }
    const evidence = checks.length
      ? "同考點新題答對 " + hits + " / " + checks.length + " 題。" +
        (row.streak > 0 ? "已能在新句子用對這個考點。" : "最近仍有失誤。")
      : events.some((e) => e.kind === "focusPractice")
        ? "本週已重練原考點。"
        : events.length ? "本週出現錯題，等待新題驗證。" : "先前的弱項尚待驗證。";
    items.push("<li><b>" + curriculum[row.topic.level].level + " · " +
      mockEscape(row.topic.title) + "</b><div>" + evidence + "<br>" +
      focusAction(row, end, next) + "</div></li>");
  }
  const mixed = mixedItems.length
    ? '<section class="paper block"><h2>N3 混合小測成績與下週安排</h2><p>截至本週末的紀錄。三天後補強顯示 A 卷交卷後、B 卷交卷前的新題答對數／作答數。</p><ul class="week-actions">' +
      mixedItems.join("") + "</ul></section>" : "";
  if (mixed && !items.length) return mixed;
  return mixed + '<section class="paper block"><h2>考點進步與下週安排</h2>' +
    (items.length ? '<ul class="week-actions">' + items.join("") + "</ul>" +
      '<p class="caption">依本週已記錄的結果預估；只安排目前級別及以下的考點。首次新題答對後隔七天再驗證，連續答對兩題即可結束。</p>'
      : '<p>本週尚無待補強的考點。可到「學習路線」選一個考點試答。</p>') +
    "</section>";
}
function scoreFraction(right, total) {
  return total ? right + " / " + total : "—";
}
function weeklyTable(headers, rows) {
  return (
    '<table class="weekly-table"><thead><tr>' +
    headers.map((h) => '<th scope="col">' + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (cells, i) =>
          '<tr><th scope="row">' +
          skills[i] +
          "</th>" +
          cells.map((c) => "<td>" + c + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>"
  );
}
function weeklyPage() {
  const current = weekMonday(day());
  const start =
    selectedWeek && selectedWeek <= current ? selectedWeek : current;
  const w = weeklySummary(curriculum, state.activity, mockBook.history, start);
  const prev = shiftStudyDate(start, -7),
    next = shiftStudyDate(start, 7);
  const dates = [
    shiftStudyDate(current, -7),
    ...Object.keys(state.activity),
    ...mockBook.history.map(mockStudyDate),
  ];
  const earliest = weekMonday(dates.reduce((a, b) => (a < b ? a : b)));
  const reviews = w.rows.reduce((n, r) => n + r.reviews, 0);
  const unknown = reviews - w.rows.reduce((n, r) => n + r.scored, 0);
  const topics = w.topics
    .sort((a, b) => b[1] - a[1])
    .map(
      ([name, n]) =>
        "<li>" + mockEscape(name) + " <span>" + n + " 次</span></li>",
    )
    .join("");
  const forms = w.papers
    .map(
      (p) =>
        "<li><strong>" +
        formLabel(p) +
        "</strong> · " +
        mockStudyDate(p) +
        " · " +
        p.total +
        " / 12<br><small>" +
        skills.map((skill, i) => skill + " " + p.points[i] + "/3").join("、") +
        "</small></li>",
    )
    .join("");
  const emphasis = w.targets
    .flatMap((target, s) => {
      const findings = [];
      if (target.review)
        findings.push(
          (target.delayedEvidence ? "跨日複習" : "錯題複習") +
            "答對 " +
            target.hits +
            " / " +
            target.samples +
            " 次",
        );
      if (target.fresh && !target.review && target.samples >= 2)
        findings.push(
          (target.delayedEvidence ? "跨日複習" : "錯題複習") +
            "已答對 " +
            target.hits +
            " / " +
            target.samples +
            " 次",
        );
      if (target.fresh)
        findings.push(
          formLabel(w.latest) +
            " 限時新題答對 " +
            w.latest.points[s] +
            " / 3 題",
        );
      if (!findings.length) return [];
      const actions = [];
      if (target.review) actions.push("先排這項技能的到期錯題");
      if (target.fresh)
        actions.push("優先排目前級別尚未學過的日常題，題庫用完時改用鞏固題");
      return [
        "<li><b>" +
          skills[s] +
          "</b><div>" +
          findings.join("，") +
          "。<br>" +
          actions.join("，並") +
          "。</div></li>",
      ];
    })
    .join("");
  const nav = (key, label, disabled) =>
    '<button class="plain" data-week="' +
    key +
    '"' +
    (disabled ? " disabled" : "") +
    ">" +
    label +
    "</button>";
  return (
    '<div class="page-intro"><div class="eyebrow">學習手帳</div><h1 class="page-title">每週學習回顧</h1><div class="week-nav"><strong>' +
    start +
    " 至 " +
    w.end +
    "</strong><div>" +
    nav(prev, "上一週", start <= earliest) +
    nav(next, "下一週", start === current) +
    (start === current ? "" : nav(current, "回本週", false)) +
    "</div></div></div>" +
    '<section class="paper block"><h2>這週練了什麼</h2><div class="week-stats">' +
    [
      [w.days, "學習天數"],
      [w.practice, "日常作答次數"],
      [w.minutes, "日常估計分鐘"],
      [w.papers.length, "完成模測份數"],
    ]
      .map(
        ([value, label]) =>
          "<div><strong>" + value + "</strong><span>" + label + "</span></div>",
      )
      .join("") +
    "</div>" +
    (topics
      ? "<details><summary>練過的單元（" +
        w.topics.length +
        '）</summary><ul class="week-topics">' +
        topics +
        "</ul></details>"
      : '<p class="caption">這週尚無日常單元的作答紀錄。</p>') +
    "</section>" +
    '<div class="week-pair"><section class="paper block"><h2>錯題複習</h2><p>已練過的錯題 · 答對次數 / 有結果的作答次數</p>' +
    weeklyTable(
      ["技能", "全部複習", "其中跨日再答"],
      w.rows.map((r) => [
        scoreFraction(r.correct, r.scored),
        scoreFraction(r.delayedCorrect, r.delayed),
      ]),
    ) +
    '<p class="caption">' +
    (reviews ? "跨日指上一次作答發生在更早的日期。" : "這週沒有重練錯題。") +
    "</p>" +
    (unknown
      ? '<p class="caption">舊版有 ' +
        unknown +
        " 次複習僅保存練習量，答對率從有對錯紀錄的作答計算。</p>"
      : "") +
    "</section>" +
    '<section class="paper block"><h2>限時模測新題</h2><p>首次使用的試卷 · 答對題數 / 已交卷題數</p>' +
    weeklyTable(
      ["技能", "答對 / 出題", "其中未答"],
      w.rows.map((r) => [
        scoreFraction(r.mockCorrect, r.mockTotal),
        r.mockTotal ? r.blanks : "—",
      ]),
    ) +
    (forms
      ? "<details><summary>分卷成績（" +
        w.papers.length +
        "）</summary><ul>" +
        forms +
        "</ul></details>"
      : '<p class="caption">' +
        (mockStorageOK
          ? "這週尚無已交卷的模測。"
          : "目前無法讀取此瀏覽器的模測紀錄。") +
        "</p>") +
    "</section></div>" + weeklyFocus(start, w.end, next) +
    '<section class="paper block"><div class="eyebrow">下週 ' +
    next +
    " 至 " +
    shiftStudyDate(next, 6) +
    "</div><h2>弱項與課表調整</h2>" +
    (emphasis
      ? '<ul class="week-actions">' + emphasis + "</ul>"
      : "<p>" +
        (!w.practice && !w.papers.length
          ? "這週尚無可判讀的作答資料。"
          : "目前的紀錄未觸發額外的每週補強。") +
        " 下週沿用每日時間設定、到期錯題與現有模測補強目標。</p>") +
    (w.targets.some((t) => t.review)
      ? '<p class="caption">有相應到期錯題時，每日優先分給複習的時間從約 40% 調到 55%；剩餘時間依題目長度安排。</p>'
      : "") +
    "<details><summary>排課依據</summary><p>每項技能至少有兩次跨日複習時，以跨日表現判斷；不足兩次時，參考所有已知結果的複習。至少兩次且答對率低於 75%，下週優先重練。模測採這週最近一份有作答的卷，該科有作答且低於 2 / 3 時加練新題。未答題計零分，整科留白時尚無足夠證據判斷該技能。</p></details>" +
    '<p class="caption">' +
    (start === current
      ? "這份預告會更新到週日，下週一自動套用。"
      : "這份調整適用於上方日期所示的一週。") +
    ' 每日總量沿用你設定的時間。</p><div class="tools"><a href="#today" class="plain">查看今日計畫</a></div></section>'
  );
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-week]");
  if (!b || b.disabled) return;
  selectedWeek = b.dataset.week === weekMonday(day()) ? null : b.dataset.week;
  render();
  main.querySelector(".week-nav strong").setAttribute("tabindex", "-1");
  main.querySelector(".week-nav strong").focus({ preventScroll: true });
});
