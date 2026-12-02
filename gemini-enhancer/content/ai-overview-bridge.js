/**
 * "Ask anything" → split view: navigate to AI Mode (top frame, full UI) + web SERP in a left iframe.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const HOST_ID = "insearch-ai-frame-host";
  const FRAME_ID = "insearch-ai-frame";
  const UDM = globalThis.INSEARCH_UDM ?? "50";
  const NAV_SUPPRESS_MS = 4500;

  const OVERVIEW_ASK =
    /ask\s+anything|ask\s+a\s+follow|search\s+more|chat\s+more|send\s+(\u2713|message)/i;

  const DEFAULTS = {
    enabled: true,
    splitAiMode: true,
    panelWidth: 520,
    splitStrategy: "navigate",
  };

  /** @type {typeof DEFAULTS} */
  let settings = { ...DEFAULTS };

  let lastPointerHandled = 0;

  const getQuery = () => globalThis.INSEARCH_getQuery?.() ?? "";
  const rememberQuery = (q) => globalThis.INSEARCH_rememberQuery?.(q);
  const buildAiModeUrl = (query, withSplit) =>
    globalThis.INSEARCH_buildAiModeUrl?.(query, withSplit) ?? "";

  function suppressNavigate() {
    globalThis.__INSEARCH_suppressNavigateUntil = Date.now() + NAV_SUPPRESS_MS;
  }

  function navigateSuppressed() {
    return Date.now() < (globalThis.__INSEARCH_suppressNavigateUntil || 0);
  }

  function isAiOverviewContext(el) {
    if (!el) return false;
    return Boolean(
      el.closest(
        '[data-async-type="folsrch"], [id^="folsrch"], [data-subtree="folsrch"], [aria-label*="AI Overview" i]',
      ),
    );
  }

  function isAiModeLink(href) {
    try {
      const u = new URL(href, location.origin);
      return (
        u.searchParams.get("udm") === UDM ||
        (u.hostname.includes("google.") && u.pathname.includes("search") && href.includes("udm=50"))
      );
    } catch {
      return href.includes("udm=50") || href.includes("udm%3D50");
    }
  }

  function isFilterTab(el) {
    return Boolean(
      el.closest(
        '[role="tablist"], nav[role="list"], #appbar, [role="navigation"][aria-label*="filter" i]',
      ),
    );
  }

  function looksLikeOverviewAskControl(el) {
    if (!isAiOverviewContext(el)) return false;
    const label = [
      el.getAttribute?.("aria-label"),
      el.getAttribute?.("title"),
      el.textContent,
    ]
      .filter(Boolean)
      .join(" ");
    return OVERVIEW_ASK.test(label);
  }

  function afterPanelOpen() {
    globalThis.INSEARCH_syncLayout?.();
  }

  function ensureRightIframeHost() {
    let host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = HOST_ID;
      host.setAttribute("aria-label", "Google AI Mode");
      const frame = document.createElement("iframe");
      frame.id = FRAME_ID;
      frame.title = "Google AI Mode";
      host.appendChild(frame);
      document.body.appendChild(host);
    }
    return host;
  }

  function resolveTargetUrl(urlOrQuery) {
    const q = getQuery();
    if (!q) return "";

    if (typeof urlOrQuery === "string" && urlOrQuery.startsWith("http")) {
      const u = new URL(urlOrQuery);
      globalThis.INSEARCH_ensureQueryOnUrl?.(u);
      u.searchParams.set("insearch_split", "1");
      return u.href;
    }
    return buildAiModeUrl(q, true);
  }

  function openAiModeInRightIframe(url) {
    const target = url || buildAiModeUrl(getQuery(), false);
    if (!target) return false;
    ensureRightIframeHost();
    const frame = document.getElementById(FRAME_ID);
    if (frame && frame.src !== target) {
      frame.src = target;
    }
    globalThis.__INSEARCH_aiPanelOpen = { url: target, mode: "iframe", at: Date.now() };
    afterPanelOpen();
    return true;
  }

  function openAiModeNavigate(urlOrQuery) {
    if (navigateSuppressed()) return false;
    const target = resolveTargetUrl(urlOrQuery);
    if (!target || target === location.href) return false;

    rememberQuery(getQuery());
    suppressNavigate();
    globalThis.__INSEARCH_aiPanelOpen = { url: target, mode: "navigate", at: Date.now() };
    location.assign(target);
    return true;
  }

  function openAiModeSplit(urlOrQuery) {
    if (!settings.enabled || !settings.splitAiMode) return false;
    if (globalThis.INSEARCH_isNavigateSplitActive?.()) return false;
    if (!getQuery()) return false;

    if (settings.splitStrategy === "iframe") {
      const href =
        typeof urlOrQuery === "string" && urlOrQuery.startsWith("http")
          ? resolveTargetUrl(urlOrQuery)
          : buildAiModeUrl(getQuery(), false);
      if (!href) return false;
      return openAiModeInRightIframe(href);
    }
    return openAiModeNavigate(urlOrQuery);
  }

  function shouldIntercept(el) {
    if (!settings.enabled || !settings.splitAiMode) return false;
    if (globalThis.INSEARCH_isNavigateSplitActive?.()) return false;
    if (isFilterTab(el)) return false;
    if (!isAiOverviewContext(el)) return false;
    if (looksLikeOverviewAskControl(el)) return true;
    const a = el.closest?.("a[href]");
    if (a && isAiModeLink(a.getAttribute("href") || "")) return true;
    return false;
  }

  function onClick(event) {
    const el = event.target;
    if (!shouldIntercept(el)) return;

    const now = Date.now();
    if (now - lastPointerHandled < 400) return;
    lastPointerHandled = now;

    const anchor = el.closest?.("a[href]");
    if (anchor) {
      const href = anchor.href;
      if (isAiModeLink(href)) {
        if (openAiModeSplit(href)) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
        }
        return;
      }
    }

    const isSend =
      looksLikeOverviewAskControl(el) ||
      (isAiOverviewContext(el) &&
        el.closest?.('button[type="submit"], [data-ved][aria-label*="Send" i]'));
    if (isSend) {
      if (openAiModeSplit(getQuery())) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
    }
  }

  function onEnterInOverview(event) {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (!settings.enabled || !settings.splitAiMode) return;
    const t = event.target;
    if (!t?.matches?.("textarea, input")) return;
    if (!isAiOverviewContext(t)) return;
    if (openAiModeSplit(getQuery())) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function onNavigate(event) {
    if (!settings.enabled || !settings.splitAiMode) return;
    if (globalThis.INSEARCH_isNavigateSplitActive?.()) return;
    if (navigateSuppressed()) return;

    const dest = event.destination?.url;
    if (!dest) return;
    let u;
    try {
      u = new URL(dest);
    } catch {
      return;
    }
    if (u.searchParams.get("udm") !== UDM) return;
    if (u.hostname && !u.hostname.includes("google.")) return;
    const currentUdm = new URL(location.href).searchParams.get("udm");
    if (currentUdm === UDM) return;

    globalThis.INSEARCH_ensureQueryOnUrl?.(u);
    u.searchParams.set("insearch_split", "1");
    const target = u.href;

    suppressNavigate();
    globalThis.__INSEARCH_aiPanelOpen = { url: target, mode: "navigate", at: Date.now() };

    if (settings.splitStrategy === "iframe") {
      if (event.canIntercept) event.preventDefault();
      openAiModeInRightIframe(target);
      return;
    }

    // Navigation API: intercept() and preventDefault() are mutually exclusive.
    if (event.canIntercept && typeof event.intercept === "function") {
      try {
        event.intercept({
          handler: () => event.navigation.navigate(target),
        });
        return;
      } catch {
        /* fall through to assign */
      }
    }

    if (event.canIntercept) {
      try {
        event.preventDefault();
      } catch {
        /* already handled */
      }
    }
    location.assign(target);
  }

  function bind() {
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onEnterInOverview, true);
    if (globalThis.navigation?.addEventListener) {
      globalThis.navigation.addEventListener("navigate", onNavigate);
    }

    const bootQ = getQuery();
    if (bootQ) rememberQuery(bootQ);
  }

  function loadSettings() {
    const run = () => {
      bind();
      if (globalThis.INSEARCH_isNavigateSplitActive?.()) {
        globalThis.INSEARCH_syncLayout?.();
      }
    };
    if (!chrome.storage?.sync) {
      run();
      return;
    }
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      run();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      Object.keys(DEFAULTS).forEach((key) => {
        if (changes[key]) settings[key] = changes[key].newValue;
      });
    });
  }

  globalThis.INSEARCH_openAiModePanel = openAiModeSplit;
  loadSettings();
})();