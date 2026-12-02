(() => {
  const ROOT = "gemini-enhancer";
  const DEFAULTS = {
    enabled: true,
    wideChat: true,
    readableText: true,
    focusLayout: false,
  };

  /** @type {typeof DEFAULTS} */
  let settings = { ...DEFAULTS };

  function applyClasses() {
    const root = document.documentElement;
    root.classList.toggle(ROOT, settings.enabled);
    root.classList.toggle(`${ROOT}-wide`, settings.enabled && settings.wideChat);
    root.classList.toggle(`${ROOT}-readable`, settings.enabled && settings.readableText);
    root.classList.toggle(`${ROOT}-focus`, settings.enabled && settings.focusLayout);
  }

  function loadSettings() {
    if (!chrome.storage?.sync) {
      applyClasses();
      return;
    }
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      applyClasses();
    });
  }

  loadSettings();

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== "sync") return;
    Object.keys(DEFAULTS).forEach((key) => {
      if (changes[key]) settings[key] = changes[key].newValue;
    });
    applyClasses();
  });

  const observer = new MutationObserver(() => applyClasses());
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
})();