import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  APP_HISTORY_STATE_KEY,
  createAppHistoryController,
  mergeAppHistoryState,
} from "../app/app-history.js";

const appSource = readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const htmlSource = readFileSync(new URL("../app/index.html", import.meta.url), "utf8");

function createFakeBrowserWindow(initialUrl = "https://mei-chan-nel.com/info1-quiz-app/app/", initialState = null) {
  const entries = [{ state: initialState, url: initialUrl }];
  let index = 0;
  const listeners = new Map();
  const timers = new Map();
  let nextTimerId = 1;

  function parseUrl(target) {
    return new URL(target, entries[index].url);
  }

  function dispatchPopState() {
    const event = { state: entries[index].state };
    for (const handler of listeners.get("popstate") || []) {
      handler(event);
    }
  }

  const location = {
    get href() {
      return entries[index].url;
    },
    get pathname() {
      return new URL(entries[index].url).pathname;
    },
    get search() {
      return new URL(entries[index].url).search;
    },
    get hash() {
      return new URL(entries[index].url).hash;
    },
  };

  const history = {
    get length() {
      return entries.length;
    },
    get state() {
      return entries[index].state;
    },
    pushState(state, _title, url) {
      const nextUrl = url ? parseUrl(url).href : entries[index].url;
      entries.splice(index + 1);
      entries.push({ state: state ? structuredClone(state) : null, url: nextUrl });
      index = entries.length - 1;
    },
    replaceState(state, _title, url) {
      const nextUrl = url ? parseUrl(url).href : entries[index].url;
      entries[index] = { state: state ? structuredClone(state) : null, url: nextUrl };
    },
    go(delta) {
      const target = index + delta;
      if (target < 0 || target >= entries.length || target === index) return;
      index = target;
      dispatchPopState();
    },
    back() {
      this.go(-1);
    },
    forward() {
      this.go(1);
    },
  };

  const windowObj = {
    location,
    history,
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
    },
    removeEventListener(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    setTimeout(fn, delay) {
      const id = nextTimerId++;
      timers.set(id, { fn, delay });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    // Test helpers
    _entries: entries,
    _getIndex: () => index,
    _timers: timers,
    _flushTimers() {
      for (const [id, entry] of [...timers.entries()]) {
        timers.delete(id);
        entry.fn();
      }
    },
  };

  return windowObj;
}

test("browser back steps cleanly through record -> review list -> question -> similar and back to base", () => {
  const win = createFakeBrowserWindow();
  const events = [];
  const controller = createAppHistoryController({
    windowObj: win,
    onPopState: (detail) => events.push(detail),
  });

  controller.init({ view: "base" });
  assert.equal(controller.getCurrentDepth(), 0);
  assert.equal(win.history.state[APP_HISTORY_STATE_KEY].view, "base");

  controller.push({ view: "record" });
  controller.push({ view: "wrong" });
  controller.push({ view: "record-question", listView: "wrong", questionId: "q-1", mode: "practice" });
  controller.push(
    { view: "similar" },
    { url: "/info1-quiz-app/app/?challenge=q-2,q-3&source=similar" },
  );

  assert.equal(controller.getCurrentDepth(), 4);
  assert.equal(win.location.search, "?challenge=q-2,q-3&source=similar");

  // Browser back 1: similar -> record-question
  win.history.back();
  assert.equal(controller.getCurrentDepth(), 3);
  assert.equal(win.location.search, "");
  assert.equal(events.at(-1).direction, "back");
  assert.equal(events.at(-1).fromEntry.view, "similar");
  assert.equal(events.at(-1).toEntry.view, "record-question");

  // Browser back 2: record-question -> wrong
  win.history.back();
  assert.equal(controller.getCurrentDepth(), 2);
  assert.equal(events.at(-1).fromEntry.view, "record-question");
  assert.equal(events.at(-1).toEntry.view, "wrong");

  // Browser back 3: wrong -> record
  win.history.back();
  assert.equal(controller.getCurrentDepth(), 1);
  assert.equal(events.at(-1).fromEntry.view, "wrong");
  assert.equal(events.at(-1).toEntry.view, "record");

  // Browser back 4: record -> base
  win.history.back();
  assert.equal(controller.getCurrentDepth(), 0);
  assert.equal(events.at(-1).fromEntry.view, "record");
  assert.equal(events.at(-1).toEntry.view, "base");
  assert.equal(win._getIndex(), 0);

  // Browser forward restores view direction
  win.history.forward();
  assert.equal(controller.getCurrentDepth(), 1);
  assert.equal(events.at(-1).direction, "forward");
  assert.equal(events.at(-1).toEntry.view, "record");
});

test("in-page back buttons synchronize browser history pointer without leaving stray entries", () => {
  const win = createFakeBrowserWindow();
  const popEvents = [];
  const fallbackCalls = [];
  const controller = createAppHistoryController({
    windowObj: win,
    onPopState: (detail) => popEvents.push(detail),
  });

  controller.init({ view: "base" });
  controller.push({ view: "record" });
  controller.push({ view: "checked" });
  assert.equal(win._getIndex(), 2);

  // Clicking in-page "学習記録に戻る"
  const usedHistory1 = controller.backOrFallback(() => fallbackCalls.push("to-record"));
  assert.equal(usedHistory1, true);
  assert.equal(win._getIndex(), 1);
  assert.equal(controller.getCurrentDepth(), 1);
  assert.deepEqual(fallbackCalls, ["to-record"]);
  assert.equal(popEvents.length, 0);

  // Clicking in-page "元のページに戻る"
  const usedHistory2 = controller.backOrFallback(() => fallbackCalls.push("to-base"));
  assert.equal(usedHistory2, true);
  assert.equal(win._getIndex(), 0);
  assert.equal(controller.getCurrentDepth(), 0);
  assert.deepEqual(fallbackCalls, ["to-record", "to-base"]);
  assert.equal(popEvents.length, 0);

  // At depth 0, backOrFallback runs fallback directly without calling history.back()
  const usedHistory3 = controller.backOrFallback(() => fallbackCalls.push("direct-fallback"));
  assert.equal(usedHistory3, false);
  assert.equal(win._getIndex(), 0);
  assert.deepEqual(fallbackCalls, ["to-record", "to-base", "direct-fallback"]);
});

test("direct ?view=record entry starts at depth 0 so browser back leaves app while in-page back falls back", () => {
  const win = createFakeBrowserWindow("https://mei-chan-nel.com/info1-quiz-app/app/?view=record");
  const popEvents = [];
  const controller = createAppHistoryController({
    windowObj: win,
    onPopState: (detail) => popEvents.push(detail),
  });

  controller.init({ view: "record", direct: true });
  assert.equal(controller.getCurrentDepth(), 0);
  assert.equal(controller.getCurrentEntry().view, "record");

  // Pushing a review list from direct ?view=record allows browser back to return to record
  controller.push({ view: "solved" });
  assert.equal(controller.getCurrentDepth(), 1);
  win.history.back();
  assert.equal(controller.getCurrentDepth(), 0);
  assert.equal(popEvents.length, 1);
  assert.equal(popEvents[0].fromEntry.view, "solved");
  assert.equal(popEvents[0].toEntry.view, "record");

  // Clicking in-page "元のページに戻る" at depth 0 does not trap history
  let returned = false;
  const usedHistory = controller.backOrFallback(() => {
    returned = true;
    controller.replace({ view: "base" }, { url: "/info1-quiz-app/app/" });
  });
  assert.equal(usedHistory, false);
  assert.equal(returned, true);
  assert.equal(controller.getCurrentEntry().view, "base");
  assert.equal(win.location.search, "");
});

test("coexists with atlasReader history entries at the same app depth", () => {
  const win = createFakeBrowserWindow();
  const popEvents = [];
  const controller = createAppHistoryController({
    windowObj: win,
    onPopState: (detail) => popEvents.push(detail),
  });

  controller.init({ view: "base" });
  // Simulate content-reader.js pushing an article entry while preserving existing state
  win.history.pushState(
    { ...win.history.state, atlasReader: { session: 1, point: 1, back: 0 } },
    "",
    "/terms/cpu/",
  );
  assert.equal(win._getIndex(), 1);

  // Returning from atlasReader fires popstate with same app depth (0) -> must be ignored
  win.history.back();
  assert.equal(popEvents.length, 0);
  assert.equal(controller.getCurrentDepth(), 0);

  // Pushing a new app view drops stale atlasReader key while preserving unrelated keys
  const merged = mergeAppHistoryState(
    { customKey: "keep", atlasReader: { session: 1 } },
    { session: "s", depth: 1, view: "record" },
    { dropAtlasReader: true },
  );
  assert.equal(merged.customKey, "keep");
  assert.equal("atlasReader" in merged, false);
  assert.equal(merged[APP_HISTORY_STATE_KEY].view, "record");
});

test("goToDepth unwinds multiple layers cleanly and reader-iframe disabled mode is a safe no-op", () => {
  const win = createFakeBrowserWindow();
  const controller = createAppHistoryController({ windowObj: win });
  controller.init({ view: "base" });
  controller.push({ view: "record" });
  controller.push({ view: "wrong" });
  controller.push({ view: "record-question", listView: "wrong", questionId: "q-9", mode: "practice" });

  const recordDepth = controller.findLastDepth((entry) => entry.view === "record");
  assert.equal(recordDepth, 1);

  let settledDetail = null;
  controller.goToDepth(recordDepth, (detail) => {
    settledDetail = detail;
  });
  assert.equal(controller.getCurrentDepth(), 1);
  assert.equal(win._getIndex(), 1);
  assert.equal(settledDetail.toEntry.view, "record");

  // Disabled mode (e.g., reader iframe) never mutates browser history via pushState/back
  const iframeWin = createFakeBrowserWindow();
  const disabledController = createAppHistoryController({
    windowObj: iframeWin,
    enabled: false,
  });
  disabledController.init({ view: "base" });
  disabledController.push({ view: "record" });
  assert.equal(iframeWin.history.length, 1);
  let fallbackRan = false;
  assert.equal(disabledController.backOrFallback(() => { fallbackRan = true; }), false);
  assert.equal(fallbackRan, true);
});

test("app.js wires all in-app back buttons and view transitions through appHistory", () => {
  assert.match(htmlSource, /<link rel="modulepreload" href="\.\/app-history\.js\?v=\d+" \/>/);
  assert.match(appSource, /import \{ createAppHistoryController \} from "\.\/app-history\.js\?v=\d+";/);
  assert.match(appSource, /const appHistory = createAppHistoryController\(\{[\s\S]*?enabled: !readerFrame,[\s\S]*?onPopState: handleAppHistoryPopState,/);
  assert.match(appSource, /recordBackButton\.addEventListener\("click", requestReturnFromLearningRecord\);/);
  assert.match(appSource, /recordBottomBackButton\.addEventListener\("click", requestReturnFromLearningRecord\);/);
  assert.match(appSource, /wrongBackButton\.addEventListener\("click", requestReturnToLearningRecord\);/);
  assert.match(appSource, /wrongBottomBackButton\.addEventListener\("click", requestReturnToLearningRecord\);/);
  assert.match(appSource, /checkedBackButton\.addEventListener\("click", requestReturnToLearningRecord\);/);
  assert.match(appSource, /checkedBottomBackButton\.addEventListener\("click", requestReturnToLearningRecord\);/);
  assert.match(appSource, /solvedBackButton\.addEventListener\("click", requestReturnToLearningRecord\);/);
  assert.match(appSource, /solvedBottomBackButton\.addEventListener\("click", requestReturnToLearningRecord\);/);
  assert.match(appSource, /requestReturnToRecordQuestionList\("review"\)/);
  assert.match(appSource, /requestReturnToRecordQuestionList\("practice"\)/);
  assert.match(appSource, /updateSimilarChallengeUrl\(selectedQuestionIds, \{ push: true \}\)/);
  assert.match(appSource, /appHistory\.push\(\{ view: "record" \}\)/);
  assert.match(appSource, /appHistory\.push\(\{ view: listView \}\)/);
  assert.match(appSource, /appHistory\.push\(\{\s*view: "record-question"/);
});
