/**
 * Runs only in the left web-results iframe (insearch_serp_embed=1).
 * Strips AI Overview + AI Mode tab; does not touch layout on the AI Mode parent.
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
    el.style.setProperty("height", "0", "important");
    el.style.setProperty("overflow", "hidden", "important");
    el.style.setProperty("pointer-events", "none", "important");
    try {
      el.remove();
    } catch {
      /* keep hidden */
    }
    return true;
  }

  function getMainBody() {
    return document.querySelector("#rcnt") || document.querySelector("#center_col");
  }

  function strip() {
    let overviews = 0;
    let aiModeLinks = 0;
    const main = getMainBody();

    const folsrch =
      main?.querySelector('[data-async-type="folsrch"]') ||
      main?.querySelector('[id^="folsrch"]') ||
      document.querySelector('[data-async-type="folsrch"]');
    if (folsrch) {
      const block = climbToAiBlock(folsrch);
      if (block && !hidesOrganicResults(block) && hideEl(block)) overviews += 1;
    }

    for (const heading of document.querySelectorAll('[role="heading"], h1, h2, h3')) {
      const text = heading.textContent?.trim() ?? "";
      if (!/ai overview/i.test(text)) continue;
      const block = climbToAiBlock(heading);
      if (block && !hidesOrganicResults(block) && hideEl(block)) overviews += 1;
    }

    for (const a of document.querySelectorAll('a[href*="udm=50"], a[href*="udm%3D50"]')) {
      if (a.closest("#rso, .yuRUbf")) continue;
      const row =
        a.closest('[role="listitem"], [role="tab"], li') ||
        a.closest('[role="tablist"] > *, nav[role="list"] > *') ||
        a;
      if (hideEl(row)) aiModeLinks += 1;
    }

    for (const tab of document.querySelectorAll('[role="list"] > *, [role="tablist"] > *')) {
      if (/^\s*ai\s*mode\s*$/i.test(tab.textContent?.trim() ?? "")) {
        if (hideEl(tab)) aiModeLinks += 1;
      }
    }

    document.documentElement.classList.add("insearch-serp-embed");
    globalThis.__INSEARCH_serpEmbedStrip = { overviews, aiModeLinks, at: Date.now() };
    return overviews + aiModeLinks;
  }

  document.documentElement.classList.add("insearch-serp-embed");
  const schedule = () => strip();
  schedule();
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  let ticks = 0;
  const interval = setInterval(() => {
    schedule();
    if (++ticks > 40) clearInterval(interval);
  }, 500);
})();