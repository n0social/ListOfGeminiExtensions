/**
 * Navigate split: move Ask anything / gwi4 agent rail into the right column only.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const MARK = "data-insearch-ask-right";

  const ASK_SELECTORS = [
    'textarea[placeholder*="Ask" i]',
    'input[placeholder*="Ask" i]',
    '[aria-label*="Ask anything" i]',
    '[aria-label*="Ask a follow" i]',
    '[contenteditable="true"][aria-label*="Ask" i]',
  ].join(", ");

  function searchLeftPx() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(
      "--insearch-search-width",
    );
    const v = parseFloat(raw);
    if (Number.isFinite(v) && raw.includes("vw")) {
      return (window.innerWidth * v) / 100;
    }
    return window.innerWidth * 0.6;
  }

  function inLeftColumn(el) {
    const r = el.getBoundingClientRect();
    return r.width > 40 && r.left < searchLeftPx() - 24;
  }

  function panelFor(el) {
    return (
      el.closest(".gwi4t, [class*='gwi4']") ||
      el.closest("#center_col > div, #rcnt > div > div, aside, section[aria-label*='AI' i]")
    );
  }

  function pinToRightColumn(el) {
    if (!el || el.getAttribute?.(MARK)) return;
    if (el.closest("#insearch-serp-frame-host, #insearch-serp-frame")) return;
    el.setAttribute(MARK, "1");
    el.style.setProperty("position", "fixed", "important");
    el.style.setProperty("left", "var(--insearch-search-width)", "important");
    el.style.setProperty("right", "0", "important");
    el.style.setProperty("width", "var(--insearch-ai-width)", "important");
    el.style.setProperty("max-width", "var(--insearch-ai-width)", "important");
    el.style.setProperty("margin-left", "0", "important");
    el.style.setProperty("margin-right", "0", "important");
    el.style.setProperty("top", "0", "important");
    el.style.setProperty("bottom", "0", "important");
    el.style.setProperty("height", "auto", "important");
    el.style.setProperty("min-height", "100dvh", "important");
    el.style.setProperty("box-sizing", "border-box", "important");
    el.style.setProperty("z-index", "3", "important");
  }

  function repositionAskPanel() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      document.querySelectorAll(`[${MARK}]`).forEach((el) => {
        el.removeAttribute(MARK);
        el.style.removeProperty("position");
        el.style.removeProperty("left");
        el.style.removeProperty("right");
        el.style.removeProperty("width");
        el.style.removeProperty("max-width");
        el.style.removeProperty("margin-left");
        el.style.removeProperty("top");
        el.style.removeProperty("bottom");
        el.style.removeProperty("min-height");
        el.style.removeProperty("z-index");
      });
      return;
    }

    const pinned = new Set();
    for (const el of document.querySelectorAll(".gwi4t, [class*='gwi4']")) {
      if (inLeftColumn(el)) {
        pinToRightColumn(el);
        pinned.add(el);
      }
    }

    for (const ask of document.querySelectorAll(ASK_SELECTORS)) {
      if (ask.closest("#insearch-serp-frame-host, #insearch-serp-frame")) continue;
      const panel = panelFor(ask);
      if (panel && inLeftColumn(panel) && !pinned.has(panel)) {
        pinToRightColumn(panel);
        pinned.add(panel);
      }
    }
  }

  globalThis.INSEARCH_repositionAskPanel = repositionAskPanel;
})();