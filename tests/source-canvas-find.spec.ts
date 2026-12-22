/** Canvas find (DECISIONS 2026-11-29): scoped to placed records and drawn
 * connections in memory, ranking name/table/key ahead of loaded cell values,
 * skipping NULL and BLOB previews, and replacing the hidden canvas list. */
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nameBy } from "./menu";
import { sourceReader as reader, sourceTable as tables } from "./canvas-parity";
import { canvasFindInput, canvasFindList, chooseSourceTable as choose, expectCanvasCounts, openCanvasFind, pickCanvasMark } from "./source-navigation";
import { serveSource } from "./source-serve";
import { FIND_WIDTH } from "../src/design/sizes";

const SQL = `
CREATE TABLE item(id INTEGER PRIMARY KEY, title TEXT, body TEXT, payload BLOB);
CREATE TABLE link(id INTEGER PRIMARY KEY, item_id INTEGER REFERENCES item(id), note TEXT);
INSERT INTO item VALUES
  (1, 'Beta record', 'mentions alpha inside a longer body column that should rank below a name match', NULL),
  (2, 'Alpha prime', NULL, zeroblob(16));
INSERT INTO link VALUES (10, 1, 'links to beta');
`;

let dir = "", db = "";
test.beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "ki-canvas-find-"));
  db = join(dir, "canvas-find.sqlite");
  execFileSync("python3", ["-c", "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.executescript(sys.argv[2]); c.close()", db, SQL]);
});
test.afterAll(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

test("ranks name/table/key ahead of loaded cells, skips NULL and BLOB previews, and distinguishes connections", async ({ page }) => {
  await serveSource(db, async ({ origin, requests }) => {
    await page.goto(`${origin}/source`);
    await expect(canvasFindInput(page)).toHaveCount(0);

    await choose(page, "item");
    await nameBy(tables(page), "title");
    await tables(page).locator('[data-row-position="1"]').click();
    await tables(page).locator('[data-row-position="2"]').click();
    await choose(page, "link");
    await tables(page).locator('[data-row-position="1"]').click();
    await reader(page).locator(".source-cells").getByRole("button", { name: "go to item referenced by item_id", exact: true }).click();
    await expectCanvasCounts(page, 3, 1);

    const finder = canvasFindInput(page);
    await finder.focus();
    const list = canvasFindList(page);
    await expect(list).toBeVisible();
    await expect(list.locator(".nodefind__group")).toHaveText(["records", "connections"]);

    // "alpha" matches record 2 by display name (tier 1) and record 1 by body cell (tier 2).
    await finder.fill("alpha");
    await expect(list.locator("[data-field-record] .nodefind__label")).toHaveText(["Alpha prime", "Beta record"]);
    await expect(list.locator("[data-field-record]").nth(0).locator(".nodefind__anchor")).toHaveText("item 2");
    await expect(list.locator("[data-field-record]").nth(1).locator(".nodefind__anchor")).toContainText("body · mentions alpha");

    // NULL and BLOB previews are never matched as literal text.
    await finder.fill("null");
    await expect(list).toContainText("no matches");
    await finder.fill("blob");
    await expect(list).toContainText("no matches");
    await finder.fill("preview");
    await expect(list).toContainText("no matches");

    // Picking a hidden connection unhides connections (and endpoint tables) in show.
    await finder.fill("");
    await finder.press("Escape");
    await page.getByRole("button", { name: "show", exact: true }).click();
    await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "connections", exact: true }).click();
    await page.getByRole("button", { name: "show", exact: true }).click();

    await openCanvasFind(page);
    const hiddenConn = list.locator("[data-field-reference]").first();
    await expect(hiddenConn).toHaveAttribute("data-hidden-on-canvas", "true");
    await expect(hiddenConn.locator(".nodefind__anchor")).toContainText("item_id · hidden");
    await pickCanvasMark(page, (l) => l.locator("[data-field-reference]").first());
    await expect(reader(page).locator("h2")).toContainText("reference");
    await expect(reader(page).locator("h2")).toBeFocused();
    await page.getByRole("button", { name: "show", exact: true }).click();
    await expect(page.getByRole("group", { name: "Show" }).getByRole("button", { name: "connections", exact: true })).toHaveAttribute("aria-pressed", "true");

    // Escape in a Reader opened from canvas find returns focus to canvas find.
    await page.getByRole("button", { name: "show", exact: true }).click();
    await pickCanvasMark(page, (l) => l.locator("[data-field-record]").filter({ hasText: "Alpha prime" }).first());
    await expect(reader(page).locator("h2")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(finder).toBeFocused();

    expect(requests.filter((u) => u.pathname.endsWith("/find"))).toHaveLength(0);
  });
});

test("find is as wide as its word at rest, spaced like its neighbours, and opens to one width", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    await page.goto(`${origin}/source`);
    await choose(page, "item");
    await tables(page).locator('[data-row-position="1"]').click();
    const finder = canvasFindInput(page);
    await expect(finder).toBeVisible();
    const cells = () => page.locator(".instrument .instrument__group").evaluateAll((groups) => groups
      .filter((group) => group.getClientRects().length && !group.closest(".world-filter__menu"))
      .map((group) => { const box = group.getBoundingClientRect(); return { left: box.left, right: box.right, width: box.width }; })
      .sort((a, b) => a.left - b.left));
    const gaps = (all: { left: number; right: number }[]) => all.slice(1).map((cell, i) => Math.round(cell.left - all[i].right));
    await page.mouse.move(5, 5);
    const rest = await cells();
    expect(rest.length).toBe(3);
    expect(new Set(gaps(rest)).size).toBe(1);
    expect(rest[0].width).toBeLessThan(70);

    await finder.focus();
    await expect.poll(async () => (await cells())[0].width).toBe(FIND_WIDTH + 2);
    await finder.fill("a name much longer than the field has room to show at once");
    expect((await cells())[0].width).toBe(FIND_WIDTH + 2);
    expect(gaps(await cells())).toEqual(gaps(rest));
    // Left with words in it, it shows them, and grows no further than in use.
    await finder.blur();
    expect((await cells())[0].width).toBeLessThanOrEqual(FIND_WIDTH + 2);
  });
});
