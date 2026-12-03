# Gemini Enhancer Tool — Insearch Chat

**Tool 1** in the Gemini Enhancer series (more tools can ship as separate extensions or packages later).

## What it does

On **Google Search result pages**, when Google shows the Gemini agent / **“chat about this”** experience (usually a left-side rail today), **Insearch Chat**:

1. Keeps **organic search and the query UI on the left** (removes the cramped left offset Google uses for the dock).
2. **Moves the Gemini chat panel to the right** as a fixed column.
3. Gives you **one page**: search + chat side by side.

It does **not** remove AI (that’s [AiRemover](../extension/)). Do not enable **Hide Google AI left sidebar** in AiRemover if you use Insearch Chat.

## Requirements

- Signed into Google with an account/layout that shows the **Gemini agent rail** on Search.
- Chrome → load unpacked → this `gemini-enhancer/` folder.

## Versioning

Releases use **`0.6.0.N`** (e.g. `0.6.0.1`, `0.6.0.2`). Bump the patch segment in `manifest.json` for each release.

### Store icon

**Split layout** — web links (left) + AI spark (right). Palette uses Gemini-style blues/violets (`#4285F4`, `#9B72F2`) on a dark gradient. Procedural icon (not official Google artwork):

```bash
python3 gemini-enhancer/scripts/generate-icon.py
```

Outputs: `gemini-enhancer/icons/icon{16,48,128}.png`, `store-assets/insearch-chat-store-{128,512}.png`.

## Download (v0.6.0.15)

**[gemini-enhancer-v0.6.0.15.zip](https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-enhancer-v0.6.0.15.zip)**

```
https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-enhancer-v0.6.0.15.zip
```

**Quick check:** `node scripts/run-insearch-debug.mjs` from repo root (fixture tests, no Google account).

Unzip, then Chrome → **Load unpacked** → select the extracted folder (must contain `manifest.json`).

## Package

```bash
./scripts/package-gemini-enhancer.sh
```

→ `dist/gemini-enhancer-v*.zip`

## Docs

[docs/GEMINI_ENHANCER.md](../docs/GEMINI_ENHANCER.md)