import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCURACY_MAX,
  ACCURACY_MIN,
  ACCURACY_MIN_GAP,
  ACCURACY_STEP,
  BAYESIAN_PRIOR_RATE,
  BAYESIAN_PRIOR_STRENGTH,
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
  assert.equal(BAYESIAN_PRIOR_RATE, 75);
  assert.equal(BAYESIAN_PRIOR_STRENGTH, 10);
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

test("getEffectiveQuestionAccuracy uses Bayesian smoothing (prior 75%, strength 10)", () => {
  assert.equal(getEffectiveQuestionAccuracy(undefined), 75);
  assert.equal(getEffectiveQuestionAccuracy(null), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 0, correct: 0 }), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 25, correct: -1 }), 75);
  assert.equal(getEffectiveQuestionAccuracy({ attempts: Number.NaN, correct: 10 }), 75);

  assert.equal(getEffectiveQuestionAccuracy({ attempts: 5, correct: 0 }), 50); // 7.5 / 15 = 50%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 5, correct: 5 }), 83); // 12.5 / 15 = 83.33%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 10, correct: 0 }), 38); // 7.5 / 20 = 37.5%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 19, correct: 0 }), 26); // 7.5 / 29 = 25.86%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 0 }), 25); // 7.5 / 30 = 25%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 10 }), 58); // 17.5 / 30 = 58.33%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 15 }), 75); // 22.5 / 30 = 75%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 20 }), 92); // 27.5 / 30 = 91.67%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 300, correct: 100 }), 35); // 107.5 / 310 = 34.68%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 300, correct: 200 }), 67); // 207.5 / 310 = 66.94%
  assert.equal(getEffectiveQuestionAccuracy({ attempts: 20, correct: 25 }), 92); // clamped to 20/20
});

test("getEffectiveQuestionAccuracyExact returns unrounded Bayesian rates and 75 fallback for missing/invalid rows", () => {
  assert.equal(getEffectiveQuestionAccuracyExact(undefined), 75);
  assert.equal(getEffectiveQuestionAccuracyExact(null), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: 0, correct: 0 }), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: 25, correct: -1 }), 75);
  assert.equal(getEffectiveQuestionAccuracyExact({ attempts: Number.NaN, correct: 10 }), 75);

  const lowZero = getEffectiveQuestionAccuracyExact({ attempts: 5, correct: 0 });
  assert.ok(Math.abs(lowZero - 50) < 1e-12);
  const lowPerfect = getEffectiveQuestionAccuracyExact({ attempts: 5, correct: 5 });
  assert.ok(Math.abs(lowPerfect - (12.5 / 15) * 100) < 1e-12);

  const twoThirds = getEffectiveQuestionAccuracyExact({ attempts: 300, correct: 200 });
  const slightlyHigher = getEffectiveQuestionAccuracyExact({ attempts: 300, correct: 201 });
  assert.ok(Math.abs(twoThirds - (207.5 / 310) * 100) < 1e-12);
  assert.ok(Math.abs(slightlyHigher - (208.5 / 310) * 100) < 1e-12);
  assert.ok(slightlyHigher > twoThirds);
  assert.ok(Math.abs(getEffectiveQuestionAccuracyExact({ attempts: 20, correct: 25 }) - (27.5 / 30) * 100) < 1e-12);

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

test("matchesAccuracyStats handles boundaries with Bayesian-smoothed accuracy", () => {
  const lowAttempts = { attempts: 5, correct: 0 }; // (0 + 7.5) / 15 = 50%
  const exact65 = { attempts: 20, correct: 12 }; // (12 + 7.5) / 30 = 65%
  const exact75 = { attempts: 20, correct: 15 }; // (15 + 7.5) / 30 = 75%

  assert.equal(matchesAccuracyStats(undefined, { min: 0, max: 100 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 0, max: 100 }), true);

  assert.equal(matchesAccuracyStats(undefined, { min: 70, max: 75 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 45, max: 50 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 50, max: 75 }), true);
  assert.equal(matchesAccuracyStats(lowAttempts, { min: 55, max: 100 }), false);

  assert.equal(matchesAccuracyStats(exact65, { min: 60, max: 65 }), true);
  assert.equal(matchesAccuracyStats(exact65, { min: 70, max: 100 }), false);
  assert.equal(matchesAccuracyStats(exact65, { min: 0, max: 60 }), false);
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
