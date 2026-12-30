import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import {
  HARD_QUESTION_MAX_ACCURACY,
  LAB_CATALOG,
  MOCK_ATTEMPT_PREFIX,
  PROGRAMMING_COURSE_URL,
  QUICK_TRY_HISTORY_KEY,
  QUICK_TRY_URL,
  RECOMMENDATION_STORAGE_KEY,
  SPECIAL_CHALLENGE_GROUP,
  TERM_SLUG_TO_LAB,
  TERM_STORAGE_KEY,
  WEAKNESS_MIN_EVER_WRONG_COUNT,
  evaluateProgrammingQ3Status,
  loadRecommendationState,
  recordRecommendationClick,
  recordRecommendationImpression,
  selectSummaryRecommendation,
} from "../app/recommendations.js";
import { getEffectiveQuestionAccuracy } from "../app/accuracy-filter.js";
import {
  WEAKNESS_SELECTION_CONFIG,
  buildWeaknessWeights,
  selectWeaknessQuestionSet,
} from "../app/weakness-selection.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

const SAMPLE_GUIDES = {
  "2進数": { url: "/terms/binary/" },
  "10進数": { url: "/terms/decimal/" },
  "公開鍵暗号方式": { url: "/terms/public-key-encryption/" },
  "著作権": { url: "/terms/copyright/" },
};

test("TERM_SLUG_TO_LAB matches sibling portal reading-links.js termLabs", () => {
  const portalLinksPath = new URL("../../mei-chan-nel.github.io/assets/reading-links.js", import.meta.url);
  assert.ok(existsSync(portalLinksPath), "sibling portal reading-links.js should exist");
  const text = readFileSync(portalLinksPath, "utf8");
  const match = /export const termLabs = \{([^}]+)\}/s.exec(text);
  assert.ok(match);
  const portalTermLabs = Object.fromEntries(
    [...match[1].matchAll(/"?([a-z0-9-]+)"?:\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]),
  );
  assert.deepEqual({ ...TERM_SLUG_TO_LAB }, portalTermLabs);
});

test("every LAB_CATALOG entry exists in sibling portal /lab/", () => {
  for (const labId of Object.keys(LAB_CATALOG)) {
    const indexPath = new URL(`../../mei-chan-nel.github.io/lab/${labId}/index.html`, import.meta.url);
    assert.ok(existsSync(indexPath), `Missing portal lab page: ${labId}`);
  }
});

test("route 1 prioritizes unread term, then balances to Lab after 2 consecutive terms", () => {
  const storage = createMemoryStorage({
    [TERM_STORAGE_KEY]: {
      v: 1,
      terms: {
        "2進数": { read: true },
        "10進数": { read: false },
      },
    },
  });
  const wrongQuestions = [{ id: "q1", tags: ["2進数", "10進数"] }];

  const first = selectSummaryRecommendation({
    wrongQuestions,
    termGuides: SAMPLE_GUIDES,
    wrongQuestionIds: [],
    storage,
  });
  assert.equal(first.type, "term");
  assert.equal(first.tag, "10進数");
  assert.equal(first.label, "10進数の解説を読む");
  assert.equal(first.transitionMode, "infinite_scroll");

  let recState = recordRecommendationImpression(storage, loadRecommendationState(storage), first);
  recState = recordRecommendationImpression(storage, recState, {
    type: "term",
    route: "route1",
    cooldownKey: "/terms/decimal/",
    cooldownType: null,
  });
  assert.equal(recState.consecutiveTermCount, 2);

  const balanced = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q2", tags: ["2進数"] }],
    termGuides: SAMPLE_GUIDES,
    wrongQuestionIds: [],
    storage,
    recState,
  });
  assert.equal(balanced.type, "lab");
  assert.equal(balanced.labId, "radix-conversion");
  assert.equal(balanced.url, "/lab/radix-conversion/");
  assert.equal(balanced.label, "Interactive Lab「進数の変換」を試す");
  assert.equal(balanced.transitionMode, "infinite_scroll");

  const afterLab = recordRecommendationImpression(storage, recState, balanced);
  assert.equal(afterLab.consecutiveTermCount, 0);
});

test("route 1 supports supplemental tag-to-Lab mappings including 量子化ビット数 context", () => {
  const storage = createMemoryStorage();
  const audioRec = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q1", tags: ["量子化ビット数"] }],
    termGuides: {},
    wrongQuestionIds: [],
    storage,
  });
  assert.equal(audioRec.type, "lab");
  assert.equal(audioRec.labId, "digital-audio");

  const imageRec = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q2", tags: ["量子化ビット数", "解像度"] }],
    termGuides: {},
    wrongQuestionIds: [],
    storage,
  });
  assert.equal(imageRec.type, "lab");
  assert.equal(imageRec.labId, "digital-image");
});

test("route 1 falls back to wrong_review when term and lab candidates are unavailable and >= 5 wrong remain", () => {
  const storage = createMemoryStorage();
  const rec = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q1", tags: ["未公開タグ"] }],
    termGuides: SAMPLE_GUIDES,
    wrongQuestionIds: ["a", "b", "c", "d", "e"],
    storage,
  });
  assert.equal(rec.type, "wrong_review");
  assert.equal(rec.label, "間違えたままの問題に挑戦する");
  assert.equal(rec.transitionMode, "in_app");

  const none = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q1", tags: ["未公開タグ"] }],
    termGuides: SAMPLE_GUIDES,
    wrongQuestionIds: ["a", "b", "c", "d"],
    storage,
  });
  assert.equal(none, null);
});

test("route 2 checks quick_try (>=50 correct and >=70%), weakness_focus (>=5 distinct ever-wrong), then programming course", () => {
  const storage = createMemoryStorage();

  const quick = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: { attempts: 70, correct: 50, rate: 71 },
    wrongQuestionIds: ["1", "2", "3", "4", "5"],
    everWrongQuestionIds: ["1", "2", "3", "4", "5"],
    storage,
  });
  assert.equal(quick.type, "quick_try");
  assert.equal(quick.sectionId, "q1");
  assert.equal(quick.target, "quick_try_q1");
  assert.equal(quick.url, "/mock-exams/?mode=quick&type=original&section=q1&order=section-random&autostart=1&return=%2Finfo1-quiz-app%2Fapp%2F%3Fresume%3Dsummary");
  assert.equal(quick.label, "オリジナル模試 第1問（小問集合）に挑戦する");
  assert.equal(quick.transitionMode, "same_tab");

  const notEnoughCorrect = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: { attempts: 50, correct: 49, rate: 98 },
    wrongQuestionIds: ["1", "2", "3", "4", "5"],
    everWrongQuestionIds: ["1", "2", "3", "4", "5"],
    storage,
  });
  assert.equal(notEnoughCorrect.type, "weakness_focus");
  assert.equal(notEnoughCorrect.label, "あなたの苦手な問題を重点的に出題する");

  const courseFocus = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: { attempts: 10, correct: 10, rate: 100 },
    wrongQuestionIds: ["1", "2"],
    everWrongQuestionIds: ["1", "2"],
    storage,
  });
  assert.equal(courseFocus.type, "programming_course");
  assert.equal(courseFocus.url, PROGRAMMING_COURSE_URL);
  assert.equal(courseFocus.label, "プログラミング最短学習コースで学ぶ");
});

test("evaluateProgrammingQ3Status applies 20pt/50pt window rules across mock exams and quick-try", () => {
  // 20-49pt with >=70% => "break" (NOT excluded)
  const midStorage = createMemoryStorage({
    [QUICK_TRY_HISTORY_KEY]: {
      schemaVersion: 1,
      items: {
        "001-q3-01": {
          sectionId: "q3",
          records: [{ answeredAt: 1000, points: 24, maxPoints: 30 }],
        },
      },
    },
  });
  assert.equal(evaluateProgrammingQ3Status(midStorage), "break");

  // >=50pt with >=70% => "exclude"
  const highStorage = createMemoryStorage({
    [`${MOCK_ATTEMPT_PREFIX}att-1`]: {
      schemaVersion: 1,
      status: "graded",
      updatedAt: 2000,
      result: { units: [{ sectionId: "q3", points: 20, maxPoints: 25 }] },
    },
    [QUICK_TRY_HISTORY_KEY]: {
      schemaVersion: 1,
      items: {
        "001-q3-02": {
          sectionId: "q3",
          records: [{ answeredAt: 3000, points: 20, maxPoints: 25 }],
        },
      },
    },
  });
  assert.equal(evaluateProgrammingQ3Status(highStorage), "exclude");

  // >=50pt total, oldest high (80%), newest 50pt low (40%) => "q3_focus"
  const droppedStorage = createMemoryStorage({
    [`${MOCK_ATTEMPT_PREFIX}att-old`]: {
      schemaVersion: 1,
      status: "graded",
      updatedAt: 1000,
      result: { units: [{ sectionId: "q3", points: 25, maxPoints: 25 }] },
    },
    [`${MOCK_ATTEMPT_PREFIX}att-new`]: {
      schemaVersion: 1,
      status: "graded",
      updatedAt: 5000,
      result: { units: [{ sectionId: "q3", points: 20, maxPoints: 50 }] },
    },
  });
  assert.equal(evaluateProgrammingQ3Status(droppedStorage), "q3_focus");

  // Discarded attempts and non-graded attempts are ignored
  const ignoredStorage = createMemoryStorage({
    [`${MOCK_ATTEMPT_PREFIX}att-discarded`]: {
      schemaVersion: 1,
      status: "graded",
      discardedAt: 9999,
      updatedAt: 9000,
      result: { units: [{ sectionId: "q3", points: 50, maxPoints: 50 }] },
    },
    [`${MOCK_ATTEMPT_PREFIX}att-active`]: {
      schemaVersion: 1,
      status: "active",
      updatedAt: 9000,
      result: { units: [{ sectionId: "q3", points: 50, maxPoints: 50 }] },
    },
  });
  assert.equal(evaluateProgrammingQ3Status(ignoredStorage), "q3_focus");
});

test("cooldown enforces 3-turn URL display gap, 5-turn URL click gap, and 2-turn type gap", () => {
  const storage = createMemoryStorage();
  const baseCandidate = {
    type: "term",
    route: "route1",
    cooldownKey: "/terms/binary/",
    cooldownType: null,
  };
  let state = recordRecommendationImpression(storage, loadRecommendationState(storage), baseCandidate); // turn 1

  // Shown at turn 1 -> blocked for next 3 impressions (turns 2,3,4), allowed at turn 5
  for (const turn of [1, 2, 3]) {
    state.turn = turn;
    const blocked = selectSummaryRecommendation({
      wrongQuestions: [{ id: "q1", tags: ["2進数"] }],
      termGuides: SAMPLE_GUIDES,
      storage,
      recState: state,
    });
    // Lab for binary (/lab/radix-conversion/) is NOT cooling down, so it swaps to lab
    assert.equal(blocked.type, "lab");
  }
  state.turn = 4; // nextTurn = 5 -> 5 - 1 = 4 > 3 => allowed
  const allowed = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q1", tags: ["2進数"] }],
    termGuides: SAMPLE_GUIDES,
    storage,
    recState: state,
  });
  assert.equal(allowed.type, "term");

  // Click cooldown: clicked at turn 1 -> blocked until nextTurn = 7 (turns 2..6 blocked)
  state = { v: 1, turn: 1, consecutiveTermCount: 0, urlShown: { "/terms/copyright/": 1 }, urlClicked: {}, typeShown: {} };
  state = recordRecommendationClick(storage, state, { cooldownKey: "/terms/copyright/" });
  for (const turn of [1, 2, 3, 4, 5]) {
    state.turn = turn;
    const res = selectSummaryRecommendation({
      wrongQuestions: [{ id: "q1", tags: ["著作権"] }],
      termGuides: SAMPLE_GUIDES,
      storage,
      recState: state,
    });
    assert.equal(res, null);
  }
  state.turn = 6; // nextTurn = 7 -> 7 - 1 = 6 > 5 => allowed
  assert.equal(
    selectSummaryRecommendation({
      wrongQuestions: [{ id: "q1", tags: ["著作権"] }],
      termGuides: SAMPLE_GUIDES,
      storage,
      recState: state,
    })?.type,
    "term",
  );

  // Type cooldown for quick_try (2 turns)
  state = recordRecommendationImpression(storage, { v: 1, turn: 0, consecutiveTermCount: 0, urlShown: {}, urlClicked: {}, typeShown: {} }, {
    type: "quick_try",
    route: "route2",
    cooldownKey: QUICK_TRY_URL,
    cooldownType: "quick_try",
  });
  assert.equal(JSON.parse(storage.getItem(RECOMMENDATION_STORAGE_KEY)).typeShown.quick_try, 1);
  // Next turn (2) -> type blocked; falls through to programming_q3
  assert.equal(
    selectSummaryRecommendation({
      wrongQuestions: [],
      learningSummary: { attempts: 80, correct: 60, rate: 75 },
      wrongQuestionIds: [],
      storage,
      recState: state,
    }).type,
    "programming_course",
  );
  // ExcludeKeys swaps away from copyright term cleanly
  assert.equal(
    selectSummaryRecommendation({
      wrongQuestions: [{ id: "q1", tags: ["著作権"] }],
      termGuides: SAMPLE_GUIDES,
      storage,
      excludeKeys: new Set(["/terms/copyright/"]),
    }),
    null,
  );
});

test("WEAKNESS_MIN_EVER_WRONG_COUNT matches weakness-selection UNLOCK_COUNT", () => {
  assert.equal(WEAKNESS_MIN_EVER_WRONG_COUNT, WEAKNESS_SELECTION_CONFIG.UNLOCK_COUNT);
});

test("route 2 selects weakness_focus regardless of remaining wrong count when >=5 distinct ever-wrong and unanswered exist", () => {
  const storage = createMemoryStorage();
  const baseSummary = { attempts: 20, correct: 15, rate: 75, solved: 10, totalQuestions: 100 };

  // 0 wrong remaining, 5 distinct ever-wrong => weakness_focus
  const recZero = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: [],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    storage,
  });
  assert.deepEqual(recZero, {
    type: "weakness_focus",
    route: "route2",
    transitionMode: "in_app",
    cooldownKey: "app:weakness_focus",
    cooldownType: "weakness_focus",
    target: "weakness_focus",
    url: null,
    label: "あなたの苦手な問題を重点的に出題する",
  });

  // 4 wrong remaining => weakness_focus
  const recFour = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: ["q1", "q2", "q3", "q4"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    storage,
  });
  assert.equal(recFour.type, "weakness_focus");

  // 5+ wrong remaining => STILL selects weakness_focus (replaces wrong_review in route 2)
  const recFive = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    storage,
  });
  assert.equal(recFive.type, "weakness_focus");

  // All questions solved => falls through to programming_course
  const recAllSolved = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: { attempts: 120, correct: 30, rate: 25, solved: 100, totalQuestions: 100 },
    wrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    storage,
  });
  assert.equal(recAllSolved.type, "programming_course");

  // <5 distinct ever-wrong (including duplicates) => falls through to programming_course
  const recDupes = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: [],
    everWrongQuestionIds: ["a", "a", "a", "a", "a"],
    storage,
  });
  assert.equal(recDupes.type, "programming_course");

  const recFourEverWrong = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: [],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4"],
    storage,
  });
  assert.equal(recFourEverWrong.type, "programming_course");

  // When weakness_focus is cooling down and >=5 wrong remain => falls through to programming_course (no wrong_review in route 2)
  const coolingWeakness = {
    v: 1,
    turn: 1,
    consecutiveTermCount: 0,
    urlShown: { "app:weakness_focus": 1 },
    urlClicked: {},
    typeShown: { weakness_focus: 1 },
  };
  const recCooling = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5", "q6"],
    storage,
    recState: coolingWeakness,
  });
  assert.equal(recCooling.type, "programming_course");

  // Route 1 (any wrong answer in current session) must NEVER select weakness_focus
  const route1 = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q1", tags: ["未公開タグ"] }],
    termGuides: SAMPLE_GUIDES,
    learningSummary: baseSummary,
    wrongQuestionIds: ["q1"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    storage,
  });
  assert.equal(route1, null);
});

test("route 2 rotates quick_try -> weakness_focus -> programming_course and enforces click/exclude cooldowns", () => {
  const storage = createMemoryStorage();
  const learningSummary = { attempts: 80, correct: 60, rate: 75, solved: 50, totalQuestions: 100 };
  const everWrongQuestionIds = ["q1", "q2", "q3", "q4", "q5"];

  const first = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary,
    wrongQuestionIds: [],
    everWrongQuestionIds,
    storage,
  });
  assert.equal(first.type, "quick_try");

  let state = recordRecommendationImpression(storage, loadRecommendationState(storage), first); // turn 1
  const second = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary,
    wrongQuestionIds: [],
    everWrongQuestionIds,
    storage,
    recState: state,
  });
  assert.equal(second.type, "weakness_focus");

  state = recordRecommendationImpression(storage, state, second); // turn 2
  const third = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary,
    wrongQuestionIds: [],
    everWrongQuestionIds,
    storage,
    recState: state,
  });
  assert.equal(third.type, "programming_course");

  // Click cooldown (5 turns) blocks weakness_focus on turns 2..6 and allows on turn 7
  let clickState = {
    v: 1,
    turn: 1,
    consecutiveTermCount: 0,
    urlShown: { "app:weakness_focus": 1 },
    urlClicked: {},
    typeShown: { weakness_focus: 1 },
  };
  clickState = recordRecommendationClick(storage, clickState, { cooldownKey: "app:weakness_focus" });
  const lowSummary = { attempts: 20, correct: 15, rate: 75, solved: 10, totalQuestions: 100 };
  for (const turn of [1, 2, 3, 4, 5]) {
    clickState.turn = turn;
    assert.equal(
      selectSummaryRecommendation({
        wrongQuestions: [],
        learningSummary: lowSummary,
        wrongQuestionIds: [],
        everWrongQuestionIds,
        storage,
        recState: clickState,
      }).type,
      "programming_course",
    );
  }
  clickState.turn = 6; // nextTurn = 7 -> 7 - 1 = 6 > 5 => allowed
  assert.equal(
    selectSummaryRecommendation({
      wrongQuestions: [],
      learningSummary: lowSummary,
      wrongQuestionIds: [],
      everWrongQuestionIds,
      storage,
      recState: clickState,
    }).type,
    "weakness_focus",
  );

  // ExcludeKeys swaps away from weakness_focus cleanly
  assert.equal(
    selectSummaryRecommendation({
      wrongQuestions: [],
      learningSummary: lowSummary,
      wrongQuestionIds: [],
      everWrongQuestionIds,
      storage,
      excludeKeys: new Set(["app:weakness_focus"]),
    }).type,
    "programming_course",
  );
});

test("startRecommendedWeaknessSession guards concurrency, aborts when leaving summary, retries on failure, and selects only unanswered weakness questions", async () => {
  const appSource = readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
  const match = appSource.match(/async function startRecommendedWeaknessSession\([\s\S]*?(?=\nasync function openRecommendationInReader\()/);
  assert.ok(match, "startRecommendedWeaknessSession should exist");

  const answeredIds = ["q1", "q2", "q3", "q4", "q5"];
  const unansweredNeighborIds = ["u1", "u2", "u3", "u4", "u5", "u6"];
  const allQuestions = [...answeredIds, ...unansweredNeighborIds, "z1"].map((id) => ({ id }));
  const similarData = {
    q1: { top5: ["u1", "u2", "u3", "u4", "u5"] },
    q2: { top5: ["u2", "u3", "u4", "u5", "u6"] },
    q3: { top5: ["u1", "u3", "u4", "u5", "u6"] },
    q4: { top5: ["u1", "u2", "u4", "u5", "u6"] },
    q5: { top5: ["u1", "u2", "u3", "u5", "u6"] },
  };
  let attemptsMap = new Map([
    ...answeredIds.map((id) => [id, { attempts: 1, correct: 0, lastCorrect: false }]),
    ...unansweredNeighborIds.map((id) => [id, { attempts: 0, correct: 0, lastCorrect: null }]),
    ["z1", { attempts: 0, correct: 0, lastCorrect: null }],
  ]);
  const learningRecord = {
    getEverWrongQuestionIds: () => answeredIds,
    getQuestion: (id) => attemptsMap.get(id) || { attempts: 0, correct: 0, lastCorrect: null },
  };

  let resolveLoad;
  let loadCount = 0;
  let detached = 0;
  let exited = 0;
  let began = [];
  let shownStart = 0;
  let messages = 0;
  const state = { sessionStarting: false, sessionId: 1, allQuestions, weaknessCountError: true };
  const summaryView = { hidden: false };
  const button = { disabled: false, isConnected: true };
  let preSessionWeaknessWeights = null;
  const getCachedWeaknessResult = (data) => buildWeaknessWeights({
    questionIds: state.allQuestions.map((question) => question.id),
    everWrongQuestionIds: learningRecord.getEverWrongQuestionIds(),
    getRecord: (id) => learningRecord.getQuestion(id),
    similarData: data,
  });

  const startFn = new Function(
    "state",
    "summaryView",
    "loadSimilarQuestions",
    "getCachedWeaknessResult",
    "learningRecord",
    "selectWeaknessQuestionSet",
    "detachSummaryReader",
    "completeSummaryExit",
    "beginSession",
    "showStart",
    "showSimilarMessage",
    "console",
    `${match[0].replace("preSessionWeaknessWeights = weaknessWeights;", "")}\nreturn startRecommendedWeaknessSession;`,
  )(
    state,
    summaryView,
    () => {
      loadCount += 1;
      return new Promise((resolve, reject) => {
        resolveLoad = { resolve, reject };
      });
    },
    getCachedWeaknessResult,
    learningRecord,
    selectWeaknessQuestionSet,
    () => { detached += 1; },
    () => { exited += 1; },
    (selected, opts) => { began.push({ selected, opts }); return true; },
    () => { shownStart += 1; },
    () => { messages += 1; },
    { error() {} },
  );

  // Double-start guard + abort when summary hidden while loading
  const first = startFn(button);
  assert.equal(button.disabled, true);
  assert.equal(await startFn(button), false);
  assert.equal(loadCount, 1);
  summaryView.hidden = true;
  resolveLoad.resolve(similarData);
  assert.equal(await first, false);
  assert.equal(began.length, 0);
  assert.equal(state.sessionStarting, false);
  assert.equal(button.disabled, false);

  // Failure is recoverable and shows error message
  summaryView.hidden = false;
  const failure = startFn(button);
  resolveLoad.reject(new Error("offline"));
  assert.equal(await failure, false);
  assert.equal(messages, 1);
  assert.equal(state.sessionStarting, false);
  assert.equal(button.disabled, false);

  // Retry succeeds and starts a 5-question session strictly from unanswered weakness pool (u1..u6)
  const retry = startFn(button);
  resolveLoad.resolve(similarData);
  assert.equal(await retry, true);
  assert.equal(state.weaknessCountError, false);
  assert.equal(detached, 1);
  assert.equal(exited, 1);
  assert.equal(began.length, 1);
  assert.equal(began[0].selected.length, 5);
  assert.equal(new Set(began[0].selected.map((q) => q.id)).size, 5);
  for (const q of began[0].selected) {
    assert.ok(unansweredNeighborIds.includes(q.id), `Expected unanswered weakness question, got ${q.id}`);
  }
  assert.deepEqual(began[0].opts, { sessionMode: "standard" });
  assert.equal(state.sessionStarting, false);
  assert.equal(button.disabled, false);

  // Only 2 unanswered questions in weakness pool => starts with 2 unanswered questions (never mixes in answered)
  attemptsMap = new Map([
    ...answeredIds.map((id) => [id, { attempts: 1, correct: 0, lastCorrect: false }]),
    ["u1", { attempts: 0, correct: 0, lastCorrect: null }],
    ["u2", { attempts: 0, correct: 0, lastCorrect: null }],
    ["u3", { attempts: 1, correct: 1, lastCorrect: true }],
    ["u4", { attempts: 1, correct: 1, lastCorrect: true }],
    ["u5", { attempts: 1, correct: 1, lastCorrect: true }],
    ["u6", { attempts: 1, correct: 1, lastCorrect: true }],
    ["z1", { attempts: 0, correct: 0, lastCorrect: null }],
  ]);
  const twoPromise = startFn(button);
  resolveLoad.resolve(similarData);
  assert.equal(await twoPromise, true);
  assert.deepEqual(new Set(began[1].selected.map((q) => q.id)), new Set(["u1", "u2"]));

  // 0 unanswered questions in weakness pool => detaches reader, shows start, returns false
  attemptsMap = new Map([
    ...answeredIds.map((id) => [id, { attempts: 1, correct: 0, lastCorrect: false }]),
    ...unansweredNeighborIds.map((id) => [id, { attempts: 1, correct: 1, lastCorrect: true }]),
    ["z1", { attempts: 0, correct: 0, lastCorrect: null }],
  ]);
  const zeroPromise = startFn(button);
  resolveLoad.resolve(similarData);
  assert.equal(await zeroPromise, false);
  assert.equal(shownStart, 1);
  assert.equal(began.length, 2);
});

test("route 2 special challenges enforce eligibility boundaries and never appear in route 1", () => {
  const storage = createMemoryStorage();
  const base = {
    wrongQuestions: [],
    learningSummary: { attempts: 10, correct: 5, rate: 50, solved: 10, totalQuestions: 100 },
    wrongQuestionIds: [],
    everWrongQuestionIds: [],
    storage,
  };

  // saved_review: requires >=5 distinct IDs
  assert.equal(
    selectSummaryRecommendation({ ...base, checkedQuestionIds: ["s1", "s2", "s3", "s4"] }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({ ...base, checkedQuestionIds: ["s1", "s1", "s1", "s1", "s1"] }).type,
    "programming_course",
  );
  assert.deepEqual(
    selectSummaryRecommendation({ ...base, checkedQuestionIds: ["s1", "s2", "s3", "s4", "s5"] }),
    {
      type: "saved_review",
      route: "route2",
      transitionMode: "in_app",
      cooldownKey: "app:saved_review",
      cooldownType: "saved_review",
      cooldownGroup: SPECIAL_CHALLENGE_GROUP,
      target: "saved_review",
      url: null,
      label: "保存しておいた問題に再挑戦する",
    },
  );

  // hard_challenge: requires correct >= 30, rate >= 75, unansweredHardCount >= 5
  const hardSummaryOk = { attempts: 40, correct: 30, rate: 75, solved: 40, totalQuestions: 100 };
  assert.equal(
    selectSummaryRecommendation({
      ...base,
      learningSummary: { attempts: 39, correct: 29, rate: 75, solved: 39, totalQuestions: 100 },
      unansweredHardCount: 5,
    }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({
      ...base,
      learningSummary: { attempts: 41, correct: 30, rate: 74, solved: 41, totalQuestions: 100 },
      unansweredHardCount: 5,
    }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({ ...base, learningSummary: hardSummaryOk, unansweredHardCount: 4 }).type,
    "programming_course",
  );
  assert.deepEqual(
    selectSummaryRecommendation({ ...base, learningSummary: hardSummaryOk, unansweredHardCount: 5 }),
    {
      type: "hard_challenge",
      route: "route2",
      transitionMode: "in_app",
      cooldownKey: "app:hard_challenge",
      cooldownType: "hard_challenge",
      cooldownGroup: SPECIAL_CHALLENGE_GROUP,
      target: "hard_challenge",
      url: null,
      label: "正答率50%以下の難問に挑戦する",
    },
  );

  // calc_challenge: requires correct >= 10, currentCalcMode !== "only", unansweredCalcCount >= 5
  const calcSummaryOk = { attempts: 20, correct: 10, rate: 50, solved: 20, totalQuestions: 100 };
  assert.equal(
    selectSummaryRecommendation({
      ...base,
      learningSummary: { attempts: 20, correct: 9, rate: 45, solved: 20, totalQuestions: 100 },
      unansweredCalcCount: 5,
    }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({
      ...base,
      learningSummary: calcSummaryOk,
      unansweredCalcCount: 5,
      currentCalcMode: "only",
    }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({ ...base, learningSummary: calcSummaryOk, unansweredCalcCount: 4 }).type,
    "programming_course",
  );
  assert.deepEqual(
    selectSummaryRecommendation({ ...base, learningSummary: calcSummaryOk, unansweredCalcCount: 5 }),
    {
      type: "calc_challenge",
      route: "route2",
      transitionMode: "in_app",
      cooldownKey: "app:calc_challenge",
      cooldownType: "calc_challenge",
      cooldownGroup: SPECIAL_CHALLENGE_GROUP,
      target: "calc_challenge",
      url: null,
      label: "計算問題に集中して挑戦する",
    },
  );

  // None of the three ever appear in Route 1
  const route1 = selectSummaryRecommendation({
    wrongQuestions: [{ id: "q1", tags: ["未公開タグ"] }],
    termGuides: SAMPLE_GUIDES,
    learningSummary: hardSummaryOk,
    wrongQuestionIds: ["q1"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    checkedQuestionIds: ["s1", "s2", "s3", "s4", "s5"],
    unansweredHardCount: 10,
    unansweredCalcCount: 10,
    storage,
  });
  assert.equal(route1, null);
});

test("route 2 rotates fairly across 12 turns and enforces route2_challenge group cooldown", () => {
  const storage = createMemoryStorage();
  const context = {
    wrongQuestions: [],
    learningSummary: { attempts: 80, correct: 60, rate: 75, solved: 50, totalQuestions: 200 },
    wrongQuestionIds: [],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    checkedQuestionIds: ["s1", "s2", "s3", "s4", "s5"],
    unansweredHardCount: 20,
    unansweredCalcCount: 20,
    currentCalcMode: "all",
    storage,
  };

  let state = loadRecommendationState(storage);
  const seen = [];
  for (let i = 0; i < 12; i += 1) {
    const rec = selectSummaryRecommendation({ ...context, recState: state });
    seen.push(rec.type);
    state = recordRecommendationImpression(storage, state, rec);
  }
  assert.deepEqual(seen, [
    "quick_try",
    "weakness_focus",
    "saved_review",
    "programming_course",
    "quick_try",
    "weakness_focus",
    "hard_challenge",
    "programming_course",
    "quick_try",
    "weakness_focus",
    "calc_challenge",
    "programming_course",
  ]);

  // Group cooldown blocks a second special challenge for 2 turns even when quick_try & weakness_focus are unavailable
  const groupStorage = createMemoryStorage();
  const onlySpecials = {
    wrongQuestions: [],
    learningSummary: { attempts: 40, correct: 30, rate: 75, solved: 40, totalQuestions: 200 },
    wrongQuestionIds: [],
    everWrongQuestionIds: [],
    checkedQuestionIds: ["s1", "s2", "s3", "s4", "s5"],
    unansweredHardCount: 20,
    unansweredCalcCount: 20,
    storage: groupStorage,
  };
  let groupState = loadRecommendationState(groupStorage);
  const groupSeen = [];
  for (let i = 0; i < 4; i += 1) {
    const rec = selectSummaryRecommendation({ ...onlySpecials, recState: groupState });
    groupSeen.push(rec?.type ?? null);
    if (rec) {
      groupState = recordRecommendationImpression(groupStorage, groupState, rec);
    } else {
      groupState = { ...groupState, turn: groupState.turn + 1 };
    }
  }
  assert.deepEqual(groupSeen, [
    "saved_review",
    "programming_course",
    null,
    "hard_challenge",
  ]);
});

test("startRecommendedSavedSession, startRecommendedCalcSession, and startRecommendedHardSession filter properly", async () => {
  const appSource = readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
  const savedMatch = appSource.match(/function startRecommendedSavedSession\([\s\S]*?(?=\nfunction startRecommendedCalcSession\()/);
  const calcMatch = appSource.match(/function startRecommendedCalcSession\([\s\S]*?(?=\nasync function startRecommendedHardSession\()/);
  const hardMatch = appSource.match(/async function startRecommendedHardSession\([\s\S]*?(?=\nasync function openRecommendationInReader\()/);
  assert.ok(savedMatch && calcMatch && hardMatch, "All three starter functions should exist");

  const selectCalls = [];
  const selectRecommendedQuestionSet = (pool, count, options = {}) => {
    selectCalls.push({ pool, count, options });
    return pool.slice(0, count);
  };

  // saved_review
  {
    const allQuestions = ["s1", "s2", "s3", "s4", "s5", "s6", "other"].map((id) => ({ id }));
    let checkedIds = ["s1", "s2", "s3", "s4", "s5", "s6"];
    let began = [];
    let shownStart = 0;
    const savedFn = new Function(
      "state", "FIELD_DEFINITIONS", "learningRecord", "detachSummaryReader",
      "selectRecommendedQuestionSet", "completeSummaryExit", "beginSession", "showStart",
      `${savedMatch[0]}\nreturn startRecommendedSavedSession;`,
    )(
      { allQuestions }, [],
      { summarize: () => ({ checkedQuestionIds: checkedIds }) },
      () => {}, selectRecommendedQuestionSet, () => {},
      (selected, opts) => { began.push({ selected, opts }); return true; },
      () => { shownStart += 1; },
    );
    assert.equal(savedFn(), true);
    assert.deepEqual(began[0].selected.map((q) => q.id), ["s1", "s2", "s3", "s4", "s5"]);
    assert.deepEqual(began[0].opts, { sessionMode: "standard" });
    assert.equal(selectCalls.at(-1).options.limitCalculation, true);
    checkedIds = [];
    assert.equal(savedFn(), false);
    assert.equal(shownStart, 1);
  }

  // calc_challenge
  {
    const allQuestions = [
      { id: "c1", difficulty: "calculation_basic" },
      { id: "c2", difficulty: "calculation_basic" },
      { id: "c3", difficulty: "calculation_basic" },
      { id: "c4", difficulty: "calculation_basic" },
      { id: "c5", difficulty: "calculation_basic" },
      { id: "c_done", difficulty: "calculation_basic" },
      { id: "n1", difficulty: "basic" },
    ];
    let began = [];
    const calcFn = new Function(
      "state", "learningRecord", "detachSummaryReader",
      "selectRecommendedQuestionSet", "completeSummaryExit", "beginSession", "showStart",
      `${calcMatch[0]}\nreturn startRecommendedCalcSession;`,
    )(
      { allQuestions },
      { getQuestion: (id) => ({ attempts: id === "c_done" ? 1 : 0 }) },
      () => {}, selectRecommendedQuestionSet, () => {},
      (selected, opts) => { began.push({ selected, opts }); return true; },
      () => {},
    );
    assert.equal(calcFn(), true);
    assert.deepEqual(began[0].selected.map((q) => q.id), ["c1", "c2", "c3", "c4", "c5"]);
    assert.deepEqual(began[0].opts, { sessionMode: "standard" });
    assert.equal(selectCalls.at(-1).options.limitCalculation, false);
  }

  // hard_challenge (Bayesian prior 75%, strength 10)
  {
    const allQuestions = ["h1", "h2", "h3", "h4", "h5", "h_done", "easy", "low_att"].map((id) => ({ id }));
    const stats = new Map([
      ["h1", { attempts: 30, correct: 10 }],      // 44%
      ["h2", { attempts: 20, correct: 5 }],       // 42%
      ["h3", { attempts: 25, correct: 8 }],       // 44%
      ["h4", { attempts: 40, correct: 15 }],      // 45%
      ["h5", { attempts: 50, correct: 20 }],      // 46%
      ["h_done", { attempts: 20, correct: 2 }],   // 32% but answered
      ["easy", { attempts: 20, correct: 15 }],    // 75% (excluded)
      ["low_att", { attempts: 2, correct: 0 }],   // 63% (excluded)
    ]);
    let resolveLoad;
    let loadCount = 0;
    let began = [];
    let messages = 0;
    let nextStatus = "success";
    const state = {
      sessionStarting: false,
      sessionId: 1,
      allQuestions,
      questionAttemptStatsStatus: "not_started",
      questionStats: new Map(),
    };
    const summaryView = { hidden: false };
    const button = { disabled: false, isConnected: true };

    const hardFn = new Function(
      "state", "summaryView", "loadQuestionAttemptCounts", "learningRecord",
      "getEffectiveQuestionAccuracy", "HARD_QUESTION_MAX_ACCURACY",
      "detachSummaryReader", "selectRecommendedQuestionSet", "completeSummaryExit",
      "beginSession", "showStart", "showSimilarMessage", "console",
      `${hardMatch[0]}\nreturn startRecommendedHardSession;`,
    )(
      state, summaryView,
      () => {
        loadCount += 1;
        return new Promise((resolve) => {
          resolveLoad = resolve;
        });
      },
      { getQuestion: (id) => ({ attempts: id === "h_done" ? 1 : 0 }) },
      getEffectiveQuestionAccuracy, HARD_QUESTION_MAX_ACCURACY,
      () => {}, selectRecommendedQuestionSet, () => {},
      (selected, opts) => { began.push({ selected, opts }); return true; },
      () => {}, () => { messages += 1; }, { error() {} },
    );

    // Concurrency guard + abort when summary hidden
    const first = hardFn(button);
    assert.equal(button.disabled, true);
    assert.equal(await hardFn(button), false);
    assert.equal(loadCount, 1);
    summaryView.hidden = true;
    resolveLoad();
    assert.equal(await first, false);
    assert.equal(state.sessionStarting, false);
    assert.equal(button.disabled, false);

    // Unavailable stats => shows error dialog
    summaryView.hidden = false;
    nextStatus = "unavailable";
    const failPromise = hardFn(button);
    state.questionAttemptStatsStatus = nextStatus;
    resolveLoad();
    assert.equal(await failPromise, false);
    assert.equal(messages, 1);
    assert.equal(state.sessionStarting, false);
    assert.equal(button.disabled, false);

    // Retry succeeds and picks only unanswered <=50% questions (h1..h5)
    const okPromise = hardFn(button);
    state.questionAttemptStatsStatus = "success";
    state.questionStats = stats;
    resolveLoad();
    assert.equal(await okPromise, true);
    assert.deepEqual(began[0].selected.map((q) => q.id), ["h1", "h2", "h3", "h4", "h5"]);
    assert.deepEqual(began[0].opts, { sessionMode: "standard" });
    assert.equal(selectCalls.at(-1).options.limitCalculation, true);
    assert.equal(state.sessionStarting, false);
    assert.equal(button.disabled, false);
  }
});

test("quick_try recommendation selects original mock section from session questions and falls back to unanswered sections", () => {
  const summary = { attempts: 100, correct: 80, rate: 80 };
  const pool = {
    "original:q1": ["001-q1-01"],
    "original:q2a": ["001-q2a-01"],
    "original:q2b": ["001-q2b-01"],
    "original:q3": ["001-q3-01"],
    "original:q4": ["001-q4-01"],
  };
  const pick = (sessionQuestions, historyItems = {}) => selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: summary,
    sessionQuestions,
    quickTryItemIdsByKey: pool,
    storage: createMemoryStorage({
      [QUICK_TRY_HISTORY_KEY]: JSON.stringify({ schemaVersion: 1, items: historyItems }),
    }),
  });

  const prog = pick([{ id: "1", field_ids: ["algorithm"], tags: ["配列"] }]);
  assert.equal(prog.sectionId, "q3");
  assert.equal(prog.label, "オリジナル模試 第3問（プログラミング）に挑戦する");

  const stats = pick([{ id: "2", field_ids: ["data_db"], tags: ["散布図", "相関関係"] }]);
  assert.equal(stats.sectionId, "q4");
  assert.equal(stats.label, "オリジナル模試 第4問（データの分析）に挑戦する");

  const db = pick([{ id: "3", field_ids: ["data_db"], tags: ["データベース", "主キー"] }]);
  assert.equal(db.sectionId, "q2a");
  assert.equal(db.label, "オリジナル模試 第2問A（情報システム・設計）に挑戦する");

  const sim = pick([{ id: "4", field_ids: ["design"], tags: ["シミュレーション"] }]);
  assert.equal(sim.sectionId, "q2b");
  assert.equal(sim.label, "オリジナル模試 第2問B（モデル化・シミュレーション）に挑戦する");

  const design = pick([{ id: "5", field_ids: ["design"], tags: ["アクセシビリティ"] }]);
  assert.equal(design.sectionId, "q2a");

  // When matched section (q3) is already fully answered, fall back to another unanswered original section.
  const fallback = pick(
    [{ id: "6", field_ids: ["algorithm"], tags: ["配列"] }],
    { "001-q3-01": { attempts: 1, correct: 1, lastCorrect: true } },
  );
  assert.equal(fallback.sectionId, "q1");
});

test("selectSummaryRecommendation gates weakness_focus on hasWeaknessPoolUnanswered when provided", () => {
  const storage = createMemoryStorage();
  const baseArgs = {
    wrongQuestions: [],
    learningSummary: { attempts: 30, correct: 20, rate: 67, solved: 20, totalQuestions: 100 },
    wrongQuestionIds: [],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    storage,
  };
  assert.equal(
    selectSummaryRecommendation({ ...baseArgs, hasWeaknessPoolUnanswered: false }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({ ...baseArgs, hasWeaknessPoolUnanswered: true }).type,
    "weakness_focus",
  );
  assert.equal(
    selectSummaryRecommendation({ ...baseArgs, hasWeaknessPoolUnanswered: null }).type,
    "weakness_focus",
  );
  assert.equal(
    selectSummaryRecommendation({ ...baseArgs, weaknessTargetCount: 4 }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({
      ...baseArgs,
      everWrongQuestionIds: ["q1"],
      weaknessTargetCount: 5,
    }).type,
    "programming_course",
  );
  assert.equal(
    selectSummaryRecommendation({
      ...baseArgs,
      weaknessTargetCount: 5,
    }).type,
    "weakness_focus",
  );
});

