#!/usr/bin/env node
/**
 * Insearch Chat debug run (fixture + optional live Google).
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

const chromeMock = `
  globalThis.chrome = {
    storage: {
      sync: {
        get: (defaults, cb) => cb({ ...defaults, bridgeLinks: true }),
      },
      onChanged: { addListener: () => {} },
    },
  };
`;

async function injectScripts(page) {
  await page.addStyleTag({ path: path.join(GE, "content/insearch-layout.css") });
  await page.addScriptTag({ content: chromeMock });
  for (const file of [
    "content/gemini-dock.js",
    "content/ai-mode-panel.js",
    "content/insearch-layout.js",
    "content/link-bridge.js",
  ]) {
    await page.addScriptTag({ path: path.join(GE, file) });
  }
  await page.waitForTimeout(600);
}

function startFixtureServer() {
  const fixtureDir = path.join(GE, "test");
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const rel = (req.url === "/" ? "/fixture-insearch.html" : req.url).split("?")[0];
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

async function main() {
  mkdirSync(ARTIFACTS, { recursive: true });
  const report = { fixture: null, liveGoogle: null };

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const { server, baseUrl } = await startFixtureServer();

  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    await page.goto(`${baseUrl}/fixture-insearch.html?insearch_debug=1`, {
      waitUntil: "load",
    });
    await injectScripts(page);
    await page.waitForFunction(() => globalThis.INSEARCH_debugSnapshot, null, {
      timeout: 5000,
    });
    report.fixture = await page.evaluate(() => globalThis.INSEARCH_debugSnapshot());
    await page.screenshot({
      path: path.join(ARTIFACTS, "insearch-debug-fixture.png"),
      fullPage: true,
    });

    await page.click('#gemini-dock a[href*="tbm=isch"]');
    await page.waitForTimeout(300);
    report.fixtureAfterImageClick = {
      snapshot: await page.evaluate(() => globalThis.INSEARCH_debugSnapshot?.()),
      bridgeHits: await page.evaluate(() => globalThis.__INSEARCH_bridgeHits ?? 0),
      lastBridge: await page.evaluate(() => globalThis.__INSEARCH_lastBridge ?? null),
    };
  } finally {
    server.close();
  }

  const live = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  try {
    await live.goto(
      "https://www.google.com/search?q=debug+test&insearch_debug=1",
      { waitUntil: "domcontentloaded", timeout: 25000 },
    );
    report.liveGoogle = {
      url: live.url(),
      sorry: live.url().includes("/sorry"),
    };
    if (!report.liveGoogle.sorry) {
      await live.screenshot({
        path: path.join(ARTIFACTS, "insearch-debug-live-google.png"),
      });
    }
  } catch (err) {
    report.liveGoogle = { error: String(err) };
  }

  await browser.close();

  const failures = [];
  if (!report.fixture?.dockRect || report.fixture.dockRect.right < 1300) {
    failures.push("fixture: dock not pinned to right");
  }
  if (!report.fixture?.htmlClass?.includes("insearch-chat-split")) {
    failures.push("fixture: missing split layout class");
  }

  report.ok = failures.length === 0;
  report.failures = failures;

  writeFileSync(
    path.join(ARTIFACTS, "insearch-debug-report.json"),
    JSON.stringify(report, null, 2),
  );

  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});