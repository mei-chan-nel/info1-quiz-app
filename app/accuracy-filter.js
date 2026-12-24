export const ACCURACY_MIN = 0;
export const ACCURACY_MAX = 100;
export const LOW_ATTEMPT_THRESHOLD = 20;
export const LOW_ATTEMPT_FALLBACK_RATE = 75;

export function normalizeAccuracyRange(min, max) {
  const validMin = typeof min === "number" && Number.isInteger(min);
  const validMax = typeof max === "number" && Number.isInteger(max);
  if (
    !validMin
    || !validMax
    || min < ACCURACY_MIN
    || max > ACCURACY_MAX
    || min > max
  ) {
    return { min: ACCURACY_MIN, max: ACCURACY_MAX };
  }
  return { min, max };
}

export function isAccuracyFilterActive(range) {
  const normalized = normalizeAccuracyRange(range?.min, range?.max);
  return normalized.min > ACCURACY_MIN || normalized.max < ACCURACY_MAX;
}

export function getEffectiveQuestionAccuracy(statsRow) {
  const attempts = Number(statsRow?.attempts);
  const correct = Number(statsRow?.correct);
  if (
    !statsRow
    || !Number.isFinite(attempts)
    || attempts < LOW_ATTEMPT_THRESHOLD
    || !Number.isFinite(correct)
    || correct < 0
  ) {
    return LOW_ATTEMPT_FALLBACK_RATE;
  }
  const clampedCorrect = Math.min(correct, attempts);
  return Math.round((clampedCorrect / attempts) * 100);
}

export function matchesAccuracyStats(statsRow, range) {
  const normalized = normalizeAccuracyRange(range?.min, range?.max);
  if (!isAccuracyFilterActive(normalized)) {
    return true;
  }
  const rate = getEffectiveQuestionAccuracy(statsRow);
  return rate >= normalized.min && rate <= normalized.max;
}

export function formatAccuracyRangeSummary(range) {
  const normalized = normalizeAccuracyRange(range?.min, range?.max);
  return `正答率：${normalized.min} - ${normalized.max}%`;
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
