const DEFAULTS = {
  enabled: true,
  searchSharePercent: 60,
  panelWidth: 520,
  splitAiMode: true,
  splitStrategy: "navigate",
  bridgeLinks: true,
  routeImagesToSearch: true,
  routeExternalAsSearch: true,
};

const form = document.getElementById("settings");
const widthVal = document.getElementById("widthVal");

function readForm() {
  const data = new FormData(form);
  return {
    enabled: data.get("enabled") === "on",
    splitAiMode: data.get("splitAiMode") === "on",
    splitStrategy: data.get("splitStrategy") || DEFAULTS.splitStrategy,
    searchSharePercent:
      Number(data.get("searchSharePercent")) || DEFAULTS.searchSharePercent,
    panelWidth: Number(data.get("panelWidth")) || DEFAULTS.panelWidth,
  };
}

function fillForm(values) {
  for (const [key, val] of Object.entries(values)) {
    const input = form.elements.namedItem(key);
    if (!input) continue;
    if ("checked" in input) input.checked = Boolean(val);
    else if ("value" in input) input.value = String(val);
  }
  if (widthVal) widthVal.textContent = String(values.panelWidth);
}

chrome.storage.sync.get(DEFAULTS, (stored) => {
  fillForm({ ...DEFAULTS, ...stored });
});

form.addEventListener("input", () => {
  const v = readForm();
  if (widthVal) widthVal.textContent = String(v.panelWidth);
});

form.addEventListener("change", () => {
  chrome.storage.sync.set(readForm());
});