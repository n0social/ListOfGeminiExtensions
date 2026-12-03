/**
 * Strip classic Search tabs and lighten duplicate chrome on AI Mode (navigate split).
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const MARK = "data-insearch-ai-chrome-hidden";
  const CLASSIC_TAB =
    /^(all|images|image|videos|video|news|maps|shopping|books|flights|finance|past hour|past 24 hours|past week|past month|past year)$/i;

  function inSerpHost(el) {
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

  function hideFilterBars() {
    for (const sel of [
      "#appbar",
      "#hdtb",
      "#hdtb-msb",
      "#hdtbSum",
      "#top_nav",
      "#lb",
    ]) {
      const el = document.querySelector(sel);
      if (el && !inSerpHost(el)) hideEl(el);
    }
  }

  function hideClassicTabLinks() {
    const roots = document.querySelectorAll(
      '#appbar, #hdtb, [role="tablist"], nav[role="list"], nav[role="navigation"]',
    );
    for (const root of roots) {
      if (inSerpHost(root)) continue;
      for (const a of root.querySelectorAll("a[href]")) {
        const href = a.getAttribute("href") || "";
        if (/udm=(?:50|%3D50)/i.test(href)) continue;
        const label = [a.getAttribute("aria-label"), a.textContent]
          .filter(Boolean)
          .join(" ")
          .trim();
        const isClassic =
          CLASSIC_TAB.test(label) ||
          /[?&]tbm=/.test(href) ||
          (/[?&]udm=/.test(href) && !/udm=(?:50|%3D50)/i.test(href));
        if (!isClassic && !CLASSIC_TAB.test(label.slice(0, 24))) continue;
        if (label.toLowerCase() === "ai mode") continue;
        const row =
          a.closest('[role="listitem"], [role="tab"], li, div[jsname]') || a.parentElement || a;
        hideEl(row);
      }
    }
  }

  function toneDownComposerSurfaces() {
    const hosts = document.querySelectorAll(".gwi4t, [class*='gwi4']");
    for (const host of hosts) {
      if (inSerpHost(host)) continue;
      host.style.setProperty("background", "transparent", "important");
      host.style.setProperty("background-color", "transparent", "important");
      for (const inner of host.querySelectorAll("div, section, form, article")) {
        const bg = getComputedStyle(inner).backgroundColor;
        if (!bg || bg === "transparent" || bg === "rgba(0, 0, 0, 0)") continue;
        if (/24[01], 24[23], 244|232, 234, 237|248, 249, 250/i.test(bg)) {
          inner.style.setProperty("background", "transparent", "important");
          inner.style.setProperty("background-color", "transparent", "important");
        }
      }
    }
  }

  function applyAiModeChrome() {
    if (!globalThis.INSEARCH_isNavigateSplitActive?.()) {
      document.documentElement.classList.remove("insearch-ai-mode-chrome");
      return;
    }
    document.documentElement.classList.add("insearch-ai-mode-chrome");
    hideFilterBars();
    hideClassicTabLinks();
    toneDownComposerSurfaces();
  }

  globalThis.INSEARCH_applyAiModeChrome = applyAiModeChrome;
})();