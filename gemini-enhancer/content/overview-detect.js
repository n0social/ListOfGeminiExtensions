/**
 * Shared AI Overview / AI Mode detection (multi-locale, beyond folsrch attrs).
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const OVERVIEW_LABELS = [
    /^ai overview$/i,
    /^übersicht mit ki$/i,
    /^vista creada con ia$/i,
    /^aperçu ia$/i,
    /^ai-overzicht$/i,
    /^ai-oversigt$/i,
    /^přehled od ai$/i,
    /^prezentare generală generată de ai$/i,
    /^ai による概要$/,
    /^обзор от ии$/i,
    /^ai 摘要$/,
  ];

  const OVERVIEW_ATTR_SELECTORS = [
    '[data-async-type="folsrch"]',
    '[id^="folsrch"]',
    '[data-subtree="folsrch"]',
    '[aria-label*="AI Overview" i]',
    '[data-attrid*="aim"]',
    '[jscontroller][data-hveid] [aria-label*="Generative" i]',
  ].join(", ");

  function labelLooksLikeOverview(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    if (!t || t.length > 80) return false;
    return OVERVIEW_LABELS.some((re) => re.test(t));
  }

  function nodeHasOverviewHeading(node) {
    if (!node?.querySelectorAll) return false;
    for (const el of node.querySelectorAll(
      "h1,h2,h3,h4,h5,h6,span,div,[role='heading']",
    )) {
      const direct = (el.childNodes?.length ?? 0) <= 3;
      if (!direct) continue;
      if (labelLooksLikeOverview(el.textContent)) return true;
    }
    return labelLooksLikeOverview(node.getAttribute?.("aria-label"));
  }

  function isInAiOverview(el) {
    if (!el?.closest) return false;
    if (el.closest(OVERVIEW_ATTR_SELECTORS)) return true;

    let node = el;
    for (let depth = 0; depth < 14 && node; depth++) {
      if (node.matches?.(OVERVIEW_ATTR_SELECTORS)) return true;
      if (nodeHasOverviewHeading(node)) return true;
      if (node.id === "rso" || node.id === "taw") break;
      if (node.id === "rcnt" || node.id === "center_col") {
        const fol = node.querySelector?.(
          '[data-async-type="folsrch"], [id^="folsrch"], [data-subtree="folsrch"]',
        );
        if (fol?.contains?.(el)) return true;
        break;
      }
      node = node.parentElement;
    }
    return false;
  }

  function isAiModeNavControl(el) {
    const a = el.closest?.("a[href]");
    if (!a) return false;
    const href = a.getAttribute("href") || "";
    if (/udm=(?:50|%3D50)/i.test(href)) return true;
    const label = [a.getAttribute("aria-label"), a.getAttribute("title"), a.textContent]
      .filter(Boolean)
      .join(" ");
    return /\bai\s*mode\b/i.test(label) && !a.closest?.("#rso, .yuRUbf, .g");
  }

  globalThis.INSEARCH_isInAiOverview = isInAiOverview;
  globalThis.INSEARCH_isAiModeNavControl = isAiModeNavControl;
  globalThis.INSEARCH_overviewLabels = OVERVIEW_LABELS;
})();