# Gemini Enhancer Tool series

Sky’s enhancer line for **Gemini on Chrome**. Each tool is a focused Chrome extension; this repo holds them alongside **AiRemover**.

## Tool 1 — Insearch Chat (`gemini-enhancer/`)

**Name (store):** `Gemini Enhancer Tool - Insearch Chat`  
**Toolbar:** Insearch Chat

### Problem

Google Search often puts **AI Mode** (`udm=50`) and the **Gemini / agent rail** on the **left**, which squeezes results and splits attention.

### Solution

| Zone | Layout |
| ---- | ------ |
| **Left** | Search bar, filters, organic results (`#center_col`, `#rso`, …) |
| **Right** | **AI Mode** panel / Gemini agent (same DOM—repositioned, not replaced) |

### Platform

- **In scope:** Google Search `/search` URLs (same regional list as AiRemover in `manifest.json`).
- **Out of scope:** `gemini.google.com` standalone app (future tool could target that), Chrome built-in Gemini UI.

### Implementation

- `content/gemini-dock.js` — find the Gemini rail (`.gwi4t`, geometry, aria labels).
- `content/insearch-layout.js` — pin dock right, reclaim left column, observe DOM mutations.
- `content/insearch-layout.css` — `--insearch-chat-width`, fixed right panel.
- `content/link-bridge.js` — **link routing** (v0.3+): intercept clicks inside the dock.

### Link routing (fluid left column)

When Gemini shows **citations, image chips, or “open” links**, Google often opens **another Gemini or overlay screen**. Insearch can **re-route** many clicks so the **left Search column** updates instead:

| Link type | What we try |
| --------- | ----------- |
| `google.com/search?...` | Navigate the tab → results refresh on the **left** |
| Image / `tbm=isch` | Same tab → **Image Search** on the left |
| External `http(s)` | Derive a query from link text → **web Search** on the left (toggle: “External sites → Search query”) |

**Limits (be honest):**

- We **cannot** run Gemini’s proprietary in-panel viewers inside `#rso`; we **intercept navigation** and map to Search where possible.
- **Shadow DOM / closed iframes** inside the dock may block some clicks—hooks are capture-phase on the document but brittle when Google updates UI.
- Many sites **block iframes**, so we do **not** embed arbitrary pages on the left; we use **Search** (web or images) instead of a second full-page app.
- Whole-tab `location` updates reload layout; the right dock usually reappears after Google loads.
- Buttons that are **not** `<a href>` (SPA handlers without links) need **per-control** handlers in a future release.

### Compatibility

| Extension | Interaction |
| --------- | ----------- |
| **AiRemover** | Turn **off** “Hide Google AI left sidebar” or disable AiRemover on Search while using Insearch Chat. |
| **Both enabled + hide rail** | Insearch has nothing to move. |

### Roadmap (later tools in the series)

- _Tool 2 — TBD (e.g. gemini.google.com shortcuts)_  
- Prompt snippets, export, keyboard shortcuts on Search or Gemini app

Paste any further spec from your Gemini conversation into this file as bullets.