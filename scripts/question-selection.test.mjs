import assert from "node:assert/strict";
import test from "node:test";

import {
  QUESTION_SELECTION_CONFIG,
  addSessionSimilarNeighbors,
  assignQuestionToSelectionField,
  buildQuestionSelectionWeights,
  calculateAttemptWeight,
  calculateQuantileExponent,
  calculateStaleWrongWeight,
  calculateWeaknessBoostWeight,
  createCalculationLimiter,
  filterCandidatesByCalculationLimit,
  getRecentAnsweredQuestionIds,
  getStaleWrongQuestionIds,
  getStaleWrongWeights,
  getWrongSimilarQuestionIds,
  groupQuestionsBySelectionField,
  medianOfPositiveValues,
  partitionQuestionsByAccuracyQuantiles,
  selectWeightedQuestionSet,
  weightedPickOne,
} from "../app/question-selection.js";

const DAY = 24 * 60 * 60 * 1000;
const FIELD_ORDER = ["a", "b", "c"];

test("正の回答回数だけから中央値を求める", () => {
  assert.equal(medianOfPositiveValues([2, 4, 8, 10]), 6);
});

test("中央値の計算から0回を除く", () => {
  assert.equal(medianOfPositiveValues([0, 0, 3, 9]), 6);
});

test("分野内の全問題が0回なら回答回数補正はすべて1になる", () => {
  const questions = [question("a1", "a"), question("a2", "a")];
  const { fieldByQuestionId } = groupQuestionsBySelectionField({
    questions,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
  });
  const { weights } = buildQuestionSelectionWeights({
    questions,
    fieldByQuestionId,
    attemptCounts: new Map([["a1", 0], ["a2", 0]]),
    attemptStatsAvailable: true,
  });
  assert.deepEqual(
    [...weights.values()].map((value) => value.attemptWeight),
    [1, 1],
  );
});

test("0回の問題は新規問題として高い回答回数補正を受ける", () => {
  const weight = calculateAttemptWeight({ attempts: 0, fieldMedian: 16 });
  assert.ok(weight > 1);
});

test("回答回数補正は30回以下だけ1.0超〜1.75で優先し31回以上は1になる", () => {
  assert.equal(calculateAttemptWeight({ attempts: 0, fieldMedian: 100 }), 1.75);
  assert.ok(calculateAttemptWeight({ attempts: 10, fieldMedian: 100 }) > 1);
  assert.ok(calculateAttemptWeight({ attempts: 30, fieldMedian: 100 }) > 1);
  assert.equal(calculateAttemptWeight({ attempts: 31, fieldMedian: 100 }), 1);
  assert.equal(calculateAttemptWeight({ attempts: 1_000_000_000, fieldMedian: 1 }), 1);
});

test("統計を利用できない場合は回答回数補正が1になる", () => {
  assert.equal(
    calculateAttemptWeight({
      attempts: 0,
      fieldMedian: 100,
      statsAvailable: false,
    }),
    1,
  );
});

test("30日以内の回答済み問題は割合上限なしで抑制対象になる", () => {
  const now = Date.UTC(2026, 6, 30);
  const questions = Array.from({ length: 10 }, (_, index) => question(`q${index}`, "a"));
  const recent = getRecentAnsweredQuestionIds({
    questions,
    getAnsweredAt: () => now - 15 * DAY,
    now,
  });
  assert.equal(recent.size, 10);
});

test("30日より古い問題は抑制対象にならない", () => {
  const now = Date.UTC(2026, 6, 30);
  const recent = getRecentAnsweredQuestionIds({
    questions: [question("old", "a"), question("edge", "a")],
    getAnsweredAt: (item) => (item.id === "old" ? now - 30 * DAY - 1 : now - 30 * DAY),
    now,
  });
  assert.deepEqual([...recent], ["edge"]);
});

test("直近問題の補正倍率は0.25になる", () => {
  const questions = [question("recent", "a")];
  const fieldByQuestionId = new Map([["recent", "a"]]);
  const { weights } = buildQuestionSelectionWeights({
    questions,
    fieldByQuestionId,
    recentQuestionIds: new Set(["recent"]),
  });
  assert.equal(weights.get("recent").recentWeight, QUESTION_SELECTION_CONFIG.RECENT_ANSWER_WEIGHT);
});

test("30日以内の問題が少ない場合は古い問題で補わない", () => {
  const now = Date.UTC(2026, 6, 30);
  const questions = Array.from({ length: 30 }, (_, index) => question(`q${index}`, "a"));
  const recent = getRecentAnsweredQuestionIds({
    questions,
    getAnsweredAt: (item) => (
      item.id === "q0" || item.id === "q1"
        ? now - 10 * DAY
        : now - 31 * DAY
    ),
    now,
  });
  assert.deepEqual([...recent].sort(), ["q0", "q1"]);
});

test("未来時刻や不正な回答日時は抑制対象にならない", () => {
  const now = Date.UTC(2026, 6, 30);
  const recent = getRecentAnsweredQuestionIds({
    questions: [question("future", "a"), question("zero", "a"), question("ok", "a")],
    getAnsweredAt: (item) => (
      item.id === "future" ? now + DAY
        : item.id === "zero" ? 0
          : now - DAY
    ),
    now,
  });
  assert.deepEqual([...recent], ["ok"]);
});

test("分野抽選は残り候補数に比例する", () => {
  const selected = selectWeightedQuestionSet({
    questions: [
      question("a1", "a"),
      question("a2", "a"),
      question("a3", "a"),
      question("b1", "b"),
    ],
    count: 1,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    random: sequenceRandom([0.60, 0]),
  });
  assert.equal(selected[0].field_ids[0], "a");
});

test("分野を均等抽選せず候補が多い分野を確率区間どおり選ぶ", () => {
  const selected = selectWeightedQuestionSet({
    questions: [
      question("a1", "a"),
      question("b1", "b"),
      question("b2", "b"),
      question("b3", "b"),
    ],
    count: 1,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    random: sequenceRandom([0.40, 0]),
  });
  assert.equal(selected[0].field_ids[0], "b");
});

test("分野内抽選は最終重みに従う", () => {
  const selected = selectWeightedQuestionSet({
    questions: [question("new", "a"), question("frequent", "a")],
    count: 1,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    attemptCounts: new Map([["new", 0], ["frequent", 100]]),
    attemptStatsAvailable: true,
    random: sequenceRandom([0, 0.60]),
  });
  assert.equal(selected[0].id, "new");
});

test("最終重みは回答回数補正と直近回答補正の積になる", () => {
  const questions = [question("q", "a")];
  const { weights } = buildQuestionSelectionWeights({
    questions,
    fieldByQuestionId: new Map([["q", "a"]]),
    attemptCounts: new Map([["q", 0]]),
    attemptStatsAvailable: true,
    recentQuestionIds: new Set(["q"]),
  });
  const weight = weights.get("q");
  assert.equal(weight.finalWeight, weight.attemptWeight * weight.recentWeight);
});

test("同一問題セット内で同じ問題を重複させない", () => {
  const questions = [question("q1", "a"), question("q2", "a"), question("q3", "b")];
  const selected = selectWeightedQuestionSet({
    questions,
    count: 3,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    random: () => 0,
  });
  assert.equal(new Set(selected.map((item) => item.id)).size, selected.length);
});

test("候補数より多い出題数を要求しても候補数で安全に終了する", () => {
  const selected = selectWeightedQuestionSet({
    questions: [question("q1", "a"), question("q2", "b")],
    count: 50,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    random: () => 0.5,
  });
  assert.equal(selected.length, 2);
});

test("不正な重みでは均等抽選へ戻る", () => {
  const selected = weightedPickOne(["first", "second"], {
    getWeight: (item) => (item === "first" ? Number.NaN : -1),
    random: () => 0.75,
  });
  assert.equal(selected, "second");
});

test("固定乱数では抽選結果を再現できる", () => {
  const options = {
    questions: [
      question("a1", "a"),
      question("a2", "a"),
      question("b1", "b"),
      question("b2", "b"),
    ],
    count: 3,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
  };
  const first = selectWeightedQuestionSet({
    ...options,
    random: sequenceRandom([0.1, 0.8, 0.9, 0.2, 0.4, 0.6]),
  });
  const second = selectWeightedQuestionSet({
    ...options,
    random: sequenceRandom([0.1, 0.8, 0.9, 0.2, 0.4, 0.6]),
  });
  assert.deepEqual(first.map((item) => item.id), second.map((item) => item.id));
});

test("field_idsの主分野が未選択なら決定的なフォールバックを使う", () => {
  const item = question("q", "c");
  const options = {
    question: item,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
  };
  assert.equal(assignQuestionToSelectionField(options), "a");
  assert.equal(assignQuestionToSelectionField(options), "a");
});

test("field_idsの主分野が選択中ならその分野へ割り当てる", () => {
  assert.equal(
    assignQuestionToSelectionField({
      question: question("q", "b"),
      selectedFieldIds: ["a", "b", "c"],
      fieldOrder: FIELD_ORDER,
    }),
    "b",
  );
});

test("旧fieldsは抽選用分野の判定に使用しない", () => {
  const warnings = [];
  assert.equal(
    assignQuestionToSelectionField({
      question: { id: "q", field_ids: ["c"], fields: ["b"] },
      selectedFieldIds: ["a", "b"],
      fieldOrder: FIELD_ORDER,
      onWarning: (message) => warnings.push(message),
    }),
    "a",
  );
  assert.equal(warnings.length, 1);
});

test("partitionQuestionsByAccuracyQuantiles distributes remainders evenly in descending order", () => {
  const questions = Array.from({ length: 7 }, (_, index) => question(`q${index}`, "a"));
  const accuracy = new Map(questions.map((item, index) => [item.id, (7 - index) * 10]));
  const buckets = partitionQuestionsByAccuracyQuantiles({
    questions: [...questions].reverse(),
    count: 5,
    getAccuracy: (item) => accuracy.get(item.id),
    random: () => 0,
  });
  assert.deepEqual(buckets.map((bucket) => bucket.length), [1, 1, 2, 1, 2]);
  assert.deepEqual(
    buckets.map((bucket) => bucket.map((item) => item.id)),
    [["q0"], ["q1"], ["q2", "q3"], ["q4"], ["q5", "q6"]],
  );
});

test("partitionQuestionsByAccuracyQuantiles handles M <= count, count=1, count=0, and tie shuffling", () => {
  const questions = [question("a", "a"), question("b", "a"), question("c", "a"), question("d", "a")];
  const accuracy = new Map([["a", 75], ["b", 75], ["c", 75], ["d", 50]]);

  assert.deepEqual(
    partitionQuestionsByAccuracyQuantiles({ questions, count: 0, getAccuracy: (item) => accuracy.get(item.id) }),
    [],
  );
  assert.deepEqual(
    partitionQuestionsByAccuracyQuantiles({ questions, count: 1, getAccuracy: (item) => accuracy.get(item.id), random: () => 0 })
      .map((bucket) => bucket.length),
    [4],
  );
  const full = partitionQuestionsByAccuracyQuantiles({
    questions,
    count: 10,
    getAccuracy: (item) => accuracy.get(item.id),
    random: () => 0,
  });
  assert.equal(full.length, 4);
  assert.deepEqual(full[3].map((item) => item.id), ["d"]);

  const seenFirst = new Set();
  for (let seed = 0; seed < 20; seed += 1) {
    let step = 0;
    const buckets = partitionQuestionsByAccuracyQuantiles({
      questions,
      count: 4,
      getAccuracy: (item) => accuracy.get(item.id),
      random: () => {
        step += 1;
        return ((seed * 7 + step * 3) % 19) / 19;
      },
    });
    assert.equal(buckets[3][0].id, "d");
    seenFirst.add(buckets[0][0].id);
  }
  assert.ok(seenFirst.size > 1);
});

test("selectWeightedQuestionSet with getAccuracy picks one question per quantile easy-to-hard using exact rates", () => {
  const questions = [
    question("hard", "a"),
    question("mid_lo", "a"),
    question("mid_hi", "a"),
    question("easy", "a"),
  ];
  const accuracy = new Map([
    ["easy", 90],
    ["mid_hi", 66.8],
    ["mid_lo", 66.6],
    ["hard", 30],
  ]);
  const selected = selectWeightedQuestionSet({
    questions,
    count: 4,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    getAccuracy: (item) => accuracy.get(item.id),
    random: () => 0,
  });
  assert.deepEqual(selected.map((item) => item.id), ["easy", "mid_hi", "mid_lo", "hard"]);
});

test("selectWeightedQuestionSet with getAccuracy computes fieldMedians on the whole pool", () => {
  const now = Date.UTC(2026, 11, 29);
  const questions = [
    question("e_unseen", "a"),
    question("e_mid", "a"),
    question("h_heavy_0", "a"),
    question("h_heavy_1", "a"),
    question("h_heavy_2", "a"),
    question("h_heavy_3", "a"),
  ];
  // Whole pool positive attempts: [2, 100, 100, 100, 100] -> median = 100.
  // Bucket 0 (top 3): e_unseen (0), e_mid (2), h_heavy_0 (100) -> per-bucket median would be 51.
  const accuracy = new Map([
    ["e_unseen", 95],
    ["e_mid", 90],
    ["h_heavy_0", 80],
    ["h_heavy_1", 30],
    ["h_heavy_2", 20],
    ["h_heavy_3", 10],
  ]);
  const attemptCounts = new Map([
    ["e_unseen", 0],
    ["e_mid", 2],
    ["h_heavy_0", 100],
    ["h_heavy_1", 100],
    ["h_heavy_2", 100],
    ["h_heavy_3", 100],
  ]);
  const answeredAt = new Map([
    ["e_mid", now - 20 * DAY],
    ["h_heavy_0", now - 10 * DAY],
  ]);

  const { fieldByQuestionId } = groupQuestionsBySelectionField({
    questions,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
  });
  const wholeRecent = getRecentAnsweredQuestionIds({
    questions,
    getAnsweredAt: (item) => answeredAt.get(item.id) ?? null,
    now,
  });
  assert.deepEqual([...wholeRecent].sort(), ["e_mid", "h_heavy_0"]);

  const { fieldMedians, weights: wholeWeights } = buildQuestionSelectionWeights({
    questions,
    fieldByQuestionId,
    attemptCounts,
    attemptStatsAvailable: true,
    recentQuestionIds: wholeRecent,
  });
  assert.equal(fieldMedians.get("a"), 100);

  const wUnseen = wholeWeights.get("e_unseen").finalWeight;
  const wMid = wholeWeights.get("e_mid").finalWeight;
  const wHeavy = wholeWeights.get("h_heavy_0").finalWeight;
  const total = wUnseen + wMid + wHeavy;
  const probe = (wUnseen + wMid * 0.99) / total;

  const [firstPicked] = selectWeightedQuestionSet({
    questions,
    count: 2,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    attemptCounts,
    attemptStatsAvailable: true,
    getAnsweredAt: (item) => answeredAt.get(item.id) ?? null,
    getAccuracy: (item) => accuracy.get(item.id),
    now,
    random: sequenceRandom([0, probe, 0, 0]),
  });
  assert.equal(firstPicked.id, "e_mid");
});

test("selectWeightedQuestionSet with getAccuracy respects bucket field counts, avoids duplicates, and falls back when omitted", () => {
  const questions = [
    question("e_a", "a"),
    question("e_b1", "b"),
    question("e_b2", "b"),
    question("e_b3", "b"),
    question("h_a1", "a"),
    question("h_a2", "a"),
    question("h_a3", "a"),
    question("h_b", "b"),
  ];
  const accuracy = new Map([
    ["e_a", 95],
    ["e_b1", 94],
    ["e_b2", 93],
    ["e_b3", 92],
    ["h_a1", 30],
    ["h_a2", 29],
    ["h_a3", 28],
    ["h_b", 27],
  ]);

  // Bucket 0 has 1 'a' and 3 'b'; random 0.40 picks 'b'.
  // Bucket 1 has 3 'a' and 1 'b'; random 0.40 picks 'a'.
  const picked = selectWeightedQuestionSet({
    questions,
    count: 2,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    getAccuracy: (item) => accuracy.get(item.id),
    random: sequenceRandom([0.40, 0, 0.40, 0]),
  });
  assert.equal(picked[0].field_ids[0], "b");
  assert.equal(picked[1].field_ids[0], "a");

  // Asking for more than M returns all M without duplicates
  const all = selectWeightedQuestionSet({
    questions,
    count: 50,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    getAccuracy: (item) => accuracy.get(item.id),
    random: () => 0,
  });
  assert.equal(all.length, questions.length);
  assert.equal(new Set(all.map((item) => item.id)).size, questions.length);

  // Omitted getAccuracy keeps unpartitioned selection (random=0 picks first field 'a' first)
  const fallback = selectWeightedQuestionSet({
    questions,
    count: 2,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    random: () => 0,
  });
  assert.equal(fallback[0].id, "e_a");
  assert.equal(fallback[1].id, "h_a1");
});

test("selectWeightedQuestionSet caps quantile rounds at MAX_QUANTILE_BUCKETS=10 and re-partitions remaining pool", () => {
  assert.equal(QUESTION_SELECTION_CONFIG.MAX_QUANTILE_BUCKETS, 10);

  // 30 questions, count=15 -> round 1 picks 10 quantiles, round 2 re-partitions remaining 20 into 5 quantiles
  const pool30 = Array.from({ length: 30 }, (_, index) => question(`q${String(index).padStart(2, "0")}`, "a"));
  const accuracy30 = new Map(pool30.map((item, index) => [item.id, 100 - index * 2]));
  const picked15 = selectWeightedQuestionSet({
    questions: [...pool30].reverse(),
    count: 15,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    getAccuracy: (item) => accuracy30.get(item.id),
    random: () => 0,
  });
  assert.equal(picked15.length, 15);
  assert.equal(new Set(picked15.map((item) => item.id)).size, 15);
  const rates15 = picked15.map((item) => accuracy30.get(item.id));
  // Round 1 (indices 0..9): strictly descending across 10 buckets
  for (let i = 1; i < 10; i += 1) {
    assert.ok(rates15[i - 1] > rates15[i], `round 1 order broken at ${i}: ${rates15[i - 1]} <= ${rates15[i]}`);
  }
  // Round 2 (indices 10..14): resets to higher accuracy than end of round 1, then strictly descending across 5 buckets
  assert.ok(rates15[10] > rates15[9], `round 2 did not reset: ${rates15[10]} <= ${rates15[9]}`);
  for (let i = 11; i < 15; i += 1) {
    assert.ok(rates15[i - 1] > rates15[i], `round 2 order broken at ${i}: ${rates15[i - 1]} <= ${rates15[i]}`);
  }
  // Exact expected picks with random=0 (first item of each bucket)
  assert.deepEqual(
    picked15.map((item) => item.id),
    [
      "q00", "q03", "q06", "q09", "q12", "q15", "q18", "q21", "q24", "q27",
      "q01", "q07", "q13", "q19", "q25",
    ],
  );

  // 25 questions, count=25 (M === count > 10) -> 3 rounds: 10 + 10 + 5
  const pool25 = Array.from({ length: 25 }, (_, index) => question(`p${String(index).padStart(2, "0")}`, "a"));
  const accuracy25 = new Map(pool25.map((item, index) => [item.id, 100 - index * 3]));
  const picked25 = selectWeightedQuestionSet({
    questions: [...pool25].reverse(),
    count: 25,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    getAccuracy: (item) => accuracy25.get(item.id),
    random: () => 0,
  });
  assert.equal(picked25.length, 25);
  assert.equal(new Set(picked25.map((item) => item.id)).size, 25);
  const rates25 = picked25.map((item) => accuracy25.get(item.id));
  for (const [start, end] of [[0, 10], [10, 20], [20, 25]]) {
    for (let i = start + 1; i < end; i += 1) {
      assert.ok(rates25[i - 1] > rates25[i], `round [${start},${end}) broken at ${i}: ${rates25[i - 1]} <= ${rates25[i]}`);
    }
  }
  assert.ok(rates25[10] > rates25[9]);
  assert.ok(rates25[20] > rates25[19]);
});

test("A2: getWrongSimilarQuestionIds boosts top5 neighbors excluding wrong IDs themselves", () => {
  const wrongSimilar = getWrongSimilarQuestionIds({
    wrongQuestionIds: ["w1", "w2"],
    similarData: {
      w1: { top5: ["w2", "n1", "n2", "n3", "n4", "n5", "ignored"] },
      w2: { top5: ["w1", "n2", "n6"] },
    },
  });
  assert.deepEqual([...wrongSimilar].sort(), ["n1", "n2", "n3", "n4", "n6"]);
});

test("A2: buildQuestionSelectionWeights applies unanswered 1.4x and wrongSimilar 1.3x weights", () => {
  const questions = [
    question("unseen", "a"),
    question("unseen_sim", "a"),
    question("answered", "a"),
  ];
  const { fieldByQuestionId } = groupQuestionsBySelectionField({
    questions,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
  });
  const { weights } = buildQuestionSelectionWeights({
    questions,
    fieldByQuestionId,
    getUserRecord: (item) => ({ attempts: item.id === "answered" ? 2 : 0 }),
    wrongSimilarQuestionIds: new Set(["unseen_sim"]),
  });
  assert.equal(weights.get("unseen").unansweredWeight, 1.4);
  assert.equal(weights.get("unseen").wrongSimilarWeight, 1);
  assert.ok(Math.abs(weights.get("unseen").finalWeight - 1.4) < 1e-12);
  assert.equal(weights.get("unseen_sim").unansweredWeight, 1.4);
  assert.equal(weights.get("unseen_sim").wrongSimilarWeight, 1.3);
  assert.ok(Math.abs(weights.get("unseen_sim").finalWeight - 1.4 * 1.3) < 1e-12);
  assert.equal(weights.get("answered").unansweredWeight, 1);
  assert.equal(weights.get("answered").finalWeight, 1);
});

test("calculateWeaknessBoostWeight maps propagated scores smoothly into [1.0, 1.3]", () => {
  assert.equal(calculateWeaknessBoostWeight(0), 1);
  assert.equal(calculateWeaknessBoostWeight(-0.2), 1);
  assert.equal(calculateWeaknessBoostWeight(undefined), 1);
  assert.ok(Math.abs(calculateWeaknessBoostWeight(0.12) - (1 + 0.3 * (1 - Math.exp(-0.12 / 0.15)))) < 1e-12);
  assert.ok(Math.abs(calculateWeaknessBoostWeight(0.30) - (1 + 0.3 * (1 - Math.exp(-0.30 / 0.15)))) < 1e-12);
  assert.ok(calculateWeaknessBoostWeight(10) > 1.299 && calculateWeaknessBoostWeight(10) <= 1.3);
});

test("calculateStaleWrongWeight ramps gradually from day 31 to cap 1.2 at day 60+", () => {
  const now = Date.UTC(2026, 11, 30);
  assert.equal(calculateStaleWrongWeight({ lastCorrect: false, answeredAt: now - 30 * DAY, now }), 1);
  assert.ok(Math.abs(calculateStaleWrongWeight({ lastCorrect: false, answeredAt: now - 31 * DAY, now }) - (1 + 0.2 * (1 / 30))) < 1e-12);
  assert.ok(Math.abs(calculateStaleWrongWeight({ lastCorrect: false, answeredAt: now - 45 * DAY, now }) - 1.1) < 1e-12);
  assert.equal(calculateStaleWrongWeight({ lastCorrect: false, answeredAt: now - 60 * DAY, now }), 1.2);
  assert.equal(calculateStaleWrongWeight({ lastCorrect: false, answeredAt: now - 90 * DAY, now }), 1.2);
  assert.equal(calculateStaleWrongWeight({ lastCorrect: true, answeredAt: now - 60 * DAY, now }), 1);
});

test("getStaleWrongWeights and buildQuestionSelectionWeights apply gradual stale-wrong ramp, weaknessScores, and separate personalWeight", () => {
  const now = Date.UTC(2026, 11, 30);
  const questions = [
    question("recent_wrong", "a"),
    question("boundary_wrong", "a"),
    question("stale_wrong_31", "a"),
    question("stale_wrong_60", "a"),
    question("stale_correct", "a"),
    question("unseen_weak", "a"),
  ];
  const records = new Map([
    ["recent_wrong", { attempts: 1, correct: 0, lastCorrect: false, answeredAt: now - 5 * DAY }],
    ["boundary_wrong", { attempts: 1, correct: 0, lastCorrect: false, answeredAt: now - 30 * DAY }],
    ["stale_wrong_31", { attempts: 1, correct: 0, lastCorrect: false, answeredAt: now - 31 * DAY }],
    ["stale_wrong_60", { attempts: 1, correct: 0, lastCorrect: false, answeredAt: now - 60 * DAY }],
    ["stale_correct", { attempts: 1, correct: 1, lastCorrect: true, answeredAt: now - 40 * DAY }],
    ["unseen_weak", { attempts: 0, correct: 0, lastCorrect: null, answeredAt: null }],
  ]);
  const getUserRecord = (item) => records.get(item.id);
  const getAnsweredAt = (item) => records.get(item.id).answeredAt;
  const recentIds = getRecentAnsweredQuestionIds({ questions, getAnsweredAt, now });
  const staleIds = getStaleWrongQuestionIds({ questions, getUserRecord, getAnsweredAt, now });
  const staleWeights = getStaleWrongWeights({ questions, getUserRecord, getAnsweredAt, now });
  assert.deepEqual([...recentIds].sort(), ["boundary_wrong", "recent_wrong"]);
  assert.deepEqual([...staleIds].sort(), ["stale_wrong_31", "stale_wrong_60"]);
  assert.ok(Math.abs(staleWeights.get("stale_wrong_31") - (1 + 0.2 * (1 / 30))) < 1e-12);
  assert.equal(staleWeights.get("stale_wrong_60"), 1.2);

  const weaknessScores = new Map([
    ["stale_wrong_60", 0.3],
    ["unseen_weak", 0.12],
    ["stale_correct", -0.2],
  ]);
  const { fieldByQuestionId } = groupQuestionsBySelectionField({
    questions,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
  });
  const { weights } = buildQuestionSelectionWeights({
    questions,
    fieldByQuestionId,
    attemptCounts: new Map([["unseen_weak", 0], ["stale_wrong_60", 50]]),
    attemptStatsAvailable: true,
    recentQuestionIds: recentIds,
    staleWrongWeights: staleWeights,
    getUserRecord,
    weaknessScores,
  });
  assert.equal(weights.get("recent_wrong").recentWeight, 0.25);
  assert.equal(weights.get("recent_wrong").staleWrongWeight, 1);
  assert.equal(weights.get("boundary_wrong").recentWeight, 0.25);
  assert.equal(weights.get("boundary_wrong").staleWrongWeight, 1);
  assert.equal(weights.get("stale_wrong_60").recentWeight, 1);
  assert.equal(weights.get("stale_wrong_60").staleWrongWeight, 1.2);
  assert.equal(weights.get("stale_wrong_60").attemptWeight, 1);
  assert.ok(Math.abs(weights.get("stale_wrong_60").weaknessBoostWeight - calculateWeaknessBoostWeight(0.3)) < 1e-12);
  assert.ok(Math.abs(weights.get("stale_wrong_60").personalWeight - 1.2 * calculateWeaknessBoostWeight(0.3)) < 1e-12);
  assert.ok(Math.abs(weights.get("stale_wrong_60").finalWeight - 1.2 * calculateWeaknessBoostWeight(0.3)) < 1e-12);
  assert.equal(weights.get("stale_correct").staleWrongWeight, 1);
  assert.equal(weights.get("stale_correct").weaknessBoostWeight, 1);
  assert.equal(weights.get("unseen_weak").unansweredWeight, 1.4);
  assert.equal(weights.get("unseen_weak").attemptWeight, 1.75);
  assert.ok(Math.abs(weights.get("unseen_weak").personalWeight - 1.4 * calculateWeaknessBoostWeight(0.12)) < 1e-12);
  assert.ok(Math.abs(weights.get("unseen_weak").finalWeight - 1.75 * weights.get("unseen_weak").personalWeight) < 1e-12);

  // Stage-1 field selection uses personalWeight (not attemptWeight)
  // Field 'a' has 1 recent answered (0.25) and field 'b' has 1 unseen (1.4): random 0.20 exceeds 0.25/1.65 (~0.1515) -> picks 'b'
  const fieldPicked = selectWeightedQuestionSet({
    questions: [question("a_recent", "a"), question("b_unseen", "b")],
    count: 1,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    getUserRecord: (item) => (
      item.id === "a_recent"
        ? { attempts: 1, correct: 1, lastCorrect: true, answeredAt: now - 5 * DAY }
        : { attempts: 0, correct: 0, lastCorrect: null, answeredAt: null }
    ),
    getAnsweredAt: (item) => (item.id === "a_recent" ? now - 5 * DAY : null),
    attemptCounts: new Map([["a_recent", 0], ["b_unseen", 50]]),
    attemptStatsAvailable: true,
    now,
    random: sequenceRandom([0.20, 0]),
  });
  assert.equal(fieldPicked[0].id, "b_unseen");

  // New question attemptWeight=1.75 in field 'a' does NOT inflate field 'a' Stage-1 share above 0.50
  const unbiasedField = selectWeightedQuestionSet({
    questions: [question("a_new", "a"), question("b_old", "b")],
    count: 1,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    getUserRecord: () => ({ attempts: 0, correct: 0, lastCorrect: null, answeredAt: null }),
    attemptCounts: new Map([["a_new", 0], ["b_old", 50]]),
    attemptStatsAvailable: true,
    now,
    random: sequenceRandom([0.55, 0]),
  });
  assert.equal(unbiasedField[0].id, "b_old");
});

test("A1: in-session similar suppression lowers both field and question weights bidirectionally and still picks when all are similar", () => {
  const questions = [
    question("a1", "a"),
    question("a1_sim", "a"),
    question("b1", "b"),
  ];
  const accuracy = new Map([["a1", 95], ["a1_sim", 50], ["b1", 40]]);
  const similarData = { a1: { top5: ["a1_sim"] } };

  // Field 'a' has a1_sim (penalized to 0.15) vs field 'b' with b1 (1.0).
  // Random 0.20 exceeds 0.15/1.15 (~0.13) so field 'b' is chosen instead of 'a'.
  const picked = selectWeightedQuestionSet({
    questions,
    count: 2,
    selectedFieldIds: ["a", "b"],
    fieldOrder: FIELD_ORDER,
    getAccuracy: (item) => accuracy.get(item.id),
    similarData,
    random: sequenceRandom([0, 0, 0.20, 0]),
  });
  assert.deepEqual(picked.map((item) => item.id), ["a1", "b1"]);

  // When all remaining candidates are similar, still picks without failing
  const allSim = selectWeightedQuestionSet({
    questions: [question("x1", "a"), question("x2", "a")],
    count: 2,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    similarData: { x1: { top5: ["x2"] } },
    random: () => 0,
  });
  assert.equal(allSim.length, 2);

  const neighborSet = new Set();
  const graph = {
    x1: { top5: ["n1", "n2", "n3", "n4", "n5", "n6"] },
    rev: { top5: ["x1"] },
  };
  addSessionSimilarNeighbors(neighborSet, "x1", graph);
  // Forward top5 (5 items) + reverse one-way edge (rev -> x1)
  assert.equal(neighborSet.size, 6);
  assert.equal(neighborSet.has("n6"), false);
  assert.equal(neighborSet.has("rev"), true);
  assert.equal(neighborSet.has("x1"), false);
});

test("A4: calculation limiter blocks consecutive calc, caps at max(1, floor(n/5)), relaxes above 40%, and falls back gracefully", () => {
  const mixed = [
    { id: "c1", field_ids: ["a"], difficulty: "calculation_basic" },
    { id: "c2", field_ids: ["a"], difficulty: "calculation_basic" },
    { id: "c3", field_ids: ["a"], difficulty: "calculation_basic" },
    ...Array.from({ length: 7 }, (_, i) => ({ id: `n${i}`, field_ids: ["a"], difficulty: "basic" })),
  ];
  const limiterLow = createCalculationLimiter({ questions: mixed, selectionCount: 5, limitCalculation: true });
  assert.equal(limiterLow.active, true);
  assert.equal(limiterLow.maxCalcCount, 1);
  assert.equal(limiterLow.highCalcRatio, false);

  const limiter10 = createCalculationLimiter({ questions: mixed, selectionCount: 10, limitCalculation: true });
  assert.equal(limiter10.maxCalcCount, 2);

  // Disabled when limitCalculation=false
  const off = createCalculationLimiter({ questions: mixed, selectionCount: 5, limitCalculation: false });
  assert.equal(off.active, false);

  // Bucket with only calc falls back gracefully
  const onlyCalc = [mixed[0], mixed[1]];
  assert.equal(
    filterCandidatesByCalculationLimit(onlyCalc, { limiter: limiterLow, lastWasCalc: true, calcPickedCount: 1 }).length,
    2,
  );

  // End-to-end: 5 questions from mixed (30% calc) -> at most 1 calc question
  const picked5 = selectWeightedQuestionSet({
    questions: mixed,
    count: 5,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    limitCalculation: true,
    random: () => 0,
  });
  assert.equal(picked5.filter((q) => q.difficulty === "calculation_basic").length, 1);

  // High calc ratio (>40%): cap relaxed, but consecutive calc still forbidden
  const highCalc = [
    { id: "c1", field_ids: ["a"], difficulty: "calculation_basic" },
    { id: "c2", field_ids: ["a"], difficulty: "calculation_basic" },
    { id: "c3", field_ids: ["a"], difficulty: "calculation_basic" },
    { id: "n1", field_ids: ["a"], difficulty: "basic" },
    { id: "n2", field_ids: ["a"], difficulty: "basic" },
  ];
  const limiterHigh = createCalculationLimiter({ questions: highCalc, selectionCount: 5, limitCalculation: true });
  assert.equal(limiterHigh.highCalcRatio, true);
  assert.equal(limiterHigh.maxCalcCount, Infinity);

  const pickedHigh = selectWeightedQuestionSet({
    questions: highCalc,
    count: 4,
    selectedFieldIds: ["a"],
    fieldOrder: FIELD_ORDER,
    limitCalculation: true,
    random: () => 0,
  });
  for (let i = 1; i < pickedHigh.length; i += 1) {
    assert.ok(
      !(pickedHigh[i - 1].difficulty === "calculation_basic" && pickedHigh[i].difficulty === "calculation_basic"),
    );
  }
  assert.equal(pickedHigh.filter((q) => q.difficulty === "calculation_basic").length, 2);
});

test("B6: calculateQuantileExponent implements 3 tiers and manual accuracy filter override", () => {
  // First visitor (<15)
  assert.equal(calculateQuantileExponent({ userAttempts: 0, userCorrect: 0 }), 1.25);
  assert.equal(calculateQuantileExponent({ userAttempts: 14, userCorrect: 14 }), 1.25);
  // Light user (15..49)
  assert.equal(calculateQuantileExponent({ userAttempts: 15, userCorrect: 15 }), 1);
  assert.equal(calculateQuantileExponent({ userAttempts: 49, userCorrect: 10 }), 1);
  // Heavy user (>=50)
  assert.equal(calculateQuantileExponent({ userAttempts: 100, userCorrect: 75 }), 1);
  assert.ok(Math.abs(calculateQuantileExponent({ userAttempts: 100, userCorrect: 85 }) - 0.75) < 1e-12);
  assert.equal(calculateQuantileExponent({ userAttempts: 100, userCorrect: 99 }), 0.65); // clamped
  assert.ok(Math.abs(calculateQuantileExponent({ userAttempts: 100, userCorrect: 65 }) - 1.25) < 1e-12);
  assert.equal(calculateQuantileExponent({ userAttempts: 100, userCorrect: 20 }), 1.5); // clamped
  // Manual accuracy filter overrides all tiers to 1
  assert.equal(calculateQuantileExponent({ userAttempts: 5, userCorrect: 0, accuracyFilterActive: true }), 1);
  assert.equal(calculateQuantileExponent({ userAttempts: 100, userCorrect: 99, accuracyFilterActive: true }), 1);
});

test("B6: warped partitionQuestionsByAccuracyQuantiles keeps every bucket non-empty and covers full pool", () => {
  const pool = Array.from({ length: 100 }, (_, index) => question(`q${String(index).padStart(2, "0")}`, "a"));
  const accuracy = new Map(pool.map((item, index) => [item.id, 100 - index]));

  for (const exp of [0.65, 1, 1.25, 1.5]) {
    const buckets = partitionQuestionsByAccuracyQuantiles({
      questions: pool,
      count: 10,
      getAccuracy: (item) => accuracy.get(item.id),
      quantileExponent: exp,
      random: () => 0,
    });
    assert.equal(buckets.length, 10);
    assert.ok(buckets.every((bucket) => bucket.length >= 1));
    assert.equal(buckets.reduce((sum, bucket) => sum + bucket.length, 0), 100);
  }

  const easyTilted = partitionQuestionsByAccuracyQuantiles({
    questions: pool,
    count: 5,
    getAccuracy: (item) => accuracy.get(item.id),
    quantileExponent: 1.5,
    random: () => 0,
  });
  const hardTilted = partitionQuestionsByAccuracyQuantiles({
    questions: pool,
    count: 5,
    getAccuracy: (item) => accuracy.get(item.id),
    quantileExponent: 0.65,
    random: () => 0,
  });
  // Easy-tilted (gamma > 1) puts fewer items in early (easy) buckets and more in late (hard) buckets -> middle buckets skewed easier
  assert.ok(easyTilted[0].length < hardTilted[0].length);
  assert.ok(easyTilted[4].length > hardTilted[4].length);
});

function question(id, fieldId) {
  return { id, field_ids: [fieldId] };
}

function sequenceRandom(values) {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}
