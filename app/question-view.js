const TEXT = Object.freeze({
  correct: "正解",
  incorrect: "不正解",
  answer: "正答",
  selected: "選んだ選択肢",
  unanswered: "未解答",
});

function element(tag, className, id) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (id) node.id = id;
  return node;
}

export function createQuizProgress(container) {
  container.classList.add("quiz-progress");
  const label = element("div", "progress-label");
  const text = element("strong", "", "progressText");
  const status = element("span", "", "setStatus");
  label.append(text, status);

  const track = element("div", "progress-track");
  const fill = element("div", "progress-fill", "progressFill");
  track.setAttribute("aria-hidden", "true");
  track.append(fill);
  container.replaceChildren(label, track);
  return { text, status, fill };
}

export function createQuestionView(onSelect) {
  const content = element("div", "quiz-question-content");
  const stem = element("p", "stem", "questionStem");
  const choices = element("div", "choices", "choices");
  const source = element("p", "question-source", "questionSource");

  const resultPanel = element("section", "result-panel", "resultPanel");
  resultPanel.hidden = true;
  const heading = element("div", "result-heading");
  const mark = element("span", "result-mark", "resultMark");
  mark.setAttribute("aria-hidden", "true");
  const title = element("strong", "", "resultTitle");
  heading.append(mark, title);
  const answer = element("p", "", "resultText");
  const explanation = element("div", "explanation", "explanation");
  resultPanel.append(heading, answer, explanation);
  const earlyActions = element("div", "quiz-actions quiz-early-actions", "earlyActions");
  earlyActions.hidden = true;
  content.append(stem, choices, source, earlyActions, resultPanel);

  function renderQuestion(question, stemContent = [question?.stem ?? ""]) {
    resultPanel.hidden = true;
    stem.replaceChildren(...stemContent);
    choices.replaceChildren(...(question?.choices ?? []).map((choice) => {
      const button = element("button", "choice-button");
      button.type = "button";
      button.dataset.choiceId = choice.choice_id;
      button.setAttribute("aria-pressed", "false");
      const label = element("span", "choice-label");
      label.textContent = choice.displayLabel;
      const text = element("span", "choice-text");
      text.append(...(choice.content ?? [choice.text ?? ""]));
      button.append(label, text);
      button.addEventListener("click", () => onSelect(choice.choice_id));
      return button;
    }));
    const sourceText = question ? question.source ?? formatSourceNote(question) : "";
    source.textContent = sourceText ? `出典：${sourceText}` : "";
    source.hidden = !sourceText;
  }

  function showResult(question, selectedChoice, correctChoice, { review = false, explanationContent } = {}) {
    const selectedId = selectedChoice?.choice_id;
    const correctId = correctChoice?.choice_id;
    const isCorrect = Boolean(correctChoice && selectedId === correctId);
    for (const button of choices.querySelectorAll(".choice-button")) {
      button.disabled = true;
      if (review) continue;
      const id = button.dataset.choiceId;
      button.setAttribute("aria-pressed", String(id === selectedId));
      button.classList.toggle("correct", id === correctId);
      button.classList.toggle("incorrect", id === selectedId && id !== correctId);
    }

    mark.textContent = review ? "✓" : isCorrect ? "○" : "!";
    mark.className = `result-mark ${review || isCorrect ? "right" : "wrong"}`;
    title.textContent = review ? "正答と解説" : isCorrect ? TEXT.correct : TEXT.incorrect;
    answer.hidden = explanationContent === undefined && shouldShowChoiceReasonList(question);
    answer.textContent = answer.hidden ? "" : `${TEXT.answer}: ${formatChoice(correctChoice)}`;
    explanation.replaceChildren(...(explanationContent ?? [buildExplanation(question, selectedChoice, correctChoice)]));
    resultPanel.hidden = false;
  }

  return { content, stem, resultPanel, earlyActions, renderQuestion, showResult };
}

export function formatSourceNote(question) {
  const source = normalizeSourceDisplay(question.source_display);
  if (!source) {
    return "";
  }

  const suffix = getSourceSuffix(question, source);
  return suffix ? `${source}${suffix}` : source;
}

function normalizeSourceDisplay(value) {
  let source = String(value || "").trim();
  if (!source) {
    return "";
  }

  const legacyIpMatch = source.match(/^ip_2011h23_special_all_q(\d{3})$/);
  if (legacyIpMatch) {
    return `ITパスポート試験 H23特別試験 問${Number(legacyIpMatch[1])}`;
  }

  source = source
    .replace(/^ITパスポート(?=[HR])/, "ITパスポート試験 ")
    .replace(/^基本情報技術者(?=[HR])/, "基本情報技術者試験 ")
    .replace(/^応用情報技術者(?=[HR])/, "応用情報技術者試験 ")
    .replace(/^情報セキュリティマネジメント(?=[HR])/, "情報セキュリティマネジメント試験 ")
    .replace(/^共通テスト(?=[HR])/, "大学入学共通テスト ")
    .replace(/([春秋]期)午前/g, "$1 午前")
    .replace(/\s+/g, " ")
    .trim();

  return source;
}

function getSourceSuffix(question, normalizedSource) {
  const isAdapted = question["改題"] === true;
  const isCommonTest = normalizedSource.includes("大学入学共通テスト");
  if (isCommonTest && !isAdapted) {
    return "（抜粋）";
  }
  if (isAdapted) {
    return "（改題）";
  }
  return "";
}

export function formatChoice(choice) {
  if (!choice) {
    return TEXT.unanswered;
  }
  return `${choice.displayLabel} ${choice.text}`;
}

export function buildExplanation(question, selectedChoice, correctChoice) {
  if (shouldShowChoiceReasonList(question)) {
    return buildChoiceReasonListExplanation(question, selectedChoice, correctChoice);
  }

  return buildSimpleExplanation(question, selectedChoice, correctChoice);
}

function buildSimpleExplanation(question, selectedChoice, correctChoice) {
  const general = String(question.explanation || "").trim();
  const parts = [];
  if (general) {
    parts.push(general);
  }

  if (
    selectedChoice &&
    correctChoice &&
    selectedChoice.choice_id !== correctChoice.choice_id &&
    selectedChoice.explanation
  ) {
    parts.push(`${TEXT.selected}: ${String(selectedChoice.explanation).trim()}`);
  }

  const correctExplanation = String(correctChoice?.explanation || "").trim();
  if (correctExplanation && correctExplanation !== general) {
    parts.push(`${TEXT.answer}: ${correctExplanation}`);
  }

  return parts.join("\n\n");
}

function buildChoiceReasonListExplanation(question, selectedChoice, correctChoice) {
  const general = normalizeExplanationText(question.explanation);
  const correctExplanation = normalizeExplanationText(correctChoice?.explanation);
  const correctReason = correctExplanation || general;
  const answerLabel =
    selectedChoice && correctChoice && selectedChoice.choice_id === correctChoice.choice_id
      ? TEXT.correct
      : TEXT.answer;
  const answerLines = [`${answerLabel}: ${formatChoice(correctChoice)}`];
  if (correctReason) {
    answerLines.push(correctReason);
  }
  const parts = [answerLines.join("\n")];
  if (general && general !== correctReason) {
    parts.push(general);
  }

  const wrongChoiceLines = [...question.choices]
    .sort(compareByDisplayLabel)
    .filter((choice) => choice.choice_id !== correctChoice?.choice_id)
    .map((choice) => {
      const selectedMarker =
        selectedChoice?.choice_id === choice.choice_id ? "（あなたの選択）" : "";
      const reason = normalizeExplanationText(choice.explanation) || "この選択肢は正答ではない。";
      return `${choice.displayLabel}：${selectedMarker}${reason}`;
    });

  if (wrongChoiceLines.length) {
    parts.push(["誤りの選択肢", ...wrongChoiceLines].join("\n"));
  }

  return parts.filter(Boolean).join("\n\n");
}

export function shouldShowChoiceReasonList(question) {
  return Boolean(question) && question.difficulty !== "calculation_basic";
}

function normalizeExplanationText(value) {
  return String(value || "")
    .trim()
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ");
}

function compareByDisplayLabel(a, b) {
  const left = Number(a.displayLabel);
  const right = Number(b.displayLabel);
  if (Number.isFinite(left) && Number.isFinite(right)) {
    return left - right;
  }
  return String(a.displayLabel).localeCompare(String(b.displayLabel), "ja");
}
