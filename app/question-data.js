(() => {
  "use strict";

  const questionUrl = new URL("../data/questions/completed_questions.json", globalThis.document?.currentScript?.src || window.location.href).href;
  const refreshInterval = 7 * 24 * 60 * 60 * 1000;
  const timestamps = new Map();

  // Coordinate the app and the map using the absolute data URL. Only the
  // validation time is stored here. The response stays in the HTTP cache.
  async function withCache(input, read, force = false) {
    const key = "studyAtlasCatalogChecked:v1:" + new URL(input, window.location.href).href;
    const run = async () => {
      let last = timestamps.get(key) || 0;
      try {
        const stored = Number(window.localStorage.getItem(key));
        if (Number.isFinite(stored) && stored > last) last = stored;
      } catch { /* Storage is optional. */ }
      const age = Date.now() - last;
      const reuse = !force && last > 0 && age >= 0 && age < refreshInterval;
      if (reuse) {
        timestamps.set(key, last);
        try {
          return await read("force-cache");
        } catch (error) {
          // Only bypass the cache for unusable content, never retry a network error here.
          if (!(error instanceof SyntaxError || error instanceof InvalidCatalog)) throw error;
        }
      }
      const result = await read(force || last ? "no-cache" : "default");
      const now = Date.now();
      timestamps.set(key, now);
      try { window.localStorage.setItem(key, String(now)); } catch { /* Optional. */ }
      return result;
    };
    const locks = globalThis.navigator?.locks;
    if (!locks) return run();
    let started = false;
    try {
      return await locks.request(key, () => {
        started = true;
        return run();
      });
    } catch (error) {
      if (started) throw error;
      return run();
    }
  }
  class InvalidCatalog extends TypeError {}
  const frame = window.frameElement;
  let pool = frame?.matches("iframe[data-reader-app-frame]") && frame.readerQuestionPool;
  let partial = false;
  let cachedQuestions = null;
  let pendingRequest = null;

  const load = () => {
    if (cachedQuestions) {
      return Promise.resolve(cachedQuestions);
    }
    if (pendingRequest) return pendingRequest;
    if (pool) {
      // The parent already started this request when the learner selected the card.
      // An older index or failed prefetch must never start an incomplete challenge.
      const ids = new URL(window.location.href).searchParams.get("challenge")?.split(",") ?? [];
      pendingRequest = Promise.resolve(pool).then(questions => {
        if (!Array.isArray(questions) || questions.length !== Number(frame.dataset.readerPoolSize)
          || !questions.every(q => q?.id && q.stem && Array.isArray(q.choices)
            && q.choices.some(c => c.choice_id === q.answer_choice_id))) return null;
        const available = new Set(questions.map(q => String(q.id)));
        return ids.length && ids.every(id => available.has(id)) ? questions : null;
      }).catch(() => null).then(questions => {
        pendingRequest = null;
        if (!questions) return requestLatestQuestions();
        partial = true;
        cachedQuestions = questions;
        return questions;
      });
      pool = null;
      return pendingRequest;
    }
    return requestLatestQuestions();
  };

  const refresh = () => requestLatestQuestions(true);

  async function download(cache) {
    const response = await fetch(questionUrl, { cache, signal: globalThis.AbortSignal?.timeout?.(30000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const questions = await response.json();
    if (!Array.isArray(questions) || !questions.length) {
      throw new InvalidCatalog("問題データの形式が正しくありません。");
    }
    return questions;
  }

  async function getCatalog(force) {
    const questions = await withCache(questionUrl, async cache => {
      const data = await download(cache);
      // A newly published shared link can refer to a question outside the old catalog.
      if (cache === "force-cache") {
        const ids = new URL(window.location.href).searchParams.get("challenge")?.split(",").filter(Boolean);
        if (ids?.length) {
          const available = new Set(data.map(q => String(q.id)));
          if (ids.some(id => !available.has(id))) throw new InvalidCatalog("共有問題のデータを確認します。");
        }
      }
      return data;
    }, force);
    partial = false;
    cachedQuestions = questions;
    return questions;
  }

  const requestLatestQuestions = (force = false) => {
    pendingRequest ??= getCatalog(force).finally(() => { pendingRequest = null; });
    return pendingRequest;
  };

  window.StudyAtlasQuestionData = Object.freeze({
    load,
    refresh,
    refreshInterval,
    withCache,
    InvalidCatalog,
    get checkedAt() { return timestamps.get("studyAtlasCatalogChecked:v1:" + questionUrl) || 0; },
    isPartial: () => partial,
    async loadCatalog() {
      const questions = await load();
      return partial ? requestLatestQuestions() : questions;
    },
    url: questionUrl,
  });
})();
