export const RECOMMENDATION_STORAGE_KEY = "info1RecommendationState:v1";
export const TERM_STORAGE_KEY = "studyAtlasTerms:v1";
export const MOCK_ATTEMPT_PREFIX = "study-atlas:mock-exams:v1:attempt:";
export const QUICK_TRY_HISTORY_KEY = "study-atlas:quick-try:v1:history";

export const COOLDOWN_URL_DISPLAY = 3;
export const COOLDOWN_URL_CLICK = 5;
export const COOLDOWN_TYPE_DISPLAY = 2;
export const MAX_CONSECUTIVE_TERMS = 2;
export const WEAKNESS_MIN_EVER_WRONG_COUNT = 5;
export const HARD_QUESTION_MAX_ACCURACY = 50;
export const HARD_CHALLENGE_MIN_CORRECT = 30;
export const HARD_CHALLENGE_MIN_RATE = 75;
export const HARD_CHALLENGE_MIN_POOL_COUNT = 5;
export const CALC_CHALLENGE_MIN_CORRECT = 10;
export const CALC_CHALLENGE_MIN_POOL_COUNT = 5;
export const SAVED_REVIEW_MIN_COUNT = 5;
export const SPECIAL_CHALLENGE_GROUP = "route2_challenge";

export const QUICK_TRY_URL = "/mock-exams/#quick-try";
export const QUICK_TRY_RETURN_URL = "/info1-quiz-app/app/?resume=summary";
export const QUICK_TRY_SECTION_ORDER = Object.freeze(["q1", "q2a", "q2b", "q3", "q4"]);
export const QUICK_TRY_SECTIONS = Object.freeze({
  q1: Object.freeze({ id: "q1", label: "第1問", theme: "小問集合" }),
  q2a: Object.freeze({ id: "q2a", label: "第2問A", theme: "情報システム・設計" }),
  q2b: Object.freeze({ id: "q2b", label: "第2問B", theme: "モデル化・シミュレーション" }),
  q3: Object.freeze({ id: "q3", label: "第3問", theme: "プログラミング" }),
  q4: Object.freeze({ id: "q4", label: "第4問", theme: "データの分析" }),
});
export const PROGRAMMING_COURSE_URL = "/archive/programming-shortest-course.html";

const QUICK_TRY_DB_TAGS = new Set([
  "データベース",
  "主キー",
  "外部キー",
  "正規化",
  "選択・射影・結合",
  "テーブル",
  "SQL",
  "POSシステム",
  "リレーショナルデータベース",
  "データモデリング",
]);
const QUICK_TRY_STATS_TAGS = new Set([
  "データサイエンス",
  "尺度",
  "相関関係",
  "外れ値・欠損値",
  "標本調査",
  "機械学習",
  "ビッグデータ",
  "グラフ",
  "一次情報",
  "二次情報",
  "相関係数",
  "オープンデータ",
  "可視化",
  "回帰分析",
  "全数調査",
  "AI",
  "散布図",
  "テキストマイニング",
  "箱ひげ図",
  "ヒストグラム",
  "クロス集計",
  "回帰直線",
  "時系列",
]);
const QUICK_TRY_SIMULATION_TAGS = new Set([
  "シミュレーション",
  "モデル化",
  "確率モデル",
  "セルオートマトン",
  "待ち行列",
  "乱数",
  "IoT",
]);

export function buildQuickTrySectionUrl(sectionId, returnUrl = QUICK_TRY_RETURN_URL) {
  const safeSection = QUICK_TRY_SECTIONS[sectionId] ? sectionId : "q3";
  const params = new URLSearchParams({
    mode: "quick",
    type: "original",
    section: safeSection,
    order: "section-random",
    autostart: "1",
  });
  if (returnUrl) params.set("return", returnUrl);
  return `/mock-exams/?${params.toString()}`;
}

// Exact mirror of termLabs in mei-chan-nel.github.io/assets/reading-links.js
export const TERM_SLUG_TO_LAB = Object.freeze({
  accessibility: "color-vision",
  algorithm: "flowchart",
  binary: "radix-conversion",
  bit: "radix-conversion",
  byte: "radix-conversion",
  "certificate-authority": "crypto-communication",
  "common-key-encryption": "crypto-communication",
  compression: "image-compression",
  cpu: "cpu-memory",
  "data-science": "statistics",
  decimal: "radix-conversion",
  "digital-certificate": "crypto-communication",
  "digital-signature": "crypto-communication",
  encryption: "crypto-communication",
  graph: "statistics/graph-reading",
  "hash-value": "crypto-communication",
  hexadecimal: "radix-conversion",
  image: "digital-image",
  "ip-address": "packet-routing",
  ipv4: "packet-routing",
  lan: "packet-routing",
  "logic-operation": "logic-circuit",
  memory: "cpu-memory",
  normalization: "relational-database",
  os: "os-work",
  packet: "packet-routing",
  pixel: "digital-image",
  "primary-key": "relational-database",
  "problem-solving": "thinking-tools",
  "public-key-encryption": "crypto-communication",
  quantization: "digital-audio",
  rgb: "digital-image",
  router: "packet-routing",
  sampling: "digital-audio",
  "selection-projection-join": "relational-database",
  simulation: "statistics/projects",
  tampering: "crypto-communication",
  "universal-design": "color-vision",
  visualization: "statistics/graph-reading",
});

// Direct tag-to-Lab supplement for frequent unpublished tags
export const SUPPLEMENTAL_TAG_TO_LAB = Object.freeze({
  "データベース": "relational-database",
  "テーブル": "relational-database",
  "主記憶装置": "cpu-memory",
  "補助記憶装置": "cpu-memory",
  "基本ソフトウェア": "os-work",
  "解像度": "digital-image",
  "加法混色": "digital-image",
  "減法混色": "digital-image",
  "CMYK": "digital-image",
  "パケット交換方式": "packet-routing",
  "IP": "packet-routing",
  "IPv6": "packet-routing",
  "論理回路": "logic-circuit",
  "浮動小数点数": "radix-conversion",
  "フローチャート": "flowchart",
  "プログラム": "flowchart",
  "配列・リスト": "flowchart",
  "探索アルゴリズム": "flowchart",
  "ブレインストーミング": "thinking-tools",
  "PDCAサイクル": "thinking-tools",
  "相関関係": "statistics/correlation",
  "相関係数": "statistics/correlation",
  "回帰分析": "statistics/correlation",
  "散布図": "statistics/correlation",
  "因果関係": "statistics/correlation",
  "外れ値・欠損値": "statistics/missing-values",
  "標本調査": "statistics/sampling",
  "箱ひげ図": "statistics/histogram",
  "オープンデータ": "statistics/projects",
});

const IMAGE_CONTEXT_TAGS = new Set(["画像", "ピクセル", "解像度", "RGB", "CMYK"]);

export const LAB_CATALOG = Object.freeze({
  "color-vision": { title: "色覚シミュレーター" },
  "cpu-memory": { title: "CPUと記憶装置" },
  "crypto-communication": { title: "暗号通信シミュレーター" },
  "digital-audio": { title: "音のデジタル化" },
  "digital-image": { title: "画像のデジタル化" },
  flowchart: { title: "フローチャートをつくる" },
  "image-compression": { title: "画像圧縮" },
  "logic-circuit": { title: "論理回路をつくる" },
  "os-work": { title: "OSの仕事" },
  "packet-routing": { title: "パケット通信とルーティング" },
  "radix-conversion": { title: "進数の変換" },
  "relational-database": { title: "リレーショナルデータベース" },
  "thinking-tools": { title: "思考ツール" },
  statistics: { title: "統計・データ分析" },
  "statistics/correlation": { title: "散布図と相関・回帰" },
  "statistics/crosstab": { title: "クロス集計" },
  "statistics/graph-reading": { title: "グラフの選び方と読み取り" },
  "statistics/histogram": { title: "データの分布" },
  "statistics/missing-values": { title: "欠損値とデータの扱い" },
  "statistics/projects": { title: "横断分析課題" },
  "statistics/sampling": { title: "標本調査と推定" },
  "statistics/time-series": { title: "時系列データの分析" },
});

function defaultStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function emptyState() {
  return {
    v: 1,
    turn: 0,
    consecutiveTermCount: 0,
    urlShown: {},
    urlClicked: {},
    typeShown: {},
  };
}

function normalizeCounterMap(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [key, raw] of Object.entries(value)) {
    const num = Number(raw);
    if (key && Number.isFinite(num) && num >= 0) {
      result[key] = Math.floor(num);
    }
  }
  return result;
}

export function loadRecommendationState(storage = defaultStorage()) {
  if (!storage) return emptyState();
  try {
    const parsed = JSON.parse(storage.getItem(RECOMMENDATION_STORAGE_KEY) || "null");
    if (!parsed || typeof parsed !== "object" || parsed.v !== 1) return emptyState();
    const turn = Number(parsed.turn);
    const consecutive = Number(parsed.consecutiveTermCount);
    return {
      v: 1,
      turn: Number.isFinite(turn) && turn >= 0 ? Math.floor(turn) : 0,
      consecutiveTermCount: Number.isFinite(consecutive) && consecutive >= 0 ? Math.floor(consecutive) : 0,
      urlShown: normalizeCounterMap(parsed.urlShown),
      urlClicked: normalizeCounterMap(parsed.urlClicked),
      typeShown: normalizeCounterMap(parsed.typeShown),
    };
  } catch {
    return emptyState();
  }
}

export function saveRecommendationState(storage = defaultStorage(), state = emptyState()) {
  if (!storage) return state;
  try {
    storage.setItem(RECOMMENDATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  return state;
}

export function isUrlCoolingDown(recState, key, nextTurn = (recState?.turn ?? 0) + 1) {
  if (!recState || !key) return false;
  const lastClicked = recState.urlClicked?.[key];
  if (Number.isFinite(lastClicked) && nextTurn - lastClicked <= COOLDOWN_URL_CLICK) {
    return true;
  }
  const lastShown = recState.urlShown?.[key];
  if (Number.isFinite(lastShown) && nextTurn - lastShown <= COOLDOWN_URL_DISPLAY) {
    return true;
  }
  return false;
}

export function isTypeCoolingDown(recState, cooldownType, nextTurn = (recState?.turn ?? 0) + 1) {
  if (!recState || !cooldownType) return false;
  const lastShown = recState.typeShown?.[cooldownType];
  return Number.isFinite(lastShown) && nextTurn - lastShown <= COOLDOWN_TYPE_DISPLAY;
}

export function recordRecommendationImpression(storage = defaultStorage(), recState = null, candidate = null) {
  const base = recState ? { ...recState, urlShown: { ...recState.urlShown }, urlClicked: { ...recState.urlClicked }, typeShown: { ...recState.typeShown } } : loadRecommendationState(storage);
  if (!candidate) return base;
  const nextTurn = base.turn + 1;
  base.turn = nextTurn;
  if (candidate.cooldownKey) {
    base.urlShown[candidate.cooldownKey] = nextTurn;
  }
  if (candidate.type === "quick_try" && candidate.url && candidate.url !== candidate.cooldownKey) {
    base.urlShown[candidate.url] = nextTurn;
  }
  if (candidate.cooldownType) {
    base.typeShown[candidate.cooldownType] = nextTurn;
  }
  if (candidate.cooldownGroup) {
    base.typeShown[candidate.cooldownGroup] = nextTurn;
  }
  if (candidate.route === "route1") {
    if (candidate.type === "term") {
      base.consecutiveTermCount = (base.consecutiveTermCount || 0) + 1;
    } else if (candidate.type === "lab") {
      base.consecutiveTermCount = 0;
    }
  }
  saveRecommendationState(storage, base);
  return base;
}

export function recordRecommendationClick(storage = defaultStorage(), recState = null, candidate = null) {
  const base = recState ? { ...recState, urlShown: { ...recState.urlShown }, urlClicked: { ...recState.urlClicked }, typeShown: { ...recState.typeShown } } : loadRecommendationState(storage);
  if (!candidate) return base;
  const clickTurn = base.turn || 1;
  if (candidate.cooldownKey) {
    base.urlClicked[candidate.cooldownKey] = clickTurn;
  }
  saveRecommendationState(storage, base);
  return base;
}

export function loadReadTermTags(storage = defaultStorage()) {
  const readTags = new Set();
  if (!storage) return readTags;
  try {
    const parsed = JSON.parse(storage.getItem(TERM_STORAGE_KEY) || "null");
    if (parsed?.v === 1 && parsed.terms && typeof parsed.terms === "object") {
      for (const [tag, state] of Object.entries(parsed.terms)) {
        if (state?.read === true) readTags.add(tag);
      }
    }
  } catch {
    // Ignore unreadable term state.
  }
  return readTags;
}

export function extractTermSlug(url) {
  if (typeof url !== "string") return "";
  const match = /\/terms\/([^/?#]+)/.exec(url);
  return match ? match[1] : "";
}

function readJsonWithBackup(storage, key) {
  for (const candidate of [key, `${key}:backup`]) {
    try {
      const raw = storage.getItem(candidate);
      if (raw) return JSON.parse(raw);
    } catch {
      // Fall back to backup copy.
    }
  }
  return null;
}

export function evaluateProgrammingQ3Status(storage = defaultStorage()) {
  const events = [];
  if (storage && typeof storage.length === "number" && typeof storage.key === "function") {
    const attemptsById = new Map();
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith(MOCK_ATTEMPT_PREFIX)) continue;
      const attemptId = key.slice(MOCK_ATTEMPT_PREFIX.length).replace(/:backup$/, "");
      if (!attemptId) continue;
      try {
        const parsed = JSON.parse(storage.getItem(key) || "null");
        if (!parsed || parsed.schemaVersion !== 1) continue;
        const prev = attemptsById.get(attemptId);
        if (!prev || Number(parsed.updatedAt || 0) >= Number(prev.updatedAt || 0)) {
          attemptsById.set(attemptId, parsed);
        }
      } catch {
        // Ignore corrupt attempt record.
      }
    }
    for (const attempt of attemptsById.values()) {
      if (attempt.discardedAt || attempt.status !== "graded" || !Array.isArray(attempt.result?.units)) continue;
      let points = 0;
      let maxPoints = 0;
      for (const unit of attempt.result.units) {
        if (unit?.sectionId !== "q3") continue;
        const max = Number(unit.maxPoints);
        const pts = Number(unit.points);
        if (Number.isFinite(max) && max > 0) {
          maxPoints += max;
          points += Number.isFinite(pts) ? Math.max(0, pts) : 0;
        }
      }
      if (maxPoints > 0) {
        events.push({
          answeredAt: Number(attempt.updatedAt || attempt.createdAt || 0),
          points,
          maxPoints,
        });
      }
    }

    const qtState = readJsonWithBackup(storage, QUICK_TRY_HISTORY_KEY);
    const items = qtState?.items && typeof qtState.items === "object" ? qtState.items : {};
    for (const entry of Object.values(items)) {
      if (!entry || entry.sectionId !== "q3") continue;
      if (Array.isArray(entry.records) && entry.records.length > 0) {
        for (const rec of entry.records) {
          const max = Number(rec?.maxPoints);
          const pts = Number(rec?.points);
          if (Number.isFinite(max) && max > 0) {
            events.push({
              answeredAt: Number(rec.answeredAt || 0),
              points: Number.isFinite(pts) ? Math.max(0, pts) : 0,
              maxPoints: max,
            });
          }
        }
      } else {
        const max = Number(entry.lastMaxPoints);
        const pts = Number(entry.lastPoints);
        if (Number.isFinite(max) && max > 0) {
          events.push({
            answeredAt: Number(entry.lastAnsweredAt || 0),
            points: Number.isFinite(pts) ? Math.max(0, pts) : 0,
            maxPoints: max,
          });
        }
      }
    }
  }

  events.sort((a, b) => b.answeredAt - a.answeredAt);
  const totalMaxPoints = events.reduce((sum, ev) => sum + ev.maxPoints, 0);
  if (totalMaxPoints < 20) return "q3_focus";

  let windowPoints = 0;
  let windowMaxPoints = 0;
  for (const ev of events) {
    windowPoints += ev.points;
    windowMaxPoints += ev.maxPoints;
    if (windowMaxPoints >= 50) break;
  }

  const rate = windowMaxPoints > 0 ? (windowPoints / windowMaxPoints) * 100 : 0;
  if (rate < 50) return "q3_focus";
  if (totalMaxPoints >= 50 && rate >= 70) return "exclude";
  return "break";
}

function buildTermCandidates(wrongQuestions, termGuides, readTags) {
  const byTag = new Map();
  let order = 0;
  for (const question of wrongQuestions) {
    const tags = Array.isArray(question?.tags) ? question.tags : [];
    const seenInQuestion = new Set();
    for (const rawTag of tags) {
      const tag = String(rawTag || "").trim();
      if (!tag || seenInQuestion.has(tag)) continue;
      const guide = termGuides?.[tag];
      if (!guide?.url) continue;
      seenInQuestion.add(tag);
      const existing = byTag.get(tag);
      if (existing) {
        existing.count += 1;
      } else {
        byTag.set(tag, {
          tag,
          url: guide.url,
          slug: extractTermSlug(guide.url),
          unread: !readTags.has(tag),
          count: 1,
          order: order++,
        });
      }
    }
  }
  return [...byTag.values()].sort((a, b) => (
    Number(b.unread) - Number(a.unread)
    || b.count - a.count
    || a.order - b.order
  ));
}

function resolveLabIdsForQuestion(question, termGuides) {
  const tags = Array.isArray(question?.tags) ? question.tags.map((t) => String(t || "").trim()).filter(Boolean) : [];
  const hasImageContext = tags.some((t) => IMAGE_CONTEXT_TAGS.has(t));
  const ids = [];
  const seen = new Set();
  for (const tag of tags) {
    const guide = termGuides?.[tag];
    if (guide?.url) {
      const slug = extractTermSlug(guide.url);
      const viaTerm = TERM_SLUG_TO_LAB[slug];
      if (viaTerm && LAB_CATALOG[viaTerm] && !seen.has(viaTerm)) {
        seen.add(viaTerm);
        ids.push(viaTerm);
      }
    }
    let direct = SUPPLEMENTAL_TAG_TO_LAB[tag];
    if (!direct && tag === "量子化ビット数") {
      direct = hasImageContext ? "digital-image" : "digital-audio";
    }
    if (direct && LAB_CATALOG[direct] && !seen.has(direct)) {
      seen.add(direct);
      ids.push(direct);
    }
  }
  return ids;
}

function buildLabCandidates(wrongQuestions, termGuides) {
  const byLab = new Map();
  let order = 0;
  for (const question of wrongQuestions) {
    const labIds = resolveLabIdsForQuestion(question, termGuides);
    for (const labId of labIds) {
      const existing = byLab.get(labId);
      if (existing) {
        existing.count += 1;
      } else {
        byLab.set(labId, {
          labId,
          url: `/lab/${labId}/`,
          count: 1,
          order: order++,
        });
      }
    }
  }
  return [...byLab.values()].sort((a, b) => b.count - a.count || a.order - b.order);
}

function toTermRecommendation(item) {
  return {
    type: "term",
    route: "route1",
    transitionMode: "infinite_scroll",
    cooldownKey: item.url,
    cooldownType: null,
    target: item.slug || item.tag,
    tag: item.tag,
    url: item.url,
    label: `${item.tag}の解説を読む`,
  };
}

function toLabRecommendation(item) {
  const meta = LAB_CATALOG[item.labId] || { title: item.labId };
  return {
    type: "lab",
    route: "route1",
    transitionMode: "infinite_scroll",
    cooldownKey: item.url,
    cooldownType: null,
    target: item.labId,
    labId: item.labId,
    url: item.url,
    label: `Interactive Lab「${meta.title}」を試す`,
  };
}

function toWrongReviewRecommendation(route) {
  return {
    type: "wrong_review",
    route,
    transitionMode: "in_app",
    cooldownKey: "app:wrong_review",
    cooldownType: "wrong_review",
    target: "wrong_review",
    url: null,
    label: "間違えたままの問題に挑戦する",
  };
}

function toWeaknessFocusRecommendation() {
  return {
    type: "weakness_focus",
    route: "route2",
    transitionMode: "in_app",
    cooldownKey: "app:weakness_focus",
    cooldownType: "weakness_focus",
    target: "weakness_focus",
    url: null,
    label: "あなたの苦手な問題を重点的に出題する",
  };
}

function toSavedReviewRecommendation() {
  return {
    type: "saved_review",
    route: "route2",
    transitionMode: "in_app",
    cooldownKey: "app:saved_review",
    cooldownType: "saved_review",
    cooldownGroup: SPECIAL_CHALLENGE_GROUP,
    target: "saved_review",
    url: null,
    label: "保存しておいた問題に再挑戦する",
  };
}

function toHardChallengeRecommendation() {
  return {
    type: "hard_challenge",
    route: "route2",
    transitionMode: "in_app",
    cooldownKey: "app:hard_challenge",
    cooldownType: "hard_challenge",
    cooldownGroup: SPECIAL_CHALLENGE_GROUP,
    target: "hard_challenge",
    url: null,
    label: "正答率50%以下の難問に挑戦する",
  };
}

function toCalcChallengeRecommendation() {
  return {
    type: "calc_challenge",
    route: "route2",
    transitionMode: "in_app",
    cooldownKey: "app:calc_challenge",
    cooldownType: "calc_challenge",
    cooldownGroup: SPECIAL_CHALLENGE_GROUP,
    target: "calc_challenge",
    url: null,
    label: "計算問題に集中して挑戦する",
  };
}

export function rankQuickTrySectionsForSession(sessionQuestions = []) {
  const scores = new Map(QUICK_TRY_SECTION_ORDER.map((id) => [id, 0]));
  for (const question of Array.isArray(sessionQuestions) ? sessionQuestions : []) {
    const fields = new Set(Array.isArray(question?.field_ids) ? question.field_ids : []);
    const tags = Array.isArray(question?.tags)
      ? question.tags.map((t) => String(t || "").trim()).filter(Boolean)
      : [];
    const hasDbTag = tags.some((t) => QUICK_TRY_DB_TAGS.has(t));
    const hasStatsTag = tags.some((t) => QUICK_TRY_STATS_TAGS.has(t));
    const hasSimTag = tags.some((t) => QUICK_TRY_SIMULATION_TAGS.has(t));

    if (fields.has("algorithm")) scores.set("q3", scores.get("q3") + 1);
    if (fields.has("data_db")) {
      if (hasDbTag) scores.set("q2a", scores.get("q2a") + 1);
      if (hasStatsTag || !hasDbTag) scores.set("q4", scores.get("q4") + 1);
    }
    if (fields.has("design")) {
      if (hasSimTag) scores.set("q2b", scores.get("q2b") + 1);
      else scores.set("q2a", scores.get("q2a") + 1);
    } else if (hasSimTag) {
      scores.set("q2b", scores.get("q2b") + 1);
    }
  }
  return QUICK_TRY_SECTION_ORDER
    .filter((id) => scores.get(id) > 0)
    .sort((a, b) => scores.get(b) - scores.get(a));
}

function getOriginalSectionUnansweredMap(storage, quickTryItemIdsByKey) {
  if (!quickTryItemIdsByKey || typeof quickTryItemIdsByKey !== "object") return null;
  const qtState = readJsonWithBackup(storage, QUICK_TRY_HISTORY_KEY);
  const items = qtState?.items && typeof qtState.items === "object" ? qtState.items : {};
  const result = new Map();
  let hasAnyPool = false;
  for (const sid of QUICK_TRY_SECTION_ORDER) {
    const ids = quickTryItemIdsByKey[`original:${sid}`];
    if (!Array.isArray(ids) || !ids.length) {
      result.set(sid, false);
      continue;
    }
    hasAnyPool = true;
    result.set(sid, ids.some((id) => Number(items[id]?.attempts || 0) === 0));
  }
  return hasAnyPool ? result : null;
}

function toQuickTryRecommendation(sectionId = "q3") {
  const section = QUICK_TRY_SECTIONS[sectionId] || QUICK_TRY_SECTIONS.q3;
  const url = buildQuickTrySectionUrl(section.id);
  return {
    type: "quick_try",
    route: "route2",
    transitionMode: "same_tab",
    cooldownKey: QUICK_TRY_URL,
    cooldownType: "quick_try",
    target: `quick_try_${section.id}`,
    sectionId: section.id,
    url,
    label: `オリジナル模試 ${section.label}（${section.theme}）に挑戦する`,
  };
}

function selectQuickTryRecommendation({
  sessionQuestions = [],
  storage = defaultStorage(),
  quickTryItemIdsByKey = null,
  currentState,
  nextTurn,
  excluded,
} = {}) {
  if (
    excluded.has(QUICK_TRY_URL)
    || isUrlCoolingDown(currentState, QUICK_TRY_URL, nextTurn)
    || isTypeCoolingDown(currentState, "quick_try", nextTurn)
  ) {
    return null;
  }
  const isSectionAllowed = (sid) => {
    const url = buildQuickTrySectionUrl(sid);
    return !excluded.has(url) && !isUrlCoolingDown(currentState, url, nextTurn);
  };
  const sortByLeastShown = (list) => [...list].sort((a, b) => {
    const aShown = currentState.urlShown?.[buildQuickTrySectionUrl(a)] ?? -1;
    const bShown = currentState.urlShown?.[buildQuickTrySectionUrl(b)] ?? -1;
    return aShown - bShown || QUICK_TRY_SECTION_ORDER.indexOf(a) - QUICK_TRY_SECTION_ORDER.indexOf(b);
  });

  const matched = rankQuickTrySectionsForSession(sessionQuestions).filter(isSectionAllowed);
  const allAllowed = QUICK_TRY_SECTION_ORDER.filter(isSectionAllowed);
  const fallbackPool = allAllowed.length ? allAllowed : [...QUICK_TRY_SECTION_ORDER];

  const unansweredMap = getOriginalSectionUnansweredMap(storage, quickTryItemIdsByKey);
  if (unansweredMap) {
    const matchedUnanswered = matched.filter((sid) => unansweredMap.get(sid));
    if (matchedUnanswered.length > 0) return toQuickTryRecommendation(matchedUnanswered[0]);

    const anyUnanswered = sortByLeastShown(fallbackPool.filter((sid) => unansweredMap.get(sid)));
    if (anyUnanswered.length > 0) return toQuickTryRecommendation(anyUnanswered[0]);
  }

  if (matched.length > 0) return toQuickTryRecommendation(matched[0]);
  return toQuickTryRecommendation(sortByLeastShown(fallbackPool)[0]);
}

function toProgrammingRecommendation() {
  return {
    type: "programming_course",
    route: "route2",
    transitionMode: "same_tab",
    cooldownKey: PROGRAMMING_COURSE_URL,
    cooldownType: "programming_course",
    target: "programming_shortest_course",
    url: PROGRAMMING_COURSE_URL,
    label: "プログラミング最短学習コースで学ぶ",
  };
}

export function selectSummaryRecommendation({
  wrongQuestions = [],
  sessionQuestions = [],
  termGuides = {},
  learningSummary = null,
  wrongQuestionIds = [],
  everWrongQuestionIds = [],
  checkedQuestionIds = [],
  unansweredHardCount = 0,
  unansweredCalcCount = 0,
  hasWeaknessPoolUnanswered = null,
  weaknessTargetCount = null,
  currentCalcMode = "all",
  quickTryItemIdsByKey = null,
  storage = defaultStorage(),
  excludeKeys = new Set(),
  recState = null,
} = {}) {
  const currentState = recState ?? loadRecommendationState(storage);
  const nextTurn = (currentState.turn || 0) + 1;
  const excluded = excludeKeys instanceof Set ? excludeKeys : new Set(excludeKeys || []);
  const wrongCount = Array.isArray(wrongQuestionIds) ? wrongQuestionIds.length : 0;
  const everWrongCount = new Set(
    (Array.isArray(everWrongQuestionIds) ? everWrongQuestionIds : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean),
  ).size;
  const savedCount = new Set(
    (Array.isArray(checkedQuestionIds) ? checkedQuestionIds : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean),
  ).size;
  const hardPoolCount = Math.max(0, Math.floor(Number(unansweredHardCount) || 0));
  const calcPoolCount = Math.max(0, Math.floor(Number(unansweredCalcCount) || 0));
  const totalQuestions = Number(learningSummary?.totalQuestions || 0);
  const solvedCount = Number(learningSummary?.solved || 0);
  const hasUnansweredQuestions = !(totalQuestions > 0 && solvedCount >= totalQuestions);
  const hasWeaknessCandidates = hasWeaknessPoolUnanswered === null
    ? hasUnansweredQuestions
    : Boolean(hasWeaknessPoolUnanswered);
  const hasEnoughWeaknessTargets = everWrongCount >= WEAKNESS_MIN_EVER_WRONG_COUNT
    && (
      weaknessTargetCount === null
      || Math.max(0, Math.floor(Number(weaknessTargetCount) || 0)) >= WEAKNESS_MIN_EVER_WRONG_COUNT
    );

  const isAllowed = (key, cooldownType = null) => (
    !excluded.has(key)
    && !isUrlCoolingDown(currentState, key, nextTurn)
    && (!cooldownType || !isTypeCoolingDown(currentState, cooldownType, nextTurn))
  );

  if (Array.isArray(wrongQuestions) && wrongQuestions.length > 0) {
    const readTags = loadReadTermTags(storage);
    const termCandidate = buildTermCandidates(wrongQuestions, termGuides, readTags)
      .find((item) => isAllowed(item.url));
    const labCandidate = buildLabCandidates(wrongQuestions, termGuides)
      .find((item) => isAllowed(item.url));

    const preferLab = (currentState.consecutiveTermCount || 0) >= MAX_CONSECUTIVE_TERMS;
    if (preferLab) {
      if (labCandidate) return toLabRecommendation(labCandidate);
      if (termCandidate) return toTermRecommendation(termCandidate);
    } else {
      if (termCandidate) return toTermRecommendation(termCandidate);
      if (labCandidate) return toLabRecommendation(labCandidate);
    }

    if (wrongCount >= 5 && isAllowed("app:wrong_review", "wrong_review")) {
      return toWrongReviewRecommendation("route1");
    }
    return null;
  }

  const totalCorrect = Number(learningSummary?.correct || 0);
  const totalRate = Number(learningSummary?.rate || 0);
  if (totalCorrect >= 50 && totalRate >= 70) {
    const quickTryCandidate = selectQuickTryRecommendation({
      sessionQuestions,
      storage,
      quickTryItemIdsByKey,
      currentState,
      nextTurn,
      excluded,
    });
    if (quickTryCandidate) return quickTryCandidate;
  }
  if (
    hasEnoughWeaknessTargets
    && hasUnansweredQuestions
    && hasWeaknessCandidates
    && isAllowed("app:weakness_focus", "weakness_focus")
  ) {
    return toWeaknessFocusRecommendation();
  }
  if (!isTypeCoolingDown(currentState, SPECIAL_CHALLENGE_GROUP, nextTurn)) {
    const specialCandidates = [];
    if (savedCount >= SAVED_REVIEW_MIN_COUNT && isAllowed("app:saved_review", "saved_review")) {
      specialCandidates.push(toSavedReviewRecommendation());
    }
    if (
      totalCorrect >= HARD_CHALLENGE_MIN_CORRECT
      && totalRate >= HARD_CHALLENGE_MIN_RATE
      && hardPoolCount >= HARD_CHALLENGE_MIN_POOL_COUNT
      && isAllowed("app:hard_challenge", "hard_challenge")
    ) {
      specialCandidates.push(toHardChallengeRecommendation());
    }
    if (
      totalCorrect >= CALC_CHALLENGE_MIN_CORRECT
      && currentCalcMode !== "only"
      && calcPoolCount >= CALC_CHALLENGE_MIN_POOL_COUNT
      && isAllowed("app:calc_challenge", "calc_challenge")
    ) {
      specialCandidates.push(toCalcChallengeRecommendation());
    }
    if (specialCandidates.length > 0) {
      specialCandidates.sort((a, b) => {
        const aShown = currentState.urlShown?.[a.cooldownKey] ?? -1;
        const bShown = currentState.urlShown?.[b.cooldownKey] ?? -1;
        return aShown - bShown;
      });
      return specialCandidates[0];
    }
  }
  const q3Status = evaluateProgrammingQ3Status(storage);
  if (q3Status !== "exclude" && isAllowed(PROGRAMMING_COURSE_URL, "programming_course")) {
    return toProgrammingRecommendation();
  }
  return null;
}
