/**
 * Navigate split: after Gemini history delete / empty reset, refresh viewport vars and
 * composer pin only — column width is enforced in CSS on #center_col (no fixed panel overlay).
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const DELETE_LABEL = /\b(delete|remove|discard|trash)\b/i;
  const BLEED_SEL =
    "#center_col .WzWwpc[role='main'], #center_col [data-xid='Lr04i'], #center_col .gwi4t, #center_col [class*='gwi4']";
  const ASK_SEL =
    'textarea[placeholder*="Ask" i], input[placeholder*="Ask" i], [aria-label*="Ask anything" i]';

  let watchMo = null;
  let debounce = 0;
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
    const vw = globalThis.INSEARCH_viewportWidthPx?.() ?? window.innerWidth;
    return vw * 0.6;
  }

  function viewportPx() {
    return globalThis.INSEARCH_viewportWidthPx?.() ?? window.innerWidth;
  }

  function columnBleeds() {
    if (!splitActive()) return false;
    const splitPx = splitLeftPx();
    const vw = viewportPx();
    const maxW = vw - splitPx;
    const col = document.querySelector("#center_col") || document.querySelector("#cnt");
    if (col) {
      const r = col.getBoundingClientRect();
      if (r.left < splitPx - 14 || r.width > maxW + 28) return true;
    }
    for (const el of document.querySelectorAll(BLEED_SEL)) {
      const r = el.getBoundingClientRect();
      if (r.width < 40) continue;
      if (r.left < splitPx - 14 || r.width > maxW + 32 || r.right > vw + 6) return true;
    }
    return false;
  }

  function clearBleedInline() {
    for (const el of document.querySelectorAll(BLEED_SEL)) {
      for (const prop of [
        "left",
        "right",
        "width",
        "max-width",
        "min-width",
        "transform",
        "translate",
        "margin-left",
      ]) {
        el.style.removeProperty(prop);
      }
      if (getComputedStyle(el).position === "fixed") {
        el.style.setProperty("position", "relative", "important");
      }
    }
  }

  function softReclaim() {
    if (!splitActive()) return;
    globalThis.INSEARCH_syncViewportSplit?.();
    globalThis.INSEARCH_syncSplitSidebar?.();
    clearBleedInline();
    globalThis.INSEARCH_repositionAskPanel?.();
    globalThis.INSEARCH_forceLayout?.();
  }

  function burstReclaim() {
    softReclaim();
    for (const ms of [100, 320, 700, 1400]) {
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

  function aiDomChurn(records) {
    for (const r of records) {
      if (r.type !== "childList" || !r.addedNodes?.length) continue;
      const host = r.target;
      if (!(host instanceof Element)) continue;
      if (host.matches?.("#center_col, #cnt") || host.closest?.("#center_col, #cnt")) return true;
    }
    return false;
  }

  function queueReclaim(fromChurn) {
    if (!splitActive()) return;
    if (debounce) return;
    debounce = window.setTimeout(() => {
      debounce = 0;
      if (!splitActive()) return;
      if (columnBleeds() || (fromChurn && document.querySelector(ASK_SEL))) {
        burstReclaim();
      }
    }, 120);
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

  function bindWatch() {
    if (watchMo || !splitActive()) return;
    watchMo = new MutationObserver((records) => {
      if (!splitActive()) return;
      if (columnBleeds()) burstReclaim();
      else if (aiDomChurn(records)) queueReclaim(true);
    });
    watchMo.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });
  }

  function install() {
    bindDeleteCapture();
    if (!splitActive()) {
      watchMo?.disconnect();
      watchMo = null;
      return;
    }
    bindWatch();
    if (columnBleeds()) burstReclaim();
  }

  globalThis.INSEARCH_installGeminiResetFailsafe = install;
})();
