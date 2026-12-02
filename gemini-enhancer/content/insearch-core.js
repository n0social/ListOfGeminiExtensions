/**
 * Shared URL helpers for split Search + AI Mode.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const UDM = "50";
  const SPLIT_PARAM = "insearch_split";

  function pageUrl() {
    return new URL(location.href);
  }

  function getQuery() {
    const fromUrl = pageUrl().searchParams.get("q");
    if (fromUrl?.trim()) return fromUrl.trim();
    const input = document.querySelector('textarea[name="q"], input[name="q"]');
    return input?.value?.trim() || "";
  }

  function copyLocaleParams(from, to) {
    for (const key of ["hl", "gl", "pws", "safe"]) {
      const val = from.searchParams.get(key);
      if (val) to.searchParams.set(key, val);
    }
  }

  function buildAiModeUrl(query, withSplit) {
    const u = new URL("/search", location.origin);
    u.searchParams.set("q", query || " ");
    u.searchParams.set("udm", UDM);
    copyLocaleParams(pageUrl(), u);
    if (withSplit) u.searchParams.set(SPLIT_PARAM, "1");
    return u.href;
  }

  function buildSerpUrl(query) {
    const u = new URL("/search", location.origin);
    u.searchParams.set("q", query || " ");
    u.searchParams.set("insearch_serp_embed", "1");
    u.searchParams.delete("udm");
    u.searchParams.delete(SPLIT_PARAM);
    copyLocaleParams(pageUrl(), u);
    return u.href;
  }

  function isAiModePage() {
    try {
      return pageUrl().searchParams.get("udm") === UDM;
    } catch {
      return location.href.includes("udm=50");
    }
  }

  function isNavigateSplitActive() {
    try {
      const u = pageUrl();
      return u.searchParams.get("udm") === UDM && u.searchParams.get(SPLIT_PARAM) === "1";
    } catch {
      return false;
    }
  }

  globalThis.INSEARCH_UDM = UDM;
  globalThis.INSEARCH_SPLIT_PARAM = SPLIT_PARAM;
  globalThis.INSEARCH_getQuery = getQuery;
  globalThis.INSEARCH_buildAiModeUrl = buildAiModeUrl;
  globalThis.INSEARCH_buildSerpUrl = buildSerpUrl;
  globalThis.INSEARCH_isAiModePage = isAiModePage;
  globalThis.INSEARCH_isNavigateSplitActive = isNavigateSplitActive;
})();