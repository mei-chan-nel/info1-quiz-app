export const ACCURACY_MIN = 0;
export const ACCURACY_MAX = 100;
export const ACCURACY_STEP = 5;
export const ACCURACY_MIN_GAP = 5;
export const LOW_ATTEMPT_THRESHOLD = 20;
export const LOW_ATTEMPT_FALLBACK_RATE = 75;
export const BAYESIAN_PRIOR_RATE = LOW_ATTEMPT_FALLBACK_RATE;
export const BAYESIAN_PRIOR_STRENGTH = 10;

export function snapAccuracyValue(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return ACCURACY_MIN;
  }
  const snapped = Math.round(num / ACCURACY_STEP) * ACCURACY_STEP;
  return Math.min(ACCURACY_MAX, Math.max(ACCURACY_MIN, snapped));
}

export function normalizeAccuracyRange(min, max) {
  const validMin = typeof min === "number" && Number.isInteger(min);
  const validMax = typeof max === "number" && Number.isInteger(max);
  if (
    !validMin
    || !validMax
    || min < ACCURACY_MIN
    || max > ACCURACY_MAX
    || min % ACCURACY_STEP !== 0
    || max % ACCURACY_STEP !== 0
    || max - min < ACCURACY_MIN_GAP
  ) {
    return { min: ACCURACY_MIN, max: ACCURACY_MAX };
  }
  return { min, max };
}

export function isAccuracyFilterActive(range) {
  const normalized = normalizeAccuracyRange(range?.min, range?.max);
  return normalized.min > ACCURACY_MIN || normalized.max < ACCURACY_MAX;
}

export function getEffectiveQuestionAccuracyExact(statsRow) {
  const attempts = Number(statsRow?.attempts);
  const correct = Number(statsRow?.correct);
  if (
    !statsRow
    || !Number.isFinite(attempts)
    || attempts <= 0
    || !Number.isFinite(correct)
    || correct < 0
  ) {
    return BAYESIAN_PRIOR_RATE;
  }
  const clampedCorrect = Math.min(correct, attempts);
  const priorCorrect = BAYESIAN_PRIOR_STRENGTH * (BAYESIAN_PRIOR_RATE / 100);
  return ((clampedCorrect + priorCorrect) / (attempts + BAYESIAN_PRIOR_STRENGTH)) * 100;
}

export function getEffectiveQuestionAccuracy(statsRow) {
  return Math.round(getEffectiveQuestionAccuracyExact(statsRow));
}

export function matchesAccuracyStats(statsRow, range) {
  const normalized = normalizeAccuracyRange(range?.min, range?.max);
  if (!isAccuracyFilterActive(normalized)) {
    return true;
  }
  const rate = getEffectiveQuestionAccuracy(statsRow);
  return rate >= normalized.min && rate <= normalized.max;
}

export function formatAccuracyRangeShare(matchedCount, baseCount) {
  const matched = Math.max(0, Math.floor(Number(matchedCount) || 0));
  const base = Math.max(0, Math.floor(Number(baseCount) || 0));
  const percent = base > 0 ? Math.round((matched / base) * 100) : 0;
  return `全体の${percent}%（${matched}問）`;
}

export function computeAccuracyBubblePositions({
  min,
  max,
  trackWidth,
  thumbSize = 22,
  minLabelWidth = 34,
  maxLabelWidth = 42,
  gap = 6,
}) {
  const width = Math.max(0, Number(trackWidth) || 0);
  if (width === 0) {
    return { minLeft: 0, maxLeft: 0 };
  }
  const normalized = normalizeAccuracyRange(min, max);
  const radius = Math.min(Math.max(0, Number(thumbSize) || 0) / 2, width / 2);
  const usable = Math.max(0, width - radius * 2);

  let minLeft = radius + usable * (normalized.min / ACCURACY_MAX);
  let maxLeft = radius + usable * (normalized.max / ACCURACY_MAX);

  const halfMin = Math.max(0, Number(minLabelWidth) || 0) / 2;
  const halfMax = Math.max(0, Number(maxLabelWidth) || 0) / 2;
  const requiredDistance = halfMin + halfMax + Math.max(0, Number(gap) || 0);

  if (maxLeft - minLeft < requiredDistance) {
    const center = (minLeft + maxLeft) / 2;
    minLeft = center - requiredDistance / 2;
    maxLeft = center + requiredDistance / 2;
  }

  const minBound = halfMin;
  const maxBound = width - halfMax;
  if (minBound > maxBound - requiredDistance) {
    const fallbackCenter = width / 2;
    return { minLeft: fallbackCenter, maxLeft: fallbackCenter };
  }

  if (minLeft < minBound) {
    minLeft = minBound;
    maxLeft = Math.max(maxLeft, minLeft + requiredDistance);
  }
  if (maxLeft > maxBound) {
    maxLeft = maxBound;
    minLeft = Math.min(minLeft, maxLeft - requiredDistance);
  }
  minLeft = Math.max(minBound, Math.min(minLeft, maxBound - requiredDistance));
  maxLeft = Math.min(maxBound, Math.max(maxLeft, minLeft + requiredDistance));

  return { minLeft, maxLeft };
}

export function buildAccuracyHistogramPaths(
  rates,
  {
    width = 100,
    height = 48,
    topPadding = 4,
    sigma = 3.5,
  } = {},
) {
  const counts = new Uint32Array(ACCURACY_MAX + 1);
  let total = 0;
  for (const raw of rates || []) {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      continue;
    }
    const bucket = Math.min(ACCURACY_MAX, Math.max(ACCURACY_MIN, Math.round(value)));
    counts[bucket] += 1;
    total += 1;
  }
  if (total === 0) {
    return { hasData: false, total: 0, linePath: "", areaPath: "" };
  }

  const safeSigma = Math.max(0.5, Number(sigma) || 3.5);
  const radius = Math.ceil(safeSigma * 3);
  const twoSigmaSq = 2 * safeSigma * safeSigma;
  const densities = new Float64Array(ACCURACY_MAX + 1);
  let maxDensity = 0;

  for (let x = ACCURACY_MIN; x <= ACCURACY_MAX; x += 1) {
    const start = Math.max(ACCURACY_MIN, x - radius);
    const end = Math.min(ACCURACY_MAX, x + radius);
    let sum = 0;
    for (let k = start; k <= end; k += 1) {
      const c = counts[k];
      if (c === 0) {
        continue;
      }
      const d = x - k;
      sum += c * Math.exp(-(d * d) / twoSigmaSq);
    }
    densities[x] = sum;
    if (sum > maxDensity) {
      maxDensity = sum;
    }
  }

  if (maxDensity <= 0) {
    return { hasData: false, total: 0, linePath: "", areaPath: "" };
  }

  const usableHeight = Math.max(1, height - topPadding);
  const tailCutoff = maxDensity * 0.005;
  const commands = [];
  for (let x = ACCURACY_MIN; x <= ACCURACY_MAX; x += 1) {
    const px = Number(((x / ACCURACY_MAX) * width).toFixed(2));
    const density = densities[x] < tailCutoff ? 0 : densities[x];
    const py = Number((height - (density / maxDensity) * usableHeight).toFixed(2));
    commands.push(`${x === ACCURACY_MIN ? "M" : "L"}${px} ${py}`);
  }
  const linePath = commands.join(" ");
  const areaPath = `${linePath} L${width} ${height} L0 ${height} Z`;
  return { hasData: true, total, linePath, areaPath };
}
