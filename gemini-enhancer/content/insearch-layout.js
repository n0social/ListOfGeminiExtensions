(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const ROOT = "insearch-chat";
  const HIDDEN_NATIVE = "data-insearch-hidden-native";
  const FRAME_HOST = "insearch-ai-frame-host";
  const SERP_HOST = "insearch-serp-frame-host";
  const SERP_FRAME = "insearch-serp-frame";
  const BUILD = "0.6.0.17";

  const DEFAULTS = {
    enabled: true,
    searchSharePercent: 60,
    panelWidth: 520,
    splitAiMode: true,
    hideOverviewWhenSplit: true,
    splitStrategy: "navigate",
    bridgeLinks: true,
    routeImagesToSearch: true,
    routeExternalAsSearch: true,
  };

  const collectDocks =
    globalThis.INSEARCH_collectAiModePanels ?? globalThis.INSEARCH_collectGeminiDocks ?? (() => []);

  /** @type {typeof DEFAULTS} */
  let settings = { ...DEFAULTS };

  function searchSharePercent() {
    const raw = settings.searchSharePercent ?? 60;
    return Math.min(75, Math.max(45, Number(raw) || 60));
  }

  function applyRootVars() {
    const search = searchSharePercent();
    const ai = 100 - search;
    document.documentElement.style.setProperty("--insearch-search-width", `${search}vw`);
    document.documentElement.style.setProperty("--insearch-ai-width", `${ai}vw`);
  }

  function stripSearchColumn(doc) {
    if (!settings.hideOverviewWhenSplit) return null;
    return globalThis.INSEARCH_stripAiFromSearchDom?.(doc || document) ?? null;
  }

  function isNavigateSplit() {
    return Boolean(globalThis.INSEARCH_isNavigateSplitActive?.() && settings.splitAiMode);
  }

  function hideNativeAiChrome() {
    if (!settings.splitAiMode || isNavigateSplit()) return;
    for (const el of collectDocks()) {
      if (el.id === FRAME_HOST || el.id === SERP_HOST) continue;
      el.setAttribute(HIDDEN_NATIVE, "1");
      el.style.setProperty("display", "none", "important");
    }
    document.querySelectorAll(".gwi4t, [class*='gwi4']").forEach((el) => {
      if (el.closest("#rso")) return;
      if (el.id === FRAME_HOST || el.id === SERP_HOST) return;
      el.setAttribute(HIDDEN_NATIVE, "1");
      el.style.setProperty("display", "none", "important");
    });
  }

  function restoreNativeAiChrome() {
    document.querySelectorAll(`[${HIDDEN_NATIVE}]`).forEach((el) => {
      el.removeAttribute(HIDDEN_NATIVE);
      el.style.removeProperty("display");
    });
  }

  function reclaimSearchColumn() {
    if (isNavigateSplit()) return;
    document.body.style.setProperty("padding-left", "0", "important");
    document.body.style.setProperty("margin-left", "0", "important");
    for (const sel of [
      "#center_col",
      "#rcnt",
      "#search",
      "#appbar",
      "#searchform",
      "header[role='banner']",
      "#gb",
    ]) {
      const node = document.querySelector(sel);
      if (!node) continue;
      node.style.setProperty("margin-left", "0", "important");
      node.style.setProperty("padding-left", "0", "important");
    }
  }

  function buildSerpFrameUrl() {
    const q = globalThis.INSEARCH_getQuery?.() ?? "";
    if (!q) return "";
    return globalThis.INSEARCH_buildSerpUrl?.(q) ?? "";
  }

  function serpFrameTargetMatches(frame, target) {
    if (!frame?.src || !target) return false;
    try {
      const a = new URL(frame.src);
      const b = new URL(target);
      return (
        a.origin === b.origin &&
        a.pathname === b.pathname &&
        a.searchParams.get("q") === b.searchParams.get("q") &&
        a.searchParams.get("insearch_serp_embed") === "1"
      );
    } catch {
      return false;
    }
  }

  function ensureSerpPanel() {
    let host = document.getElementById(SERP_HOST);
    if (!host) {
      host = document.createElement("div");
      host.id = SERP_HOST;
      host.setAttribute("data-insearch-version", BUILD);
      host.setAttribute("aria-label", "Web search results");

      const frame = document.createElement("iframe");
      frame.id = SERP_FRAME;
      frame.name = SERP_FRAME;
      frame.title = "Web search results";

      const close = document.createElement("button");
      close.type = "button";
      close.className = "insearch-serp-close";
      close.setAttribute("aria-label", "Close split and return to web results");
      close.textContent = "\u00d7";

      close.addEventListener("click", () => {
        const u = new URL(buildSerpFrameUrl());
        location.assign(u.href);
      });

      host.appendChild(frame);
      host.appendChild(close);
      document.body.appendChild(host);
    }

    const frame = document.getElementById(SERP_FRAME);
    const hostEl = document.getElementById(SERP_HOST);
    const target = buildSerpFrameUrl();

    const markLoading = () => {
      hostEl?.classList.add("insearch-serp-loading");
      hostEl?.classList.remove("insearch-serp-ready");
    };
    const markReady = () => {
      hostEl?.classList.remove("insearch-serp-loading");
      hostEl?.classList.add("insearch-serp-ready");
    };

    if (frame && !frame.dataset.insearchLoadBound) {
      frame.dataset.insearchLoadBound = "1";
      frame.addEventListener("load", () => {
        requestAnimationFrame(() => requestAnimationFrame(markReady));
      });
    }

    if (frame && target && !serpFrameTargetMatches(frame, target)) {
      markLoading();
      frame.src = target;
    } else if (frame?.contentDocument?.readyState === "complete") {
      markReady();
    }

    if (frame) {
      globalThis.INSEARCH_wireFrameStrip?.(frame);
    }
  }

  function removeStaleRightHost() {
    if (!isNavigateSplit()) return;
    const stale = document.getElementById(FRAME_HOST);
    stale?.remove();
  }

  function iframeRightOpen() {
    return Boolean(document.getElementById(FRAME_HOST));
  }

  function syncSplitClasses() {
    const navSplit = isNavigateSplit() && settings.enabled;
    const iframeRight = iframeRightOpen() && settings.enabled && settings.splitAiMode && !navSplit;

    document.documentElement.classList.toggle(ROOT, settings.enabled);
    document.documentElement.classList.toggle(`${ROOT}-nav-split`, navSplit);
    document.documentElement.classList.toggle(`${ROOT}-split`, navSplit || iframeRight);
    document.documentElement.classList.toggle(`${ROOT}-iframe-open`, iframeRight);

    if (navSplit) {
      applyRootVars();
      ensureSerpPanel();
      removeStaleRightHost();
      restoreNativeAiChrome();
      document.body.style.removeProperty("padding-right");
      document.body.style.removeProperty("padding-left");
    } else if (iframeRight) {
      applyRootVars();
      reclaimSearchColumn();
      hideNativeAiChrome();
      stripSearchColumn(document);
      document.body.style.removeProperty("padding-left");
      document.body.style.removeProperty("padding-right");
    } else {
      document.body.style.removeProperty("padding-right");
      document.body.style.removeProperty("padding-left");
      restoreNativeAiChrome();
      document.documentElement.classList.remove(
        `${ROOT}-iframe-open`,
        `${ROOT}-split`,
        `${ROOT}-nav-split`,
      );
    }
  }

  function isDebug() {
    try {
      return new URLSearchParams(location.search).has("insearch_debug");
    } catch {
      return false;
    }
  }

  function paintDebug() {
    if (!isDebug()) return;
    let bar = document.getElementById("insearch-debug-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "insearch-debug-bar";
      bar.style.cssText =
        "position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#0f172a;color:#a7f3d0;font:11px/1.4 ui-monospace,monospace;padding:10px;max-height:42vh;overflow:auto;border-top:2px solid #34d399;white-space:pre-wrap;";
      document.documentElement.appendChild(bar);
    }
    const host = document.getElementById(FRAME_HOST) || document.getElementById(SERP_HOST);
    const rect = host?.getBoundingClientRect();
    const snapshot = {
      build: BUILD,
      ts: Date.now(),
      splitStrategy: settings.splitStrategy,
      navSplit: isNavigateSplit(),
      iframeRight: iframeRightOpen(),
      searchSharePercent: searchSharePercent(),
      nativeHidden: document.querySelectorAll(`[${HIDDEN_NATIVE}]`).length,
      htmlClass: document.documentElement.className,
      hostRect: rect
        ? { left: Math.round(rect.left), right: Math.round(rect.right), w: Math.round(rect.width) }
        : null,
      overviewVisible: Boolean(
        document.querySelector('[data-async-type="folsrch"]:not([hidden])'),
      ),
      settings,
    };
    bar.textContent = `Insearch debug\n${JSON.stringify(snapshot, null, 2)}`;
    globalThis.INSEARCH_debugSnapshot = () => snapshot;
  }

  function repairNavigateSplitUrl() {
    if (!settings.enabled || !settings.splitAiMode) return false;
    if (settings.splitStrategy !== "navigate") return false;
    if (!globalThis.INSEARCH_isAiModePage?.()) return false;
    if (isNavigateSplit()) return false;
    try {
      const u = new URL(location.href);
      u.searchParams.set("insearch_split", "1");
      globalThis.INSEARCH_rememberQuery?.(u.searchParams.get("q"));
      location.replace(u.href);
      return true;
    } catch {
      return false;
    }
  }

  let layoutObserver = null;

  function applyLayout() {
    if (repairNavigateSplitUrl()) return;
    if (!settings.enabled) {
      restoreNativeAiChrome();
      document.body.style.removeProperty("padding-right");
      document.body.style.removeProperty("padding-left");
      document.documentElement.classList.remove(
        ROOT,
        `${ROOT}-split`,
        `${ROOT}-iframe-open`,
        `${ROOT}-nav-split`,
      );
      paintDebug();
      return;
    }
    applyRootVars();
    syncSplitClasses();
    globalThis.INSEARCH_hideAiModeFilterNav?.();
    globalThis.INSEARCH_syncSplitSidebar?.();
    globalThis.INSEARCH_syncViewportSplit?.();
    globalThis.INSEARCH_repositionAskPanel?.();
    globalThis.INSEARCH_installGeminiResetFailsafe?.();
    paintDebug();
  }

  let scheduled = false;
  let lastLayoutRun = 0;

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    const run = () => {
      scheduled = false;
      const throttle = isNavigateSplit() ? 1200 : 350;
      const now = Date.now();
      if (now - lastLayoutRun < throttle) {
        setTimeout(schedule, throttle - (now - lastLayoutRun));
        return;
      }
      lastLayoutRun = now;
      applyLayout();
    };
    if ("requestIdleCallback" in window) {
      requestIdleCallback(run, { timeout: isNavigateSplit() ? 1500 : 400 });
    } else {
      requestAnimationFrame(run);
    }
  }

  globalThis.INSEARCH_syncLayout = applyLayout;
  globalThis.INSEARCH_forceLayout = () => {
    lastLayoutRun = 0;
    scheduled = false;
    applyLayout();
  };

  function startLayoutObserver() {
    if (layoutObserver) return;
    layoutObserver = new MutationObserver(schedule);
    layoutObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function loadSettings() {
    if (!chrome.storage?.sync) {
      startLayoutObserver();
      applyLayout();
      return;
    }
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      startLayoutObserver();
      schedule();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      Object.keys(DEFAULTS).forEach((key) => {
        if (changes[key]) settings[key] = changes[key].newValue;
      });
      schedule();
    });
  }

  loadSettings();
})();