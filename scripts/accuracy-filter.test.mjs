import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCURACY_MAX,
  ACCURACY_MIN,
  LOW_ATTEMPT_FALLBACK_RATE,
  LOW_ATTEMPT_THRESHOLD,
  computeAccuracyBubblePositions,
  formatAccuracyRangeSummary,
  getEffectiveQuestionAccuracy,
  isAccuracyFilterActive,
  matchesAccuracyStats,
  normalizeAccuracyRange,
} from "../app/accuracy-filter.js";

test("constants match specification", () => {
  assert.equal(ACCURACY_MIN, 0);
  assert.equal(ACCURACY_MAX, 100);
  assert.equal(LOW_ATTEMPT_THRESHOLD, 20);
  assert.equal(LOW_ATTEMPT_FALLBACK_RATE, 75);
});

test("normalizeAccuracyRange accepts valid integer ranges including equal bounds and resets invalid values", () => {
  assert.deepEqual(normalizeAccuracyRange(0, 100), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(25, 80), { min: 25, max: 80 });
  assert.deepEqual(normalizeAccuracyRange(75, 75), { min: 75, max: 75 });
  assert.deepEqual(normalizeAccuracyRange(0, 0), { min: 0, max: 0 });
  assert.deepEqual(normalizeAccuracyRange(100, 100), { min: 100, max: 100 });

  assert.deepEqual(normalizeAccuracyRange(80, 20), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(-1, 50), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(50, 101), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(12.5, 50), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange("10", 50), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(undefined, undefined), { min: 0, max: 100 });
});

test("isAccuracyFilterActive distinguishes full default range from restricted ranges", () => {
  assert.equal(isAccuracyFilterActive({ min: 0, max: 100 }), false);
  assert.equal(isAccuracyFilterActive({ min: 1, max: 100 }), true);
  assert.equal(isAccuracyFilterActive({ min: 0, max: 99 }), true);
  assert.equal(isAccuracyFilterActive({ min: 75, max: 75 }), true);
  assert.equal(isAccuracyFilterActive({ min: 90, max: 10 }), false);
});

test("getEffectiveQuestionAccuracy treats fewer than 20 attempts or missing/invalid rows as 75%", () => {
  assert.equal(getEffectiveQuestionAccuracy(undefined), 75);
  assert.equal(getEffectiveQuestionAccuracy(null), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 0, correct: 0 }), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 19, correct: 0 }), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 19, correct: 19 }), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 25, correct: -1 }), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: Number.NaN, correct: 10 }), 75);

  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 0 }), 0);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 10 }), 50);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 15 }), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 20 }), 100);
  // Rounding check: 13/20 = 65%, 1/3 of 300 -> 33%, 2/3 of 300 -> 67%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 300, correct: 100 }), 33);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 300, correct: 200 }), 67);
  // Clamp correct above attempts defensively
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 25 }), 100);
});

test("matchesAccuracyStats handles boundaries and low-attempt fallback accurately", () => {
  const lowAttempts = { attempts: 5, correct: 0 }; // Treated as 75%
  const exact60 = { attempts: 20, correct: 12 }; // 60%
  const exact75 = { attempts: 20, correct: 15 }; // 75%

  // Inactive default range always matches even without stats
  assert.equal(matchesAccuracyStats(undefined, { min: 0, max: 100 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 0, max: 100 }), true);

  // Low-attempt questions (treated as 75%)
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 0, max: 75 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 75, max: 100 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 75, max: 75 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 0, max: 74 }), false);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 76, max: 100 }), false);

  // Exact boundaries for >= 20 attempts
  assert.equal(matchesAccuracyStats(exact60, { min: 60, max: 60 }), true);
  assert.equal(matchesAccuracyStats(exact60, { min: 61, max: 100 }), false);
  assert.equal(matchesAccuracyStats(exact60, { min: 0, max: 59 }), false);
  assert.equal(matchesAccuracyStats(exact75, { min: 75, max: 75 }), true);
});

test("formatAccuracyRangeSummary renders the requested Japanese summary format", () => {
  assert.equal(formatAccuracyRangeSummary({ min: 0, max: 100 }), "正答率：0 - 100%");
  assert.equal(formatAccuracyRangeSummary({ min: 30, max: 80 }), "正答率：30 - 80%");
  assert.equal(formatAccuracyRangeSummary({ min: 75, max: 75 }), "正答率：75 - 75%");
});

test("computeAccuracyBubblePositions prevents overlap and stays within track bounds", () => {
  const trackWidth = 300;
  const thumbSize = 22;
  const minLabelWidth = 36;
  const maxLabelWidth = 44;
  const gap = 6;
  const required = minLabelWidth / 2 + maxLabelWidth / 2 + gap;

  for (const [min, max] of [
    [0, 100],
    [0, 0],
    [75, 75],
    [100, 100],
    [48, 52],
    [0, 5],
    [95, 100],
  ]) {
    const { minLeft, maxLeft } = computeAccuracyBubblePositions({
      min,
      max,
      trackWidth,
      thumbSize,
      minLabelWidth,
      maxLabelWidth,
      gap,
    });
    assert.ok(minLeft >= minLabelWidth / 2 - 1e-6, `${min}-${max}: minLeft clipped (${minLeft})`);
    assert.ok(maxLeft <= trackWidth - maxLabelWidth / 2 + 1e-6, `${min}-${max}: maxLeft clipped (${maxLeft})`);
    assert.ok(maxLeft - minLeft >= required - 1e-6, `${min}-${max}: labels overlap (${maxLeft - minLeft} < ${required})`);
  }

  assert.deepEqual(computeAccuracyBubblePositions({ min: 0, max: 100, trackWidth: 0 }), {
    minLeft: 0,
    maxLeft: 0,
  });
});
