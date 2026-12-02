/**
 * Runs only in the left web-results iframe (insearch_serp_embed=1).
 */
(() => {
  if (window.top === window.self) return;

  let inEmbed = false;
  try {
    inEmbed =
      new URLSearchParams(location.search).get("insearch_serp_embed") === "1" ||
      window.frameElement?.id === "insearch-serp-frame";
  } catch {
    inEmbed = false;
  }
  if (!inEmbed) return;

  const MARK = "data-insearch-removed";
  const RESULTS_SELECTOR = "#center_col, #search, #rso";

  const hidesOrganicResults = (el) =>
    el?.matches?.(RESULTS_SELECTOR) ||
    Boolean(el?.querySelector?.(RESULTS_SELECTOR));

  function climbToAiBlock(startEl) {
    let el = startEl;
    while (el?.parentElement) {
      const parent = el.parentElement;
      if (parent.id === "rso" || parent.id === "rcnt") return el;
      const siblingHasResults = [...parent.children].some(
        (child) =>
          child !== el &&
          (child.matches?.(RESULTS_SELECTOR) ||
            child.querySelector?.(`${RESULTS_SELECTOR}, a[href] h3`)),
      );
      if (siblingHasResults) return el;
      el = parent;
    }
    return startEl;
  }

  function hideEl(el) {
    if (!el || el.getAttribute?.(MARK)) return false;
    el.setAttribute(MARK, "1");
    el.style.setProperty("display", "none", "important");
    el.style.setProperty("visibility", "hidden", "important");
    try {
      el.remove();
    } catch {
      /* keep hidden */
    }
    return true;
  }

  function stripAskChrome() {
    const selectors = [
      'textarea[placeholder*="Ask" i]',
      'input[placeholder*="Ask" i]',
      '[aria-label*="Ask anything" i]',
      '[aria-label*="Ask a follow" i]',
      ".gwi4t",
      "[class*='gwi4']",
    ];
    let n = 0;
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        if (el.closest("#rso, .yuRUbf, #searchform")) continue;
        if (hideEl(el)) n += 1;
      }
    }
    return n;
  }

  function strip() {
    let overviews = 0;
    let aiModeLinks = 0;
    const main = document.querySelector("#rcnt") || document.querySelector("#center_col");

    const folsrch =
      main?.querySelector('[data-async-type="folsrch"]') ||
      main?.querySelector('[id^="folsrch"]');
    if (folsrch) {
      const block = climbToAiBlock(folsrch);
      if (block && !hidesOrganicResults(block) && hideEl(block)) overviews += 1;
    }

    for (const a of document.querySelectorAll(
      "#appbar a[href*='udm=50'], nav a[href*='udm=50'], [role='tablist'] a[href*='udm=50']",
    )) {
      if (a.closest("#rso, .yuRUbf")) continue;
      const row =
        a.closest('[role="listitem"], [role="tab"], li') ||
        a.closest('[role="tablist"] > *, nav[role="list"] > *') ||
        a;
      if (hideEl(row)) aiModeLinks += 1;
    }

    stripAskChrome();
    document.documentElement.classList.add("insearch-serp-embed");
    return overviews + aiModeLinks;
  }

  document.documentElement.classList.add("insearch-serp-embed");

  let stripTimer = 0;
  const debouncedStrip = () => {
    if (stripTimer) return;
    stripTimer = window.setTimeout(() => {
      stripTimer = 0;
      strip();
    }, 400);
  };

  debouncedStrip();
  new MutationObserver(debouncedStrip).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  let ticks = 0;
  const interval = setInterval(() => {
    debouncedStrip();
    if (++ticks > 8) clearInterval(interval);
  }, 800);
})();