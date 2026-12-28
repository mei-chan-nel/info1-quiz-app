import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import {
  LAB_CATALOG,
  MOCK_ATTEMPT_PREFIX,
  PROGRAMMING_COURSE_URL,
  QUICK_TRY_HISTORY_KEY,
  QUICK_TRY_URL,
  RECOMMENDATION_STORAGE_KEY,
  TERM_SLUG_TO_LAB,
  TERM_STORAGE_KEY,
  WEAKNESS_MIN_EVER_WRONG_COUNT,
  evaluateProgrammingQ3Status,
  loadRecommendationState,
  recordRecommendationClick,
  recordRecommendationImpression,
  selectSummaryRecommendation,
} from "../app/recommendations.js";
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

test("route 2 checks quick_try (>=50 correct and >=70%), wrong_review (>=5), then programming course", () => {
  const storage = createMemoryStorage();

  const quick = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: { attempts: 70, correct: 50, rate: 71 },
    wrongQuestionIds: ["1", "2", "3", "4", "5"],
    storage,
  });
  assert.equal(quick.type, "quick_try");
  assert.equal(quick.url, QUICK_TRY_URL);
  assert.equal(quick.label, "実戦演習（クイックトライ）に挑戦する");
  assert.equal(quick.transitionMode, "same_tab");

  const notEnoughCorrect = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: { attempts: 50, correct: 49, rate: 98 },
    wrongQuestionIds: ["1", "2", "3", "4", "5"],
    storage,
  });
  assert.equal(notEnoughCorrect.type, "wrong_review");
  assert.equal(notEnoughCorrect.label, "間違えたままの問題に挑戦する");

  const courseFocus = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: { attempts: 10, correct: 10, rate: 100 },
    wrongQuestionIds: ["1", "2"],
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

test("route 2 selects weakness_focus only when all session answers are correct, <5 wrong remain, and >=5 distinct ever-wrong exist", () => {
  const storage = createMemoryStorage();
  const baseSummary = { attempts: 20, correct: 15, rate: 75 };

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
    label: "苦手重点の問題に挑戦する",
  });

  // 4 wrong remaining (below wrong_review threshold), 5 distinct ever-wrong => weakness_focus
  const recFour = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: ["q1", "q2", "q3", "q4"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    storage,
  });
  assert.equal(recFour.type, "weakness_focus");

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

  // >=5 wrong remaining even when wrong_review is cooling down => must NOT select weakness_focus
  const coolingWrongReview = {
    v: 1,
    turn: 1,
    consecutiveTermCount: 0,
    urlShown: { "app:wrong_review": 1 },
    urlClicked: {},
    typeShown: { wrong_review: 1 },
  };
  const recBlockedByWrongCount = selectSummaryRecommendation({
    wrongQuestions: [],
    learningSummary: baseSummary,
    wrongQuestionIds: ["q1", "q2", "q3", "q4", "q5"],
    everWrongQuestionIds: ["q1", "q2", "q3", "q4", "q5", "q6"],
    storage,
    recState: coolingWrongReview,
  });
  assert.equal(recBlockedByWrongCount.type, "programming_course");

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
  const learningSummary = { attempts: 80, correct: 60, rate: 75 };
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
  const lowSummary = { attempts: 20, correct: 15, rate: 75 };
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

test("startRecommendedWeaknessSession guards concurrency, aborts when leaving summary, retries on failure, and starts a 5-question session", async () => {
  const appSource = readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
  const match = appSource.match(/async function startRecommendedWeaknessSession\([\s\S]*?(?=\nasync function openRecommendationInReader\()/);
  assert.ok(match, "startRecommendedWeaknessSession should exist");

  const allQuestions = ["q1", "q2", "q3", "q4", "q5", "q6"].map((id) => ({ id }));
  const similarData = {
    q1: { top5: ["q2", "q3", "q4", "q5", "q6"] },
    q2: { top5: ["q1", "q3", "q4", "q5", "q6"] },
    q3: { top5: ["q1", "q2", "q4", "q5", "q6"] },
    q4: { top5: ["q1", "q2", "q3", "q5", "q6"] },
    q5: { top5: ["q1", "q2", "q3", "q4", "q6"] },
    q6: { top5: ["q1", "q2", "q3", "q4", "q5"] },
  };
  const learningRecord = {
    getEverWrongQuestionIds: () => ["q1", "q2", "q3", "q4", "q5"],
    getQuestion: (id) => (["q1", "q2", "q3", "q4", "q5"].includes(id)
      ? { attempts: 2, correct: 1, lastCorrect: true }
      : { attempts: 0, correct: 0, lastCorrect: null }),
  };

  let resolveLoad;
  let loadCount = 0;
  let detached = 0;
  let exited = 0;
  let began = [];
  let messages = 0;
  const state = { sessionStarting: false, sessionId: 1, allQuestions, weaknessCountError: true };
  const summaryView = { hidden: false };
  const button = { disabled: false, isConnected: true };

  const startFn = new Function(
    "state",
    "summaryView",
    "loadSimilarQuestions",
    "buildWeaknessWeights",
    "learningRecord",
    "selectWeaknessQuestionSet",
    "detachSummaryReader",
    "completeSummaryExit",
    "beginSession",
    "showStart",
    "showSimilarMessage",
    "console",
    `${match[0]}\nreturn startRecommendedWeaknessSession;`,
  )(
    state,
    summaryView,
    () => {
      loadCount += 1;
      return new Promise((resolve, reject) => {
        resolveLoad = { resolve, reject };
      });
    },
    buildWeaknessWeights,
    learningRecord,
    selectWeaknessQuestionSet,
    () => { detached += 1; },
    () => { exited += 1; },
    (selected, opts) => { began.push({ selected, opts }); return true; },
    () => {},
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

  // Retry succeeds and starts a 5-question standard session
  const retry = startFn(button);
  resolveLoad.resolve(similarData);
  assert.equal(await retry, true);
  assert.equal(state.weaknessCountError, false);
  assert.equal(detached, 1);
  assert.equal(exited, 1);
  assert.equal(began.length, 1);
  assert.equal(began[0].selected.length, 5);
  assert.equal(new Set(began[0].selected.map((q) => q.id)).size, 5);
  assert.deepEqual(began[0].opts, { sessionMode: "standard" });
  assert.equal(state.sessionStarting, false);
  assert.equal(button.disabled, false);
});

