#!/usr/bin/env node
/**
 * Headless-style DOM checks + GUI screenshots for Search Without AI (v0.1.x).
 * Run from repo root (needs DISPLAY and /tmp/node_modules/playwright-core):
 *   DISPLAY=:1 node scripts/run-extension-tests.mjs
 */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const pw = await import("/tmp/node_modules/playwright-core/index.js");
const { chromium } = pw.default;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..");
const EXT = path.join(REPO, "extension");
const ARTIFACTS = "/opt/cursor/artifacts";
const PROFILE = "/tmp/swai-test-profile";

const chromeMock = `
  globalThis.chrome = {
    storage: {
      sync: {
        get: (defaults, cb) => cb({ ...defaults }),
      },
      onChanged: { addListener: () => {} },
    },
  };
`;

function artifact(name) {
  return path.join(ARTIFACTS, name);
}

function startFixtureServer() {
  const fixtureDir = path.join(EXT, "test");
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const rel = (req.url === "/" ? "/fixture-serp.html" : req.url).split("?")[0];
      const file = path.join(fixtureDir, path.basename(rel));
      try {
        const body = readFileSync(file);
        const type = file.endsWith(".html") ? "text/html" : "application/javascript";
        res.writeHead(200, { "Content-Type": type });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end("not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

import { mkdirSync, writeFileSync } from "node:fs";

function seedDeveloperProfileSync(dir) {
  const defaultDir = path.join(dir, "Default");
  mkdirSync(defaultDir, { recursive: true });
  writeFileSync(
    path.join(defaultDir, "Preferences"),
    JSON.stringify({
      extensions: { ui: { developer_mode: true } },
    }),
  );
}

async function injectContentScripts(page) {
  await page.addScriptTag({ path: path.join(EXT, "content/labels.js") });
  await page.addScriptTag({ path: path.join(EXT, "content/gemini-rail.js") });
  await page.evaluate(chromeMock);
  await page.addScriptTag({ path: path.join(EXT, "content/content.js") });
  await page.waitForFunction(
    () => document.documentElement.classList.contains("search-without-ai"),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(400);
}

async function runFixtureTests(page, baseUrl) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`${baseUrl}/fixture-serp.html`, { waitUntil: "load" });
  await page.screenshot({ path: artifact("swai-fixture-01-before.png") });

  await injectContentScripts(page);
  await page.screenshot({ path: artifact("swai-fixture-02-after.png") });

  const state = await page.evaluate(() => {
    const dock = document.getElementById("gemini-dock");
    const overview = document.getElementById("ai-overview");
    const aiTab = document.querySelector('a[href*="udm=50"]');
  const aiTabLi = aiTab?.closest('[role="listitem"]') || aiTab;
    return {
      rootClass: document.documentElement.className,
      dockDisplay: dock ? getComputedStyle(dock).display : null,
      dockHiddenAttr: dock?.getAttribute("data-search-without-ai-hidden"),
      dockMark: dock?.getAttribute("data-search-without-ai-dock"),
      overviewDisplay: overview ? getComputedStyle(overview).display : null,
      aiTabDisplay: aiTabLi ? getComputedStyle(aiTabLi).display : null,
      organicVisible: Boolean(document.querySelector("#rso h3")),
    };
  });

  const failures = [];
  if (!state.rootClass.includes("search-without-ai")) failures.push("missing root class");
  if (state.dockDisplay !== "none") failures.push("gemini dock not hidden");
  if (state.overviewDisplay !== "none") failures.push("AI overview not hidden");
  if (state.aiTabDisplay !== "none") failures.push("AI Mode tab not hidden");
  if (!state.organicVisible) failures.push("organic results missing");

  return { state, failures };
}

async function screenshotPopup(page) {
  await page.goto(`file://${path.join(EXT, "popup/popup.html")}`, {
    waitUntil: "load",
    timeout: 10000,
  });
  await page.screenshot({ path: artifact("swai-popup-ui.png") });
}

async function screenshotExtensions(context) {
  const page = context.pages()[0] || (await context.newPage());
  await page.goto("chrome://extensions", { waitUntil: "domcontentloaded", timeout: 15000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: artifact("swai-chrome-extensions.png") });

  const extId = await page.evaluate(() => {
    const mgr = document.querySelector("extensions-manager");
    if (!mgr?.shadowRoot) return null;
    const itemList = mgr.shadowRoot.querySelector("extensions-item-list");
    if (!itemList?.shadowRoot) return null;
    for (const item of itemList.shadowRoot.querySelectorAll("extensions-item")) {
      const name =
        item.shadowRoot?.querySelector("#name")?.textContent?.trim() || "";
      if (/search without ai/i.test(name)) return item.getAttribute("id");
    }
    return null;
  });

  if (extId) {
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extId}/popup/popup.html`, {
      waitUntil: "load",
      timeout: 10000,
    });
    await popup.screenshot({ path: artifact("swai-popup-extension.png") });
    await popup.close();
  }
  return extId;
}

async function main() {
  mkdirSync(ARTIFACTS, { recursive: true });
  seedDeveloperProfileSync(PROFILE);

  const { server, baseUrl } = await startFixtureServer();
  let exitCode = 0;

  const context = await chromium.launchPersistentContext(PROFILE, {
    channel: "chrome",
    headless: false,
    viewport: { width: 1400, height: 900 },
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      `--disable-extensions-except=${EXT}`,
      `--load-extension=${EXT}`,
    ],
  });

  try {
    const page = context.pages()[0] || (await context.newPage());
    const { state, failures } = await runFixtureTests(page, baseUrl);
    console.log("fixture state:", JSON.stringify(state, null, 2));
    if (failures.length) {
      console.error("FAIL:", failures.join("; "));
      exitCode = 1;
    } else {
      console.log("OK: fixture DOM checks passed");
    }

    await screenshotPopup(page);
    const extId = await screenshotExtensions(context);
    console.log("loaded extension id:", extId ?? "(not listed — load may have failed)");
  } finally {
    server.close();
    await context.close();
  }

  process.exit(exitCode);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});