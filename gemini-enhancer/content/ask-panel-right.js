/**
 * Navigate split: move Ask anything / agent UI into the right AI column.
 * Handles left-fixed rails AND bottom-center composer bars.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const MARK = "data-insearch-ask-right";
  const MARK_COMPOSER = "composer";

  const ASK_SELECTORS = [
    'textarea[placeholder*="Ask" i]',
    'input[placeholder*="Ask" i]',
    '[aria-label*="Ask anything" i]',
    '[aria-label*="Ask a follow" i]',
    '[contenteditable="true"][aria-label*="Ask" i]',
    '[placeholder*="Ask anything" i]',
  ].join(", ");

  function aiColumnLeftPx() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(
      "--insearch-search-width",
    );
    const v = parseFloat(raw);
    if (Number.isFinite(v) && raw.includes("vw")) {
      return (window.innerWidth * v) / 100;
    }
    return window.innerWidth * 0.6;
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

  /** Gemini thread list rail (New thread / Recent) — never reparent or restyle. */
  function isThreadSidebar(el) {
    if (!el?.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const split = aiColumnLeftPx();
    if (r.width <= 0) return false;
    const sample =
      [el.getAttribute("aria-label"), el.getAttribute("role"), el.textContent]
        .filter(Boolean)
        .join(" ")
        .slice(0, 2500) || "";
    const hasNav =
      /new\s+thread|search\s+threads|notebooks|\brecent\b|settings/i.test(sample) &&
      !looksLikeAskField(el) &&
      !el.querySelector(ASK_SELECTORS);
    if (hasNav && r.left < split * 0.92) return true;
    return r.width <= 340 && r.left < 96 && r.height >= vh * 0.35;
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

  function climbComposerRoot(start) {
    let el = start;
    let root = start;
    const vh = window.innerHeight || 800;
    for (let i = 0; i < 10 && el?.parentElement; i++) {
      const parent = el.parentElement;
      if (inSerpFrame(parent)) break;
      if (isThreadSidebar(parent)) break;
      const r = parent.getBoundingClientRect();
      const st = getComputedStyle(parent);
      if (r.height > vh * 0.85 && !isBottomComposer(parent)) break;
      if (isBottomComposer(parent) || st.position === "fixed" || st.position === "sticky") {
        root = parent;
      }
      if (parent === document.body || parent.id === "rcnt") break;
      el = parent;
    }
    return root;
  }

  function styleComposerSurfaceOnly(el) {
    el.style.setProperty("background", "transparent", "important");
    el.style.setProperty("background-color", "transparent", "important");
    el.style.setProperty("box-shadow", "none", "important");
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
    return r.right > window.innerWidth - 4 || r.left < aiColumnLeftPx() - 8;
  }

  function pinBottomComposer(el) {
    if (!el || el.getAttribute?.(MARK)) return;
    if (inSerpFrame(el)) return;

    const splitPx = aiColumnLeftPx();
    const vw = window.innerWidth;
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

    if (useColumnBox) {
      const cw = cb.getBoundingClientRect().width;
      const leftPx = cbLeft + pad;
      const w = Math.max(120, cw - pad * 2);
      el.style.setProperty("left", `${leftPx}px`, "important");
      el.style.setProperty("width", `${w}px`, "important");
      el.style.setProperty("max-width", `${w}px`, "important");
      el.style.setProperty("right", "auto", "important");
    } else {
      const leftPx = splitPx + pad;
      const w = Math.max(120, colWidth - pad * 2);
      el.style.setProperty("left", `${leftPx}px`, "important");
      el.style.setProperty("width", `${w}px`, "important");
      el.style.setProperty("max-width", `${w}px`, "important");
      el.style.setProperty("right", "auto", "important");
    }
    styleComposerSurfaceOnly(el);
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
        "background",
        "background-color",
        "box-shadow",
      ]) {
        el.style.removeProperty(prop);
      }
    }
  }

  function repositionAskPanel() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      clearPins();
      return;
    }

    const pinned = new Set();

    const addComposer = (node) => {
      const root = climbComposerRoot(node);
      if (!root || pinned.has(root) || inSerpFrame(root) || isThreadSidebar(root)) return;
      if (!isBottomComposer(root) && !looksLikeAskField(root) && !root.querySelector(ASK_SELECTORS)) {
        return;
      }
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
      if (inSerpFrame(el) || pinned.has(el) || isThreadSidebar(el)) continue;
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

  globalThis.INSEARCH_repositionAskPanel = scheduleReposition;
})();