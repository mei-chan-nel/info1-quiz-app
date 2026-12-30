import {
  QUESTION_SELECTION_CONFIG,
  addSessionSimilarNeighbors,
  createCalculationLimiter,
  filterCandidatesByCalculationLimit,
  isCalculationQuestion,
  partitionQuestionsByAccuracyQuantiles,
  weightedPickOne,
} from "./question-selection.js?v=2026123010";

export const WEAKNESS_SELECTION_CONFIG = Object.freeze({
  UNLOCK_COUNT: 5,
  INITIAL_WRONG: 1,
  INITIAL_RECOVERED: 0,
  INITIAL_CORRECT: -0.3,
  POOL_THRESHOLD: 0.05,
  SELF_SHARE: 0.3,
  DIRECT_SHARE: 0.6,
  SECOND_SHARE: 0.1,
  UNANSWERED_FACTOR: 1,
  WRONG_FACTOR: 0.1,
  CORRECT_FACTOR: 0.05,
  NEIGHBOR_LIMIT: 5,
  HUB_DAMPING_EXPONENT: 0.5,
});

const adjacencyGraphCache = new WeakMap();

export function hasWrongAnswer(record) {
  return Number(record?.attempts) > Number(record?.correct);
}

export function getInitialWeaknessWeight(record, config = WEAKNESS_SELECTION_CONFIG) {
  if (!(Number(record?.attempts) > 0)) return 0;
  if (hasWrongAnswer(record)) {
    // Old migrated records may have no last result; retain their known wrong history.
    return record.lastCorrect === true ? config.INITIAL_RECOVERED : config.INITIAL_WRONG;
  }
  return config.INITIAL_CORRECT;
}

export function getAnswerSelectionFactor(record, config = WEAKNESS_SELECTION_CONFIG) {
  if (!(Number(record?.attempts) > 0)) return config.UNANSWERED_FACTOR;
  return record.lastCorrect === false ? config.WRONG_FACTOR : config.CORRECT_FACTOR;
}

function countWeaknessItems(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (value instanceof Map) {
    let count = 0;
    for (const entryValue of value.values()) {
      if (Number.isFinite(entryValue) && entryValue > 0) count += 1;
    }
    return count;
  }
  if (value != null && typeof value[Symbol.iterator] === "function") {
    return new Set(value).size;
  }
  return 0;
}

export function isWeaknessUnlocked(target, everWrongOrConfig = undefined, maybeConfig = undefined) {
  const isConfigObject = everWrongOrConfig != null
    && typeof everWrongOrConfig === "object"
    && !(everWrongOrConfig instanceof Map)
    && typeof everWrongOrConfig[Symbol.iterator] !== "function"
    && "UNLOCK_COUNT" in everWrongOrConfig;
  const config = isConfigObject ? everWrongOrConfig : (maybeConfig ?? WEAKNESS_SELECTION_CONFIG);
  const unlockCount = Number(config?.UNLOCK_COUNT ?? WEAKNESS_SELECTION_CONFIG.UNLOCK_COUNT);
  if (countWeaknessItems(target) < unlockCount) {
    return false;
  }
  if (!isConfigObject && everWrongOrConfig !== undefined && everWrongOrConfig !== null) {
    return countWeaknessItems(everWrongOrConfig) >= unlockCount;
  }
  return true;
}

function uniqueStringIds(questionIds) {
  const seen = new Set();
  const ids = [];
  for (const rawId of questionIds || []) {
    const id = String(rawId);
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

function sameIdSequence(left, right) {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function getOrBuildAdjacencyGraph(similarData, ids, neighborLimit) {
  const limit = Math.max(0, Math.floor(Number(neighborLimit) || 0));
  const useCache = similarData && typeof similarData === "object";
  if (useCache) {
    const cached = adjacencyGraphCache.get(similarData);
    if (cached && cached.neighborLimit === limit && sameIdSequence(cached.ids, ids)) {
      return cached;
    }
  }

  const count = ids.length;
  const idToIndex = new Map();
  for (let i = 0; i < count; i += 1) {
    idToIndex.set(ids[i], i);
  }
  const stride = Math.max(1, limit);
  const neighbors = new Int32Array(count * stride).fill(-1);
  const edgeWeights = new Float64Array(count * stride);
  const degrees = new Uint8Array(count);
  const inDegrees = new Uint16Array(count);

  if (limit > 0 && useCache) {
    for (let i = 0; i < count; i += 1) {
      const top5 = similarData[ids[i]]?.top5;
      if (!Array.isArray(top5) || !top5.length) continue;
      const base = i * stride;
      const sliceEnd = Math.min(limit, top5.length);
      let deg = 0;
      let rawSum = 0;
      for (let j = 0; j < sliceEnd; j += 1) {
        const targetIndex = idToIndex.get(String(top5[j]));
        if (targetIndex === undefined) continue;
        let duplicate = false;
        for (let k = 0; k < deg; k += 1) {
          if (neighbors[base + k] === targetIndex) {
            duplicate = true;
            break;
          }
        }
        if (duplicate) continue;
        const rankWeight = limit - j;
        neighbors[base + deg] = targetIndex;
        edgeWeights[base + deg] = rankWeight;
        rawSum += rankWeight;
        inDegrees[targetIndex] += 1;
        deg += 1;
      }
      if (rawSum > 0) {
        for (let k = 0; k < deg; k += 1) {
          edgeWeights[base + k] /= rawSum;
        }
      }
      degrees[i] = deg;
    }
  }

  const graph = { ids, idToIndex, neighborLimit: limit, stride, neighbors, edgeWeights, degrees, inDegrees };
  if (useCache) {
    adjacencyGraphCache.set(similarData, graph);
  }
  return graph;
}

export function buildWeaknessWeights({
  questionIds,
  answeredQuestionIds = null,
  everWrongQuestionIds = null,
  getRecord,
  similarData,
  config = WEAKNESS_SELECTION_CONFIG,
}) {
  const ids = uniqueStringIds(questionIds);
  const count = ids.length;
  const limit = Number(config?.NEIGHBOR_LIMIT ?? WEAKNESS_SELECTION_CONFIG.NEIGHBOR_LIMIT);
  const graph = getOrBuildAdjacencyGraph(similarData, ids, limit);
  const { idToIndex, stride, neighbors, edgeWeights, degrees, inDegrees } = graph;

  const recordsByIndex = new Map();
  const recordForIndex = (index) => {
    if (!recordsByIndex.has(index)) {
      recordsByIndex.set(index, getRecord(ids[index]));
    }
    return recordsByIndex.get(index);
  };

  const initArr = new Float64Array(count);
  const sourceIndices = new Set();
  if (answeredQuestionIds != null) {
    for (const rawId of answeredQuestionIds) {
      const index = idToIndex.get(String(rawId));
      if (index !== undefined) sourceIndices.add(index);
    }
    if (everWrongQuestionIds != null) {
      for (const rawId of everWrongQuestionIds) {
        const index = idToIndex.get(String(rawId));
        if (index !== undefined) sourceIndices.add(index);
      }
    }
  } else {
    for (let i = 0; i < count; i += 1) {
      sourceIndices.add(i);
    }
  }

  for (const index of sourceIndices) {
    const weight = getInitialWeaknessWeight(recordForIndex(index), config);
    if (weight !== 0) {
      initArr[index] = weight;
    }
  }

  const hubExponent = Number(
    config?.HUB_DAMPING_EXPONENT ?? WEAKNESS_SELECTION_CONFIG.HUB_DAMPING_EXPONENT,
  );
  const dampHubs = limit > 0 && Number.isFinite(hubExponent) && hubExponent > 0;

  // Sparse, directed 2-hop propagation using rank-weighted TypedArrays with one-sided hub dampening.
  const d1Arr = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const weight = initArr[i];
    const deg = degrees[i];
    if (weight === 0 || deg === 0) continue;
    const base = i * stride;
    for (let j = 0; j < deg; j += 1) {
      d1Arr[neighbors[base + j]] += weight * edgeWeights[base + j];
    }
  }
  if (dampHubs) {
    for (let i = 0; i < count; i += 1) {
      if (d1Arr[i] !== 0 && inDegrees[i] > limit) {
        d1Arr[i] *= (limit / inDegrees[i]) ** hubExponent;
      }
    }
  }

  const d2Arr = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const weight = d1Arr[i];
    const deg = degrees[i];
    if (weight === 0 || deg === 0) continue;
    const base = i * stride;
    for (let j = 0; j < deg; j += 1) {
      d2Arr[neighbors[base + j]] += weight * edgeWeights[base + j];
    }
  }
  if (dampHubs) {
    for (let i = 0; i < count; i += 1) {
      if (d2Arr[i] !== 0 && inDegrees[i] > limit) {
        d2Arr[i] *= (limit / inDegrees[i]) ** hubExponent;
      }
    }
  }

  const selfShare = Number(config?.SELF_SHARE ?? WEAKNESS_SELECTION_CONFIG.SELF_SHARE);
  const directShare = Number(config?.DIRECT_SHARE ?? WEAKNESS_SELECTION_CONFIG.DIRECT_SHARE);
  const secondShare = Number(config?.SECOND_SHARE ?? WEAKNESS_SELECTION_CONFIG.SECOND_SHARE);
  const poolThreshold = Number(config?.POOL_THRESHOLD ?? WEAKNESS_SELECTION_CONFIG.POOL_THRESHOLD);

  const initialWeights = new Map();
  const directWeights = new Map();
  const secondWeights = new Map();
  const propagatedWeights = new Map();
  const weights = new Map();

  for (let i = 0; i < count; i += 1) {
    const w0 = initArr[i];
    const w1 = d1Arr[i];
    const w2 = d2Arr[i];
    if (w0 === 0 && w1 === 0 && w2 === 0) continue;
    const id = ids[i];
    if (w0 !== 0) initialWeights.set(id, w0);
    if (w1 !== 0) directWeights.set(id, w1);
    if (w2 !== 0) secondWeights.set(id, w2);
    const propagated = selfShare * w0 + directShare * w1 + secondShare * w2;
    propagatedWeights.set(id, propagated);
    if (propagated > 0 && propagated >= poolThreshold) {
      const finalWeight = propagated * getAnswerSelectionFactor(recordForIndex(i), config);
      if (finalWeight > 0) {
        weights.set(id, finalWeight);
      }
    }
  }

  return { initialWeights, directWeights, secondWeights, propagatedWeights, weights };
}

// questions must already satisfy the existing field, answer and calculation filters.
export function selectWeaknessQuestionSet({
  questions,
  count,
  weights,
  getAccuracy = null,
  similarData = null,
  limitCalculation = false,
  quantileExponent = 1,
  random = Math.random,
}) {
  const candidates = [...new Map((questions || []).filter((question) => question?.id)
    .map((question) => [String(question.id), question])).values()];
  const selectionCount = Math.min(Math.max(0, Math.floor(Number(count) || 0)), candidates.length);
  const positive = candidates.filter((question) => {
    const weight = weights.get(String(question.id));
    return Number.isFinite(weight) && weight > 0;
  });
  const effectiveCount = Math.min(selectionCount, positive.length);
  if (!effectiveCount) {
    return [];
  }
  const calcLimiter = createCalculationLimiter({
    questions: positive,
    selectionCount: effectiveCount,
    limitCalculation,
  });
  const sessionSimilarIds = new Set();
  const similarPenalty = QUESTION_SELECTION_CONFIG.SESSION_SIMILAR_PENALTY_WEIGHT;
  let lastWasCalc = false;
  let calcPickedCount = 0;

  const pickOne = (pool) => {
    const activePool = filterCandidatesByCalculationLimit(pool, {
      limiter: calcLimiter,
      lastWasCalc,
      calcPickedCount,
    });
    const question = weightedPickOne(activePool, {
      getWeight: (candidate) => {
        const id = String(candidate.id);
        const base = weights.get(id);
        return sessionSimilarIds.has(id) ? base * similarPenalty : base;
      },
      random,
    });
    if (question) {
      lastWasCalc = isCalculationQuestion(question);
      if (lastWasCalc) {
        calcPickedCount += 1;
      }
      addSessionSimilarNeighbors(
        sessionSimilarIds,
        question.id,
        similarData,
        QUESTION_SELECTION_CONFIG.SIMILAR_NEIGHBOR_LIMIT,
      );
    }
    return question;
  };

  if (typeof getAccuracy === "function") {
    const maxBuckets = Math.max(
      1,
      Math.floor(Number(QUESTION_SELECTION_CONFIG.MAX_QUANTILE_BUCKETS) || 10),
    );
    const selected = [];
    let remaining = [...positive];
    while (selected.length < effectiveCount && remaining.length > 0) {
      const roundCount = Math.min(
        effectiveCount - selected.length,
        maxBuckets,
        remaining.length,
      );
      const buckets = partitionQuestionsByAccuracyQuantiles({
        questions: remaining,
        count: roundCount,
        getAccuracy,
        quantileExponent,
        random,
      });
      const pickedIds = new Set();
      for (const bucket of buckets) {
        const question = pickOne(bucket);
        if (question) {
          selected.push(question);
          pickedIds.add(String(question.id));
        }
      }
      if (!pickedIds.size) {
        break;
      }
      remaining = remaining.filter((question) => !pickedIds.has(String(question.id)));
    }
    return selected;
  }
  const selected = [];
  while (selected.length < effectiveCount && positive.length) {
    const question = pickOne(positive);
    if (!question) {
      break;
    }
    selected.push(question);
    positive.splice(positive.indexOf(question), 1);
  }
  return selected;
}
