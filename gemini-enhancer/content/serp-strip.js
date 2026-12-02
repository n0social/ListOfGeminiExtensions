/**
 * Remove AI Overview and AI Mode nav entry from the classic web-search column
 * while AI Mode is shown in the split panel.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const MARK = "data-insearch-removed";

  function climbOverviewRoot(el) {
    let node = el;
    for (let i = 0; i < 8 && node?.parentElement; i++) {
      if (
        node.matches?.('[data-async-type="folsrch"], [id^="folsrch"], [data-subtree="folsrch"]')
      ) {
        return node;
      }
      const parent = node.parentElement;
      if (
        parent.matches?.('[data-async-type="folsrch"], [id^="folsrch"], [data-subtree="folsrch"]')
      ) {
        return parent;
      }
      node = parent;
    }
    return el;
  }

  function removeNode(el) {
    if (!el || el.getAttribute?.(MARK)) return false;
    el.setAttribute(MARK, "1");
    el.remove();
    return true;
  }

  function isResultsColumn(el) {
    return Boolean(el?.closest?.("#rso, .yuRUbf, .g"));
  }

  function isAiModeNavLink(a) {
    const href = a.getAttribute("href") || "";
    if (/udm=(?:50|%3D50)/i.test(href)) return true;
    const label = [a.getAttribute("aria-label"), a.getAttribute("title"), a.textContent]
      .filter(Boolean)
      .join(" ");
    return /\bai\s*mode\b/i.test(label) && !isResultsColumn(a);
  }

  function navRowFor(a) {
    return (
      a.closest('[role="listitem"], [role="tab"], li') ||
      a.closest('[role="tablist"] > *, nav[role="list"] > *') ||
      a
    );
  }

  function stripAiFromSearchDom(doc) {
    if (!doc?.documentElement) return { overviews: 0, aiModeLinks: 0 };

    let overviews = 0;
    let aiModeLinks = 0;

    for (const el of [
      ...doc.querySelectorAll('[data-async-type="folsrch"]'),
      ...doc.querySelectorAll('[id^="folsrch"]'),
      ...doc.querySelectorAll('[data-subtree="folsrch"]'),
    ]) {
      const root = climbOverviewRoot(el);
      if (removeNode(root)) overviews += 1;
    }

    for (const a of doc.querySelectorAll('a[href*="udm=50"], a[href*="udm%3D50"]')) {
      if (isResultsColumn(a)) continue;
      if (a.closest("#insearch-serp-frame-host, #insearch-ai-frame-host")) continue;
      if (!isAiModeNavLink(a)) continue;
      const row = navRowFor(a);
      if (removeNode(row)) aiModeLinks += 1;
    }

    for (const a of doc.querySelectorAll(
      "#appbar a, nav[role='list'] a, [role='tablist'] a, [role='tab']",
    )) {
      if (isResultsColumn(a)) continue;
      const label = [a.getAttribute("aria-label"), a.textContent].filter(Boolean).join(" ");
      if (!/\bai\s*mode\b/i.test(label)) continue;
      if (!a.closest("#appbar, nav, [role='tablist'], [role='navigation']")) continue;
      const row = navRowFor(a);
      if (removeNode(row)) aiModeLinks += 1;
    }

    doc.documentElement.classList.add("insearch-search-ai-stripped");
    return { overviews, aiModeLinks };
  }

  function wireFrameStrip(frame) {
    if (!frame || frame.getAttribute?.("data-insearch-strip-wired")) return;
    frame.setAttribute("data-insearch-strip-wired", "1");

    const run = () => {
      try {
        const doc = frame.contentDocument;
        if (!doc) return;
        globalThis.__INSEARCH_lastStrip = stripAiFromSearchDom(doc);
      } catch {
        /* cross-origin or transient load */
      }
    };

    frame.addEventListener("load", run);
    run();

    try {
      const doc = frame.contentDocument;
      if (doc && !frame.__insearchStripObs) {
        frame.__insearchStripObs = new MutationObserver(() => run());
        frame.__insearchStripObs.observe(doc.documentElement, { childList: true, subtree: true });
      }
    } catch {
      /* ignore */
    }
  }

  globalThis.INSEARCH_stripAiFromSearchDom = stripAiFromSearchDom;
  globalThis.INSEARCH_wireFrameStrip = wireFrameStrip;
})();