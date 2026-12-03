/**
 * Navigate split: keep Google AI thread sidebar (.lfsUlf) from overlapping the SERP iframe.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const SIDEBAR_SELECTORS = [
    ".lfsUlf",
    "#aim-lhs-panel-threads-view-container",
    '[data-xid="aim-threads-view"]',
  ];

  function findSidebar() {
    for (const sel of SIDEBAR_SELECTORS) {
      const el = document.querySelector(sel);
      if (el && !el.closest("#insearch-serp-frame-host")) return el;
    }
    return document.querySelector(".lfsUlf");
  }

  function sidebarWidthPx(el) {
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 120) return 0;
    const hidden =
      getComputedStyle(el).display === "none" ||
      getComputedStyle(el).visibility === "hidden" ||
      Number(getComputedStyle(el).opacity) < 0.05;
    if (hidden) return 0;
    if (r.right < 8) return 0;
    return Math.round(Math.min(r.width, window.innerWidth * 0.45));
  }

  function measureOpenSidebar() {
    const el = findSidebar();
    let w = sidebarWidthPx(el);
    if (w > 0) return w;
    const closeBtn = document.querySelector(
      'button[aria-label="Close sidebar"], .OxKcRe[aria-label="Close sidebar"]',
    );
    if (closeBtn) {
      const panel = closeBtn.closest(".lfsUlf, .VhUDS, .jaByac, [data-xid='aim-threads-view']");
      w = sidebarWidthPx(panel || closeBtn.parentElement);
    }
    return w;
  }

  let ro = null;
  let timer = 0;

  function applySidebarOffset() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      document.documentElement.style.removeProperty("--insearch-sidebar-width");
      document.documentElement.classList.remove("insearch-sidebar-open");
      ro?.disconnect();
      ro = null;
      return;
    }

    const w = measureOpenSidebar();
    document.documentElement.style.setProperty("--insearch-sidebar-width", `${w}px`);
    document.documentElement.classList.toggle("insearch-sidebar-open", w > 0);

    const el = findSidebar();
    if (el && !ro) {
      ro = new ResizeObserver(() => {
        if (timer) return;
        timer = window.setTimeout(() => {
          timer = 0;
          const nw = measureOpenSidebar();
          document.documentElement.style.setProperty("--insearch-sidebar-width", `${nw}px`);
          document.documentElement.classList.toggle("insearch-sidebar-open", nw > 0);
        }, 80);
      });
      try {
        ro.observe(el);
      } catch {
        /* ignore */
      }
    }
  }

  function schedule() {
    applySidebarOffset();
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) return;
    if (!globalThis.__insearchSidebarMo) {
      globalThis.__insearchSidebarMo = new MutationObserver(() => {
        if (timer) return;
        timer = window.setTimeout(() => {
          timer = 0;
          applySidebarOffset();
        }, 120);
      });
      globalThis.__insearchSidebarMo.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class", "aria-hidden", "hidden"],
      });
    }
    window.addEventListener("resize", applySidebarOffset, { passive: true });
  }

  globalThis.INSEARCH_syncSplitSidebar = schedule;
})();