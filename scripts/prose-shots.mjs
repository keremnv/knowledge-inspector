// Before/after screenshots for the prose cleanup (docs/prose-cleanup/). Usage:
//   node scripts/prose-shots.mjs <before|after> [origin]
// Reads a running `ki open` of the CTM store; the views are the ones the copy table changes.
import { chromium } from "playwright";
const [phase = "after", origin = "http://127.0.0.1:38612"] = process.argv.slice(2);
const out = (name) => `docs/prose-cleanup/${phase}-${name}.png`;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
await page.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
const tables = page.locator("#source-tables");
const reader = page.locator("#source-reader");
const open = async (name) => {
  await page.goto(`${origin}/source`); await page.waitForTimeout(1500);
  await tables.getByRole("button", { name: new RegExp(`^${name}\\b`) }).first().click(); await page.waitForTimeout(1500);
};
const expandAll = async (scope) => { for (const summary of await scope.locator("summary").all()) { await summary.click().catch(() => {}); } await page.waitForTimeout(300); };
// 1. A view: the table panel and its table info.
await open("link");
await tables.screenshot({ path: out("view-table") });
await tables.getByRole("button", { name: "table info" }).click(); await page.waitForTimeout(1000);
await expandAll(reader); await reader.screenshot({ path: out("view-info") });
// 2. A view's row in the Reader.
await open("link");
await tables.locator('[data-row-position="1"]').click(); await page.waitForTimeout(1000);
await expandAll(reader); await reader.screenshot({ path: out("view-row") });
// 3. A record with references, its details open.
await open("span");
await tables.locator('[data-row-position="1"]').click(); await page.waitForTimeout(1500);
await expandAll(reader); await reader.screenshot({ path: out("record") });
// 4. A followed reference: the canvas's show band, open.
await reader.locator(".source-reach").first().click().catch(() => {}); await page.waitForTimeout(1500);
await page.getByRole("button", { name: "show", exact: true }).click().catch(() => {}); await page.waitForTimeout(500);
await page.screenshot({ path: out("show-band"), clip: { x: 420, y: 560, width: 700, height: 340 } });
await browser.close();
console.log("saved", phase);
