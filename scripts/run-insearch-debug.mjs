#!/usr/bin/env node
/**
 * Insearch Chat debug run (fixtures + optional live Google).
 *   node scripts/run-insearch-debug.mjs
 */
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pw = await import("/tmp/node_modules/playwright-core/index.js");
const { chromium } = pw.default;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..");
const GE = path.join(REPO, "gemini-enhancer");
const ARTIFACTS = "/opt/cursor/artifacts";

const SCRIPT_ORDER = [
  "content/frame-guard.js",
  "content/insearch-core.js",
  "content/overview-detect.js",
  "content/ask-panel-right.js",
  "content/gemini-dock.js",
  "content/ai-mode-panel.js",
  "content/serp-strip.js",
  "content/insearch-layout.js",
  "content/ai-overview-bridge.js",
  "content/link-bridge.js",
];

const chromeMock = `
  const noop = () => {};
  globalThis.chrome = {
    storage: {
      sync: {
        get: (defaults, cb) =>
          cb({
            ...defaults,
            enabled: true,
            splitAiMode: true,
            splitStrategy: "navigate",
            searchSharePercent: 60,
            panelWidth: 520,
            bridgeLinks: true,
          }),
        set: noop,
      },
      onChanged: { addListener: noop },
    },
  };
`;

async function injectScripts(page) {
  await page.addStyleTag({ path: path.join(GE, "content/insearch-layout.css") });
  await page.addScriptTag({ content: chromeMock });
  for (const file of SCRIPT_ORDER) {
    await page.addScriptTag({ path: path.join(GE, file) });
  }
  await page.waitForTimeout(500);
}

function startFixtureServer() {
  const fixtureDir = path.join(GE, "test");
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const rel = (req.url === "/" ? "/fixture-nav-split.html" : req.url).split("?")[0];
      const file = path.join(fixtureDir, path.basename(rel));
      try {
        const body = readFileSync(file);
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end("not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

async function runFixture(page, baseUrl, name, pathname, extraQuery = "") {
  const q = extraQuery
    ? `insearch_debug=1&${extraQuery}`
    : "insearch_debug=1";
  await page.goto(`${baseUrl}/${pathname}?${q}`, {
    waitUntil: "load",
  });
  await injectScripts(page);
  await page.waitForFunction(() => typeof globalThis.INSEARCH_debugSnapshot === "function", null, {
    timeout: 8000,
  });
  const snapshot = await page.evaluate(() => globalThis.INSEARCH_debugSnapshot());
  await page.screenshot({
    path: path.join(ARTIFACTS, `insearch-debug-${name}.png`),
    fullPage: true,
  });
  return snapshot;
}

async function main() {
  mkdirSync(ARTIFACTS, { recursive: true });
  const report = {
    version: JSON.parse(readFileSync(path.join(GE, "manifest.json"), "utf8")).version,
    navSplitFixture: null,
    serpOverviewFixture: null,
    navigateIntercept: null,
    liveGoogle: null,
    failures: [],
    ok: false,
  };

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.newContext();
  await context.addInitScript(() => {
    Location.prototype.assign = function assignMock(url) {
      globalThis.__insearch_mock_assign = String(url);
    };
    Location.prototype.replace = function replaceMock(url) {
      globalThis.__insearch_mock_replace = String(url);
    };
  });
  const { server, baseUrl } = await startFixtureServer();

  try {
    const page = await context.newPage({ viewport: { width: 1400, height: 900 } });

    report.navSplitFixture = await runFixture(
      page,
      baseUrl,
      "nav-split",
      "fixture-nav-split.html",
      "q=test+query&udm=50&insearch_split=1",
    );
    if (!report.navSplitFixture.navSplit) {
      report.failures.push("nav-split: expected navSplit=true on udm=50&insearch_split");
    }
    if (!report.navSplitFixture.htmlClass?.includes("insearch-chat-nav-split")) {
      report.failures.push("nav-split: missing insearch-chat-nav-split class");
    }
    const serpHost = await page.evaluate(() => {
      const h = document.getElementById("insearch-serp-frame-host");
      const f = document.getElementById("insearch-serp-frame");
      return {
        host: Boolean(h),
        frameSrc: f?.getAttribute("src") || f?.src || null,
        hostWidth: h?.getBoundingClientRect().width,
      };
    });
    report.navSplitFixture.serpPanel = serpHost;
    const askPanel = await page.evaluate(() => {
      const bar = document.querySelector("#bottom-ask, [data-insearch-ask-right='composer']");
      const input = document.querySelector('input[placeholder*="Ask" i], textarea[placeholder*="Ask" i]');
      const r = bar?.getBoundingClientRect();
      const ir = input?.getBoundingClientRect();
      const vw = window.innerWidth;
      const expectLeft = vw * 0.6;
      return {
        pinned: bar?.getAttribute?.("data-insearch-ask-right") === "composer",
        barLeft: r ? Math.round(r.left) : null,
        barCenter: r ? Math.round(r.left + r.width / 2) : null,
        inputLeft: ir ? Math.round(ir.left) : null,
        expectLeft: Math.round(expectLeft),
      };
    });
    report.navSplitFixture.askPanel = askPanel;
    if (askPanel.barLeft != null && askPanel.barLeft < askPanel.expectLeft - 32) {
      report.failures.push(
        `nav-split: Ask composer left ${askPanel.barLeft} not in right column (>= ~${askPanel.expectLeft})`,
      );
    }
    if (askPanel.barCenter != null && askPanel.barCenter < askPanel.expectLeft + 80) {
      report.failures.push(
        `nav-split: Ask composer center ${askPanel.barCenter} still too far left`,
      );
    }
    const bleed = await page.evaluate(() => {
      const bar = document.querySelector("#bottom-ask, [data-insearch-ask-right='composer']");
      const r = bar?.getBoundingClientRect();
      const vw = window.innerWidth;
      return r ? { right: Math.round(r.right), vw, ok: r.right <= vw + 2 } : { ok: true };
    });
    report.navSplitFixture.askBleed = bleed;
    if (bleed.ok === false) {
      report.failures.push(`nav-split: Ask composer bleeds off page (right=${bleed.right} vw=${bleed.vw})`);
    }

    if (!serpHost.host) {
      report.failures.push("nav-split: missing #insearch-serp-frame-host");
    }
    if (!serpHost.frameSrc || !String(serpHost.frameSrc).includes("q=")) {
      report.failures.push("nav-split: SERP iframe has no search URL");
    }
  const vw = await page.viewportSize();
    const expectW = vw ? Math.round(vw.width * 0.6) : 0; // 60vw
    if (expectW && Math.abs((serpHost.hostWidth || 0) - expectW) > 80) {
      report.failures.push(
        `nav-split: SERP host width ${serpHost.hostWidth} not near 60% (~${expectW})`,
      );
    }

    await page.goto(
      `${baseUrl}/fixture-serp-overview.html?q=test+query&insearch_debug=1`,
      { waitUntil: "load" },
    );
    await injectScripts(page);
    const strip = await page.evaluate(() =>
      globalThis.INSEARCH_stripAiFromSearchDom?.(document),
    );
    report.serpStrip = strip;
    if (!strip?.overviews) {
      report.failures.push("serp-strip: did not remove AI Overview from fixture");
    }
    if (!strip?.aiModeLinks) {
      report.failures.push("serp-strip: did not remove AI Mode tab from fixture");
    }

    report.serpOverviewFixture = await runFixture(
      page,
      baseUrl,
      "serp-overview",
      "fixture-serp-overview.html",
      "q=test+query",
    );

    report.aiModeTabIntercept = await page.evaluate(() => {
      const tab = document.querySelector('#appbar a[href*="udm=50"]');
      return {
        tabFound: Boolean(tab),
        navControl: Boolean(globalThis.INSEARCH_isAiModeNavControl?.(tab)),
      };
    });

    report.navigateIntercept = await page.evaluate(() => {
      globalThis.__insearch_mock_assign = null;
      const ok = globalThis.INSEARCH_openAiModePanel?.("test query");
      return {
        invoked: Boolean(ok),
        lastAssign: globalThis.__insearch_mock_assign,
        openState: globalThis.__INSEARCH_aiPanelOpen ?? null,
      };
    });
    const navUrl = report.navigateIntercept.lastAssign || report.navigateIntercept.openState?.url;
    if (!navUrl || !String(navUrl).includes("udm=50")) {
      report.failures.push("serp-overview: INSEARCH_openAiModePanel did not build udm=50 URL");
    } else if (!String(navUrl).includes("insearch_split=1")) {
      report.failures.push("serp-overview: navigate URL missing insearch_split=1");
    }
    if (!report.aiModeTabIntercept?.tabFound) {
      report.failures.push("serp-overview: fixture missing AI Mode tab");
    } else if (!report.aiModeTabIntercept?.navControl) {
      report.failures.push("serp-overview: AI Mode tab not detected as nav control");
    }
  } finally {
    server.close();
  }

  const live = await context.newPage({ viewport: { width: 1400, height: 900 } });
  try {
    await live.goto("https://www.google.com/search?q=insearch+debug&insearch_debug=1", {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    report.liveGoogle = {
      url: live.url(),
      sorry: live.url().includes("/sorry"),
      hasConsent: (await live.content()).includes("consent"),
    };
    if (!report.liveGoogle.sorry) {
      await live.screenshot({
        path: path.join(ARTIFACTS, "insearch-debug-live-google.png"),
      });
      report.liveGoogle.title = await live.title();
    }
  } catch (err) {
    report.liveGoogle = { error: String(err) };
  }

  await browser.close();

  report.ok = report.failures.length === 0;

  writeFileSync(path.join(ARTIFACTS, "insearch-debug-report.json"), JSON.stringify(report, null, 2));

  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});