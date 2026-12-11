# Gemini Bulk Delete — Multi-select chats

Chrome extension for **[gemini.google.com](https://gemini.google.com)** when you want to **delete many sidebar chats** without opening ⋮ on every row.

## Does Gemini already do this?

**Not in the sidebar.** Google’s built-in options are:

- **One chat at a time** — ⋮ → Delete on each row (what you’re doing today).
- **Bulk by time only** — [Gemini History](https://myactivity.google.com/product/gemini) or Settings → delete *Last hour*, *Last day*, *All time*, or a *custom range* (not pick-and-choose).

This extension fills the gap: **checkbox multi-select** on the **All** chats list, then **Delete?** (still uses Gemini’s own delete + confirm, paced one-by-one).

## Download (GitHub) — v1.0.0

**[gemini-bulk-delete-v0.2.2.zip](https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-bulk-delete-v0.2.2.zip)**

```
https://github.com/n0social/SearchWithoutAi/raw/main/dist/gemini-bulk-delete-v0.2.2.zip
```

Unzip → `chrome://extensions` → **Developer mode** → **Load unpacked** → choose the extracted folder.

## Icon

Gemini-style **checked checkbox** (blue/violet border, `#a8c7fa` checkmark). Regenerate PNGs:

```bash
python3 gemini-bulk-delete/scripts/generate-icon.py
python3 gemini-bulk-delete/scripts/export-store-icons.py
```

## Chrome Web Store

Listing copy, permissions, and checklist: [`store-assets/GEMINI_BULK_DELETE_STORE_LISTING.md`](../store-assets/GEMINI_BULK_DELETE_STORE_LISTING.md). Privacy: [PRIVACY.md](PRIVACY.md).

## Install from source

1. `chrome://extensions` → **Developer mode** → **Load unpacked**
2. Select this `gemini-bulk-delete/` folder

## Use

1. Open **gemini.google.com** and open the left sidebar.
2. Tap **Multiselect** on the bar directly under the **All** section header (above your chat list).
3. Check the chats you want to remove.
4. The button becomes **Delete?** — tap it → **Confirm** or **Deny** in the popup.
5. With nothing selected, tap **Multiselect** again to exit selection mode.

Scroll the sidebar to load older chats before selecting.

## Debug (find CSS / DOM for anchoring)

Add `?gbmd_debug=1` to the URL, or in the console: `localStorage.gbmd_debug = '1'` then reload.

- Bottom-right panel shows the **All** chats section paths and conversation row counts.
- **Click any element** to log CSS path + computed styles (Copy button exports JSON).
- Console: `GBMD_debugSnapshot()`

## Privacy

- **Permissions:** none — host access only via content scripts on `https://gemini.google.com/*`.
- Runs **only** on `https://gemini.google.com/*`.
- No analytics, no external servers. Deletion uses the same UI actions you would click manually.

## Limits

- Relies on Gemini’s DOM (`conversations-list[data-test-id="all-conversations"]`, `data-conversation-id`, **All** header). Selection is keyed by conversation id so infinite-scroll recycling does not mix up titles and links. Google UI changes may require an update.
- English **Delete** labels on menus/dialogs (other locales may need selector updates).
- Deleting the **currently open** chat can behave oddly; prefer deleting others first.

## Package

```bash
./scripts/package-gemini-bulk-delete.sh
```

→ `dist/gemini-bulk-delete-v*.zip` (committed on `main` for GitHub download).

Not affiliated with Google.