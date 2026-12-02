(() => {
  const ROOT = "insearch-chat";
  const DOCK_MARK = "data-insearch-chat-dock";
  const DOCKED_IDS = new WeakSet();

  const DEFAULTS = {
    enabled: true,
    panelWidth: 380,
    bridgeLinks: true,
    routeImagesToSearch: true,
    routeExternalAsSearch: true,
  };

  const collectDocks = globalThis.INSEARCH_collectGeminiDocks ?? (() => []);

  /** @type {typeof DEFAULTS} */
  let settings = { ...DEFAULTS };

  function applyRootVars() {
    const w = Math.min(480, Math.max(280, settings.panelWidth || 380));
    document.documentElement.style.setProperty("--insearch-chat-width", `${w}px`);
    document.documentElement.classList.toggle(`${ROOT}-split`, settings.enabled);
  }

  function clearDock(el) {
    if (!el.hasAttribute(DOCK_MARK)) return;
    el.removeAttribute(DOCK_MARK);
    [
      "position",
      "left",
      "right",
      "top",
      "bottom",
      "height",
      "width",
      "max-width",
      "min-width",
      "z-index",
      "margin",
      "transform",
      "box-shadow",
    ].forEach((p) => el.style.removeProperty(p));
  }

  function pinDockRight(el) {
    if (!el || DOCKED_IDS.has(el)) return;
    el.setAttribute(DOCK_MARK, "1");
    DOCKED_IDS.add(el);
    el.style.setProperty("pointer-events", "auto", "important");
  }

  function reclaimSearchColumn() {
    document.body.style.setProperty("padding-left", "0", "important");
    document.body.style.setProperty("margin-left", "0", "important");
    const selectors = [
      "#center_col",
      "#rcnt",
      "#search",
      "#appbar",
      "#searchform",
      "header[role='banner']",
      "#gb",
    ];
    for (const sel of selectors) {
      const node = document.querySelector(sel);
      if (!node) continue;
      node.style.setProperty("margin-left", "0", "important");
      node.style.setProperty("padding-left", "0", "important");
    }
  }

  function restoreAll() {
    document.querySelectorAll(`[${DOCK_MARK}]`).forEach(clearDock);
    document.body.style.removeProperty("padding-right");
    reclaimSearchColumn();
    document.documentElement.classList.remove(ROOT, `${ROOT}-split`);
    document.documentElement.style.removeProperty("--insearch-chat-width");
  }

  function applyLayout() {
    if (!settings.enabled) {
      restoreAll();
      return;
    }

    document.documentElement.classList.add(ROOT);
    applyRootVars();
    reclaimSearchColumn();

    const docks = collectDocks();
    if (docks.length === 0) {
      document.documentElement.classList.remove(`${ROOT}-split`);
      document.body.style.removeProperty("padding-right");
      return;
    }

    document.documentElement.classList.add(`${ROOT}-split`);
    for (const dock of docks) {
      pinDockRight(dock);
    }

    document.querySelectorAll(`[${DOCK_MARK}]`).forEach((el) => {
      if (!docks.includes(el)) clearDock(el);
    });
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    const run = () => {
      scheduled = false;
      applyLayout();
    };
    if ("requestIdleCallback" in window) {
      requestIdleCallback(run, { timeout: 250 });
    } else {
      requestAnimationFrame(run);
    }
  }

  function loadSettings() {
    document.documentElement.classList.toggle(ROOT, settings.enabled);
    if (!chrome.storage?.sync) {
      applyLayout();
      new MutationObserver(schedule).observe(document.documentElement, {
        childList: true,
        subtree: true,
      });
      schedule();
      return;
    }
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      new MutationObserver(schedule).observe(document.documentElement, {
        childList: true,
        subtree: true,
      });
      schedule();
    });
  }

  loadSettings();

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== "sync") return;
    Object.keys(DEFAULTS).forEach((key) => {
      if (changes[key]) settings[key] = changes[key].newValue;
    });
    schedule();
  });
})();