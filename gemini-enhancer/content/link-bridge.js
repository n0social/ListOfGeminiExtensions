/**
 * Route Gemini dock link clicks through Google Search on the left when possible,
 * instead of opening extra Gemini overlays / screens.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const DOCK_MARK = "data-insearch-chat-dock";
  const DEFAULTS = {
    enabled: true,
    bridgeLinks: true,
    routeImagesToSearch: true,
    routeExternalAsSearch: true,
  };

  /** @type {typeof DEFAULTS & { panelWidth?: number }} */
  let settings = { ...DEFAULTS };

  function targetWindow() {
    try {
      return window.top?.location ? window.top : window;
    } catch {
      return window;
    }
  }

  function navigate(win, href) {
    try {
      win.location.assign(href);
    } catch {
      win.location.href = href;
    }
  }

  function buildSearchUrl(query, params = {}) {
    const base = targetWindow().location.origin;
    const u = new URL("/search", base);
    u.searchParams.set("q", query);
    for (const [k, v] of Object.entries(params)) {
      if (v != null && v !== "") u.searchParams.set(k, v);
    }
    return u.href;
  }

  function parseLink(href) {
    try {
      return new URL(href, targetWindow().location.href);
    } catch {
      return null;
    }
  }

  function unwrapRedirect(url) {
    if (!url) return null;
    const path = url.pathname.replace(/\/$/, "");
    if ((path === "/url" || path.endsWith("/url")) && url.searchParams.get("url")) {
      return url.searchParams.get("url");
    }
    if (path === "/url" && url.searchParams.get("q")) {
      return url.searchParams.get("q");
    }
    return url.href;
  }

  function queryFromAnchor(a) {
    const text = a.textContent?.trim().replace(/\s+/g, " ");
    if (text && text.length >= 2 && text.length <= 120) return text;
    const aria = a.getAttribute("aria-label")?.trim();
    if (aria && aria.length <= 120) return aria;
    return "";
  }

  function handleSearchUrl(url) {
    if (!url.hostname.includes("google.")) return false;
    if (url.pathname !== "/search" && !url.pathname.endsWith("/search")) return false;
    navigate(targetWindow(), url.href);
    return true;
  }

  function handleImagesUrl(url) {
    if (!settings.routeImagesToSearch) return false;
    const tbm = url.searchParams.get("tbm");
    const q = url.searchParams.get("q") || "";
    if (tbm === "isch" && q) {
      navigate(targetWindow(), url.href);
      return true;
    }
    if (
      url.hostname.includes("google.") &&
      (url.pathname.includes("imgres") || url.searchParams.get("tbm") === "isch")
    ) {
      const qq = url.searchParams.get("q") || q;
      if (qq) {
        navigate(targetWindow(), buildSearchUrl(qq, { tbm: "isch" }));
        return true;
      }
    }
    return false;
  }

  function handleExternalUrl(url, anchor) {
    if (!settings.routeExternalAsSearch) return false;
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (url.hostname.includes("google.") || url.hostname.includes("gstatic.")) {
      return false;
    }

    const fromText = queryFromAnchor(anchor);
    const query =
      fromText ||
      `site:${url.hostname.replace(/^www\./, "")} ${url.pathname.split("/").filter(Boolean).pop() || ""}`.trim();

    navigate(targetWindow(), buildSearchUrl(query));
    return true;
  }

  function onLinkClick(event) {
    if (!settings.enabled || !settings.bridgeLinks) return;

    const anchor = event.target.closest?.("a[href]");
    if (!anchor) return;

    const inDock =
      anchor.closest(`[${DOCK_MARK}]`) ||
      (anchor.getBoundingClientRect().left > window.innerWidth * 0.52 &&
        anchor.getAttribute("aria-label")?.match(/gemini|chat|source|image/i));
    if (!inDock) return;

    const raw = anchor.getAttribute("href");
    if (!raw || raw.startsWith("#") || raw.startsWith("javascript:")) return;

    const parsed = parseLink(raw);
    if (!parsed) return;

    const unwrapped = unwrapRedirect(parsed);
    const finalUrl = typeof unwrapped === "string" ? parseLink(unwrapped) : parsed;
    if (!finalUrl) return;

    let handled = false;
    if (handleSearchUrl(finalUrl)) handled = true;
    else if (handleImagesUrl(finalUrl)) handled = true;
    else if (handleImagesUrl(parsed)) handled = true;
    else if (handleExternalUrl(finalUrl, anchor)) handled = true;

    if (handled) {
      globalThis.__INSEARCH_bridgeHits = (globalThis.__INSEARCH_bridgeHits || 0) + 1;
      globalThis.__INSEARCH_lastBridge = { href: raw, at: Date.now() };
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
  }

  function bindListeners() {
    document.addEventListener("click", onLinkClick, true);
    document.addEventListener("auxclick", onLinkClick, true);
  }

  function loadSettings() {
    if (!chrome.storage?.sync) {
      bindListeners();
      return;
    }
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      bindListeners();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      Object.keys(DEFAULTS).forEach((key) => {
        if (changes[key]) settings[key] = changes[key].newValue;
      });
    });
  }

  loadSettings();
})();