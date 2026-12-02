/**
 * Keep web results on the left; load AI Mode (udm=50) in a right iframe when the user
 * uses "Ask anything" / Search more from the AI Overview instead of leaving the page.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const HOST_ID = "insearch-ai-frame-host";
  const FRAME_ID = "insearch-ai-frame";
  const UDM = "50";
  const ASK_ANYTHING =
    /ask\s+anything|ask\s+a\s+follow|search\s+more|chat\s+more|send\s+(\u2713|message)|show\s+more/i;

  const DEFAULTS = {
    enabled: true,
    splitAiMode: true,
    panelWidth: 520,
  };

  /** @type {typeof DEFAULTS} */
  let settings = { ...DEFAULTS };

  function getQuery() {
    const input = document.querySelector('textarea[name="q"], input[name="q"]');
    if (input?.value?.trim()) return input.value.trim();
    return new URL(location.href).searchParams.get("q") || "";
  }

  function buildAiModeUrl(query) {
    const u = new URL("/search", location.origin);
    u.searchParams.set("q", query || " ");
    u.searchParams.set("udm", UDM);
    const hl = new URL(location.href).searchParams.get("hl");
    if (hl) u.searchParams.set("hl", hl);
    return u.href;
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

  function ensureHost() {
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

  function openAiModeInRightPanel(url) {
    if (!settings.enabled || !settings.splitAiMode) return false;
    const target = url || buildAiModeUrl(getQuery());
    ensureHost();
    const frame = document.getElementById(FRAME_ID);
    if (frame && frame.src !== target) {
      frame.src = target;
    }
    globalThis.__INSEARCH_aiPanelOpen = { url: target, at: Date.now() };
    afterPanelOpen();
    return true;
  }

  function shouldIntercept(el) {
    if (!settings.enabled || !settings.splitAiMode) return false;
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
        if (openAiModeInRightPanel(href)) {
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
      if (openAiModeInRightPanel(buildAiModeUrl(typed))) {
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
    if (openAiModeInRightPanel(buildAiModeUrl(q))) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function onNavigate(event) {
    if (!settings.enabled || !settings.splitAiMode) return;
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
    if (event.canIntercept) {
      event.preventDefault();
      openAiModeInRightPanel(dest);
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
    if (!chrome.storage?.sync) {
      bind();
      return;
    }
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      bind();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      Object.keys(DEFAULTS).forEach((key) => {
        if (changes[key]) settings[key] = changes[key].newValue;
      });
    });
  }

  globalThis.INSEARCH_openAiModePanel = openAiModeInRightPanel;
  loadSettings();
})();