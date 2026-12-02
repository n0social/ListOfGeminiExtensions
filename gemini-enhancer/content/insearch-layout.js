(() => {
  const ROOT = "insearch-chat";
  const DOCK_MARK = "data-insearch-chat-dock";
  const DOCKED_IDS = new WeakSet();

  const DEFAULTS = {
    enabled: true,
    panelWidth: 420,
    splitAiMode: true,
    bridgeLinks: true,
    routeImagesToSearch: true,
    routeExternalAsSearch: true,
  };

  const collectDocks =
    globalThis.INSEARCH_collectAiModePanels ?? globalThis.INSEARCH_collectGeminiDocks ?? (() => []);
  const isAiModeUrl = globalThis.INSEARCH_isAiModeUrl ?? (() => false);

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

  function revealOrganicResults() {
    const rso = document.querySelector("#rso");
    if (!rso) return false;
    const chain = [rso, rso.closest("#center_col"), document.querySelector("#center_col")].filter(
      Boolean,
    );
    for (const el of chain) {
      if (el instanceof HTMLElement) {
        el.style.removeProperty("display");
        el.style.removeProperty("visibility");
        el.style.removeProperty("opacity");
      }
    }
    return true;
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

  function isDebug() {
    try {
      return new URLSearchParams(location.search).has("insearch_debug");
    } catch {
      return false;
    }
  }

  function paintDebug(docks) {
    if (!isDebug()) return;
    let bar = document.getElementById("insearch-debug-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "insearch-debug-bar";
      bar.style.cssText =
        "position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#0f172a;color:#a7f3d0;font:11px/1.4 ui-monospace,monospace;padding:10px;max-height:42vh;overflow:auto;border-top:2px solid #34d399;white-space:pre-wrap;";
      document.documentElement.appendChild(bar);
    }
    const dock = document.querySelector(`[${DOCK_MARK}]`);
    const rect = dock?.getBoundingClientRect();
    const snapshot = {
      ts: Date.now(),
      docksFound: docks.length,
      dockIds: docks.map((d) => d.id || d.className?.slice?.(0, 40) || d.tagName),
      htmlClass: document.documentElement.className,
      bodyPaddingRight: getComputedStyle(document.body).paddingRight,
      dockMark: Boolean(dock?.hasAttribute(DOCK_MARK)),
      dockRect: rect
        ? {
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
          }
        : null,
      viewportW: window.innerWidth,
      bridgeHits: globalThis.__INSEARCH_bridgeHits ?? 0,
      aiModeUrl: isAiModeUrl(),
      organicVisible: Boolean(document.querySelector("#rso h3")),
      settings,
    };
    bar.textContent = `Insearch debug — add ?insearch_debug=1\n${JSON.stringify(snapshot, null, 2)}`;
    globalThis.INSEARCH_debugSnapshot = () => snapshot;
  }

  function applyLayout() {
    if (!settings.enabled) {
      restoreAll();
      paintDebug([]);
      return;
    }

    document.documentElement.classList.add(ROOT);
    applyRootVars();
    reclaimSearchColumn();
    if (isAiModeUrl()) {
      revealOrganicResults();
      document.documentElement.classList.add(`${ROOT}-aimode`);
    } else {
      document.documentElement.classList.remove(`${ROOT}-aimode`);
    }

    const docks = collectDocks();
    if (docks.length === 0) {
      document.querySelectorAll(`[${DOCK_MARK}]`).forEach(clearDock);
      document.documentElement.classList.remove(`${ROOT}-split`);
      document.body.style.removeProperty("padding-right");
      paintDebug(docks);
      return;
    }

    document.documentElement.classList.add(`${ROOT}-split`);
    for (const dock of docks) {
      pinDockRight(dock);
    }

    document.querySelectorAll(`[${DOCK_MARK}]`).forEach((el) => {
      if (!docks.includes(el)) clearDock(el);
    });

    paintDebug(docks);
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