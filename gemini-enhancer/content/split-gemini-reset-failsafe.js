/**
 * Navigate split: when Google resets AI Mode (e.g. history delete), reclamp the right column
 * so the three-pane layout keeps the same viewport sizing instead of full-bleed + clip.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const DELETE_LABEL = /\b(delete|remove|discard|trash)\b/i;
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

  /** AI main column grew past our navigate split band. */
  function columnBleeds() {
    if (!splitActive()) return false;
    const splitPx = splitLeftPx();
    const vw = viewportPx();
    const maxW = vw - splitPx;
    const candidates = document.querySelectorAll(
      '#center_col, #cnt, .WzWwpc[role="main"], [data-xid="Lr04i"]',
    );
    for (const el of candidates) {
      if (el.closest("#insearch-serp-frame-host, #insearch-serp-frame")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 40) continue;
      if (r.left < splitPx - 14 || r.width > maxW + 28 || r.right > vw + 6) return true;
    }
    return false;
  }

  function burstReclaim() {
    if (!splitActive()) return;
    const run = () => globalThis.INSEARCH_reclaimNavigateSplit?.();
    run();
    for (const ms of [90, 280, 600, 1200, 2000]) {
      window.setTimeout(() => {
        if (splitActive()) run();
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
    const r = btn.getBoundingClientRect();
    return r.left < splitLeftPx() - 24;
  }

  function resetLikeDomChurn(records) {
    for (const r of records) {
      if (r.type !== "childList" || !r.addedNodes?.length) continue;
      const host = r.target;
      if (!(host instanceof Element)) continue;
      if (
        host.matches?.('#center_col, #cnt, .WzWwpc, [data-xid="Lr04i"]') ||
        host.closest?.("#center_col, #cnt")
      ) {
        return true;
      }
    }
    return false;
  }

  function queueReclaim(fromChurn) {
    if (!splitActive()) return;
    if (debounce) return;
    debounce = window.setTimeout(() => {
      debounce = 0;
      if (!splitActive()) return;
      if (columnBleeds()) {
        burstReclaim();
        return;
      }
      if (fromChurn && document.querySelector(ASK_SEL)) {
        burstReclaim();
      }
    }, 100);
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
      if (columnBleeds()) {
        burstReclaim();
        return;
      }
      if (resetLikeDomChurn(records)) queueReclaim(true);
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