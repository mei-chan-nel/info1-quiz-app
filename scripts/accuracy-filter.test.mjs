import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCURACY_MAX,
  ACCURACY_MIN,
  ACCURACY_MIN_GAP,
  ACCURACY_STEP,
  LOW_ATTEMPT_FALLBACK_RATE,
  LOW_ATTEMPT_THRESHOLD,
  buildAccuracyHistogramPaths,
  computeAccuracyBubblePositions,
  formatAccuracyRangeShare,
  getEffectiveQuestionAccuracy,
  getEffectiveQuestionAccuracyExact,
  isAccuracyFilterActive,
  matchesAccuracyStats,
  normalizeAccuracyRange,
  snapAccuracyValue,
} from "../app/accuracy-filter.js";

test("constants match specification", () => {
  assert.equal(ACCURACY_MIN, 0);
  assert.equal(ACCURACY_MAX, 100);
  assert.equal(ACCURACY_STEP, 5);
  assert.equal(ACCURACY_MIN_GAP, 5);
  assert.equal(LOW_ATTEMPT_THRESHOLD, 20);
  assert.equal(LOW_ATTEMPT_FALLBACK_RATE, 75);
});

test("snapAccuracyValue rounds to nearest 5% and clamps to 0-100", () => {
  assert.equal(snapAccuracyValue(-12), 0);
  assert.equal(snapAccuracyValue(0), 0);
  assert.equal(snapAccuracyValue(2), 0);
  assert.equal(snapAccuracyValue(3), 5);
  assert.equal(snapAccuracyValue(47.4), 45);
  assert.equal(snapAccuracyValue(47.5), 50);
  assert.equal(snapAccuracyValue(98), 100);
  assert.equal(snapAccuracyValue(120), 100);
  assert.equal(snapAccuracyValue(Number.NaN), 0);
});

test("normalizeAccuracyRange accepts valid 5%-step non-overlapping ranges and resets invalid values", () => {
  assert.deepEqual(normalizeAccuracyRange(0, 100), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(25, 80), { min: 25, max: 80 });
  assert.deepEqual(normalizeAccuracyRange(70, 75), { min: 70, max: 75 });
  assert.deepEqual(normalizeAccuracyRange(0, 5), { min: 0, max: 5 });
  assert.deepEqual(normalizeAccuracyRange(95, 100), { min: 95, max: 100 });

  // Disallow equal bounds (overlap), non-multiples of 5, inverted, out-of-range, non-integer
  assert.deepEqual(normalizeAccuracyRange(75, 75), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(0, 0), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(100, 100), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(12, 80), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(10, 73), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(80, 20), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(-5, 50), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(50, 105), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(12.5, 50), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange("10", 50), { min: 0, max: 100 });
  assert.deepEqual(normalizeAccuracyRange(undefined, undefined), { min: 0, max: 100 });
});

test("isAccuracyFilterActive distinguishes full default range from restricted ranges", () => {
  assert.equal(isAccuracyFilterActive({ min: 0, max: 100 }), false);
  assert.equal(isAccuracyFilterActive({ min: 5, max: 100 }), true);
  assert.equal(isAccuracyFilterActive({ min: 0, max: 95 }), true);
  assert.equal(isAccuracyFilterActive({ min: 70, max: 75 }), true);
  assert.equal(isAccuracyFilterActive({ min: 75, max: 75 }), false);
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
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 300, correct: 100 }), 33);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 300, correct: 200 }), 67);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 25 }), 100);
});

test("getEffectiveQuestionAccuracyExact returns unrounded rates for 20+ attempts and 75 fallback otherwise", () => {
  assert.equal(getEffectiveQuestionAccuracyExact(undefined), 75);
  assert.equal(getEffectiveQuestionAccuracyExact(null), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: 0, correct: 0 }), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: 19, correct: 0 }), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: 19, correct: 19 }), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: 25, correct: -1 }), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: Number.NaN, correct: 10 }), 75);

  const twoThirds = getEffectiveQuestionAccuracyExact({ attempts: 300, correct: 200 });
  const slightlyHigher = getEffectiveQuestionAccuracyExact({ attempts: 300, correct: 201 });
  assert.ok(Math.abs(twoThirds - (200 / 300) * 100) < 1e-12);
  assert.equal(slightlyHigher, 67);
  assert.ok(slightlyHigher > twoThirds);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: 20, correct: 25 }), 100);

  for (const row of [
    undefined,
    { attempts: 10, correct: 2 },
    { attempts: 20, correct: 0 },
    { attempts: 300, correct: 100 },
    { attempts: 300, correct: 200 },
    { attempts: 20, correct: 20 },
  ]) {
    assert.equal(Math.round(getEffectiveQuestionAccuracyExact(row)), getEffectiveQuestionAccuracy(row));
  }
});

test("matchesAccuracyStats handles boundaries and low-attempt fallback accurately", () => {
  const lowAttempts = { attempts: 5, correct: 0 }; // Treated as 75%
  const exact60 = { attempts: 20, correct: 12 }; // 60%
  const exact75 = { attempts: 20, correct: 15 }; // 75%

  assert.equal(matchesAccuracyStats(undefined, { min: 0, max: 100 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 0, max: 100 }), true);

  assert.equal(matchesAccuracyStats(lowAttempts, { min: 0, max: 75 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 75, max: 100 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 70, max: 75 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 0, max: 70 }), false);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 80, max: 100 }), false);

  assert.equal(matchesAccuracyStats(exact60, { min: 55, max: 60 }), true);
  assert.equal(matchesAccuracyStats(exact60, { min: 65, max: 100 }), false);
  assert.equal(matchesAccuracyStats(exact60, { min: 0, max: 55 }), false);
  assert.equal(matchesAccuracyStats(exact75, { min: 75, max: 80 }), true);
});

test("formatAccuracyRangeShare formats matched percent and question count", () => {
  assert.equal(formatAccuracyRangeShare(1112, 1635), "全体の68%（1112問）");
  assert.equal(formatAccuracyRangeShare(1635, 1635), "全体の100%（1635問）");
  assert.equal(formatAccuracyRangeShare(0, 1635), "全体の0%（0問）");
  assert.equal(formatAccuracyRangeShare(0, 0), "全体の0%（0問）");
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
    [0, 5],
    [70, 75],
    [95, 100],
    [45, 55],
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

function parsePoints(linePath) {
  return linePath
    .trim()
    .split(/\s+/)
    .map((cmd) => cmd.replace(/^[ML]/, ""))
    .reduce((acc, token, idx, arr) => {
      if (idx % 2 === 0) acc.push([Number(token), Number(arr[idx + 1])]);
      return acc;
    }, []);
}

test("buildAccuracyHistogramPaths returns empty paths when no valid rates exist", () => {
  assert.deepEqual(buildAccuracyHistogramPaths([]), {
    hasData: false,
    total: 0,
    linePath: "",
    areaPath: "",
  });
  assert.deepEqual(buildAccuracyHistogramPaths([Number.NaN, Infinity, -Infinity]), {
    hasData: false,
    total: 0,
    linePath: "",
    areaPath: "",
  });
});

test("buildAccuracyHistogramPaths uses default 48px height and tapers smoothly to baseline", () => {
  const result = buildAccuracyHistogramPaths([75]);
  assert.equal(result.hasData, true);
  assert.equal(result.total, 1);
  assert.ok(result.areaPath.endsWith("L100 48 L0 48 Z"));

  const points = parsePoints(result.linePath);
  assert.equal(points.length, 101);
  assert.equal(points[75][0], 75);
  assert.equal(points[75][1], 4);
  assert.equal(points[0][1], 48);
  assert.ok(points[65][1] > points[75][1] && points[65][1] < 48);
  assert.ok(points[85][1] > points[75][1] && points[85][1] < 48);
});

test("buildAccuracyHistogramPaths normalizes multi-peak distributions and responds to subset changes", () => {
  const full = buildAccuracyHistogramPaths([30, 30, 75, 75, 75, 75]);
  const fullPoints = parsePoints(full.linePath);
  assert.equal(fullPoints[75][1], 4);
  assert.ok(fullPoints[30][1] > fullPoints[75][1] && fullPoints[30][1] < 48);
  for (const [x, y] of fullPoints) {
    assert.ok(x >= 0 && x <= 100);
    assert.ok(y >= 4 && y <= 48);
  }

  const subset = buildAccuracyHistogramPaths([30, 30]);
  const subsetPoints = parsePoints(subset.linePath);
  assert.notEqual(full.linePath, subset.linePath);
  assert.notEqual(full.areaPath, subset.areaPath);
  assert.equal(subsetPoints[30][1], 4);
  assert.equal(subsetPoints[75][1], 48);
});
