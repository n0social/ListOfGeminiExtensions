/**
 * AI Overview actions → split view (web SERP left, AI Mode right).
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const HOST_ID = "insearch-ai-frame-host";
  const FRAME_ID = "insearch-ai-frame";
  const UDM = globalThis.INSEARCH_UDM ?? "50";
  const NAV_SUPPRESS_MS = 4500;
  const PENDING_SPLIT_KEY = "insearch_pending_split";

  const OVERVIEW_ACTION =
    /ask\s+anything|ask\s+a\s+follow|search\s+more|chat\s+more|show\s+more|view\s+more|dive\s+deeper|explore\s+more|continue\s+chatting|send\s+(\u2713|message)/i;

  const DEFAULTS = {
    enabled: true,
    splitAiMode: true,
    panelWidth: 520,
    splitStrategy: "navigate",
  };

  /** @type {typeof DEFAULTS} */
  let settings = { ...DEFAULTS };

  let lastPointerHandled = 0;
  let bound = false;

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
    if (globalThis.INSEARCH_isInAiOverview?.(el)) return true;
    if (!el?.closest) return false;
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
    if (globalThis.INSEARCH_isAiModeNavControl?.(el)) return false;
    const a = el.closest?.("a[href]");
    if (a && isAiModeLink(a.getAttribute("href") || "")) return false;
    return Boolean(
      el.closest(
        '[role="tablist"], nav[role="list"], #appbar, [role="navigation"][aria-label*="filter" i]',
      ),
    );
  }

  function overviewControlLabel(el) {
    return [
      el.getAttribute?.("aria-label"),
      el.getAttribute?.("title"),
      el.textContent,
    ]
      .filter(Boolean)
      .join(" ");
  }

  function looksLikeOverviewAction(el) {
    if (!isAiOverviewContext(el)) return false;
    return OVERVIEW_ACTION.test(overviewControlLabel(el));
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

  function markPendingSplit() {
    try {
      sessionStorage.setItem(PENDING_SPLIT_KEY, getQuery() || "1");
    } catch {
      /* ignore */
    }
  }

  function consumePendingSplit() {
    try {
      if (sessionStorage.getItem(PENDING_SPLIT_KEY) && globalThis.INSEARCH_isAiModePage?.()) {
        if (!globalThis.INSEARCH_isNavigateSplitActive?.() && getQuery()) {
          const u = new URL(location.href);
          u.searchParams.set("insearch_split", "1");
          sessionStorage.removeItem(PENDING_SPLIT_KEY);
          suppressNavigate();
          location.replace(u.href);
          return true;
        }
        sessionStorage.removeItem(PENDING_SPLIT_KEY);
      }
    } catch {
      /* ignore */
    }
    return false;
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
    markPendingSplit();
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

    const anchor = el.closest?.("a[href]");
    const href = anchor?.getAttribute("href") || "";
    if (anchor && isAiModeLink(href)) return true;
    if (globalThis.INSEARCH_isAiModeNavControl?.(el)) return true;

    if (isFilterTab(el)) return false;
    if (!isAiOverviewContext(el)) return false;
    if (looksLikeOverviewAction(el)) return true;
    if (anchor && isAiModeLink(href)) return true;
    if (el.closest?.('button, [role="button"], [role="link"]')) return true;
    return false;
  }

  function findInterceptTarget(event) {
    const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
    for (const node of path) {
      if (node?.nodeType !== 1) continue;
      if (shouldIntercept(node)) return node;
    }
    return null;
  }

  function handleOverviewOpen(event, el) {
    const now = Date.now();
    if (now - lastPointerHandled < 350) return;
    lastPointerHandled = now;

    const anchor = el.closest?.("a[href]");
    if (anchor && isAiModeLink(anchor.href)) {
      if (openAiModeSplit(anchor.href)) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
      return;
    }

    if (
      looksLikeOverviewAction(el) ||
      el.closest?.('button[type="submit"], [data-ved][aria-label*="Send" i]') ||
      el.matches?.('button, [role="button"]')
    ) {
      if (openAiModeSplit(getQuery())) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
    }
  }

  function onClick(event) {
    const el = findInterceptTarget(event);
    if (!el) return;
    handleOverviewOpen(event, el);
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

  /** Redirect udm=50 navigations to our split URL — preventDefault + assign only (no intercept()). */
  function onNavigate(event) {
    if (navigateSuppressed()) return;
    if (!settings.enabled || !settings.splitAiMode) return;
    if (globalThis.INSEARCH_isNavigateSplitActive?.()) return;
    if (settings.splitStrategy === "iframe") return;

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
    if (new URL(location.href).searchParams.get("udm") === UDM) return;

    globalThis.INSEARCH_ensureQueryOnUrl?.(u);
    u.searchParams.set("insearch_split", "1");
    const target = u.href;

    markPendingSplit();
    suppressNavigate();
    globalThis.__INSEARCH_aiPanelOpen = { url: target, mode: "navigate", at: Date.now() };

    try {
      if (event.cancelable) event.preventDefault();
    } catch {
      /* ignore */
    }
    location.assign(target);
  }

  function bind() {
    if (bound) return;
    bound = true;
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onEnterInOverview, true);
    if (globalThis.navigation?.addEventListener) {
      globalThis.navigation.addEventListener("navigate", onNavigate);
    }

    const bootQ = getQuery();
    if (bootQ) rememberQuery(bootQ);
    consumePendingSplit();
  }

  function loadSettings() {
    const run = () => {
      bind();
      if (globalThis.INSEARCH_isNavigateSplitActive?.()) {
        globalThis.INSEARCH_syncLayout?.();
      } else {
        consumePendingSplit();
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