# Chrome Web Store — Insearch Chat (Gemini Enhancer)

Copy/paste for a **separate** Chrome Web Store item: **`gemini-enhancer/`** (not AiRemover).

**Dashboard:** [Chrome Web Store Developer Console](https://chrome.google.com/webstore/devconsole)

**Current package version:** check `gemini-enhancer/manifest.json` (e.g. **0.6.0.16**).

---

## Assets to upload

| Field | File |
| ----- | ---- |
| **Store icon (required, exactly 128×128)** | [`icons/insearch-chat-store-icon-128x128.png`](icons/insearch-chat-store-icon-128x128.png) |
| Same (alias) | [`icons/insearch-chat-store-128.png`](icons/insearch-chat-store-128.png) |
| Promo / design source | [`icons/insearch-chat-store-512.png`](icons/insearch-chat-store-512.png) |
| **Extension ZIP** | [`../dist/gemini-enhancer-v0.6.0.16.zip`](../dist/gemini-enhancer-v0.6.0.16.zip) — rebuild with `./scripts/package-gemini-enhancer.sh` after version bumps |

Regenerate icons:

```bash
python3 gemini-enhancer/scripts/generate-icon.py
```

---

## Dashboard fields

### Primary language

English (United States)

### Item name (max 45 characters)

```text
Gemini Enhancer Tool - Insearch Chat
```

(38 characters.)

### Summary / short description (max 132 characters)

```text
Web results on the left, Google AI Mode on the right—one Search tab. Ask anything opens split view without losing the SERP.
```

(125 characters.)

### Description (detailed)

```text
Insearch Chat is Tool 1 in the Gemini Enhancer series for Google Search.

THE PROBLEM
When you use “Ask anything” or AI Mode on Google Search, Google often sends you to a full-page AI experience and you lose classic web results beside the conversation.

WHAT INSEARCH CHAT DOES
• Keeps organic web results visible in a left column on the same tab
• Opens AI Mode (udm=50) as the main page with a split layout (insearch_split=1)
• Moves the Gemini / “Ask anything” experience into a right-hand column sized to your display
• Popup controls: enable on Search, split vs legacy iframe, web-results width %, link bridging

WHAT IT DOES NOT DO
• Not made by Google; not affiliated with Google or Gemini
• Does not remove AI (use our separate AiRemover extension if you want AI hidden)
• Does not run on sites other than Google Search URLs in the manifest
• Does not send your searches or chats to the developer’s servers

HOW TO USE
1. Install and pin the extension
2. On Google Search, use AI Overview “Ask anything” or open AI Mode (udm=50) with split enabled
3. Open the toolbar popup—keep “Ask anything → split AI Mode + web results” on and Split style = “AI Mode main page (recommended)”
4. Reload Google tabs after changing settings

REQUIREMENTS
• Google account/layout that shows AI Mode or Gemini on Search (experiments vary by region)

PRIVACY
• Permission: storage only (your toggles in chrome.storage.sync)
• Content scripts run only on matched Google /search URLs
• No analytics, no backend, no data collection

Open source: https://github.com/n0social/SearchWithoutAi
```

### Category

**Productivity** (alternate: **Search Tools**)

### Single purpose description

```text
This extension has a single purpose: on Google Search result pages, lay out classic web results and Google AI Mode side by side in one browser tab so users can search and use AI without a full-page AI-only view.
```

### Permission justifications

**`storage`**

```text
Stores user preferences (enabled, split AI Mode, navigate vs iframe strategy, column width %, link routing toggles) in chrome.storage.sync so settings persist across sessions. No data is transmitted to external servers.
```

**Site access / host access** (content scripts on Google Search only)

```text
The extension injects CSS and JavaScript only on Google Search URLs (paths containing /search on listed google.* domains) to reposition the page layout: a left iframe of web results and AI Mode in the right column. It does not use <all_urls>, does not modify network requests to Google, and does not read page content on the developer’s servers.
```

### Privacy practices (certification)

- **No** sale or transfer of user data to third parties  
- **No** collection of personally identifiable information for the developer  
- **No** use of data for unrelated purposes  

**Privacy policy URL**

```text
https://github.com/n0social/SearchWithoutAi/blob/main/PRIVACY.md
```

(Shared repo policy; Insearch uses the same `storage`-only model and Google Search–only content scripts.)

### Support / contact

- **Support URL:** `https://github.com/n0social/SearchWithoutAi/issues`  
- **Homepage URL (optional):** `https://github.com/n0social/SearchWithoutAi`  
- **Documentation:** `https://github.com/n0social/SearchWithoutAi/blob/main/docs/GEMINI_ENHANCER.md`

---

## Notes for reviewers (paste in “Notes to reviewer” / testing instructions)

```text
Test account: Signed-in Google account with AI Mode / Gemini on Search available (udm=50).

Steps:
1. Load the uploaded package (unpacked or from ZIP).
2. Visit https://www.google.com/search?q=coffee&udm=50&insearch_split=1 (or run a normal search, click “Ask anything”, allow navigation to AI Mode with split).
3. Confirm: left column shows web results (iframe); right column shows AI Mode / “Ask anything”.
4. Open extension popup—confirm toggles persist after reload.
5. Optional debug: add &insearch_debug=1 to the Search URL for an on-page HUD.

This extension is not affiliated with Google. It only adjusts layout on matched Google Search pages; it does not scrape or exfiltrate queries.

Conflicts: If the user also installs “AiRemover” from the same publisher, they should disable “Hide Google AI left sidebar” in AiRemover while using Insearch Chat.
```

---

## Screenshots (you must provide)

At least **one** screenshot, recommended **1280×800**.

Suggested captures:

1. **Split view** — query with SERP left + AI Mode right (hide personal data).  
2. **Popup** — settings with split enabled.  
3. **AI Overview path** — before/after “Ask anything” opens split (optional).

Save under `store-assets/screenshots/insearch/` when ready.

### Optional promo

| Type | Size | Source |
| ---- | ---- | ------ |
| Small promo | 440×280 | `insearch-chat-store-512.png` + tagline: “Search + AI Mode. One page.” |
| Marquee | 1400×560 | Same art, wide crop |

---

## Submission checklist

- [ ] `./scripts/package-gemini-enhancer.sh` → upload latest `dist/gemini-enhancer-v*.zip`  
- [ ] `manifest.json` version matches release  
- [ ] Store icon **128×128**: `insearch-chat-store-icon-128x128.png`  
- [ ] ≥1 screenshot  
- [ ] Privacy policy URL  
- [ ] Single purpose + permission text pasted  
- [ ] Reviewer notes pasted  
- [ ] Listing states **not affiliated with Google**  
- [ ] Tested load unpacked from ZIP on fresh profile  

---

## Version history (suggested listing text)

### 0.6.0.16

- Gemini-style toolbar/store icon; navigate split with viewport-aware SERP + AI column  
- AI Mode main page + left web-results iframe (`insearch_split=1`)

### 0.6.0.x (earlier)

- Navigate split MVP; Ask anything bridge; DevTools-safe column sizing