/**
 * Hide Google's left AI / Gemini agent dock on Search.
 * Cannot remove Google's code — only hides DOM on the client.
 */
(() => {
  const RESULTS_SELECTOR = "#center_col, #search, #rso, #searchform, [name='q']";
  const DOCK_MARK = "data-search-without-ai-dock";
  const GEMINI_HREF =
    /(?:gemini|bard)\.google|genai|aistudio|[?&]udm=50(?:&|$)|\/chat\b|aimode/i;
  const ARIA_GEMINI =
    /\b(gemini|ai\s*mode|ai\s*agent|google\s*ai)\b|new\s+chat|chat\s+history|start\s+chat|ask\s+gemini|open\s+gemini/i;
  const MAX_DOCK_WIDTH = 400;
  const MAX_DOCK_LEFT = 120;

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

  function isSafeRailRoot(el) {
    if (!el || el === document.body || el === document.documentElement) return false;
    if (containsResults(el)) return false;
    if (el.querySelector("a[href] h3, .yuRUbf, .LC20lb")) return false;
    if (el.querySelector('input[name="q"], textarea[name="q"]') && el.querySelector("#rso")) {
      return false;
    }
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
      rect.height >= viewportH * 0.35
    );
  }

  function findLeftRailsByGeometry() {
    const roots = new Set();
    const viewportH = window.innerHeight || 800;

    walkShadowRoots(document.body, (el) => {
      if (!el.matches?.("a, button, [role='button'], [data-ved], [aria-label]")) return;
      if (el.closest("#rso, #center_col, #searchform, [role='navigation']")) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      if (rect.left > MAX_DOCK_LEFT) return;

      const root = climbLeftDock(el);
      const r = root.getBoundingClientRect();
      if (!looksLikeLeftDock(r, viewportH)) return;
      if (!isSafeRailRoot(root)) return;
      roots.add(root);
    });

    const list = [...roots];
    return list.filter(
      (el) => !list.some((other) => other !== el && other.contains(el)),
    );
  }

  function findFixedLeftDocks() {
    const roots = new Set();
    const vh = window.innerHeight || 800;

    for (const el of document.querySelectorAll("div, aside, nav, header, section")) {
      if (containsResults(el)) continue;
      const style = getComputedStyle(el);
      if (!["fixed", "sticky", "absolute"].includes(style.position)) continue;
      const rect = el.getBoundingClientRect();
      if (!looksLikeLeftDock(rect, vh)) continue;
      if (!isSafeRailRoot(el)) continue;
      roots.add(el);
    }
    return [...roots];
  }

  /** First flex/grid column to the left of the search chrome. */
  function findLayoutLeftColumns() {
    const roots = new Set();
    const vh = window.innerHeight || 800;
    const search =
      document.querySelector('#searchform, form[action="/search"]') ||
      document.querySelector('[role="search"]');
    if (!search) return [];

    let anchor = search.closest("div");
    for (let depth = 0; depth < 8 && anchor; depth++) {
      const parent = anchor.parentElement;
      if (!parent || parent === document.body) break;
      for (const child of parent.children) {
        if (child === anchor || child.contains(anchor)) continue;
        if (containsResults(child)) continue;
        const r = child.getBoundingClientRect();
        const a = anchor.getBoundingClientRect();
        if (r.right > a.left + 40) continue;
        if (!looksLikeLeftDock(r, vh) && r.width > MAX_DOCK_WIDTH) continue;
        if (r.width >= 16 && r.width <= MAX_DOCK_WIDTH && isSafeRailRoot(child)) {
          roots.add(child);
        }
      }
      anchor = parent;
    }
    return [...roots];
  }

  /** Top-level body children that are mostly a left dock (common on new Search layouts). */
  function findBodyLeftDocks() {
    const roots = new Set();
    const vh = window.innerHeight || 800;

    for (const child of document.body.children) {
      if (child.tagName === "SCRIPT" || child.tagName === "STYLE") continue;
      const r = child.getBoundingClientRect();
      if (containsResults(child)) {
        for (const inner of child.children) {
          if (!(inner instanceof HTMLElement)) continue;
          const ir = inner.getBoundingClientRect();
          if (looksLikeLeftDock(ir, vh) && isSafeRailRoot(inner)) roots.add(inner);
        }
        continue;
      }
      if (looksLikeLeftDock(r, vh) && isSafeRailRoot(child)) roots.add(child);
    }
    return [...roots];
  }

  function dedupeOutermost(roots) {
    const list = [...roots];
    return list.filter(
      (el) => !list.some((other) => other !== el && other.contains(el)),
    );
  }

  function collectGeminiRails() {
    const roots = new Set();

    const consider = (node) => {
      const root = climbToRailRoot(node);
      if (isSafeRailRoot(root)) roots.add(root);
    };

    document.querySelectorAll(".gwi4t, [class*='gwi4']").forEach(consider);

    document.querySelectorAll("a[href]").forEach((link) => {
      if (!GEMINI_HREF.test(link.getAttribute("href") || "")) return;
      if (link.closest("#rso, #center_col, [role='navigation']")) return;
      consider(link);
    });

    document.querySelectorAll("[aria-label]").forEach((el) => {
      const label = el.getAttribute("aria-label") || "";
      if (
        !ARIA_GEMINI.test(label) &&
        !/^(main menu|settings|menu|history)$/i.test(label)
      ) {
        return;
      }
      if (el.closest("#rso, #center_col, [role='navigation']")) return;
      if (el.getBoundingClientRect().left > MAX_DOCK_LEFT) return;
      consider(el);
    });

    document
      .querySelectorAll('img[alt*="Gemini" i], svg[aria-label*="Gemini" i]')
      .forEach((el) => {
        if (el.closest("#rso, #center_col")) return;
        consider(el);
      });

    findLeftRailsByGeometry().forEach((el) => roots.add(el));
    findFixedLeftDocks().forEach((el) => roots.add(el));
    findLayoutLeftColumns().forEach((el) => roots.add(el));
    findBodyLeftDocks().forEach((el) => roots.add(el));

    return dedupeOutermost(roots);
  }

  globalThis.SEARCH_WITHOUT_AI_collectGeminiRails = collectGeminiRails;
  globalThis.SEARCH_WITHOUT_AI_markDock = (el) => {
    if (el?.setAttribute) el.setAttribute(DOCK_MARK, "1");
  };
  globalThis.SEARCH_BEFORE_AI_collectGeminiRails = collectGeminiRails;
})();