import {
  QUESTION_SELECTION_CONFIG,
  calculateQuantileExponent,
  selectWeightedQuestionSet,
} from "./question-selection.js?v=2026123010";
import {
  buildExplanation,
  createQuestionView,
  createQuizProgress,
  formatChoice,
  formatSourceNote,
  shouldShowChoiceReasonList,
} from "./question-view.js?v=2026122101";
import {
  buildWeaknessWeights,
  isWeaknessUnlocked,
  selectWeaknessQuestionSet,
} from "./weakness-selection.js?v=2026123010";
import {
  ACCURACY_MAX,
  ACCURACY_MIN,
  ACCURACY_MIN_GAP,
  ACCURACY_STEP,
  buildAccuracyHistogramPaths,
  computeAccuracyBubblePositions,
  formatAccuracyRangeShare,
  getEffectiveQuestionAccuracy,
  getEffectiveQuestionAccuracyExact,
  isAccuracyFilterActive,
  matchesAccuracyStats,
  normalizeAccuracyRange,
  snapAccuracyValue,
} from "./accuracy-filter.js?v=2026122903";
import {
  SIMILAR_QUESTION_COUNT,
  SIMILAR_RETURN_MAX_AGE_MS,
  SIMILAR_SESSION_MODE,
  SIMILAR_SOURCE_SCREENS,
  SIMILAR_SOURCE_TYPES,
  buildSimilarCandidates,
  clearSimilarReturnContext,
  createSimilarQuestionsLoader,
  createSimilarReturnContext,
  getSafeSimilarReturnUrl,
  readSimilarReturnContext,
  selectSimilarQuestionIds,
  writeSimilarReturnContext,
} from "./similar-questions.js?v=2026121310";
import {
  HARD_QUESTION_MAX_ACCURACY,
  loadRecommendationState,
  recordRecommendationClick,
  recordRecommendationImpression,
  selectSummaryRecommendation,
} from "./recommendations.js?v=2026123010";
import { createAppHistoryController } from "./app-history.js?v=2026123101";

const startView = document.querySelector("#startView");
const statusBar = document.querySelector("#statusBar");
const questionView = document.querySelector("#questionView");
const summaryView = document.querySelector("#summaryView");
const saveWarning = document.querySelector("#saveWarning");
const saveWarningText = document.querySelector("#saveWarningText");
const loadError = document.querySelector("#loadError");
const startButton = document.querySelector("#startButton");
const startRecordButton = document.querySelector("#startRecordButton");
const startStreakText = document.querySelector("#startStreakText");
const startSolvedText = document.querySelector("#startSolvedText");
const startAccuracyText = document.querySelector("#startAccuracyText");
const startProgressBar = document.querySelector("#startProgressBar");
const startProgressFill = document.querySelector("#startProgressFill");
const clearFiltersButton = document.querySelector("#clearFiltersButton");
const fieldFilters = document.querySelector("#fieldFilters");
const questionCount = document.querySelector("#questionCount");
const setSizeValue = document.querySelector("#setSizeValue");
const increaseSetSizeButton = document.querySelector("#increaseSetSizeButton");
const decreaseSetSizeButton = document.querySelector("#decreaseSetSizeButton");
const { text: progressText, fill: progressFill, status: setStatus } = createQuizProgress(statusBar);
const advancedSettings = document.querySelector("#advancedSettings");
const advancedSettingsLabel = document.querySelector("#advancedSettingsLabel");
const questionMode = document.querySelector("#questionMode");
const weaknessModeLabel = document.querySelector("#weaknessModeLabel");
const answerMode = document.querySelector("#answerMode");
const calcMode = document.querySelector("#calcMode");
const accuracyRangeShare = document.querySelector("#accuracyRangeShare");
const accuracyRangeControl = document.querySelector("#accuracyRangeControl");
const accuracyRangeStage = document.querySelector("#accuracyRangeStage");
const accuracyRangeTrackWrap = document.querySelector("#accuracyRangeTrackWrap");
const accuracyHistogram = document.querySelector("#accuracyHistogram");
const accuracyHistogramClipRect = document.querySelector("#accuracyHistogramClipRect");
const accuracyHistogramAreaMuted = document.querySelector("#accuracyHistogramAreaMuted");
const accuracyHistogramLineMuted = document.querySelector("#accuracyHistogramLineMuted");
const accuracyHistogramAreaActive = document.querySelector("#accuracyHistogramAreaActive");
const accuracyHistogramLineActive = document.querySelector("#accuracyHistogramLineActive");
const accuracyMinInput = document.querySelector("#accuracyMinInput");
const accuracyMaxInput = document.querySelector("#accuracyMaxInput");
const accuracyMinLabel = document.querySelector("#accuracyMinLabel");
const accuracyMaxLabel = document.querySelector("#accuracyMaxLabel");
const questionContent = createQuestionView(selectChoice);
document.querySelector("[data-quiz-question-content]").replaceWith(questionContent.content);
const { resultPanel } = questionContent;
const chatgptQuestionButton = document.querySelector("#chatgptQuestionButton");
const similarQuestionButton = document.querySelector("#similarQuestionButton");
const interruptButton = document.querySelector("#interruptButton");
const questionCheckButton = document.querySelector("#questionCheckButton");
const nextButton = document.querySelector("#nextButton");
const summaryTitle = document.querySelector("#summaryTitle");
const summaryRate = document.querySelector("#summaryRate");
const summaryLifetimeText = document.querySelector("#summaryLifetimeText");
const summaryLifetimeRate = document.querySelector("#summaryLifetimeRate");
const summaryList = document.querySelector("#summaryList");
const summaryShareButton = document.querySelector("#summaryShareButton");
const summaryRecordButton = document.querySelector("#summaryRecordButton");
const retryButton = document.querySelector("#retryButton");
const finishButton = document.querySelector("#finishButton");
const summaryMiddleActions = document.querySelector("#summaryMiddleActions") || document.querySelector(".summary-middle-actions");
const summaryRecommendation = document.querySelector("#summaryRecommendation");
const summaryRecommendationLabel = document.querySelector("#summaryRecommendationLabel");
const summaryMiddleRetryButton = document.querySelector("#summaryMiddleRetryButton");
const summaryMiddleFinishButton = document.querySelector("#summaryMiddleFinishButton");
const summaryRetryButtons = [retryButton, summaryMiddleRetryButton];
const summaryFinishButtons = [finishButton, summaryMiddleFinishButton];
const recordView = document.querySelector("#recordView");
const recordBackButton = document.querySelector("#recordBackButton");
const recordBottomBackButton = document.querySelector("#recordBottomBackButton");
const streakMessage = document.querySelector("#streakMessage");
const recordMetrics = document.querySelector("#recordMetrics");
const fieldStats = document.querySelector("#fieldStats");
const wrongQuestionsButton = document.querySelector("#wrongQuestionsButton");
const wrongView = document.querySelector("#wrongView");
const wrongBackButton = document.querySelector("#wrongBackButton");
const wrongQuestionCount = document.querySelector("#wrongQuestionCount");
const wrongQuestionList = document.querySelector("#wrongQuestionList");
const wrongBottomBackButton = document.querySelector("#wrongBottomBackButton");
const wrongPagination = document.querySelector("#wrongPagination");
const wrongPrevButton = document.querySelector("#wrongPrevButton");
const wrongNextButton = document.querySelector("#wrongNextButton");
const wrongPageStatus = document.querySelector("#wrongPageStatus");
const checkedQuestionsButton = document.querySelector("#checkedQuestionsButton");
const clearRecordButton = document.querySelector("#clearRecordButton");
const checkedView = document.querySelector("#checkedView");
const checkedBackButton = document.querySelector("#checkedBackButton");
const checkedQuestionCount = document.querySelector("#checkedQuestionCount");
const checkedQuestionList = document.querySelector("#checkedQuestionList");
const checkedBottomBackButton = document.querySelector("#checkedBottomBackButton");
const checkedPagination = document.querySelector("#checkedPagination");
const checkedPrevButton = document.querySelector("#checkedPrevButton");
const checkedNextButton = document.querySelector("#checkedNextButton");
const checkedPageStatus = document.querySelector("#checkedPageStatus");
const solvedQuestionsButton = document.querySelector("#solvedQuestionsButton");
const solvedView = document.querySelector("#solvedView");
const solvedBackButton = document.querySelector("#solvedBackButton");
const solvedQuestionCount = document.querySelector("#solvedQuestionCount");
const solvedQuestionList = document.querySelector("#solvedQuestionList");
const solvedBottomBackButton = document.querySelector("#solvedBottomBackButton");
const solvedPagination = document.querySelector("#solvedPagination");
const solvedPrevButton = document.querySelector("#solvedPrevButton");
const solvedNextButton = document.querySelector("#solvedNextButton");
const solvedPageStatus = document.querySelector("#solvedPageStatus");
const clearRecordDialog = document.querySelector("#clearRecordDialog");
const confirmClearRecordButton = document.querySelector("#confirmClearRecordButton");
const interruptDialog = document.querySelector("#interruptDialog");
const confirmInterruptButton = document.querySelector("#confirmInterruptButton");
const interruptDialogTitle = document.querySelector("#interruptDialogTitle");
const interruptDialogMessage = document.querySelector("#interruptDialogMessage");
const similarMessageDialog = document.querySelector("#similarMessageDialog");
const similarMessageText = document.querySelector("#similarMessageText");
const appMenuButton = document.querySelector("#appMenuButton");
const appMenu = document.querySelector("#appMenu");
const appRecordNavButton = document.querySelector("#appRecordNavButton");
const appBrandLink = document.querySelector(".app-mini-nav__brand");
const tagChallenge = window.Info1TagChallenge;
const readerFrame = window.frameElement?.matches("iframe[data-reader-app-frame]") ? window.frameElement : null;
const appHistory = createAppHistoryController({
  windowObj: window,
  enabled: !readerFrame,
  onPopState: handleAppHistoryPopState,
});
let statsModule;
const continueButton = document.querySelector("#readerContinueButton");

const DEFAULT_SET_SIZE = 5;
const MIN_SET_SIZE = 1;
const MAX_SET_SIZE = 50;
const QUESTION_DATA_REFRESH_INTERVAL_MS = window.StudyAtlasQuestionData.refreshInterval;
const RECORD_LIST_PAGE_SIZE = 10;
const MAX_SHARED_QUESTIONS = 10;
const TAG_CHALLENGE_MODE = "tag-search";
const SIMILAR_BUTTON_LABEL = `類題${SIMILAR_QUESTION_COUNT}問に挑戦`;
const SIMILAR_LOADING_LABEL = "読み込み中…";
const CHATGPT_URL = "https://chatgpt.com/";
const X_POST_INTENT_URL = "https://x.com/intent/tweet";
const PUBLIC_APP_URL = "https://mei-chan-nel.com/info1-quiz-app/app/";
const SUPABASE_URL = "https://yygezzpowsvpzarqdtls.supabase.co";
// Supabase publishable keys are designed for browser clients. Never use a secret or service_role key here.
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_rQmX7MCx_8W3nz-xWXQBpA_CHzdRQSk";
const learningRecord = window.Info1LearningRecord;
const quizPreferences = window.Info1QuizPreferences;
const similarQuestionsUrl = new URL(
  "../data/questions/similar_questions_compact.json",
  window.location.href,
).href;
const similarQuestionsLoader = createSimilarQuestionsLoader({
  url: similarQuestionsUrl,
  fetchImpl: (input, init) => window.fetch(input, init),
  withCache: window.StudyAtlasQuestionData.withCache,
});
let weaknessCache = null;
let preSessionWeaknessWeights = null;
let weaknessPreloadScheduled = false;

const TEXT = {
  loadError: "再読み込み",
  notStarted: "未開始",
  running: "挑戦中",
  saving: "集計中",
  finish: "終了する",
  next: "次の問題",
  summary: "結果を見る",
  empty: "条件に合う問題がありません。",
  correct: "正解",
  incorrect: "不正解",
  result: "結果",
  answer: "正答",
  outOfScopeReport: "不備報告",
  you: "あなた",
  statsUnavailable: "集計データを取得できません。",
};

const FIELD_DEFINITIONS = [
  {
    id: "society_security",
    label: "社会・セキュリティ",
  },
  {
    id: "digital",
    label: "デジタル表現",
  },
  {
    id: "network",
    label: "ネットワーク",
  },
  {
    id: "data_db",
    label: "データ活用・DB",
  },
  {
    id: "algorithm",
    label: "アルゴリズム",
  },
  {
    id: "design",
    label: "情報デザイン",
  },
];

const FIELD_ID_SET = new Set(FIELD_DEFINITIONS.map((definition) => definition.id));

const state = {
  termGuides: {},
  allQuestions: [],
  sessionQuestions: [],
  responses: [],
  outOfScopeReports: {},
  pastChoiceStats: {},
  sessionChoiceStats: {},
  currentIndex: 0,
  selectedChoiceId: null,
  setSize: DEFAULT_SET_SIZE,
  questionDataStatus: "loading",
  sessionStarting: false,
  weaknessCountLoading: false,
  weaknessCountError: false,
  apiAvailable: false,
  questionAttemptCounts: new Map(),
  questionStats: new Map(),
  accuracyMin: ACCURACY_MIN,
  accuracyMax: ACCURACY_MAX,
  questionAttemptStatsStatus: "not_started",
  questionAttemptStatsExpiresAt: 0,
  questionAttemptStatsPromise: Promise.resolve(null),
  sessionId: 0,
  pastStatsPromise: Promise.resolve(),
  pastStatsLoading: false,
  pastStatsLoaded: false,
  responseSubmission: null,
  outOfScopeSubmission: null,
  cumulativeTotal: 0,
  cumulativeCorrect: 0,
  cumulativeQuestionIds: [],
  sessionSummaryRecorded: false,
  sessionMode: "standard",
  tagChallengeMode: false,
  tagChallengeContext: null,
  similarChallengeMode: false,
  similarReturnContext: null,
  similarChallengeStarting: false,
  pendingChallengeQuestionIds: [],
  challengeRequested: false,
  recordReturnView: "start",
  recordPracticeMode: false,
  recordReviewMode: false,
  recordListReturnView: "wrong",
  recordListSnapshot: null,
  recordWrongPage: 0,
  recordCheckedPage: 0,
  recordSolvedPage: 0,
  recordListScrollTop: 0,
  recordChoiceStats: {},
  recordChoiceStatsLoading: false,
  recordChoiceStatsAvailable: false,
  recordChoiceStatsRequestId: 0,
  pendingNavigation: null,
  allowNavigation: false,
  summaryRecommendation: null,
  summaryRecommendationSessionId: -1,
  summaryRecommendationUsedTermGuides: false,
  summaryRecommendationImpressionRecorded: false,
  summaryRecommendationExcludedKeys: new Set(),
};

let summaryReader = null;
let summaryReaderLaunching = false;
let summaryReaderModulePromise = null;
const prefetchedRecommendationUrls = new Set();
let lastQuestionDataRefreshAt = 0;
let questionDataRefreshPromise = null;
let questionDataRefreshPending = false;
let hasSeenPageShow = false;

function trackAnalyticsEvent(eventName, parameters = {}) {
  if (typeof window.gtag !== "function") {
    return;
  }
  try {
    window.gtag("event", eventName, parameters);
  } catch {
    // Analytics must never interrupt the learning flow.
  }
}

function openExternalWindow(url) {
  window.open(url, "_blank", "noopener,noreferrer");
}

function getLearningContext() {
  if (state.recordPracticeMode) {
    return "wrong_review";
  }
  if (state.recordReviewMode) {
    if (state.recordListReturnView === "checked") {
      return "saved_review";
    }
    if (state.recordListReturnView === "solved") {
      return "solved_review";
    }
    return "wrong_review";
  }
  return "standard";
}

function getQuestionField(question) {
  const questionFieldIds = getQuestionFieldIds(question);
  return FIELD_DEFINITIONS.find((definition) => questionFieldIds.has(definition.id))?.id || "unknown";
}

function getQuizAnalyticsParameters(question) {
  const isWrongReview = state.recordPracticeMode;
  return {
    learning_context: isWrongReview ? "wrong_review" : "standard",
    question_field: getQuestionField(question),
    answer_mode: isWrongReview ? "not_applicable" : getAnswerModeValue(),
    calc_mode: isWrongReview ? "not_applicable" : getCalcModeValue(),
    session_target: isWrongReview ? 1 : state.sessionQuestions.length,
    question_position: isWrongReview ? 1 : state.currentIndex + 1,
  };
}

init();

function init() {
  if (!learningRecord) {
    throw new Error("学習記録モジュールを読み込めませんでした。");
  }
  if (readerFrame) {
    document.documentElement.dataset.readerApp = "";
    document.documentElement.dataset.readerAppPending = "";
    continueButton.textContent = readerFrame.dataset.readerAppFrame;
    continueButton.addEventListener("click", continueReading);
  }
  renderFieldFilters();
  applyQuizPreferences();
  bindStartControls();
  bindAppNavigation();
  bindQuestionDataLifecycle();
  const searchParams = new URLSearchParams(window.location.search);
  const requestedView = searchParams.get("view");
  state.challengeRequested = searchParams.has("challenge");
  state.similarReturnContext = readSimilarReturnContext();
  state.similarChallengeMode = Boolean(
    state.challengeRequested
    && searchParams.get("source") === SIMILAR_SESSION_MODE
    && state.similarReturnContext,
  );
  if (
    state.challengeRequested
    && searchParams.get("source") === SIMILAR_SESSION_MODE
    && !state.similarChallengeMode
  ) {
    state.challengeRequested = false;
    resetChallengeUrl();
  }
  const savedTagChallengeContext = tagChallenge?.readContext?.() || null;
  state.tagChallengeMode = Boolean(
    state.challengeRequested
    && savedTagChallengeContext
    && tagChallenge?.isTagSearchSource?.(window.location.href),
  );
  state.tagChallengeContext = state.tagChallengeMode ? savedTagChallengeContext : null;
  state.pendingChallengeQuestionIds = parseChallengeQuestionIds(
    searchParams.get("challenge"),
    state.tagChallengeMode ? Number.POSITIVE_INFINITY : MAX_SHARED_QUESTIONS,
  );
  const resumeSummaryRequested = searchParams.get("resume") === "summary";
  if (resumeSummaryRequested) {
    searchParams.delete("resume");
    const nextSearch = searchParams.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  }
  state.pendingSummaryReturn = resumeSummaryRequested
    && !state.challengeRequested
    && requestedView !== "record"
    && hasPendingSummaryReturn();
  if (!resumeSummaryRequested && !readerFrame) {
    try {
      sessionStorage.removeItem(SUMMARY_RETURN_STORAGE_KEY);
    } catch {}
  }
  if (state.challengeRequested || state.pendingSummaryReturn) {
    appHistory.init({ view: "base" });
    startView.hidden = true;
  } else if (requestedView === "record") {
    appHistory.init({ view: "record", direct: true });
    state.recordReturnView = "start";
    trackAnalyticsEvent("learning_record_view", {
      entry_point: "direct",
    });
    showLearningRecord();
    void loadRecordIndex();
    return;
  } else {
    appHistory.init({ view: "base" });
    showStart();
  }
  void loadQuestionData();
}

const SUMMARY_RETURN_STORAGE_KEY = "info1SummaryReturnSnapshot:v1";
const SUMMARY_RETURN_MAX_AGE_MS = 60 * 60 * 1000;

function readPendingSummaryReturnSnapshot({ consume = false } = {}) {
  if (readerFrame) return null;
  try {
    const raw = sessionStorage.getItem(SUMMARY_RETURN_STORAGE_KEY);
    if (!raw) return null;
    if (consume) sessionStorage.removeItem(SUMMARY_RETURN_STORAGE_KEY);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.session) return null;
    if (typeof parsed.ts === "number" && Date.now() - parsed.ts > SUMMARY_RETURN_MAX_AGE_MS) {
      if (!consume) sessionStorage.removeItem(SUMMARY_RETURN_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function hasPendingSummaryReturn() {
  return Boolean(readPendingSummaryReturnSnapshot({ consume: false }));
}

function saveSummaryReturnSnapshot() {
  if (readerFrame || summaryView.hidden || !state.sessionQuestions.length) return false;
  try {
    sessionStorage.setItem(SUMMARY_RETURN_STORAGE_KEY, JSON.stringify({
      session: captureSerializableSessionState(state),
      excludedKeys: Array.from(state.summaryRecommendationExcludedKeys || [], String),
      scrollY: Math.max(0, Math.round(window.scrollY || 0)),
      ts: Date.now(),
    }));
    return true;
  } catch {
    return false;
  }
}

function restoreSummaryFromPendingSnapshot() {
  const snapshot = readPendingSummaryReturnSnapshot({ consume: true });
  if (!snapshot || !restoreSessionSnapshot(snapshot.session)) return false;
  state.summaryRecommendationSessionId = state.sessionId;
  state.summaryRecommendationExcludedKeys = new Set(
    Array.isArray(snapshot.excludedKeys) ? snapshot.excludedKeys.map(String).filter(Boolean) : [],
  );
  state.summaryRecommendationImpressionRecorded = false;
  state.summaryRecommendation = null;
  startView.hidden = true;
  statusBar.hidden = true;
  questionView.hidden = true;
  recordView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  summaryView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  setStatus.textContent = TEXT.result;
  setSummaryActionsDisabled(false);
  prepareTermGuides();
  void loadQuestionAttemptCounts();
  void loadSimilarQuestions().catch(() => null);
  renderSummary({ forceRecommendationReselect: true });
  const targetY = Number(snapshot.scrollY);
  if (Number.isFinite(targetY) && targetY > 0) {
    requestAnimationFrame(() => window.scrollTo({ top: targetY, behavior: "instant" }));
  }
  return true;
}

function prepareTermGuides() {
  if (readerFrame?.readerTermGuides) state.termGuides = readerFrame.readerTermGuides;
  else void tagChallenge?.loadTermGuides().then((guides) => {
    state.termGuides = guides;
    if (!summaryView.hidden) renderSummary();
    if (!wrongView.hidden) renderWrongQuestions();
    if (!solvedView.hidden) renderSolvedQuestions();
  });
}

async function loadQuestionData() {
  state.questionDataStatus = "loading";
  try {
    state.allQuestions = await window.StudyAtlasQuestionData.load();
    state.recordIndex = null;
    state.questionDataStatus = "ready";
    lastQuestionDataRefreshAt = window.StudyAtlasQuestionData.checkedAt || Date.now();
    if (!readerFrame) {
      maybePreloadQuickTrySectionIndex();
      if (!startView.hidden && !state.challengeRequested && !state.pendingSummaryReturn) {
        void loadQuestionAttemptCounts();
      }
      if (!startView.hidden) updateStartControls();
      if (!startView.hidden && !state.challengeRequested && !state.pendingSummaryReturn) {
        scheduleWeaknessPreload();
      }
    }
    if (state.challengeRequested) {
      const challengeQuestionIds = state.pendingChallengeQuestionIds;
      state.challengeRequested = false;
      state.pendingChallengeQuestionIds = [];
      if (!startChallengeSession(challengeQuestionIds)) {
        showStart();
      }
      return;
    }
    if (state.pendingSummaryReturn) {
      state.pendingSummaryReturn = false;
      if (restoreSummaryFromPendingSnapshot()) {
        return;
      }
      showStart();
      updateStartControls();
      return;
    }
    if (!recordView.hidden) renderLearningRecord();
  } catch (error) {
    state.questionDataStatus = "error";
    // Retain incoming challenge IDs and the return context for an in-place retry.
    state.pendingSummaryReturn = false;
    startView.hidden = false;
    recordView.hidden = true;
    updateStartControls();
    console.error(error);
  } finally {
    if (readerFrame) {
      delete document.documentElement.dataset.readerAppPending;
      readerFrame.dispatchEvent(new Event("atlas:reader-ready"));
    }
  }
}

function parseChallengeQuestionIds(value, maxQuestions = MAX_SHARED_QUESTIONS) {
  if (typeof value !== "string") {
    return [];
  }
  const limit = Number.isFinite(maxQuestions) ? Math.max(0, maxQuestions) : undefined;
  const questionIds = value
    .split(",")
    .map((questionId) => questionId.trim())
    .filter(Boolean);
  return limit === undefined ? questionIds : questionIds.slice(0, limit);
}

function resolveChallengeQuestions(questionIds) {
  const questionById = new Map(
    state.allQuestions.map((question) => [String(question.id), question]),
  );
  return questionIds
    .map((questionId) => questionById.get(String(questionId)))
    .filter(Boolean);
}

function startChallengeSession(questionIds) {
  if (state.similarChallengeMode) {
    const selectedQuestions = resolveChallengeQuestions(questionIds);
    if (selectedQuestions.length !== questionIds.length || !selectedQuestions.length) {
      console.warn("類題出題の問題IDを復元できなかったため、元のページへ戻ります。");
      void returnToSimilarSource();
      return false;
    }
    resetCumulativeResults();
    return beginSession(selectedQuestions, { sessionMode: SIMILAR_SESSION_MODE });
  }
  if (state.tagChallengeMode) {
    return startTagChallengeSession(questionIds);
  }
  const selectedQuestions = resolveChallengeQuestions(questionIds);
  if (selectedQuestions.length !== questionIds.length) {
    console.warn("共有URLに存在しない問題IDが含まれていたため、有効な問題だけで開始します。");
  }
  if (!selectedQuestions.length) {
    console.warn("共有URLに有効な問題IDがないため、通常の開始画面を表示します。");
    return false;
  }
  const sessionMode = readerFrame?.retryReaderQuestions ? "reader" : "challenge";
  return beginSession(selectedQuestions, { sessionMode });
}

function selectTagChallengeQuestionIds(candidateQuestionIds, questionCount, previousQuestionIds = []) {
  const candidates = tagChallenge?.normalizeIds?.(candidateQuestionIds) || [];
  const count = Math.min(Math.max(Number(questionCount) || 0, 0), candidates.length);
  if (!count) {
    return [];
  }
  let selected = [];
  const previous = tagChallenge?.normalizeIds?.(previousQuestionIds) || [];
  const shouldAvoidPreviousSet = candidates.length > count && previous.length === count;
  for (let attempt = 0; attempt < (shouldAvoidPreviousSet ? 6 : 1); attempt += 1) {
    selected = tagChallenge.shuffle(candidates).slice(0, count);
    if (!shouldAvoidPreviousSet || !tagChallenge.sameSet(selected, previous)) {
      break;
    }
  }
  return selected;
}

function writeTagChallengeContext(context) {
  if (!tagChallenge?.writeContext?.(context)) {
    console.error("タグ出題用のセッション情報を更新できませんでした。");
    return false;
  }
  state.tagChallengeContext = tagChallenge.readContext?.() || context;
  return true;
}

function updateTagChallengeUrl(questionIds) {
  const url = new URL(window.location.href);
  url.searchParams.set("challenge", questionIds.join(","));
  url.searchParams.set("source", TAG_CHALLENGE_MODE);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

function startTagChallengeSession(questionIds) {
  if (!tagChallenge || !state.tagChallengeContext) {
    return false;
  }
  const context = state.tagChallengeContext;
  const validCandidateQuestions = resolveChallengeQuestions(context.candidateQuestionIds);
  const validCandidateIds = tagChallenge.normalizeIds(
    validCandidateQuestions.map((question) => question.id),
  );
  if (!validCandidateIds.length) {
    void returnToTagSearchPage(context);
    return false;
  }

  const questionCount = Math.min(context.questionCount, validCandidateIds.length);
  const validCandidateIdSet = new Set(validCandidateIds);
  const requestedIds = tagChallenge
    .normalizeIds(questionIds)
    .filter((questionId) => validCandidateIdSet.has(questionId));
  const currentQuestionIds = requestedIds.length >= questionCount
    ? requestedIds.slice(0, questionCount)
    : [
        ...requestedIds,
        ...selectTagChallengeQuestionIds(
          validCandidateIds.filter((questionId) => !requestedIds.includes(questionId)),
          questionCount - requestedIds.length,
        ),
      ];
  if (!currentQuestionIds.length) {
    void returnToTagSearchPage(context);
    return false;
  }

  const updatedContext = {
    ...context,
    questionCount,
    currentQuestionIds,
    createdAt: new Date().toISOString(),
  };
  if (!writeTagChallengeContext(updatedContext)) {
    return false;
  }
  updateTagChallengeUrl(currentQuestionIds);
  const selectedQuestions = resolveChallengeQuestions(currentQuestionIds);
  if (!selectedQuestions.length) {
    void returnToTagSearchPage(updatedContext);
    return false;
  }
  return beginSession(selectedQuestions, { sessionMode: TAG_CHALLENGE_MODE });
}

function retryTagChallengeSession() {
  if (!tagChallenge || !state.tagChallengeContext) {
    return false;
  }
  const context = state.tagChallengeContext;
  const validCandidateQuestions = resolveChallengeQuestions(context.candidateQuestionIds);
  const validCandidateIds = tagChallenge.normalizeIds(
    validCandidateQuestions.map((question) => question.id),
  );
  if (!validCandidateIds.length) {
    void returnToTagSearchPage(context);
    return false;
  }

  const questionCount = Math.min(context.questionCount, validCandidateIds.length);
  const currentQuestionIds = selectTagChallengeQuestionIds(
    validCandidateIds,
    questionCount,
    context.currentQuestionIds,
  );
  if (!currentQuestionIds.length) {
    void returnToTagSearchPage(context);
    return false;
  }
  const updatedContext = {
    ...context,
    questionCount,
    currentQuestionIds,
    createdAt: new Date().toISOString(),
  };
  if (!writeTagChallengeContext(updatedContext)) {
    return false;
  }
  updateTagChallengeUrl(currentQuestionIds);
  const selectedQuestions = resolveChallengeQuestions(currentQuestionIds);
  return beginSession(selectedQuestions, { sessionMode: TAG_CHALLENGE_MODE });
}

function loadQuestionAttemptCounts() {
  if (state.questionAttemptStatsStatus === "success" && Date.now() >= state.questionAttemptStatsExpiresAt) {
    state.questionAttemptStatsStatus = "not_started";
  }
  if (state.questionAttemptStatsStatus !== "not_started") {
    return state.questionAttemptStatsPromise;
  }
  state.questionAttemptStatsStatus = "loading";
  const questionIds = state.allQuestions.map((question) => String(question.id));
  const request = (async () => {
    try {
      const { attemptCounts, questionStats } = await requestAllQuestionAttemptCounts(questionIds);
      state.questionAttemptCounts = attemptCounts;
      state.questionStats = questionStats;
      state.questionAttemptStatsStatus = "success";
      if (!startView.hidden) updateStartControls();
      return attemptCounts;
    } catch (error) {
      if (state.questionAttemptStatsStatus === "success") {
        state.questionAttemptStatsExpiresAt = Date.now() + 60000;
        if (!startView.hidden) updateStartControls();
        return state.questionAttemptCounts;
      }
      state.questionAttemptCounts = new Map();
      state.questionStats = new Map();
      state.questionAttemptStatsStatus = "unavailable";
      console.error("問題ごとの全体回答回数を取得できませんでした。回答回数補正を使わずに出題します。", error);
      if (!startView.hidden) updateStartControls();
      return null;
    }
  })();
  state.questionAttemptStatsPromise = request;
  return request;
}

async function requestAllQuestionAttemptCounts(questionIds) {
  const stats = await requestQuestionStats(questionIds, {
    detail: false,
    onCached(records) {
      if (records.size !== questionIds.length) return;
      state.questionAttemptCounts = new Map([...records].map(([id, row]) => [id, row.attempts]));
      state.questionStats = new Map([...records].map(([id, row]) => [id, {
        attempts: row.attempts,
        correct: row.correct ?? 0,
      }]));
      state.questionAttemptStatsStatus = "success";
      state.questionAttemptStatsExpiresAt = Infinity; // One refresh is already in flight.
      if (!startView.hidden) updateStartControls();
    },
  });
  return {
    attemptCounts: new Map(questionIds.map((id) => [id, stats[id]?.attempts ?? 0])),
    questionStats: new Map(questionIds.map((id) => [id, {
      attempts: stats[id]?.attempts ?? 0,
      correct: stats[id]?.correct ?? 0,
    }])),
  };
}

function isChallengeActive() {
  return !questionView.hidden && summaryView.hidden;
}

function isTagChallengeSession() {
  return state.sessionMode === TAG_CHALLENGE_MODE;
}

function isSimilarChallengeSession() {
  return state.sessionMode === SIMILAR_SESSION_MODE;
}

function isReturnChallengeSession() {
  return isTagChallengeSession() || isSimilarChallengeSession();
}

function closeAppMenu(restoreFocus = false) {
  appMenu.hidden = true;
  appMenuButton.setAttribute("aria-expanded", "false");
  if (restoreFocus) appMenuButton.focus();
}

function bindAppNavigation() {
  appMenuButton.addEventListener("click", () => {
    const opening = appMenu.hidden;
    appMenu.hidden = !opening;
    appMenuButton.setAttribute("aria-expanded", String(opening));
    if (opening) appMenu.querySelector("a, button")?.focus();
  });
  appMenu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    closeAppMenu(true);
  });
  document.addEventListener("click", (event) => {
    if (!appMenu.hidden && !event.target.closest(".app-mini-nav")) closeAppMenu();
  });
  appMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!isChallengeActive()) return;
      event.preventDefault();
      closeAppMenu();
      requestNavigationConfirmation({ type: "href", href: link.href, trigger: appMenuButton });
    });
  });
  appBrandLink.addEventListener("click", (event) => {
    if (!isChallengeActive()) return;
    event.preventDefault();
    requestNavigationConfirmation({ type: "href", href: appBrandLink.href, trigger: appBrandLink });
  });
  appRecordNavButton.addEventListener("click", () => {
    closeAppMenu();
    if (isChallengeActive()) {
      requestNavigationConfirmation({ type: "record", trigger: appMenuButton });
      return;
    }
    openLearningRecord(summaryView.hidden ? "start" : "summary", "menu");
  });
  window.addEventListener("beforeunload", (event) => {
    if (!learningRecord.hasPending() && (readerFrame || !isChallengeActive() || state.allowNavigation)) return;
    event.preventDefault();
    event.returnValue = "";
  });
}

function requestNavigationConfirmation(pending) {
  state.pendingNavigation = pending;
  if (isTagChallengeSession() && pending.type !== "record") {
    interruptDialogTitle.textContent = "元のページに戻りますか？";
    interruptDialogMessage.textContent = "解答途中ですが、元のページに戻りますか？";
    confirmInterruptButton.textContent = "元のページに戻る";
  } else {
    interruptDialogTitle.textContent = pending.type === "record" ? "学習記録へ移動しますか？" : "このページを離れますか？";
    interruptDialogMessage.textContent = learningRecord.hasPending()
      ? "未保存の学習記録があります。このページを離れると失われます。"
      : "挑戦中です。回答済みの学習履歴は保存されていますが、現在の挑戦は終了します。";
    confirmInterruptButton.textContent = pending.type === "record" ? "学習記録へ移動" : "移動する";
  }
  openInterruptDialog();
}

function resetInterruptDialog() {
  if (isReturnChallengeSession()) {
    interruptDialogTitle.textContent = "元のページに戻りますか？";
    interruptDialogMessage.textContent = "解答途中ですが、元のページに戻りますか？";
    confirmInterruptButton.textContent = "元のページに戻る";
    return;
  }
  interruptDialogTitle.textContent = "挑戦を中断しますか？";
  interruptDialogMessage.textContent = "回答済みの問題だけで結果を表示します。";
  confirmInterruptButton.textContent = "中断する";
}

function saveTagChallengeProgress() {
  if (!isTagChallengeSession()) {
    return;
  }
  const answeredEntries = state.sessionQuestions
    .map((question, index) => ({ question, response: state.responses[index] }))
    .filter(({ response }) => response && response.selectedChoiceId !== null);
  if (answeredEntries.length) {
    state.sessionQuestions = answeredEntries.map(({ question }) => question);
    state.responses = answeredEntries.map(({ response }) => response);
    state.currentIndex = Math.max(0, state.sessionQuestions.length - 1);
    state.selectedChoiceId = null;
    recordCumulativeResults();
    const responseSubmission = createResponseSubmission();
    void submitResponseSubmission(responseSubmission);
  }
  void commitOutOfScopeReports();
}

async function returnToTagSearchPage(context = state.tagChallengeContext || tagChallenge?.readContext?.()) {
  saveTagChallengeProgress();
  const returnUrl = tagChallenge?.getSafeReturnUrl?.(context?.returnUrl, window.location)
    || (() => {
      try {
        return new URL("../questions/", window.location.href).pathname;
      } catch {
        return "/info1-quiz-app/questions/";
      }
    })();
  tagChallenge?.clearContext?.();
  state.allowNavigation = true;
  window.location.assign(returnUrl);
}

async function openRecordAfterChallenge() {
  if (state.recordPracticeMode || state.recordReviewMode) {
    const recordDepth = appHistory.findLastDepth((entry) => entry.view === "record");
    if (recordDepth >= 0 && recordDepth < appHistory.getCurrentDepth()) {
      appHistory.goToDepth(recordDepth, () => {
        state.recordPracticeMode = false;
        state.recordReviewMode = false;
        statusBar.hidden = true;
        questionView.hidden = true;
        trackAnalyticsEvent("learning_record_view", {
          entry_point: "menu",
        });
        showLearningRecord();
      });
      return;
    }
    state.recordPracticeMode = false;
    state.recordReviewMode = false;
    statusBar.hidden = true;
    questionView.hidden = true;
    openLearningRecord("start", "menu");
    return;
  }
  const hasAnswered = state.responses.some((response) => response?.selectedChoiceId !== null);
  if (hasAnswered) {
    await interruptSession();
    openLearningRecord("summary", "menu");
  } else {
    showStart();
    openLearningRecord("start", "menu");
  }
}

function updateSaveWarning() {
  const pending = learningRecord.hasPending();
  const recovered = !saveWarning.hidden && !pending;
  saveWarning.hidden = !pending;
  if (pending) {
    saveWarningText.textContent = "この端末に保存できません。未保存の変更はページを閉じると失われます。空き容量や保存設定を確認してください。";
  } else if (recovered) {
    if (!questionView.hidden && currentQuestion()) updateQuestionCheckButton(currentQuestion().id);
    if (!summaryView.hidden) renderSummary();
    if (!checkedView.hidden) renderCheckedQuestions();
    if (!wrongView.hidden) renderWrongQuestions();
    if (!solvedView.hidden) renderSolvedQuestions();
    if (!recordView.hidden) renderLearningRecord();
    if (!startView.hidden) updateStartControls();
  }
}

function clearLearningRecord() {
  const cleared = learningRecord.clear();
  if (cleared) {
    weaknessCache = null;
    preSessionWeaknessWeights = null;
  }
  updateSaveWarning();
  if (!cleared) window.alert("学習記録を削除できませんでした。ブラウザの保存設定を確認してください。");
}

function bindStartControls() {
  document.querySelector("#retrySaveButton").addEventListener("click", () => {
    learningRecord.retrySave();
    updateSaveWarning();
  });
  startButton.addEventListener("click", () => {
    if (state.questionDataStatus === "error") {
      state.questionDataStatus = "loading";
      updateStartControls();
      void loadQuestionData();
      return;
    }
    clearSimilarChallengeState();
    resetCumulativeResults();
    void startSession();
  });

  clearFiltersButton.addEventListener("click", () => {
    const inputs = fieldFilters.querySelectorAll("input[type='checkbox']");
    const shouldSelectAll = !Array.from(inputs).some((input) => input.checked);
    for (const input of inputs) {
      input.checked = shouldSelectAll;
    }
    updateStartControls();
    saveQuizPreferences();
  });

  increaseSetSizeButton.addEventListener("click", () => {
    changeSetSize(1);
  });

  decreaseSetSizeButton.addEventListener("click", () => {
    changeSetSize(-1);
  });

  calcMode.addEventListener("change", () => {
    updateStartControls();
    saveQuizPreferences();
  });

  if (accuracyMinInput && accuracyMaxInput) {
    const applyAccuracyThumbValue = (which, rawValue) => {
      const snapped = snapAccuracyValue(rawValue);
      if (which === "min") {
        state.accuracyMin = Math.min(snapped, state.accuracyMax - ACCURACY_MIN_GAP);
      } else {
        state.accuracyMax = Math.max(snapped, state.accuracyMin + ACCURACY_MIN_GAP);
      }
      syncAccuracyRangeUI();
      updateStartControls({ skipHistogram: true });
    };

    const getRawAccuracyPercent = (clientX) => {
      const rect = (accuracyRangeTrackWrap || accuracyRangeStage).getBoundingClientRect();
      if (!rect.width) return 0;
      const thumbSize = 22;
      const radius = thumbSize / 2;
      const usable = Math.max(1, rect.width - thumbSize);
      const ratio = (clientX - rect.left - radius) / usable;
      return Math.min(1, Math.max(0, ratio)) * ACCURACY_MAX;
    };

    const retryStatsIfNeeded = () => {
      if (isAccuracyFilterActive(getAccuracyRange()) && state.questionAttemptStatsStatus === "unavailable") {
        state.questionAttemptStatsStatus = "not_started";
        void loadQuestionAttemptCounts();
        updateStartControls();
      }
    };

    accuracyMinInput.addEventListener("input", () => {
      applyAccuracyThumbValue("min", Number(accuracyMinInput.value));
    });
    accuracyMaxInput.addEventListener("input", () => {
      applyAccuracyThumbValue("max", Number(accuracyMaxInput.value));
    });
    for (const input of [accuracyMinInput, accuracyMaxInput]) {
      input.addEventListener("change", () => {
        saveQuizPreferences();
        retryStatsIfNeeded();
      });
    }

    if (accuracyRangeStage) {
      let activeDrag = null;
      const finishStageDrag = (event) => {
        if (!activeDrag || (event && event.pointerId !== activeDrag.pointerId)) {
          return;
        }
        const { pointerId } = activeDrag;
        activeDrag = null;
        accuracyRangeControl?.classList.remove("is-dragging", "is-dragging-min", "is-dragging-max");
        if (accuracyRangeStage.hasPointerCapture?.(pointerId)) {
          accuracyRangeStage.releasePointerCapture(pointerId);
        }
        saveQuizPreferences();
        retryStatsIfNeeded();
      };

      accuracyRangeStage.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse" && event.button !== 0) {
          return;
        }
        event.preventDefault();
        const rawPercent = getRawAccuracyPercent(event.clientX);
        let which;
        if (event.target === accuracyMinInput) {
          which = "min";
        } else if (event.target === accuracyMaxInput) {
          which = "max";
        } else if (rawPercent <= state.accuracyMin) {
          which = "min";
        } else if (rawPercent >= state.accuracyMax) {
          which = "max";
        } else {
          which = rawPercent - state.accuracyMin <= state.accuracyMax - rawPercent ? "min" : "max";
        }
        activeDrag = { pointerId: event.pointerId, which };
        accuracyRangeControl?.classList.add("is-dragging", `is-dragging-${which}`);
        accuracyRangeStage.setPointerCapture?.(event.pointerId);
        const targetInput = which === "min" ? accuracyMinInput : accuracyMaxInput;
        targetInput.focus({ preventScroll: true });
        applyAccuracyThumbValue(which, rawPercent);
      });

      accuracyRangeStage.addEventListener("pointermove", (event) => {
        if (!activeDrag || event.pointerId !== activeDrag.pointerId) {
          return;
        }
        applyAccuracyThumbValue(activeDrag.which, getRawAccuracyPercent(event.clientX));
      });

      accuracyRangeStage.addEventListener("pointerup", finishStageDrag);
      accuracyRangeStage.addEventListener("pointercancel", finishStageDrag);
    }
  }

  answerMode.addEventListener("change", () => {
    updateStartControls();
    saveQuizPreferences();
  });

  questionMode.addEventListener("change", () => {
    state.weaknessCountError = false;
    updateStartControls();
    saveQuizPreferences();
  });

  advancedSettings.addEventListener("toggle", () => {
    advancedSettingsLabel.textContent = advancedSettings.open ? "− 詳細な設定" : "＋ 詳細な設定";
    if (advancedSettings.open) {
      window.requestAnimationFrame(updateAccuracyBubblePositions);
      if (
        !readerFrame
        && state.questionDataStatus === "ready"
        && isWeaknessUnlocked(learningRecord.getEverWrongQuestionIds())
        && !similarQuestionsLoader.getCachedData()
      ) {
        void loadSimilarQuestions()
          .then((similarData) => {
            const result = getCachedWeaknessResult(similarData);
            if (result) {
              preSessionWeaknessWeights = result.weights;
            }
            if (!startView.hidden) {
              updateStartControls();
            }
          })
          .catch(() => null);
      }
    }
  });

  window.addEventListener("resize", () => {
    if (advancedSettings.open && !startView.hidden) {
      updateAccuracyBubblePositions();
    }
  });

  fieldFilters.addEventListener("change", () => {
    updateStartControls();
    saveQuizPreferences();
  });

  startRecordButton.addEventListener("click", () => openLearningRecord("start", "start"));
  summaryRecordButton.addEventListener("click", async () => {
    if (window.StudyAtlasQuestionData.isPartial()) {
      const sessionId = state.sessionId;
      summaryRecordButton.disabled = true;
      summaryRecordButton.textContent = "読み込み中…";
      try {
        state.allQuestions = await window.StudyAtlasQuestionData.loadCatalog();
        if (summaryView.hidden || state.sessionId !== sessionId) return;
      } catch {
        if (!summaryView.hidden) showSimilarMessage("学習記録を読み込めませんでした。もう一度お試しください。");
        return;
      } finally {
        summaryRecordButton.disabled = false;
        summaryRecordButton.textContent = "学習記録";
      }
    }
    openLearningRecord("summary", "summary");
  });
  recordBackButton.addEventListener("click", requestReturnFromLearningRecord);
  recordBottomBackButton.addEventListener("click", requestReturnFromLearningRecord);
  wrongQuestionsButton.addEventListener("click", () => openReviewList("wrong"));
  wrongBackButton.addEventListener("click", requestReturnToLearningRecord);
  wrongBottomBackButton.addEventListener("click", requestReturnToLearningRecord);
  wrongPrevButton.addEventListener("click", () => changeRecordListPage("wrong", -1));
  wrongNextButton.addEventListener("click", () => changeRecordListPage("wrong", 1));
  checkedQuestionsButton.addEventListener("click", () => openReviewList("saved"));
  checkedBackButton.addEventListener("click", requestReturnToLearningRecord);
  checkedBottomBackButton.addEventListener("click", requestReturnToLearningRecord);
  checkedPrevButton.addEventListener("click", () => changeRecordListPage("checked", -1));
  checkedNextButton.addEventListener("click", () => changeRecordListPage("checked", 1));
  solvedQuestionsButton.addEventListener("click", () => openReviewList("solved"));
  solvedBackButton.addEventListener("click", requestReturnToLearningRecord);
  solvedBottomBackButton.addEventListener("click", requestReturnToLearningRecord);
  solvedPrevButton.addEventListener("click", () => changeSolvedPage(-1));
  solvedNextButton.addEventListener("click", () => changeSolvedPage(1));
  clearRecordButton.addEventListener("click", openClearRecordDialog);
  confirmClearRecordButton.addEventListener("click", (event) => {
    event.preventDefault();
    clearLearningRecord();
    clearRecordDialog.close();
    updateStartControls();
    renderLearningRecord();
    renderSummaryLifetime();
  });

  questionCheckButton.addEventListener("click", () => {
    const question = currentQuestion();
    if (question) {
      toggleQuestionCheck(question.id, "question");
    }
  });
  chatgptQuestionButton.addEventListener("click", openCurrentQuestionInChatGPT);
  similarQuestionButton.addEventListener("click", () => {
    const source = getCurrentDetailSimilarSource();
    const questionId = String(currentQuestion()?.id || "");
    if (source && questionId) {
      void handleSimilarChallengeButtonClick(similarQuestionButton, {
        sourceType: source.sourceType,
        sourceScreen: source.sourceScreen,
        sourceQuestionId: questionId,
      });
    }
  });
  summaryShareButton.addEventListener("click", shareResultsToX);
  interruptButton.addEventListener("click", openInterruptDialog);
  confirmInterruptButton.addEventListener("click", (event) => {
    event.preventDefault();
    const pending = state.pendingNavigation;
    state.pendingNavigation = null;
    interruptDialog.close();
    resetInterruptDialog();
    if (!pending) {
      if (isTagChallengeSession()) {
        void returnToTagSearchPage();
      } else if (isSimilarChallengeSession()) {
        requestReturnToSimilarSource({ fromSummary: false });
      } else {
        void interruptSession();
      }
      return;
    }
    if (pending.type === "record") {
      if (isSimilarChallengeSession()) {
        void leaveSimilarChallengeForRecord();
        return;
      }
      void openRecordAfterChallenge();
      return;
    }
    if (isTagChallengeSession()) {
      tagChallenge?.clearContext?.();
    }
    if (isSimilarChallengeSession()) {
      clearSimilarChallengeState();
    }
    state.allowNavigation = true;
    window.location.assign(pending.href);
  });
  interruptDialog.addEventListener("close", () => {
    const pending = state.pendingNavigation;
    state.pendingNavigation = null;
    resetInterruptDialog();
    pending?.trigger?.focus();
  });
}

// Duplicate of the next button placed between the source and the explanation,
// so learners can move on without scrolling past the explanation.
const earlyNextButton = document.createElement("button");
earlyNextButton.type = "button";
earlyNextButton.className = "quiz-next";
earlyNextButton.id = "earlyNextButton";
earlyNextButton.addEventListener("click", () => nextButton.click());
questionContent.earlyActions.append(earlyNextButton);
function syncEarlyNextButton() {
  earlyNextButton.textContent = nextButton.textContent;
  earlyNextButton.disabled = nextButton.disabled;
  questionContent.earlyActions.hidden = nextButton.hidden || questionContent.resultPanel.hidden;
}
const earlyNextObserver = new MutationObserver(syncEarlyNextButton);
earlyNextObserver.observe(nextButton, { attributes: true, childList: true, characterData: true, subtree: true });
earlyNextObserver.observe(questionContent.resultPanel, { attributes: true, attributeFilter: ["hidden"] });
syncEarlyNextButton();

nextButton.addEventListener("click", async () => {
  if (state.recordReviewMode) {
    requestReturnToRecordQuestionList("review");
    return;
  }
  if (state.recordPracticeMode) {
    requestReturnToRecordQuestionList("practice");
    return;
  }
  if (state.currentIndex >= state.sessionQuestions.length - 1) {
    await showSummary();
    return;
  }
  state.currentIndex += 1;
  renderQuestion();
  scrollToTop();
});

retryButton.addEventListener("click", async () => {
  detachSummaryReader();
  if (state.sessionMode === "reader") {
    completeSummaryExit();
    const ids = readerFrame.retryReaderQuestions(
      state.sessionQuestions.map(question => String(question.id)),
      new Set(state.allQuestions.map(question => String(question.id))),
    );
    if (!ids.length) {
      setSummaryActionsDisabled(false);
      showSimilarMessage("この教材の関連問題を読み込めませんでした。");
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("challenge", ids.join(","));
    window.history.replaceState(window.history.state, "", url);
    beginSession(resolveChallengeQuestions(ids), { sessionMode: "reader" });
    scrollToTop();
    return;
  }
  if (state.sessionMode === "similar") {
    if (appHistory.getCurrentDepth() > 0 && appHistory.getCurrentEntry().view === "similar") {
      appHistory.backOrFallback(() => {
        void returnToSimilarSource({ fromSummary: true });
      });
    } else {
      await returnToSimilarSource({ fromSummary: true });
    }
    return;
  }
  if (state.sessionMode === "tag-search") {
    completeSummaryExit();
    if (!retryTagChallengeSession()) {
      showStart();
    }
    return;
  }
  if (state.sessionMode !== "standard") {
    return;
  }
  completeSummaryExit();
  if (state.sessionStarting) return;
  if (!readerFrame && !similarQuestionsLoader.getCachedData()) {
    scheduleWeaknessPreload();
  }
  if (!await startSession() && !summaryView.hidden) {
    showStart();
  }
});

finishButton.addEventListener("click", async () => {
  detachSummaryReader();
  if (isReaderSession()) {
    void commitOutOfScopeReports();
    continueReading();
    return;
  }
  const isTagSession = isTagChallengeSession();
  const isChallengeSession = state.sessionMode === "challenge";
  const isSimilarSession = isSimilarChallengeSession();
  completeSummaryExit();
  if (isTagSession) {
    await returnToTagSearchPage();
    return;
  }
  if (isChallengeSession) {
    resetChallengeUrl();
  }
  if (isSimilarSession) {
    if (appHistory.getCurrentDepth() > 0) {
      appHistory.goToDepth(0, () => {
        clearSimilarChallengeState();
        resetChallengeUrl();
        showStart();
      });
      return;
    }
    clearSimilarChallengeState();
    resetChallengeUrl();
  }
  showStart();
});

summaryMiddleRetryButton.addEventListener("click", () => retryButton.click());
summaryMiddleFinishButton.addEventListener("click", () => finishButton.click());
summaryRecommendation?.addEventListener("click", () => {
  void handleSummaryRecommendationClick(state.summaryRecommendation, summaryRecommendation);
});

document.addEventListener("keydown", (event) => {
  if (questionView.hidden || resultPanel.hidden === false) {
    return;
  }
  const index = Number(event.key);
  if (!Number.isInteger(index)) {
    return;
  }
  const question = currentQuestion();
  const choice = question?.choices.find((item) => item.displayLabel === String(index));
  if (choice) {
    selectChoice(choice.choice_id);
  }
});

function showStart() {
  detachSummaryReader();
  resetSessionState();
  startView.hidden = false;
  if (state.questionDataStatus === "index") void loadQuestionData();
  if (!readerFrame && state.questionDataStatus === "ready") {
    if (state.questionAttemptStatsStatus === "unavailable") {
      state.questionAttemptStatsStatus = "not_started";
    }
    void loadQuestionAttemptCounts();
  }
  window.dispatchEvent(new Event("atlas:flush"));
  statusBar.hidden = true;
  questionView.hidden = true;
  summaryView.hidden = true;
  recordView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  setStatus.textContent = TEXT.notStarted;
  progressFill.style.width = "0%";
  updateStartControls();
  progressText.textContent = `0/${state.setSize}`;
  scrollToTop();
  if (questionDataRefreshPending) {
    void refreshQuestionData();
  }
  if (!readerFrame && state.questionDataStatus === "ready" && !similarQuestionsLoader.getCachedData()) {
    scheduleWeaknessPreload();
  }
}

function resetSessionState() {
  state.sessionId += 1;
  state.sessionQuestions = [];
  state.responses = [];
  state.outOfScopeReports = {};
  state.pastChoiceStats = {};
  state.sessionChoiceStats = {};
  state.currentIndex = 0;
  state.selectedChoiceId = null;
  state.pastStatsPromise = Promise.resolve();
  state.pastStatsLoading = false;
  state.pastStatsLoaded = false;
  state.sessionSummaryRecorded = false;
  state.sessionMode = "standard";
  state.tagChallengeMode = false;
  state.tagChallengeContext = null;
  state.similarChallengeMode = false;
  state.similarReturnContext = null;
  state.similarChallengeStarting = false;
  state.pendingChallengeQuestionIds = [];
  state.challengeRequested = false;
  state.recordPracticeMode = false;
  state.recordReviewMode = false;
  state.recordListSnapshot = null;
  state.recordWrongPage = 0;
  state.recordCheckedPage = 0;
  state.recordSolvedPage = 0;
  state.recordListScrollTop = 0;
  state.responseSubmission = null;
  state.outOfScopeSubmission = null;
  state.allowNavigation = false;
  setSummaryActionsDisabled(false);
  updateFinishButtonLabel();
  summaryView.querySelector(".end-message")?.remove();
}

async function startSession() {
  if (state.sessionStarting) return false;
  updateQuestionModeAvailability();
  const needsWeakness = getQuestionModeValue() === "weakness";
  const needsAccuracyStats = isAccuracyFilterActive(getAccuracyRange())
    && state.questionAttemptStatsStatus !== "success";
  if (!needsWeakness && !needsAccuracyStats) return startSelectedSession();

  state.sessionStarting = true;
  const sessionId = state.sessionId;
  const startingFromSummary = !summaryView.hidden;
  updateStartControls();
  try {
    if (needsAccuracyStats) {
      if (state.questionAttemptStatsStatus === "unavailable") {
        state.questionAttemptStatsStatus = "not_started";
      }
      await loadQuestionAttemptCounts();
      if (sessionId !== state.sessionId
        || (startingFromSummary ? summaryView.hidden : startView.hidden)) return false;
      if (isAccuracyFilterActive(getAccuracyRange()) && state.questionAttemptStatsStatus !== "success") {
        showSimilarMessage("全体の正答率データを取得できませんでした。\n通信状況を確認して、もう一度お試しください。");
        return false;
      }
    }
    updateQuestionModeAvailability();
    if (getQuestionModeValue() !== "weakness") {
      return startSelectedSession();
    }
    const similarData = await loadSimilarQuestions();
    state.weaknessCountError = false;
    // A user may leave the start/summary screen while the shared loader is pending.
    if (sessionId !== state.sessionId
      || (startingFromSummary ? summaryView.hidden : startView.hidden)) return false;
    updateQuestionModeAvailability();
    const weaknessWeights = getQuestionModeValue() === "weakness"
      ? (getCachedWeaknessResult(similarData)?.weights ?? new Map())
      : null;
    return startSelectedSession(weaknessWeights);
  } catch (error) {
    console.error("苦手重点の準備に失敗しました。", error);
    showSimilarMessage("苦手重点を準備できませんでした。\n通信状況を確認して、もう一度お試しください。");
    return false;
  } finally {
    state.sessionStarting = false;
    updateStartControls();
  }
}

function startSelectedSession(weaknessWeights = null) {
  const candidates = getQuestionPool();
  const pool = weaknessWeights
    ? candidates.filter((question) => (weaknessWeights.get(String(question.id)) || 0) > 0)
    : candidates;
  if (!pool.length) {
    updateStartControls();
    return false;
  }
  updateSetSizeControls(pool.length);
  const selectionCount = Math.min(state.setSize, pool.length);
  let selectedQuestions;
  try {
    const statsReady = state.questionAttemptStatsStatus === "success";
    const learningSummary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
    const similarData = similarQuestionsLoader.getCachedData();
    let weaknessScores = null;
    if (weaknessWeights) {
      preSessionWeaknessWeights = weaknessWeights;
    } else if (similarData) {
      const weaknessResult = getCachedWeaknessResult(similarData);
      if (weaknessResult) {
        weaknessScores = weaknessResult.propagatedWeights;
        preSessionWeaknessWeights = weaknessResult.weights;
      }
    }
    const quantileExponent = calculateQuantileExponent({
      userAttempts: learningSummary.attempts,
      userCorrect: learningSummary.correct,
      accuracyFilterActive: isAccuracyFilterActive(getAccuracyRange()),
    });
    const options = {
      questions: pool,
      count: selectionCount,
      selectedFieldIds: getSelectedFields().map((definition) => definition.id),
      fieldOrder: FIELD_DEFINITIONS.map((definition) => definition.id),
      attemptCounts: state.questionAttemptCounts,
      attemptStatsAvailable: statsReady,
      getAnsweredAt: (question) => learningRecord.getQuestion(question.id).answeredAt,
      getUserRecord: (question) => learningRecord.getQuestion(question.id),
      weaknessScores,
      similarData,
      limitCalculation: getCalcModeValue() === "all",
      quantileExponent,
      getAccuracy: statsReady
        ? (question) => getEffectiveQuestionAccuracyExact(state.questionStats.get(String(question.id)))
        : null,
      onWarning: (message) => console.warn(message),
    };
    selectedQuestions = weaknessWeights
      ? selectWeaknessQuestionSet({ ...options, weights: weaknessWeights })
      : selectWeightedQuestionSet(options);
    if (selectedQuestions.length !== selectionCount) {
      throw new Error(`Selected ${selectedQuestions.length} of ${selectionCount} requested questions`);
    }
  } catch (error) {
    if (weaknessWeights) throw error;
    console.error("重み付き抽選に失敗したため、単純ランダム抽選へ戻します。", error);
    selectedQuestions = pickRandomSet(pool, selectionCount);
  }
  return beginSession(selectedQuestions, { sessionMode: "standard" });
}

function initializeSessionQuestions(
  selectedQuestions,
  { choiceOrdersByQuestionId = new Map() } = {},
) {
  state.sessionId += 1;
  const sessionId = state.sessionId;
  state.sessionQuestions = selectedQuestions.map((question) => prepareSessionQuestion(
    question,
    choiceOrdersByQuestionId.get(String(question.id)),
  ));
  state.responses = state.sessionQuestions.map((question) => ({
    questionId: question.id,
    selectedChoiceId: null,
    isCorrect: null,
  }));
  state.outOfScopeReports = {};
  state.pastChoiceStats = {};
  state.sessionChoiceStats = {};
  state.currentIndex = 0;
  state.selectedChoiceId = null;
  state.pastStatsPromise = Promise.resolve();
  state.pastStatsLoading = false;
  state.pastStatsLoaded = false;
  state.sessionSummaryRecorded = false;
  state.responseSubmission = null;
  state.outOfScopeSubmission = null;
  return sessionId;
}

function beginSession(selectedQuestions, { sessionMode = "standard" } = {}) {
  if (!selectedQuestions.length) {
    return false;
  }
  detachSummaryReader();
  state.recordPracticeMode = false;
  state.recordReviewMode = false;
  prepareTermGuides();
  maybePreloadQuickTrySectionIndex();
  const sessionId = initializeSessionQuestions(selectedQuestions);
  state.sessionMode = sessionMode;
  state.tagChallengeMode = sessionMode === TAG_CHALLENGE_MODE;
  state.similarChallengeMode = sessionMode === SIMILAR_SESSION_MODE;

  startView.hidden = true;
  statusBar.hidden = false;
  questionView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  summaryView.hidden = true;
  recordView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  setStatus.textContent = TEXT.running;
  setSummaryActionsDisabled(false);
  updateFinishButtonLabel();
  summaryView.querySelector(".end-message")?.remove();
  renderQuestion();
  // Mounting the frame must not interrupt the reader's scroll animation.
  if (!isReaderSession()) scrollToTop();
  loadPastChoiceStats(sessionId, state.sessionQuestions.map((question) => question.id));
  return true;
}

function renderFieldFilters() {
  if (fieldFilters.querySelectorAll("input[type='checkbox']").length === FIELD_DEFINITIONS.length) {
    return;
  }
  fieldFilters.replaceChildren(
    ...FIELD_DEFINITIONS.map((definition) => {
      const label = document.createElement("label");
      label.className = "field-chip";
      label.innerHTML = `
        <input type="checkbox" value="${escapeHtml(definition.id)}" checked />
        <span>${escapeHtml(definition.label)}</span>
      `;
      return label;
    }),
  );
}

function applyQuizPreferences() {
  const preferences = quizPreferences?.load?.();
  if (!preferences) {
    return;
  }
  const selectedFields = new Set(preferences.fields);
  for (const input of fieldFilters.querySelectorAll("input[type='checkbox']")) {
    input.checked = selectedFields.has(input.value);
  }
  setCheckedRadioValue(answerMode, "answerMode", preferences.answerMode);
  setCheckedRadioValue(calcMode, "calcMode", preferences.calcMode);
  setCheckedRadioValue(questionMode, "questionMode", preferences.questionMode);
  const accuracyRange = normalizeAccuracyRange(preferences.accuracyMin, preferences.accuracyMax);
  state.accuracyMin = accuracyRange.min;
  state.accuracyMax = accuracyRange.max;
  syncAccuracyRangeUI();
  state.setSize = preferences.setSize;
}

function setCheckedRadioValue(container, name, value) {
  const input = container.querySelector(`input[name='${name}'][value='${value}']`);
  if (input) {
    input.checked = true;
  }
}

function saveQuizPreferences() {
  const accuracyRange = getAccuracyRange();
  quizPreferences?.save?.({
    fields: getSelectedFields().map((definition) => definition.id),
    answerMode: getAnswerModeValue(),
    calcMode: getCalcModeValue(),
    questionMode: getQuestionModeValue(),
    accuracyMin: accuracyRange.min,
    accuracyMax: accuracyRange.max,
    setSize: state.setSize,
  });
}

function updateStartControls({ skipHistogram = false } = {}) {
  updateQuestionModeAvailability();
  updateFieldSelectionButton();
  renderStartLearningSummary();

  loadError.hidden = state.questionDataStatus !== "error";
  if (state.questionDataStatus === "loading") {
    questionCount.textContent = "";
    questionCount.classList.add("metric-loading");
    updateSetSizeControls(null);
    if (accuracyHistogram) accuracyHistogram.hidden = true;
    if (accuracyRangeShare) accuracyRangeShare.textContent = "";
    startButton.disabled = true;
    startButton.textContent = "―読込中―";
    return;
  }

  questionCount.classList.remove("metric-loading");
  if (state.questionDataStatus === "error" || !state.allQuestions.length) {
    questionCount.textContent = "-";
    updateSetSizeControls(null);
    if (accuracyHistogram) accuracyHistogram.hidden = true;
    if (accuracyRangeShare) accuracyRangeShare.textContent = "";
    startButton.disabled = false;
    startButton.textContent = TEXT.loadError;
    return;
  }

  const pool = getQuestionPool();
  const count = updateQuestionPoolCount(pool);
  if (!skipHistogram || accuracyHistogram?.hidden) {
    updateAccuracyHistogram();
  }
  updateAccuracyRangeShare(count);
  updateSetSizeControls(count);
  const accuracyStatsError = isAccuracyFilterActive(getAccuracyRange())
    && state.questionAttemptStatsStatus === "unavailable";
  startButton.disabled = state.sessionStarting || count === null || count === 0;
  startButton.textContent = count === null && (state.weaknessCountError || accuracyStatsError)
    ? "対象数を取得できません"
    : state.sessionStarting || count === null ? "準備中…" : count === 0 ? TEXT.empty : "挑戦を開始";
}

function renderStartLearningSummary() {
  if (!startStreakText || !startSolvedText || !startAccuracyText || !startProgressBar || !startProgressFill) {
    return;
  }
  const summary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  startStreakText.textContent = `${summary.streak}日連続学習中`;
  startAccuracyText.textContent = `${summary.rate}%`;
  if (state.questionDataStatus === "ready" && summary.totalQuestions > 0) {
    startSolvedText.textContent = `${summary.solved}/${summary.totalQuestions}`;
    const ratio = Math.min(100, (summary.solved / summary.totalQuestions) * 100);
    startProgressFill.style.width = `${ratio.toFixed(2)}%`;
    startProgressBar.setAttribute("aria-valuenow", String(Math.round(ratio)));
  } else {
    startSolvedText.textContent = "―";
    startProgressFill.style.width = "0%";
    startProgressBar.setAttribute("aria-valuenow", "0");
  }
}

function getCachedWeaknessResult(similarData) {
  if (!similarData || !Array.isArray(state.allQuestions) || !state.allQuestions.length) {
    return null;
  }
  const revision = typeof learningRecord.getRevision === "function"
    ? learningRecord.getRevision()
    : null;
  if (
    revision !== null
    && weaknessCache
    && weaknessCache.revision === revision
    && weaknessCache.similarData === similarData
    && weaknessCache.allQuestions === state.allQuestions
  ) {
    return weaknessCache.result;
  }
  const answeredQuestionIds = typeof learningRecord.getAnsweredQuestionIds === "function"
    ? learningRecord.getAnsweredQuestionIds()
    : null;
  const result = buildWeaknessWeights({
    questionIds: state.allQuestions.map((question) => question.id),
    answeredQuestionIds,
    everWrongQuestionIds: learningRecord.getEverWrongQuestionIds(),
    getRecord: (id) => learningRecord.getQuestion(id),
    similarData,
  });
  if (revision !== null) {
    weaknessCache = {
      revision,
      allQuestions: state.allQuestions,
      similarData,
      result,
    };
  }
  return result;
}

function scheduleWeaknessPreload() {
  if (readerFrame || weaknessPreloadScheduled) return;
  const hasHistory = typeof learningRecord.getAnsweredQuestionIds === "function"
    ? learningRecord.getAnsweredQuestionIds().length > 0
    : learningRecord.getEverWrongQuestionIds().length > 0;
  if (!hasHistory) return;
  weaknessPreloadScheduled = true;
  const run = () => {
    void loadSimilarQuestions()
      .then((similarData) => {
        const result = getCachedWeaknessResult(similarData);
        if (result) {
          preSessionWeaknessWeights = result.weights;
        }
        if (!startView.hidden) {
          updateStartControls();
        }
      })
      .catch(() => {
        weaknessPreloadScheduled = false;
      });
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 3000 });
  } else {
    window.setTimeout(run, 1500);
  }
}

function getWeaknessQuestionPool(pool, similarData) {
  const result = getCachedWeaknessResult(similarData);
  const weights = result?.weights || new Map();
  return pool.filter((question) => (weights.get(String(question.id)) || 0) > 0);
}

function getActiveQuestionPool(pool = getQuestionPool()) {
  if (isAccuracyFilterActive(getAccuracyRange()) && state.questionAttemptStatsStatus !== "success") {
    return null;
  }
  if (getQuestionModeValue() !== "weakness") return pool;
  const similarData = similarQuestionsLoader.getCachedData();
  return similarData ? getWeaknessQuestionPool(pool, similarData) : null;
}

function updateQuestionPoolCount(pool) {
  const needsAccuracyStats = isAccuracyFilterActive(getAccuracyRange())
    && state.questionAttemptStatsStatus !== "success";
  if (needsAccuracyStats) {
    const hasError = state.questionAttemptStatsStatus === "unavailable";
    questionCount.textContent = hasError ? "-" : "";
    questionCount.classList.toggle("metric-loading", !hasError);
    if (state.questionAttemptStatsStatus === "not_started") {
      void loadQuestionAttemptCounts();
    }
    return null;
  }
  const activePool = getActiveQuestionPool(pool);
  if (activePool !== null) {
    questionCount.textContent = `${activePool.length}問`;
    return activePool.length;
  }
  questionCount.textContent = state.weaknessCountError ? "-" : "";
  questionCount.classList.toggle("metric-loading", !state.weaknessCountError);
  if (state.weaknessCountLoading || state.weaknessCountError) return null;
  state.weaknessCountLoading = true;
  void loadSimilarQuestions()
    .catch((error) => {
      state.weaknessCountError = true;
      console.warn("苦手重点の対象数を取得できませんでした。", error);
    })
    .finally(() => {
      state.weaknessCountLoading = false;
      updateStartControls();
    });
  return null;
}

function getQuestionModeValue() {
  return questionMode.querySelector("input[name='questionMode']:checked")?.value || "standard";
}

function updateQuestionModeAvailability() {
  const input = questionMode.querySelector("input[value='weakness']");
  const note = document.querySelector("#weaknessModeNote");
  const everWrongIds = learningRecord.getEverWrongQuestionIds();
  const hasEnoughEverWrong = isWeaknessUnlocked(everWrongIds);
  const similarData = hasEnoughEverWrong ? similarQuestionsLoader.getCachedData() : null;
  const evaluationReady = !hasEnoughEverWrong || Boolean(similarData && state.allQuestions.length);
  const weaknessWeights = hasEnoughEverWrong && similarData && state.allQuestions.length
    ? (getCachedWeaknessResult(similarData)?.weights ?? new Map())
    : null;
  const unlocked = hasEnoughEverWrong
    && evaluationReady
    && isWeaknessUnlocked(weaknessWeights, everWrongIds);
  input.disabled = !unlocked;
  note.hidden = unlocked;
  weaknessModeLabel.textContent = unlocked
    ? "苦手重点" : "🔒 苦手重点";
  if (evaluationReady && !unlocked && getQuestionModeValue() === "weakness") {
    setCheckedRadioValue(questionMode, "questionMode", "standard");
    saveQuizPreferences();
  }
}

function updateFieldSelectionButton() {
  const hasSelectedField = fieldFilters.querySelector("input[type='checkbox']:checked") !== null;
  clearFiltersButton.textContent = hasSelectedField ? "全解除" : "全選択";
}

function resetCumulativeResults() {
  state.cumulativeTotal = 0;
  state.cumulativeCorrect = 0;
  state.cumulativeQuestionIds = [];
}

function changeSetSize(delta) {
  const poolLength = getActiveQuestionPool()?.length || 0;
  if (!poolLength) return;
  const max = getSetSizeMax(poolLength);
  state.setSize = Math.min(Math.max(state.setSize + delta, MIN_SET_SIZE), max);
  updateStartControls();
  saveQuizPreferences();
}

function updateSetSizeControls(poolLength) {
  if (poolLength === null) {
    setSizeValue.textContent = "―";
    decreaseSetSizeButton.disabled = true;
    increaseSetSizeButton.disabled = true;
    return;
  }
  const max = getSetSizeMax(poolLength);
  state.setSize = poolLength > 0
    ? Math.min(Math.max(state.setSize || DEFAULT_SET_SIZE, MIN_SET_SIZE), max)
    : 0;
  setSizeValue.textContent = `${state.setSize}問`;
  decreaseSetSizeButton.disabled = poolLength === 0 || state.setSize <= MIN_SET_SIZE;
  increaseSetSizeButton.disabled = poolLength === 0 || state.setSize >= max;
}

function getSetSizeMax(poolLength) {
  return poolLength > 0 ? Math.max(MIN_SET_SIZE, Math.min(MAX_SET_SIZE, poolLength)) : MAX_SET_SIZE;
}

function getQuestionPool() {
  const selectedFields = getSelectedFields();
  if (!selectedFields.length) {
    return [];
  }
  return state.allQuestions.filter((question) => {
    if (!matchesCalcMode(question)) {
      return false;
    }
    if (!matchesAnswerMode(question)) {
      return false;
    }
    if (!matchesAccuracyRange(question)) {
      return false;
    }
    if (selectedFields.length === FIELD_DEFINITIONS.length) {
      return true;
    }
    return selectedFields.some((definition) => questionMatchesField(question, definition));
  });
}

function getSelectedFields() {
  const selectedIds = new Set(
    Array.from(fieldFilters.querySelectorAll("input[type='checkbox']:checked")).map((input) => input.value),
  );
  return FIELD_DEFINITIONS.filter((definition) => selectedIds.has(definition.id));
}

function getCalcModeValue() {
  return calcMode.querySelector("input[name='calcMode']:checked")?.value || "all";
}

function matchesCalcMode(question) {
  const mode = getCalcModeValue();
  if (mode === "only") {
    return question.difficulty === "calculation_basic";
  }
  if (mode === "without") {
    return question.difficulty !== "calculation_basic";
  }
  return true;
}

function getAccuracyRange() {
  return normalizeAccuracyRange(state.accuracyMin, state.accuracyMax);
}

function matchesAccuracyRange(question) {
  const range = getAccuracyRange();
  if (!isAccuracyFilterActive(range)) {
    return true;
  }
  if (state.questionAttemptStatsStatus !== "success") {
    return false;
  }
  return matchesAccuracyStats(state.questionStats.get(String(question.id)), range);
}

function syncAccuracyRangeUI() {
  const { min, max } = getAccuracyRange();
  state.accuracyMin = min;
  state.accuracyMax = max;
  if (accuracyMinInput) {
    accuracyMinInput.value = String(min);
    accuracyMinInput.style.zIndex = min === max && min > 50 ? "4" : "2";
  }
  if (accuracyMaxInput) {
    accuracyMaxInput.value = String(max);
    accuracyMaxInput.style.zIndex = min === max && min > 50 ? "2" : "3";
  }
  if (accuracyRangeControl) {
    accuracyRangeControl.style.setProperty("--min-ratio", String(min / ACCURACY_MAX));
    accuracyRangeControl.style.setProperty("--max-ratio", String(max / ACCURACY_MAX));
  }
  if (accuracyHistogramClipRect) {
    accuracyHistogramClipRect.setAttribute("x", String(min));
    accuracyHistogramClipRect.setAttribute("width", String(Math.max(0, max - min)));
  }
  if (accuracyMinLabel) {
    accuracyMinLabel.textContent = `${min}%`;
  }
  if (accuracyMaxLabel) {
    accuracyMaxLabel.textContent = `${max}%`;
  }
  updateAccuracyBubblePositions();
}

function updateAccuracyBubblePositions() {
  if (!accuracyRangeTrackWrap || !accuracyMinLabel || !accuracyMaxLabel) {
    return;
  }
  const trackWidth = accuracyRangeTrackWrap.clientWidth;
  if (!trackWidth) {
    return;
  }
  const { min, max } = getAccuracyRange();
  const { minLeft, maxLeft } = computeAccuracyBubblePositions({
    min,
    max,
    trackWidth,
    thumbSize: 22,
    minLabelWidth: accuracyMinLabel.offsetWidth || 34,
    maxLabelWidth: accuracyMaxLabel.offsetWidth || 42,
    gap: 6,
  });
  accuracyMinLabel.style.left = `${minLeft}px`;
  accuracyMaxLabel.style.left = `${maxLeft}px`;
}

function getAccuracyHistogramPool() {
  if (state.questionDataStatus !== "ready" || state.questionAttemptStatsStatus !== "success") {
    return null;
  }
  const selectedFields = getSelectedFields();
  const basePool = selectedFields.length
    ? state.allQuestions.filter((question) => {
      if (!matchesCalcMode(question)) {
        return false;
      }
      if (!matchesAnswerMode(question)) {
        return false;
      }
      if (selectedFields.length === FIELD_DEFINITIONS.length) {
        return true;
      }
      return selectedFields.some((definition) => questionMatchesField(question, definition));
    })
    : [];
  if (getQuestionModeValue() !== "weakness") {
    return basePool;
  }
  const similarData = similarQuestionsLoader.getCachedData();
  return similarData ? getWeaknessQuestionPool(basePool, similarData) : null;
}

function updateAccuracyHistogram() {
  if (!accuracyHistogram) {
    return;
  }
  const pool = getAccuracyHistogramPool();
  if (pool === null) {
    accuracyHistogram.hidden = true;
    return;
  }
  const rates = pool.map((question) => getEffectiveQuestionAccuracy(state.questionStats.get(String(question.id))));
  const { hasData, linePath, areaPath } = buildAccuracyHistogramPaths(rates, { height: 48, topPadding: 4 });
  const nextLine = hasData ? linePath : "";
  const nextArea = hasData ? areaPath : "";
  accuracyHistogramAreaMuted?.setAttribute("d", nextArea);
  accuracyHistogramLineMuted?.setAttribute("d", nextLine);
  accuracyHistogramAreaActive?.setAttribute("d", nextArea);
  accuracyHistogramLineActive?.setAttribute("d", nextLine);
  accuracyHistogram.hidden = false;
}

function updateAccuracyRangeShare(activeCount) {
  if (!accuracyRangeShare) {
    return;
  }
  if (activeCount === null) {
    accuracyRangeShare.textContent = "";
    return;
  }
  let baseCount = activeCount;
  if (state.questionAttemptStatsStatus === "success") {
    const basePool = getAccuracyHistogramPool();
    if (basePool !== null) {
      baseCount = basePool.length;
    }
  }
  accuracyRangeShare.textContent = formatAccuracyRangeShare(activeCount, baseCount);
}

function questionMatchesField(question, definition) {
  return getQuestionFieldIds(question).has(definition.id);
}

function getQuestionFieldIds(question) {
  if (question.__fieldIds) {
    return question.__fieldIds;
  }

  const fieldIds = Array.isArray(question.field_ids)
    ? question.field_ids.filter((fieldId) => FIELD_ID_SET.has(fieldId))
    : [];
  question.__fieldIds = new Set(fieldIds);
  return question.__fieldIds;
}

function pickRandomSet(questions, count) {
  return shuffleArray(questions).slice(0, count);
}

function prepareSessionQuestion(question, preferredChoiceOrder = null) {
  const answerChoiceId = getAnswerChoiceId(question);
  const preparedChoices = question.choices.map((choice) => {
    const choiceId = getChoiceId(question, choice);
    return {
      ...choice,
      choice_id: choiceId,
      is_correct: isChoiceCorrect(choiceId, answerChoiceId),
    };
  });
  const choiceById = new Map(preparedChoices.map((choice) => [choice.choice_id, choice]));
  const normalizedOrder = Array.isArray(preferredChoiceOrder)
    ? preferredChoiceOrder.map(String)
    : [];
  const usesPreferredOrder = normalizedOrder.length === preparedChoices.length
    && new Set(normalizedOrder).size === preparedChoices.length
    && normalizedOrder.every((choiceId) => choiceById.has(choiceId));
  const orderedChoices = usesPreferredOrder
    ? normalizedOrder.map((choiceId) => choiceById.get(choiceId))
    : shuffleArray(preparedChoices);
  const shuffledChoices = orderedChoices.map((choice, index) => ({
    ...choice,
    displayLabel: String(index),
  }));

  return {
    ...question,
    answer_choice_id: answerChoiceId,
    choices: shuffledChoices,
  };
}

function currentQuestion() {
  return state.sessionQuestions[state.currentIndex];
}

function currentResponse() {
  return state.responses[state.currentIndex];
}

function renderQuestion() {
  const question = currentQuestion();
  const total = state.sessionQuestions.length;
  const isRecordListQuestion = state.recordPracticeMode || state.recordReviewMode;

  state.selectedChoiceId = null;
  resultPanel.hidden = true;
  nextButton.hidden = true;
  continueButton.hidden = true;
  nextButton.disabled = false;
  interruptButton.hidden = isRecordListQuestion;
  interruptButton.textContent = isReturnChallengeSession() ? "元のページに戻る" : "挑戦を中断する";
  resetSimilarButtonState(similarQuestionButton);
  similarQuestionButton.hidden = true;
  nextButton.textContent = isRecordListQuestion
    ? "一覧に戻る"
    : state.currentIndex >= total - 1
      ? TEXT.summary
      : TEXT.next;

  if (!question) {
    chatgptQuestionButton.textContent = "ChatGPTのヒント";
    chatgptQuestionButton.disabled = true;
    renderEmptyState();
    return;
  }

  questionContent.renderQuestion(question);
  updateChatGPTQuestionButton(question, state.recordReviewMode || currentResponse()?.selectedChoiceId !== null);
  similarQuestionButton.hidden = !state.recordReviewMode;
  updateQuestionCheckButton(question.id);
  updateProgressView();
  if (state.recordPracticeMode) {
    nextButton.hidden = false;
  }
  if (state.recordReviewMode) {
    renderRecordReview(question);
  }
}

function renderRecordReview(question) {
  const correctChoice = getCorrectChoice(question);
  questionContent.showResult(question, null, correctChoice, { review: true });
  updateChatGPTQuestionButton(question, true);
  nextButton.hidden = false;
  progressFill.style.width = "100%";
}

function renderEmptyState() {
  questionContent.renderQuestion(null, [TEXT.empty]);
  progressText.textContent = "0/0";
  progressFill.style.width = "0%";
}

function selectChoice(choiceId) {
  const question = currentQuestion();
  const response = currentResponse();
  if (!question || !response || response.selectedChoiceId !== null) {
    return;
  }
  state.selectedChoiceId = choiceId;
  grade(question);
}

function grade(question) {
  const response = currentResponse();
  const correctChoice = getCorrectChoice(question);
  const selectedChoice = findChoice(question, state.selectedChoiceId);
  const isCorrect = Boolean(correctChoice && selectedChoice?.choice_id === correctChoice.choice_id);
  response.selectedChoiceId = state.selectedChoiceId;
  response.isCorrect = isCorrect;
  trackAnalyticsEvent("quiz_answer", getQuizAnalyticsParameters(question));
  learningRecord.recordAnswer(question.id, isCorrect);
  if (selectedChoice?.choice_id) {
    learningRecord.setLastChoice?.(question.id, selectedChoice.choice_id);
  }
  updateSaveWarning();
  incrementLocalQuestionAttemptCount(question.id, isCorrect);
  recordSessionChoiceStats(question, selectedChoice, isCorrect);

  renderAnsweredQuestion(question, response);
  if (isReaderSession() && state.currentIndex === state.sessionQuestions.length - 1) {
    continueButton.hidden = false;
    // The reader can scroll past the results. Use the same idempotent submission as the summary.
    recordCumulativeResults();
    void submitResponseSubmission(createResponseSubmission());
  }
}

function isReaderSession() {
  return readerFrame && (state.sessionMode === "reader" || state.sessionMode === "challenge");
}

function continueReading() {
  readerFrame.dispatchEvent(new Event("atlas:continue"));
}

function renderAnsweredQuestion(question, response) {
  const correctChoice = getCorrectChoice(question);
  const selectedChoice = findChoice(question, response?.selectedChoiceId);
  state.selectedChoiceId = response?.selectedChoiceId ?? null;

  questionContent.showResult(question, selectedChoice, correctChoice);
  updateChatGPTQuestionButton(question, true);
  similarQuestionButton.hidden = !state.recordPracticeMode;

  nextButton.hidden = false;
  updateProgressView();
}

async function showSummary() {
  nextButton.disabled = true;
  statusBar.hidden = true;
  questionView.hidden = true;
  summaryView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  setStatus.textContent = TEXT.result;
  recordCumulativeResults();
  renderSummary();
  scrollToTop();
  const submission = createResponseSubmission();
  if (submission) {
    void submitResponseSubmission(submission);
  }
}

function updateChatGPTQuestionButton(question, isAnswered) {
  const answered = Boolean(isAnswered);
  chatgptQuestionButton.disabled = false;
  chatgptQuestionButton.textContent = answered ? "ChatGPTの解説" : "ChatGPTのヒント";
}

function openCurrentQuestionInChatGPT() {
  const question = currentQuestion();
  if (!question) {
    return;
  }
  const helpType = state.recordReviewMode || currentResponse()?.selectedChoiceId !== null
    ? "explanation"
    : "hint";
  trackAnalyticsEvent("ai_help_click", {
    help_type: helpType,
    surface: "question",
    learning_context: getLearningContext(),
    question_field: getQuestionField(question),
  });
  openExternalWindow(buildChatGPTQuestionUrl(question, helpType));
}

function buildChatGPTQuestionUrl(question, promptType = "explanation") {
  const choiceLines = question.choices
    .map((choice, index) => `${index}．${choice.text}`)
    .join("\n");
  const instruction = promptType === "hint"
    ? "次の問題を解くヒントだけをください。問題を解くために注目すべき条件、使う知識、考える順序を、段階的に説明してください。それを聞いて答えを自分で考えます。答えそのものは教えないでください。"
    : "次の問題を解説してください。";
  const prompt = `${instruction}\n\n${question.stem}\n\n${choiceLines}`;
  return `${CHATGPT_URL}?q=${encodeURIComponent(prompt)}`;
}

function getAnswerModeValue() {
  return answerMode.querySelector("input[name='answerMode']:checked")?.value || "all";
}

function matchesAnswerMode(question) {
  const record = learningRecord.getQuestion(question.id);
  const mode = getAnswerModeValue();
  if (mode === "unanswered" && record.attempts > 0) {
    return false;
  }
  if (mode === "wrong" && record.lastCorrect !== false) {
    return false;
  }
  if (mode === "exclude_mastered" && learningRecord.hasThreeCorrectInARow(question.id)) {
    return false;
  }
  return true;
}

function recordCumulativeResults() {
  if (state.sessionSummaryRecorded) {
    return;
  }
  const answeredEntries = state.sessionQuestions
    .map((question, index) => ({ question, response: state.responses[index] }))
    .filter(({ response }) => response && response.selectedChoiceId !== null);
  state.cumulativeTotal += answeredEntries.length;
  state.cumulativeCorrect += answeredEntries.filter(({ response }) => response.isCorrect).length;
  state.cumulativeQuestionIds.push(
    ...answeredEntries.map(({ question }) => String(question.id)),
  );
  state.sessionSummaryRecorded = true;
}

function updateSummaryActionVisibility() {
  const isChallengeSession = state.sessionMode === "challenge";
  const isSimilarSession = state.sessionMode === "similar";
  retryButton.hidden = isChallengeSession;
  const retryLabel = isSimilarSession ? "元のページに戻る" : "別の問題で挑戦する";
  retryButton.textContent = retryLabel;
  if (typeof summaryMiddleActions !== "undefined") {
    summaryMiddleActions.hidden = false;
  }
  if (typeof summaryMiddleRetryButton !== "undefined") {
    summaryMiddleRetryButton.hidden = isChallengeSession;
    summaryMiddleRetryButton.textContent = retryLabel;
  }
  if (typeof summaryMiddleFinishButton !== "undefined") {
    summaryMiddleFinishButton.hidden = false;
  }
}

function bindQuestionDataLifecycle() {
  window.addEventListener("atlas:catalog-updated", event => {
    if (state.questionDataStatus === "ready") void refreshQuestionData(event.detail);
  });
  window.addEventListener("pageshow", (event) => {
    const isRestoredPage = event.persisted || hasSeenPageShow;
    hasSeenPageShow = true;
    if (isRestoredPage) {
      void refreshQuestionData();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refreshQuestionData();
  });
}

function isQuestionDataRefreshSafe() {
  return state.questionDataStatus === "ready"
    && questionView.hidden
    && summaryView.hidden
    && !state.challengeRequested
    && !state.recordPracticeMode
    && !state.recordReviewMode;
}

function refreshQuestionData(updated) {
  const age = Date.now() - lastQuestionDataRefreshAt;
  if (!updated && age >= 0 && age < QUESTION_DATA_REFRESH_INTERVAL_MS) {
    if (!startView.hidden && isQuestionDataRefreshSafe() && state.questionAttemptStatsStatus === "success") {
      void loadQuestionAttemptCounts();
    }
    return Promise.resolve(state.allQuestions);
  }
  if (!isQuestionDataRefreshSafe()) {
    questionDataRefreshPending = state.questionDataStatus === "ready";
    return Promise.resolve(null);
  }
  if (questionDataRefreshPromise) {
    return questionDataRefreshPromise;
  }

  questionDataRefreshPending = false;
  const loader = window.StudyAtlasQuestionData;
  const fresh = updated || (loader.checkedAt > lastQuestionDataRefreshAt && loader.load());
  questionDataRefreshPromise = Promise.resolve(fresh || loader.refresh())
    .then((questions) => {
      state.allQuestions = questions;
      lastQuestionDataRefreshAt = window.StudyAtlasQuestionData.checkedAt || Date.now();
      state.questionAttemptStatsStatus = "not_started";
      state.recordChoiceStats = {};
      if (!startView.hidden) {
        void loadQuestionAttemptCounts();
        updateStartControls();
      }
      if (!recordView.hidden) renderLearningRecord();
      if (!wrongView.hidden) void loadRecordChoiceStats(renderWrongQuestions());
      if (!checkedView.hidden) renderCheckedQuestions();
      if (!solvedView.hidden) void loadRecordChoiceStats(renderSolvedQuestions());
      return questions;
    })
    .catch((error) => {
      console.warn("問題データを更新できなかったため、現在のデータを使用します。", error);
      return state.allQuestions;
    })
    .finally(() => {
      questionDataRefreshPromise = null;
    });
  return questionDataRefreshPromise;
}

function renderSummary({ forceRecommendationReselect = false } = {}) {
  updateSummaryActionVisibility();
  updateFinishButtonLabel();
  const note = document.querySelector("#readerRetryNote");
  note.hidden = state.sessionMode !== "reader" || Number(readerFrame.dataset.readerPoolSize) > state.sessionQuestions.length;
  const correct = state.cumulativeCorrect;
  const total = state.cumulativeTotal;
  const rate = total ? Math.round((correct / total) * 100) : 0;

  summaryTitle.textContent = `${total}問中 ${correct}問正解`;
  summaryRate.textContent = `${rate}%`;
  renderSummaryLifetime();
  renderSummaryRecommendation({ forceReselect: forceRecommendationReselect });

  summaryList.replaceChildren(
    ...state.sessionQuestions.map((question, index) => {
      const response = state.responses[index];
      const selectedChoice = findChoice(question, response.selectedChoiceId);
      const correctChoice = getCorrectChoice(question);
      const item = document.createElement("article");
      item.className = "summary-item";
      item.innerHTML = `
        <div class="summary-item-head">
          <span class="summary-number">${index + 1}</span>
          <span class="summary-status ${response.isCorrect ? "right" : "wrong"}">
            ${response.isCorrect ? TEXT.correct : TEXT.incorrect}
          </span>
          <div class="summary-action-grid">
            ${renderChatGPTExplanationAction()}
            ${renderQuestionCheckButton(question.id)}
            ${renderSummarySimilarAction(question.id)}
            ${renderOutOfScopeReportAction(question)}
          </div>
        </div>
        <div class="summary-body">
          <p class="summary-stem">${escapeHtml(question.stem)}</p>
          ${renderChoiceStats(question, selectedChoice, correctChoice)}
          ${renderSummaryExplanation(question, selectedChoice, correctChoice)}
          ${renderSummarySourceNote(question)}
        </div>
      `;
      item.querySelector("[data-check-question]")?.addEventListener("click", () => {
        toggleQuestionCheck(question.id, "summary");
      });
      item.querySelector("[data-summary-chatgpt]")?.addEventListener("click", () => {
        trackAnalyticsEvent("ai_help_click", {
          help_type: "explanation",
          surface: "summary",
          learning_context: getLearningContext(),
          question_field: getQuestionField(question),
        });
        openExternalWindow(buildChatGPTQuestionUrl(question, "explanation"));
      });
      item.querySelector("[data-summary-similar]")?.addEventListener("click", (event) => {
        void handleSimilarChallengeButtonClick(event.currentTarget, {
          sourceType: SIMILAR_SOURCE_TYPES.RESULT_LIST,
          sourceScreen: SIMILAR_SOURCE_SCREENS[SIMILAR_SOURCE_TYPES.RESULT_LIST],
          sourceQuestionId: String(question.id),
        });
      });
      if (state.apiAvailable) {
        for (const button of item.querySelectorAll(".scope-report-button")) {
          button.addEventListener("click", () => toggleOutOfScopeReport(button.dataset.id));
        }
        refreshOutOfScopeReportButton(item, question.id);
      }
      return item;
    }),
  );
}

function updateFinishButtonLabel() {
  const label = isReaderSession()
    ? readerFrame.dataset.readerAppFrame
    : isTagChallengeSession() ? "元のページに戻る" : TEXT.finish;
  finishButton.textContent = label;
  if (typeof summaryMiddleFinishButton !== "undefined") {
    summaryMiddleFinishButton.textContent = label;
  }
}

function setSummaryActionsDisabled(disabled) {
  for (const button of [...summaryRetryButtons, ...summaryFinishButtons]) {
    button.disabled = disabled;
  }
}

function renderSummaryExplanation(question, selectedChoice, correctChoice) {
  const answer = shouldShowChoiceReasonList(question)
    ? ""
    : `<p>${TEXT.answer}: ${escapeHtml(formatChoice(correctChoice))}</p>`;
  return `
    <section class="result-panel summary-result-panel">
      ${answer}
      <p class="explanation">${escapeHtml(buildExplanation(question, selectedChoice, correctChoice))}</p>
      ${renderSummaryRelatedTerms(question)}
    </section>
  `;
}

function renderSummaryRelatedTerms(question) {
  const links = (question.tags || []).flatMap((tag) => {
    const guide = state.termGuides[tag];
    return guide?.url
      ? [`<a href="${escapeHtml(guide.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(tag)}</a>`]
      : [];
  });
  return links.length
    ? `<p class="summary-related-terms"><strong>関連する用語</strong>：${links.join("、")}</p>`
    : "";
}

function renderOutOfScopeReportAction(question, { available = state.apiAvailable } = {}) {
  if (!available) {
    return "";
  }
  return `
    <div class="scope-report-action">
      <button class="scope-report-button" type="button" data-id="${escapeHtml(question.id)}">${TEXT.outOfScopeReport}</button>
    </div>
  `;
}

function renderSummarySourceNote(question) {
  const sourceText = formatSourceNote(question);
  if (!sourceText) {
    return "";
  }
  return `<p class="summary-source">出典：${escapeHtml(sourceText)}</p>`;
}

function renderChatGPTExplanationAction() {
  return `
    <button class="summary-chatgpt-link" type="button" data-summary-chatgpt>ChatGPTの解説</button>
  `;
}

function renderSummarySimilarAction(questionId) {
  return `
    <button class="summary-chatgpt-link summary-similar-button similar-action-button" type="button"
      data-summary-similar data-question-id="${escapeHtml(questionId)}">${SIMILAR_BUTTON_LABEL}</button>
  `;
}

function loadSimilarQuestions() {
  return similarQuestionsLoader.load();
}

function getCurrentDetailSimilarSource() {
  if (state.recordPracticeMode && currentResponse()?.selectedChoiceId !== null) {
    return {
      sourceType: SIMILAR_SOURCE_TYPES.INCORRECT_QUESTION_ANSWER,
      sourceScreen: SIMILAR_SOURCE_SCREENS[SIMILAR_SOURCE_TYPES.INCORRECT_QUESTION_ANSWER],
    };
  }
  if (!state.recordReviewMode) {
    return null;
  }
  const sourceType = state.recordListReturnView === "checked"
    ? SIMILAR_SOURCE_TYPES.SAVED_QUESTION_DETAIL
    : SIMILAR_SOURCE_TYPES.HISTORY_QUESTION_DETAIL;
  return {
    sourceType,
    sourceScreen: SIMILAR_SOURCE_SCREENS[sourceType],
  };
}

async function handleSimilarChallengeButtonClick(button, {
  sourceType,
  sourceScreen,
  sourceQuestionId,
}) {
  const questionId = String(sourceQuestionId || "").trim();
  if (
    !(button instanceof HTMLButtonElement)
    || !questionId
    || !SIMILAR_SOURCE_SCREENS[sourceType]
    || sourceScreen !== SIMILAR_SOURCE_SCREENS[sourceType]
    || state.similarChallengeStarting
    || button.disabled
  ) {
    return;
  }

  state.similarChallengeStarting = true;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.textContent = SIMILAR_LOADING_LABEL;
  trackAnalyticsEvent("similar_button_click", {
    source_screen: sourceScreen,
    source_question_id: questionId,
  });

  let started = false;
  let pendingReturnUrl = "";
  try {
    let similarData;
    try {
      if (window.StudyAtlasQuestionData.isPartial()) {
        const sessionId = state.sessionId;
        [similarData] = await Promise.all([
          loadSimilarQuestions(),
          window.StudyAtlasQuestionData.loadCatalog().then(questions => { state.allQuestions = questions; }),
        ]);
        if (sessionId !== state.sessionId || summaryView.hidden) return;
      } else {
        similarData = await loadSimilarQuestions();
      }
    } catch (error) {
      console.error(
        "similar_questions_compact.json の読み込みに失敗しました",
        error,
      );
      showSimilarMessage(
        "類題データを読み込めませんでした。\n通信状況を確認して、もう一度お試しください。",
      );
      return;
    }

    const candidates = buildSimilarCandidates({
      sourceQuestionId: questionId,
      similarEntry: similarData[questionId],
      validQuestionIds: state.allQuestions.map((question) => String(question.id)),
    });
    const selectedQuestionIds = selectSimilarQuestionIds({
      candidates,
      count: SIMILAR_QUESTION_COUNT,
    });
    if (!selectedQuestionIds.length) {
      showSimilarMessage("類題が設定されていません");
      return;
    }

    const returnContext = createSimilarReturnContext({
      sourceType,
      sourceQuestionId: questionId,
      returnUrl: window.location.href,
      scrollY: window.scrollY,
      viewState: captureSimilarSourceViewState(sourceType),
    });
    pendingReturnUrl = returnContext.returnUrl;
    clearSimilarReturnContext();
    state.similarReturnContext = returnContext;
    if (writeSimilarReturnContext(returnContext)) {
      state.similarReturnContext = readSimilarReturnContext() || returnContext;
    }

    const selectedQuestions = resolveChallengeQuestions(selectedQuestionIds);
    if (selectedQuestions.length !== selectedQuestionIds.length) {
      throw new Error("選定した類題を問題データから取得できませんでした。");
    }
    resetCumulativeResults();
    started = beginSession(selectedQuestions, { sessionMode: SIMILAR_SESSION_MODE });
    if (!started) {
      throw new Error("類題出題を開始できませんでした。");
    }
    updateSimilarChallengeUrl(selectedQuestionIds, { push: true });
  } catch (error) {
    console.error("類題出題を開始できませんでした。", error);
    clearSimilarChallengeState();
    const safeReturnUrl = getSafeSimilarReturnUrl(pendingReturnUrl, window.location);
    if (safeReturnUrl) {
      window.history.replaceState(window.history.state, "", safeReturnUrl);
    } else {
      resetChallengeUrl();
    }
    showSimilarMessage("類題を開始できませんでした。\nもう一度お試しください。");
  } finally {
    state.similarChallengeStarting = false;
    if (!started) {
      resetSimilarButtonState(button);
    }
  }
}

function resetSimilarButtonState(button) {
  if (!button) {
    return;
  }
  button.disabled = false;
  button.setAttribute("aria-busy", "false");
  button.textContent = SIMILAR_BUTTON_LABEL;
}

function showSimilarMessage(message) {
  similarMessageText.textContent = message;
  if (typeof similarMessageDialog.showModal === "function") {
    if (similarMessageDialog.open) {
      similarMessageDialog.close();
    }
    similarMessageDialog.showModal();
    return;
  }
  window.alert(message);
}

function updateSimilarChallengeUrl(questionIds, { push = false } = {}) {
  const url = new URL(window.location.href);
  url.searchParams.delete("view");
  url.searchParams.set("challenge", questionIds.join(","));
  url.searchParams.set("source", SIMILAR_SESSION_MODE);
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  if (push) {
    appHistory.push({ view: "similar" }, { url: nextUrl });
    return;
  }
  window.history.replaceState(window.history.state, "", nextUrl);
}

function captureSimilarSourceViewState(sourceType) {
  if (sourceType === SIMILAR_SOURCE_TYPES.RESULT_LIST) {
    return {
      view: "summary",
      session: captureSerializableSessionState(),
    };
  }
  if (!wrongView.hidden || !solvedView.hidden) {
    return {
      view: "record-list",
      listView: !wrongView.hidden ? "wrong" : "solved",
      recordReturnView: state.recordReturnView,
      recordWrongPage: state.recordWrongPage,
      recordCheckedPage: state.recordCheckedPage,
      recordSolvedPage: state.recordSolvedPage,
      backgroundSession: state.recordReturnView === "summary"
        ? captureSerializableSessionState(state.recordListSnapshot || state)
        : null,
    };
  }
  const question = currentQuestion();
  const response = currentResponse();
  return {
    view: "record-detail",
    recordReturnView: state.recordReturnView,
    recordListReturnView: state.recordListReturnView,
    recordWrongPage: state.recordWrongPage,
    recordCheckedPage: state.recordCheckedPage,
    recordSolvedPage: state.recordSolvedPage,
    recordListScrollTop: state.recordListScrollTop,
    backgroundSession: state.recordReturnView === "summary"
      ? captureSerializableSessionState(state.recordListSnapshot || state)
      : null,
    detail: {
      questionId: String(question?.id || ""),
      choiceIds: Array.isArray(question?.choices)
        ? question.choices.map((choice) => String(choice.choice_id))
        : [],
      selectedChoiceId: response?.selectedChoiceId ?? null,
      isCorrect: response?.isCorrect ?? null,
      answered: response?.selectedChoiceId !== null,
    },
  };
}

function captureSerializableSessionState(source = state) {
  const read = (key) => (Object.prototype.hasOwnProperty.call(source, key) ? source[key] : state[key]);
  const sessionQuestions = Array.isArray(read("sessionQuestions")) ? read("sessionQuestions") : [];
  const responses = Array.isArray(read("responses")) ? read("responses") : [];
  return {
    questions: sessionQuestions.map((question) => ({
      questionId: String(question.id),
      choiceIds: Array.isArray(question.choices)
        ? question.choices.map((choice) => String(choice.choice_id))
        : [],
    })),
    responses: responses.map((response) => ({
      questionId: String(response?.questionId || ""),
      selectedChoiceId: response?.selectedChoiceId ?? null,
      isCorrect: response?.isCorrect ?? null,
    })),
    outOfScopeReports: cloneJsonValue(read("outOfScopeReports"), {}),
    pastChoiceStats: cloneJsonValue(read("pastChoiceStats"), {}),
    sessionChoiceStats: cloneJsonValue(read("sessionChoiceStats"), {}),
    currentIndex: Number(read("currentIndex")) || 0,
    selectedChoiceId: read("selectedChoiceId") ?? null,
    sessionSummaryRecorded: Boolean(read("sessionSummaryRecorded")),
    sessionMode: String(read("sessionMode") || "standard"),
    tagChallengeContext: cloneJsonValue(read("tagChallengeContext"), null),
    similarReturnContext: cloneJsonValue(read("similarReturnContext"), null),
    cumulativeTotal: Math.max(0, Number(read("cumulativeTotal")) || 0),
    cumulativeCorrect: Math.max(0, Number(read("cumulativeCorrect")) || 0),
    cumulativeQuestionIds: Array.from(read("cumulativeQuestionIds") || [], String),
  };
}

function cloneJsonValue(value, fallback) {
  try {
    return value === undefined ? fallback : JSON.parse(JSON.stringify(value));
  } catch {
    return fallback;
  }
}

function restoreSessionSnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.questions) || !snapshot.questions.length) {
    return false;
  }
  const questionById = new Map(
    state.allQuestions.map((question) => [String(question.id), question]),
  );
  const sessionQuestions = [];
  for (const savedQuestion of snapshot.questions) {
    const questionId = String(savedQuestion?.questionId || "").trim();
    const question = questionById.get(questionId);
    if (!question) {
      return false;
    }
    sessionQuestions.push(prepareSessionQuestion(question, savedQuestion.choiceIds));
  }
  const savedResponses = Array.isArray(snapshot.responses) ? snapshot.responses : [];
  const responses = sessionQuestions.map((question, index) => {
    const savedResponse = savedResponses[index];
    const selectedChoiceId = typeof savedResponse?.selectedChoiceId === "string"
      && findChoice(question, savedResponse.selectedChoiceId)
      ? savedResponse.selectedChoiceId
      : null;
    const correctChoice = getCorrectChoice(question);
    return {
      questionId: question.id,
      selectedChoiceId,
      isCorrect: selectedChoiceId === null
        ? null
        : selectedChoiceId === correctChoice?.choice_id,
    };
  });

  state.sessionId += 1;
  state.sessionQuestions = sessionQuestions;
  state.responses = responses;
  state.outOfScopeReports = cloneJsonValue(snapshot.outOfScopeReports, {});
  state.pastChoiceStats = cloneJsonValue(snapshot.pastChoiceStats, {});
  state.sessionChoiceStats = cloneJsonValue(snapshot.sessionChoiceStats, {});
  state.currentIndex = Math.min(
    Math.max(0, Number(snapshot.currentIndex) || 0),
    sessionQuestions.length - 1,
  );
  state.selectedChoiceId = responses[state.currentIndex]?.selectedChoiceId ?? null;
  state.pastStatsPromise = Promise.resolve();
  state.pastStatsLoading = false;
  state.pastStatsLoaded = Object.keys(state.pastChoiceStats).length > 0;
  state.apiAvailable = state.pastStatsLoaded;
  state.sessionSummaryRecorded = Boolean(snapshot.sessionSummaryRecorded);
  state.sessionMode = typeof snapshot.sessionMode === "string" ? snapshot.sessionMode : "standard";
  state.tagChallengeMode = state.sessionMode === TAG_CHALLENGE_MODE;
  state.tagChallengeContext = cloneJsonValue(snapshot.tagChallengeContext, null);
  state.similarChallengeMode = state.sessionMode === SIMILAR_SESSION_MODE;
  state.similarReturnContext = cloneJsonValue(snapshot.similarReturnContext, null);
  const cumulativeQuestionIds = Array.isArray(snapshot.cumulativeQuestionIds)
    ? snapshot.cumulativeQuestionIds.map(String).filter(Boolean)
    : [];
  state.cumulativeQuestionIds = cumulativeQuestionIds;
  state.cumulativeTotal = cumulativeQuestionIds.length;
  state.cumulativeCorrect = Math.min(
    Math.max(0, Number(snapshot.cumulativeCorrect) || 0),
    state.cumulativeTotal,
  );
  state.responseSubmission = null;
  state.outOfScopeSubmission = null;
  return true;
}

async function returnToSimilarSource({ fromSummary = false } = {}) {
  const storedReturnContext = readSimilarReturnContext();
  const inMemoryReturnContext = state.similarReturnContext;
  const inMemoryContextAge = Date.now() - Number(inMemoryReturnContext?.createdAt);
  const returnContext = storedReturnContext || (
    inMemoryReturnContext
    && Number.isFinite(inMemoryContextAge)
    && inMemoryContextAge >= 0
    && inMemoryContextAge < SIMILAR_RETURN_MAX_AGE_MS
      ? inMemoryReturnContext
      : null
  );
  if (!returnContext) {
    clearSimilarChallengeState();
    resetChallengeUrl();
    showStart();
    return false;
  }

  if (fromSummary || !summaryView.hidden) {
    completeSummaryExit();
  } else {
    const responseSubmission = createResponseSubmission();
    void submitResponseSubmission(responseSubmission);
    void commitOutOfScopeReports();
  }

  const returnUrl = getSafeSimilarReturnUrl(returnContext.returnUrl, window.location);
  let restored = false;
  try {
    if (returnUrl) {
      window.history.replaceState(window.history.state, "", returnUrl);
    }
    restored = restoreSimilarSourceContext(returnContext);
  } catch (error) {
    console.error("類題の遷移元画面を復元できませんでした。", error);
  }

  if (restored) {
    const parentContext = isSimilarChallengeSession() ? state.similarReturnContext : null;
    clearSimilarReturnContext();
    if (parentContext && writeSimilarReturnContext(parentContext)) {
      state.similarReturnContext = readSimilarReturnContext() || parentContext;
    } else if (!parentContext) {
      state.similarReturnContext = null;
    }
    restoreSimilarScrollPosition(returnContext.scrollY);
    return true;
  }

  clearSimilarChallengeState();
  showSafeSimilarReturnFallback(returnContext);
  return false;
}

function restoreSimilarSourceContext(returnContext) {
  if (returnContext.sourceType === SIMILAR_SOURCE_TYPES.RESULT_LIST) {
    if (!restoreSessionSnapshot(returnContext.viewState?.session)) {
      return false;
    }
    startView.hidden = true;
    statusBar.hidden = true;
    questionView.hidden = true;
    recordView.hidden = true;
    wrongView.hidden = true;
    checkedView.hidden = true;
    solvedView.hidden = true;
    summaryView.hidden = false;
    window.dispatchEvent(new Event("atlas:flush"));
    setStatus.textContent = TEXT.result;
    setSummaryActionsDisabled(false);
    renderSummary();
    return true;
  }
  if (returnContext.viewState?.view === "record-list") {
    return restoreRecordListFromSimilar(returnContext);
  }
  return restoreRecordDetailFromSimilar(returnContext);
}

function restoreRecordDetailFromSimilar(returnContext) {
  const viewState = returnContext.viewState;
  const detail = viewState?.detail;
  if (
    viewState?.view !== "record-detail"
    || String(detail?.questionId || "") !== returnContext.sourceQuestionId
  ) {
    return false;
  }

  const returnView = returnContext.sourceType === SIMILAR_SOURCE_TYPES.SAVED_QUESTION_DETAIL
    ? "checked"
    : returnContext.sourceType === SIMILAR_SOURCE_TYPES.HISTORY_QUESTION_DETAIL
      ? "solved"
      : "wrong";
  const mode = returnView === "wrong" ? "practice" : "review";
  const recordReturnView = viewState.recordReturnView === "summary" ? "summary" : "start";
  if (
    recordReturnView === "summary"
    && !restoreSessionSnapshot(viewState.backgroundSession)
  ) {
    return false;
  }
  if (recordReturnView !== "summary") {
    resetSessionState();
  }

  state.recordReturnView = recordReturnView;
  state.recordListReturnView = returnView;
  state.recordWrongPage = Math.max(0, Number(viewState.recordWrongPage) || 0);
  state.recordCheckedPage = Math.max(0, Number(viewState.recordCheckedPage) || 0);
  state.recordSolvedPage = Math.max(0, Number(viewState.recordSolvedPage) || 0);
  state.recordListSnapshot = null;
  startRecordListQuestion(returnContext.sourceQuestionId, returnView, mode, {
    preferredChoiceOrder: detail.choiceIds,
    recordHistory: false,
  });
  state.recordListScrollTop = Math.max(0, Number(viewState.recordListScrollTop) || 0);

  if (mode === "practice") {
    const response = currentResponse();
    const selectedChoiceId = typeof detail.selectedChoiceId === "string"
      && findChoice(currentQuestion(), detail.selectedChoiceId)
      ? detail.selectedChoiceId
      : null;
    if (!response || !detail.answered || selectedChoiceId === null) {
      return false;
    }
    response.selectedChoiceId = selectedChoiceId;
    response.isCorrect = selectedChoiceId === getCorrectChoice(currentQuestion())?.choice_id;
    renderAnsweredQuestion(currentQuestion(), response);
  }
  return String(currentQuestion()?.id || "") === returnContext.sourceQuestionId;
}

function restoreSimilarScrollPosition(scrollY) {
  const top = Math.max(0, Number(scrollY) || 0);
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top, behavior: "auto" });
    });
  });
}

function showSafeSimilarReturnFallback(returnContext) {
  state.sessionMode = "standard";
  state.similarChallengeMode = false;
  state.similarReturnContext = null;
  resetChallengeUrl();
  startView.hidden = true;
  statusBar.hidden = true;
  questionView.hidden = true;
  summaryView.hidden = true;
  recordView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  if (returnContext.sourceType === SIMILAR_SOURCE_TYPES.SAVED_QUESTION_DETAIL) {
    state.recordReturnView = "start";
    showCheckedQuestions();
  } else if (returnContext.sourceType === SIMILAR_SOURCE_TYPES.HISTORY_QUESTION_DETAIL) {
    state.recordReturnView = "start";
    showSolvedQuestions();
  } else if (returnContext.sourceType === SIMILAR_SOURCE_TYPES.INCORRECT_QUESTION_ANSWER) {
    state.recordReturnView = "start";
    showWrongQuestions();
  } else {
    showStart();
  }
}

async function leaveSimilarChallengeForRecord() {
  const responseSubmission = createResponseSubmission();
  void submitResponseSubmission(responseSubmission);
  void commitOutOfScopeReports();
  const finishLeave = () => {
    clearSimilarChallengeState();
    resetChallengeUrl();
    state.sessionMode = "standard";
    state.recordPracticeMode = false;
    state.recordReviewMode = false;
    statusBar.hidden = true;
    questionView.hidden = true;
    openLearningRecord("start", "menu");
  };
  if (appHistory.getCurrentDepth() > 0) {
    appHistory.goToDepth(0, finishLeave);
    return;
  }
  finishLeave();
}

function clearSimilarChallengeState() {
  clearSimilarReturnContext();
  state.similarReturnContext = null;
  state.similarChallengeMode = false;
  state.similarChallengeStarting = false;
}

function renderSummaryLifetime() {
  const summary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  summaryLifetimeText.textContent = `${summary.attempts}問中 ${summary.correct}問正解`;
  summaryLifetimeRate.textContent = `${summary.rate}%`;
}

function detachSummaryReader() {
  if (!summaryReader) return;
  const activeReader = summaryReader;
  summaryReader = null;
  summaryReaderLaunching = false;
  try {
    activeReader.dispose();
  } catch {
    // Ignore teardown failures during view switches.
  }
}

function hideSummaryRecommendation() {
  if (summaryRecommendation) {
    summaryRecommendation.hidden = true;
    summaryRecommendation.disabled = false;
  }
  if (summaryRecommendationLabel) summaryRecommendationLabel.textContent = "";
  if (summaryMiddleActions) summaryMiddleActions.classList.remove("has-recommendation");
}

function getSessionWrongQuestions() {
  return state.sessionQuestions.filter((question, index) => {
    const response = state.responses[index];
    return response && response.selectedChoiceId !== null && !response.isCorrect;
  });
}

function renderSummaryRecommendation({ forceReselect = false } = {}) {
  if (!summaryRecommendation || !summaryRecommendationLabel) return;
  if (readerFrame || isReaderSession() || state.cumulativeTotal <= 0) {
    state.summaryRecommendation = null;
    hideSummaryRecommendation();
    return;
  }

  const wrongQuestions = getSessionWrongQuestions();
  const hasTermGuides = Object.keys(state.termGuides || {}).length > 0;
  const isNewSession = state.summaryRecommendationSessionId !== state.sessionId;
  const shouldHydrateGuides = !isNewSession
    && !forceReselect
    && wrongQuestions.length > 0
    && !state.summaryRecommendationUsedTermGuides
    && hasTermGuides;

  if (!isNewSession && !forceReselect && !shouldHydrateGuides) {
    if (state.summaryRecommendation) {
      paintSummaryRecommendationCard(state.summaryRecommendation);
    } else {
      hideSummaryRecommendation();
    }
    return;
  }

  if (isNewSession) {
    state.summaryRecommendationSessionId = state.sessionId;
    state.summaryRecommendationExcludedKeys = new Set();
    state.summaryRecommendationImpressionRecorded = false;
  } else if (forceReselect) {
    state.summaryRecommendationImpressionRecorded = false;
  }

  const recState = loadRecommendationState();
  const learningSummary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const unansweredQuestions = state.allQuestions.filter(
    (question) => learningRecord.getQuestion(question.id).attempts === 0,
  );
  const unansweredCalcCount = unansweredQuestions.filter(
    (question) => question.difficulty === "calculation_basic",
  ).length;
  const unansweredHardCount = state.questionAttemptStatsStatus === "success"
    ? unansweredQuestions.filter(
      (question) => getEffectiveQuestionAccuracy(state.questionStats.get(String(question.id))) <= HARD_QUESTION_MAX_ACCURACY,
    ).length
    : 0;
  const hasWeaknessPoolUnanswered = preSessionWeaknessWeights
    ? unansweredQuestions.some((question) => (preSessionWeaknessWeights.get(String(question.id)) || 0) > 0)
    : null;
  const nextCandidate = selectSummaryRecommendation({
    wrongQuestions,
    sessionQuestions: state.sessionQuestions,
    termGuides: state.termGuides || {},
    learningSummary,
    wrongQuestionIds: learningSummary.wrongQuestionIds,
    everWrongQuestionIds: learningRecord.getEverWrongQuestionIds(),
    checkedQuestionIds: learningSummary.checkedQuestionIds,
    unansweredHardCount,
    unansweredCalcCount,
    hasWeaknessPoolUnanswered,
    weaknessTargetCount: preSessionWeaknessWeights ? preSessionWeaknessWeights.size : null,
    currentCalcMode: getCalcModeValue(),
    quickTryItemIdsByKey: quickTryItemIdsByKeyCache,
    excludeKeys: state.summaryRecommendationExcludedKeys,
    recState,
  });

  if (
    !quickTryItemIdsByKeyCache
    && learningSummary.correct >= 50
    && learningSummary.rate >= 70
  ) {
    void loadQuickTrySectionIndex();
  }

  state.summaryRecommendation = nextCandidate;
  state.summaryRecommendationUsedTermGuides = hasTermGuides;

  if (!nextCandidate) {
    hideSummaryRecommendation();
    return;
  }

  paintSummaryRecommendationCard(nextCandidate);

  if (!state.summaryRecommendationImpressionRecorded) {
    recordRecommendationImpression(undefined, recState, nextCandidate);
    trackAnalyticsEvent("recommendation_impression", {
      recommendation_type: nextCandidate.type,
      recommendation_route: nextCandidate.route,
      transition_mode: nextCandidate.transitionMode,
      recommendation_target: nextCandidate.target,
    });
    state.summaryRecommendationImpressionRecorded = true;
  }
}

let quickTryItemIdsByKeyCache = null;
let quickTrySectionIndexPromise = null;
function maybePreloadQuickTrySectionIndex() {
  if (readerFrame || quickTryItemIdsByKeyCache || quickTrySectionIndexPromise) return;
  if (!Array.isArray(state.allQuestions) || !state.allQuestions.length) return;
  try {
    const learningSummary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
    if (learningSummary.correct >= 40) {
      void loadQuickTrySectionIndex();
    }
  } catch {}
}

function loadQuickTrySectionIndex() {
  if (quickTryItemIdsByKeyCache) return Promise.resolve(quickTryItemIdsByKeyCache);
  if (!quickTrySectionIndexPromise) {
    quickTrySectionIndexPromise = fetch("/mock-exams/quick-try/index.json", {
      mode: "same-origin",
      priority: "low",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const map = data?.summary?.itemIdsByKey;
        if (map && typeof map === "object") {
          quickTryItemIdsByKeyCache = map;
        }
        return quickTryItemIdsByKeyCache;
      })
      .catch(() => {
        quickTrySectionIndexPromise = null;
        return null;
      });
  }
  return quickTrySectionIndexPromise;
}

function loadSummaryReaderModule() {
  if (!summaryReaderModulePromise) {
    summaryReaderModulePromise = import("../../assets/atlas-reader.js?v=2026123007").catch((error) => {
      summaryReaderModulePromise = null;
      throw error;
    });
  }
  return summaryReaderModulePromise;
}

function prefetchDocumentLink(href) {
  if (navigator.connection?.saveData || !href) return;
  let url;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return;
  }
  if (url.origin !== window.location.origin) return;
  const key = url.pathname + url.search;
  if (prefetchedRecommendationUrls.has(key)) return;
  prefetchedRecommendationUrls.add(key);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.href = url.origin + key;
  link.addEventListener("load", () => link.remove(), { once: true });
  link.addEventListener("error", () => {
    link.remove();
    prefetchedRecommendationUrls.delete(key);
  }, { once: true });
  document.head.append(link);
}

function prewarmSummaryRecommendation(candidate) {
  if (!candidate || navigator.connection?.saveData) return;
  if (candidate.transitionMode === "infinite_scroll" && candidate.url) {
    const targetUrl = new URL(candidate.url, window.location.origin).href;
    void loadSummaryReaderModule()
      .then((readerModule) => {
        readerModule?.prewarmAppSummaryReader?.({ kind: candidate.type, url: targetUrl });
      })
      .catch(() => {});
    return;
  }
  if (candidate.transitionMode === "same_tab" && candidate.url) {
    const path = new URL(candidate.url, window.location.origin).pathname;
    prefetchDocumentLink(path);
    if (candidate.type === "quick_try") {
      if (candidate.sectionId) {
        void import("../../assets/reader-lab.js?v=2026123007")
          .then(({ warmMockQuickTry }) => warmMockQuickTry({
            quickTry: {
              examType: "original",
              sectionIds: [candidate.sectionId],
              order: "section-random",
              answerStatus: "all",
            },
          }))
          .catch(() => {});
      }
      prefetchDocumentLink("/mock-exams/quick-try/index.json");
    }
  }
}

function paintSummaryRecommendationCard(candidate) {
  summaryRecommendationLabel.textContent = candidate.label;
  summaryRecommendation.disabled = false;
  summaryRecommendation.hidden = false;
  if (summaryMiddleActions) summaryMiddleActions.classList.add("has-recommendation");
  prewarmSummaryRecommendation(candidate);
}

function selectRecommendedQuestionSet(pool, count, { limitCalculation = true } = {}) {
  const targetCount = Math.min(Math.max(0, Math.floor(Number(count) || 0)), pool.length);
  if (!targetCount) {
    return [];
  }
  const statsReady = state.questionAttemptStatsStatus === "success";
  const allFieldIds = FIELD_DEFINITIONS.map((definition) => definition.id);
  const similarData = similarQuestionsLoader.getCachedData();
  const weaknessScores = similarData
    ? (getCachedWeaknessResult(similarData)?.propagatedWeights ?? null)
    : null;
  try {
    const selectedQuestions = selectWeightedQuestionSet({
      questions: pool,
      count: targetCount,
      selectedFieldIds: allFieldIds,
      fieldOrder: allFieldIds,
      attemptCounts: state.questionAttemptCounts,
      attemptStatsAvailable: statsReady,
      getAnsweredAt: (question) => learningRecord.getQuestion(question.id).answeredAt,
      getUserRecord: (question) => learningRecord.getQuestion(question.id),
      weaknessScores,
      similarData,
      limitCalculation,
      quantileExponent: 1,
      getAccuracy: statsReady
        ? (question) => getEffectiveQuestionAccuracyExact(state.questionStats.get(String(question.id)))
        : null,
      onWarning: (message) => console.warn(message),
    });
    if (selectedQuestions.length !== targetCount) {
      throw new Error(`Selected ${selectedQuestions.length} of ${targetCount} recommended questions`);
    }
    return selectedQuestions;
  } catch (error) {
    console.error("おすすめ問題の抽選に失敗したため、単純ランダム抽選へ戻します。", error);
    return pickRandomSet(pool, targetCount);
  }
}

function startRecommendedWrongSession() {
  detachSummaryReader();
  const learningSummary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const wrongIds = new Set(learningSummary.wrongQuestionIds.map(String));
  const wrongPool = state.allQuestions.filter((question) => wrongIds.has(String(question.id)));
  if (!wrongPool.length) {
    showStart();
    return;
  }
  const selectedQuestions = selectRecommendedQuestionSet(wrongPool, Math.min(5, wrongPool.length), {
    limitCalculation: true,
  });
  completeSummaryExit();
  beginSession(selectedQuestions, { sessionMode: "standard" });
}

async function startRecommendedWeaknessSession(button = null) {
  if (state.sessionStarting) return false;
  state.sessionStarting = true;
  const sessionId = state.sessionId;
  if (button) button.disabled = true;
  try {
    const similarData = await loadSimilarQuestions();
    state.weaknessCountError = false;
    if (sessionId !== state.sessionId || summaryView.hidden) return false;
    const weaknessWeights = getCachedWeaknessResult(similarData)?.weights ?? new Map();
    preSessionWeaknessWeights = weaknessWeights;
    const weaknessPool = state.allQuestions.filter(
      (question) => (weaknessWeights.get(String(question.id)) || 0) > 0
        && learningRecord.getQuestion(question.id).attempts === 0,
    );
    if (!weaknessPool.length) {
      detachSummaryReader();
      showStart();
      return false;
    }
    const statsReady = state.questionAttemptStatsStatus === "success";
    const selectedQuestions = selectWeaknessQuestionSet({
      questions: weaknessPool,
      count: Math.min(5, weaknessPool.length),
      weights: weaknessWeights,
      similarData,
      limitCalculation: true,
      quantileExponent: 1,
      getAccuracy: statsReady
        ? (question) => getEffectiveQuestionAccuracyExact(state.questionStats.get(String(question.id)))
        : null,
    });
    if (!selectedQuestions.length) {
      detachSummaryReader();
      showStart();
      return false;
    }
    detachSummaryReader();
    completeSummaryExit();
    return beginSession(selectedQuestions, { sessionMode: "standard" });
  } catch (error) {
    console.error("苦手重点の準備に失敗しました。", error);
    showSimilarMessage("苦手重点を準備できませんでした。\n通信状況を確認して、もう一度お試しください。");
    return false;
  } finally {
    state.sessionStarting = false;
    if (button?.isConnected) button.disabled = false;
  }
}

function startRecommendedSavedSession() {
  detachSummaryReader();
  const learningSummary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const savedIds = new Set(learningSummary.checkedQuestionIds.map(String));
  const savedPool = state.allQuestions.filter((question) => savedIds.has(String(question.id)));
  if (!savedPool.length) {
    showStart();
    return false;
  }
  const selectedQuestions = selectRecommendedQuestionSet(savedPool, Math.min(5, savedPool.length), {
    limitCalculation: true,
  });
  completeSummaryExit();
  return beginSession(selectedQuestions, { sessionMode: "standard" });
}

function startRecommendedCalcSession() {
  detachSummaryReader();
  const calcPool = state.allQuestions.filter(
    (question) => question.difficulty === "calculation_basic"
      && learningRecord.getQuestion(question.id).attempts === 0,
  );
  if (!calcPool.length) {
    showStart();
    return false;
  }
  const selectedQuestions = selectRecommendedQuestionSet(calcPool, Math.min(5, calcPool.length), {
    limitCalculation: false,
  });
  completeSummaryExit();
  return beginSession(selectedQuestions, { sessionMode: "standard" });
}

async function startRecommendedHardSession(button = null) {
  if (state.sessionStarting) return false;
  state.sessionStarting = true;
  const sessionId = state.sessionId;
  if (button) button.disabled = true;
  try {
    if (state.questionAttemptStatsStatus !== "success") {
      if (state.questionAttemptStatsStatus === "unavailable") {
        state.questionAttemptStatsStatus = "not_started";
      }
      await loadQuestionAttemptCounts();
      if (sessionId !== state.sessionId || summaryView.hidden) return false;
      if (state.questionAttemptStatsStatus !== "success") {
        showSimilarMessage("全体の正答率データを取得できませんでした。\n通信状況を確認して、もう一度お試しください。");
        return false;
      }
    }
    const hardPool = state.allQuestions.filter(
      (question) => learningRecord.getQuestion(question.id).attempts === 0
        && getEffectiveQuestionAccuracy(state.questionStats.get(String(question.id))) <= HARD_QUESTION_MAX_ACCURACY,
    );
    if (!hardPool.length) {
      detachSummaryReader();
      showStart();
      return false;
    }
    const selectedQuestions = selectRecommendedQuestionSet(hardPool, Math.min(5, hardPool.length), {
      limitCalculation: true,
    });
    detachSummaryReader();
    completeSummaryExit();
    return beginSession(selectedQuestions, { sessionMode: "standard" });
  } catch (error) {
    console.error("難問チャレンジの準備に失敗しました。", error);
    showSimilarMessage("難問チャレンジを準備できませんでした。\n通信状況を確認して、もう一度お試しください。");
    return false;
  } finally {
    state.sessionStarting = false;
    if (button?.isConnected) button.disabled = false;
  }
}

async function openRecommendationInReader(candidate) {
  if (summaryReaderLaunching) return;
  summaryReaderLaunching = true;
  try {
    if (!summaryReader) {
      const readerModule = await loadSummaryReaderModule();
      const total = state.cumulativeTotal;
      const correct = state.cumulativeCorrect;
      summaryReader = await readerModule.startAppSummaryReader({
        element: summaryView,
        title: document.title,
        subtitle: `${total}問中 ${correct}問正解`,
        excerpt: "元の結果画面に戻り、次のおすすめを表示します",
        termGuides: state.termGuides,
        onReturnToOrigin: () => {
          renderSummaryRecommendation({ forceReselect: true });
        },
      });
    }
    if (!summaryReader) {
      state.allowNavigation = true;
      window.location.assign(candidate.url);
      return;
    }
    const targetCandidate = candidate.type === "term"
      ? summaryReader.resolveTermCandidate(candidate.tag)
      : summaryReader.resolveLabCandidate(candidate.labId);
    if (!targetCandidate) {
      state.allowNavigation = true;
      window.location.assign(candidate.url);
      return;
    }
    const opened = await summaryReader.openTarget(targetCandidate);
    if (!opened) {
      state.allowNavigation = true;
      window.location.assign(candidate.url);
    }
  } catch (error) {
    console.warn("無限スクロールを開けなかったため通常遷移へ切り替えます。", error);
    detachSummaryReader();
    state.allowNavigation = true;
    window.location.assign(candidate.url);
  } finally {
    summaryReaderLaunching = false;
  }
}

async function handleSummaryRecommendationClick(candidate, button) {
  if (!candidate || button?.disabled || state.sessionStarting) return;
  const recState = loadRecommendationState();
  recordRecommendationClick(undefined, recState, candidate);
  if (candidate.cooldownKey) {
    state.summaryRecommendationExcludedKeys.add(candidate.cooldownKey);
  }
  trackAnalyticsEvent("recommendation_click", {
    recommendation_type: candidate.type,
    recommendation_route: candidate.route,
    transition_mode: candidate.transitionMode,
    recommendation_target: candidate.target,
  });

  if (candidate.transitionMode === "in_app") {
    if (candidate.type === "weakness_focus") {
      await startRecommendedWeaknessSession(button);
      return;
    }
    if (candidate.type === "hard_challenge") {
      await startRecommendedHardSession(button);
      return;
    }
    if (candidate.type === "calc_challenge") {
      startRecommendedCalcSession();
      return;
    }
    if (candidate.type === "saved_review") {
      startRecommendedSavedSession();
      return;
    }
    startRecommendedWrongSession();
    return;
  }
  if (candidate.transitionMode === "same_tab") {
    if (candidate.type === "quick_try") {
      saveSummaryReturnSnapshot();
    }
    detachSummaryReader();
    state.allowNavigation = true;
    window.location.assign(candidate.url);
    return;
  }
  if (candidate.transitionMode === "infinite_scroll") {
    if (button) button.disabled = true;
    try {
      await openRecommendationInReader(candidate);
    } finally {
      if (button?.isConnected) button.disabled = false;
    }
  }
}

function renderQuestionCheckButton(questionId) {
  const checked = learningRecord.isChecked(questionId);
  return `
    <button class="check-question-button compact ${checked ? "checked" : ""}" type="button"
      data-check-question="${escapeHtml(questionId)}" aria-pressed="${checked}">
      ${checked ? "保存済み" : "保存"}
    </button>
  `;
}

function updateQuestionCheckButton(questionId) {
  const checked = learningRecord.isChecked(questionId);
  questionCheckButton.classList.toggle("checked", checked);
  questionCheckButton.setAttribute("aria-pressed", String(checked));
  questionCheckButton.textContent = checked ? "保存済み" : "保存";
}

function toggleQuestionCheck(questionId, surface) {
  const checked = learningRecord.toggleChecked(questionId);
  updateSaveWarning();
  if (checked === null) return;
  trackAnalyticsEvent("question_bookmark", {
    bookmark_action: checked ? "add" : "remove",
    surface,
  });
  for (const button of document.querySelectorAll(`[data-check-question="${cssEscape(questionId)}"]`)) {
    button.classList.toggle("checked", checked);
    button.setAttribute("aria-pressed", String(checked));
    button.textContent = checked ? "保存済み" : "保存";
  }
  if (currentQuestion()?.id === questionId) {
    updateQuestionCheckButton(questionId);
  }
  if (!recordView.hidden) {
    renderLearningRecord();
  }
  if (!checkedView.hidden) {
    renderCheckedQuestions();
  }
}

async function interruptSession() {
  if (questionView.hidden || state.recordPracticeMode || state.recordReviewMode) {
    return;
  }

  interruptButton.disabled = true;
  const answeredEntries = state.sessionQuestions
    .map((question, index) => ({ question, response: state.responses[index] }))
    .filter(({ response }) => response && response.selectedChoiceId !== null);
  state.sessionQuestions = answeredEntries.map(({ question }) => question);
  state.responses = answeredEntries.map(({ response }) => response);
  state.currentIndex = Math.max(0, state.sessionQuestions.length - 1);
  state.selectedChoiceId = null;
  await showSummary();
  interruptButton.disabled = false;
}

function openLearningRecord(returnView, entryPoint) {
  detachSummaryReader();
  trackAnalyticsEvent("learning_record_view", {
    entry_point: entryPoint,
  });
  const currentNav = appHistory.getCurrentEntry();
  if (currentNav.view === "record") {
    showLearningRecord();
    return;
  }
  const existingRecordDepth = appHistory.findLastDepth((entry) => entry.view === "record");
  if (existingRecordDepth >= 0 && existingRecordDepth < appHistory.getCurrentDepth()) {
    appHistory.goToDepth(existingRecordDepth, () => {
      showLearningRecord();
    });
    return;
  }
  state.recordReturnView = returnView;
  appHistory.push({ view: "record" });
  showLearningRecord();
}

window.addEventListener("atlas:applied", ({ detail }) => {
  if (!detail.some(group => ["learning", "saved", "days", "choices"].includes(group))) return;
  if (!startView.hidden) updateStartControls();
  if (!recordView.hidden) renderLearningRecord();
  if (!summaryView.hidden) renderSummaryLifetime();
  if (!wrongView.hidden) renderWrongQuestions();
  if (!checkedView.hidden) renderCheckedQuestions();
  if (!solvedView.hidden) renderSolvedQuestions();
});

// A record summary needs only membership and primary field, never question text.
async function loadRecordIndex() {
  state.questionDataStatus = "index";
  setReviewBusy(true);
  try {
    const url = "../questions/record-index.json";
    const index = await window.StudyAtlasQuestionData.withCache(url, async cache => {
      const response = await fetch(url, {
        cache, mode: "same-origin",
        signal: globalThis.AbortSignal?.timeout?.(5000),
      });
      if (!response.ok) throw Error("Record index unavailable");
      const groups = Object.entries(await response.json());
      const index = groups.flatMap(([field, ids]) => {
        if (!Array.isArray(ids) || !ids.every(id => typeof id === "string" && id)) {
          throw new window.StudyAtlasQuestionData.InvalidCatalog("Invalid record index");
        }
        return ids.map(id => ({ id, field_ids: [field] }));
      });
      if (!index.length) throw new window.StudyAtlasQuestionData.InvalidCatalog("Empty record index");
      return index;
    });
    if (state.questionDataStatus !== "index") return;
    state.recordIndex = index;
    renderLearningRecord();
  } catch {
    if (state.questionDataStatus === "index") await loadQuestionData();
  } finally {
    setReviewBusy(false);
  }
}

function setReviewBusy(busy) {
  recordView.setAttribute("aria-busy", String(busy));
  for (const button of [wrongQuestionsButton, checkedQuestionsButton, solvedQuestionsButton]) {
    button.disabled = busy;
  }
}

function showLearningRecord() {
  startView.hidden = true;
  statusBar.hidden = true;
  questionView.hidden = true;
  summaryView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  recordView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  renderLearningRecord();
  scrollToTop();
}

function returnFromLearningRecord() {
  recordView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  if (state.recordListSnapshot) {
    restoreRecordListSnapshot();
  }
  if (state.recordReturnView === "summary" && state.sessionSummaryRecorded) {
    summaryView.hidden = false;
    window.dispatchEvent(new Event("atlas:flush"));
    renderSummary();
    scrollToTop();
    return;
  }
  const currentUrl = new URL(window.location.href);
  let nextUrl = null;
  if (currentUrl.searchParams.get("view") === "record") {
    currentUrl.searchParams.delete("view");
    nextUrl = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
    window.history.replaceState(window.history.state ?? null, "", nextUrl);
  }
  if (appHistory.getCurrentDepth() === 0 && appHistory.getCurrentEntry().view === "record") {
    appHistory.replace({ view: "base" }, { url: nextUrl });
  }
  showStart();
}

function renderLearningRecord() {
  const questions = state.recordIndex ?? state.allQuestions;
  const summary = learningRecord.summarize(questions, FIELD_DEFINITIONS);
  streakMessage.textContent = summary.streak > 0 ? `${summary.streak}日連続学習中` : "学習を始めると連続日数が記録されます";
  recordMetrics.innerHTML = [
    ["累計回答数", `${summary.attempts}回`],
    ["累計正解数", `${summary.correct}回`],
    ["累計正答率", `${summary.rate}%`],
    ["解いた問題", `${summary.solved}/${summary.totalQuestions}`],
  ]
    .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
    .join("");

  fieldStats.replaceChildren(
    ...summary.fields.map((field) => {
      const item = document.createElement("div");
      const isUnanswered = field.attempts === 0;
      const statusText = isUnanswered ? "未回答" : `${field.correct}/${field.attempts}・${field.rate}%`;
      const progressLabel = isUnanswered ? `${field.label}：未回答` : `${field.label}：正答率${field.rate}%`;
      item.className = `field-stat${isUnanswered ? " is-unanswered" : ""}`;
      item.innerHTML = `
        <div><strong>${escapeHtml(field.label)}</strong><span>${statusText}</span></div>
        <div class="field-stat-track" role="img" aria-label="${escapeHtml(progressLabel)}"><span style="width:${field.rate}%"></span></div>
      `;
      return item;
    }),
  );

  wrongQuestionsButton.textContent = `間違えたままの問題（${summary.wrongQuestionIds.length}）`;
  checkedQuestionsButton.textContent = `保存した問題（${summary.checkedQuestionIds.length}）`;
  solvedQuestionsButton.textContent = `解いた問題（${summary.solvedQuestionIds.length}）`;
}

async function openReviewList(listType) {
  if (state.questionDataStatus === "index") {
    setReviewBusy(true);
    try {
      await loadQuestionData();
    } finally {
      setReviewBusy(false);
    }
    if (recordView.hidden || state.questionDataStatus !== "ready") return;
  }
  trackAnalyticsEvent("review_list_view", {
    list_type: listType,
  });
  const listView = listType === "wrong" ? "wrong" : listType === "saved" ? "checked" : "solved";
  appHistory.push({ view: listView });
  if (listType === "wrong") {
    showWrongQuestions();
  } else if (listType === "saved") {
    showCheckedQuestions();
  } else {
    showSolvedQuestions();
  }
}

function showWrongQuestions({ resetPage = true, preserveScroll = false } = {}) {
  recordView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  wrongView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  if (resetPage) {
    state.recordWrongPage = 0;
  }
  prepareTermGuides();
  const pageIds = renderWrongQuestions();
  void loadRecordChoiceStats(pageIds);
  restoreRecordListScroll(preserveScroll);
}

function renderWrongQuestions() {
  const summary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const totalPages = Math.max(1, Math.ceil(summary.wrongQuestionIds.length / RECORD_LIST_PAGE_SIZE));
  state.recordWrongPage = Math.min(Math.max(0, state.recordWrongPage), totalPages - 1);
  const start = state.recordWrongPage * RECORD_LIST_PAGE_SIZE;
  const pageQuestionIds = summary.wrongQuestionIds.slice(start, start + RECORD_LIST_PAGE_SIZE);
  wrongQuestionCount.textContent = `${summary.wrongQuestionIds.length}問を復習できます`;
  renderRecordSummaryList(
    wrongQuestionList,
    pageQuestionIds,
    "間違えたままの問題はありません。",
    "wrong",
    { startNumber: start + 1 },
  );
  const hasPagination = summary.wrongQuestionIds.length > RECORD_LIST_PAGE_SIZE;
  wrongPagination.hidden = !hasPagination;
  wrongPageStatus.textContent = hasPagination ? `${state.recordWrongPage + 1} / ${totalPages}` : "";
  wrongPrevButton.disabled = state.recordWrongPage <= 0;
  wrongNextButton.disabled = state.recordWrongPage >= totalPages - 1;
  return pageQuestionIds;
}

function getSharedQuestionIds() {
  return state.cumulativeQuestionIds.slice(-MAX_SHARED_QUESTIONS);
}

function buildChallengeUrl(questionIds = getSharedQuestionIds()) {
  const url = new URL(PUBLIC_APP_URL);
  url.searchParams.set("challenge", questionIds.join(","));
  return url.toString();
}

function resetChallengeUrl() {
  const currentUrl = new URL(window.location.href);
  if (!currentUrl.searchParams.has("challenge")) {
    return;
  }
  window.history.replaceState(window.history.state ?? null, "", `${currentUrl.pathname}${currentUrl.hash}`);
}

function buildXShareUrl(total, correct, rate) {
  const sharedQuestionIds = getSharedQuestionIds();
  const hasSharedQuestions = sharedQuestionIds.length > 0;
  const invitation = !hasSharedQuestions
    ? "あなたも挑戦しませんか？"
    : total > MAX_SHARED_QUESTIONS
      ? `同じ問題（${MAX_SHARED_QUESTIONS}問）に挑戦しませんか？`
      : "同じ問題に挑戦しませんか？";
  const shareUrl = hasSharedQuestions
    ? buildChallengeUrl(sharedQuestionIds)
    : PUBLIC_APP_URL;
  const postText = `共通テスト「情報Ⅰ」の問題に挑戦しました！

今回の結果：${total}問中${correct}問正解
正答率：${rate}％

${invitation}

${shareUrl}
#情報I #共通テスト #情報IStudyAtlas`;
  return `${X_POST_INTENT_URL}?text=${encodeURIComponent(postText)}`;
}

function shareResultsToX() {
  const correct = state.cumulativeCorrect;
  const total = state.cumulativeTotal;
  const rate = total ? Math.round((correct / total) * 100) : 0;
  trackAnalyticsEvent("result_share_click", {
    share_target: "x",
  });
  openExternalWindow(buildXShareUrl(total, correct, rate));
}

function showCheckedQuestions({ resetPage = true, preserveScroll = false } = {}) {
  recordView.hidden = true;
  wrongView.hidden = true;
  solvedView.hidden = true;
  checkedView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  if (resetPage) {
    state.recordCheckedPage = 0;
  }
  renderCheckedQuestions();
  restoreRecordListScroll(preserveScroll);
}

function renderCheckedQuestions() {
  const summary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const totalPages = Math.max(1, Math.ceil(summary.checkedQuestionIds.length / RECORD_LIST_PAGE_SIZE));
  state.recordCheckedPage = Math.min(Math.max(0, state.recordCheckedPage), totalPages - 1);
  const start = state.recordCheckedPage * RECORD_LIST_PAGE_SIZE;
  checkedQuestionCount.textContent = `${summary.checkedQuestionIds.length}問を保存中`;
  renderRecordQuestionList(
    checkedQuestionList,
    summary.checkedQuestionIds.slice(start, start + RECORD_LIST_PAGE_SIZE),
    "保存した問題はありません。",
    "checked",
  );
  const hasPagination = summary.checkedQuestionIds.length > RECORD_LIST_PAGE_SIZE;
  checkedPagination.hidden = !hasPagination;
  checkedPageStatus.textContent = hasPagination ? `${state.recordCheckedPage + 1} / ${totalPages}` : "";
  checkedPrevButton.disabled = state.recordCheckedPage <= 0;
  checkedNextButton.disabled = state.recordCheckedPage >= totalPages - 1;
}

function changeRecordListPage(view, delta) {
  const summary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const questionIds = view === "wrong" ? summary.wrongQuestionIds : summary.checkedQuestionIds;
  const currentPage = view === "wrong" ? state.recordWrongPage : state.recordCheckedPage;
  const totalPages = Math.max(1, Math.ceil(questionIds.length / RECORD_LIST_PAGE_SIZE));
  const nextPage = Math.min(Math.max(0, currentPage + delta), totalPages - 1);
  if (nextPage === currentPage) {
    return;
  }
  if (view === "wrong") {
    state.recordWrongPage = nextPage;
    const pageIds = renderWrongQuestions();
    void loadRecordChoiceStats(pageIds);
  } else {
    state.recordCheckedPage = nextPage;
    renderCheckedQuestions();
  }
  scrollToTop();
}

function showSolvedQuestions({ resetPage = true, preserveScroll = false } = {}) {
  recordView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  if (resetPage) {
    state.recordSolvedPage = 0;
  }
  prepareTermGuides();
  const pageIds = renderSolvedQuestions();
  void loadRecordChoiceStats(pageIds);
  restoreRecordListScroll(preserveScroll);
}

function renderSolvedQuestions() {
  const summary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const groups = groupSolvedQuestionIds(summary.solvedQuestionIds);
  const totalPages = Math.max(1, groups.length);
  state.recordSolvedPage = Math.min(Math.max(0, state.recordSolvedPage), totalPages - 1);
  const page = groups[state.recordSolvedPage];
  const pageQuestionIds = page?.questionIds || [];
  solvedQuestionCount.textContent = page
    ? `全部で${summary.solvedQuestionIds.length}問解きました。${page.dateLabel}は${page.questionIds.length}問です。`
    : `全部で${summary.solvedQuestionIds.length}問解きました。`;
  renderRecordSummaryList(
    solvedQuestionList,
    pageQuestionIds,
    "まだ解いた問題はありません。",
    "solved",
    { startNumber: 1 },
  );
  const hasPagination = groups.length > 1;
  solvedPagination.hidden = !hasPagination;
  solvedPageStatus.textContent = hasPagination ? `${state.recordSolvedPage + 1} / ${totalPages}` : "";
  solvedPrevButton.disabled = state.recordSolvedPage <= 0;
  solvedNextButton.disabled = state.recordSolvedPage >= totalPages - 1;
  return pageQuestionIds;
}

function changeSolvedPage(delta) {
  const summary = learningRecord.summarize(state.allQuestions, FIELD_DEFINITIONS);
  const totalPages = Math.max(1, groupSolvedQuestionIds(summary.solvedQuestionIds).length);
  const nextPage = Math.min(Math.max(0, state.recordSolvedPage + delta), totalPages - 1);
  if (nextPage === state.recordSolvedPage) {
    return;
  }
  state.recordSolvedPage = nextPage;
  const pageIds = renderSolvedQuestions();
  void loadRecordChoiceStats(pageIds);
  scrollToTop();
}

function groupSolvedQuestionIds(questionIds) {
  const groups = [];
  const groupsByDate = new Map();
  for (const questionId of questionIds) {
    const answeredAt = learningRecord.getQuestion(questionId).answeredAt;
    const dateLabel = answeredAt ? formatAnswerDateOnly(answeredAt) : "日付不明";
    let group = groupsByDate.get(dateLabel);
    if (!group) {
      group = { dateLabel, questionIds: [] };
      groupsByDate.set(dateLabel, group);
      groups.push(group);
    }
    group.questionIds.push(questionId);
  }
  return groups;
}

function renderRecordQuestionList(container, questionIds, emptyMessage, returnView) {
  const questionById = new Map(state.allQuestions.map((question) => [String(question.id), question]));
  if (!questionIds.length) {
    container.innerHTML = `<p class="record-empty">${escapeHtml(emptyMessage)}</p>`;
    return;
  }
  container.replaceChildren(
    ...questionIds.map((questionId) => {
      const question = questionById.get(questionId);
      const record = learningRecord.getQuestion(questionId);
      const item = document.createElement("article");
      item.className = "record-question-item";
      const lastLabel = record.lastCorrect === null ? "未回答" : record.lastCorrect ? "最後は正解" : "最後は不正解";
      const rate = record.attempts ? Math.round((record.correct / record.attempts) * 100) : 0;
      item.innerHTML = `
        <button class="record-question-open" type="button">
          <p>${escapeHtml(question?.stem || questionId)}</p>
          <span>${record.correct}/${record.attempts}（${rate}%）・${lastLabel}${record.answeredAt ? `・${escapeHtml(formatAnswerDate(record.answeredAt))}` : ""}</span>
        </button>
        ${renderQuestionCheckButton(questionId)}
      `;
      item.addEventListener("click", (event) => {
        if (event.target.closest("[data-check-question]")) {
          return;
        }
        const listType = returnView === "checked" ? "saved" : returnView;
        const reviewMode = returnView === "wrong" ? "practice" : "explanation";
        trackAnalyticsEvent("review_question_open", {
          list_type: listType,
          review_mode: reviewMode,
        });
        if (returnView === "wrong") {
          startRecordPractice(questionId, returnView);
        } else {
          startRecordReview(questionId, returnView);
        }
      });
      item.querySelector("[data-check-question]")?.addEventListener("click", () => {
        toggleQuestionCheck(questionId, "record_list");
      });
      return item;
    }),
  );
}

function startRecordPractice(questionId, returnView) {
  startRecordListQuestion(questionId, returnView, "practice");
}

function startRecordReview(questionId, returnView) {
  startRecordListQuestion(questionId, returnView, "review");
}

function startRecordListQuestion(
  questionId,
  returnView,
  mode,
  { preferredChoiceOrder = null, recordHistory = true } = {},
) {
  const question = state.allQuestions.find((item) => String(item.id) === String(questionId));
  if (!question) {
    return;
  }
  state.recordListScrollTop = window.scrollY;
  if (state.recordReturnView === "summary" && !state.recordListSnapshot) {
    state.recordListSnapshot = captureRecordListSnapshot();
  }

  state.recordPracticeMode = mode === "practice";
  state.recordReviewMode = mode === "review";
  state.recordListReturnView = returnView;
  const choiceOrdersByQuestionId = new Map();
  if (Array.isArray(preferredChoiceOrder)) {
    choiceOrdersByQuestionId.set(String(question.id), preferredChoiceOrder);
  }
  const sessionId = initializeSessionQuestions([question], { choiceOrdersByQuestionId });

  if (recordHistory) {
    appHistory.push({
      view: "record-question",
      listView: returnView,
      questionId: String(question.id),
      mode,
    });
  }

  startView.hidden = true;
  summaryView.hidden = true;
  recordView.hidden = true;
  wrongView.hidden = true;
  checkedView.hidden = true;
  solvedView.hidden = true;
  statusBar.hidden = false;
  questionView.hidden = false;
  window.dispatchEvent(new Event("atlas:flush"));
  setStatus.textContent = state.recordPracticeMode ? "復習中" : "解説閲覧中";
  renderQuestion();
  scrollToTop({ instant: true });
  if (state.recordPracticeMode) {
    loadPastChoiceStats(sessionId, [question.id]);
  }
}

function finishRecordPractice() {
  const submission = createResponseSubmission();
  if (submission) {
    void submitResponseSubmission(submission);
  }
  state.recordPracticeMode = false;
  returnToRecordQuestionList();
}

function finishRecordReview() {
  state.recordReviewMode = false;
  returnToRecordQuestionList();
}

function returnToRecordQuestionList() {
  statusBar.hidden = true;
  questionView.hidden = true;
  if (state.recordListReturnView === "checked") {
    showCheckedQuestions({ resetPage: false, preserveScroll: true });
  } else if (state.recordListReturnView === "solved") {
    showSolvedQuestions({ resetPage: false, preserveScroll: true });
  } else {
    showWrongQuestions({ resetPage: false, preserveScroll: true });
  }
}

function restoreRecordListScroll(preserveScroll) {
  if (!preserveScroll) {
    scrollToTop();
    return;
  }
  window.scrollTo({ top: Math.max(0, state.recordListScrollTop), behavior: "auto" });
}

function captureRecordListSnapshot() {
  return {
    sessionQuestions: state.sessionQuestions,
    responses: state.responses,
    outOfScopeReports: state.outOfScopeReports,
    pastChoiceStats: state.pastChoiceStats,
    sessionChoiceStats: state.sessionChoiceStats,
    currentIndex: state.currentIndex,
    selectedChoiceId: state.selectedChoiceId,
    pastStatsPromise: state.pastStatsPromise,
    pastStatsLoading: state.pastStatsLoading,
    pastStatsLoaded: state.pastStatsLoaded,
    apiAvailable: state.apiAvailable,
    sessionSummaryRecorded: state.sessionSummaryRecorded,
    responseSubmission: state.responseSubmission,
    outOfScopeSubmission: state.outOfScopeSubmission,
  };
}

function restoreRecordListSnapshot() {
  const snapshot = state.recordListSnapshot;
  const nextSessionId = state.sessionId + 1;
  Object.assign(state, snapshot);
  state.sessionId = nextSessionId;
  state.recordPracticeMode = false;
  state.recordReviewMode = false;
  state.recordListSnapshot = null;
}

function openClearRecordDialog() {
  if (typeof clearRecordDialog.showModal === "function") {
    clearRecordDialog.showModal();
    return;
  }
  if (window.confirm("これまでの学習記録をすべて削除します。この操作は元に戻せません。")) {
    clearLearningRecord();
    updateStartControls();
    renderLearningRecord();
    renderSummaryLifetime();
  }
}

function openInterruptDialog() {
  if (typeof interruptDialog.showModal === "function") {
    if (!state.pendingNavigation) {
      resetInterruptDialog();
    }
    interruptDialog.showModal();
    return;
  }
  const pending = state.pendingNavigation;
  if (!pending) {
    resetInterruptDialog();
  }
  const message = interruptDialogMessage.textContent;
  if (!window.confirm(message)) {
    state.pendingNavigation = null;
    resetInterruptDialog();
    pending?.trigger?.focus();
    return;
  }
  state.pendingNavigation = null;
  resetInterruptDialog();
  if (!pending && isTagChallengeSession()) void returnToTagSearchPage();
  else if (!pending && isSimilarChallengeSession()) requestReturnToSimilarSource({ fromSummary: false });
  else if (!pending) void interruptSession();
  else if (pending.type === "record" && isSimilarChallengeSession()) void leaveSimilarChallengeForRecord();
  else if (pending.type === "record") void openRecordAfterChallenge();
  else {
    if (isSimilarChallengeSession()) {
      clearSimilarChallengeState();
    }
    state.allowNavigation = true;
    window.location.assign(pending.href);
  }
}

function formatAnswerDate(timestamp) {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function formatAnswerDateOnly(timestamp) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date(timestamp))
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}/${parts.month}/${parts.day}`;
}

function renderChoiceStats(
  question,
  selectedChoice,
  correctChoice,
  {
    stats = getDisplayChoiceStats(question.id),
    apiAvailable = state.apiAvailable,
    loading = state.pastStatsLoading,
  } = {},
) {
  const showSharedStats = apiAvailable && hasChoiceStats(stats, question);
  const attempts = Number(stats?.attempts || 0);
  const choiceCounts = stats?.choices || {};
  const rows = question.choices
    .map((choice) => {
      const count = Number(choiceCounts[choice.choice_id] || 0);
      const percent = attempts ? Math.round((count / attempts) * 100) : 0;
      const marker = getChoiceReviewMarker(choice, selectedChoice, correctChoice);
      const classes = [
        "choice-stat",
        selectedChoice?.choice_id === choice.choice_id ? "selected" : "",
        correctChoice?.choice_id === choice.choice_id ? "correct" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const rate = attempts ? `${percent}%` : "-";
      const sharedStatsColumns = showSharedStats
        ? `
          <span class="choice-stat-rate">${escapeHtml(rate)}</span>
        `
        : "";
      return `
        <div class="${classes}" style="--bar-width: ${percent}%">
          <span class="choice-stat-label">${escapeHtml(choice.displayLabel)}</span>
          <span class="choice-stat-text">
            ${escapeHtml(choice.text)}
            ${marker ? `<span class="choice-review-marker">${marker}</span>` : ""}
          </span>
          ${sharedStatsColumns}
        </div>
      `;
    })
    .join("");
  const listClass = showSharedStats ? "choice-stat-list" : "choice-stat-list session-review";
  const waiting = loading;
  const statsNote = showSharedStats ? "" : `<p class="shared-stats-disabled">${waiting ? "集計中…" : TEXT.statsUnavailable}</p>`;
  return `<div class="${listClass}" aria-label="選択肢">${rows}</div>${statsNote}`;
}

function getChoiceReviewMarker(choice, selectedChoice, correctChoice) {
  const isSelected = selectedChoice?.choice_id === choice.choice_id;
  const isCorrect = correctChoice?.choice_id === choice.choice_id;
  if (isSelected && isCorrect) {
    return "（正解）";
  }
  if (isCorrect) {
    return "（正答）";
  }
  if (isSelected) {
    return "（あなた）";
  }
  return "";
}

function toggleOutOfScopeReport(questionId) {
  state.outOfScopeReports[questionId] = !state.outOfScopeReports[questionId];
  for (const button of document.querySelectorAll(`.summary-item .scope-report-button[data-id="${cssEscape(questionId)}"]`)) {
    const item = button.closest(".summary-item");
    if (item) {
      refreshOutOfScopeReportButton(item, questionId);
    }
  }
}

function refreshOutOfScopeReportButton(item, questionId) {
  for (const button of item.querySelectorAll(".scope-report-button")) {
    button.classList.toggle("active-scope", Boolean(state.outOfScopeReports[questionId]));
  }
}

function recordSessionChoiceStats(question, selectedChoice, isCorrect) {
  if (!question || !selectedChoice) {
    return;
  }
  const stats = state.sessionChoiceStats[question.id] ?? {
    attempts: 0,
    correct: 0,
    choices: {},
  };
  stats.attempts += 1;
  stats.correct += isCorrect ? 1 : 0;
  stats.choices[selectedChoice.choice_id] = Number(stats.choices[selectedChoice.choice_id] || 0) + 1;
  state.sessionChoiceStats[question.id] = stats;
}

function incrementLocalQuestionAttemptCount(questionId, isCorrect) {
  if (state.questionAttemptStatsStatus !== "success" || state.recordReviewMode) {
    return;
  }
  const id = String(questionId);
  const current = Number(state.questionAttemptCounts.get(id));
  if (Number.isFinite(current) && current >= 0) {
    state.questionAttemptCounts.set(id, current + 1);
  }
  const stats = state.questionStats.get(id);
  const attempts = Number(stats?.attempts);
  const correct = Number(stats?.correct);
  if (Number.isFinite(attempts) && attempts >= 0 && Number.isFinite(correct) && correct >= 0) {
    state.questionStats.set(id, {
      attempts: attempts + 1,
      correct: correct + (isCorrect ? 1 : 0),
    });
  }
}

function loadPastChoiceStats(sessionId, questionIds) {
  if (!questionIds.length) {
    return state.pastStatsPromise;
  }

  state.apiAvailable = false;
  state.pastStatsLoading = true;
  const request = (async () => {
    try {
      const stats = await requestQuestionStats(questionIds, {
        onCached(records) {
          if (state.sessionId !== sessionId || records.size !== questionIds.length) return;
          state.apiAvailable = true;
          state.pastChoiceStats = Object.fromEntries(records);
          state.pastStatsLoaded = true;
          if (!summaryView.hidden) renderSummary();
        },
      });
      if (state.sessionId !== sessionId) {
        return;
      }
      state.apiAvailable = true;
      state.pastChoiceStats = stats;
      state.pastStatsLoaded = true;
    } catch (error) {
      console.error("過去の選択肢別統計を取得できませんでした。", error);
    } finally {
      if (state.sessionId === sessionId) {
        state.pastStatsLoading = false;
        if (!summaryView.hidden) renderSummary();
      }
    }
  })();
  state.pastStatsPromise = request;
  return request;
}

function createResponseSubmission() {
  if (state.responseSubmission) {
    return state.responseSubmission;
  }
  const responses = state.responses
    .filter((response) => response.selectedChoiceId !== null)
    .map((response) => ({ ...response }));
  if (!responses.length) {
    return null;
  }
  const submission = {
    responses,
    pastStatsPromise: state.pastStatsPromise,
    promise: null,
  };
  state.responseSubmission = submission;
  return submission;
}

// A timeout can occur after the server has counted the answers. Reuse the
// same promise on every exit path, even if the response never arrived.
function submitResponseSubmission(submission) {
  if (!submission) return;
  return submission.promise ??= (async () => {
    try {
      // Keep the initial server snapshot separate from this session's answers.
      await submission.pastStatsPromise;
      const submittedAt = Date.now();
      await postResults({ responses: submission.responses, outOfScopeReports: [] });
      // The visible summary already adds sessionChoiceStats exactly once.
      // Update the shared snapshot only for future sessions.
      const shared = await statsModule;
      await shared?.applySubmittedAnswers?.(submission.responses, submittedAt).catch(() => {});
    } catch (error) {
      console.error("回答結果の送信を確認できませんでした。", error);
    }
  })();
}

function createOutOfScopeSubmission() {
  if (state.outOfScopeSubmission) {
    return state.outOfScopeSubmission;
  }
  const outOfScopeReports = Object.entries(state.outOfScopeReports)
    .filter(([, isReported]) => isReported)
    .map(([questionId]) => questionId);
  if (!outOfScopeReports.length) {
    return null;
  }
  const submission = {
    outOfScopeReports,
    promise: null,
  };
  state.outOfScopeSubmission = submission;
  return submission;
}

function commitOutOfScopeReports() {
  const submission = createOutOfScopeSubmission();
  if (!submission) return;
  return submission.promise ??= (async () => {
    try {
      await postResults({ responses: [], outOfScopeReports: submission.outOfScopeReports });
    } catch (error) {
      console.error("範囲外報告の送信を確認できませんでした。", error);
    }
  })();
}

function completeSummaryExit() {
  setSummaryActionsDisabled(true);
  void submitResponseSubmission(state.responseSubmission);
  void commitOutOfScopeReports();
}

function hasChoiceStats(stats, question) {
  if (!Number.isSafeInteger(stats?.attempts) || stats.attempts <= 0 ||
      !stats.choices || typeof stats.choices !== "object" || Array.isArray(stats.choices)) return false;
  const counts = question.choices.map(choice => stats.choices[choice.choice_id] ?? 0);
  return counts.every(n => Number.isSafeInteger(n) && n >= 0)
    && counts.reduce((sum, n) => sum + n, 0) === stats.attempts;
}

function getDisplayChoiceStats(questionId) {
  return mergeChoiceStats(state.pastChoiceStats[questionId], state.sessionChoiceStats[questionId]);
}

function mergeChoiceStats(pastStats, sessionStats) {
  const stats = [pastStats, sessionStats].filter(Boolean);
  const merged = { attempts: 0, correct: 0, choices: {} };
  for (const source of stats) {
    merged.attempts += Number(source.attempts || 0);
    merged.correct += Number(source.correct || 0);
    for (const [choiceId, count] of Object.entries(source.choices || {})) {
      merged.choices[choiceId] = Number(merged.choices[choiceId] || 0) + Number(count || 0);
    }
  }
  return merged;
}

async function postResults(payload) {
  return callSupabaseRpc("record_quiz_results", {
    p_responses: Array.isArray(payload.responses) ? payload.responses : [],
    p_out_of_scope_reports: Array.isArray(payload.outOfScopeReports) ? payload.outOfScopeReports : [],
  });
}

async function requestQuestionStats(ids, { detail = true, onCached } = {}) {
  if (!ids.length) return {};
  // Keep standalone previews and staggered deployments usable without the portal.
  statsModule ??= import("../../assets/question-stats.mjs").catch(() => null);
  const shared = await statsModule;
  if (shared) {
    const { records, expiresAt } = await shared.readQuestionStats(ids, { detail, onCached });
    if (!detail) state.questionAttemptStatsExpiresAt = expiresAt;
    return Object.fromEntries(records);
  }
  if (!detail) state.questionAttemptStatsExpiresAt = Date.now() + 12 * 3600000;
  const statsUrl = new URL("../../data/question-stats.json", window.location.href).href;
  const response = await fetch(statsUrl, {
    method: "GET",
    mode: "same-origin",
    signal: globalThis.AbortSignal?.timeout?.(8000),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const payload = await response.json();
  if (!payload?.questions || typeof payload.questions !== "object" || Array.isArray(payload.questions)) {
    throw new Error("Invalid question stats response");
  }
  const stats = Object.create(null);
  for (const id of ids) {
    const record = Object.hasOwn(payload.questions, id) ? payload.questions[id] : { attempts: 0, correct: 0 };
    if (
      record
      && Number.isSafeInteger(record.attempts)
      && record.attempts >= 0
      && Number.isSafeInteger(record.correct)
      && record.correct >= 0
      && record.correct <= record.attempts
    ) {
      stats[id] = record;
    }
  }
  return stats;
}

async function callSupabaseRpc(functionName, body) {
  const payload = JSON.stringify(body);
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: payload,
    signal: globalThis.AbortSignal?.timeout?.(8000),
    keepalive: functionName === "record_quiz_results" && new Blob([payload]).size < 60000,
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (response.status === 204) {
    return null;
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function updateProgressView() {
  const total = state.sessionQuestions.length;
  const answered = state.responses.filter((response) => response.selectedChoiceId !== null).length;
  const displayIndex = Math.min(state.currentIndex + 1, total);
  progressText.textContent = total ? `${displayIndex}/${total}` : "0/0";
  progressFill.style.width = total ? `${Math.round((answered / total) * 100)}%` : "0%";
}

function scrollToTop({ instant = false } = {}) {
  if (readerFrame) {
    // A smooth scroll races the frame shrinking after an explanation closes.
    // Align the new question immediately so the choices stay under the pointer.
    readerFrame.scrollIntoView({ block: "start", behavior: "instant" });
    return;
  }
  window.scrollTo({ top: 0, behavior: instant ? "auto" : "smooth" });
}

function getChoiceId(question, choice) {
  return String(choice.choice_id || `${question.id}__choice_${choice.label}`);
}

function getAnswerChoiceId(question) {
  return String(question.answer_choice_id || "");
}

function isChoiceCorrect(choiceId, answerChoiceId) {
  return choiceId === answerChoiceId;
}

function getCorrectChoice(question) {
  return question.choices.find((choice) => choice.choice_id === question.answer_choice_id) || null;
}

function findChoice(question, choiceId) {
  if (choiceId === null || choiceId === undefined) {
    return null;
  }
  return question.choices.find((choice) => choice.choice_id === choiceId) || null;
}

function shuffleArray(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function cssEscape(value) {
  if (window.CSS?.escape) {
    return window.CSS.escape(value);
  }
  return String(value).replaceAll('"', '\\"');
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function requestReturnFromLearningRecord() {
  if (appHistory.getCurrentDepth() > 0 && appHistory.getCurrentEntry().view === "record") {
    appHistory.backOrFallback(returnFromLearningRecord);
    return;
  }
  returnFromLearningRecord();
}

function requestReturnToLearningRecord() {
  const currentView = appHistory.getCurrentEntry().view;
  if (appHistory.getCurrentDepth() > 0 && (currentView === "wrong" || currentView === "checked" || currentView === "solved")) {
    appHistory.backOrFallback(showLearningRecord);
    return;
  }
  showLearningRecord();
}

function requestReturnToRecordQuestionList(mode) {
  const finish = mode === "practice" ? finishRecordPractice : finishRecordReview;
  if (appHistory.getCurrentDepth() > 0 && appHistory.getCurrentEntry().view === "record-question") {
    appHistory.backOrFallback(finish);
    return;
  }
  finish();
}

function requestReturnToSimilarSource({ fromSummary = false } = {}) {
  if (appHistory.getCurrentDepth() > 0 && appHistory.getCurrentEntry().view === "similar") {
    appHistory.backOrFallback(() => {
      void returnToSimilarSource({ fromSummary });
    });
    return;
  }
  void returnToSimilarSource({ fromSummary });
}

function closeTransientOverlaysForHistory() {
  closeAppMenu();
  state.pendingNavigation = null;
  resetInterruptDialog();
  for (const dialog of [clearRecordDialog, interruptDialog, similarMessageDialog]) {
    if (dialog?.open) {
      dialog.close();
    }
  }
  const issueDialog = document.querySelector(".issue-report-dialog");
  if (issueDialog?.open) {
    if (typeof issueDialog.close === "function") {
      issueDialog.close();
    } else {
      issueDialog.removeAttribute("open");
    }
  }
}

async function restoreReviewListFromHistory(listView) {
  if (state.questionDataStatus === "index") {
    setReviewBusy(true);
    try {
      await loadQuestionData();
    } finally {
      setReviewBusy(false);
    }
    if (state.questionDataStatus !== "ready" || appHistory.getCurrentEntry().view !== listView) {
      return;
    }
  }
  if (state.questionDataStatus !== "ready") {
    showLearningRecord();
    return;
  }
  if (listView === "wrong") {
    showWrongQuestions({ resetPage: false });
  } else if (listView === "checked") {
    showCheckedQuestions({ resetPage: false });
  } else {
    showSolvedQuestions({ resetPage: false });
  }
}

function handleAppHistoryPopState({ direction, fromEntry, toEntry }) {
  closeTransientOverlaysForHistory();

  if (direction === "back") {
    const isSimilarActiveScreen = isSimilarChallengeSession()
      && recordView.hidden
      && wrongView.hidden
      && checkedView.hidden
      && solvedView.hidden
      && !state.recordPracticeMode
      && !state.recordReviewMode;

    if (fromEntry?.view === "similar" || isSimilarActiveScreen) {
      const fromSummary = !summaryView.hidden;
      const sourceView = state.similarReturnContext?.viewState?.view;
      if (toEntry?.view === "base" && (sourceView === "record-detail" || sourceView === "record-list")) {
        clearSimilarChallengeState();
        resetChallengeUrl();
        returnFromLearningRecord();
        return;
      }
      void returnToSimilarSource({ fromSummary });
      return;
    }

    if (state.recordReviewMode || state.recordPracticeMode || fromEntry?.view === "record-question") {
      if (state.recordPracticeMode) {
        const submission = createResponseSubmission();
        if (submission) {
          void submitResponseSubmission(submission);
        }
        state.recordPracticeMode = false;
      }
      if (state.recordReviewMode) {
        state.recordReviewMode = false;
      }
      if (toEntry?.view === "base" || toEntry?.view === "similar") {
        if (toEntry?.view === "base" && isSimilarChallengeSession()) {
          statusBar.hidden = true;
          questionView.hidden = true;
          if (state.recordListSnapshot) {
            restoreRecordListSnapshot();
          }
          void returnToSimilarSource({ fromSummary: true });
          return;
        }
        returnFromLearningRecord();
        return;
      }
      if (toEntry?.view === "record") {
        showLearningRecord();
        return;
      }
      returnToRecordQuestionList();
      return;
    }

    if (
      !wrongView.hidden
      || !checkedView.hidden
      || !solvedView.hidden
      || fromEntry?.view === "wrong"
      || fromEntry?.view === "checked"
      || fromEntry?.view === "solved"
    ) {
      if (toEntry?.view === "base" || toEntry?.view === "similar") {
        if (toEntry?.view === "base" && isSimilarChallengeSession()) {
          wrongView.hidden = true;
          checkedView.hidden = true;
          solvedView.hidden = true;
          if (state.recordListSnapshot) {
            restoreRecordListSnapshot();
          }
          void returnToSimilarSource({ fromSummary: true });
          return;
        }
        returnFromLearningRecord();
        return;
      }
      showLearningRecord();
      return;
    }

    if (!recordView.hidden || fromEntry?.view === "record") {
      if (toEntry?.view === "base" && isSimilarChallengeSession()) {
        recordView.hidden = true;
        wrongView.hidden = true;
        checkedView.hidden = true;
        solvedView.hidden = true;
        if (state.recordListSnapshot) {
          restoreRecordListSnapshot();
        }
        void returnToSimilarSource({ fromSummary: true });
        return;
      }
      returnFromLearningRecord();
      return;
    }
    return;
  }

  if (direction === "forward") {
    if (isChallengeActive() && !state.recordPracticeMode && !state.recordReviewMode) {
      appHistory.backOrFallback(() => {});
      return;
    }
    if (toEntry?.view === "record") {
      if (recordView.hidden) {
        if (!summaryView.hidden) {
          state.recordReturnView = "summary";
        } else if (!startView.hidden) {
          state.recordReturnView = "start";
        }
        showLearningRecord();
      }
      return;
    }
    if (toEntry?.view === "wrong" || toEntry?.view === "checked" || toEntry?.view === "solved") {
      void restoreReviewListFromHistory(toEntry.view);
      return;
    }
    if (toEntry?.view === "record-question" && toEntry.questionId && toEntry.listView && toEntry.mode) {
      if (state.questionDataStatus === "ready") {
        startRecordListQuestion(toEntry.questionId, toEntry.listView, toEntry.mode, {
          recordHistory: false,
        });
      } else {
        appHistory.backOrFallback(showLearningRecord);
      }
      return;
    }
    if (toEntry?.view === "similar") {
      appHistory.backOrFallback(() => {});
    }
  }
}

function prepareQuestionForRecordSummary(question) {
  const originalChoiceOrder = Array.isArray(question?.choices)
    ? question.choices.map((choice) => getChoiceId(question, choice))
    : [];
  return prepareSessionQuestion(question, originalChoiceOrder);
}

function resolveRecordSummarySelectedChoice(question, record, correctChoice) {
  const isCorrect = record?.lastCorrect === true;
  const lastChoiceId = learningRecord.getLastChoice?.(question.id) ?? null;
  const candidate = lastChoiceId ? findChoice(question, lastChoiceId) : null;
  const candidateMatchesResult = Boolean(
    candidate
    && correctChoice
    && (candidate.choice_id === correctChoice.choice_id) === isCorrect,
  );
  if (candidateMatchesResult) {
    return candidate;
  }
  if (isCorrect) {
    return correctChoice;
  }
  return null;
}

function getDisplayRecordChoiceStats(question) {
  const latest = state.recordChoiceStats[question.id];
  if (hasChoiceStats(latest, question)) {
    return {
      stats: latest,
      apiAvailable: true,
    };
  }
  const sessionFallback = getDisplayChoiceStats(question.id);
  if (state.apiAvailable && hasChoiceStats(sessionFallback, question)) {
    return {
      stats: sessionFallback,
      apiAvailable: true,
    };
  }
  return {
    stats: latest,
    apiAvailable: state.recordChoiceStatsAvailable,
  };
}

function renderRecordSummaryList(container, questionIds, emptyMessage, returnView, { startNumber = 1 } = {}) {
  const questionById = new Map(state.allQuestions.map((question) => [String(question.id), question]));
  const resolvedQuestions = questionIds
    .map((questionId) => questionById.get(String(questionId)))
    .filter(Boolean);
  if (!resolvedQuestions.length) {
    container.innerHTML = `<p class="record-empty">${escapeHtml(emptyMessage)}</p>`;
    return;
  }

  const similarSourceType = returnView === "wrong"
    ? SIMILAR_SOURCE_TYPES.INCORRECT_QUESTION_ANSWER
    : SIMILAR_SOURCE_TYPES.HISTORY_QUESTION_DETAIL;
  const learningContext = returnView === "wrong" ? "wrong_review" : "solved_review";

  container.replaceChildren(
    ...resolvedQuestions.map((rawQuestion, index) => {
      const question = prepareQuestionForRecordSummary(rawQuestion);
      const record = learningRecord.getQuestion(question.id);
      const isCorrect = record.lastCorrect === true;
      const correctChoice = getCorrectChoice(question);
      const selectedChoice = resolveRecordSummarySelectedChoice(question, record, correctChoice);
      const { stats, apiAvailable } = getDisplayRecordChoiceStats(question);
      const loading = state.recordChoiceStatsLoading && !hasChoiceStats(stats, question);
      const item = document.createElement("article");
      item.className = "summary-item";
      item.innerHTML = `
        <div class="summary-item-head">
          <span class="summary-number">${startNumber + index}</span>
          <span class="summary-status ${isCorrect ? "right" : "wrong"}">
            ${isCorrect ? TEXT.correct : TEXT.incorrect}
          </span>
          <div class="summary-action-grid">
            ${renderChatGPTExplanationAction()}
            ${renderQuestionCheckButton(question.id)}
            ${renderSummarySimilarAction(question.id)}
            ${renderOutOfScopeReportAction(question, { available: apiAvailable })}
          </div>
        </div>
        <div class="summary-body">
          <p class="summary-stem">${escapeHtml(question.stem)}</p>
          ${renderChoiceStats(question, selectedChoice, correctChoice, {
            stats,
            apiAvailable,
            loading,
          })}
          ${renderSummaryExplanation(question, selectedChoice, correctChoice)}
          ${renderSummarySourceNote(question)}
        </div>
      `;
      item.querySelector("[data-check-question]")?.addEventListener("click", () => {
        toggleQuestionCheck(question.id, "record_list");
      });
      item.querySelector("[data-summary-chatgpt]")?.addEventListener("click", () => {
        trackAnalyticsEvent("ai_help_click", {
          help_type: "explanation",
          surface: "record_list",
          learning_context: learningContext,
          question_field: getQuestionField(question),
        });
        openExternalWindow(buildChatGPTQuestionUrl(question, "explanation"));
      });
      item.querySelector("[data-summary-similar]")?.addEventListener("click", (event) => {
        void handleSimilarChallengeButtonClick(event.currentTarget, {
          sourceType: similarSourceType,
          sourceScreen: SIMILAR_SOURCE_SCREENS[similarSourceType],
          sourceQuestionId: String(question.id),
        });
      });
      if (apiAvailable) {
        for (const button of item.querySelectorAll(".scope-report-button")) {
          button.addEventListener("click", () => toggleOutOfScopeReport(button.dataset.id));
        }
        refreshOutOfScopeReportButton(item, question.id);
      }
      return item;
    }),
  );
}

function rerenderVisibleRecordSummary() {
  if (!wrongView.hidden) {
    renderWrongQuestions();
  }
  if (!solvedView.hidden) {
    renderSolvedQuestions();
  }
}

async function loadRecordChoiceStats(questionIds) {
  const ids = [...new Set((questionIds || []).map(String).filter(Boolean))];
  if (!ids.length) {
    state.recordChoiceStatsLoading = false;
    return;
  }

  const requestId = ++state.recordChoiceStatsRequestId;
  state.recordChoiceStatsLoading = true;
  rerenderVisibleRecordSummary();

  try {
    const stats = await requestQuestionStats(ids, {
      detail: true,
      onCached(records) {
        if (state.recordChoiceStatsRequestId !== requestId) return;
        state.recordChoiceStatsAvailable = true;
        Object.assign(state.recordChoiceStats, Object.fromEntries(records));
        rerenderVisibleRecordSummary();
      },
    });
    if (state.recordChoiceStatsRequestId !== requestId) {
      return;
    }
    state.recordChoiceStatsAvailable = true;
    Object.assign(state.recordChoiceStats, stats);
  } catch (error) {
    console.error("学習履歴用の選択肢別統計を取得できませんでした。", error);
  } finally {
    if (state.recordChoiceStatsRequestId === requestId) {
      state.recordChoiceStatsLoading = false;
      rerenderVisibleRecordSummary();
    }
  }
}

function restoreRecordListFromSimilar(returnContext) {
  const viewState = returnContext.viewState;
  if (viewState?.view !== "record-list") {
    return false;
  }
  const listView = viewState.listView === "solved" ? "solved" : "wrong";
  const recordReturnView = viewState.recordReturnView === "summary" ? "summary" : "start";
  if (
    recordReturnView === "summary"
    && !restoreSessionSnapshot(viewState.backgroundSession)
  ) {
    return false;
  }
  if (recordReturnView !== "summary") {
    resetSessionState();
  }

  state.recordReturnView = recordReturnView;
  state.recordWrongPage = Math.max(0, Number(viewState.recordWrongPage) || 0);
  state.recordCheckedPage = Math.max(0, Number(viewState.recordCheckedPage) || 0);
  state.recordSolvedPage = Math.max(0, Number(viewState.recordSolvedPage) || 0);
  state.recordListSnapshot = null;

  startView.hidden = true;
  statusBar.hidden = true;
  questionView.hidden = true;
  summaryView.hidden = true;
  if (listView === "solved") {
    showSolvedQuestions({ resetPage: false, preserveScroll: false });
  } else {
    showWrongQuestions({ resetPage: false, preserveScroll: false });
  }
  return true;
}


