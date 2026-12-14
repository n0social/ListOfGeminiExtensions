const EDITOR_URL = chrome.runtime.getURL("editor/index.html");

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: EDITOR_URL });
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.tabs.create({ url: EDITOR_URL });
  }
});
