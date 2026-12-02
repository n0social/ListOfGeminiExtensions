/**
 * "Ask anything" → split view: navigate to AI Mode (top frame, full UI) + web SERP in a left iframe.
 * Legacy right-iframe mode remains optional (Google AI Mode layout breaks inside iframes).
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const HOST_ID = "insearch-ai-frame-host";
  const FRAME_ID = "insearch-ai-frame";
  const UDM = globalThis.INSEARCH_UDM ?? "50";
  const ASK_ANYTHING =
    /ask\s+anything|ask\s+a\s+follow|search\s+more|chat\s+more|send\s+(\u2713|message)|show\s+more/i;

  const DEFAULTS = {
    enabled: true,
    splitAiMode: true,
    panelWidth: 520,
    splitStrategy: "navigate",
  };

  /** @type {typeof DEFAULTS} */
  let settings = { ...DEFAULTS };

  const getQuery = () => globalThis.INSEARCH_getQuery?.() ?? "";
  const buildAiModeUrl = (query, withSplit) =>
    globalThis.INSEARCH_buildAiModeUrl?.(query, withSplit) ??
    (() => {
      const u = new URL("/search", location.origin);
      u.searchParams.set("q", query || " ");
      u.searchParams.set("udm", UDM);
      if (withSplit) u.searchParams.set("insearch_split", "1");
      return u.href;
    })();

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

  function looksLikeAskAnythingControl(el) {
    const label = [
      el.getAttribute?.("aria-label"),
      el.getAttribute?.("title"),
      el.textContent,
    ]
      .filter(Boolean)
      .join(" ");
    return ASK_ANYTHING.test(label);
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

  function openAiModeInRightIframe(url) {
    const target = url || buildAiModeUrl(getQuery(), false);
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
    let target;
    if (typeof urlOrQuery === "string" && urlOrQuery.startsWith("http")) {
      const u = new URL(urlOrQuery);
      u.searchParams.set("insearch_split", "1");
      target = u.href;
    } else {
      const q = typeof urlOrQuery === "string" ? urlOrQuery : getQuery();
      target = buildAiModeUrl(q, true);
    }
    globalThis.__INSEARCH_aiPanelOpen = { url: target, mode: "navigate", at: Date.now() };
    location.assign(target);
    return true;
  }

  function openAiModeSplit(urlOrQuery) {
    if (!settings.enabled || !settings.splitAiMode) return false;
    if (globalThis.INSEARCH_isNavigateSplitActive?.()) return false;
    if (settings.splitStrategy === "iframe") {
      const href =
        typeof urlOrQuery === "string" && urlOrQuery.startsWith("http")
          ? urlOrQuery
          : buildAiModeUrl(getQuery(), false);
      return openAiModeInRightIframe(href);
    }
    return openAiModeNavigate(urlOrQuery);
  }

  function shouldIntercept(el) {
    if (!settings.enabled || !settings.splitAiMode) return false;
    if (globalThis.INSEARCH_isNavigateSplitActive?.()) return false;
    if (isFilterTab(el)) return false;
    if (isAiOverviewContext(el)) return true;
    if (looksLikeAskAnythingControl(el)) return true;
    const a = el.closest?.("a[href]");
    if (a && isAiModeLink(a.getAttribute("href") || "")) {
      if (isAiOverviewContext(a) || a.closest("#center_col, #rcnt")) {
        return !isFilterTab(a);
      }
    }
    return false;
  }

  function onPointerUp(event) {
    const el = event.target;
    if (!shouldIntercept(el)) return;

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
      looksLikeAskAnythingControl(el) ||
      el.closest?.('button[type="submit"], [data-ved][aria-label*="Send" i]');
    if (isSend && isAiOverviewContext(el)) {
      const box = el.closest('[data-async-type="folsrch"]');
      const typed =
        box?.querySelector("textarea, input[type='text']")?.value?.trim() || getQuery();
      if (openAiModeSplit(typed)) {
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
    const q = t.value?.trim() || getQuery();
    if (openAiModeSplit(q)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function onNavigate(event) {
    if (!settings.enabled || !settings.splitAiMode) return;
    if (globalThis.INSEARCH_isNavigateSplitActive?.()) return;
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
    if (!event.canIntercept) return;
    event.preventDefault();
    if (settings.splitStrategy === "iframe") {
      openAiModeInRightIframe(dest);
    } else {
      u.searchParams.set("insearch_split", "1");
      openAiModeNavigate(u.href);
    }
  }

  function bind() {
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("click", onPointerUp, true);
    document.addEventListener("keydown", onEnterInOverview, true);
    if (globalThis.navigation?.addEventListener) {
      globalThis.navigation.addEventListener("navigate", onNavigate);
    }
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