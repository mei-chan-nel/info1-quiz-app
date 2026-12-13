(() => {
  const questionCount = document.querySelector("#questionCount");
  const startButton = document.querySelector("#startButton");
  const increaseSetSizeButton = document.querySelector("#increaseSetSizeButton");
  const decreaseSetSizeButton = document.querySelector("#decreaseSetSizeButton");

  if (questionCount) {
    questionCount.textContent = "";
  }

  if (startButton) {
    startButton.disabled = true;
    startButton.textContent = "―読込中―";
  }
  if (increaseSetSizeButton) {
    increaseSetSizeButton.disabled = true;
  }
  if (decreaseSetSizeButton) {
    decreaseSetSizeButton.disabled = true;
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get("view") === "record" && !params.has("challenge")) return;

  // Start the shared question-data Promise before the module scripts run.
  void window.StudyAtlasQuestionData?.load().catch(() => {});
})();
