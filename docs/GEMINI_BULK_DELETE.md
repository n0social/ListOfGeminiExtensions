# Gemini Bulk Delete — Multi-select chats

Chrome extension for **[gemini.google.com](https://gemini.google.com)**. Select multiple sidebar chats with checkboxes and delete them in one flow (still uses Gemini’s ⋮ → Delete → confirm, one chat at a time).

## Download

**Release (v0.2.2):** [gemini-bulk-delete-v0.2.2.zip](https://github.com/n0social/ListOfGeminiExtensions/raw/main/dist/gemini-bulk-delete-v0.2.2.zip)

```
https://github.com/n0social/ListOfGeminiExtensions/raw/main/dist/gemini-bulk-delete-v0.2.2.zip
```

Unzip, then Chrome → `chrome://extensions` → **Developer mode** → **Load unpacked** → select the extracted folder.

## Install from clone

```bash
git clone https://github.com/n0social/SearchWithoutAi.git
```

Load unpacked → `gemini-bulk-delete/` (folder with this extension’s `manifest.json`).

## Use

1. Open gemini.google.com with the left sidebar visible.
2. Next to the **All** section filter, tap **Multiselect**.
3. Check chats to remove (scroll the list to load more).
4. Tap **Delete?** → **Confirm** or **Deny**.

## Debug

`?gbmd_debug=1` or `localStorage.gbmd_debug = '1'` — HUD shows chats section selectors and click-to-inspect.

## Rebuild ZIP

```bash
./scripts/package-gemini-bulk-delete.sh
```

→ `dist/gemini-bulk-delete-v<version>.zip`

## Chrome Web Store (developer listing)

Paste fields, permissions, and reviewer notes from [`store-assets/GEMINI_BULK_DELETE_STORE_LISTING.md`](../store-assets/GEMINI_BULK_DELETE_STORE_LISTING.md).

- Store icon: `store-assets/icons/gemini-bulk-delete-store-icon-128x128.png`
- Screenshots: `store-assets/screenshots/gemini-bulk-delete/`
- Privacy: [gemini-bulk-delete/PRIVACY.md](../gemini-bulk-delete/PRIVACY.md)

## Privacy

No Chrome API permissions; content scripts on `https://gemini.google.com/*` only. No analytics or external servers. See [gemini-bulk-delete/PRIVACY.md](../gemini-bulk-delete/PRIVACY.md).