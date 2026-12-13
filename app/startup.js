(() => {
  const nativeFetch = window.fetch.bind(window);
  const supabaseProbeUrl = "https://yygezzpowsvpzarqdtls.supabase.co/rest/v1/rpc/get_question_stats";
  const supabasePublishableKey = "sb_publishable_rQmX7MCx_8W3nz-xWXQBpA_CHzdRQSk";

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

  // Start the shared question-data Promise before the module scripts run.
  void window.StudyAtlasQuestionData?.load().catch(() => {});
  // Embedded sessions use the selected questions for their first stats request.
  if (window.frameElement?.matches("iframe[data-reader-app-frame]")) return;
  const apiProbeRequest = nativeFetch(supabaseProbeUrl, {
    signal: globalThis.AbortSignal?.timeout?.(8000),
    method: "POST",
    headers: {
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${supabasePublishableKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_ids: [] }),
  });

  // The probe may fail before the module loads and attaches its retry handler.
  void apiProbeRequest.catch(() => {});

  window.fetch = (input, init = {}) => {
    const url = getRequestUrl(input);

    if (url === supabaseProbeUrl && isApiAvailabilityProbe(init)) {
      return reuseOrRetry(apiProbeRequest, input, init);
    }

    return nativeFetch(input, init);
  };

  function getRequestUrl(input) {
    const value = input instanceof Request ? input.url : String(input);
    return new URL(value, window.location.href).href;
  }

  function isApiAvailabilityProbe(init) {
    if (String(init.method || "GET").toUpperCase() !== "POST") {
      return false;
    }

    try {
      const body = typeof init.body === "string" ? JSON.parse(init.body) : null;
      return Array.isArray(body?.p_ids) && body.p_ids.length === 0;
    } catch {
      return false;
    }
  }

  function reuseOrRetry(request, input, init) {
    return request
      .then((response) => (response.ok ? response.clone() : nativeFetch(input, init)))
      .catch(() => nativeFetch(input, init));
  }
})();
