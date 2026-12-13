(() => {
  "use strict";

  const questionUrl = new URL("../data/questions/completed_questions.json", window.location.href).href;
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

  const refresh = () => requestLatestQuestions();

  const requestLatestQuestions = () => {
    if (pendingRequest) {
      return pendingRequest;
    }

    // Allow the browser to reuse the body after validating it with the server.
    pendingRequest = fetch(questionUrl, { cache: "no-cache", signal: globalThis.AbortSignal?.timeout?.(30000) })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json();
      })
      .then((questions) => {
        if (!Array.isArray(questions) || !questions.length) {
          throw new TypeError("問題データの形式が正しくありません。");
        }
        partial = false;
        cachedQuestions = questions;
        return cachedQuestions;
      })
      .finally(() => {
        pendingRequest = null;
      });
    return pendingRequest;
  };

  window.StudyAtlasQuestionData = Object.freeze({
    load,
    refresh,
    isPartial: () => partial,
    async loadCatalog() {
      const questions = await load();
      return partial ? requestLatestQuestions() : questions;
    },
    url: questionUrl,
  });
})();
