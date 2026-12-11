# Chrome Web Store — Gemini Bulk Delete

Copy/paste for a **separate** Chrome Web Store item: **`gemini-bulk-delete/`**.

**Dashboard:** [Chrome Web Store Developer Console](https://chrome.google.com/webstore/devconsole)

**Package version:** `0.2.1` — see `gemini-bulk-delete/manifest.json`.

---

## Assets to upload

| Field | File |
| ----- | ---- |
| **Store icon (required, exactly 128×128)** | [`icons/gemini-bulk-delete-store-icon-128x128.png`](icons/gemini-bulk-delete-store-icon-128x128.png) |
| Same (alias) | [`icons/gemini-bulk-delete-store-128.png`](icons/gemini-bulk-delete-store-128.png) |
| Promo / design source | [`icons/gemini-bulk-delete-store-512.png`](icons/gemini-bulk-delete-store-512.png) |
| **Extension ZIP** | [`../dist/gemini-bulk-delete-v0.2.1.zip`](../dist/gemini-bulk-delete-v0.2.1.zip) — rebuild: `./scripts/package-gemini-bulk-delete.sh` |
| **Screenshots** | [`screenshots/gemini-bulk-delete/`](screenshots/gemini-bulk-delete/) (1280×800 recommended) |

Regenerate toolbar + store icons:

```bash
python3 gemini-bulk-delete/scripts/generate-icon.py
python3 gemini-bulk-delete/scripts/export-store-icons.py
```

---

## Dashboard fields

### Primary language

English (United States)

### Item name (max 45 characters)

```text
Gemini Bulk Delete: Multi-select Chats
```

(38 characters.)

### Summary / short description (max 132 characters)

```text
Select multiple Gemini sidebar chats with checkboxes and delete them in one flow—no more one-by-one ⋮ menus.
```

(107 characters.)

### Description (detailed)

```text
Gemini Bulk Delete adds the multi-select workflow missing from gemini.google.com’s sidebar.

THE PROBLEM
Google’s Gemini chat sidebar only lets you delete one conversation at a time (⋮ → Delete → confirm). Activity controls can wipe ranges in bulk, but you cannot pick-and-choose specific chats.

WHAT THIS EXTENSION DOES
• Adds a Multiselect button under the “All” chats section in the sidebar
• Shows checkboxes beside chats so you can select many at once
• Confirms before deleting; runs Gemini’s own delete + confirm for each selected chat (paced, one at a time)
• Matches Gemini-style fonts and colors; lightweight when Multiselect is off

WHAT IT DOES NOT DO
• Not made by Google; not affiliated with Google or Gemini
• Does not bypass Google account security or delete chats without your confirmation
• Does not run on sites other than https://gemini.google.com/*
• Does not send chats, titles, or account data to the developer’s servers

HOW TO USE
1. Install and open gemini.google.com with the left sidebar visible
2. Tap Multiselect under the All section header
3. Check the chats to remove (scroll to load older chats)
4. Tap Delete? → Confirm or Deny

PRIVACY
• Permission: storage only (optional local preferences / debug; no chat content)
• Content scripts on gemini.google.com only
• No analytics, no backend, no data collection

Open source: https://github.com/n0social/SearchWithoutAi
Documentation: https://github.com/n0social/SearchWithoutAi/blob/main/docs/GEMINI_BULK_DELETE.md
```

### Category

**Productivity** (alternate: **Tools**)

### Single purpose description

```text
This extension has a single purpose: on gemini.google.com, let users multi-select sidebar chats with checkboxes and delete the selected conversations through Gemini’s existing per-chat delete flow.
```

### Permission justifications

**`storage`**

```text
Used only for optional local extension preferences (for example a developer debug flag). Chat titles and message content are not stored on developer servers. No data is transmitted to external servers operated by the developer.
```

**Site access / host permission** (`https://gemini.google.com/*`)

```text
Injects CSS and JavaScript only on gemini.google.com to add Multiselect UI, floating checkboxes beside the sidebar chat list, and a confirmation dialog. The extension simulates the same ⋮ → Delete → confirm actions a user would perform manually. It does not use <all_urls> and does not modify network requests.
```

### Privacy practices (certification)

- **No** sale or transfer of user data to third parties  
- **No** collection of personally identifiable information for the developer  
- **No** use of data for unrelated purposes  

**Privacy policy URL**

```text
https://github.com/n0social/SearchWithoutAi/blob/main/gemini-bulk-delete/PRIVACY.md
```

### Support / contact (developer info on the listing page)

| Field | Value |
| ----- | ----- |
| **Support URL** | `https://github.com/n0social/SearchWithoutAi/issues` |
| **Homepage URL** | `https://github.com/n0social/SearchWithoutAi` |
| **Official URL (optional)** | `https://github.com/n0social/SearchWithoutAi/blob/main/docs/GEMINI_BULK_DELETE.md` |

Use the **same Google account** as your Developer Dashboard for the publisher name unless you use a verified business profile.

---

## Notes for reviewers

```text
Test account: Signed-in Google account with access to gemini.google.com and a non-empty chat sidebar.

Steps:
1. Install the uploaded package (Load unpacked from ZIP or test channel).
2. Open https://gemini.google.com/ with the left sidebar open (Recent / All chats visible).
3. Confirm “Multiselect” appears under the All section header without navigating into a chat first.
4. Tap Multiselect → checkboxes appear in the gutter beside chat rows.
5. Select one or more chats → tap Delete? → Confirm → chats remove via Gemini’s native delete dialogs.
6. Deny path: repeat and tap Deny; no deletions.

This extension is not affiliated with Google. It only augments the Gemini web UI on matched URLs; it does not scrape chat content to external servers.

Optional debug: https://gemini.google.com/?gbmd_debug=1 shows an on-page DOM inspector (off by default).
```

---

## Screenshots

Add your files under `store-assets/screenshots/gemini-bulk-delete/` (see that folder’s README).

Suggested order when uploading:

1. Multiselect button visible under **All**  
2. Checkboxes + selected chats  
3. Confirm dialog  

---

## Optional promo tiles

| Type | Size | Source |
| ---- | ---- | ------ |
| Small promo | 440×280 | Crop from `gemini-bulk-delete-store-512.png` + tagline: “Multi-select Gemini chats.” |
| Marquee | 1400×560 | Wide crop of screenshot or icon art |

---

## Submission checklist

- [ ] `./scripts/package-gemini-bulk-delete.sh` → upload `dist/gemini-bulk-delete-v0.2.1.zip`  
- [ ] `manifest.json` version **0.2.1** matches ZIP  
- [ ] Store icon **128×128**: `gemini-bulk-delete-store-icon-128x128.png`  
- [ ] ≥1 screenshot uploaded from `screenshots/gemini-bulk-delete/`  
- [ ] Privacy policy URL set to `gemini-bulk-delete/PRIVACY.md` on GitHub  
- [ ] Single purpose + permission text pasted  
- [ ] Reviewer notes pasted  
- [ ] Listing states **not affiliated with Google**  
- [ ] Tested load unpacked from ZIP on a fresh profile  
- [ ] Git tag **v0.2.1** matches release (optional, for GitHub Releases)

---

## Version history (listing “What’s new”)

### 0.2.1

- Multi-select sidebar chats with floating checkboxes and batch delete confirmation  
- Reliable Multiselect mount on load; performance-friendly DOM observers  
- Gemini-style UI, checkbox outlines, and store icon  