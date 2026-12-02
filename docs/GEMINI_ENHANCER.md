# Gemini Enhancer Tool series

Sky’s enhancer line for **Gemini on Chrome**. Each tool is a focused Chrome extension; this repo holds them alongside **AiRemover**.

## Tool 1 — Insearch Chat (`gemini-enhancer/`)

**Name (store):** `Gemini Enhancer Tool - Insearch Chat`  
**Toolbar:** Insearch Chat

### Problem

Google Search often puts **Gemini / “chat about this section”** in a **left rail**, which squeezes results and splits attention.

### Solution

| Zone | Layout |
| ---- | ------ |
| **Left** | Search bar, filters, organic results (`#center_col`, `#rso`, …) |
| **Right** | Gemini chat dock (same DOM Google injected—repositioned, not replaced) |

### Platform

- **In scope:** Google Search `/search` URLs (same regional list as AiRemover in `manifest.json`).
- **Out of scope:** `gemini.google.com` standalone app (future tool could target that), Chrome built-in Gemini UI.

### Implementation

- `content/gemini-dock.js` — find the Gemini rail (`.gwi4t`, geometry, aria labels).
- `content/insearch-layout.js` — pin dock right, reclaim left column, observe DOM mutations.
- `content/insearch-layout.css` — `--insearch-chat-width`, fixed right panel.

### Compatibility

| Extension | Interaction |
| --------- | ----------- |
| **AiRemover** | Turn **off** “Hide Google AI left sidebar” or disable AiRemover on Search while using Insearch Chat. |
| **Both enabled + hide rail** | Insearch has nothing to move. |

### Roadmap (later tools in the series)

- _Tool 2 — TBD (e.g. gemini.google.com shortcuts)_  
- Prompt snippets, export, keyboard shortcuts on Search or Gemini app

Paste any further spec from your Gemini conversation into this file as bullets.