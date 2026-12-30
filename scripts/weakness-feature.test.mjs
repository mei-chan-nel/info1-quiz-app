import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isAccuracyFilterActive, matchesAccuracyStats, normalizeAccuracyRange } from "../app/accuracy-filter.js";
import { buildWeaknessWeights, isWeaknessUnlocked, selectWeaknessQuestionSet } from "../app/weakness-selection.js";

const appSource = readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const extract = (name) => {
  const match = appSource.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?(?=\\n(?:async )?function |$)`));
  assert.ok(match, name);
  return match[0];
};
const questions = JSON.parse(readFileSync(new URL("../data/questions/completed_questions.json", import.meta.url)));
const similarData = JSON.parse(readFileSync(new URL("../data/questions/similar_questions_compact.json", import.meta.url)));
const fieldIds = ["society_security", "digital", "network", "data_db", "algorithm", "design"];

test("availability unlocks when both ever-wrong and target questions are at least five", () => {
  let selected = "weakness";
  let saved = 0;
  let wrongIds = [];
  let cachedSimilar = null;
  let targetWeights = new Map();
  const weaknessInput = { value: "weakness", disabled: true };
  const standardInput = { value: "standard", set checked(value) { if (value) selected = "standard"; } };
  const questionMode = { querySelector: (query) => query.includes(":checked")
    ? { value: selected } : query.includes("'weakness'") ? weaknessInput : standardInput };
  const note = { hidden: false };
  const label = {};
  const api = new Function("document", "questionMode", "weaknessModeLabel",
    "learningRecord", "similarQuestionsLoader", "state", "getCachedWeaknessResult",
    "isWeaknessUnlocked", "saveQuizPreferences",
    `${extract("getQuestionModeValue")}\n${extract("setCheckedRadioValue")}\n${extract("updateQuestionModeAvailability")}\nreturn {updateQuestionModeAvailability, getQuestionModeValue};`)(
    { querySelector: () => note }, questionMode, label,
    { getEverWrongQuestionIds: () => wrongIds },
    { getCachedData: () => cachedSimilar },
    { allQuestions: [{ id: "q1" }] },
    () => ({ weights: targetWeights }),
    isWeaknessUnlocked,
    () => { saved += 1; },
  );
  // < 5 ever-wrong: stays locked immediately even if targetWeights has >= 5 entries
  wrongIds = ["a", "b", "c", "d"];
  cachedSimilar = { a: { top5: [] } };
  targetWeights = new Map([["a", 0.3], ["b", 0.2], ["c", 0.2], ["d", 0.1], ["e", 0.1]]);
  api.updateQuestionModeAvailability();
  assert.equal(weaknessInput.disabled, true);
  assert.equal(note.hidden, false);
  assert.equal(selected, "standard");
  assert.equal(saved, 1);
  assert.equal(label.textContent, "🔒 苦手重点");

  // >= 5 ever-wrong but similarData not loaded yet: disables UI without wiping saved weakness preference
  selected = "weakness";
  wrongIds = ["a", "b", "c", "d", "e"];
  cachedSimilar = null;
  api.updateQuestionModeAvailability();
  assert.equal(weaknessInput.disabled, true);
  assert.equal(api.getQuestionModeValue(), "weakness");
  assert.equal(saved, 1);

  // >= 5 ever-wrong AND >= 5 target questions: unlocks
  cachedSimilar = { a: { top5: [] } };
  targetWeights = new Map([["a", 0.3], ["b", 0.2], ["c", 0.2], ["d", 0.1], ["e", 0.1]]);
  api.updateQuestionModeAvailability();
  assert.equal(weaknessInput.disabled, false);
  assert.equal(note.hidden, true);
  assert.equal(label.textContent, "苦手重点");
  assert.equal(api.getQuestionModeValue(), "weakness");

  // Target count drops below 5: closes and resets to standard with save
  targetWeights = new Map([["a", 0.3], ["b", 0.2], ["c", 0.2], ["d", 0.1]]);
  api.updateQuestionModeAvailability();
  assert.equal(weaknessInput.disabled, true);
  assert.equal(note.hidden, false);
  assert.equal(label.textContent, "🔒 苦手重点");
  assert.equal(api.getQuestionModeValue(), "standard");
  assert.equal(saved, 2);
});

test("start screen puts learning summary above details without summary text, and nests fields first inside details", () => {
  const html = readFileSync(new URL("../app/index.html", import.meta.url), "utf8");
  const details = html.match(/<details class="advanced-settings"[\s\S]*?<\/details>/)[0];
  const recordCard = html.match(/<section class="start-record-card"[\s\S]*?<\/section>/)[0];
  assert.ok(!html.includes('id="advancedSettingsSummary"'));
  assert.ok(recordCard.includes('id="startStreakText"'));
  assert.ok(recordCard.includes('id="startRecordButton"'));
  assert.ok(recordCard.includes('id="startSolvedText"'));
  assert.ok(recordCard.includes('id="startAccuracyText"'));
  assert.ok(recordCard.includes('id="startProgressBar"'));
  assert.ok(html.indexOf('id="startRecordSummary"') < html.indexOf('id="advancedSettings"'));
  assert.ok(details.indexOf('id="fieldHeading"') > 0);
  assert.ok(details.indexOf('id="fieldHeading"') < details.indexOf('id="questionModeHeading"'));
  assert.ok(details.indexOf('id="questionModeHeading"') < details.indexOf('id="answerModeHeading"'));
  assert.ok(details.indexOf('id="answerModeHeading"') < details.indexOf('id="calcHeading"'));
  assert.ok(details.indexOf('id="calcHeading"') < details.indexOf('id="accuracyHeading"'));
  assert.ok(details.includes('id="accuracyRangeShare"'));
  assert.ok(!details.includes('id="startRecordButton"'));
});

test("all six fields, four answer filters and three calculation filters restrict the positive pool", () => {
  const records = new Map(questions.map((question, index) => [question.id,
    index % 4 === 0 ? { attempts: 1, correct: 0, lastCorrect: false, history: "0" }
      : index % 4 === 1 ? { attempts: 2, correct: 1, lastCorrect: true, history: "01" }
        : index % 4 === 2 ? { attempts: 3, correct: 3, lastCorrect: true, history: "111" }
          : { attempts: 0, correct: 0, lastCorrect: null, history: "" },
  ]));
  const learningRecord = {
    getQuestion: (id) => records.get(id),
    hasThreeCorrectInARow: (id) => records.get(id).history.endsWith("111"),
  };
  const { weights } = buildWeaknessWeights({ questionIds: questions.map((q) => q.id),
    everWrongQuestionIds: [...records].filter(([, r]) => r.attempts > r.correct).map(([id]) => id),
    getRecord: learningRecord.getQuestion, similarData });
  for (const fieldId of fieldIds) {
    for (const answer of ["all", "unanswered", "wrong", "exclude_mastered"]) {
      for (const calc of ["all", "without", "only"]) {
        const getPool = new Function("state", "getSelectedFields", "FIELD_DEFINITIONS",
          "questionMatchesField", "getAnswerModeValue", "getCalcModeValue", "learningRecord",
          "normalizeAccuracyRange", "isAccuracyFilterActive", "matchesAccuracyStats",
          `${extract("matchesAnswerMode")}\n${extract("matchesCalcMode")}\n${extract("getAccuracyRange")}\n${extract("matchesAccuracyRange")}\n${extract("getQuestionPool")}\nreturn getQuestionPool;`)(
          { allQuestions: questions, accuracyMin: 0, accuracyMax: 100, questionAttemptStatsStatus: "not_started", questionStats: new Map() },
          () => [{ id: fieldId }], fieldIds,
          (q, field) => q.field_ids.includes(field.id), () => answer, () => calc, learningRecord,
          normalizeAccuracyRange, isAccuracyFilterActive, matchesAccuracyStats,
        );
        const pool = getPool();
        const getCachedWeaknessResult = (data) => buildWeaknessWeights({
          questionIds: questions.map((q) => q.id),
          everWrongQuestionIds: [...records].filter(([, r]) => r.attempts > r.correct).map(([id]) => id),
          getRecord: learningRecord.getQuestion,
          similarData: data,
        });
        const preview = new Function("getCachedWeaknessResult",
          `${extract("getWeaknessQuestionPool")}\nreturn getWeaknessQuestionPool;`)(
          getCachedWeaknessResult,
        )(pool, similarData);
        assert.deepEqual(preview.map((q) => q.id), pool.filter((q) => weights.get(q.id) > 0).map((q) => q.id));
        for (const selectionWeights of [weights, new Map()]) {
          const selected = selectWeaknessQuestionSet({ questions: pool, count: 50,
            weights: selectionWeights, selectedFieldIds: [fieldId], fieldOrder: fieldIds });
          assert.equal(selected.length, Math.min(50, pool.filter((q) => selectionWeights.get(q.id) > 0).length));
          assert.equal(new Set(selected.map((q) => q.id)).size, selected.length);
          for (const q of selected) {
            const r = records.get(q.id);
            assert.ok(q.field_ids.includes(fieldId));
            if (answer === "unanswered") assert.equal(r.attempts, 0);
            if (answer === "wrong") assert.equal(r.lastCorrect, false);
            if (answer === "exclude_mastered") assert.equal(r.history.endsWith("111"), false);
            if (calc === "only") assert.equal(q.difficulty, "calculation_basic");
            if (calc === "without") assert.notEqual(q.difficulty, "calculation_basic");
          }
        }
      }
    }
  }
});

test("accuracy range excludes out-of-range questions in weakness mode as well", () => {
  const sample = questions.slice(0, 4);
  const questionStats = new Map([
    [sample[0].id, { attempts: 20, correct: 4 }],  // 20%
    [sample[1].id, { attempts: 20, correct: 12 }], // 60%
    [sample[2].id, { attempts: 5, correct: 0 }],   // <20 attempts -> 75%
    [sample[3].id, { attempts: 20, correct: 19 }], // 95%
  ]);
  const records = new Map(sample.map((q) => [q.id, { attempts: 1, correct: 0, lastCorrect: false, history: "0" }]));
  const learningRecord = {
    getQuestion: (id) => records.get(id) || { attempts: 0, correct: 0, lastCorrect: null, history: "" },
    getEverWrongQuestionIds: () => sample.map((q) => q.id),
    hasThreeCorrectInARow: () => false,
  };
  const getPool = new Function("state", "getSelectedFields", "FIELD_DEFINITIONS",
    "questionMatchesField", "getAnswerModeValue", "getCalcModeValue", "learningRecord",
    "normalizeAccuracyRange", "isAccuracyFilterActive", "matchesAccuracyStats",
    `${extract("matchesAnswerMode")}\n${extract("matchesCalcMode")}\n${extract("getAccuracyRange")}\n${extract("matchesAccuracyRange")}\n${extract("getQuestionPool")}\nreturn getQuestionPool;`)(
    { allQuestions: sample, accuracyMin: 50, accuracyMax: 80, questionAttemptStatsStatus: "success", questionStats },
    () => fieldIds.map((id) => ({ id })), fieldIds,
    () => true, () => "all", () => "all", learningRecord,
    normalizeAccuracyRange, isAccuracyFilterActive, matchesAccuracyStats,
  );
  const pool = getPool();
  assert.deepEqual(pool.map((q) => q.id), [sample[1].id, sample[2].id]);
  const getCachedWeaknessResult = (data) => buildWeaknessWeights({
    questionIds: sample.map((q) => q.id),
    everWrongQuestionIds: learningRecord.getEverWrongQuestionIds(),
    getRecord: learningRecord.getQuestion,
    similarData: data,
  });
  const preview = new Function("getCachedWeaknessResult",
    `${extract("getWeaknessQuestionPool")}\nreturn getWeaknessQuestionPool;`)(
    getCachedWeaknessResult,
  )(pool, similarData);
  assert.deepEqual(preview.map((q) => q.id), [sample[1].id, sample[2].id]);
  const selected = selectWeaknessQuestionSet({
    questions: pool,
    count: 5,
    weights: new Map(sample.map((q) => [q.id, 1])),
    selectedFieldIds: fieldIds,
    fieldOrder: fieldIds,
  });
  assert.deepEqual(new Set(selected.map((q) => q.id)), new Set([sample[1].id, sample[2].id]));
});

test("a wrong source outside the selected field can propagate to a filtered candidate", () => {
  const source = questions.find((q) => similarData[q.id].top5.some((id) =>
    questions.find((target) => target.id === id)?.field_ids[0] !== q.field_ids[0]));
  const target = questions.find((q) => similarData[source.id].top5.includes(q.id)
    && q.field_ids[0] !== source.field_ids[0]);
  const { weights } = buildWeaknessWeights({ questionIds: questions.map((q) => q.id),
    everWrongQuestionIds: [source.id], similarData,
    getRecord: (id) => id === source.id ? { attempts: 1, correct: 0, lastCorrect: false } : {},
  });
  assert.ok(weights.get(target.id) > 0);
  assert.deepEqual(selectWeaknessQuestionSet({ questions: [target], weights, count: 5 }), [target]);
});

test("pending weakness preparation is guarded, retryable on failure and cannot start after leaving", async () => {
  let resolveLoad;
  let loadCount = 0;
  let starts = 0;
  let messages = 0;
  const state = { sessionStarting: false, sessionId: 1, allQuestions: [], questionAttemptStatsStatus: "not_started" };
  const startView = { hidden: false };
  const summaryView = { hidden: true };
  const start = new Function("state", "startView", "summaryView", "updateQuestionModeAvailability",
    "getQuestionModeValue", "updateStartControls", "loadSimilarQuestions",
    "getCachedWeaknessResult", "startSelectedSession", "showSimilarMessage", "console",
    "isAccuracyFilterActive", "getAccuracyRange", "loadQuestionAttemptCounts",
    `${extract("startSession")}\nreturn startSession;`)(state, startView, summaryView,
    () => {}, () => "weakness", () => {},
    () => { loadCount += 1; return new Promise((resolve, reject) => { resolveLoad = { resolve, reject }; }); },
    () => ({ weights: new Map() }),
    () => { starts += 1; return true; }, () => { messages += 1; }, { error() {} },
    isAccuracyFilterActive, () => ({ min: 0, max: 100 }), () => Promise.resolve(null));
  const first = start();
  assert.equal(await start(), false);
  assert.equal(loadCount, 1);
  startView.hidden = true;
  resolveLoad.resolve({});
  assert.equal(await first, false);
  assert.equal(starts, 0);
  assert.equal(state.sessionStarting, false);
  startView.hidden = false;
  const failure = start();
  resolveLoad.reject(Error("offline"));
  assert.equal(await failure, false);
  assert.equal(messages, 1);
  const retry = start();
  resolveLoad.resolve({});
  assert.equal(await retry, true);
  assert.equal(starts, 1);
});


test("pool count uses thresholded membership and clears isolated recovered questions after history changes", () => {
  let recovered = false;
  const records = { getEverWrongQuestionIds: () => ["a"], getQuestion: (id) => id === "a"
    ? { attempts: recovered ? 2 : 1, correct: recovered ? 1 : 0, lastCorrect: recovered } : {} };
  const questions = ["a", "b", "c", "unrelated"].map((id) => ({ id }));
  const getCachedWeaknessResult = (data) => buildWeaknessWeights({
    questionIds: questions.map((q) => q.id),
    everWrongQuestionIds: records.getEverWrongQuestionIds(),
    getRecord: records.getQuestion,
    similarData: data,
  });
  const preview = new Function("getCachedWeaknessResult",
    `${extract("getWeaknessQuestionPool")}\nreturn getWeaknessQuestionPool;`)(getCachedWeaknessResult);
  const graph = { a: { top5: ["b"] }, b: { top5: ["c"] } };
  assert.deepEqual(preview(questions, graph).map((q) => q.id), ["a", "b", "c"]);
  recovered = true;
  // INITIAL_RECOVERED is 0, so a lone recovered question clears the weakness pool.
  assert.deepEqual(preview(questions, graph).map((q) => q.id), []);
  assert.deepEqual(preview([], graph), []);
});


test("set size is capped by the active pool, becomes zero when empty, and waits for data", () => {
  const state = { setSize: 20 };
  const value = {};
  const decrease = {};
  const increase = {};
  const update = new Function("state", "setSizeValue", "decreaseSetSizeButton", "increaseSetSizeButton",
    "DEFAULT_SET_SIZE", "MIN_SET_SIZE", "MAX_SET_SIZE",
    `${extract("getSetSizeMax")}\n${extract("updateSetSizeControls")}\nreturn updateSetSizeControls;`)(
    state, value, decrease, increase, 5, 1, 50);
  update(null);
  assert.equal(state.setSize, 20);
  assert.equal(increase.disabled, true);
  update(3);
  assert.equal(state.setSize, 3);
  assert.equal(increase.disabled, true);
  update(0);
  assert.equal(state.setSize, 0);
  assert.equal(value.textContent, "0問");
  assert.equal(decrease.disabled, true);
  update(2);
  assert.equal(state.setSize, 2);
});

test("startSelectedSession passes exact accuracy getter, history weights, similar data, calc limit, and adaptive exponent", () => {
  const sample = questions.slice(0, 3);
  const questionStats = new Map([
    [sample[0].id, { attempts: 300, correct: 200 }],
    [sample[1].id, { attempts: 5, correct: 0 }],
    [sample[2].id, { attempts: 300, correct: 100 }],
  ]);
  const cachedSimilar = { [sample[0].id]: { top5: [sample[1].id] } };

  for (const [status, summary, calcModeValue, filterActive, expectedExp] of [
    ["success", { attempts: 5, correct: 5, wrongQuestionIds: [sample[0].id] }, "all", false, 1.25],
    ["success", { attempts: 30, correct: 10, wrongQuestionIds: [] }, "only", false, 1],
    ["success", { attempts: 100, correct: 95, wrongQuestionIds: [] }, "all", false, 0.65],
    ["success", { attempts: 100, correct: 95, wrongQuestionIds: [] }, "all", true, 1],
    ["loading", { attempts: 30, correct: 20, wrongQuestionIds: [] }, "all", false, 1],
    ["unavailable", { attempts: 30, correct: 20, wrongQuestionIds: [] }, "all", false, 1],
    ["not_started", { attempts: 30, correct: 20, wrongQuestionIds: [] }, "all", false, 1],
  ]) {
    const weightedCalls = [];
    const weaknessCalls = [];
    const state = {
      setSize: 3,
      questionAttemptStatsStatus: status,
      questionAttemptCounts: new Map(),
      questionStats,
    };
    const expectedPropagated = new Map([[sample[0].id, 0.3], [sample[1].id, 0.12]]);
    const expectedWeights = new Map([[sample[0].id, 0.03], [sample[1].id, 0.12]]);
    const startSelected = new Function(
      "state",
      "getQuestionPool",
      "updateStartControls",
      "updateSetSizeControls",
      "getSelectedFields",
      "FIELD_DEFINITIONS",
      "learningRecord",
      "similarQuestionsLoader",
      "getCachedWeaknessResult",
      "calculateQuantileExponent",
      "isAccuracyFilterActive",
      "getAccuracyRange",
      "getCalcModeValue",
      "getEffectiveQuestionAccuracyExact",
      "selectWeaknessQuestionSet",
      "selectWeightedQuestionSet",
      "pickRandomSet",
      "beginSession",
      "console",
      `let preSessionWeaknessWeights = null;\n${extract("startSelectedSession")}\nreturn startSelectedSession;`,
    )(
      state,
      () => sample,
      () => {},
      () => {},
      () => fieldIds.map((id) => ({ id })),
      fieldIds.map((id) => ({ id })),
      {
        getQuestion: () => ({ attempts: 0, answeredAt: null }),
        summarize: () => summary,
      },
      { getCachedData: () => cachedSimilar },
      () => ({ propagatedWeights: expectedPropagated, weights: expectedWeights }),
      ({ userAttempts, userCorrect, accuracyFilterActive }) => {
        if (accuracyFilterActive) return 1;
        if (userAttempts < 15) return 1.25;
        if (userAttempts < 50) return 1;
        const rate = (userCorrect / userAttempts) * 100;
        return Math.min(Math.max(1 - (rate - 75) * 0.025, 0.65), 1.5);
      },
      isAccuracyFilterActive,
      () => (filterActive ? { min: 40, max: 80 } : { min: 0, max: 100 }),
      () => calcModeValue,
      (row) => {
        if (!row || row.attempts <= 0) return 75;
        return ((Math.min(row.correct, row.attempts) + 7.5) / (row.attempts + 10)) * 100;
      },
      (options) => {
        weaknessCalls.push(options);
        return options.questions.slice(0, options.count);
      },
      (options) => {
        weightedCalls.push(options);
        return options.questions.slice(0, options.count);
      },
      (pool, count) => pool.slice(0, count),
      (selected) => selected,
      { warn() {}, error() {} },
    );

    startSelected(null);
    startSelected(new Map(sample.map((q) => [q.id, 1])));

    assert.equal(weightedCalls.length, 1);
    assert.equal(weaknessCalls.length, 1);
    assert.equal(weightedCalls[0].weaknessScores, expectedPropagated);
    assert.equal(weightedCalls[0].wrongQuestionIds, undefined);
    for (const call of [weightedCalls[0], weaknessCalls[0]]) {
      assert.equal(typeof call.getUserRecord, "function");
      assert.equal(call.similarData, cachedSimilar);
      assert.equal(call.limitCalculation, calcModeValue === "all");
      assert.equal(call.quantileExponent, expectedExp);
      if (status === "success") {
        assert.equal(call.attemptStatsAvailable, true);
        assert.equal(typeof call.getAccuracy, "function");
        assert.ok(Math.abs(call.getAccuracy(sample[0]) - (207.5 / 310) * 100) < 1e-12);
        assert.ok(Math.abs(call.getAccuracy(sample[1]) - 50) < 1e-12);
      } else {
        assert.equal(call.attemptStatsAvailable, false);
        assert.equal(call.getAccuracy, null);
      }
    }
  }
});

test("startRecommendedWeaknessSession wires getAccuracy, similarData, and limitCalculation", () => {
  const recSource = extract("startRecommendedWeaknessSession");
  assert.ok(recSource.includes("selectWeaknessQuestionSet("));
  assert.ok(recSource.includes("getAccuracy"));
  assert.ok(recSource.includes("similarData"));
  assert.ok(recSource.includes("limitCalculation: true"));
});

test("scheduleWeaknessPreload skips first-time visitors and preloads during idle when history exists", async () => {
  let answeredIds = [];
  let loadCalls = 0;
  let scheduled = [];
  let cacheCalls = 0;
  let startControlUpdates = 0;
  const runPreload = new Function(
    "readerFrame",
    "learningRecord",
    "loadSimilarQuestions",
    "getCachedWeaknessResult",
    "startView",
    "getQuestionModeValue",
    "updateStartControls",
    "window",
    `let weaknessPreloadScheduled = false;\nlet preSessionWeaknessWeights = null;\n${extract("scheduleWeaknessPreload")}\nreturn { scheduleWeaknessPreload, getPreSession: () => preSessionWeaknessWeights };`,
  )(
    null,
    { getAnsweredQuestionIds: () => answeredIds, getEverWrongQuestionIds: () => [] },
    () => {
      loadCalls += 1;
      return Promise.resolve({ q1: { top5: [] } });
    },
    () => {
      cacheCalls += 1;
      return { weights: new Map([["q1", 0.3]]) };
    },
    { hidden: false },
    () => "standard",
    () => { startControlUpdates += 1; },
    {
      requestIdleCallback: (fn) => scheduled.push(fn),
      setTimeout: (fn) => scheduled.push(fn),
    },
  );

  // First-time visitor: no history -> zero scheduled work, zero fetch
  runPreload.scheduleWeaknessPreload();
  assert.equal(scheduled.length, 0);
  assert.equal(loadCalls, 0);

  // User with answered history -> schedules idle preload and populates preSessionWeaknessWeights
  answeredIds = ["q1"];
  runPreload.scheduleWeaknessPreload();
  assert.equal(scheduled.length, 1);
  assert.equal(loadCalls, 0);
  scheduled[0]();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(loadCalls, 1);
  assert.equal(cacheCalls, 1);
  assert.equal(startControlUpdates, 1);
  assert.equal(runPreload.getPreSession().get("q1"), 0.3);
});

test("clearLearningRecord resets weakness caches and standard retry schedules preload when uncached", () => {
  const clearSource = extract("clearLearningRecord");
  let clearedFlag = false;
  const runClear = new Function(
    "learningRecord",
    "updateSaveWarning",
    "window",
    `let weaknessCache = { revision: 1 };\nlet preSessionWeaknessWeights = new Map([["q1", 0.3]]);\n${clearSource}\nreturn { clearLearningRecord, getCache: () => weaknessCache, getPreSession: () => preSessionWeaknessWeights };`,
  )(
    { clear: () => clearedFlag },
    () => {},
    { alert() {} },
  );
  // Failed clear keeps caches intact
  runClear.clearLearningRecord();
  assert.ok(runClear.getCache());
  assert.ok(runClear.getPreSession());
  // Successful clear resets both caches
  clearedFlag = true;
  runClear.clearLearningRecord();
  assert.equal(runClear.getCache(), null);
  assert.equal(runClear.getPreSession(), null);

  const retryBlock = appSource.match(/retryButton\.addEventListener\("click",[\s\S]*?\n\}\);/);
  assert.ok(retryBlock);
  assert.match(
    retryBlock[0],
    /if \(!readerFrame && !similarQuestionsLoader\.getCachedData\(\)\) \{\s*scheduleWeaknessPreload\(\);\s*\}/,
  );
});
