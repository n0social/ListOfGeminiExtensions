# Gemini Enhancer — product notes

## Platform

**Gemini on Chrome** (for this project) means the signed-in Gemini **web app** at:

- [https://gemini.google.com/](https://gemini.google.com/)

The extension uses MV3 `content_scripts` on that origin only. It does **not** target:

- Google Search AI Overview / AI Mode (see **AiRemover** in `extension/`)
- Chrome’s native Gemini entry points (side panel / omnibox integrations baked into the browser)

If your plan with Gemini included other surfaces, note them here and we’ll extend `manifest.json` `matches` deliberately.

## Repo layout

| Path | Purpose |
| ---- | ------- |
| `gemini-enhancer/` | This extension (manifest, content scripts, popup) |
| `extension/` | AiRemover (Search without Ai) |

## Roadmap (fill from your Gemini chat)

Paste or bullet the features you agreed on with Gemini; we’ll turn them into toggles + content-script behavior.

- [ ] _Your feature 1_
- [ ] _Your feature 2_
- [ ] Prompt snippets / templates (`storage`)
- [ ] Keyboard shortcuts
- [ ] Export / copy thread
- [ ] Custom themes

## Developer notes

- Settings live in `chrome.storage.sync` (see `popup/popup.js`, `content/enhance.js`).
- CSS classes on `<html>`: `gemini-enhancer`, `gemini-enhancer-wide`, `gemini-enhancer-readable`, `gemini-enhancer-focus`.
- After DOM changes on gemini.google.com, update `content/enhance.css` selectors and reload the extension.