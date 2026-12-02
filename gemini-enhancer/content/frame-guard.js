/** Top-frame only — never alter AI Mode documents inside #insearch-ai-frame. */
(() => {
  if (window.top !== window.self) {
    globalThis.__INSEARCH_FRAME_SKIP__ = true;
  }
})();