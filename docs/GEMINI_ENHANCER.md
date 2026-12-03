# Gemini Enhancer Tool — Insearch Chat

## Tool 1 — Insearch Chat (`gemini-enhancer/`)

**Store name:** `Gemini Enhancer Tool - Insearch Chat`

### The flow you described

1. User searches on Google (e.g. *“Does pork bacon or cow bacon taste better?”*).
2. **Left:** normal SERP — shopping links, articles, “People also ask,” etc.
3. **Top:** AI Overview with follow-up / **“Ask anything”** (or similar).
4. Today, sending that question usually **navigates to AI Mode** (`udm=50`) — a different full-page experience.
5. **Insearch goal:** stay on the **same Search page**; **AI Mode loads on the right** in a panel while **web results stay on the left**.

### How v0.5+ tries to do it

| Piece | Behavior |
| ----- | -------- |
| **`ai-overview-bridge.js`** | Intercepts **Ask anything** / AI Overview actions; default (**v0.6.0**) navigates to **`udm=50&insearch_split=1`** so AI Mode is the **top-level page** (full UI), with classic web results in a **left iframe**. |
| **`ai-mode-panel.js` + layout** | If Google already shows an AI agent rail, **pins it on the right** and clears the left offset. |
| **`ai-mode-chrome.css/js`** | On navigate split: hide All/Images/Video/News tabs on the AI column, **#171717** background, remove grey composer cards, fix double `gwi4` offset so Ask anything sits in the chat column. |
| **Left column** | Keeps `#rso` / organic results visible; does not remove the AI Overview unless you use AiRemover separately. |

### Popup toggles

- **Ask anything → right AI Mode panel** (`splitAiMode`) — main feature for the flow above.
- **Panel width** — right column size.

### Limits (important)

- **Google AI Mode does not render correctly inside a nested iframe** (unstyled text dump even without extension CSS). v0.6.0 avoids embedding AI Mode; optional legacy “right iframe” mode remains in the popup.
- If Google blocks embedding or changes CSP, the panel may be blank; we document that in release notes.
- **AiRemover** that hides the AI Overview or left rail conflicts with this tool — disable those toggles when testing Insearch.
- Controls that are **not** links (custom web components with no `udm=50` URL) may still force navigation until we add selectors for your layout — use `?insearch_debug=1` and report what you see.

### Debug on your machine

`https://www.google.com/search?q=test&insearch_debug=1`

HUD fields: `navSplit`, `splitStrategy`, `serpPanel`, `overviewVisible` (full JSON at bottom of page).

From the console after a click: `__INSEARCH_aiPanelOpen` should show `{ mode: "navigate", url: "...udm=50&insearch_split=1" }`.

Local fixtures (no Google login):

```bash
node scripts/run-insearch-debug.mjs
```

### If it “doesn’t work” on live Google

1. **Load the right folder** — Chrome → Load unpacked → `gemini-enhancer/` (must contain this extension’s `manifest.json`, not the repo root).
2. **Popup** — “Ask anything → right AI Mode panel” on; **Split strategy** = **Navigate** (not “Right iframe”).
3. **Disable AiRemover** on the same tabs (hiding overview/rail fights Insearch).
4. **Hard refresh** the search tab after updating the extension (`chrome://extensions` → Insearch → Reload).
5. You landed on full AI Mode with no left column? v0.6.0.3+ auto-adds `insearch_split=1` on `udm=50` and opens the SERP iframe on the left.
6. Still stuck? Attach `?insearch_debug=1`, copy the green HUD JSON, and note what you clicked (Show more, AI Mode tab, Ask anything).

### Series

Future **Gemini Enhancer** tools can ship as new folders under this repo.