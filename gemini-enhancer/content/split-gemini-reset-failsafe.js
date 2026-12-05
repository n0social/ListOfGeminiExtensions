/**
 * Navigate split: on Gemini history delete, refresh split vars + composer pin only.
 * Column width is CSS-trapped on #center_col (transform + contain:paint); no fixed panel pins.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const DELETE_LABEL = /\b(delete|remove|discard|trash)\b/i;

  let deleteBound = false;

  function splitActive() {
    return Boolean(globalThis.INSEARCH_isNavigateSplitActive?.());
  }

  function splitLeftPx() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(
      "--insearch-split-left-px",
    );
    const px = parseFloat(raw);
    if (Number.isFinite(px) && px > 0) return px;
    return (globalThis.INSEARCH_viewportWidthPx?.() ?? window.innerWidth) * 0.6;
  }

  function softReclaim() {
    if (!splitActive()) return;
    globalThis.INSEARCH_syncViewportSplit?.();
    globalThis.INSEARCH_syncSplitSidebar?.();
    globalThis.INSEARCH_repositionAskPanel?.();
    globalThis.INSEARCH_forceLayout?.();
  }

  function burstReclaim() {
    softReclaim();
    for (const ms of [120, 400, 900, 1600]) {
      window.setTimeout(() => {
        if (splitActive()) softReclaim();
      }, ms);
    }
  }

  function isHistoryDeleteClick(target) {
    const btn = target.closest?.('button, [role="button"], [role="menuitem"]');
    if (!btn) return false;
    const text = [btn.getAttribute("aria-label"), btn.getAttribute("title"), btn.textContent]
      .filter(Boolean)
      .join(" ");
    if (!DELETE_LABEL.test(text)) return false;
    return btn.getBoundingClientRect().left < splitLeftPx() - 24;
  }

  function bindDeleteCapture() {
    if (deleteBound) return;
    deleteBound = true;
    document.addEventListener(
      "click",
      (ev) => {
        const t = ev.target;
        if (!(t instanceof Element) || !splitActive()) return;
        if (isHistoryDeleteClick(t)) burstReclaim();
      },
      true,
    );
  }

  function install() {
    bindDeleteCapture();
  }

  globalThis.INSEARCH_installGeminiResetFailsafe = install;
})();
