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

HUD fields: `docksFound`, `aiPanelOpen` (from `__INSEARCH_aiPanelOpen` in console).

### Series

Future **Gemini Enhancer** tools can ship as new folders under this repo.