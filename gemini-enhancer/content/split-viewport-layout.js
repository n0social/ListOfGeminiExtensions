/**
 * Navigate split: pixel split boundaries from visualViewport (DevTools-safe).
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  let debounce = 0;
  let listenersBound = false;

  function splitActive() {
    return Boolean(globalThis.INSEARCH_isNavigateSplitActive?.());
  }

  function viewportWidthPx() {
    const vv = globalThis.visualViewport?.width;
    if (Number.isFinite(vv) && vv > 0) return Math.round(vv);
    return Math.round(window.innerWidth);
  }

  function searchShareFraction() {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue("--insearch-search-width")
      .trim();
    const v = parseFloat(raw);
    if (Number.isFinite(v) && raw.includes("vw")) return Math.min(0.75, Math.max(0.45, v / 100));
    if (Number.isFinite(v) && raw.endsWith("px")) {
      const vw = viewportWidthPx();
      return vw > 0 ? Math.min(0.75, Math.max(0.45, v / vw)) : 0.6;
    }
    return 0.6;
  }

  function syncViewportSplit() {
    const root = document.documentElement;
    if (!splitActive()) {
      root.style.removeProperty("--insearch-vv-width");
      root.style.removeProperty("--insearch-split-left-px");
      return;
    }
    const vv = viewportWidthPx();
    const splitLeft = Math.round(vv * searchShareFraction());
    root.style.setProperty("--insearch-vv-width", `${vv}px`);
    root.style.setProperty("--insearch-split-left-px", `${splitLeft}px`);
  }

  function onViewportChange() {
    if (debounce) return;
    debounce = window.setTimeout(() => {
      debounce = 0;
      syncViewportSplit();
      globalThis.INSEARCH_repositionAskPanel?.();
    }, 80);
  }

  function bindListeners() {
    if (listenersBound) return;
    listenersBound = true;
    window.addEventListener("resize", onViewportChange, { passive: true });
    globalThis.visualViewport?.addEventListener("resize", onViewportChange, { passive: true });
    globalThis.visualViewport?.addEventListener("scroll", onViewportChange, { passive: true });
  }

  function install() {
    bindListeners();
    syncViewportSplit();
  }

  globalThis.INSEARCH_viewportWidthPx = viewportWidthPx;
  globalThis.INSEARCH_syncViewportSplit = install;
})();