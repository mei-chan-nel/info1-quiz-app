import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const appSource = readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const htmlSource = readFileSync(new URL("../app/index.html", import.meta.url), "utf8");
const issueReportSource = readFileSync(new URL("../app/issue-report.js", import.meta.url), "utf8");

function extractFunction(name) {
  const start = appSource.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} should exist`);
  const paramsStart = appSource.indexOf("(", start);
  let paramDepth = 0;
  let paramsEnd = -1;
  for (let index = paramsStart; index < appSource.length; index += 1) {
    const ch = appSource[index];
    if (ch === "(") paramDepth += 1;
    else if (ch === ")") {
      paramDepth -= 1;
      if (paramDepth === 0) {
        paramsEnd = index;
        break;
      }
    }
  }
  const bodyStart = appSource.indexOf("{", paramsEnd);
  let depth = 0;
  for (let index = bodyStart; index < appSource.length; index += 1) {
    const ch = appSource[index];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return appSource.slice(start, index + 1);
      }
    }
  }
  throw new Error(`Could not find end of function ${name}`);
}

test("resolveRecordSummarySelectedChoice matches latest choice, infers correct choice on legacy hits, and ignores stale mismatches", () => {
  const fnSource = extractFunction("resolveRecordSummarySelectedChoice");
  const findChoiceSource = extractFunction("findChoice");
  const lastChoices = new Map();
  const learningRecord = {
    getLastChoice: (id) => lastChoices.get(String(id)) ?? null,
  };
  const resolveChoice = new Function(
    "learningRecord",
    `${findChoiceSource}\n${fnSource}\nreturn resolveRecordSummarySelectedChoice;`,
  )(learningRecord);

  const question = {
    id: "q1",
    answer_choice_id: "cA",
    choices: [
      { choice_id: "cA", text: "A" },
      { choice_id: "cB", text: "B" },
      { choice_id: "cC", text: "C" },
    ],
  };
  const correctChoice = question.choices[0];

  // Wrong answer with recorded wrong choice -> highlights the chosen wrong option.
  lastChoices.set("q1", "cB");
  assert.equal(
    resolveChoice(question, { lastCorrect: false }, correctChoice)?.choice_id,
    "cB",
  );

  // Correct answer with recorded correct choice -> highlights the correct option.
  lastChoices.set("q1", "cA");
  assert.equal(
    resolveChoice(question, { lastCorrect: true }, correctChoice)?.choice_id,
    "cA",
  );

  // Legacy correct answer without stored choice -> infers correctChoice.
  lastChoices.delete("q1");
  assert.equal(
    resolveChoice(question, { lastCorrect: true }, correctChoice)?.choice_id,
    "cA",
  );

  // Legacy wrong answer without stored choice -> returns null (shows 正答 marker + 不正解 badge).
  assert.equal(
    resolveChoice(question, { lastCorrect: false }, correctChoice),
    null,
  );

  // Stale mismatch after cross-device sync (lastChoice is wrong, latest result is correct) -> infers correctChoice.
  lastChoices.set("q1", "cB");
  assert.equal(
    resolveChoice(question, { lastCorrect: true }, correctChoice)?.choice_id,
    "cA",
  );

  // Stale mismatch (lastChoice is correct, latest result is wrong) -> returns null rather than mislabeling correct option.
  lastChoices.set("q1", "cA");
  assert.equal(
    resolveChoice(question, { lastCorrect: false }, correctChoice),
    null,
  );
});

test("wrongView and solvedView render summary-style cards while checkedView retains compact review list", () => {
  assert.match(htmlSource, /class="record-question-list summary-list" id="wrongQuestionList"/);
  assert.match(htmlSource, /class="record-question-list summary-list" id="solvedQuestionList"/);
  assert.match(htmlSource, /class="record-question-list" id="checkedQuestionList"/);

  const renderWrong = extractFunction("renderWrongQuestions");
  const renderSolved = extractFunction("renderSolvedQuestions");
  const renderChecked = extractFunction("renderCheckedQuestions");
  const renderSummaryList = extractFunction("renderRecordSummaryList");

  assert.match(renderWrong, /renderRecordSummaryList\(/);
  assert.match(renderSolved, /renderRecordSummaryList\(/);
  assert.match(renderChecked, /renderRecordQuestionList\(/);

  // Summary card structure mirrors renderSummary.
  assert.match(renderSummaryList, /item\.className = "summary-item";/);
  assert.match(renderSummaryList, /renderChatGPTExplanationAction\(\)/);
  assert.match(renderSummaryList, /renderQuestionCheckButton\(question\.id\)/);
  assert.match(renderSummaryList, /renderSummarySimilarAction\(question\.id\)/);
  assert.match(renderSummaryList, /renderOutOfScopeReportAction\(question, \{ available: apiAvailable \}\)/);
  assert.match(renderSummaryList, /renderChoiceStats\(question, selectedChoice, correctChoice,/);
  assert.match(renderSummaryList, /renderSummaryExplanation\(question, selectedChoice, correctChoice\)/);
  assert.match(renderSummaryList, /renderSummarySourceNote\(question\)/);

  // Latest choice stats and term guides are loaded for wrongView and solvedView.
  assert.match(extractFunction("showWrongQuestions"), /prepareTermGuides\(\)/);
  assert.match(extractFunction("showWrongQuestions"), /loadRecordChoiceStats\(pageIds\)/);
  assert.match(extractFunction("showSolvedQuestions"), /prepareTermGuides\(\)/);
  assert.match(extractFunction("showSolvedQuestions"), /loadRecordChoiceStats\(pageIds\)/);

  // Similar challenge return supports record-list views.
  assert.match(extractFunction("captureSimilarSourceViewState"), /view: "record-list"/);
  assert.match(extractFunction("restoreSimilarSourceContext"), /restoreRecordListFromSimilar\(returnContext\)/);

  // issue-report.js observes wrongQuestionList and solvedQuestionList as well.
  assert.match(issueReportSource, /#wrongQuestionList/);
  assert.match(issueReportSource, /#solvedQuestionList/);
});
