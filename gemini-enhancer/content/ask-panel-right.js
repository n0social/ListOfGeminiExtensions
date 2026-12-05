/**
 * Navigate split: move Ask anything / agent UI into the right AI column.
 * Handles left-fixed rails AND bottom-center composer bars.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const MARK = "data-insearch-ask-right";
  const MARK_COMPOSER = "composer";
  const MARK_PANEL = "panel";

  const ASK_SELECTORS = [
    'textarea[placeholder*="Ask" i]',
    'input[placeholder*="Ask" i]',
    '[aria-label*="Ask anything" i]',
    '[aria-label*="Ask a follow" i]',
    '[contenteditable="true"][aria-label*="Ask" i]',
    '[placeholder*="Ask anything" i]',
  ].join(", ");

  function viewportWidthPx() {
    return globalThis.INSEARCH_viewportWidthPx?.() ?? window.innerWidth;
  }

  function aiColumnLeftPx() {
    const pxVar = getComputedStyle(document.documentElement).getPropertyValue(
      "--insearch-split-left-px",
    );
    const splitPx = parseFloat(pxVar);
    if (Number.isFinite(splitPx) && splitPx > 0) return splitPx;

    const raw = getComputedStyle(document.documentElement).getPropertyValue(
      "--insearch-search-width",
    );
    const v = parseFloat(raw);
    const vw = viewportWidthPx();
    if (Number.isFinite(v) && raw.includes("vw")) {
      return (vw * v) / 100;
    }
    return vw * 0.6;
  }

  function inSerpFrame(el) {
    return Boolean(el?.closest?.("#insearch-serp-frame-host, #insearch-serp-frame"));
  }

  function looksLikeAskField(el) {
    if (!el?.matches) return false;
    if (el.matches(ASK_SELECTORS)) return true;
    const parts = [el.getAttribute("placeholder"), el.getAttribute("aria-label"), el.textContent]
      .filter(Boolean)
      .join(" ");
    return /ask\s+anything/i.test(parts);
  }

  function isBottomComposer(el) {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    return r.height > 0 && r.height < 220 && r.bottom >= vh - 140 && r.width >= 120;
  }

  /** Bar is anchored in the left/center of the viewport, not in the AI column. */
  function misplacedComposer(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 80 || r.height < 24) return false;
    const split = aiColumnLeftPx();
    const cx = r.left + r.width / 2;
    if (isBottomComposer(el)) {
      return cx < split + r.width * 0.35 || r.right <= split + 48;
    }
    return r.left < split - 24;
  }

  const MAX_COMPOSER_SHELL_H = 260;

  function climbComposerRoot(start) {
    let el = start;
    let root = start;
    const vh = window.innerHeight || 800;
    for (let i = 0; i < 10 && el?.parentElement; i++) {
      const parent = el.parentElement;
      if (inSerpFrame(parent)) break;
      const r = parent.getBoundingClientRect();
      const st = getComputedStyle(parent);
      if (r.height > vh * 0.45) break;
      if (r.height > MAX_COMPOSER_SHELL_H && !isBottomComposer(parent)) break;
      if (isBottomComposer(parent)) {
        root = parent;
      } else if (
        (st.position === "fixed" || st.position === "sticky") &&
        r.height <= MAX_COMPOSER_SHELL_H &&
        r.bottom >= vh - 160
      ) {
        root = parent;
      }
      if (parent === document.body || parent.id === "rcnt") break;
      el = parent;
    }
    const finalR = root.getBoundingClientRect();
    if (finalR.height > MAX_COMPOSER_SHELL_H) {
      return start;
    }
    return root;
  }

  function parseRgb(color) {
    const m = String(color).match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  }

  /** Google composer footer underlay (#22242A and close neighbors), not transcript chrome. */
  function isPillUnderlayColor(color) {
    if (!color) return false;
    if (/22242a|#22242A/i.test(color)) return true;
    const rgb = parseRgb(color);
    if (!rgb) return false;
    const [r, g, b] = rgb;
    return r >= 28 && r <= 52 && g >= 30 && g <= 52 && b >= 36 && b <= 58;
  }

  function stripComposerUnderlay(root) {
    if (root?.getAttribute?.(MARK) !== MARK_COMPOSER) return;
    const shell = root.getBoundingClientRect();
    const vh = window.innerHeight;
    const mark = "data-insearch-underlay-cleared";

    const clearShell = (el) => {
      if (!el || el.getAttribute?.(mark)) return;
      el.setAttribute(mark, "1");
      el.style.setProperty("background", "transparent", "important");
      el.style.setProperty("background-color", "transparent", "important");
      el.style.setProperty("background-image", "none", "important");
      el.style.setProperty("box-shadow", "none", "important");
    };

    for (const el of [root, ...root.querySelectorAll(":scope > *")]) {
      const r = el.getBoundingClientRect();
      if (r.height > shell.height + 8) continue;
      if (r.bottom < vh - 220) continue;
      const cs = getComputedStyle(el);
      const grad = cs.backgroundImage && cs.backgroundImage !== "none";
      if (isPillUnderlayColor(cs.backgroundColor) || grad) clearShell(el);
    }

    for (const el of root.querySelectorAll("*")) {
      if (el.closest(ASK_SELECTORS) || el.matches?.(ASK_SELECTORS)) continue;
      const r = el.getBoundingClientRect();
      if (r.height > 200 || r.bottom < vh - 200) continue;
      if (r.top < shell.top - 4) continue;
      const cs = getComputedStyle(el);
      if (
        isPillUnderlayColor(cs.backgroundColor) ||
        (cs.backgroundImage && cs.backgroundImage !== "none")
      ) {
        clearShell(el);
      }
    }
  }

  function pinFullPanel(el) {
    if (!el || el.getAttribute?.(MARK)) return;
    if (inSerpFrame(el)) return;
    el.setAttribute(MARK, MARK_PANEL);
    const navSplit = Boolean(globalThis.INSEARCH_isNavigateSplitActive?.());
    el.style.setProperty("position", "fixed", "important");
    if (navSplit) {
      el.style.setProperty("left", "var(--insearch-split-left-px)", "important");
      el.style.setProperty("right", "auto", "important");
      el.style.setProperty(
        "width",
        "calc(var(--insearch-vv-width) - var(--insearch-split-left-px))",
        "important",
      );
      el.style.setProperty(
        "max-width",
        "calc(var(--insearch-vv-width) - var(--insearch-split-left-px))",
        "important",
      );
    } else {
      el.style.setProperty("left", "var(--insearch-search-width)", "important");
      el.style.setProperty("right", "0", "important");
      el.style.setProperty("width", "var(--insearch-ai-width)", "important");
      el.style.setProperty("max-width", "var(--insearch-ai-width)", "important");
    }
    el.style.setProperty("margin-left", "0", "important");
    el.style.setProperty("top", "0", "important");
    el.style.setProperty("bottom", "0", "important");
    el.style.setProperty("min-height", "100dvh", "important");
    el.style.setProperty("transform", "none", "important");
    el.style.setProperty("z-index", "3", "important");
    el.style.setProperty("box-sizing", "border-box", "important");
    el.style.setProperty("overflow-x", "hidden", "important");
  }

  function fixedOffsetParent(el) {
    let node = el.parentElement;
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node);
      if (
        s.transform !== "none" ||
        s.translate !== "none" ||
        s.filter !== "none" ||
        s.perspective !== "none" ||
        (s.willChange && s.willChange.includes("transform"))
      ) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function bleedsViewport(el) {
    const r = el.getBoundingClientRect();
    const vw = viewportWidthPx();
    const splitPx = aiColumnLeftPx();
    return r.right > vw - 4 || r.left < splitPx - 8;
  }

  function pinBottomComposer(el) {
    if (!el) return;
    if (inSerpFrame(el)) return;

    const splitPx = aiColumnLeftPx();
    const vw = viewportWidthPx();
    const pad = 16;
    const colWidth = Math.max(200, vw - splitPx);
    const cb = fixedOffsetParent(el);
    const cbLeft = cb ? cb.getBoundingClientRect().left : splitPx;
    const useColumnBox = cb && cbLeft >= splitPx - 12;

    el.setAttribute(MARK, MARK_COMPOSER);
    el.style.setProperty("position", "fixed", "important");
    el.style.setProperty("margin", "0", "important");
    el.style.setProperty("top", "auto", "important");
    el.style.setProperty("bottom", "0", "important");
    el.style.setProperty("min-height", "unset", "important");
    el.style.setProperty("height", "auto", "important");
    el.style.setProperty("transform", "none", "important");
    el.style.setProperty("translate", "none", "important");
    el.style.setProperty("z-index", "10", "important");
    el.style.setProperty("box-sizing", "border-box", "important");

    const colRight = vw - pad;
    if (useColumnBox) {
      let leftPx = Math.max(splitPx + pad, cbLeft + pad);
      let rightBound = Math.min(colRight, cbLeft + cb.getBoundingClientRect().width - pad);
      if (rightBound <= leftPx) {
        leftPx = splitPx + pad;
        rightBound = colRight;
      }
      const w = Math.max(120, rightBound - leftPx);
      el.style.setProperty("left", `${leftPx}px`, "important");
      el.style.setProperty("width", `${w}px`, "important");
      el.style.setProperty("max-width", `${w}px`, "important");
      el.style.setProperty("right", "auto", "important");
    } else {
      const leftPx = splitPx + pad;
      const w = Math.max(120, Math.min(colWidth - pad * 2, colRight - leftPx));
      el.style.setProperty("left", `${leftPx}px`, "important");
      el.style.setProperty("width", `${w}px`, "important");
      el.style.setProperty("max-width", `${w}px`, "important");
      el.style.setProperty("right", "auto", "important");
    }
    stripComposerUnderlay(el);
  }

  function walkForAsk(root, visit) {
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (node?.nodeType !== 1) continue;
      visit(node);
      if (node.shadowRoot) stack.push(node.shadowRoot);
      for (const child of node.children || []) stack.push(child);
    }
  }

  function clearPins() {
    for (const el of document.querySelectorAll(`[${MARK}]`)) {
      el.removeAttribute(MARK);
      for (const prop of [
        "position",
        "left",
        "right",
        "width",
        "max-width",
        "margin",
        "margin-left",
        "top",
        "bottom",
        "min-height",
        "height",
        "transform",
        "translate",
        "z-index",
      ]) {
        el.style.removeProperty(prop);
      }
    }
  }

  const CLAMP_COL_MARK = "data-insearch-ai-clamp";

  function clampNavigateColumns() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) return false;
    const splitPx = aiColumnLeftPx();
    const vw = viewportWidthPx();
    const maxW = Math.max(200, vw - splitPx);
    let n = 0;
    const colSel = ["#center_col", "#cnt", "#rcnt"];
    for (const sel of colSel) {
      for (const el of document.querySelectorAll(sel)) {
        if (inSerpFrame(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 80) continue;
        const bleedsLeft = r.left < splitPx - 12;
        const bleedsWide = r.width > maxW + 24;
        if (!bleedsLeft && !bleedsWide) continue;
        el.setAttribute(CLAMP_COL_MARK, "1");
        el.style.setProperty("margin-left", "var(--insearch-split-left-px)", "important");
        el.style.setProperty(
          "width",
          "calc(var(--insearch-vv-width) - var(--insearch-split-left-px))",
          "important",
        );
        el.style.setProperty(
          "max-width",
          "calc(var(--insearch-vv-width) - var(--insearch-split-left-px))",
          "important",
        );
        el.style.setProperty("box-sizing", "border-box", "important");
        el.style.setProperty("overflow-x", "hidden", "important");
        n += 1;
      }
    }
    for (const el of document.querySelectorAll('.WzWwpc[role="main"], [data-xid="Lr04i"]')) {
      if (inSerpFrame(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 120 && r.width < 200) continue;
      if (r.left >= splitPx - 8 && r.width <= maxW + 16 && r.right <= vw + 4) continue;
      pinFullPanel(el);
      n += 1;
    }
    for (const el of document.querySelectorAll(".gwi4t, [class*='gwi4']")) {
      if (inSerpFrame(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 160) continue;
      if (misplacedComposer(el) || r.left < splitPx - 8 || r.width > maxW + 24) {
        pinFullPanel(el);
        n += 1;
      }
    }
    return n > 0;
  }

  function repositionAskPanel() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      clearPins();
      return;
    }

    clampNavigateColumns();

    const pinned = new Set();

    for (const el of document.querySelectorAll(`[${MARK}="${MARK_COMPOSER}"]`)) {
      pinBottomComposer(el);
      pinned.add(el);
    }

    for (const el of document.querySelectorAll(".gwi4t, [class*='gwi4']")) {
      if (misplacedComposer(el) && !isBottomComposer(el)) {
        pinFullPanel(el);
        pinned.add(el);
      }
    }

    const addComposer = (node) => {
      const root = climbComposerRoot(node);
      if (!root || pinned.has(root) || inSerpFrame(root)) return;
      const h = root.getBoundingClientRect().height;
      if (h > MAX_COMPOSER_SHELL_H) return;
      if (!misplacedComposer(root) && !bleedsViewport(root)) return;
      pinBottomComposer(root);
      pinned.add(root);
    };

    walkForAsk(document.body, (node) => {
      if (looksLikeAskField(node)) addComposer(node);
    });

    for (const node of document.querySelectorAll(ASK_SELECTORS)) {
      addComposer(node);
    }

    for (const el of document.querySelectorAll("div, form, footer, section")) {
      if (inSerpFrame(el) || pinned.has(el)) continue;
      if (!isBottomComposer(el)) continue;
      if (!looksLikeAskField(el) && !el.querySelector(ASK_SELECTORS)) continue;
      if (!misplacedComposer(el) && !bleedsViewport(el)) continue;
      pinBottomComposer(el);
      pinned.add(el);
    }
  }

  let watchObs = null;
  let debounce = 0;

  function scheduleReposition() {
    repositionAskPanel();
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      watchObs?.disconnect();
      watchObs = null;
      return;
    }
    if (watchObs) return;
    watchObs = new MutationObserver(() => {
      if (debounce) return;
      debounce = window.setTimeout(() => {
        debounce = 0;
        repositionAskPanel();
      }, 280);
    });
    watchObs.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });
  }

  function reclaimNavigateSplit() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) return;
    document.documentElement.setAttribute("data-insearch-split-reclaim", "1");
    globalThis.INSEARCH_syncViewportSplit?.();
    globalThis.INSEARCH_syncSplitSidebar?.();
    clampNavigateColumns();
    repositionAskPanel();
    globalThis.INSEARCH_forceLayout?.();
    window.setTimeout(() => {
      document.documentElement.removeAttribute("data-insearch-split-reclaim");
    }, 2000);
  }

  globalThis.INSEARCH_repositionAskPanel = scheduleReposition;
  globalThis.INSEARCH_clampAiMainColumn = clampNavigateColumns;
  globalThis.INSEARCH_reclaimNavigateSplit = reclaimNavigateSplit;
})();