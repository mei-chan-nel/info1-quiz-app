(() => {
  "use strict";

  const questionUrl = new URL("../data/questions/completed_questions.json?v=249a5ca49d", globalThis.document?.currentScript?.src ||
    (globalThis.document ? new URL("/info1-quiz-app/app/", window.location.href) : window.location.href)).href;
  const refreshInterval = 7 * 24 * 60 * 60 * 1000;
  const timestamps = new Map();

  // Coordinate the app and the map using the absolute data URL. Only the
  // validation time is stored here. The response stays in the HTTP cache.
  const updates = new Map();
  async function withCache(input, read, force = false, updated) {
    const key = "studyAtlasCatalogChecked:v1:" + new URL(input, window.location.href).href;
    const lastCheck = () => {
      let last = timestamps.get(key) || 0;
      try {
        const stored = Number(window.localStorage.getItem(key));
        if (Number.isFinite(stored) && stored > last) last = stored;
      } catch { /* Storage is optional. */ }
      return last;
    };
    const run = async () => {
      const last = lastCheck();
      const age = Date.now() - last;
      if (!force && last > 0 && age >= 0 && age < refreshInterval) {
        timestamps.set(key, last);
        try {
          return await read("force-cache");
        } catch (error) {
          if (!(error instanceof SyntaxError || error instanceof InvalidCatalog)) throw error;
        }
      }
      const result = await read(force || last ? "no-cache" : "default");
      const now = Date.now();
      timestamps.set(key, now);
      try { window.localStorage.setItem(key, String(now)); } catch { /* Optional. */ }
      return result;
    };
    const refresh = async () => {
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
    };
    // Read without a network lock first. A miss never downloads the file,
    // even when another tab is already checking its server copy.
    const last = lastCheck();
    if (!force && last > 0 && Date.now() - last >= refreshInterval) {
      try {
        const previous = await read("only-if-cached");
        timestamps.set(key, last);
        if (!updates.has(key)) {
          const task = refresh().finally(() => updates.delete(key));
          updates.set(key, task);
          task.then(updated, () => {});
        }
        return previous;
      } catch { /* Evicted, incompatible or unsupported cache. */ }
    }
    return refresh();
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

  const catalogKey = "studyAtlasCatalogChecked:v1:" + questionUrl;
  const refresh = () => updates.get(catalogKey) ?? requestLatestQuestions(true);

  async function download(cache, priority = "auto") {
    const response = await fetch(questionUrl, { cache, mode: "same-origin", priority, signal: globalThis.AbortSignal?.timeout?.(30000) });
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
      if (cache === "force-cache" || cache === "only-if-cached") {
        const ids = new URL(window.location.href).searchParams.get("challenge")?.split(",").filter(Boolean);
        if (ids?.length) {
          const available = new Set(data.map(q => String(q.id)));
          if (ids.some(id => !available.has(id))) throw new InvalidCatalog("共有問題のデータを確認します。");
        }
      }
      return data;
    }, force, fresh => {
      cachedQuestions = fresh;
      window.dispatchEvent?.(new CustomEvent("atlas:catalog-updated", { detail: fresh }));
    });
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
    get checkedAt() { return timestamps.get(catalogKey) || 0; },
    // Used only from the portal's idle warm-up, never for a reader pool.
    async preload() {
      if (globalThis.navigator?.connection?.saveData) return null;
      return withCache(questionUrl, cache => download(cache, "low"));
    },
    isPartial: () => partial,
    async loadCatalog() {
      const questions = await load();
      return partial ? requestLatestQuestions() : questions;
    },
    url: questionUrl,
  });
})();
