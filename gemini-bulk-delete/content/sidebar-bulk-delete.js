/**
 * Bulk-select and delete Gemini sidebar chats on gemini.google.com.
 * Uses Gemini's native ⋮ → Delete flow (same as manual deletion).
 */
(() => {
  "use strict";

  const ROOT_ID = "gbmd-root";
  const CHATS_SECTION_SEL =
    'expandable-section[data-test-id="chats-expandable-section"], expandable-section[storagekey="chats"]';
  const CONVERSATION_SEL = 'gem-nav-list-item[data-test-id="conversation"]';
  const CHAT_LINK_SEL = `${CONVERSATION_SEL} a[href^="/app/"]`;
  const ACTIONS_BTN_SEL = 'button[data-test-id="actions-menu-button"]';

  let selectMode = false;
  let deleting = false;
  let cancelRequested = false;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function selectedCount() {
    return document.querySelectorAll(".gbmd-chat-checkbox:checked").length;
  }

  function getChatsSection() {
    return document.querySelector(CHATS_SECTION_SEL);
  }

  function getConversationItems() {
    const section = getChatsSection();
    const scope = section || document;
    return scope.querySelectorAll(CONVERSATION_SEL);
  }

  /** Inject next to the filter on the "All" chats header row. */
  function findAnchorHost() {
    const section = getChatsSection();
    if (!section) return null;
    return (
      section.querySelector(".chats-header-actions") ||
      section.querySelector(".expandable-section-header-actions")
    );
  }

  function findLeafExact(text) {
    const want = text.trim();
    const nodes = document.querySelectorAll("div, span, p, h1, h2, h3, button");
    return Array.from(nodes).find(
      (el) => el.children.length === 0 && el.textContent.trim() === want,
    );
  }

  /** Legacy fallback while the chats list is still loading. */
  function findAnchorFallback() {
    const header = findLeafExact("All");
    if (!header) return null;
    let anchor = header;
    while (anchor.parentElement) {
      const row = anchor.closest(".expandable-section-header-row");
      if (row) return row;
      if (anchor.parentElement.textContent.trim().length > 160) break;
      anchor = anchor.parentElement;
    }
    return header.parentElement;
  }

  function findByText(selector, text) {
    const t = text.trim().toLowerCase();
    return Array.from(document.querySelectorAll(selector)).find(
      (el) => el.textContent.trim().toLowerCase() === t,
    );
  }

  function findDeleteMenuItem() {
    for (const el of document.querySelectorAll('[role="menuitem"]')) {
      const label = el.textContent.trim().toLowerCase();
      if (label === "delete" || label.startsWith("delete ")) return el;
    }
    return findByText('[role="menuitem"]', "Delete");
  }

  function findConfirmDeleteButton() {
    for (const btn of document.querySelectorAll('[role="dialog"] button, dialog button, button')) {
      if (btn.textContent.trim().toLowerCase() === "delete") return btn;
    }
    return null;
  }

  function dismissOverlays() {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  }

  function updatePrimaryButton() {
    const btn = document.getElementById("gbmd-primary-btn");
    if (!btn || deleting) return;
    if (!selectMode) {
      btn.textContent = "Multiselect";
      btn.classList.remove("gbmd-btn-danger");
      btn.classList.add("gbmd-btn-secondary");
      return;
    }
    const n = selectedCount();
    if (n > 0) {
      btn.textContent = "Delete?";
      btn.classList.remove("gbmd-btn-secondary");
      btn.classList.add("gbmd-btn-danger");
    } else {
      btn.textContent = "Multiselect";
      btn.classList.remove("gbmd-btn-danger");
      btn.classList.add("gbmd-btn-secondary");
    }
  }

  function setSelectMode(on) {
    selectMode = on;
    if (!on) {
      document.querySelectorAll(".gbmd-chat-checkbox").forEach((cb) => {
        cb.checked = false;
      });
    }
    document.querySelectorAll(CONVERSATION_SEL).forEach((item) => {
      item.classList.toggle("gbmd-select-mode-item", on);
    });
    syncCheckboxes();
    updatePrimaryButton();
  }

  function ensureModal() {
    if (document.getElementById("gbmd-confirm-modal")) return;
    const backdrop = document.createElement("div");
    backdrop.id = "gbmd-confirm-modal";
    backdrop.className = "gbmd-modal-backdrop";
    backdrop.hidden = true;
    backdrop.innerHTML = `
      <div class="gbmd-modal" role="dialog" aria-labelledby="gbmd-modal-title">
        <h2 id="gbmd-modal-title">Delete chats?</h2>
        <p id="gbmd-modal-body"></p>
        <div class="gbmd-modal-actions">
          <button type="button" class="gbmd-btn gbmd-btn-secondary" id="gbmd-modal-deny">Deny</button>
          <button type="button" class="gbmd-btn gbmd-btn-danger" id="gbmd-modal-confirm">Confirm</button>
        </div>
      </div>
    `;
    document.documentElement.appendChild(backdrop);

    document.getElementById("gbmd-modal-deny").addEventListener("click", () => {
      backdrop.hidden = true;
    });
  }

  function showConfirmModal(count) {
    ensureModal();
    const backdrop = document.getElementById("gbmd-confirm-modal");
    const body = document.getElementById("gbmd-modal-body");
    if (body) {
      body.textContent = `Delete ${count} selected chat(s)? This cannot be undone. Each chat is removed using Gemini's own delete flow.`;
    }
    backdrop.hidden = false;
    return new Promise((resolve) => {
      const confirm = document.getElementById("gbmd-modal-confirm");
      const deny = document.getElementById("gbmd-modal-deny");
      const done = (ok) => {
        backdrop.hidden = true;
        confirm.removeEventListener("click", onYes);
        deny.removeEventListener("click", onNo);
        resolve(ok);
      };
      const onYes = () => done(true);
      const onNo = () => done(false);
      confirm.addEventListener("click", onYes);
      deny.addEventListener("click", onNo);
    });
  }

  function injectUi() {
    const existing = document.getElementById(ROOT_ID);
    if (existing) {
      updatePrimaryButton();
      return;
    }

    const host = findAnchorHost() || findAnchorFallback();
    if (!host) return;

    const inline = Boolean(findAnchorHost());
    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.className = inline ? "gbmd-anchor gbmd-anchor-inline" : "gbmd-anchor";
    root.innerHTML = `
      <button type="button" class="gbmd-btn gbmd-btn-secondary gbmd-anchor-btn" id="gbmd-primary-btn">Multiselect</button>
      <p class="gbmd-status" id="gbmd-status" hidden></p>
    `;

    if (inline) {
      host.prepend(root);
    } else {
      host.insertAdjacentElement("afterend", root);
    }

    document.getElementById("gbmd-primary-btn").addEventListener("click", () => {
      if (deleting) return;
      if (!selectMode) {
        setSelectMode(true);
        return;
      }
      const n = selectedCount();
      if (n === 0) {
        setSelectMode(false);
        return;
      }
      runBulkDelete();
    });

    updatePrimaryButton();
  }

  function setStatus(msg) {
    const el = document.getElementById("gbmd-status");
    if (!el) return;
    if (msg) {
      el.hidden = false;
      el.textContent = msg;
    } else {
      el.hidden = true;
      el.textContent = "";
    }
  }

  function ensureCheckboxOnItem(item) {
    let wrap = item.querySelector(":scope > .gbmd-checkbox-wrapper");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "gbmd-checkbox-wrapper";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "gbmd-chat-checkbox";
      cb.addEventListener("click", (e) => e.stopPropagation());
      cb.addEventListener("change", () => updatePrimaryButton());
      wrap.appendChild(cb);
      item.insertBefore(wrap, item.firstChild);
    }
    return wrap;
  }

  function syncCheckboxes() {
    for (const item of getConversationItems()) {
      const link = item.querySelector('a[href^="/app/"]');
      if (!link) continue;

      if (selectMode) {
        const wrap = ensureCheckboxOnItem(item);
        wrap.style.display = "inline-flex";
        item.classList.add("gbmd-select-mode-item");
      } else {
        const wrap = item.querySelector(":scope > .gbmd-checkbox-wrapper");
        if (wrap) {
          wrap.style.display = "none";
          const cb = wrap.querySelector("input");
          if (cb) cb.checked = false;
        }
        item.classList.remove("gbmd-select-mode-item");
      }
    }
    updatePrimaryButton();
  }

  function conversationItemForCheckbox(checkbox) {
    return checkbox.closest(CONVERSATION_SEL);
  }

  async function deleteOneChat(checkbox) {
    const item = conversationItemForCheckbox(checkbox);
    if (!item) return false;

    item.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    item.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    await sleep(220);

    const optionsBtn =
      item.querySelector(ACTIONS_BTN_SEL) ||
      item.querySelector('button[aria-label*="More options" i], button[aria-label*="option" i]');
    if (!optionsBtn) return false;
    optionsBtn.click();
    await sleep(320);

    const menuItem = findDeleteMenuItem();
    if (!menuItem) {
      dismissOverlays();
      return false;
    }
    menuItem.click();
    await sleep(380);

    const confirm = findConfirmDeleteButton();
    if (!confirm) {
      dismissOverlays();
      return false;
    }
    confirm.click();
    await sleep(950);
    return true;
  }

  async function runBulkDelete() {
    if (deleting) return;
    const checked = Array.from(document.querySelectorAll(".gbmd-chat-checkbox:checked"));
    if (!checked.length) return;

    const ok = await showConfirmModal(checked.length);
    if (!ok) return;

    deleting = true;
    cancelRequested = false;
    const primary = document.getElementById("gbmd-primary-btn");
    if (primary) {
      primary.disabled = true;
      primary.textContent = "Deleting…";
    }

    let deleted = 0;
    let fail = 0;
    for (let i = 0; i < checked.length; i++) {
      if (cancelRequested) break;
      setStatus(`Deleting ${i + 1} / ${checked.length}…`);
      const success = await deleteOneChat(checked[i]);
      if (success) deleted += 1;
      else fail += 1;
    }

    deleting = false;
    if (primary) primary.disabled = false;
    setStatus(
      cancelRequested
        ? `Stopped. Deleted ${deleted}, failed ${fail}.`
        : `Deleted ${deleted}, failed ${fail}.`,
    );
    setSelectMode(false);
    window.setTimeout(() => setStatus(""), 4000);
  }

  const observer = new MutationObserver(() => {
    injectUi();
    if (selectMode) syncCheckboxes();
  });

  observer.observe(document.body, { childList: true, subtree: true });
  ensureModal();
  setTimeout(injectUi, 800);
})();