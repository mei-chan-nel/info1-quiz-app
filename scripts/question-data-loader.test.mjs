import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../app/question-data.js", import.meta.url), "utf8");

function createContext(fetchImplementation, frameElement) {
  const window = {
    frameElement,
    location: { href: "https://example.test/info1-quiz-app/app/?challenge=q-1" },
  };
  const context = vm.createContext({
    URL,
    TypeError,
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
  assert.deepEqual(cacheModes, ["no-cache", "no-cache"]);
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
