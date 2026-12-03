/**
 * Navigate split: offset SERP when AI thread sidebar is open (latched width — no measure loop).
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const DEFAULT_OPEN_PX = 320;
  const CLOSE_SEL =
    'button[aria-label="Close sidebar"], .OxKcRe[aria-label="Close sidebar"]';

  let latchedOpenPx = 0;
  let lastCommitted = -1;
  let debounce = 0;
  let sidebarMo = null;
  let clickBound = false;
  let resizeBound = false;

  function splitActive() {
    return Boolean(globalThis.INSEARCH_isNavigateSplitActive?.());
  }

  function sidebarOpen() {
    return Boolean(document.querySelector(CLOSE_SEL));
  }

  function findSidebarRoot() {
    const close = document.querySelector(CLOSE_SEL);
    if (close) {
      return close.closest(".lfsUlf") || close.closest(".jaByac");
    }
    return document.querySelector(".lfsUlf");
  }

  function measureOnce(el) {
    if (!el) return DEFAULT_OPEN_PX;
    const r = el.getBoundingClientRect();
    const w = Math.round(r.width);
    if (w >= 72 && w <= window.innerWidth * 0.48) return w;
    return DEFAULT_OPEN_PX;
  }

  function commit(px) {
    const w = px > 0 ? px : 0;
    if (w === lastCommitted) return;
    lastCommitted = w;
    document.documentElement.style.setProperty("--insearch-sidebar-width", `${w}px`);
    const open = w > 0;
    const root = document.documentElement;
    if (open !== root.classList.contains("insearch-sidebar-open")) {
      root.classList.toggle("insearch-sidebar-open", open);
    }
  }

  function syncFromState() {
    if (!splitActive()) {
      latchedOpenPx = 0;
      commit(0);
      sidebarMo?.disconnect();
      sidebarMo = null;
      return;
    }

    if (!sidebarOpen()) {
      latchedOpenPx = 0;
      commit(0);
      return;
    }

    if (!latchedOpenPx) {
      latchedOpenPx = measureOnce(findSidebarRoot());
    }
    commit(latchedOpenPx);
  }

  function queueSync() {
    if (debounce) return;
    debounce = window.setTimeout(() => {
      debounce = 0;
      syncFromState();
    }, 160);
  }

  function bindSidebarMo() {
    if (sidebarMo || !splitActive()) return;
    const root = findSidebarRoot();
    if (!root) return;
    sidebarMo = new MutationObserver((records) => {
      if (records.every((r) => r.target === document.documentElement && r.attributeName === "class")) {
        return;
      }
      queueSync();
    });
    sidebarMo.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "aria-hidden", "hidden"],
    });
  }

  function bindClick() {
    if (clickBound) return;
    clickBound = true;
    document.addEventListener(
      "click",
      (ev) => {
        const t = ev.target;
        if (!(t instanceof Element)) return;
        if (
          t.closest(CLOSE_SEL) ||
          t.closest('[jsaction*="aXD3Gb"]') ||
          t.closest(".L9tyXb") ||
          t.closest('[jsaction*="tKgsle"]')
        ) {
          window.setTimeout(() => {
            if (!sidebarOpen()) latchedOpenPx = 0;
            else if (!latchedOpenPx) latchedOpenPx = measureOnce(findSidebarRoot());
            syncFromState();
          }, 220);
        }
      },
      true,
    );
  }

  function install() {
    bindClick();
    if (!resizeBound) {
      resizeBound = true;
      window.addEventListener(
        "resize",
        () => {
          if (sidebarOpen() && latchedOpenPx) commit(latchedOpenPx);
          globalThis.INSEARCH_syncViewportSplit?.();
          globalThis.INSEARCH_repositionAskPanel?.();
        },
        { passive: true },
      );
    }
    syncFromState();
    bindSidebarMo();
    if (!sidebarMo) {
      queueSync();
      window.setTimeout(bindSidebarMo, 400);
    }
  }

  globalThis.INSEARCH_syncSplitSidebar = install;
})();