/** What a failure says, whether anything changed, and what safely recovers.
 *
 * Controlled HTTP boundary cases (mocks, not SQLite evidence): a busy or
 * unreachable service, a server error, a query over its budget, a lost
 * context, global find's failures and partial coverage, a failed placement
 * on the way to a referenced record, and a canvas restore that could not read
 * everything. Each asserts the plain sentence, the recovery offered (or its
 * absence), that the code stays available, and that the canvas is unchanged
 * unless the person acted. */
import { test, expect } from "@playwright/test";
import { openSourceReferences } from "./canvas-parity";
import { canvasFindInput, expectCanvasCounts, pressShown } from "./source-navigation";
import { context, parent, mock, open, reader, refuse, tables } from "./source-error-fixtures";

test("a service that stops answering mid-session says so, changes nothing, and can be tried again from the keyboard", async ({ page }) => {
  let down = false;
  await mock(page, (route, url) => down && url.pathname.endsWith("/rows") ? route.abort("connectionrefused").then(() => true) : false);
  await open(page);
  await tables(page).locator('[data-row-position="1"]').click();
  await reader(page).getByRole("button", { name: "show on canvas", exact: true }).click();
  await expectCanvasCounts(page, 1);
  down = true;
  await tables(page).locator("[data-catalogue]").click();
  await page.getByRole("button", { name: "Parent table", exact: true }).click();
  const problem = tables(page).getByRole("alert");
  await expect(problem).toContainText("service not answering");
  await expect(problem).toContainText("nothing changed");
  await expect(problem).toContainText("source_disconnected");
  await expectCanvasCounts(page, 1);
  // The recovery is the next stop for the keyboard after the table's own controls.
  down = false;
  const retry = tables(page).getByRole("button", { name: "try again", exact: true });
  for (let i = 0; i < 30 && !(await retry.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(retry).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tables(page).locator('[data-row-position="1"]')).toBeVisible();
  await expect(tables(page).getByRole("alert")).toHaveCount(0);
});

test("a server error offers try again; nothing is claimed about the capture", async ({ page }) => {
  let fail = true;
  await mock(page, (route, url) => fail && url.pathname.endsWith("/rows") ? refuse(500, "source_server_failure")(route) : false);
  await open(page);
  await expect(tables(page).getByRole("alert")).toContainText("service error");
  await expect(page.getByRole("heading", { name: "reads stopped" })).toHaveCount(0);
  fail = false;
  await tables(page).getByRole("button", { name: "try again", exact: true }).click();
  await expect(tables(page).locator('[data-row-position="1"]')).toBeVisible();
});

test("a filter over its query budget says how to narrow it, offers no blind retry, and claims no absence", async ({ page }) => {
  await mock(page, (route, url) => url.pathname.endsWith("/search") ? refuse(422, "source_query_budget_exceeded")(route) : false);
  await open(page);
  await tables(page).getByRole("searchbox", { name: "search Child", exact: true }).fill("x");
  await pressShown(tables(page).getByRole("searchbox", { name: "search Child", exact: true }), "Enter");
  const problem = tables(page).getByRole("alert");
  await expect(problem).toContainText("query limit reached");
  await expect(problem).toContainText("add a condition to narrow it");
  await expect(problem).toContainText("source_query_budget_exceeded");
  await expect(tables(page)).toContainText("search incomplete");
  await expect(tables(page).getByRole("button", { name: "try again", exact: true })).toHaveCount(0);
});

test("a lost context stops every read, clears the canvas, and says what to do by hand", async ({ page }) => {
  let lost = false;
  const requests = await mock(page, (route, url) => lost && url.pathname.endsWith("/rows") ? route.fulfill({ json: { context: { ...context, generation: "gen1_other" }, data: {} } }).then(() => true) : false);
  await open(page);
  await tables(page).locator('[data-row-position="1"]').click();
  await reader(page).getByRole("button", { name: "show on canvas", exact: true }).click();
  const bootstraps = requests.filter((url) => url.pathname.endsWith("/session")).length;
  lost = true;
  await tables(page).locator("[data-catalogue]").click();
  await page.getByRole("button", { name: "Parent table", exact: true }).click();
  const stopped = page.locator(".source-fatal");
  await expect(stopped.getByRole("heading", { name: "reads stopped" })).toBeVisible();
  await expect(stopped).toContainText("source_context_mismatch");
  await expect(stopped).toContainText("reload this page");
  await expect(stopped).toContainText("Nothing was read from another capture");
  await expect(stopped.getByRole("button", { name: "try again", exact: true })).toHaveCount(0);
  await expect(canvasFindInput(page)).toHaveCount(0);
  // Nothing reconnects by itself: no new session is asked for.
  expect(requests.filter((url) => url.pathname.endsWith("/session"))).toHaveLength(bootstraps);
});

test("an unreachable service at start offers try again, which starts the workspace", async ({ page }) => {
  let down = true;
  await mock(page, (route, url) => down && url.pathname.endsWith("/session") ? route.abort("connectionrefused").then(() => true) : false);
  await page.goto("/source");
  await expect(page.getByRole("alert")).toContainText("service not answering");
  down = false;
  await page.getByRole("button", { name: "try again", exact: true }).click();
  await expect(page.getByRole("button", { name: "Child table", exact: true })).toBeVisible();
});

test("a reference followed from its value that cannot be placed says so where it was followed, and can be tried again", async ({ page }) => {
  let busy = true;
  await mock(page, (route, url) => busy && url.pathname.endsWith("/record") && url.searchParams.get("id") === parent.record_id
    ? refuse(429, "source_reader_busy")(route) : false);
  await open(page, "Child", "");
  await tables(page).locator('[data-row-position="1"]').click();
  await expectCanvasCounts(page, 1);
  await reader(page).getByRole("button", { name: "go to Parent referenced by parent_id" }).click();
  const problem = reader(page).locator("[data-placement-problem]");
  await expect(problem.locator(".source-problem__label")).toHaveText("service busy");
  await expect(problem).toContainText("nothing changed");
  await expectCanvasCounts(page, 1);
  await expect(reader(page).locator("h2")).toHaveAccessibleName(/^Child/);
  busy = false;
  await pressShown(problem.getByRole("button", { name: "try again", exact: true }), "Enter");
  await expectCanvasCounts(page, 2, 1);
  await expect(reader(page).locator("h2")).toHaveAccessibleName(/^Parent/);
});

test("a canvas restore that could not read every record changes nothing, keeps what was remembered, and can be tried again", async ({ page }) => {
  let refuseParent = false;
  await mock(page, (route, url) => refuseParent && url.pathname.endsWith("/record") && url.searchParams.get("id") === parent.record_id
    ? refuse(429, "source_reader_busy")(route) : false);
  await open(page);
  await tables(page).locator('[data-row-position="1"]').click();
  await reader(page).getByRole("button", { name: "show on canvas", exact: true }).click();
  await openSourceReferences(page); await reader(page).getByRole("button", { name: "inspect FK 0 reference", exact: true }).click();
  await reader(page).getByRole("button", { name: "show connection", exact: true }).click();
  await expectCanvasCounts(page, 2, 1);
  await page.waitForTimeout(600);
  const remembered = () => page.evaluate(() => {
    const key = Object.keys(sessionStorage).find((k) => k.startsWith("ki.source.field:"));
    return key ? JSON.parse(sessionStorage.getItem(key)!).records.length : 0;
  });
  expect(await remembered()).toBe(2);
  refuseParent = true;
  await page.reload();
  const note = page.locator(".source-restore");
  await expect(note).toContainText("restore pending");
  await expect(note).toContainText("busy");
  await expect(note).not.toContainText("not found");
  await expectCanvasCounts(page, 0);
  await page.waitForTimeout(600);
  expect(await remembered()).toBe(2);
  refuseParent = false;
  await note.getByRole("button", { name: "try again", exact: true }).click();
  await expectCanvasCounts(page, 2, 1);
  await expect(page.locator(".source-restore")).toHaveCount(0);
});

test("a read that fails while its panel is closed is there, with its recovery, when the panel opens", async ({ page }) => {
  let hold: ((value: void) => void) | null = null;
  const held = new Promise<void>((resolve) => { hold = resolve; });
  let refuseOnce = true;
  await mock(page, async (route, url) => {
    if (!refuseOnce || !url.pathname.endsWith("/record")) return false;
    refuseOnce = false; await held;
    return refuse(429, "source_reader_busy")(route);
  });
  await open(page);
  await tables(page).locator('[data-row-position="1"]').click();
  await reader(page).getByRole("button", { name: "close", exact: true }).first().click();
  await expect(page.locator('[data-overlay="source-reader"]')).not.toHaveClass(/is-open/);
  hold!();
  await page.waitForTimeout(500);
  await page.locator('[data-overlay="source-reader"] .ov__handle').click();
  await expect(reader(page).getByRole("alert").locator(".source-problem__label")).toHaveText("service busy");
  await reader(page).getByRole("button", { name: "try again", exact: true }).click();
  await expect(reader(page).getByRole("button", { name: "show on canvas", exact: true })).toBeVisible();
});

test("a session description this page cannot read is said, with no retry that could not help", async ({ page }) => {
  await mock(page, (route, url) => url.pathname.endsWith("/session") ? route.fulfill({ json: { ...context, projection_version: "sqlite_source_v9" } }).then(() => true) : false);
  await page.goto("/source");
  await expect(page.getByRole("alert")).toContainText("service not readable");
  await expect(page.getByRole("alert")).toContainText("source_invalid_context");
  await expect(page.getByRole("button", { name: "try again", exact: true })).toHaveCount(0);
});
