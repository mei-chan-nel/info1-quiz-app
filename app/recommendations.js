export const RECOMMENDATION_STORAGE_KEY = "info1RecommendationState:v1";
export const TERM_STORAGE_KEY = "studyAtlasTerms:v1";
export const MOCK_ATTEMPT_PREFIX = "study-atlas:mock-exams:v1:attempt:";
export const QUICK_TRY_HISTORY_KEY = "study-atlas:quick-try:v1:history";

export const COOLDOWN_URL_DISPLAY = 3;
export const COOLDOWN_URL_CLICK = 5;
export const COOLDOWN_TYPE_DISPLAY = 2;
export const MAX_CONSECUTIVE_TERMS = 2;

export const QUICK_TRY_URL = "/mock-exams/#quick-try";
export const PROGRAMMING_COURSE_URL = "/archive/programming-shortest-course.html";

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
  "color-vision": {
    title: "色覚シミュレーター",
    shortDescription: "色に頼らない見やすい伝え方を実際に比較できます。",
  },
  "cpu-memory": {
    title: "CPUと記憶装置",
    shortDescription: "命令の実行とキャッシュの動きを動かして確かめられます。",
  },
  "crypto-communication": {
    title: "暗号通信シミュレーター",
    shortDescription: "共通鍵・公開鍵・認証の役割を通信実験で体験できます。",
  },
  "digital-audio": {
    title: "音のデジタル化",
    shortDescription: "標本化周波数と量子化ビット数の違いを音と波形で比べられます。",
  },
  "digital-image": {
    title: "画像のデジタル化",
    shortDescription: "画素数や色表現を変えて元画像と見比べられます。",
  },
  flowchart: {
    title: "フローチャートをつくる",
    shortDescription: "分岐や繰返しの手順を1ステップずつ動かして確かめられます。",
  },
  "image-compression": {
    title: "画像圧縮",
    shortDescription: "6形式の圧縮率と画質の違いを拡大して比べられます。",
  },
  "logic-circuit": {
    title: "論理回路をつくる",
    shortDescription: "AND・OR・NOTをつないで出力と真理値表を確認できます。",
  },
  "os-work": {
    title: "OSの仕事",
    shortDescription: "CPUの時間分割とメモリ管理の仕組みを観察できます。",
  },
  "packet-routing": {
    title: "パケット通信とルーティング",
    shortDescription: "ルータの判断と経路更新を動かして理解できます。",
  },
  "radix-conversion": {
    title: "進数の変換",
    shortDescription: "2・10・16進数の変換を途中計算つきで試せます。",
  },
  "relational-database": {
    title: "リレーショナルデータベース",
    shortDescription: "選択・射影・結合を操作して表の仕組みを体感できます。",
  },
  "thinking-tools": {
    title: "思考ツール",
    shortDescription: "問題解決の整理手法を段階ごとに体験できます。",
  },
  statistics: {
    title: "統計・データ分析",
    shortDescription: "実データを使ってグラフや集計の読み方を比べられます。",
  },
  "statistics/correlation": {
    title: "散布図と相関・回帰",
    shortDescription: "散布図や相関係数の変化を動かして確認できます。",
  },
  "statistics/crosstab": {
    title: "クロス集計",
    shortDescription: "集計の軸を変えてデータの見え方を比べられます。",
  },
  "statistics/graph-reading": {
    title: "グラフの選び方と読み取り",
    shortDescription: "目的に合うグラフ表現とその注意点を比較できます。",
  },
  "statistics/histogram": {
    title: "データの分布",
    shortDescription: "ヒストグラムや箱ひげ図で分布の特徴をつかめます。",
  },
  "statistics/missing-values": {
    title: "欠損値とデータの扱い",
    shortDescription: "外れ値や欠損値が集計結果に与える影響を確認できます。",
  },
  "statistics/projects": {
    title: "横断分析課題",
    shortDescription: "実データを題材に分析手順をひと通り試せます。",
  },
  "statistics/sampling": {
    title: "標本調査と推定",
    shortDescription: "標本の取り方と結果のばらつきを実験で確かめられます。",
  },
  "statistics/time-series": {
    title: "時系列データの分析",
    shortDescription: "推移や季節変動の読み取りを実データで試せます。",
  },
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
  if (candidate.cooldownType) {
    base.typeShown[candidate.cooldownType] = nextTurn;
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
    badge: "今回間違えた問題に関連",
    title: `用語解説：${item.tag}`,
    description: "ポイントをサッと確認して、そのまま解説に戻れます。",
    buttonLabel: "用語を確認する",
  };
}

function toLabRecommendation(item) {
  const meta = LAB_CATALOG[item.labId] || { title: item.labId, shortDescription: "動かしながら理解を深められます。" };
  return {
    type: "lab",
    route: "route1",
    transitionMode: "infinite_scroll",
    cooldownKey: item.url,
    cooldownType: null,
    target: item.labId,
    labId: item.labId,
    url: item.url,
    badge: "動かして理解を深める",
    title: `Interactive Lab：${meta.title}`,
    description: meta.shortDescription,
    buttonLabel: "ラボを開いて試す",
  };
}

function toWrongReviewRecommendation(route, count) {
  return {
    type: "wrong_review",
    route,
    transitionMode: "in_app",
    cooldownKey: "app:wrong_review",
    cooldownType: "wrong_review",
    target: "wrong_review",
    url: null,
    badge: route === "route1" ? "取りこぼしを整理" : "全問正解！次は弱点克服",
    title: "間違えたままの問題（5題）",
    description: `残っている${count}問から5題をピックアップして復習します。`,
    buttonLabel: "5題にすぐ挑戦する",
  };
}

function toQuickTryRecommendation() {
  return {
    type: "quick_try",
    route: "route2",
    transitionMode: "same_tab",
    cooldownKey: QUICK_TRY_URL,
    cooldownType: "quick_try",
    target: "quick_try",
    url: QUICK_TRY_URL,
    badge: "知識は十分！実戦的な練習を",
    title: "実戦演習（クイックトライ）",
    description: "本番形式の小問を3〜5分で手軽に演習できます。",
    buttonLabel: "すぐ演習を始める",
  };
}

function toProgrammingRecommendation(mode) {
  const isFocus = mode === "q3_focus";
  return {
    type: isFocus ? "programming_q3" : "programming_break",
    route: "route2",
    transitionMode: "same_tab",
    cooldownKey: PROGRAMMING_COURSE_URL,
    cooldownType: "programming_course",
    target: "programming_shortest_course",
    url: PROGRAMMING_COURSE_URL,
    badge: isFocus ? "第3問対策におすすめ" : "全問正解の箸休めに",
    title: "プログラミング最短学習コース",
    description: isFocus
      ? "解説動画つきで共通テスト第3問の頻出パターンを最短で押さえられます。"
      : "基礎から実践までを動画つきの短いコースで気軽に確認できます。",
    buttonLabel: "コースを見てみる",
  };
}

export function selectSummaryRecommendation({
  wrongQuestions = [],
  termGuides = {},
  learningSummary = null,
  wrongQuestionIds = [],
  storage = defaultStorage(),
  excludeKeys = new Set(),
  recState = null,
} = {}) {
  const currentState = recState ?? loadRecommendationState(storage);
  const nextTurn = (currentState.turn || 0) + 1;
  const excluded = excludeKeys instanceof Set ? excludeKeys : new Set(excludeKeys || []);
  const wrongCount = Array.isArray(wrongQuestionIds) ? wrongQuestionIds.length : 0;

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
      return toWrongReviewRecommendation("route1", wrongCount);
    }
    return null;
  }

  const totalCorrect = Number(learningSummary?.correct || 0);
  const totalRate = Number(learningSummary?.rate || 0);
  if (totalCorrect >= 50 && totalRate >= 70 && isAllowed(QUICK_TRY_URL, "quick_try")) {
    return toQuickTryRecommendation();
  }
  if (wrongCount >= 5 && isAllowed("app:wrong_review", "wrong_review")) {
    return toWrongReviewRecommendation("route2", wrongCount);
  }
  const q3Status = evaluateProgrammingQ3Status(storage);
  if (q3Status !== "exclude" && isAllowed(PROGRAMMING_COURSE_URL, "programming_course")) {
    return toProgrammingRecommendation(q3Status);
  }
  return null;
}
