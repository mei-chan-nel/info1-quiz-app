export const APP_HISTORY_STATE_KEY = "info1AppNav";

function clonePlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return { ...value };
}

function getRelativeUrl(locationObj) {
  if (!locationObj) return "";
  return `${locationObj.pathname || ""}${locationObj.search || ""}${locationObj.hash || ""}`;
}

export function mergeAppHistoryState(existingState, navEntry, { dropAtlasReader = false } = {}) {
  const nextState = clonePlainObject(existingState);
  if (dropAtlasReader) {
    delete nextState.atlasReader;
  }
  nextState[APP_HISTORY_STATE_KEY] = { ...navEntry };
  return nextState;
}

export function createAppHistoryController({
  windowObj = typeof window !== "undefined" ? window : null,
  enabled = true,
  fallbackDelayMs = 300,
  onPopState = () => {},
} = {}) {
  const historyApi = windowObj?.history;
  const isEnabled = Boolean(
    enabled
    && windowObj
    && historyApi
    && typeof historyApi.pushState === "function"
    && typeof historyApi.replaceState === "function"
    && typeof historyApi.back === "function"
    && typeof windowObj.addEventListener === "function",
  );
  const sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  let initialized = false;
  let currentDepth = 0;
  let stack = [{ session: sessionId, depth: 0, view: "base" }];
  let pendingNavigation = null;

  function clearPendingNavigation() {
    if (!pendingNavigation) return null;
    const pending = pendingNavigation;
    pendingNavigation = null;
    if (pending.timerId !== null && typeof windowObj?.clearTimeout === "function") {
      windowObj.clearTimeout(pending.timerId);
    }
    return pending;
  }

  function currentEntry() {
    return stack[currentDepth] || stack[0] || { session: sessionId, depth: 0, view: "base" };
  }

  function handlePopState(event) {
    const rawNav = event?.state?.[APP_HISTORY_STATE_KEY];
    const isOwnSession = Boolean(rawNav && rawNav.session === sessionId && Number.isInteger(rawNav.depth) && rawNav.depth >= 0);

    if (isOwnSession && rawNav.depth === currentDepth && !pendingNavigation) {
      // Ignore same-depth popstate events (e.g., hash navigation or atlasReader transitions).
      return;
    }

    const fromDepth = currentDepth;
    const fromEntry = currentEntry();
    const pending = clearPendingNavigation();

    if (isOwnSession) {
      currentDepth = rawNav.depth;
      stack[currentDepth] = { ...rawNav };
      if (pending) {
        pending.onSettled?.({
          direction: rawNav.depth < fromDepth ? "back" : rawNav.depth > fromDepth ? "forward" : "stay",
          fromDepth,
          toDepth: rawNav.depth,
          fromEntry,
          toEntry: rawNav,
        });
        return;
      }
      if (rawNav.depth === fromDepth) {
        return;
      }
      const direction = rawNav.depth < fromDepth ? "back" : "forward";
      onPopState({
        direction,
        fromDepth,
        toDepth: rawNav.depth,
        fromEntry,
        toEntry: rawNav,
      });
      return;
    }

    // Popstate landed on an entry without this session's metadata (e.g., initial state before replaceState).
    if (pending) {
      currentDepth = pending.targetDepth;
      pending.onSettled?.({
        direction: "back",
        fromDepth,
        toDepth: currentDepth,
        fromEntry,
        toEntry: currentEntry(),
      });
      return;
    }

    if (fromDepth > 0) {
      currentDepth = 0;
      onPopState({
        direction: "back",
        fromDepth,
        toDepth: 0,
        fromEntry,
        toEntry: stack[0] || { session: sessionId, depth: 0, view: "base" },
      });
    }
  }

  function init(initialEntry = { view: "base" }) {
    const baseEntry = {
      ...initialEntry,
      session: sessionId,
      depth: 0,
    };
    stack = [baseEntry];
    currentDepth = 0;
    if (!isEnabled || initialized) return;
    initialized = true;
    try {
      const nextState = mergeAppHistoryState(historyApi.state, baseEntry);
      historyApi.replaceState(nextState, "", getRelativeUrl(windowObj.location));
    } catch {
      // Opaque-origin or restricted previews may reject history mutations.
    }
    windowObj.addEventListener("popstate", handlePopState);
  }

  function push(entry, { url = null } = {}) {
    const nextDepth = currentDepth + 1;
    const navEntry = {
      ...entry,
      session: sessionId,
      depth: nextDepth,
    };
    stack = stack.slice(0, currentDepth + 1);
    stack.push(navEntry);
    currentDepth = nextDepth;

    if (!isEnabled) {
      if (url && typeof historyApi?.replaceState === "function") {
        try {
          historyApi.replaceState(historyApi.state ?? null, "", url);
        } catch {}
      }
      return navEntry;
    }

    const nextState = mergeAppHistoryState(historyApi.state, navEntry, { dropAtlasReader: true });
    const targetUrl = url ?? getRelativeUrl(windowObj.location);
    try {
      historyApi.pushState(nextState, "", targetUrl);
    } catch {
      // Keep internal stack consistent even if history.pushState throws.
    }
    return navEntry;
  }

  function replace(entry, { url = null, dropAtlasReader = false } = {}) {
    const navEntry = {
      ...entry,
      session: sessionId,
      depth: currentDepth,
    };
    stack[currentDepth] = navEntry;

    if (!isEnabled) {
      if (url && typeof historyApi?.replaceState === "function") {
        try {
          historyApi.replaceState(historyApi.state ?? null, "", url);
        } catch {}
      }
      return navEntry;
    }

    const nextState = mergeAppHistoryState(historyApi.state, navEntry, { dropAtlasReader });
    const targetUrl = url ?? getRelativeUrl(windowObj.location);
    try {
      historyApi.replaceState(nextState, "", targetUrl);
    } catch {}
    return navEntry;
  }

  function goToDepth(targetDepth, onSettled) {
    const clampedTarget = Math.max(0, Math.min(currentDepth, Math.floor(Number(targetDepth) || 0)));
    const delta = clampedTarget - currentDepth;
    if (!isEnabled || delta >= 0) {
      onSettled?.({
        direction: "stay",
        fromDepth: currentDepth,
        toDepth: currentDepth,
        fromEntry: currentEntry(),
        toEntry: currentEntry(),
      });
      return false;
    }
    if (pendingNavigation) {
      return true;
    }

    const fromDepth = currentDepth;
    const fromEntry = currentEntry();
    const pending = {
      targetDepth: clampedTarget,
      onSettled,
      timerId: null,
    };
    pendingNavigation = pending;

    if (fallbackDelayMs > 0 && typeof windowObj?.setTimeout === "function") {
      pending.timerId = windowObj.setTimeout(() => {
        if (pendingNavigation !== pending) return;
        clearPendingNavigation();
        currentDepth = clampedTarget;
        onSettled?.({
          direction: "back",
          fromDepth,
          toDepth: clampedTarget,
          fromEntry,
          toEntry: currentEntry(),
        });
      }, fallbackDelayMs);
    }

    try {
      if (delta === -1) {
        historyApi.back();
      } else if (typeof historyApi.go === "function") {
        historyApi.go(delta);
      } else {
        historyApi.back();
      }
    } catch {
      clearPendingNavigation();
      currentDepth = clampedTarget;
      onSettled?.({
        direction: "back",
        fromDepth,
        toDepth: clampedTarget,
        fromEntry,
        toEntry: currentEntry(),
      });
    }
    return true;
  }

  function backOrFallback(fallbackAction) {
    if (!isEnabled || currentDepth <= 0) {
      fallbackAction?.();
      return false;
    }
    return goToDepth(currentDepth - 1, () => {
      fallbackAction?.();
    });
  }

  function findLastDepth(predicate) {
    for (let index = currentDepth; index >= 0; index -= 1) {
      const entry = stack[index];
      if (entry && predicate(entry)) {
        return index;
      }
    }
    return -1;
  }

  function dispose() {
    clearPendingNavigation();
    if (initialized && isEnabled && typeof windowObj.removeEventListener === "function") {
      windowObj.removeEventListener("popstate", handlePopState);
    }
    initialized = false;
  }

  return {
    init,
    push,
    replace,
    goToDepth,
    backOrFallback,
    findLastDepth,
    dispose,
    getCurrentDepth: () => currentDepth,
    getCurrentEntry: () => currentEntry(),
    getSessionId: () => sessionId,
    isEnabled: () => isEnabled,
  };
}
