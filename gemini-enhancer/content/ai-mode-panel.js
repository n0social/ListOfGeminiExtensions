/**
 * Find Google Search "AI Mode" UI (udm=50, AI Mode tab, agent rail) for right-side layout.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const UDM = "50";
  const RESULTS_SELECTOR = "#center_col, #search, #rso, #searchform, [name='q']";
  const ARIA_AI =
    /\b(ai\s*mode|gemini|google\s*ai|ai\s*agent)\b|chat\s+about|ask\s+gemini/i;
  const TEXT_AI = /\bai\s*mode\b|gemini\b/i;
  const MAX_PANEL_WIDTH = 560;
  const MAX_PANEL_LEFT = 180;

  const containsResults = (el) =>
    el?.matches?.(RESULTS_SELECTOR) ||
    Boolean(el?.querySelector?.(RESULTS_SELECTOR));

  function isAiModeUrl() {
    try {
      return new URL(location.href).searchParams.get("udm") === UDM;
    } catch {
      return location.href.includes(`udm=${UDM}`);
    }
  }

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

  function isSearchFilterBar(el) {
    if (!el?.closest) return false;
    if (el.closest('[role="navigation"], [role="tablist"], #appbar, nav[role="list"]')) {
      return true;
    }
    const r = el.getBoundingClientRect();
    return r.height < 80 && r.width < window.innerWidth * 0.9;
  }

  function isSafePanelRoot(el) {
    if (!el || el === document.body || el === document.documentElement) return false;
    if (el.matches?.('a, button, [role="tab"], [role="listitem"]')) return false;
    if (isSearchFilterBar(el)) return false;
    if (el.querySelector("a[href] h3, .yuRUbf, .LC20lb") && el.querySelector("#rso")) {
      return false;
    }
    if (containsResults(el) && el.querySelector("#rso")) return false;
    const rect = el.getBoundingClientRect();
    if (rect.left > MAX_PANEL_LEFT && !isAiModeUrl()) return false;
    return true;
  }

  function climbToPanel(start, maxSteps = 14) {
    let root = start;
    let best = start;
    for (let i = 0; i < maxSteps; i++) {
      const parent = root.parentElement;
      if (!parent || parent === document.documentElement) break;
      if (parent.querySelector("#rso") && parent !== root) break;
      const rect = parent.getBoundingClientRect();
      if (
        rect.width > 0 &&
        rect.width <= MAX_PANEL_WIDTH &&
        rect.left < MAX_PANEL_LEFT &&
        rect.height > 200
      ) {
        best = parent;
      }
      root = parent;
    }
    return best;
  }

  function looksLikeLeftPanel(rect, vh) {
    return (
      rect.width >= 20 &&
      rect.width <= MAX_PANEL_WIDTH &&
      rect.left < MAX_PANEL_LEFT &&
      rect.height >= vh * 0.28
    );
  }

  function panelHasAiSignal(el) {
    const label = el.getAttribute?.("aria-label") || "";
    if (ARIA_AI.test(label)) return true;
    const sample = el.textContent?.slice(0, 800) || "";
    if (TEXT_AI.test(sample) && sample.length < 4000) return true;
    if (el.querySelector?.('a[href*="udm=50"], [data-udm="50"]')) return true;
    if (el.classList?.contains("gwi4t") || el.querySelector?.(".gwi4t, [class*='gwi4']")) {
      return true;
    }
    return false;
  }

  function fromAiModeAnchors() {
    const roots = new Set();
    for (const a of document.querySelectorAll('a[href*="udm="], a[href*="udm%3D"]')) {
      if (a.closest("#rso, #center_col [role='navigation'], nav[role='list']")) continue;
      const linkRect = a.getBoundingClientRect();
      if (linkRect.left > MAX_PANEL_LEFT) continue;
      try {
        const u = new URL(a.href, location.origin);
        if (u.searchParams.get("udm") !== UDM) continue;
      } catch {
        if (!a.href.includes(`udm=${UDM}`) && !a.href.includes("udm%3D50")) continue;
      }
      const panel = climbToPanel(a);
      if (isSafePanelRoot(panel) && panelHasAiSignal(panel)) roots.add(panel);
    }
    return roots;
  }

  function fromAriaAndText() {
    const roots = new Set();
    const vh = window.innerHeight || 800;
    walkShadowRoots(document.body, (el) => {
      const label = el.getAttribute?.("aria-label") || "";
      if (!ARIA_AI.test(label)) return;
      if (el.closest("#rso, #center_col")) return;
      const panel = climbToPanel(el);
      const rect = panel.getBoundingClientRect();
      if (!looksLikeLeftPanel(rect, vh)) return;
      if (!isSafePanelRoot(panel)) return;
      roots.add(panel);
    });
    return roots;
  }

  function fromGeometry() {
    const roots = new Set();
    const vh = window.innerHeight || 800;
    for (const el of document.querySelectorAll("aside, nav, section, div")) {
      if (el.closest("#rso")) continue;
      const rect = el.getBoundingClientRect();
      if (!looksLikeLeftPanel(rect, vh)) continue;
      if (!panelHasAiSignal(el)) continue;
      if (!isSafePanelRoot(el)) continue;
      roots.add(climbToPanel(el));
    }
    return roots;
  }

  /** When udm=50, main AI canvas is often center-heavy—take the widest non-rso column. */
  function fromAiModeUrlLayout() {
    const roots = new Set();
    if (!isAiModeUrl()) return roots;

    const center = document.querySelector("#center_col") || document.querySelector("#rcnt");
    let parent = center?.parentElement || document.querySelector("#appbar")?.parentElement;
    if (!parent) return roots;

    const vh = window.innerHeight || 800;
    const vw = window.innerWidth || 1200;
    for (const child of parent.children) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.querySelector("#rso h3")) continue;
      if (child.id === "searchform" || child.querySelector?.("#searchform")) continue;
      const rect = child.getBoundingClientRect();
      if (rect.width < 220 || rect.height < vh * 0.25) continue;
      if (rect.left < vw * 0.45 && panelHasAiSignal(child)) {
        roots.add(child);
        continue;
      }
      if (!containsResults(child) && rect.width >= 280 && rect.width <= vw * 0.7) {
        if (panelHasAiSignal(child) || isAiModeUrl()) roots.add(child);
      }
    }
    return roots;
  }

  function dedupeOutermost(roots) {
    const list = [...roots];
    return list.filter(
      (el) => !list.some((other) => other !== el && other.contains(el)),
    );
  }

  function collectAiModePanels() {
    const roots = new Set();
    fromAiModeAnchors().forEach((r) => roots.add(r));
    fromAriaAndText().forEach((r) => roots.add(r));
    fromGeometry().forEach((r) => roots.add(r));
    fromAiModeUrlLayout().forEach((r) => roots.add(r));

    const fallback = globalThis.INSEARCH_collectGeminiDocks?.() || [];
    fallback.forEach((r) => roots.add(r));

    const filtered = [...roots].filter((el) => {
      if (el.matches?.('a, button, [role="tab"], [role="listitem"]')) return false;
      const h = el.getBoundingClientRect().height;
      return h >= 80 || el.matches?.("aside, [role='complementary']");
    });
    return dedupeOutermost(new Set(filtered));
  }

  globalThis.INSEARCH_collectAiModePanels = collectAiModePanels;
  globalThis.INSEARCH_isAiModeUrl = isAiModeUrl;
})();