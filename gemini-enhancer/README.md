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

## Download (v0.6.8)

**[gemini-enhancer-v0.6.8.zip](https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-enhancer-v0.6.8.zip)**

```
https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-enhancer-v0.6.8.zip
```

Unzip, then Chrome → **Load unpacked** → select the extracted folder (must contain `manifest.json`).

## Package

```bash
./scripts/package-gemini-enhancer.sh
```

→ `dist/gemini-enhancer-v*.zip`

## Docs

[docs/GEMINI_ENHANCER.md](../docs/GEMINI_ENHANCER.md)