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
