/**
 * Bulk-select and delete Gemini sidebar chats on gemini.google.com.
 * Uses Gemini's native ⋮ → Delete flow (same as manual deletion).
 */
(() => {
  "use strict";

  const ROOT_ID = "gbmd-root";
  const RAIL_ID = "gbmd-checkbox-rail";
  const CHATS_SECTION_SEL =
    'expandable-section[data-test-id="chats-expandable-section"], expandable-section[storagekey="chats"]';
  const CONVERSATIONS_LIST_SEL = 'conversations-list[data-test-id="all-conversations"]';
  const CONVERSATION_SEL = 'gem-nav-list-item[data-test-id="conversation"]';
  const ACTIONS_BTN_SEL = 'button[data-test-id="actions-menu-button"]';

  let selectMode = false;
  let deleting = false;
  let cancelRequested = false;
  let observerScheduled = false;
  /** @type {Set<string>} stable conversation ids (c_…) */
  const selectedIds = new Set();

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function selectedCount() {
    return selectedIds.size;
  }

  function getChatsSection() {
    return document.querySelector(CHATS_SECTION_SEL);
  }

  function getConversationsList() {
    return getChatsSection()?.querySelector(CONVERSATIONS_LIST_SEL) ?? null;
  }

  /** Only rows in the live "Recent chats" list (avoids stale/hidden copies). */
  function getConversationItems() {
    const list = getConversationsList();
    if (!list) return [];
    return Array.from(list.querySelectorAll(CONVERSATION_SEL));
  }

  function conversationIdForItem(item) {
    const fromAttr = item?.getAttribute("data-conversation-id");
    if (fromAttr) return fromAttr;
    const link = item?.querySelector('a[href^="/app/"]');
    const href = link?.getAttribute("href") ?? "";
    const m = href.match(/\/app\/([^/?#]+)/);
    return m ? `c_${m[1]}` : null;
  }

  function isNodeVisible(el) {
    if (!el?.isConnected) return false;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0;
  }

  function findInjectionPoint() {
    const section = getChatsSection();
    if (!section) return null;
    return section.querySelector(".expandable-section-header-row");
  }

  function rootBelongsToChatsSection(root) {
    const section = getChatsSection();
    if (!section || !root) return false;
    return section.contains(root);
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

  function getSidebarRailAnchor() {
    return (
      document.querySelector("[data-test-id='overflow-container']") ||
      getConversationsList()?.closest("infinite-scroller") ||
      getChatsSection()
    );
  }

  /** X coordinate (px) for checkboxes just outside the sidebar panel (green-line gutter). */
  function getCheckboxRailX() {
    const shell = getSidebarRailAnchor();
    if (!shell) return null;
    return shell.getBoundingClientRect().right + 10;
  }

  function ensureCheckboxRail() {
    let rail = document.getElementById(RAIL_ID);
    if (!rail) {
      rail = document.createElement("div");
      rail.id = RAIL_ID;
      rail.className = "gbmd-checkbox-rail";
      rail.setAttribute("aria-hidden", "true");
      document.documentElement.appendChild(rail);
    }
    rail.hidden = !selectMode;
    return rail;
  }

  function removeAllCheckboxUi() {
    document.getElementById(RAIL_ID)?.remove();
    for (const wrap of document.querySelectorAll(".gbmd-checkbox-wrapper[data-gbmd-checkbox]")) {
      wrap.remove();
    }
    getConversationsList()?.classList.remove("gbmd-select-active");
  }

  function setSelectMode(on) {
    selectMode = on;
    if (!on) {
      selectedIds.clear();
      removeAllCheckboxUi();
    } else {
      getConversationsList()?.classList.add("gbmd-select-active");
    }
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

  function mountRoot() {
    let root = document.getElementById(ROOT_ID);
    const headerRow = findInjectionPoint();
    if (!headerRow) return;

    if (root) {
      if (!rootBelongsToChatsSection(root)) {
        headerRow.insertAdjacentElement("afterend", root);
      }
      updatePrimaryButton();
      return;
    }

    root = document.createElement("div");
    root.id = ROOT_ID;
    root.className = "gbmd-anchor";
    root.setAttribute("data-gbmd-injected", "true");
    root.innerHTML = `
      <button type="button" class="gbmd-btn gbmd-btn-secondary gbmd-anchor-btn" id="gbmd-primary-btn">Multiselect</button>
      <p class="gbmd-status" id="gbmd-status" hidden></p>
    `;
    headerRow.insertAdjacentElement("afterend", root);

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

  function bindCheckbox(cb, conversationId) {
    cb.dataset.conversationId = conversationId;
    cb.checked = selectedIds.has(conversationId);
    cb.onchange = () => {
      if (cb.checked) selectedIds.add(conversationId);
      else selectedIds.delete(conversationId);
      updatePrimaryButton();
    };
  }

  function ensureCheckboxInRail(rail, conversationId) {
    let wrap = Array.from(
      rail.querySelectorAll(".gbmd-checkbox-wrapper[data-gbmd-checkbox]"),
    ).find((w) => w.dataset.conversationId === conversationId);
    let cb;
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "gbmd-checkbox-wrapper";
      wrap.setAttribute("data-gbmd-checkbox", "true");
      wrap.dataset.conversationId = conversationId;
      cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "gbmd-chat-checkbox";
      cb.addEventListener("click", (e) => e.stopPropagation());
      wrap.appendChild(cb);
      rail.appendChild(wrap);
    } else {
      cb = wrap.querySelector("input.gbmd-chat-checkbox");
    }
    if (cb) bindCheckbox(cb, conversationId);
    return wrap;
  }

  function positionCheckboxWrap(wrap, item) {
    const railX = getCheckboxRailX();
    if (railX == null) return;
    const rect = item.getBoundingClientRect();
    wrap.style.top = `${rect.top + rect.height / 2}px`;
    wrap.style.left = `${railX}px`;
  }

  function syncCheckboxes() {
    if (!selectMode) return;

    const list = getConversationsList();
    const rail = ensureCheckboxRail();
    if (!list || !rail) return;

    // Drop any legacy in-row checkboxes from older builds
    for (const legacy of list.querySelectorAll(":scope .gbmd-checkbox-wrapper[data-gbmd-checkbox]")) {
      legacy.remove();
    }

    const liveIds = new Set();
    for (const item of getConversationItems()) {
      if (!isNodeVisible(item)) continue;
      const link = item.querySelector('a[href^="/app/"]');
      if (!link) continue;
      const conversationId = conversationIdForItem(item);
      if (!conversationId) continue;

      liveIds.add(conversationId);
      const wrap = ensureCheckboxInRail(rail, conversationId);
      wrap.hidden = false;
      positionCheckboxWrap(wrap, item);
    }

    for (const wrap of rail.querySelectorAll(".gbmd-checkbox-wrapper[data-gbmd-checkbox]")) {
      const id = wrap.dataset.conversationId;
      if (!id || !liveIds.has(id)) wrap.remove();
    }

    updatePrimaryButton();
  }

  function repositionCheckboxRail() {
    if (!selectMode) return;
    syncCheckboxes();
  }

  function findConversationItemById(conversationId) {
    const list = getConversationsList();
    if (!list || !conversationId) return null;
    const item = list.querySelector(`${CONVERSATION_SEL}[data-conversation-id="${conversationId}"]`);
    if (item) return item;
    const suffix = conversationId.replace(/^c_/, "");
    return list.querySelector(`${CONVERSATION_SEL} a[href="/app/${suffix}"]`)?.closest(CONVERSATION_SEL) ?? null;
  }

  async function deleteOneConversation(conversationId) {
    const item = findConversationItemById(conversationId);
    if (!item) return false;

    item.scrollIntoView({ block: "nearest" });
    await sleep(120);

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
    selectedIds.delete(conversationId);
    return true;
  }

  async function runBulkDelete() {
    if (deleting) return;
    const ids = [...selectedIds];
    if (!ids.length) return;

    const ok = await showConfirmModal(ids.length);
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
    for (let i = 0; i < ids.length; i++) {
      if (cancelRequested) break;
      setStatus(`Deleting ${i + 1} / ${ids.length}…`);
      const success = await deleteOneConversation(ids[i]);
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

  function onDomChange() {
    if (observerScheduled) return;
    observerScheduled = true;
    window.requestAnimationFrame(() => {
      observerScheduled = false;
      mountRoot();
      if (selectMode) syncCheckboxes();
    });
  }

  const observer = new MutationObserver(onDomChange);
  observer.observe(document.body, { childList: true, subtree: true });
  ensureModal();
  setTimeout(mountRoot, 800);

  const scrollRoot =
    document.querySelector("infinite-scroller") ||
    document.querySelector("[data-test-id='overflow-container']");
  scrollRoot?.addEventListener("scroll", () => repositionCheckboxRail(), { passive: true });
  window.addEventListener("resize", () => repositionCheckboxRail(), { passive: true });
})();