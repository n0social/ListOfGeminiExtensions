/**
 * Hide AI Mode page filter nav (All / Images / …) during navigate split.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const MARK = "data-insearch-nav-hidden";

  const NAV_ROOT_SELECTORS = [
    '[data-st-cnt="fb"]',
    '[data-st-tgt="fb"]',
    '.GG4mbd[role="navigation"]',
    '.Fgyi2e.rZj61[data-st-cnt="fb"]',
    'div[jsname="oEQ3x"]',
    '.DZ13He.YNk70c.EjQTId',
    '.P3mIxe.Hw60ud',
    'div.Zze5V[aria-hidden="true"]',
  ];

  const CLASSIC_TAB = /^(all|images|videos|news|maps|shopping|books|flights|finance)$/i;

  function inLeftSerpEmbed(el) {
    return Boolean(el?.closest?.("#insearch-serp-frame-host, #insearch-serp-frame"));
  }

  function hideEl(el) {
    if (!el || el.getAttribute?.(MARK)) return;
    el.setAttribute(MARK, "1");
    el.style.setProperty("display", "none", "important");
    el.style.setProperty("visibility", "hidden", "important");
    el.style.setProperty("height", "0", "important");
    el.style.setProperty("overflow", "hidden", "important");
    el.style.setProperty("pointer-events", "none", "important");
  }

  function hideListItems(navRoot) {
    for (const item of navRoot.querySelectorAll('[role="listitem"]')) {
      const link = item.querySelector('a.C6AK7c, a[href*="/search"]');
      const label = [
        item.querySelector('[jsname="KliEFc"]')?.textContent,
        link?.textContent,
      ]
        .filter(Boolean)
        .join(" ")
        .trim();
      if (!label) continue;
      if (/^ai\s*mode$/i.test(label)) {
        hideEl(item);
        continue;
      }
      if (CLASSIC_TAB.test(label) || /more\s+filters/i.test(label)) {
        hideEl(item);
      }
    }
    const more = navRoot.querySelector(".LSrqhb[role='listitem']");
    hideEl(more);
  }

  function hideAiModeFilterNav() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      document.querySelectorAll(`[${MARK}]`).forEach((el) => {
        el.removeAttribute(MARK);
        el.style.removeProperty("display");
        el.style.removeProperty("visibility");
        el.style.removeProperty("height");
        el.style.removeProperty("overflow");
        el.style.removeProperty("pointer-events");
      });
      return;
    }

    for (const sel of NAV_ROOT_SELECTORS) {
      for (const el of document.querySelectorAll(sel)) {
        if (inLeftSerpEmbed(el)) continue;
        const nav =
          el.matches?.('.GG4mbd[role="navigation"]') ? el : el.querySelector?.('.GG4mbd[role="navigation"]');
        if (nav) hideListItems(nav);
        hideEl(el);
      }
    }
  }

  let obs = null;
  let timer = 0;

  function schedule() {
    hideAiModeFilterNav();
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      obs?.disconnect();
      obs = null;
      return;
    }
    if (obs) return;
    obs = new MutationObserver(() => {
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = 0;
        hideAiModeFilterNav();
      }, 300);
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }

  globalThis.INSEARCH_hideAiModeFilterNav = schedule;
})();