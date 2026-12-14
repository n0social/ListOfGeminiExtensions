# AiRemover: Search and Browse Without Ai

**AiRemover** is a free Chrome extension that restores a classic Google Search experience: **blue links and web results first**, without AI summaries and AI Mode chrome in your face.

Use it when you want to remember what searching felt like before AI Overviews, the AI Mode tab, and the Gemini sidebar became part of every results page.

- **Search engine support (MVP):** Google Search (`google.com` and common regional domains)
- **Permissions:** `storage` only (saved toggles); runs only on Google `/search` pages
- **Privacy:** No analytics, no network calls — see [PRIVACY.md](PRIVACY.md)

## Extensions in this repo

Each folder is a **separate** Chrome extension (own `manifest.json`). Download a ZIP, unzip, then **Load unpacked** in Chrome.

| Extension | What it does | Latest ZIP |
| ----------- | ------------- | ------------ |
| **AiRemover** (`extension/`) | Classic Google Search — hide AI Overview, AI Mode tab, Gemini rail | [**airemover-v0.2.0.zip**](dist/airemover-v0.2.0.zip) |
| **Insearch Chat** (`gemini-enhancer/`) | Google Search — Ask anything opens AI Mode on the right | [**gemini-enhancer-v0.6.0.16.zip**](https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-enhancer-v0.6.0.16.zip) · [docs](docs/GEMINI_ENHANCER.md) |
| **Gemini Bulk Delete** (`gemini-bulk-delete/`) | gemini.google.com — multi-select sidebar chats and bulk delete | [**gemini-bulk-delete-v0.2.3.zip**](https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-bulk-delete-v0.2.3.zip) · [docs](docs/GEMINI_BULK_DELETE.md) |
| **PDF Editor — Free** (`pdf-editor/`) | Local PDF edit, sign, annotate (editor tab) | Load unpacked · [docs](docs/PDF_EDITOR.md) |

[![](https://img.shields.io/badge/Download-Gemini%20Bulk%20Delete%20v0.2.3-blue)](https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-bulk-delete-v0.2.3.zip)

## What it removes on Google

| Feature | What you get |
| -------- | ------------- |
| **AI Overview** | The generative answer block above organic results is hidden |
| **AI Mode tab** | The `udm=50` “AI Mode” vertical tab is hidden from the filter bar |
| **Google AI left sidebar (agent)** | The narrow left sidebar (gold **G**, chat history, settings) is hidden when Google shows it |

Organic results (`#rso`) stay visible. If Google’s layout shifts, we may need selector updates in a new release.

## Download

### Latest build (ZIP)

Download the packaged extension, extract it, then load the **folder** in Chrome (see [Install](#install)).

| Version | File |
| -------- | ---- |
| **0.2.0** | [**airemover-v0.2.0.zip**](dist/airemover-v0.2.0.zip) |

**Download (direct link — main branch):**

[![](https://img.shields.io/badge/Download-airemover--v0.2.0.zip-blue)](https://github.com/n0social/TheTimeBeforeAi/raw/main/dist/airemover-v0.2.0.zip)

```
https://github.com/n0social/TheTimeBeforeAi/raw/main/dist/airemover-v0.2.0.zip
```

> Chrome does not install from a `.zip` directly. Unzip first, then **Load unpacked** and select the extracted folder (it must contain `manifest.json` at the top level).

### Rebuild the ZIP yourself

```bash
./scripts/package-extension.sh
```

Output: `dist/airemover-v<version>.zip` (version from `extension/manifest.json`).

## Install

### From the downloaded ZIP

1. Download [**airemover-v0.2.0.zip**](dist/airemover-v0.2.0.zip) ([raw ZIP on GitHub](https://github.com/n0social/TheTimeBeforeAi/raw/main/dist/airemover-v0.2.0.zip)) and extract it to a folder on your computer.
2. Open Chrome → `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the **extracted** folder (not the `.zip` file).
5. Open [Google Search](https://www.google.com/search?q=what+is+photosynthesis) and confirm AI surfaces are hidden (when Google would normally show them for your account).

### From a git clone

```bash
git clone https://github.com/n0social/SearchbeforeAi.git
```

Then **Load unpacked** → select the `extension/` directory in the clone.

### After updates

On `chrome://extensions`, click **Reload** on **AiRemover**, then refresh open Google tabs.

## Settings

Click the extension icon in the toolbar:

- **Enabled on Google Search** — master switch  
- **Hide AI Overview**  
- **Hide AI Mode tab**  
- **Hide Google AI left sidebar**  

Changes sync via Chrome (`chrome.storage.sync`) when you’re signed in. Reload result tabs if something looks stale.

## How it works (brief)

1. **`hide.css`** injects at `document_start` to reduce flicker before AI blocks paint.  
2. **`content.js`** uses a debounced `MutationObserver` to find AI containers in the live DOM and hide them safely (without hiding the main result list).  
3. **`gemini-rail.js`** and **`labels.js`** hold heuristics for the Gemini rail and localized “AI Overview” headings.

Google changes markup often; if something slips through, open an issue with your locale and a screenshot.

## Roadmap

- [x] Google MVP — AI Overview, AI Mode tab, Gemini rail  
- [ ] More search engines (Bing, DuckDuckGo, etc.)  
- [ ] Optional “web-only” URL behavior and classic styling  

## Development

```text
extension/            # AiRemover (Google Search)
gemini-enhancer/      # Insearch Chat (Google Search + AI Mode split)
gemini-bulk-delete/   # Gemini Bulk Delete (gemini.google.com sidebar)
scripts/
  package-extension.sh
  package-gemini-enhancer.sh
  package-gemini-bulk-delete.sh
dist/                 # Released .zip builds (download from GitHub)
store-assets/
docs/
  GEMINI_ENHANCER.md
  GEMINI_BULK_DELETE.md
```

Validation checklist for manual QA:

- [ ] No AI Overview when Google would show one  
- [ ] AI Mode tab absent  
- [ ] Gemini rail absent (if you have the experiment)  
- [ ] Organic results still visible  
- [ ] Disabling the extension in the popup restores Google’s UI after reload  

## Chrome Web Store

Not published yet. Until then, use the [ZIP download](#download) or load from source.

## License

License TBD. Extension source is in this repository.

## Links

- Repository: https://github.com/n0social/SearchbeforeAi  
- Open a bug or request: [GitHub Issues](https://github.com/n0social/SearchbeforeAi/issues)
