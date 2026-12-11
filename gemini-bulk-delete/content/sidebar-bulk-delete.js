/**
 * Bulk-select and delete Gemini sidebar chats on gemini.google.com.
 * Uses Gemini's native ⋮ → Delete flow (same as manual deletion).
 */
(() => {
  "use strict";

  const ROOT_ID = "gbmd-sidebar-root";
  const STORAGE_KEY = "gbmd_select_mode";
  const CHAT_LINK_SEL = 'a[href*="/app/"]';

  let selectMode = false;
  let deleting = false;
  let cancelRequested = false;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function loadMode() {
    if (!chrome.storage?.sync) return;
    chrome.storage.sync.get({ [STORAGE_KEY]: false }, (data) => {
      selectMode = Boolean(data[STORAGE_KEY]);
      injectUi();
      syncCheckboxes();
    });
  }

  function saveMode(on) {
    selectMode = on;
    if (!chrome.storage?.sync) return;
    chrome.storage.sync.set({ [STORAGE_KEY]: on });
  }

  function findRecentsHeader() {
    const nodes = document.querySelectorAll("div, h2, span, p");
    return Array.from(nodes).find(
      (el) => el.children.length === 0 && el.textContent.trim() === "Recents",
    );
  }

  function findByText(selector, text) {
    const t = text.trim().toLowerCase();
    return Array.from(document.querySelectorAll(selector)).find(
      (el) => el.textContent.trim().toLowerCase() === t,
    );
  }

  function findDeleteMenuItem() {
    const items = document.querySelectorAll('[role="menuitem"]');
    for (const el of items) {
      const label = el.textContent.trim().toLowerCase();
      if (label === "delete" || label.startsWith("delete ")) return el;
    }
    return findByText('[role="menuitem"]', "Delete");
  }

  function findConfirmDeleteButton() {
    const candidates = document.querySelectorAll(
      '[role="dialog"] button, dialog button, button',
    );
    for (const btn of candidates) {
      const label = btn.textContent.trim().toLowerCase();
      if (label === "delete") return btn;
    }
    return null;
  }

  function dismissOverlays() {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  }

  function injectUi() {
    if (document.getElementById(ROOT_ID)) {
      const input = document.getElementById("gbmd-toggle-input");
      if (input) input.checked = selectMode;
      const panel = document.getElementById("gbmd-action-panel");
      if (panel) panel.style.display = selectMode ? "flex" : "none";
      return;
    }

    const recents = findRecentsHeader();
    if (!recents) return;

    let anchor = recents;
    while (anchor.parentElement) {
      if (anchor.parentElement.querySelector(CHAT_LINK_SEL)) break;
      if (anchor.parentElement.textContent.trim().length > 120) break;
      anchor = anchor.parentElement;
    }

    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.innerHTML = `
      <div class="gbmd-toggle-row">
        <div class="gbmd-toggle-label">
          <span aria-hidden="true">☑</span>
          <span>Multi-select delete</span>
        </div>
        <label class="gbmd-switch">
          <input type="checkbox" id="gbmd-toggle-input" ${selectMode ? "checked" : ""}>
          <span class="gbmd-slider"></span>
        </label>
      </div>
      <div class="gbmd-action-panel" id="gbmd-action-panel" style="display:${selectMode ? "flex" : "none"}">
        <div class="gbmd-actions-row">
          <button type="button" class="gbmd-btn gbmd-btn-secondary" id="gbmd-select-visible">All visible</button>
          <button type="button" class="gbmd-btn gbmd-btn-secondary" id="gbmd-select-100">Latest 100</button>
        </div>
        <div class="gbmd-actions-row">
          <button type="button" class="gbmd-btn gbmd-btn-secondary" id="gbmd-clear">Clear</button>
          <button type="button" class="gbmd-btn gbmd-btn-danger" id="gbmd-delete">Delete selected</button>
        </div>
        <button type="button" class="gbmd-btn gbmd-btn-secondary" id="gbmd-cancel" style="display:none">Cancel</button>
        <p class="gbmd-status" id="gbmd-status"></p>
      </div>
    `;

    anchor.insertAdjacentElement("afterend", root);

    document.getElementById("gbmd-toggle-input").addEventListener("change", (e) => {
      const on = e.target.checked;
      saveMode(on);
      document.getElementById("gbmd-action-panel").style.display = on ? "flex" : "none";
      syncCheckboxes();
    });

    document.getElementById("gbmd-select-visible").addEventListener("click", () => {
      document.querySelectorAll(".gbmd-chat-checkbox").forEach((cb) => {
        cb.checked = true;
      });
      setStatus(`${document.querySelectorAll(".gbmd-chat-checkbox:checked").length} selected`);
    });

    document.getElementById("gbmd-select-100").addEventListener("click", () => {
      document.querySelectorAll(".gbmd-chat-checkbox").forEach((cb, i) => {
        cb.checked = i < 100;
      });
      setStatus(`${document.querySelectorAll(".gbmd-chat-checkbox:checked").length} selected`);
    });

    document.getElementById("gbmd-clear").addEventListener("click", () => {
      document.querySelectorAll(".gbmd-chat-checkbox").forEach((cb) => {
        cb.checked = false;
      });
      setStatus("");
    });

    document.getElementById("gbmd-delete").addEventListener("click", () => {
      runBulkDelete();
    });

    document.getElementById("gbmd-cancel").addEventListener("click", () => {
      cancelRequested = true;
      setStatus("Cancelling…");
    });
  }

  function setStatus(msg) {
    const el = document.getElementById("gbmd-status");
    if (el) el.textContent = msg;
  }

  function chatLinks() {
    return Array.from(document.querySelectorAll(CHAT_LINK_SEL));
  }

  function syncCheckboxes() {
    for (const link of chatLinks()) {
      let row = link.closest(".gbmd-row-flex");
      if (selectMode) {
        if (!row) {
          row = document.createElement("div");
          row.className = "gbmd-row-flex";
          link.parentElement.insertBefore(row, link);
          row.appendChild(link);
          const wrap = document.createElement("div");
          wrap.className = "gbmd-checkbox-wrapper";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.className = "gbmd-chat-checkbox";
          cb.addEventListener("click", (e) => e.stopPropagation());
          wrap.appendChild(cb);
          row.insertBefore(wrap, link);
        }
        const wrap = row.querySelector(".gbmd-checkbox-wrapper");
        if (wrap) wrap.style.display = "inline-flex";
      } else {
        const wrap = link.parentElement?.querySelector?.(".gbmd-checkbox-wrapper");
        if (wrap) {
          wrap.style.display = "none";
          const cb = wrap.querySelector("input");
          if (cb) cb.checked = false;
        }
      }
    }
  }

  function rowScope(chatLink) {
    if (chatLink.querySelector('button[aria-label*="option" i], button[aria-label*="More" i]')) {
      return chatLink;
    }
    let el = chatLink.parentElement;
    while (el) {
      if (!el.classList.contains("gbmd-row-flex") && el.querySelectorAll(CHAT_LINK_SEL).length === 1) {
        return el;
      }
      el = el.parentElement;
    }
    return chatLink;
  }

  async function deleteOneChat(checkbox) {
    const row = checkbox.closest(".gbmd-row-flex");
    const chatLink = row?.querySelector(CHAT_LINK_SEL);
    if (!chatLink) return false;

    const scope = rowScope(chatLink);
    scope.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    scope.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    await sleep(200);

    const optionsBtn = scope.querySelector(
      'button[aria-label*="option" i], button[aria-label*="More" i], button[aria-label*="menu" i]',
    );
    if (!optionsBtn) return false;
    optionsBtn.click();
    await sleep(300);

    const menuItem = findDeleteMenuItem();
    if (!menuItem) {
      dismissOverlays();
      return false;
    }
    menuItem.click();
    await sleep(350);

    const confirm = findConfirmDeleteButton();
    if (!confirm) {
      dismissOverlays();
      return false;
    }
    confirm.click();
    await sleep(900);
    return true;
  }

  async function runBulkDelete() {
    if (deleting) return;
    const checked = Array.from(document.querySelectorAll(".gbmd-chat-checkbox:checked"));
    if (!checked.length) {
      alert("Select at least one chat (enable Multi-select delete and check rows).");
      return;
    }
    if (
      !confirm(
        `Delete ${checked.length} chat(s)? This cannot be undone.\n\nThe extension will use Gemini's own delete buttons, one chat at a time.`,
      )
    ) {
      return;
    }

    deleting = true;
    cancelRequested = false;
    const deleteBtn = document.getElementById("gbmd-delete");
    const cancelBtn = document.getElementById("gbmd-cancel");
    if (deleteBtn) deleteBtn.disabled = true;
    if (cancelBtn) cancelBtn.style.display = "block";

    let ok = 0;
    let fail = 0;
    for (let i = 0; i < checked.length; i++) {
      if (cancelRequested) break;
      const cb = checked[i];
      setStatus(`Deleting ${i + 1} / ${checked.length}…`);
      const success = await deleteOneChat(cb);
      if (success) ok += 1;
      else fail += 1;
    }

    deleting = false;
    if (deleteBtn) deleteBtn.disabled = false;
    if (cancelBtn) cancelBtn.style.display = "none";
    setStatus(
      cancelRequested
        ? `Stopped. Deleted ${ok}, failed ${fail}.`
        : `Done. Deleted ${ok}, failed ${fail}.`,
    );
    syncCheckboxes();
  }

  const observer = new MutationObserver(() => {
    injectUi();
    if (selectMode) syncCheckboxes();
  });

  observer.observe(document.body, { childList: true, subtree: true });
  loadMode();
  setTimeout(injectUi, 800);
})();