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
  evaluateProgrammingQ3Status,
  loadRecommendationState,
  recordRecommendationClick,
  recordRecommendationImpression,
  selectSummaryRecommendation,
} from "../app/recommendations.js";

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
  assert.equal(rec.label, "間違えたままの問題（5題）に挑戦する");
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
  assert.equal(notEnoughCorrect.label, "間違えたままの問題（5題）に挑戦する");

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
