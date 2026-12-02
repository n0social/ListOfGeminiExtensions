/**
 * Find Google's Gemini / AI agent dock on Search (left rail today).
 * Shared heuristics with AiRemover — here we reposition instead of hide.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const RESULTS_SELECTOR = "#center_col, #search, #rso, #searchform, [name='q']";
  const GEMINI_HREF =
    /(?:gemini|bard)\.google|genai|aistudio|[?&]udm=50(?:&|$)|\/chat\b|aimode/i;
  const ARIA_GEMINI =
    /\b(gemini|ai\s*mode|ai\s*agent|google\s*ai)\b|new\s+chat|chat\s+history|start\s+chat|ask\s+gemini|open\s+gemini|chat\s+about/i;
  const MAX_DOCK_WIDTH = 440;
  const MAX_DOCK_LEFT = 140;

  const containsResults = (el) =>
    el?.matches?.(RESULTS_SELECTOR) ||
    Boolean(el?.querySelector?.(RESULTS_SELECTOR));

  function walkShadowRoots(root, visit) {
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (node?.nodeType !== 1) continue;
      visit(node);
      if (node.shadowRoot) stack.push(node.shadowRoot);
      for (const child of node.children || []) stack.push(child);
    }
  }

  function isSafeDockRoot(el) {
    if (!el || el === document.body || el === document.documentElement) return false;
    if (containsResults(el)) return false;
    if (el.querySelector("a[href] h3, .yuRUbf, .LC20lb")) return false;
    return true;
  }

  function climbToRailRoot(start) {
    let el = start;
    let candidate = start;
    while (el?.parentElement && el.parentElement !== document.documentElement) {
      const parent = el.parentElement;
      if (containsResults(parent)) break;
      const rect = parent.getBoundingClientRect();
      const narrowSideRail =
        rect.width > 0 &&
        rect.width <= MAX_DOCK_WIDTH &&
        rect.left < MAX_DOCK_LEFT &&
        rect.height > 200;
      if (
        parent.classList.contains("gwi4t") ||
        parent.querySelector?.(".gwi4t, [class*='gwi4']") ||
        narrowSideRail
      ) {
        candidate = parent;
      }
      el = parent;
    }
    return candidate;
  }

  function climbLeftDock(start) {
    let root = start;
    for (let i = 0; i < 12; i++) {
      const parent = root.parentElement;
      if (!parent || parent === document.documentElement) break;
      if (containsResults(parent)) break;
      const rect = parent.getBoundingClientRect();
      if (rect.width > MAX_DOCK_WIDTH + 40 || rect.left > MAX_DOCK_LEFT) break;
      root = parent;
    }
    return root;
  }

  function looksLikeLeftDock(rect, viewportH) {
    return (
      rect.width >= 16 &&
      rect.width <= MAX_DOCK_WIDTH &&
      rect.left < MAX_DOCK_LEFT &&
      rect.height >= viewportH * 0.3
    );
  }

  function collectGeminiDocks() {
    const roots = new Set();
    const vh = window.innerHeight || 800;

    const consider = (node) => {
      const root = climbToRailRoot(node);
      if (isSafeDockRoot(root)) roots.add(root);
    };

    document.querySelectorAll(".gwi4t, [class*='gwi4']").forEach(consider);

    walkShadowRoots(document.body, (el) => {
      const label = el.getAttribute?.("aria-label") || "";
      if (ARIA_GEMINI.test(label) && el.getBoundingClientRect().left < MAX_DOCK_LEFT) {
        consider(el);
      }
    });

    document.querySelectorAll("a[href]").forEach((link) => {
      if (!GEMINI_HREF.test(link.getAttribute("href") || "")) return;
      if (link.closest("#rso, #center_col, [role='navigation']")) return;
      consider(link);
    });

    for (const el of document.querySelectorAll("div, aside, nav, section")) {
      if (containsResults(el)) continue;
      const rect = el.getBoundingClientRect();
      if (!looksLikeLeftDock(rect, vh)) continue;
      if (!isSafeDockRoot(el)) continue;
      const root = climbLeftDock(el);
      roots.add(root);
    }

    const list = [...roots];
    return list.filter(
      (el) => !list.some((other) => other !== el && other.contains(el)),
    );
  }

  globalThis.INSEARCH_collectGeminiDocks = collectGeminiDocks;
})();