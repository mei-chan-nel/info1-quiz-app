import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../app/question-data.js", import.meta.url), "utf8");

function createContext(fetchImplementation, frameElement, options = {}) {
  const window = {
    frameElement,
    localStorage: options.storage,
    location: { href: "https://example.test/info1-quiz-app/app/?challenge=q-1" },
  };
  const context = vm.createContext({
    URL,
    TypeError,
    Date: { now: options.now ?? Date.now },
    fetch: fetchImplementation,
    window,
  });
  vm.runInContext(source, context, { filename: "question-data.js" });
  return context.window.StudyAtlasQuestionData;
}

test("concurrent consumers share one fetch, one JSON parse, and one cached array", async () => {
  let fetchCount = 0;
  let parseCount = 0;
  const questions = [{ id: "q-1" }];
  const loader = createContext(async () => {
    fetchCount += 1;
    return {
      ok: true,
      async json() {
        parseCount += 1;
        return questions;
      },
    };
  });

  const [forApp, forIssueReport] = await Promise.all([loader.load(), loader.load()]);
  const cached = await loader.load();

  assert.equal(fetchCount, 1);
  assert.equal(parseCount, 1);
  assert.equal(forApp, forIssueReport);
  assert.equal(forApp, cached);
  assert.deepEqual(forApp, questions);
});

test("refresh performs one HTTP revalidation and replaces the cached array", async () => {
  let fetchCount = 0;
  const cacheModes = [];
  const loader = createContext(async (_url, init) => {
    fetchCount += 1;
    cacheModes.push(init.cache);
    const questions = fetchCount === 1 ? [{ id: "old" }] : [{ id: "old" }, { id: "new" }];
    return { ok: true, async json() { return questions; } };
  });

  assert.deepEqual(await loader.load(), [{ id: "old" }]);
  const [firstConsumer, secondConsumer] = await Promise.all([loader.refresh(), loader.refresh()]);
  assert.equal(fetchCount, 2);
  assert.deepEqual(cacheModes, ["default", "no-cache"]);
  assert.equal(firstConsumer, secondConsumer);
  assert.deepEqual(await loader.load(), [{ id: "old" }, { id: "new" }]);
});

test("a failed request clears the pending Promise so the next call can retry", async () => {
  let fetchCount = 0;
  const loader = createContext(async () => {
    fetchCount += 1;
    if (fetchCount === 1) {
      throw new Error("temporary failure");
    }
    return { ok: true, async json() { return [{ id: "q-2" }]; } };
  });

  await assert.rejects(loader.load(), /temporary failure/);
  assert.deepEqual(await loader.load(), [{ id: "q-2" }]);
  assert.equal(fetchCount, 2);
});

test("a failed refresh keeps the last valid cached questions", async () => {
  let fetchCount = 0;
  const original = [{ id: "still-valid" }];
  const loader = createContext(async () => {
    fetchCount += 1;
    if (fetchCount === 2) {
      throw new Error("refresh failed");
    }
    return { ok: true, async json() { return original; } };
  });

  assert.equal(await loader.load(), original);
  await assert.rejects(loader.refresh(), /refresh failed/);
  assert.equal(await loader.load(), original);
  assert.equal(fetchCount, 2);
});

test("an empty catalog allows a new request instead of caching an unusable result", async () => {
  const answers = [[], [{ id: "q-1" }]];
  const loader = createContext(async () => ({ ok: true, json: async () => answers.shift() }));
  await assert.rejects(loader.load(), TypeError);
  assert.deepEqual(await loader.load(), [{ id: "q-1" }]);
});

const readerQuestion = { id: "q-1", stem: "Example", answer_choice_id: "a", choices: [{ choice_id: "a" }] };
const readerFrame = readerQuestionPool => ({
  matches: selector => selector === "iframe[data-reader-app-frame]",
  dataset: { readerPoolSize: "1" },
  readerQuestionPool,
});

test("the selected pool serves startup and reports, with a single full-catalog upgrade on demand", async () => {
  const small = [readerQuestion];
  const all = [...small, { id: "q-2" }];
  let requests = 0;
  const loader = createContext(async () => {
    requests++;
    return { ok: true, json: async () => all };
  }, readerFrame(Promise.resolve(small)));
  const [startup, quiz, report] = await Promise.all([loader.load(), loader.load(), loader.load()]);
  assert.equal(startup, small);
  assert.equal(quiz, small);
  assert.equal(report, small);
  assert.equal(loader.isPartial(), true);
  assert.equal(requests, 0);
  const [record, similar] = await Promise.all([loader.loadCatalog(), loader.loadCatalog()]);
  assert.equal(record, all);
  assert.equal(similar, all);
  assert.equal(await loader.load(), all);
  assert.equal(loader.isPartial(), false);
  assert.equal(requests, 1);
});

test("unusable reader pools fall back to one shared catalog request", async () => {
  for (const pool of [null, [], [{}], [{ ...readerQuestion, id: "wrong-id" }], [readerQuestion, readerQuestion]]) {
    let requests = 0;
    const loader = createContext(async () => {
      requests++;
      return { ok: true, json: async () => [readerQuestion] };
    }, readerFrame(Promise.resolve(pool)));
    const [first, second] = await Promise.all([loader.load(), loader.load()]);
    assert.equal(first, second);
    assert.equal(first[0].id, "q-1");
    assert.equal(requests, 1);
    assert.equal(loader.isPartial(), false);
  }
});

test("failed full-catalog upgrades keep the reader questions and can be retried", async () => {
  const pool = [readerQuestion];
  let requests = 0;
  const loader = createContext(async () => {
    if (++requests === 1) throw Error("offline");
    return { ok: true, json: async () => [...pool, { id: "q-2" }] };
  }, readerFrame(Promise.resolve(pool)));
  await assert.rejects(loader.loadCatalog(), /offline/);
  assert.equal(await loader.load(), pool);
  assert.equal(loader.isPartial(), true);
  assert.equal((await loader.loadCatalog()).length, 2);
  assert.equal(loader.isPartial(), false);
});

test("catalog checks are seven days apart across page loads, with no sliding expiry", async () => {
  const modes = [];
  const stored = new Map();
  let now = 10000;
  const open = () => createContext(async (_, {cache}) => {
    modes.push(cache);
    return {ok: true, json: async () => [{id: "q-1"}]};
  }, null, {
    now: () => now,
    storage: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) },
  });
  const first = open();
  await first.load();
  assert.equal(first.refreshInterval, 7 * 86400000);
  now += first.refreshInterval - 1;
  const within = open();
  await within.load();
  assert.equal(within.checkedAt, first.checkedAt);
  now++;
  const expired = open();
  await expired.load();
  await new Promise(done => setImmediate(done));
  assert.equal(expired.checkedAt, now);
  assert.deepEqual(modes, ["default", "force-cache", "only-if-cached", "no-cache"]);
});

test("a challenge absent from the cached catalog triggers one immediate revalidation", async () => {
  const modes = [];
  const loader = createContext(async (_, { cache }) => {
    modes.push(cache);
    return {ok: true, json: async () => [{id: cache === "no-cache" ? "q-1" : "other"}]};
  }, null, {now: () => 4000, storage: {getItem: () => "1000", setItem() { throw Error("blocked"); }}});
  const [one, two] = await Promise.all([loader.load(), loader.load()]);
  assert.equal(one, two);
  assert.equal(one[0].id, "q-1");
  assert.deepEqual(modes, ["force-cache", "no-cache"]);
});

test("expired data is usable during a slow check and a missing cached body is downloaded once", async () => {
  for (const hit of [true, false]) {
    let resolve;
    const network = new Promise(done => { resolve = done; });
    const calls = [];
    const loader = createContext(async (_, {cache, mode}) => {
      calls.push(cache);
      assert.equal(mode, "same-origin");
      if (cache === "only-if-cached") return {ok: hit, json: async () => [{id: "q-1", old: true}]};
      await network;
      return {ok: true, json: async () => [{id: "q-1"}]};
    }, null, {now: () => 8 * 86400000, storage: {getItem: () => "1000", setItem() {}}});
    const initial = loader.load();
    if (hit) assert.equal((await initial)[0].old, true);
    resolve();
    await initial;
    if (hit) await new Promise(done => setImmediate(done));
    assert.equal((await loader.load())[0].old, undefined);
    assert.deepEqual(calls, ["only-if-cached", "no-cache"]);
  }
});

test("preload skips fetching when navigator.connection.saveData is true", async () => {
  let fetches = 0;
  const loaderWithSaveData = (() => {
    const window = { location: { href: "https://example.test/info1-quiz-app/app/" } };
    const context = vm.createContext({
      URL,
      TypeError,
      Date,
      navigator: { connection: { saveData: true } },
      fetch: async () => { fetches++; return { ok: true, json: async () => [{ id: "q-1" }] }; },
      window,
    });
    vm.runInContext(source, context, { filename: "question-data.js" });
    return context.window.StudyAtlasQuestionData;
  })();
  assert.equal(await loaderWithSaveData.preload(), null);
  assert.equal(fetches, 0);

  const loaderNormal = (() => {
    const window = { location: { href: "https://example.test/info1-quiz-app/app/" } };
    const context = vm.createContext({
      URL,
      TypeError,
      Date,
      navigator: { connection: { saveData: false } },
      fetch: async () => { fetches++; return { ok: true, json: async () => [{ id: "q-1" }] }; },
      window,
    });
    vm.runInContext(source, context, { filename: "question-data.js" });
    return context.window.StudyAtlasQuestionData;
  })();
  assert.deepEqual(await loaderNormal.preload(), [{ id: "q-1" }]);
  assert.equal(fetches, 1);
});

