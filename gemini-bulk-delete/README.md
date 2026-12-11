# Gemini Bulk Delete — Multi-select chats

Chrome extension for **[gemini.google.com](https://gemini.google.com)** when you want to **delete many sidebar chats** without opening ⋮ on every row.

## Does Gemini already do this?

**Not in the sidebar.** Google’s built-in options are:

- **One chat at a time** — ⋮ → Delete on each row (what you’re doing today).
- **Bulk by time only** — [Gemini History](https://myactivity.google.com/product/gemini) or Settings → delete *Last hour*, *Last day*, *All time*, or a *custom range* (not pick-and-choose).

This extension fills the gap: **checkbox multi-select** in the left **Recents** list, then **Delete selected** (still uses Gemini’s own delete + confirm, paced one-by-one).

## Install (development)

1. `chrome://extensions` → **Developer mode** → **Load unpacked**
2. Select this `gemini-bulk-delete/` folder

## Use

1. Open **gemini.google.com** and open the left sidebar.
2. Tap **Multiselect** (injected below **All**, or **Recents** if **All** is missing).
3. Check the chats you want to remove.
4. The button becomes **Delete?** — tap it → **Confirm** or **Deny** in the popup.
5. With nothing selected, tap **Multiselect** again to exit selection mode.

Scroll the sidebar to load older chats before selecting.

## Debug (find CSS / DOM for anchoring)

Add `?gbmd_debug=1` to the URL, or in the console: `localStorage.gbmd_debug = '1'` then reload.

- Bottom-right panel shows **All** / **Recents** paths and sample chat row selectors.
- **Click any element** to log CSS path + computed styles (Copy button exports JSON).
- Console: `GBMD_debugSnapshot()`

## Privacy

- **Permission:** `storage` only (remembers on/off for multi-select mode).
- Runs **only** on `https://gemini.google.com/*`.
- No analytics, no external servers. Deletion uses the same UI actions you would click manually.

## Limits

- Relies on Gemini’s DOM (selectors like `a[href*="/app/"]`, Recents header text). Google UI changes may require an update.
- English **Delete** labels on menus/dialogs (other locales may need selector updates).
- Deleting the **currently open** chat can behave oddly; prefer deleting others first.

## Package

```bash
./scripts/package-gemini-bulk-delete.sh
```

Not affiliated with Google.