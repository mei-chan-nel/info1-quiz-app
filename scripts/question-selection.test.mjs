import assert from "node:assert/strict";
import test from "node:test";

import {
  QUESTION_SELECTION_CONFIG,
  assignQuestionToSelectionField,
  buildQuestionSelectionWeights,
  calculateAttemptWeight,
  getRecentAnsweredQuestionIds,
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

test("回答回数補正は0.75から1.75の範囲に収まる", () => {
  assert.equal(calculateAttemptWeight({ attempts: 1_000_000_000, fieldMedian: 1 }), 0.75);
  assert.equal(calculateAttemptWeight({ attempts: 0, fieldMedian: 1_000_000_000 }), 1.75);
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

test("直近対象数は候補数の10パーセントを切り上げる", () => {
  const now = Date.UTC(2026, 6, 20);
  const questions = Array.from({ length: 21 }, (_, index) => question(`q${String(index).padStart(2, "0")}`, "a"));
  const recent = getRecentAnsweredQuestionIds({
    questions,
    getAnsweredAt: () => now - DAY,
    now,
  });
  assert.equal(recent.size, Math.ceil(questions.length * 0.10));
});

test("7日より古い問題は直近対象にならない", () => {
  const now = Date.UTC(2026, 6, 20);
  const recent = getRecentAnsweredQuestionIds({
    questions: [question("old", "a")],
    getAnsweredAt: () => now - 7 * DAY - 1,
    now,
  });
  assert.equal(recent.size, 0);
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

test("7日以内の問題が少ない場合は古い問題で補わない", () => {
  const now = Date.UTC(2026, 6, 20);
  const questions = Array.from({ length: 30 }, (_, index) => question(`q${index}`, "a"));
  const recent = getRecentAnsweredQuestionIds({
    questions,
    getAnsweredAt: (item) => (
      item.id === "q0" || item.id === "q1"
        ? now - DAY
        : now - 8 * DAY
    ),
    now,
  });
  assert.deepEqual([...recent].sort(), ["q0", "q1"]);
});

test("同じ回答日時では問題IDが直近順の第2ソートキーになる", () => {
  const now = Date.UTC(2026, 6, 20);
  const questions = [
    question("b", "a"),
    question("a", "a"),
    ...Array.from({ length: 8 }, (_, index) => question(`z${index}`, "a")),
  ];
  const recent = getRecentAnsweredQuestionIds({
    questions,
    getAnsweredAt: () => now - DAY,
    now,
  });
  assert.deepEqual([...recent], ["a"]);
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

test("selectWeightedQuestionSet with getAccuracy computes fieldMedians and recentQuestionIds on the whole pool", () => {
  const now = Date.UTC(2026, 11, 29);
  const questions = [
    question("e_unseen", "a"),
    question("e_frequent", "a"),
    question("h_recent", "a"),
    ...Array.from({ length: 7 }, (_, index) => question(`h_old_${index}`, "a")),
  ];
  // Bucket 0 (top 5): e_unseen (95%), e_frequent (94%), h_old_0..2 (80..78)
  // Bucket 1 (bottom 5): h_recent (20%), h_old_3..6 (19..16)
  // Whole pool size = 10 -> ceil(10 * 0.10) = 1 recent question (h_recent is most recent).
  // Under per-bucket calculation, e_frequent (answered 5 days ago) would be penalized as recent in bucket 0.
  const accuracy = new Map([
    ["e_unseen", 95],
    ["e_frequent", 94],
    ["h_old_0", 80],
    ["h_old_1", 79],
    ["h_old_2", 78],
    ["h_old_3", 19],
    ["h_old_4", 18],
    ["h_old_5", 17],
    ["h_old_6", 16],
    ["h_recent", 20],
  ]);
  const attemptCounts = new Map([
    ["e_unseen", 0],
    ["e_frequent", 100],
    ["h_old_0", 0],
    ["h_old_1", 0],
    ["h_old_2", 0],
    ["h_old_3", 100],
    ["h_old_4", 100],
    ["h_old_5", 100],
    ["h_old_6", 100],
    ["h_recent", 100],
  ]);
  const answeredAt = new Map([
    ["e_frequent", now - 5 * DAY],
    ["h_recent", now - 1 * DAY],
  ]);

  const bucket0 = questions.slice(0, 5);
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
  assert.deepEqual([...wholeRecent], ["h_recent"]);

  const { weights: wholeWeights } = buildQuestionSelectionWeights({
    questions,
    fieldByQuestionId,
    attemptCounts,
    attemptStatsAvailable: true,
    recentQuestionIds: wholeRecent,
  });
  const bucket0Order = ["e_unseen", "e_frequent", "h_old_0", "h_old_1", "h_old_2"];
  const expectedTotal = bucket0Order.reduce((sum, id) => sum + wholeWeights.get(id).finalWeight, 0);
  const targetThreshold = wholeWeights.get("e_unseen").finalWeight / expectedTotal;

  // Pick a random value right inside e_frequent's interval under whole-pool weights.
  // With per-bucket weights, e_frequent would get recentWeight=0.25 and a much smaller interval.
  const probe = targetThreshold + 0.05;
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
  assert.equal(firstPicked.id, "e_frequent");
  assert.ok(bucket0.length === 5);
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
