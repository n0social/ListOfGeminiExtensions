# Gemini Enhancer

Chrome extension that adds **quality-of-life upgrades** for **[Gemini on Chrome](https://gemini.google.com/)** (the `gemini.google.com` web app—not Google’s built-in omnibox Gemini, which extensions cannot modify).

## MVP (v0.1.0)

| Toggle | Effect |
| ------ | ------ |
| **Enabled** | Master switch |
| **Wider chat column** | Expands the main conversation column |
| **Readable message text** | Slightly larger type and line height in messages |
| **Focus layout** | Subtle layout tweaks to keep attention on the thread |

Gemini’s UI changes often; selectors may need updates. See [docs/GEMINI_ENHANCER.md](../docs/GEMINI_ENHANCER.md) for roadmap and how to add features from your Gemini spec.

## Install (unpacked)

```bash
git clone https://github.com/n0social/SearchbeforeAi.git
```

Chrome → `chrome://extensions` → **Developer mode** → **Load unpacked** → choose the `gemini-enhancer/` folder.

## Package

```bash
./scripts/package-gemini-enhancer.sh
```

Output: `dist/gemini-enhancer-v<version>.zip`