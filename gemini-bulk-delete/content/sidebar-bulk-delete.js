/**
 * Bulk-select and delete Gemini sidebar chats on gemini.google.com.
 * Uses Gemini's native ⋮ → Delete flow (same as manual deletion).
 */
(() => {
  "use strict";

  const ROOT_ID = "gbmd-root";
  const RAIL_ID = "gbmd-checkbox-rail";
  const CHATS_SECTION_SEL =
    'expandable-section[data-test-id="chats-expandable-section"], expandable-section[storagekey="chats"], expandable-section[storageKey="chats"]';
  const CHATS_TOGGLE_SEL =
    'button.expandable-section-header[aria-controls="sidenav-section-content-chats"], button.expandable-section-header[aria-controls*="chat"]';
  const CONVERSATIONS_LIST_SEL = 'conversations-list[data-test-id="all-conversations"]';
  const CONVERSATION_SEL = 'gem-nav-list-item[data-test-id="conversation"]';
  const ACTIONS_BTN_SEL = 'button[data-test-id="actions-menu-button"]';

  let selectMode = false;
  let deleting = false;
  let cancelRequested = false;
  let workScheduled = false;
  let railLayoutRaf = 0;
  let railFullSyncRaf = 0;
  /** @type {MutationObserver | null} */
  let domObserver = null;
  /** @type {Element | null} */
  let domObserverTarget = null;
  let domObserverSubtree = false;
  let mountPollId = 0;
  let scrollListenerBound = false;
  /** @type {Element | null} */
  let scrollTarget = null;
  /** @type {Set<string>} stable conversation ids (c_…) */
  const selectedIds = new Set();
  /** @type {Map<string, HTMLElement>} checkbox wrappers by conversation id */
  const wrapById = new Map();

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function selectedCount() {
    return selectedIds.size;
  }

  function getChatsSection() {
    const section = document.querySelector(CHATS_SECTION_SEL);
    if (section) return section;
    const list = document.querySelector(CONVERSATIONS_LIST_SEL);
    if (list) return list.closest("expandable-section");
    const toggle = document.querySelector(CHATS_TOGGLE_SEL);
    return toggle?.closest("expandable-section") ?? null;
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

  /**
   * @returns {{ el: Element, position: "afterend" | "beforebegin" | "afterbegin" } | null}
   */
  function findInjectionPoint() {
    const section = getChatsSection();
    if (!section) return null;

    const headerRow = section.querySelector(".expandable-section-header-row");
    if (headerRow) return { el: headerRow, position: "afterend" };

    const toggle = section.querySelector(CHATS_TOGGLE_SEL);
    if (toggle) {
      const row = toggle.closest(".expandable-section-header-row");
      return { el: row || toggle, position: "afterend" };
    }

    const sectionContent = section.querySelector(
      "#sidenav-section-content-chats, [id*='sidenav-section-content-chats']",
    );
    if (sectionContent) return { el: sectionContent, position: "afterbegin" };

    const list = section.querySelector(CONVERSATIONS_LIST_SEL);
    if (list) return { el: list, position: "beforebegin" };

    return null;
  }

  function insertAtAnchor(root, anchor) {
    const { el, position } = anchor;
    el.insertAdjacentElement(position, root);
  }

  function isRootPlaced() {
    const root = document.getElementById(ROOT_ID);
    return !!(root && rootBelongsToChatsSection(root));
  }

  function isMultiselectMounted() {
    const root = document.getElementById(ROOT_ID);
    if (!root || !rootBelongsToChatsSection(root)) return false;
    return isNodeVisible(root);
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
    wrapById.clear();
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
      unbindScrollListeners();
    } else {
      getConversationsList()?.classList.add("gbmd-select-active");
      bindScrollListeners();
    }
    syncCheckboxes();
    updatePrimaryButton();
    refreshDomObserver();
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
    const anchor = findInjectionPoint();
    if (!anchor) return;

    if (root) {
      if (!rootBelongsToChatsSection(root)) {
        insertAtAnchor(root, anchor);
      } else if (!isNodeVisible(root)) {
        insertAtAnchor(root, anchor);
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
    insertAtAnchor(root, anchor);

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
    if (cb.dataset.gbmdBound === conversationId) {
      cb.checked = selectedIds.has(conversationId);
      return;
    }
    cb.dataset.gbmdBound = conversationId;
    cb.dataset.conversationId = conversationId;
    cb.checked = selectedIds.has(conversationId);
    cb.onchange = () => {
      if (cb.checked) selectedIds.add(conversationId);
      else selectedIds.delete(conversationId);
      updatePrimaryButton();
    };
  }

  function ensureCheckboxInRail(rail, conversationId) {
    let wrap = wrapById.get(conversationId);
    if (!wrap || !wrap.isConnected) {
      wrap = document.createElement("div");
      wrap.className = "gbmd-checkbox-wrapper";
      wrap.setAttribute("data-gbmd-checkbox", "true");
      wrap.dataset.conversationId = conversationId;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "gbmd-chat-checkbox";
      cb.addEventListener("click", (e) => e.stopPropagation());
      wrap.appendChild(cb);
      rail.appendChild(wrap);
      wrapById.set(conversationId, wrap);
    }
    const cb = wrap.querySelector("input.gbmd-chat-checkbox");
    if (cb) bindCheckbox(cb, conversationId);
    return wrap;
  }

  function positionCheckboxWrap(wrap, item, railX) {
    const rect = item.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    wrap.style.setProperty("--gbmd-x", `${railX}px`);
    wrap.style.setProperty("--gbmd-y", `${y}px`);
  }

  function isRowInViewport(item, clip) {
    const rect = item.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    return rect.bottom >= clip.top && rect.top <= clip.bottom;
  }

  function getRailClipRect() {
    const shell = getSidebarRailAnchor();
    if (!shell) return null;
    return shell.getBoundingClientRect();
  }

  /** Fast path: move/create visible checkboxes only (scroll / resize). */
  function layoutCheckboxRailFast() {
    if (!selectMode) return;
    const list = getConversationsList();
    const rail = ensureCheckboxRail();
    const railX = getCheckboxRailX();
    const clip = getRailClipRect();
    if (!list || !rail || railX == null || !clip) return;

    const visibleIds = new Set();
    for (const item of getConversationItems()) {
      if (!isRowInViewport(item, clip)) continue;
      const conversationId = conversationIdForItem(item);
      if (!conversationId || !item.querySelector('a[href^="/app/"]')) continue;

      visibleIds.add(conversationId);
      const wrap = ensureCheckboxInRail(rail, conversationId);
      wrap.hidden = false;
      positionCheckboxWrap(wrap, item, railX);
    }

    for (const [id, wrap] of wrapById) {
      if (!visibleIds.has(id)) wrap.hidden = true;
    }
  }

  /** Full path: prune orphans + legacy in-list nodes (DOM churn / entering multiselect). */
  function syncCheckboxesFull() {
    if (!selectMode) return;

    const list = getConversationsList();
    const rail = ensureCheckboxRail();
    if (!list || !rail) return;

    for (const legacy of list.querySelectorAll(":scope .gbmd-checkbox-wrapper[data-gbmd-checkbox]")) {
      legacy.remove();
    }

    const idsInDom = new Set();
    for (const item of getConversationItems()) {
      const id = conversationIdForItem(item);
      if (id) idsInDom.add(id);
    }
    for (const [id, wrap] of wrapById) {
      if (!idsInDom.has(id) && !selectedIds.has(id)) {
        wrap.remove();
        wrapById.delete(id);
      }
    }

    layoutCheckboxRailFast();
    updatePrimaryButton();
  }

  function syncCheckboxes() {
    syncCheckboxesFull();
  }

  function scheduleRailLayout(fullSync) {
    if (fullSync) {
      if (railFullSyncRaf) return;
      railFullSyncRaf = window.requestAnimationFrame(() => {
        railFullSyncRaf = 0;
        syncCheckboxesFull();
      });
      return;
    }
    if (railLayoutRaf) return;
    railLayoutRaf = window.requestAnimationFrame(() => {
      railLayoutRaf = 0;
      layoutCheckboxRailFast();
    });
  }

  function repositionCheckboxRail() {
    if (!selectMode) return;
    scheduleRailLayout(false);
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

  function onScrollOrResize() {
    if (selectMode) scheduleRailLayout(false);
  }

  function bindScrollListeners() {
    if (scrollListenerBound) return;
    scrollTarget =
      document.querySelector("infinite-scroller") ||
      document.querySelector("[data-test-id='overflow-container']");
    scrollTarget?.addEventListener("scroll", onScrollOrResize, { passive: true });
    scrollListenerBound = true;
  }

  function unbindScrollListeners() {
    if (!scrollListenerBound) return;
    scrollTarget?.removeEventListener("scroll", onScrollOrResize);
    scrollTarget = null;
    scrollListenerBound = false;
  }

  function disconnectDomObserver() {
    domObserver?.disconnect();
    domObserver = null;
    domObserverTarget = null;
  }

  /**
   * Narrow observation once mounted; until then watch body with subtree (SPA mounts deep).
   */
  function pickDomObserverTarget() {
    if (!isRootPlaced()) {
      return (
        document.querySelector("[data-test-id='overflow-container']") ||
        getChatsSection() ||
        document.body
      );
    }
    const section = getChatsSection();
    if (!section) return document.body;
    if (selectMode) {
      return (
        section.querySelector("infinite-scroller") ||
        getConversationsList() ||
        section
      );
    }
    return section;
  }

  function shouldObserveSubtree(target) {
    if (!isRootPlaced()) return true;
    if (target === document.body) return true;
    return Boolean(selectMode);
  }

  function stopMountPoll() {
    if (!mountPollId) return;
    window.clearInterval(mountPollId);
    mountPollId = 0;
  }

  /** Cheap fallback if mutations are missed before the chats header exists. */
  function ensureMountPoll() {
    if (isRootPlaced()) {
      stopMountPoll();
      return;
    }
    if (mountPollId) return;
    const tick = () => {
      mountRoot();
      refreshDomObserver();
      if (isRootPlaced()) stopMountPoll();
    };
    tick();
    mountPollId = window.setInterval(tick, 500);
  }

  function refreshDomObserver() {
    const nextTarget = pickDomObserverTarget();
    const nextSubtree = shouldObserveSubtree(nextTarget);
    if (domObserver && domObserverTarget === nextTarget && domObserverSubtree === nextSubtree) {
      return;
    }
    disconnectDomObserver();
    domObserverTarget = nextTarget;
    domObserverSubtree = nextSubtree;
    if (!domObserverTarget) return;
    domObserver = new MutationObserver(scheduleDomWork);
    domObserver.observe(domObserverTarget, { childList: true, subtree: nextSubtree });
  }

  function runDomWork() {
    const mountedBefore = isRootPlaced();
    mountRoot();
    const mountedAfter = isRootPlaced();
    if (mountedAfter) stopMountPoll();
    else ensureMountPoll();
    if (!domObserver || mountedBefore !== mountedAfter) refreshDomObserver();
    if (selectMode) scheduleRailLayout(true);
  }

  function scheduleDomWork() {
    if (workScheduled) return;
    workScheduled = true;
    window.requestAnimationFrame(() => {
      workScheduled = false;
      if (!selectMode && isRootPlaced()) {
        mountRoot();
        return;
      }
      runDomWork();
    });
  }

  function bootstrap() {
    runDomWork();
  }

  function startWhenIdle() {
    const run = () => bootstrap();
    window.setTimeout(run, 0);
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(run, { timeout: 1500 });
    }
    ensureMountPoll();
  }

  function hookSpaNavigation() {
    const onNav = () => scheduleDomWork();
    window.addEventListener("popstate", onNav);
    const wrap = (name) => {
      const original = history[name];
      history[name] = function (...args) {
        const result = original.apply(this, args);
        onNav();
        return result;
      };
    };
    wrap("pushState");
    wrap("replaceState");
  }

  let lastInteractionMount = 0;
  function onDocumentInteraction() {
    if (isMultiselectMounted()) return;
    const now = Date.now();
    if (now - lastInteractionMount < 250) return;
    lastInteractionMount = now;
    runDomWork();
  }

  window.addEventListener("resize", onScrollOrResize, { passive: true });
  hookSpaNavigation();
  document.addEventListener("click", onDocumentInteraction, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") runDomWork();
  });
  startWhenIdle();
})();