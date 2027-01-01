import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../app/learning-record.js", import.meta.url), "utf8");

test("failed writes keep answers in memory and unconfirmed bookmarks off until a successful retry", () => {
  let blocked = true;
  const items = new Map();
  const marks = [];
  const window = { StudyAtlasChanges: { writable: () => true, mark: (...args) => marks.push(args) } };
  const localStorage = {
    getItem: key => items.get(key) ?? null,
    setItem(key, value) {
      if (blocked) throw new Error("QuotaExceededError");
      items.set(key, value);
    },
  };
  vm.runInNewContext(source, { window, localStorage });
  const record = window.Info1LearningRecord;
  const key = record.getStorageKey();
  assert.equal(record.toggleChecked("a"), null);
  record.recordAnswer("a", true, 1000);
  assert.equal(record.isChecked("a"), false);
  assert.equal(record.hasPending(), true);
  assert.equal(record.retrySave(), false);
  assert.equal(record.getHistory("a"), "1");
  assert.equal(items.size, 0);
  assert.equal(marks.length, 0);

  // Another tab saved an earlier answer before this tab could write.
  items.set(key, JSON.stringify({ v: 1, d: [], q: { a: [1, 0, 0, 500, "0", 0] } }));
  blocked = false;
  assert.equal(record.retrySave(), true);
  assert.equal(record.retrySave(), true);
  assert.equal(record.hasPending(), false);
  assert.deepEqual(JSON.parse(items.get(key)).q.a, [2, 1, 1, 1000, "01", 1]);
  assert.deepEqual(marks.map(([group]) => group), ["learning", "days", "saved"]);

  blocked = true;
  assert.equal(record.toggleChecked("a"), null);
  assert.equal(record.isChecked("a"), true);
  blocked = false;
  record.recordAnswer("a", false, 2000);
  assert.equal(record.isChecked("a"), false);
  assert.equal(record.hasPending(), false);
  assert.equal(record.getHistory("a"), "010");
  assert.equal(marks.filter(([group]) => group === "days").length, 1);
});

function createRecordWithDays(days) {
  const items = new Map([
    ["info1LearningRecord:v1", JSON.stringify({ v: 1, d: days, q: {} })],
  ]);
  const window = {};
  const localStorage = {
    getItem: key => items.get(key) ?? null,
    setItem(key, value) { items.set(key, value); },
  };
  vm.runInNewContext(source, { window, localStorage });
  return window.Info1LearningRecord;
}

test("getStreak continues across up to 3 empty days and resets at 4+ empty days", () => {
  const jst = (dateStr) => Date.parse(`${dateStr}T12:00:00+09:00`);
  const now = jst("2026-12-24");

  // Empty
  assert.equal(createRecordWithDays([]).getStreak(now), 0);
  // Same day (0 missed days)
  assert.equal(createRecordWithDays(["20261224"]).getStreak(now), 1);
  // 1 missed day (diff 2)
  assert.equal(createRecordWithDays(["20261222"]).getStreak(now), 1);
  // 2 missed days (diff 3)
  assert.equal(createRecordWithDays(["20261221"]).getStreak(now), 1);
  // 3 missed days (diff 4) -> still continues!
  assert.equal(createRecordWithDays(["20261220"]).getStreak(now), 1);
  // 4 missed days (diff 5) -> resets!
  assert.equal(createRecordWithDays(["20261219"]).getStreak(now), 0);

  // Multi-gap chain: Dec 10 --(4 days diff / 3 empty)--> Dec 14 --(4 days diff)--> Dec 18 --(3 days diff)--> Dec 21 --(3 days diff)--> Dec 24
  const validChain = createRecordWithDays(["20261205", "20261210", "20261214", "20261218", "20261221"]);
  // Dec 05 -> Dec 10 is diff 5 (4 empty days) so it breaks before Dec 05
  assert.equal(validChain.getStreak(now), 4);

  // Month/year boundary: Dec 30 -> Jan 03 is diff 4 (3 empty days: Dec 31, Jan 1, Jan 2)
  assert.equal(
    createRecordWithDays(["20251230", "20260103"]).getStreak(jst("2026-01-06")),
    2,
  );
  // Future dates ignored safely
  assert.equal(
    createRecordWithDays(["20261222", "20261224", "20261230"]).getStreak(now),
    2,
  );
});

test("getRevision increments on answers, sync refresh, and clear, and getAnsweredQuestionIds tracks answered IDs", () => {
  const items = new Map();
  const listeners = new Map();
  const window = {
    addEventListener: (event, handler) => listeners.set(event, handler),
  };
  const localStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
  vm.runInNewContext(source, { window, localStorage });
  const record = window.Info1LearningRecord;
  const key = record.getStorageKey();

  const rev0 = record.getRevision();
  assert.deepEqual([...record.getAnsweredQuestionIds()], []);

  record.toggleChecked("bookmark_only");
  assert.equal(record.getRevision(), rev0);
  assert.deepEqual([...record.getAnsweredQuestionIds()], []);

  record.recordAnswer("q1", true, 1000);
  assert.ok(record.getRevision() > rev0);
  assert.deepEqual([...record.getAnsweredQuestionIds()], ["q1"]);

  const rev1 = record.getRevision();
  items.set(key, JSON.stringify({ v: 1, d: [], q: { q1: [1, 1, 1, 1000, "1", 0], q2: [1, 0, 0, 2000, "0", 0] } }));
  listeners.get("atlas:applied")();
  assert.ok(record.getRevision() > rev1);
  assert.deepEqual([...record.getAnsweredQuestionIds()].sort(), ["q1", "q2"]);

  const rev2 = record.getRevision();
  assert.equal(record.clear(), true);
  assert.ok(record.getRevision() > rev2);
  assert.deepEqual([...record.getAnsweredQuestionIds()], []);
});

test("setLastChoice and getLastChoice persist last selected choice with timestamps, legacy compatibility, and sync marks", () => {
  const items = new Map();
  const listeners = new Map();
  const marks = [];
  const window = {
    addEventListener: (event, handler) => listeners.set(event, handler),
    StudyAtlasChanges: {
      writable: () => true,
      mark: (...args) => marks.push(args),
    },
  };
  const localStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
  vm.runInNewContext(source, { window, localStorage });
  const record = window.Info1LearningRecord;
  const key = record.getStorageKey();

  assert.equal(record.getLastChoice("q1"), null);
  record.recordAnswer("q1", false, 1000);
  record.setLastChoice("q1", "q1__choice_B", 1000);
  assert.equal(record.getLastChoice("q1"), "q1__choice_B");
  // Core learning record schema stays a 6-element tuple for cloud sync compatibility.
  assert.deepEqual(JSON.parse(items.get(key)).q.q1, [1, 0, 0, 1000, "0", 0]);
  assert.deepEqual(JSON.parse(items.get("info1LearningLastChoice:v1")).q1, ["q1__choice_B", 1000]);
  assert.ok(marks.some(([group, id]) => group === "choices" && id === "q1"));

  // Overwriting with a newer answer updates last choice and timestamp.
  record.recordAnswer("q1", true, 2000);
  record.setLastChoice("q1", "q1__choice_A", 2000);
  assert.equal(record.getLastChoice("q1"), "q1__choice_A");
  assert.deepEqual(JSON.parse(items.get("info1LearningLastChoice:v1")).q1, ["q1__choice_A", 2000]);

  // Storage update from another tab supports both legacy string values and [choiceId, timestamp] tuples.
  items.set("info1LearningLastChoice:v1", JSON.stringify({ q1: "q1__choice_C", q2: ["q2__choice_D", 3000] }));
  listeners.get("storage")({ key: "info1LearningLastChoice:v1" });
  assert.equal(record.getLastChoice("q1"), "q1__choice_C");
  assert.equal(record.getLastChoice("q2"), "q2__choice_D");

  // Clear removes both the main record and last choices and emits choices clear mark.
  marks.length = 0;
  assert.equal(record.clear(), true);
  assert.equal(record.getLastChoice("q1"), null);
  assert.equal(items.has("info1LearningLastChoice:v1"), false);
  assert.ok(marks.some(([group, id, action]) => group === "choices" && id === "*" && action === "clear"));
});

