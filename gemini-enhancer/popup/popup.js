const DEFAULTS = {
  enabled: true,
  wideChat: true,
  readableText: true,
  focusLayout: false,
};

const form = document.getElementById("settings");

function readForm() {
  const data = new FormData(form);
  return {
    enabled: data.get("enabled") === "on",
    wideChat: data.get("wideChat") === "on",
    readableText: data.get("readableText") === "on",
    focusLayout: data.get("focusLayout") === "on",
  };
}

function fillForm(values) {
  for (const [key, checked] of Object.entries(values)) {
    const input = form.elements.namedItem(key);
    if (input && "checked" in input) input.checked = checked;
  }
}

chrome.storage.sync.get(DEFAULTS, (stored) => {
  fillForm({ ...DEFAULTS, ...stored });
});

form.addEventListener("change", () => {
  chrome.storage.sync.set(readForm());
});