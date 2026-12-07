const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const code = readFileSync(path.join(__dirname, "../dist/backup.js"), "utf8");
const context = vm.createContext({
  window: { addEventListener() {} },
  storageKey: "learning", mockStorageKey: "mocks",
  bank: new Map([["0-0-0", {}]]), focusQuestions: new Map(), mixedQuiz: [], mixedQuizB: [],
});
vm.runInContext(code, context);

function fixture() {
  return {
    format: "nihongo-journey-progress", version: 1, exportedAt: "2026-12-07T04:00:00.000Z",
    learning: {
      answers: 1, minutes: 25, level: 0, diagnosis: null, saved: [], days: ["2026-12-07"],
      best: {}, learned: {}, focusSeen: {}, review: { "0-0-0": { due: "2026-12-07", step: 0 } },
      activity: { "2026-12-07": [{ id: "0-0-0", kind: "new", minutes: 2 }] },
      mockFocus: [0, 0, 0, 0],
    },
    mocks: { active: null, history: [] },
  };
}

test("backup validation preserves early review and activity records without later metadata", () => {
  const data = fixture();
  assert.equal(context.checkBackup(data), data);
  data.learning.review["0-0-0"].due = "2026-02-30";
  assert.throws(() => context.checkBackup(data), /備份資料/);
});

test("an incomplete or unsupported backup cannot advance to confirmation", () => {
  const data = fixture();
  assert.throws(() => context.checkBackup({ ...data, version: 2 }), /版本/);
  assert.throws(() => context.checkBackup({ ...data, mocks: {} }), /備份資料/);
  data.learning.activity["2026-12-07"][0].id = "unknown";
  assert.throws(() => context.checkBackup(data), /備份資料/);
});

test("failed mock storage restores the exact previous learner, including an empty profile", () => {
  for (const old of [null, '{"level":3}']) {
    const storage = new Map([["mocks", "previous exams"]]);
    if (old !== null) storage.set("learning", old);
    context.localStorage = {
      getItem: (key) => storage.get(key) ?? null,
      removeItem: (key) => storage.delete(key),
      setItem(key, value) {
        if (key === "mocks") throw Error("QuotaExceededError");
        storage.set(key, value);
      },
    };
    assert.throws(() => context.replaceProgress(fixture()), /QuotaExceededError/);
    assert.equal(context.localStorage.getItem("learning"), old);
    assert.equal(storage.get("mocks"), "previous exams");
  }
});
