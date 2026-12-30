export const QUESTION_SELECTION_CONFIG = Object.freeze({
  ATTEMPT_WEIGHT_PSEUDOCOUNT: 4,
  ATTEMPT_WEIGHT_MIN: 0.75,
  ATTEMPT_WEIGHT_MAX: 1.75,
  ATTEMPT_BOOST_MAX_ATTEMPTS: 30,
  RECENT_ANSWER_RATIO: 0.10,
  RECENT_ANSWER_WEIGHT: 0.25,
  RECENT_ANSWER_VALID_DAYS: 30,
  STALE_WRONG_WEIGHT: 1.2,
  STALE_WRONG_RAMP_DAYS: 30,
  UNANSWERED_WEIGHT: 1.4,
  WRONG_SIMILAR_BOOST_WEIGHT: 1.3,
  WEAKNESS_BOOST_MAX_DELTA: 0.3,
  WEAKNESS_BOOST_SCALE: 0.15,
  SESSION_SIMILAR_PENALTY_WEIGHT: 0.15,
  SIMILAR_NEIGHBOR_LIMIT: 5,
  CALC_HIGH_RATIO_THRESHOLD: 0.40,
  FIRST_VISITOR_MAX_ATTEMPTS: 15,
  HEAVY_USER_MIN_ATTEMPTS: 50,
  FIRST_VISITOR_QUANTILE_EXPONENT: 1.25,
  ADAPTIVE_QUANTILE_BASELINE_ACCURACY: 75,
  ADAPTIVE_QUANTILE_EXPONENT_MIN: 0.65,
  ADAPTIVE_QUANTILE_EXPONENT_MAX: 1.50,
  ADAPTIVE_QUANTILE_SLOPE: 0.025,
  QUESTION_STATS_BATCH_SIZE: 200,
  MAX_QUANTILE_BUCKETS: 10,
});

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const DEFAULT_FALLBACK_FIELD = "__fallback__";
const reverseSimilarCache = new WeakMap();

export function medianOfPositiveValues(values) {
  const positiveValues = Array.from(values || [])
    .map(Number)
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((left, right) => left - right);
  if (!positiveValues.length) {
    return 0;
  }
  const middle = Math.floor(positiveValues.length / 2);
  if (positiveValues.length % 2 === 1) {
    return positiveValues[middle];
  }
  return (positiveValues[middle - 1] + positiveValues[middle]) / 2;
}

export function calculateAttemptWeight({
  attempts,
  fieldMedian,
  statsAvailable = true,
  config = QUESTION_SELECTION_CONFIG,
}) {
  if (!statsAvailable || fieldMedian === 0) {
    return 1;
  }
  const attemptCount = Number(attempts);
  const median = Number(fieldMedian);
  if (
    !Number.isFinite(attemptCount) ||
    attemptCount < 0 ||
    !Number.isFinite(median) ||
    median < 0
  ) {
    return 1;
  }
  const maxBoostAttempts = Number(
    config?.ATTEMPT_BOOST_MAX_ATTEMPTS ?? QUESTION_SELECTION_CONFIG.ATTEMPT_BOOST_MAX_ATTEMPTS,
  );
  if (Number.isFinite(maxBoostAttempts) && attemptCount > maxBoostAttempts) {
    return 1;
  }
  const pseudocount = Number(
    config?.ATTEMPT_WEIGHT_PSEUDOCOUNT ?? QUESTION_SELECTION_CONFIG.ATTEMPT_WEIGHT_PSEUDOCOUNT,
  );
  const maxWeight = Number(
    config?.ATTEMPT_WEIGHT_MAX ?? QUESTION_SELECTION_CONFIG.ATTEMPT_WEIGHT_MAX,
  );
  const rawWeight = Math.sqrt(
    (maxBoostAttempts + 1 + pseudocount) / (attemptCount + pseudocount),
  );
  if (!Number.isFinite(rawWeight) || rawWeight <= 0) {
    return 1;
  }
  return Math.min(Math.max(rawWeight, 1), maxWeight);
}

export function getRecentAnsweredQuestionIds({
  questions,
  getAnsweredAt,
  now = Date.now(),
  config = QUESTION_SELECTION_CONFIG,
}) {
  const candidates = Array.isArray(questions) ? questions : [];
  const currentTime = Number(now);
  if (!Number.isFinite(currentTime) || typeof getAnsweredAt !== "function") {
    return new Set();
  }
  const validDays =
    Number(config?.RECENT_ANSWER_VALID_DAYS)
    || QUESTION_SELECTION_CONFIG.RECENT_ANSWER_VALID_DAYS;
  const validMs = validDays * MILLISECONDS_PER_DAY;
  const recentIds = new Set();
  for (const question of candidates) {
    const answeredAt = Number(getAnsweredAt(question));
    const answeredAge = currentTime - answeredAt;
    if (
      Number.isFinite(answeredAt) &&
      answeredAt > 0 &&
      answeredAge >= 0 &&
      answeredAge <= validMs
    ) {
      recentIds.add(getQuestionId(question));
    }
  }
  return recentIds;
}

export function calculateStaleWrongWeight({
  lastCorrect,
  answeredAt,
  now = Date.now(),
  config = QUESTION_SELECTION_CONFIG,
}) {
  if (lastCorrect !== false) {
    return 1;
  }
  const currentTime = Number(now);
  const answeredTime = Number(answeredAt);
  const validDays =
    Number(config?.RECENT_ANSWER_VALID_DAYS)
    || QUESTION_SELECTION_CONFIG.RECENT_ANSWER_VALID_DAYS;
  const validMs = validDays * MILLISECONDS_PER_DAY;
  const answeredAge = currentTime - answeredTime;
  if (
    !Number.isFinite(currentTime)
    || !Number.isFinite(answeredTime)
    || answeredTime <= 0
    || answeredAge <= validMs
  ) {
    return 1;
  }
  const maxWeight = Number(
    config?.STALE_WRONG_WEIGHT ?? QUESTION_SELECTION_CONFIG.STALE_WRONG_WEIGHT,
  );
  if (!Number.isFinite(maxWeight) || maxWeight <= 1) {
    return 1;
  }
  const rampDays = Number(
    config?.STALE_WRONG_RAMP_DAYS ?? QUESTION_SELECTION_CONFIG.STALE_WRONG_RAMP_DAYS,
  );
  if (!Number.isFinite(rampDays) || rampDays <= 0) {
    return maxWeight;
  }
  const extraDays = (answeredAge - validMs) / MILLISECONDS_PER_DAY;
  return 1 + (maxWeight - 1) * Math.min(1, extraDays / rampDays);
}

export function getStaleWrongWeights({
  questions,
  getUserRecord = null,
  getAnsweredAt = null,
  now = Date.now(),
  config = QUESTION_SELECTION_CONFIG,
}) {
  const candidates = Array.isArray(questions) ? questions : [];
  const staleWrongWeights = new Map();
  if (!Number.isFinite(Number(now)) || typeof getUserRecord !== "function") {
    return staleWrongWeights;
  }
  for (const question of candidates) {
    const record = getUserRecord(question);
    const answeredAt = typeof getAnsweredAt === "function"
      ? getAnsweredAt(question)
      : record?.answeredAt;
    const weight = calculateStaleWrongWeight({
      lastCorrect: record?.lastCorrect,
      answeredAt,
      now,
      config,
    });
    if (weight > 1) {
      staleWrongWeights.set(getQuestionId(question), weight);
    }
  }
  return staleWrongWeights;
}

export function getStaleWrongQuestionIds(options) {
  return new Set(getStaleWrongWeights(options).keys());
}

export function calculateWeaknessBoostWeight(score, config = QUESTION_SELECTION_CONFIG) {
  const numericScore = Number(score);
  if (!Number.isFinite(numericScore) || numericScore <= 0) {
    return 1;
  }
  const maxDelta = Number(
    config?.WEAKNESS_BOOST_MAX_DELTA ?? QUESTION_SELECTION_CONFIG.WEAKNESS_BOOST_MAX_DELTA,
  );
  const scale = Number(
    config?.WEAKNESS_BOOST_SCALE ?? QUESTION_SELECTION_CONFIG.WEAKNESS_BOOST_SCALE,
  );
  if (!Number.isFinite(maxDelta) || maxDelta <= 0 || !Number.isFinite(scale) || scale <= 0) {
    return 1;
  }
  return 1 + maxDelta * (1 - Math.exp(-numericScore / scale));
}

export function weightedPickOne(
  items,
  {
    getWeight = () => 1,
    random = Math.random,
  } = {},
) {
  const candidates = Array.from(items || []);
  if (!candidates.length) {
    return null;
  }
  const weights = candidates.map((item) => {
    const value = Number(getWeight(item));
    return Number.isFinite(value) && value > 0 ? value : 0;
  });
  const totalWeight = weights.reduce((total, weight) => total + weight, 0);
  const randomValue = normalizeRandomValue(random());
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    return candidates[Math.floor(randomValue * candidates.length)];
  }
  const target = randomValue * totalWeight;
  let cumulativeWeight = 0;
  for (let index = 0; index < candidates.length; index += 1) {
    cumulativeWeight += weights[index];
    if (target < cumulativeWeight) {
      return candidates[index];
    }
  }
  return candidates[candidates.length - 1];
}

export function assignQuestionToSelectionField({
  question,
  selectedFieldIds,
  fieldOrder,
  onWarning = () => {},
}) {
  const selected = new Set(Array.from(selectedFieldIds || [], String));
  const orderedFields = uniqueStrings(fieldOrder);
  const primaryField = String(question?.field_ids?.[0] || "");
  if (primaryField && selected.has(primaryField)) {
    return primaryField;
  }
  const fallbackField =
    orderedFields.find((fieldId) => selected.has(fieldId)) ||
    [...selected].sort(compareIds)[0] ||
    primaryField ||
    DEFAULT_FALLBACK_FIELD;
  onWarning(
    `抽選用分野を決定できなかったため、問題 ${getQuestionId(question) || "(IDなし)"} を ${fallbackField} に割り当てました。`,
  );
  return fallbackField;
}

export function groupQuestionsBySelectionField({
  questions,
  selectedFieldIds,
  fieldOrder,
  onWarning = () => {},
}) {
  const selected = uniqueStrings(selectedFieldIds);
  const orderedFields = uniqueStrings(fieldOrder);
  const groups = new Map();
  const fieldByQuestionId = new Map();
  for (const fieldId of orderedFields) {
    if (selected.includes(fieldId)) {
      groups.set(fieldId, []);
    }
  }
  for (const question of questions || []) {
    const fieldId = assignQuestionToSelectionField({
      question,
      selectedFieldIds: selected,
      fieldOrder: orderedFields,
      onWarning,
    });
    if (!groups.has(fieldId)) {
      groups.set(fieldId, []);
    }
    groups.get(fieldId).push(question);
    fieldByQuestionId.set(getQuestionId(question), fieldId);
  }
  return { groups, fieldByQuestionId };
}

export function getWrongSimilarQuestionIds({
  wrongQuestionIds,
  similarData,
  neighborLimit = QUESTION_SELECTION_CONFIG.SIMILAR_NEIGHBOR_LIMIT,
}) {
  const wrongSet = new Set(Array.from(wrongQuestionIds || [], String).filter(Boolean));
  const result = new Set();
  if (!wrongSet.size || !similarData || typeof similarData !== "object") {
    return result;
  }
  const limit = Math.max(0, Math.floor(Number(neighborLimit) || 0));
  for (const wrongId of wrongSet) {
    const top5 = similarData[wrongId]?.top5;
    if (!Array.isArray(top5)) {
      continue;
    }
    for (const rawNeighborId of top5.slice(0, limit)) {
      const neighborId = String(rawNeighborId || "").trim();
      if (neighborId && !wrongSet.has(neighborId)) {
        result.add(neighborId);
      }
    }
  }
  return result;
}

function getReverseSimilarNeighbors(similarData, limit) {
  let byLimit = reverseSimilarCache.get(similarData);
  if (!byLimit) {
    byLimit = new Map();
    reverseSimilarCache.set(similarData, byLimit);
  }
  let reverseMap = byLimit.get(limit);
  if (reverseMap) {
    return reverseMap;
  }
  reverseMap = new Map();
  for (const [sourceId, entry] of Object.entries(similarData)) {
    const cleanSource = String(sourceId || "").trim();
    const top5 = entry?.top5;
    if (!cleanSource || !Array.isArray(top5)) {
      continue;
    }
    for (const rawNeighborId of top5.slice(0, limit)) {
      const neighborId = String(rawNeighborId || "").trim();
      if (!neighborId || neighborId === cleanSource) {
        continue;
      }
      let sources = reverseMap.get(neighborId);
      if (!sources) {
        sources = [];
        reverseMap.set(neighborId, sources);
      }
      sources.push(cleanSource);
    }
  }
  byLimit.set(limit, reverseMap);
  return reverseMap;
}

export function addSessionSimilarNeighbors(
  sessionSimilarIds,
  questionId,
  similarData,
  neighborLimit = QUESTION_SELECTION_CONFIG.SIMILAR_NEIGHBOR_LIMIT,
) {
  if (!(sessionSimilarIds instanceof Set) || !similarData || typeof similarData !== "object") {
    return;
  }
  const cleanId = String(questionId || "").trim();
  if (!cleanId) {
    return;
  }
  const limit = Math.max(0, Math.floor(Number(neighborLimit) || 0));
  if (!limit) {
    return;
  }
  const top5 = similarData[cleanId]?.top5;
  if (Array.isArray(top5)) {
    for (const rawNeighborId of top5.slice(0, limit)) {
      const neighborId = String(rawNeighborId || "").trim();
      if (neighborId && neighborId !== cleanId) {
        sessionSimilarIds.add(neighborId);
      }
    }
  }
  const reverseSources = getReverseSimilarNeighbors(similarData, limit).get(cleanId);
  if (reverseSources) {
    for (const sourceId of reverseSources) {
      if (sourceId !== cleanId) {
        sessionSimilarIds.add(sourceId);
      }
    }
  }
}

export function isCalculationQuestion(question) {
  return question?.difficulty === "calculation_basic";
}

export function createCalculationLimiter({
  questions,
  selectionCount,
  limitCalculation = false,
  config = QUESTION_SELECTION_CONFIG,
}) {
  if (!limitCalculation) {
    return { active: false, maxCalcCount: Infinity };
  }
  const list = Array.isArray(questions) ? questions : [];
  if (!list.length) {
    return { active: false, maxCalcCount: Infinity };
  }
  let calcCount = 0;
  for (const question of list) {
    if (isCalculationQuestion(question)) {
      calcCount += 1;
    }
  }
  const calcRatio = calcCount / list.length;
  const threshold = Number(config?.CALC_HIGH_RATIO_THRESHOLD ?? QUESTION_SELECTION_CONFIG.CALC_HIGH_RATIO_THRESHOLD);
  const highCalcRatio = calcRatio > threshold;
  const requested = Math.max(0, Math.floor(Number(selectionCount) || 0));
  const maxCalcCount = highCalcRatio ? Infinity : Math.max(1, Math.floor(requested / 5));
  return { active: true, maxCalcCount, calcRatio, highCalcRatio };
}

export function filterCandidatesByCalculationLimit(
  candidates,
  { limiter, lastWasCalc, calcPickedCount },
) {
  if (!limiter?.active) {
    return candidates;
  }
  if (lastWasCalc || calcPickedCount >= limiter.maxCalcCount) {
    const nonCalc = candidates.filter((question) => !isCalculationQuestion(question));
    return nonCalc.length ? nonCalc : candidates;
  }
  return candidates;
}

export function calculateQuantileExponent({
  userAttempts,
  userCorrect,
  accuracyFilterActive = false,
  config = QUESTION_SELECTION_CONFIG,
}) {
  if (accuracyFilterActive) {
    return 1;
  }
  const attempts = Number(userAttempts);
  if (!Number.isFinite(attempts) || attempts < 0) {
    return 1;
  }
  const firstMax = Number(config?.FIRST_VISITOR_MAX_ATTEMPTS ?? QUESTION_SELECTION_CONFIG.FIRST_VISITOR_MAX_ATTEMPTS);
  if (attempts < firstMax) {
    return Number(
      config?.FIRST_VISITOR_QUANTILE_EXPONENT ?? QUESTION_SELECTION_CONFIG.FIRST_VISITOR_QUANTILE_EXPONENT,
    );
  }
  const heavyMin = Number(config?.HEAVY_USER_MIN_ATTEMPTS ?? QUESTION_SELECTION_CONFIG.HEAVY_USER_MIN_ATTEMPTS);
  if (attempts < heavyMin) {
    return 1;
  }
  const rawCorrect = Number(userCorrect);
  const safeCorrect = Number.isFinite(rawCorrect) ? Math.min(Math.max(rawCorrect, 0), attempts) : 0;
  const userAccuracy = (safeCorrect / attempts) * 100;
  const baseline = Number(
    config?.ADAPTIVE_QUANTILE_BASELINE_ACCURACY ?? QUESTION_SELECTION_CONFIG.ADAPTIVE_QUANTILE_BASELINE_ACCURACY,
  );
  const slope = Number(config?.ADAPTIVE_QUANTILE_SLOPE ?? QUESTION_SELECTION_CONFIG.ADAPTIVE_QUANTILE_SLOPE);
  const minExp = Number(
    config?.ADAPTIVE_QUANTILE_EXPONENT_MIN ?? QUESTION_SELECTION_CONFIG.ADAPTIVE_QUANTILE_EXPONENT_MIN,
  );
  const maxExp = Number(
    config?.ADAPTIVE_QUANTILE_EXPONENT_MAX ?? QUESTION_SELECTION_CONFIG.ADAPTIVE_QUANTILE_EXPONENT_MAX,
  );
  const raw = 1 - (userAccuracy - baseline) * slope;
  return Math.min(Math.max(raw, minExp), maxExp);
}

export function buildQuestionSelectionWeights({
  questions,
  fieldByQuestionId,
  attemptCounts = new Map(),
  attemptStatsAvailable = false,
  recentQuestionIds = new Set(),
  staleWrongQuestionIds = new Set(),
  staleWrongWeights = null,
  getUserRecord = null,
  wrongSimilarQuestionIds = new Set(),
  weaknessScores = null,
  config = QUESTION_SELECTION_CONFIG,
}) {
  const candidates = Array.isArray(questions) ? questions : [];
  const fieldAttempts = new Map();
  if (attemptStatsAvailable) {
    for (const question of candidates) {
      const questionId = getQuestionId(question);
      const fieldId = fieldByQuestionId.get(questionId);
      if (!fieldAttempts.has(fieldId)) {
        fieldAttempts.set(fieldId, []);
      }
      fieldAttempts.get(fieldId).push(Number(attemptCounts.get(questionId) ?? 0));
    }
  }
  const fieldMedians = new Map(
    [...fieldAttempts].map(([fieldId, attempts]) => [
      fieldId,
      medianOfPositiveValues(attempts),
    ]),
  );
  const unansweredBoost = Number(config?.UNANSWERED_WEIGHT ?? QUESTION_SELECTION_CONFIG.UNANSWERED_WEIGHT);
  const staleWrongBoost = Number(config?.STALE_WRONG_WEIGHT ?? QUESTION_SELECTION_CONFIG.STALE_WRONG_WEIGHT);
  const wrongSimilarBoost = Number(
    config?.WRONG_SIMILAR_BOOST_WEIGHT ?? QUESTION_SELECTION_CONFIG.WRONG_SIMILAR_BOOST_WEIGHT,
  );
  const useWeaknessScores = weaknessScores instanceof Map;
  const useStaleWrongMap = staleWrongWeights instanceof Map;
  const weights = new Map();
  for (const question of candidates) {
    const questionId = getQuestionId(question);
    const fieldId = fieldByQuestionId.get(questionId);
    const attemptWeight = calculateAttemptWeight({
      attempts: attemptCounts.get(questionId) ?? 0,
      fieldMedian: fieldMedians.get(fieldId) ?? 0,
      statsAvailable: attemptStatsAvailable,
      config,
    });
    const unansweredWeight =
      typeof getUserRecord === "function" && !(Number(getUserRecord(question)?.attempts) > 0)
        ? unansweredBoost
        : 1;
    const recentWeight = recentQuestionIds.has(questionId)
      ? config.RECENT_ANSWER_WEIGHT
      : 1;
    const staleWrongWeight = useStaleWrongMap
      ? (staleWrongWeights.get(questionId) ?? 1)
      : (staleWrongQuestionIds.has(questionId) ? staleWrongBoost : 1);
    const weaknessBoostWeight = useWeaknessScores
      ? calculateWeaknessBoostWeight(weaknessScores.get(questionId), config)
      : (wrongSimilarQuestionIds.has(questionId) ? wrongSimilarBoost : 1);
    const rawPersonalWeight = unansweredWeight * recentWeight * staleWrongWeight * weaknessBoostWeight;
    const personalWeight = Number.isFinite(rawPersonalWeight) && rawPersonalWeight > 0
      ? rawPersonalWeight
      : 1;
    const combinedWeight = attemptWeight * personalWeight;
    weights.set(questionId, {
      attemptWeight,
      unansweredWeight,
      recentWeight,
      staleWrongWeight,
      weaknessBoostWeight,
      wrongSimilarWeight: weaknessBoostWeight,
      personalWeight,
      finalWeight:
        Number.isFinite(combinedWeight) && combinedWeight > 0
          ? combinedWeight
          : 1,
    });
  }
  return { fieldMedians, weights };
}

export function partitionQuestionsByAccuracyQuantiles({
  questions,
  count,
  getAccuracy,
  quantileExponent = 1,
  random = Math.random,
}) {
  const candidates = Array.from(questions || []);
  const bucketCount = Math.min(
    Math.max(0, Math.floor(Number(count) || 0)),
    candidates.length,
  );
  if (!bucketCount || typeof getAccuracy !== "function") {
    return [];
  }
  const entries = candidates.map((question) => {
    const raw = Number(getAccuracy(question));
    return {
      question,
      id: getQuestionId(question),
      accuracy: Number.isFinite(raw) ? raw : Number.NEGATIVE_INFINITY,
    };
  });
  entries.sort((left, right) => {
    if (left.accuracy !== right.accuracy) {
      return right.accuracy - left.accuracy;
    }
    return compareIds(left.id, right.id);
  });
  for (let runStart = 0; runStart < entries.length;) {
    let runEnd = runStart + 1;
    while (
      runEnd < entries.length
      && entries[runEnd].accuracy === entries[runStart].accuracy
    ) {
      runEnd += 1;
    }
    if (runEnd - runStart > 1) {
      for (let index = runEnd - 1; index > runStart; index -= 1) {
        const swapIndex =
          runStart + Math.floor(normalizeRandomValue(random()) * (index - runStart + 1));
        [entries[index], entries[swapIndex]] = [entries[swapIndex], entries[index]];
      }
    }
    runStart = runEnd;
  }
  const safeExponent =
    Number.isFinite(Number(quantileExponent)) && Number(quantileExponent) > 0
      ? Number(quantileExponent)
      : 1;
  const total = entries.length;
  const boundaries = [0];
  for (let index = 1; index < bucketCount; index += 1) {
    const remainingBuckets = bucketCount - index;
    const minBoundary = boundaries[index - 1] + 1;
    const maxBoundary = total - remainingBuckets;
    const ideal =
      safeExponent === 1
        ? Math.floor((index * total) / bucketCount)
        : Math.round(total * ((index / bucketCount) ** safeExponent));
    boundaries.push(Math.min(Math.max(ideal, minBoundary), maxBoundary));
  }
  boundaries.push(total);
  const buckets = [];
  for (let index = 0; index < bucketCount; index += 1) {
    buckets.push(entries.slice(boundaries[index], boundaries[index + 1]).map((entry) => entry.question));
  }
  return buckets;
}

export function selectWeightedQuestionSet({
  questions,
  count,
  selectedFieldIds,
  fieldOrder,
  attemptCounts = new Map(),
  attemptStatsAvailable = false,
  getAnsweredAt = () => null,
  getUserRecord = null,
  wrongQuestionIds = null,
  weaknessScores = null,
  similarData = null,
  limitCalculation = false,
  quantileExponent = 1,
  getAccuracy = null,
  now = Date.now(),
  random = Math.random,
  onWarning = () => {},
  config = QUESTION_SELECTION_CONFIG,
}) {
  const candidates = uniqueQuestions(questions, onWarning);
  const requestedCount = Math.max(0, Math.floor(Number(count) || 0));
  const selectionCount = Math.min(requestedCount, candidates.length);
  if (!selectionCount) {
    return [];
  }
  const { groups, fieldByQuestionId } = groupQuestionsBySelectionField({
    questions: candidates,
    selectedFieldIds,
    fieldOrder,
    onWarning,
  });
  const recentQuestionIds = getRecentAnsweredQuestionIds({
    questions: candidates,
    getAnsweredAt,
    now,
    config,
  });
  const staleWrongWeights = getStaleWrongWeights({
    questions: candidates,
    getUserRecord,
    getAnsweredAt,
    now,
    config,
  });
  const similarLimit = Number(config?.SIMILAR_NEIGHBOR_LIMIT ?? QUESTION_SELECTION_CONFIG.SIMILAR_NEIGHBOR_LIMIT);
  const wrongSimilarQuestionIds = weaknessScores === null && wrongQuestionIds
    ? getWrongSimilarQuestionIds({
      wrongQuestionIds,
      similarData,
      neighborLimit: similarLimit,
    })
    : new Set();
  const { weights } = buildQuestionSelectionWeights({
    questions: candidates,
    fieldByQuestionId,
    attemptCounts,
    attemptStatsAvailable,
    recentQuestionIds,
    staleWrongWeights,
    getUserRecord,
    wrongSimilarQuestionIds,
    weaknessScores,
    config,
  });
  const calcLimiter = createCalculationLimiter({
    questions: candidates,
    selectionCount,
    limitCalculation,
    config,
  });
  const sessionSimilarIds = new Set();
  const similarPenalty = Number(
    config?.SESSION_SIMILAR_PENALTY_WEIGHT ?? QUESTION_SELECTION_CONFIG.SESSION_SIMILAR_PENALTY_WEIGHT,
  );
  const fieldOrderKeys = [...groups.keys()];
  let lastWasCalc = false;
  let calcPickedCount = 0;

  const pickFromPool = (poolItems) => {
    const activeItems = filterCandidatesByCalculationLimit(poolItems, {
      limiter: calcLimiter,
      lastWasCalc,
      calcPickedCount,
    });
    const bucketGroups = new Map(fieldOrderKeys.map((fieldId) => [fieldId, []]));
    for (const question of activeItems) {
      const fieldId = fieldByQuestionId.get(getQuestionId(question));
      if (!bucketGroups.has(fieldId)) {
        bucketGroups.set(fieldId, []);
      }
      bucketGroups.get(fieldId).push(question);
    }
    const remainingFields = [...bucketGroups].filter(([, remaining]) => remaining.length > 0);
    if (!remainingFields.length) {
      return null;
    }
    const selectedField = weightedPickOne(remainingFields, {
      getWeight: ([, remaining]) => remaining.reduce((total, item) => {
        const id = getQuestionId(item);
        const base = weights.get(id)?.personalWeight ?? 1;
        return total + (sessionSimilarIds.has(id) ? base * similarPenalty : base);
      }, 0),
      random,
    });
    const remainingQuestions = selectedField?.[1];
    if (!remainingQuestions?.length) {
      return null;
    }
    const selectedQuestion = weightedPickOne(remainingQuestions, {
      getWeight: (question) => {
        const questionId = getQuestionId(question);
        const baseWeight = weights.get(questionId)?.finalWeight ?? 1;
        return sessionSimilarIds.has(questionId) ? baseWeight * similarPenalty : baseWeight;
      },
      random,
    });
    if (selectedQuestion) {
      lastWasCalc = isCalculationQuestion(selectedQuestion);
      if (lastWasCalc) {
        calcPickedCount += 1;
      }
      addSessionSimilarNeighbors(
        sessionSimilarIds,
        getQuestionId(selectedQuestion),
        similarData,
        similarLimit,
      );
    }
    return selectedQuestion;
  };

  if (typeof getAccuracy === "function") {
    const maxBuckets = Math.max(
      1,
      Math.floor(
        Number(config?.MAX_QUANTILE_BUCKETS)
        || QUESTION_SELECTION_CONFIG.MAX_QUANTILE_BUCKETS,
      ),
    );
    const selectedQuestions = [];
    let remainingCandidates = [...candidates];
    while (selectedQuestions.length < selectionCount && remainingCandidates.length > 0) {
      const roundCount = Math.min(
        selectionCount - selectedQuestions.length,
        maxBuckets,
        remainingCandidates.length,
      );
      const buckets = partitionQuestionsByAccuracyQuantiles({
        questions: remainingCandidates,
        count: roundCount,
        getAccuracy,
        quantileExponent,
        random,
      });
      const pickedIds = new Set();
      for (const bucket of buckets) {
        const selectedQuestion = pickFromPool(bucket);
        if (selectedQuestion) {
          selectedQuestions.push(selectedQuestion);
          pickedIds.add(getQuestionId(selectedQuestion));
        }
      }
      if (!pickedIds.size) {
        break;
      }
      remainingCandidates = remainingCandidates.filter(
        (question) => !pickedIds.has(getQuestionId(question)),
      );
    }
    return selectedQuestions;
  }
  const selectedQuestions = [];
  let remainingCandidates = [...candidates];
  while (selectedQuestions.length < selectionCount && remainingCandidates.length > 0) {
    const selectedQuestion = pickFromPool(remainingCandidates);
    if (!selectedQuestion) {
      break;
    }
    selectedQuestions.push(selectedQuestion);
    const selectedId = getQuestionId(selectedQuestion);
    remainingCandidates = remainingCandidates.filter(
      (question) => getQuestionId(question) !== selectedId,
    );
  }
  return selectedQuestions;
}

function uniqueQuestions(questions, onWarning) {
  const unique = [];
  const seenIds = new Set();
  for (const question of questions || []) {
    const questionId = getQuestionId(question);
    if (!questionId || seenIds.has(questionId)) {
      onWarning(`抽選候補から重複またはIDのない問題を除外しました: ${questionId || "(IDなし)"}`);
      continue;
    }
    seenIds.add(questionId);
    unique.push(question);
  }
  return unique;
}

function uniqueStrings(values) {
  return [...new Set(Array.from(values || [], String).filter(Boolean))];
}

function getQuestionId(question) {
  return String(question?.id || "").trim();
}

function compareIds(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function normalizeRandomValue(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    return 0;
  }
  return Math.min(number, 1 - Number.EPSILON);
}
