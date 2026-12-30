import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  buildWeaknessWeights,
  getAnswerSelectionFactor,
  getInitialWeaknessWeight,
  isWeaknessUnlocked,
  selectWeaknessQuestionSet,
} from "../app/weakness-selection.js";

const record = (attempts = 0, correct = 0, lastCorrect = null) => ({ attempts, correct, lastCorrect });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12 * Math.max(1, Math.abs(expected)), `${actual} != ${expected}`);

test("initial weights and final factors have separate roles, including migrated history", () => {
  for (const [value, initial, factor] of [
    [record(), 0, 1], [record(1, 0, false), 1, 0.1],
    [record(2, 1, true), 0, 0.05], [record(2, 2, true), -0.3, 0.05],
    [record(3, 1, null), 1, 0.05],
  ]) {
    assert.equal(getInitialWeaknessWeight(value), initial);
    assert.equal(getAnswerSelectionFactor(value), factor);
  }
});

test("two sparse hops add positive and negative rank-weighted directed paths before thresholding and correction", () => {
  const records = { a: record(1, 0, false), b: record(2, 1, true), c: record(3, 3, true) };
  const similarData = {
    a: { top5: ["b", "c", "d", "e", "f"], additional: ["ignored"] },
    b: { top5: ["a", "c", "d", "e", "f"] },
    c: { top5: ["a", "b", "d", "e", "f"] },
  };
  const result = buildWeaknessWeights({
    questionIds: ["a", "b", "c", "d", "e", "f", "ignored"],
    answeredQuestionIds: ["a", "b", "c"],
    everWrongQuestionIds: ["a", "b"],
    getRecord: (id) => records[id] || record(),
    similarData,
  });
  const d1a = -0.3 * (5 / 15);
  const d1b = 1 * (5 / 15) + -0.3 * (4 / 15);
  const d1c = 1 * (4 / 15);
  const d1d = (1 + -0.3) * (3 / 15);
  const d1f = (1 + -0.3) * (1 / 15);
  const d2a = (d1b + d1c) * (5 / 15);
  const d2b = d1a * (5 / 15) + d1c * (4 / 15);
  const d2c = (d1a + d1b) * (4 / 15);
  const d2d = (d1a + d1b + d1c) * (3 / 15);
  const d2f = (d1a + d1b + d1c) * (1 / 15);

  close(result.directWeights.get("a"), d1a);
  close(result.directWeights.get("b"), d1b);
  close(result.directWeights.get("c"), d1c);
  close(result.directWeights.get("f"), d1f);
  close(result.secondWeights.get("a"), d2a);
  close(result.propagatedWeights.get("a"), 0.3 * 1 + 0.6 * d1a + 0.1 * d2a);
  close(result.propagatedWeights.get("b"), 0.6 * d1b + 0.1 * d2b);
  close(result.propagatedWeights.get("c"), 0.3 * -0.3 + 0.6 * d1c + 0.1 * d2c);
  close(result.propagatedWeights.get("d"), 0.6 * d1d + 0.1 * d2d);
  close(result.propagatedWeights.get("f"), 0.6 * d1f + 0.1 * d2f);
  assert.ok(result.directWeights.get("c") > result.directWeights.get("f"));
  close(result.weights.get("a"), result.propagatedWeights.get("a") * 0.1);
  close(result.weights.get("b"), result.propagatedWeights.get("b") * 0.05);
  close(result.weights.get("c"), result.propagatedWeights.get("c") * 0.05);
  close(result.weights.get("d"), result.propagatedWeights.get("d"));
  // Rank-5 neighbor f falls below POOL_THRESHOLD (0.05), so excluded from weights but kept in propagatedWeights.
  assert.equal(result.weights.has("f"), false);
  assert.equal(result.weights.has("ignored"), false);
});

test("negative propagation damps accidental wrongs below pool threshold and excludes isolated 2-hop noise", () => {
  const ids = ["w", "c1", "c2", "c3", "t", "h2", "x1", "x2", "x3", "x4"];
  const similarData = {
    w: { top5: ["t", "x1", "x2", "x3", "x4"] },
    c1: { top5: ["t", "x1", "x2", "x3", "x4"] },
    c2: { top5: ["t", "x1", "x2", "x3", "x4"] },
    c3: { top5: ["t", "x1", "x2", "x3", "x4"] },
    t: { top5: ["h2", "x1", "x2", "x3", "x4"] },
  };
  const records = {
    w: record(1, 0, false),
    c1: record(1, 1, true),
    c2: record(1, 1, true),
    c3: record(1, 1, true),
  };
  // Rank-1 weight is 5/15 = 1/3; with 3 correct neighbors sharing target t: 0.6 * ((1 - 0.9) / 3) = 0.02 < 0.05
  const damped = buildWeaknessWeights({
    questionIds: ids,
    answeredQuestionIds: ["w", "c1", "c2", "c3"],
    getRecord: (id) => records[id] || record(),
    similarData,
  });
  close(damped.propagatedWeights.get("t"), 0.02);
  assert.equal(damped.weights.has("t"), false);
  assert.ok(damped.propagatedWeights.get("h2") > 0 && damped.propagatedWeights.get("h2") < 0.05);
  assert.equal(damped.weights.has("h2"), false);
  assert.ok(damped.weights.get("w") > 0);

  // Repeated calls reuse cached TypedArray graph; different similarData or questionIds rebuild cleanly
  const repeat = buildWeaknessWeights({
    questionIds: ids,
    answeredQuestionIds: ["w", "c1", "c2", "c3"],
    getRecord: (id) => records[id] || record(),
    similarData,
  });
  assert.deepEqual([...repeat.propagatedWeights], [...damped.propagatedWeights]);
  const alternate = buildWeaknessWeights({
    questionIds: ids,
    answeredQuestionIds: ["w"],
    getRecord: (id) => records[id] || record(),
    similarData: { w: { top5: ["h2"] } },
  });
  close(alternate.propagatedWeights.get("h2"), 0.6);
  assert.equal(alternate.propagatedWeights.has("t"), false);
});

test("missing edges, duplicates and invalid target IDs are safe and do not use additional", () => {
  const { weights, directWeights } = buildWeaknessWeights({
    questionIds: ["a", "b", "c"], everWrongQuestionIds: ["a", "a"],
    getRecord: (id) => id === "a" ? record(1, 0, false) : record(),
    similarData: { a: { top5: ["b", "b", "missing"], additional: ["c"] } },
  });
  assert.equal(directWeights.get("b"), 1);
  close(weights.get("a"), 0.03);
  close(weights.get("b"), 0.6);
  assert.equal(weights.has("c"), false);
});

test("global history unlocks at five distinct ever-wrong IDs and relocks after clear", () => {
  const source = readFileSync(new URL("../app/learning-record.js", import.meta.url), "utf8");
  const store = new Map();
  const context = {
    window: {}, console: { warn() {}, error() {} },
    localStorage: { getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) },
  };
  vm.runInNewContext(source, context);
  const api = context.window.Info1LearningRecord;
  for (let index = 0; index < 5; index += 1) {
    assert.equal(isWeaknessUnlocked(api.getEverWrongQuestionIds()), false);
    api.recordAnswer(`q${index}`, false);
    api.recordAnswer(`q${index}`, false);
    api.recordAnswer(`q${index}`, true);
    api.recordAnswer(`correct${index}`, true);
    assert.equal(api.getEverWrongQuestionIds().length, index + 1);
  }
  assert.equal(isWeaknessUnlocked(api.getEverWrongQuestionIds()), true);
  assert.equal(isWeaknessUnlocked(["a", "a", "a", "a", "a"]), false);
  vm.runInNewContext(source, context);
  assert.equal(isWeaknessUnlocked(context.window.Info1LearningRecord.getEverWrongQuestionIds()), true);
  api.clear();
  assert.equal(isWeaknessUnlocked(api.getEverWrongQuestionIds()), false);
});

test("history API reads old v1 and legacy records without losing content or needing storage", () => {
  const source = readFileSync(new URL("../app/learning-record.js", import.meta.url), "utf8");
  for (const [key, data] of [
    ["info1LearningRecord:v1", { v: 1, q: { a: [8, 7, 1, 123, "01111111", 1] }, d: [] }],
    ["info1QuizStats:v4", { a: { attempts: 8, correct: 7 } }],
  ]) {
    const context = { window: {}, console: { warn() {}, error() {} }, localStorage: {
      getItem: (requested) => requested === key ? JSON.stringify(data) : null,
      setItem() {}, removeItem() {},
    } };
    vm.runInNewContext(source, context);
    assert.deepEqual([...context.window.Info1LearningRecord.getEverWrongQuestionIds()], ["a"]);
    assert.equal(context.window.Info1LearningRecord.getQuestion("a").attempts, 8);
  }
  const context = { window: {}, console: { warn() {}, error() {} }, localStorage: {
    getItem() { throw Error("denied"); }, setItem() { throw Error("denied"); }, removeItem() { throw Error("denied"); },
  } };
  vm.runInNewContext(source, context);
  const api = context.window.Info1LearningRecord;
  for (let index = 0; index < 5; index += 1) api.recordAnswer(`q${index}`, false);
  assert.equal(isWeaknessUnlocked(api.getEverWrongQuestionIds()), true);
  assert.equal(api.clear(), false);
  assert.equal(isWeaknessUnlocked(api.getEverWrongQuestionIds()), false);
});

test("weighted sampling is proportional, equal weights tie equally, without normal decay", () => {
  const questions = ["a", "b", "c"].map((id) => ({ id, field_ids: ["field"] }));
  const weights = new Map([["a", 1], ["b", 1], ["c", 2]]);
  const tally = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 1000; i += 1) {
    const [chosen] = selectWeaknessQuestionSet({ questions, count: 1, weights, random: () => (i + 0.5) / 1000,
      attemptCounts: new Map([["a", 9999]]), attemptStatsAvailable: true, getAnsweredAt: () => Date.now() });
    tally[chosen.id] += 1;
  }
  assert.deepEqual(tally, { a: 250, b: 250, c: 500 });
});

test("short pools never add zero-weight questions or duplicates", () => {
  const questions = ["a", "b", "c", "d"].map((id) => ({ id, field_ids: ["field"] }));
  for (const count of [0, 1, 3, 8]) {
    const chosen = selectWeaknessQuestionSet({ questions: [...questions, questions[0]], count,
      weights: new Map([["c", 1]]), selectedFieldIds: ["field"], fieldOrder: ["field"], random: () => 0 });
    assert.equal(chosen.length, Math.min(count, 1));
    assert.equal(new Set(chosen.map((question) => question.id)).size, chosen.length);
    if (count > 0) assert.equal(chosen[0].id, "c");
    assert.ok(chosen.every((question) => questions.includes(question)));
  }
  assert.deepEqual(selectWeaknessQuestionSet({ questions: [], count: 5, weights: new Map() }), []);
  assert.equal(selectWeaknessQuestionSet({ questions, count: 5, weights: new Map() }).length, 0);
});

test("isWeaknessUnlocked supports numeric target counts, Maps, and combined AND checks", () => {
  assert.equal(isWeaknessUnlocked(4), false);
  assert.equal(isWeaknessUnlocked(5), true);
  assert.equal(isWeaknessUnlocked(NaN), false);
  assert.equal(isWeaknessUnlocked(new Map([["a", 1], ["b", 1], ["c", 1], ["d", 1], ["e", 0], ["f", -0.2]])), false);
  assert.equal(isWeaknessUnlocked(new Map([["a", 0.1], ["b", 0.2], ["c", 0.3], ["d", 0.4], ["e", 0.5]])), true);
  // Combined AND check: both target count and ever-wrong count must be >= 5
  const fiveTargets = new Map([["a", 0.1], ["b", 0.2], ["c", 0.3], ["d", 0.4], ["e", 0.5]]);
  assert.equal(isWeaknessUnlocked(fiveTargets, ["w1", "w2", "w3", "w4"]), false);
  assert.equal(isWeaknessUnlocked(new Map([["a", 0.1], ["b", 0.2]]), ["w1", "w2", "w3", "w4", "w5"]), false);
  assert.equal(isWeaknessUnlocked(fiveTargets, ["w1", "w2", "w3", "w4", "w5"]), true);
});

test("hub dampening scales incoming rank-weighted 1-hop and 2-hop propagation by sqrt(limit/inDegree) only when inDegree > limit", () => {
  const sources = Array.from({ length: 10 }, (_, i) => `s${i}`);
  const ids = [...sources, "hub", "normal", "tail"];
  const similarData = {
    s0: { top5: ["hub", "normal"] },
    s1: { top5: ["hub"] },
    s2: { top5: ["hub"] },
    s3: { top5: ["hub"] },
    s4: { top5: ["hub"] },
    s5: { top5: ["hub"] },
    s6: { top5: ["hub"] },
    s7: { top5: ["hub"] },
    s8: { top5: ["hub"] },
    s9: { top5: ["hub"] },
    hub: { top5: ["tail"] },
    normal: { top5: ["tail"] },
  };
  const { directWeights, secondWeights } = buildWeaknessWeights({
    questionIds: ids,
    answeredQuestionIds: ["s0"],
    getRecord: (id) => (id === "s0" ? record(1, 0, false) : record()),
    similarData,
  });
  // s0 sends rank weight 5/9 to hub (inDegree=10 -> scaled by sqrt(5/10)) and 4/9 to normal (inDegree=1 -> unscaled).
  close(directWeights.get("normal"), 4 / 9);
  close(directWeights.get("hub"), (5 / 9) * Math.sqrt(5 / 10));
  // tail has inDegree=2 (<= 5), so it receives undamped sum from damped hub + undamped normal.
  close(secondWeights.get("tail"), (4 / 9) + (5 / 9) * Math.sqrt(5 / 10));
});

test("full real network has five valid directed neighbors and hub-damped rank-weighted computation stays bounded", () => {
  const questions = JSON.parse(readFileSync(new URL("../data/questions/completed_questions.json", import.meta.url)));
  const similarData = JSON.parse(readFileSync(new URL("../data/questions/similar_questions_compact.json", import.meta.url)));
  const ids = questions.map((question) => question.id);
  const valid = new Set(ids);
  const inDegrees = new Map(ids.map((id) => [id, 0]));
  for (const id of ids) {
    assert.equal(similarData[id].top5.length, 5);
    assert.equal(new Set(similarData[id].top5).size, 5);
    assert.ok(similarData[id].top5.every((neighbor) => valid.has(neighbor)));
    for (const neighbor of similarData[id].top5) {
      inDegrees.set(neighbor, inDegrees.get(neighbor) + 1);
    }
  }
  const { directWeights, propagatedWeights, weights } = buildWeaknessWeights({
    questionIds: ids,
    everWrongQuestionIds: ids,
    getRecord: () => record(1, 0, false),
    similarData,
  });
  const totalPropagated = [...propagatedWeights.values()].reduce((sum, weight) => sum + weight, 0);
  assert.ok(totalPropagated > ids.length * 0.3 && totalPropagated < ids.length);
  assert.equal(weights.size, ids.length);
  const topHubId = [...inDegrees.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const topHubDegree = inDegrees.get(topHubId);
  assert.ok(topHubDegree > 5);
  let expectedRawIncoming = 0;
  for (const id of ids) {
    const rank = similarData[id].top5.indexOf(topHubId);
    if (rank >= 0) expectedRawIncoming += (5 - rank) / 15;
  }
  close(directWeights.get(topHubId), expectedRawIncoming * Math.sqrt(5 / topHubDegree));
});

test("quantile weakness selection partitions only positive-weight candidates easy-to-hard", () => {
  const questions = ["zero-hi", "easy", "mid", "hard", "zero-lo"].map((id) => ({ id, field_ids: ["field"] }));
  const weights = new Map([["zero-hi", 0], ["easy", 1], ["mid", 1], ["hard", 1], ["zero-lo", 0]]);
  const accuracy = new Map([["zero-hi", 100], ["easy", 90], ["mid", 60], ["hard", 30], ["zero-lo", 10]]);
  const selected = selectWeaknessQuestionSet({
    questions,
    count: 3,
    weights,
    getAccuracy: (question) => accuracy.get(question.id),
    random: () => 0,
  });
  assert.deepEqual(selected.map((question) => question.id), ["easy", "mid", "hard"]);
});

test("quantile weakness selection honors weakness weights inside each accuracy bucket", () => {
  const questions = ["e1", "e2", "h1", "h2"].map((id) => ({ id, field_ids: ["field"] }));
  const weights = new Map([["e1", 1], ["e2", 3], ["h1", 3], ["h2", 1]]);
  const accuracy = new Map([["e1", 90], ["e2", 80], ["h1", 40], ["h2", 30]]);
  const tally = { first: { e1: 0, e2: 0 }, second: { h1: 0, h2: 0 } };
  for (let i = 0; i < 100; i += 1) {
    const r = (i + 0.5) / 100;
    const [first, second] = selectWeaknessQuestionSet({
      questions,
      count: 2,
      weights,
      getAccuracy: (question) => accuracy.get(question.id),
      random: () => r,
    });
    tally.first[first.id] += 1;
    tally.second[second.id] += 1;
  }
  assert.deepEqual(tally, { first: { e1: 25, e2: 75 }, second: { h1: 75, h2: 25 } });
});

test("quantile weakness selection handles short pools, ties, and omitted getAccuracy fallback", () => {
  const questions = ["a", "b", "c", "d"].map((id) => ({ id, field_ids: ["field"] }));
  const weights = new Map([["a", 1], ["b", 1], ["c", 1], ["d", 1]]);
  const accuracy = new Map([["a", 75], ["b", 75], ["c", 75], ["d", 50]]);

  // positive.length <= count returns all positive candidates sorted easy-to-hard
  const all = selectWeaknessQuestionSet({
    questions,
    count: 10,
    weights,
    getAccuracy: (question) => accuracy.get(question.id),
    random: () => 0,
  });
  assert.equal(all.length, 4);
  assert.equal(new Set(all.map((q) => q.id)).size, 4);
  assert.equal(all[3].id, "d");

  // tie shuffling produces different orderings across RNG seeds while preserving accuracy order
  const seenFirst = new Set();
  for (let seed = 0; seed < 20; seed += 1) {
    let step = 0;
    const picked = selectWeaknessQuestionSet({
      questions,
      count: 4,
      weights,
      getAccuracy: (question) => accuracy.get(question.id),
      random: () => {
        step += 1;
        return ((seed * 7 + step * 3) % 19) / 19;
      },
    });
    assert.equal(picked[3].id, "d");
    seenFirst.add(picked[0].id);
  }
  assert.ok(seenFirst.size > 1);

  // omitted getAccuracy keeps legacy unpartitioned weighted pick behavior
  const legacy = selectWeaknessQuestionSet({
    questions,
    count: 2,
    weights: new Map([["a", 1], ["b", 1], ["c", 1], ["d", 1]]),
    random: () => 0,
  });
  assert.deepEqual(legacy.map((q) => q.id), ["a", "b"]);
});

test("quantile weakness selection caps rounds at 10 buckets and re-partitions remaining pool", () => {
  // 30 positive questions, count=15 -> 10 quantiles + 5 quantiles on remaining 20
  const pool30 = Array.from({ length: 30 }, (_, index) => ({ id: `w${String(index).padStart(2, "0")}`, field_ids: ["field"] }));
  const weights30 = new Map(pool30.map((item) => [item.id, 1]));
  const accuracy30 = new Map(pool30.map((item, index) => [item.id, 100 - index * 2]));
  const picked15 = selectWeaknessQuestionSet({
    questions: [...pool30].reverse(),
    count: 15,
    weights: weights30,
    getAccuracy: (item) => accuracy30.get(item.id),
    random: () => 0,
  });
  assert.equal(picked15.length, 15);
  assert.equal(new Set(picked15.map((item) => item.id)).size, 15);
  const rates15 = picked15.map((item) => accuracy30.get(item.id));
  for (let i = 1; i < 10; i += 1) {
    assert.ok(rates15[i - 1] > rates15[i], `round 1 order broken at ${i}`);
  }
  assert.ok(rates15[10] > rates15[9], "round 2 did not reset");
  for (let i = 11; i < 15; i += 1) {
    assert.ok(rates15[i - 1] > rates15[i], `round 2 order broken at ${i}`);
  }
  assert.deepEqual(
    picked15.map((item) => item.id),
    [
      "w00", "w03", "w06", "w09", "w12", "w15", "w18", "w21", "w24", "w27",
      "w01", "w07", "w13", "w19", "w25",
    ],
  );

  // 25 positive questions, count=25 -> 3 rounds: 10 + 10 + 5
  const pool25 = Array.from({ length: 25 }, (_, index) => ({ id: `x${String(index).padStart(2, "0")}`, field_ids: ["field"] }));
  const weights25 = new Map(pool25.map((item) => [item.id, 1]));
  const accuracy25 = new Map(pool25.map((item, index) => [item.id, 100 - index * 3]));
  const picked25 = selectWeaknessQuestionSet({
    questions: [...pool25].reverse(),
    count: 25,
    weights: weights25,
    getAccuracy: (item) => accuracy25.get(item.id),
    random: () => 0,
  });
  assert.equal(picked25.length, 25);
  assert.equal(new Set(picked25.map((item) => item.id)).size, 25);
  const rates25 = picked25.map((item) => accuracy25.get(item.id));
  for (const [start, end] of [[0, 10], [10, 20], [20, 25]]) {
    for (let i = start + 1; i < end; i += 1) {
      assert.ok(rates25[i - 1] > rates25[i], `round [${start},${end}) broken at ${i}`);
    }
  }
  assert.ok(rates25[10] > rates25[9]);
  assert.ok(rates25[20] > rates25[19]);
});

test("weakness selection suppresses similar neighbors picked earlier in the same session", () => {
  const questions = ["a", "a_sim", "other"].map((id) => ({ id, field_ids: ["field"] }));
  const weights = new Map([["a", 1], ["a_sim", 1], ["other", 1]]);
  const accuracy = new Map([["a", 90], ["a_sim", 50], ["other", 40]]);
  const similarData = { a: { top5: ["a_sim"] } };

  // Bucket 0: [a], Bucket 1: [a_sim, other].
  // After picking 'a', 'a_sim' weight becomes 0.15 vs 'other' 1.0 -> threshold = 0.15/1.15 ≈ 0.1304
  const [first, second] = selectWeaknessQuestionSet({
    questions,
    count: 2,
    weights,
    getAccuracy: (q) => accuracy.get(q.id),
    similarData,
    random: () => 0.3,
  });
  assert.equal(first.id, "a");
  assert.equal(second.id, "other");
});

test("weakness selection applies calculation limit and high-ratio relaxation", () => {
  const questions = [
    { id: "c1", field_ids: ["field"], difficulty: "calculation_basic" },
    { id: "n1", field_ids: ["field"], difficulty: "basic" },
    { id: "c2", field_ids: ["field"], difficulty: "calculation_basic" },
    { id: "n2", field_ids: ["field"], difficulty: "basic" },
    { id: "c3", field_ids: ["field"], difficulty: "calculation_basic" },
    { id: "n3", field_ids: ["field"], difficulty: "basic" },
    { id: "n4", field_ids: ["field"], difficulty: "basic" },
    { id: "n5", field_ids: ["field"], difficulty: "basic" },
    { id: "n6", field_ids: ["field"], difficulty: "basic" },
    { id: "n7", field_ids: ["field"], difficulty: "basic" },
  ];
  const weights = new Map(questions.map((q) => [q.id, 1]));
  // 3/10 = 30% <= 40% -> maxCalcCount = max(1, floor(5/5)) = 1
  const limited = selectWeaknessQuestionSet({
    questions,
    count: 5,
    weights,
    limitCalculation: true,
    random: () => 0,
  });
  assert.equal(limited.filter((q) => q.difficulty === "calculation_basic").length, 1);

  // High calc ratio (>40%) -> no consecutive calc allowed, cap relaxed
  const highCalc = [
    { id: "c1", field_ids: ["field"], difficulty: "calculation_basic" },
    { id: "c2", field_ids: ["field"], difficulty: "calculation_basic" },
    { id: "c3", field_ids: ["field"], difficulty: "calculation_basic" },
    { id: "n1", field_ids: ["field"], difficulty: "basic" },
    { id: "n2", field_ids: ["field"], difficulty: "basic" },
  ];
  const highPicked = selectWeaknessQuestionSet({
    questions: highCalc,
    count: 4,
    weights: new Map(highCalc.map((q) => [q.id, 1])),
    limitCalculation: true,
    random: () => 0,
  });
  for (let i = 1; i < highPicked.length; i += 1) {
    assert.ok(
      !(highPicked[i - 1].difficulty === "calculation_basic" && highPicked[i].difficulty === "calculation_basic"),
    );
  }
  assert.equal(highPicked.filter((q) => q.difficulty === "calculation_basic").length, 2);
});

test("weakness selection forwards quantileExponent to accuracy bucketing", () => {
  const pool = Array.from({ length: 10 }, (_, index) => ({
    id: `q${index}`,
    field_ids: ["field"],
  }));
  const weights = new Map(pool.map((q) => [q.id, 1]));
  const accuracy = new Map(pool.map((q, index) => [q.id, 100 - index * 10]));

  const easyTilted = selectWeaknessQuestionSet({
    questions: pool,
    count: 5,
    weights,
    getAccuracy: (q) => accuracy.get(q.id),
    quantileExponent: 1.5,
    random: () => 0,
  });
  const hardTilted = selectWeaknessQuestionSet({
    questions: pool,
    count: 5,
    weights,
    getAccuracy: (q) => accuracy.get(q.id),
    quantileExponent: 0.65,
    random: () => 0,
  });
  const avg = (arr) => arr.reduce((sum, q) => sum + accuracy.get(q.id), 0) / arr.length;
  assert.ok(avg(easyTilted) > avg(hardTilted));
});
