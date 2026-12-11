# Privacy — Gemini Bulk Delete

**Extension:** Gemini Bulk Delete — Multi-select chats (Manifest V3)  
**Repository:** https://github.com/n0social/SearchWithoutAi

## Summary

- **No** collection, sale, or transfer of personal data to the developer or third parties.
- **No** analytics, ads, tracking, or remote code.
- **No** backend — the extension does not send data to servers operated by the developer.
- Runs **only** on `https://gemini.google.com/*` (see `manifest.json`).

## What runs in your browser

The extension injects CSS and JavaScript into the Gemini web app to:

- Add a **Multiselect** control and checkboxes on the sidebar chat list.
- Show a confirmation dialog before bulk delete.
- Automate clicks through Gemini’s **existing** per-chat ⋮ → Delete → confirm UI.

It does **not** read or exfiltrate chat message bodies to external servers. Deletion is performed in the page the same way you would manually.

## Permissions

| Permission | Why |
| ---------- | --- |
| **`storage`** | Reserved for optional local preferences (e.g. developer debug flag). No sync of chat content. |

Optional debug mode (`?gbmd_debug=1` or `localStorage.gbmd_debug`) stores only a debug flag in **local** browser storage and shows an on-page inspector. It is off by default.

## Third parties

The extension interacts with **Google’s Gemini website** as you use it. Google’s own privacy policy applies to your use of gemini.google.com.

## Contact

Issues and support: https://github.com/n0social/SearchWithoutAi/issues

**Effective date:** December 11, 2026