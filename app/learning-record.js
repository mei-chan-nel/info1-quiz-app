(() => {
  "use strict";

  const STORAGE_KEY = "info1LearningRecord:v1";
  const LAST_CHOICE_STORAGE_KEY = "info1LearningLastChoice:v1";
  const LEGACY_STORAGE_KEY = "info1QuizStats:v4";
  const RECORD_VERSION = 1;
  const JAPAN_TIME_ZONE = "Asia/Tokyo";
  const dateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: JAPAN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  // Answers stay available for this tab's review. Bookmarks are shown only
  // after the write succeeds. Replay unsaved answers if another tab syncs.
  const pendingAnswers = [];
  const pendingChecks = new Map();
  const pendingDays = new Set();
  const pendingLastChoices = new Map();
  let lastRaw;
  let lastChoicesRaw;
  let revision = 0;
  let data = loadData();
  let lastChoices = loadLastChoices();
  function refresh() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== lastRaw) {
        data = loadData(raw);
        pendingDays.clear();
        pendingAnswers.forEach(applyAnswer);
        revision += 1;
      }
    } catch { /* Keep using the in-memory record when storage is unavailable. */ }
    refreshLastChoices();
  }
  function refreshLastChoices() {
    try {
      const raw = localStorage.getItem(LAST_CHOICE_STORAGE_KEY);
      if (raw !== lastChoicesRaw) {
        lastChoices = loadLastChoices(raw);
        for (const [id, entry] of pendingLastChoices) {
          lastChoices[id] = entry;
        }
      }
    } catch { /* Keep using the in-memory choice map when storage is unavailable. */ }
  }
  window.addEventListener?.("storage", e => {
    if (!e.key || e.key === STORAGE_KEY) refresh();
    else if (e.key === LAST_CHOICE_STORAGE_KEY) refreshLastChoices();
  });
  window.addEventListener?.("atlas:applied", refresh);

  window.Info1LearningRecord = Object.freeze({
    recordAnswer,
    setLastChoice,
    getLastChoice,
    hasPending: () => pendingAnswers.length > 0 || pendingChecks.size > 0,
    retrySave,
    getQuestion,
    getAnsweredQuestionIds,
    getEverWrongQuestionIds,
    getRevision: () => revision,
    getHistory,
    isChecked,
    toggleChecked,
    setChecked,
    hasThreeCorrectInARow,
    summarize,
    clear,
    getStreak,
    getStorageKey: () => STORAGE_KEY,
  });

  function emptyData() {
    return { v: RECORD_VERSION, q: {}, d: [] };
  }

  function loadData(raw) {
    try {
      lastRaw = raw === undefined ? localStorage.getItem(STORAGE_KEY) : raw;
      const parsed = JSON.parse(lastRaw || "null");
      if (parsed && parsed.v === RECORD_VERSION && parsed.q && typeof parsed.q === "object") {
        parsed.d = Array.isArray(parsed.d) ? [...new Set(parsed.d.filter(isDateKey))].sort() : [];
        for (const [questionId, record] of Object.entries(parsed.q)) {
          parsed.q[questionId] = normalizeRecord(record);
        }
        return parsed;
      }
    } catch (error) {
      console.warn("学習記録を読み込めませんでした。", error);
    }
    return migrateLegacyData();
  }

  function migrateLegacyData() {
    const migrated = emptyData();
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "null");
      if (legacy && typeof legacy === "object") {
        for (const [questionId, item] of Object.entries(legacy)) {
          const attempts = toCount(item?.attempts);
          const correct = Math.min(toCount(item?.correct), attempts);
          if (attempts > 0) {
            migrated.q[questionId] = [attempts, correct, -1, 0, "", 0];
          }
        }
        if (persist(migrated)) {
          localStorage.removeItem(LEGACY_STORAGE_KEY);
        }
      }
    } catch (error) {
      console.warn("以前の学習記録を移行できませんでした。", error);
    }
    return migrated;
  }

  function normalizeRecord(record) {
    if (!Array.isArray(record)) {
      return [0, 0, -1, 0, "", 0];
    }
    const attempts = toCount(record[0]);
    const correct = Math.min(toCount(record[1]), attempts);
    const last = record[2] === 1 ? 1 : record[2] === 0 ? 0 : -1;
    const answeredAt = Number.isFinite(Number(record[3])) ? Math.max(0, Number(record[3])) : 0;
    const history = String(record[4] || "").replace(/[^01]/g, "");
    const checked = record[5] === 1 ? 1 : 0;
    return [attempts, correct, last, answeredAt, history, checked];
  }

  function recordAnswer(questionId, isCorrect, answeredAt = Date.now()) {
    const id = String(questionId || "").trim();
    if (!id) {
      return null;
    }
    const answer = { id, result: isCorrect ? 1 : 0, time: Number(answeredAt) || Date.now() };
    pendingAnswers.push(answer);
    applyAnswer(answer);
    retrySave();
    return getQuestion(id);
  }

  function applyAnswer({ id, result, time }) {
    const record = getMutableRecord(id);
    record[0] += 1;
    record[1] += result;
    record[2] = result;
    record[3] = time;
    record[4] += String(result);
    addStudyDay(toJapanDateKey(time));
    revision += 1;
  }

  function retrySave() {
    if (!pendingAnswers.length && !pendingChecks.size && !pendingLastChoices.size) return true;
    refresh();
    let mainSaved = true;
    if (pendingAnswers.length || pendingChecks.size) {
      const next = pendingChecks.size ? { ...data, q: { ...data.q } } : data;
      for (const [id, checked] of pendingChecks) {
        const record = normalizeRecord(data.q[id]);
        record[5] = checked ? 1 : 0;
        if (record[0] || checked) next.q[id] = record;
        else delete next.q[id];
      }
      if (!persist(next)) {
        mainSaved = false;
      } else {
        data = next;
        for (const id of new Set(pendingAnswers.map(a => a.id))) {
          window.StudyAtlasChanges?.mark("learning", id);
        }
        for (const day of pendingDays) {
          window.StudyAtlasChanges?.mark("days", day);
        }
        for (const [id, checked] of pendingChecks) {
          window.StudyAtlasChanges?.mark("saved", id, checked ? "put" : "delete");
        }
        pendingAnswers.length = 0;
        pendingChecks.clear();
        pendingDays.clear();
      }
    }
    if (mainSaved && pendingLastChoices.size) {
      flushLastChoices();
    }
    return mainSaved;
  }

  function getQuestion(questionId) {
    const record = data.q[String(questionId || "")];
    return record ? toPublicRecord(record) : emptyPublicRecord();
  }

  function getHistory(questionId) {
    return String(data.q[String(questionId || "")]?.[4] || "");
  }

  function getAnsweredQuestionIds() {
    return Object.keys(data.q).filter((id) => data.q[id][0] > 0);
  }

  function getEverWrongQuestionIds() {
    return Object.keys(data.q).filter((id) => data.q[id][0] > data.q[id][1]);
  }

  function isChecked(questionId) {
    return data.q[String(questionId || "")]?.[5] === 1;
  }

  function toggleChecked(questionId) {
    const id = String(questionId || "").trim();
    if (!id) {
      return false;
    }
    refresh();
    return setChecked(id, !isChecked(id));
  }

  function setChecked(questionId, checked) {
    const id = String(questionId || "").trim();
    if (!id) {
      return false;
    }
    pendingChecks.set(id, Boolean(checked));
    return retrySave() ? Boolean(checked) : null;
  }

  function hasThreeCorrectInARow(questionId) {
    return getHistory(questionId).endsWith("111");
  }

  function summarize(questions, fieldDefinitions) {
    const questionList = Array.isArray(questions) ? questions : [];
    const questionById = new Map(questionList.map((question) => [String(question.id), question]));
    const fields = Object.fromEntries(
      (fieldDefinitions || []).map((field) => [field.id, { id: field.id, label: field.label, attempts: 0, correct: 0 }]),
    );
    let attempts = 0;
    let correct = 0;
    let solved = 0;
    const wrongQuestionIds = [];
    const checkedQuestionIds = [];
    const solvedQuestionIds = [];

    for (const [questionId, rawRecord] of Object.entries(data.q)) {
      const record = normalizeRecord(rawRecord);
      const question = questionById.get(questionId);
      if (record[5] === 1 && question) {
        checkedQuestionIds.push(questionId);
      }
      if (record[0] <= 0) {
        continue;
      }
      attempts += record[0];
      correct += record[1];
      if (question) {
        solved += 1;
        solvedQuestionIds.push(questionId);
      }
      if (record[2] === 0 && question) {
        wrongQuestionIds.push(questionId);
      }
      const fieldId = question?.field_ids?.[0];
      if (fieldId && fields[fieldId]) {
        fields[fieldId].attempts += record[0];
        fields[fieldId].correct += record[1];
      }
    }

    const byNewest = (left, right) => (data.q[right]?.[3] || 0) - (data.q[left]?.[3] || 0);
    wrongQuestionIds.sort(byNewest);
    checkedQuestionIds.sort(byNewest);
    solvedQuestionIds.sort(byNewest);
    return {
      attempts,
      correct,
      rate: percentage(correct, attempts),
      solved,
      totalQuestions: questionList.length,
      wrongQuestionIds,
      checkedQuestionIds,
      solvedQuestionIds,
      fields: Object.values(fields).map((field) => ({
        ...field,
        rate: percentage(field.correct, field.attempts),
      })),
      streak: getStreak(),
    };
  }

  function clear() {
    if (window.StudyAtlasChanges?.writable() === false) return false;
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LAST_CHOICE_STORAGE_KEY);
      lastRaw = null;
      lastChoicesRaw = null;
      data = emptyData();
      lastChoices = Object.create(null);
      revision += 1;
      pendingAnswers.length = 0;
      pendingChecks.clear();
      pendingDays.clear();
      pendingLastChoices.clear();
      for (const g of ["learning", "days", "saved", "choices"]) window.StudyAtlasChanges?.mark(g, "*", "clear");
      return true;
    } catch (error) {
      if (!lastRaw) {
        // With storage disabled, an explicit reset still clears tab-only answers.
        data = emptyData();
        lastChoices = Object.create(null);
        lastChoicesRaw = null;
        revision += 1;
        pendingAnswers.length = 0;
        pendingChecks.clear();
        pendingDays.clear();
        pendingLastChoices.clear();
      }
      console.error("学習記録を削除できませんでした。", error);
      return false;
    }
  }

  function normalizeLastChoiceEntry(entry, fallbackTime = 0) {
    if (Array.isArray(entry)) {
      const choice = typeof entry[0] === "string" ? entry[0].trim() : "";
      if (!choice) return null;
      const rawTime = Number(entry[1]);
      const time = Number.isFinite(rawTime) ? Math.max(0, rawTime) : fallbackTime;
      return [choice, time];
    }
    if (typeof entry === "string") {
      const choice = entry.trim();
      return choice ? [choice, fallbackTime] : null;
    }
    return null;
  }

  function loadLastChoices(raw) {
    const map = Object.create(null);
    try {
      lastChoicesRaw = raw === undefined ? localStorage.getItem(LAST_CHOICE_STORAGE_KEY) : raw;
      const parsed = JSON.parse(lastChoicesRaw || "null");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [questionId, rawEntry] of Object.entries(parsed)) {
          const id = String(questionId || "").trim();
          const fallbackTime = Number(data?.q?.[id]?.[3]) || 0;
          const normalized = normalizeLastChoiceEntry(rawEntry, fallbackTime);
          if (id && normalized) {
            map[id] = normalized;
          }
        }
      }
    } catch {
      // Ignore corrupt or unavailable last-choice cache.
    }
    return map;
  }

  function persistLastChoices() {
    try {
      if (window.StudyAtlasChanges?.writable() === false) return false;
      const raw = JSON.stringify(lastChoices);
      localStorage.setItem(LAST_CHOICE_STORAGE_KEY, raw);
      lastChoicesRaw = raw;
      return true;
    } catch {
      return false;
    }
  }

  function flushLastChoices() {
    if (!pendingLastChoices.size) return true;
    if (!persistLastChoices()) return false;
    for (const id of pendingLastChoices.keys()) {
      window.StudyAtlasChanges?.mark("choices", id);
    }
    pendingLastChoices.clear();
    return true;
  }

  function setLastChoice(questionId, choiceId, answeredAt = Date.now()) {
    const id = String(questionId || "").trim();
    const choice = typeof choiceId === "string" ? choiceId.trim() : "";
    if (!id || !choice) {
      return null;
    }
    const rawTime = Number(answeredAt);
    const time = Number.isFinite(rawTime) ? Math.max(0, rawTime) : Date.now();
    const entry = [choice, time];
    lastChoices[id] = entry;
    pendingLastChoices.set(id, entry);
    flushLastChoices();
    return choice;
  }

  function getLastChoice(questionId) {
    const id = String(questionId || "").trim();
    if (!id) {
      return null;
    }
    const entry = lastChoices[id];
    if (Array.isArray(entry) && typeof entry[0] === "string" && entry[0]) {
      return entry[0];
    }
    return typeof entry === "string" && entry ? entry : null;
  }

  const MAX_STREAK_DAY_DIFF = 4; // 0〜3日空いた場合は継続、4日以上空いた場合はリセット

  function getStreak(now = Date.now()) {
    const todayKey = toJapanDateKey(now);
    const todayDay = dateKeyToUtcDay(todayKey);
    const dates = [...new Set(data.d.filter((key) => isDateKey(key) && key <= todayKey))].sort();
    if (!dates.length) {
      return 0;
    }
    const latestDay = dateKeyToUtcDay(dates[dates.length - 1]);
    if (todayDay - latestDay > MAX_STREAK_DAY_DIFF) {
      return 0;
    }
    let streak = 1;
    for (let index = dates.length - 2; index >= 0; index -= 1) {
      const nextDay = dateKeyToUtcDay(dates[index + 1]);
      const currentDay = dateKeyToUtcDay(dates[index]);
      if (nextDay - currentDay > MAX_STREAK_DAY_DIFF) {
        break;
      }
      streak += 1;
    }
    return streak;
  }

  function dateKeyToUtcDay(dateKey) {
    const year = Number(dateKey.slice(0, 4));
    const month = Number(dateKey.slice(4, 6));
    const day = Number(dateKey.slice(6, 8));
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  }

  function getMutableRecord(questionId) {
    data.q[questionId] = normalizeRecord(data.q[questionId]);
    return data.q[questionId];
  }

  function addStudyDay(dateKey) {
    if (!data.d.includes(dateKey)) {
      pendingDays.add(dateKey);
      data.d.push(dateKey);
      data.d.sort();
    }
  }

  function persist(value) {
    try {
      if (window.StudyAtlasChanges?.writable() === false) return false;
      const raw = JSON.stringify(value);
      localStorage.setItem(STORAGE_KEY, raw);
      lastRaw = raw;
      return true;
    } catch (error) {
      console.error("学習記録を保存できませんでした。", error);
      return false;
    }
  }

  function toPublicRecord(record) {
    const normalized = normalizeRecord(record);
    return {
      attempts: normalized[0],
      correct: normalized[1],
      lastCorrect: normalized[2] === -1 ? null : normalized[2] === 1,
      answeredAt: normalized[3] || null,
      history: normalized[4],
      checked: normalized[5] === 1,
    };
  }

  function emptyPublicRecord() {
    return { attempts: 0, correct: 0, lastCorrect: null, answeredAt: null, history: "", checked: false };
  }

  function toJapanDateKey(timestamp) {
    const parts = Object.fromEntries(
      dateFormatter.formatToParts(new Date(timestamp)).map((part) => [part.type, part.value]),
    );
    return `${parts.year}${parts.month}${parts.day}`;
  }

  function shiftDateKey(dateKey, days) {
    const year = Number(dateKey.slice(0, 4));
    const month = Number(dateKey.slice(4, 6));
    const day = Number(dateKey.slice(6, 8));
    const shifted = new Date(Date.UTC(year, month - 1, day + days));
    return [shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate()]
      .map((value, index) => (index === 0 ? String(value) : String(value).padStart(2, "0")))
      .join("");
  }

  function isDateKey(value) {
    return /^\d{8}$/.test(String(value));
  }

  function percentage(correct, attempts) {
    return attempts ? Math.round((correct / attempts) * 100) : 0;
  }

  function toCount(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
  }
})();
