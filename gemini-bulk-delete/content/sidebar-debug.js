/**
 * DOM inspector for anchoring Multiselect near Gemini's "All" row.
 * Enable: https://gemini.google.com/?gbmd_debug=1
 */
(() => {
  "use strict";

  let debug = false;
  try {
    debug =
      new URLSearchParams(location.search).has("gbmd_debug") ||
      localStorage.getItem("gbmd_debug") === "1";
  } catch {
    debug = false;
  }
  if (!debug) return;

  const CHATS_SECTION_SEL =
    'expandable-section[data-test-id="chats-expandable-section"], expandable-section[storagekey="chats"]';
  const CONVERSATIONS_LIST_SEL = 'conversations-list[data-test-id="all-conversations"]';
  const CONVERSATION_SEL = 'gem-nav-list-item[data-test-id="conversation"]';
  const CHAT_LINK_SEL = `${CONVERSATIONS_LIST_SEL} ${CONVERSATION_SEL} a[href^="/app/"]`;

  function leafLabel(el) {
    if (!el) return "";
    const t = el.textContent?.trim() ?? "";
    return t.length > 80 ? `${t.slice(0, 77)}…` : t;
  }

  function findLeafExact(text) {
    const want = text.trim();
    const nodes = document.querySelectorAll("div, span, p, h1, h2, h3, button");
    return Array.from(nodes).find(
      (el) => el.children.length === 0 && el.textContent.trim() === want,
    );
  }

  function cssPath(el) {
    if (!el || el === document.body) return "body";
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && parts.length < 8) {
      let part = node.tagName.toLowerCase();
      if (node.id) {
        parts.unshift(`${part}#${node.id}`);
        break;
      }
      const cls = [...node.classList].slice(0, 2).join(".");
      if (cls) part += `.${cls}`;
      const parent = node.parentElement;
      if (parent) {
        const same = [...parent.children].filter((c) => c.tagName === node.tagName);
        if (same.length > 1) part += `:nth-child(${same.indexOf(node) + 1})`;
      }
      parts.unshift(part);
      node = parent;
    }
    return parts.join(" > ");
  }

  function styleSnippet(el) {
    if (!el) return {};
    const cs = getComputedStyle(el);
    return {
      display: cs.display,
      fontSize: cs.fontSize,
      fontFamily: cs.fontFamily,
      color: cs.color,
      padding: cs.padding,
      margin: cs.margin,
      gap: cs.gap,
      borderRadius: cs.borderRadius,
      backgroundColor: cs.backgroundColor,
    };
  }

  function snapshot() {
    const section = document.querySelector(CHATS_SECTION_SEL);
    const allTitle = section?.querySelector(".expandable-section-title");
    const headerActions = section?.querySelector(".expandable-section-header-actions");
    const links = document.querySelectorAll(CHAT_LINK_SEL);
    const convList = document.querySelector(CONVERSATIONS_LIST_SEL);
    const conversations = convList
      ? convList.querySelectorAll(CONVERSATION_SEL)
      : document.querySelectorAll(CONVERSATION_SEL);
    const options = document.querySelectorAll('button[data-test-id="actions-menu-button"]');
    const sampleItem = conversations[0];
    const sampleLink = links[0];
    return {
      url: location.href,
      chatsSection: section ? { path: cssPath(section), storagekey: section.getAttribute("storagekey") } : null,
      allTitle: allTitle
        ? { text: leafLabel(allTitle), path: cssPath(allTitle), styles: styleSnippet(allTitle) }
        : null,
      headerActions: headerActions ? cssPath(headerActions) : null,
      conversations: conversations.length,
      chatLinks: links.length,
      actionMenuButtons: options.length,
      sampleChat: sampleLink
        ? {
            href: sampleLink.getAttribute("href"),
            linkPath: cssPath(sampleLink),
            itemPath: cssPath(sampleItem),
            conversationId: sampleItem?.getAttribute("data-conversation-id") ?? null,
          }
        : null,
    };
  }

  function ensurePanel() {
    let panel = document.getElementById("gbmd-debug-panel");
    if (panel) return panel;
    panel = document.createElement("div");
    panel.id = "gbmd-debug-panel";
    panel.innerHTML = `
      <header><strong>GBMD debug</strong> <button type="button" id="gbmd-debug-copy">Copy</button></header>
      <p class="gbmd-debug-hint">Click any element to inspect paths and computed CSS.</p>
      <pre id="gbmd-debug-snapshot"></pre>
      <pre id="gbmd-debug-pick"></pre>
    `;
    document.documentElement.appendChild(panel);

    document.getElementById("gbmd-debug-copy").addEventListener("click", () => {
      const snap = document.getElementById("gbmd-debug-snapshot")?.textContent ?? "";
      const pick = document.getElementById("gbmd-debug-pick")?.textContent ?? "";
      navigator.clipboard?.writeText(`${snap}\n\n--- pick ---\n${pick}`);
    });
    return panel;
  }

  function renderSnapshot() {
    const pre = document.getElementById("gbmd-debug-snapshot");
    if (pre) pre.textContent = JSON.stringify(snapshot(), null, 2);
  }

  let lastPick = null;

  function onPick(ev) {
    const el = ev.target;
    if (!(el instanceof Element)) return;
    if (el.closest("#gbmd-debug-panel, #gbmd-root, .gbmd-modal-backdrop")) return;

    if (lastPick) lastPick.style.outline = "";
    lastPick = el;
    el.style.outline = "2px solid #f59e0b";

    const pick = {
      tag: el.tagName,
      id: el.id || null,
      classes: [...el.classList],
      ariaLabel: el.getAttribute("aria-label"),
      text: leafLabel(el),
      path: cssPath(el),
      styles: styleSnippet(el),
    };
    const pre = document.getElementById("gbmd-debug-pick");
    if (pre) pre.textContent = JSON.stringify(pick, null, 2);
    console.log("[gbmd debug] pick", pick);
  }

  ensurePanel();
  renderSnapshot();
  document.addEventListener("click", onPick, true);

  new MutationObserver(() => renderSnapshot()).observe(document.body, {
    childList: true,
    subtree: true,
  });

  globalThis.GBMD_debugSnapshot = snapshot;
  console.info("[gbmd debug] active — GBMD_debugSnapshot() in console");
})();