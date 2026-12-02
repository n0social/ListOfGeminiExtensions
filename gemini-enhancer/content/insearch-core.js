/**
 * Shared URL helpers for split Search + AI Mode.
 */
(() => {
  if (window.top !== window.self || globalThis.__INSEARCH_FRAME_SKIP__) return;

  const UDM = "50";
  const SPLIT_PARAM = "insearch_split";
  const QUERY_KEY = "insearch_last_q";

  function pageUrl() {
    return new URL(location.href);
  }

  function normalizeQuery(raw) {
    if (raw == null) return "";
    const t = String(raw).replace(/\+/g, " ").trim();
    if (!t || t === "+") return "";
    return t;
  }

  function rememberQuery(q) {
    const n = normalizeQuery(q);
    if (!n) return "";
    try {
      sessionStorage.setItem(QUERY_KEY, n);
    } catch {
      /* ignore */
    }
    return n;
  }

  function getQuery() {
    const fromUrl = normalizeQuery(pageUrl().searchParams.get("q"));
    if (fromUrl) {
      rememberQuery(fromUrl);
      return fromUrl;
    }
    const input = document.querySelector('input[name="q"]');
    const fromInput = normalizeQuery(input?.value);
    if (fromInput) {
      rememberQuery(fromInput);
      return fromInput;
    }
    try {
      return normalizeQuery(sessionStorage.getItem(QUERY_KEY));
    } catch {
      return "";
    }
  }

  function copyLocaleParams(from, to) {
    for (const key of ["hl", "gl", "pws", "safe", "rlz"]) {
      const val = from.searchParams.get(key);
      if (val) to.searchParams.set(key, val);
    }
  }

  function ensureQueryOnUrl(u) {
    const q = getQuery();
    const existing = normalizeQuery(u.searchParams.get("q"));
    if (q && !existing) {
      u.searchParams.set("q", q);
    } else if (existing) {
      rememberQuery(existing);
    }
    return u;
  }

  function buildAiModeUrl(query, withSplit) {
    const q = rememberQuery(query) || getQuery();
    if (!q) return "";
    const u = new URL("/search", location.origin);
    u.searchParams.set("q", q);
    u.searchParams.set("udm", UDM);
    copyLocaleParams(pageUrl(), u);
    if (withSplit) u.searchParams.set(SPLIT_PARAM, "1");
    return u.href;
  }

  function buildSerpUrl(query) {
    const q = rememberQuery(query) || getQuery();
    if (!q) return "";
    const u = new URL("/search", location.origin);
    u.searchParams.set("q", q);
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
  globalThis.INSEARCH_rememberQuery = rememberQuery;
  globalThis.INSEARCH_ensureQueryOnUrl = ensureQueryOnUrl;
  globalThis.INSEARCH_buildAiModeUrl = buildAiModeUrl;
  globalThis.INSEARCH_buildSerpUrl = buildSerpUrl;
  globalThis.INSEARCH_isAiModePage = isAiModePage;
  globalThis.INSEARCH_isNavigateSplitActive = isNavigateSplitActive;
})();