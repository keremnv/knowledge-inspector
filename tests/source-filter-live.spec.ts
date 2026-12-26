/** Column filtering (decision of 2026-11-28, docs/DECISIONS.md): chips under the
 * search box are the sentence that defines the set; all conditions hold; values
 * are compared only with values of their own kind, and what is not compared is
 * said on the chip. A fixture with mixed storage classes, written by Python's
 * sqlite3, through the actual SourceHTTPServer. */
import { test, expect, type Page } from "@playwright/test";
import { choose, columnMenu } from "./menu";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serveSource } from "./source-serve";
import { sourceTable as tables } from "./canvas-parity";
import { pressShown } from "./source-navigation";

const SCHEMA = `
CREATE TABLE finding(ref TEXT PRIMARY KEY, outcome, position, note);
INSERT INTO finding VALUES ('F1','met',0,'cites s6'), ('F2','met',1,NULL), ('F3','not_met',2,''),
  ('F4',NULL,'3','x'), ('F5','MET',4.5,'cites s0'), ('F6','not_met',x'01',NULL);
`;
let dir = "", db = "";
test.beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "ki-filter-"));
  db = join(dir, "filter.sqlite");
  execFileSync("python3", ["-c", "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.executescript(sys.argv[2]); c.close()", db, SCHEMA]);
});
test.afterAll(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

const refs = (p: Page) => tables(p).locator("tbody tr td:nth-child(2)");
const chips = (p: Page) => tables(p).locator(".source-chip[data-condition]");
const status = (p: Page) => tables(p).locator(".source-pager [role=status]");
async function open(page: Page, origin: string) {
  await page.goto(`${origin}/source`);
  await tables(page).getByRole("button", { name: /^finding\b/ }).first().click();
  await expect(refs(page)).toHaveCount(6);
}
async function add(page: Page, column: string, op: string, ...values: string[]) {
  await tables(page).getByRole("button", { name: "+ filter", exact: true }).click();
  const editor = tables(page).getByRole("group", { name: "new condition" });
  await choose(editor, "column", column);
  await choose(editor, "operator", op);
  if (op === "any_of") {
    for (const value of values) { await editor.getByRole("textbox", { name: "add a value" }).fill(value); await pressShown(editor.getByRole("textbox", { name: "add a value" }), "Enter"); }
    await pressShown(editor.getByRole("textbox", { name: "add a value" }), "Enter");
  } else if (values.length) {
    await editor.getByRole("textbox", { name: "value" }).fill(values[0]);
    await pressShown(editor.getByRole("textbox", { name: "value" }), "Enter");
  } else await editor.getByRole("button", { name: "add", exact: true }).click();
  await expect(editor).toHaveCount(0);
}

test("a condition is a chip; all chips and the search text must hold; the footer says how many match", async ({ page }) => {
  await serveSource(db, async ({ origin, requests }) => {
    await open(page, origin);
    await add(page, "outcome", "is", "met");
    await expect(chips(page)).toHaveText(["outcome is met×"]);
    // Ignoring case, as the search box does: MET is met.
    await expect(refs(page)).toHaveText(["F1", "F2", "F5"]);
    await expect(status(page)).toHaveText("1–3 of 3");
    const sent = requests.filter((u) => u.pathname.endsWith("/search") && u.searchParams.get("mode") === "filter").at(-1)!;
    expect(JSON.parse(sent.searchParams.get("conditions")!)).toEqual([{ column: "outcome", op: "is", values: ["met"] }]);
    await add(page, "position", "gt", "0");
    await expect(refs(page)).toHaveText(["F2", "F5"]);
    // The search box is one more condition.
    await tables(page).locator(".source-find input[type=search]").fill("s0");
    await expect(refs(page)).toHaveText(["F5"]);
    // Its clear empties the text and keeps the chips.
    await tables(page).locator(".source-find").getByRole("button", { name: "clear", exact: true }).click();
    await expect(refs(page)).toHaveText(["F2", "F5"]);
    await expect(chips(page)).toHaveCount(2);
    // A chip's × removes it; clear all removes every one, back to the whole table.
    await tables(page).getByRole("button", { name: "remove position > 0", exact: true }).click();
    await expect(refs(page)).toHaveText(["F1", "F2", "F5"]);
    await add(page, "note", "empty");
    await expect(refs(page)).toHaveText(["F2"]);
    await tables(page).getByRole("button", { name: "clear all", exact: true }).click();
    await expect(chips(page)).toHaveCount(0);
    await expect(refs(page)).toHaveCount(6);
  });
});

test("values are compared only with their own kind, and the chip says what was not compared; is not keeps empty cells", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    await open(page, origin);
    await add(page, "position", "gt", "1");
    await expect(refs(page)).toHaveText(["F3", "F5"]);
    // F4 stores '3' as text and F6 a BLOB: said on the chip, not silently dropped.
    await expect(chips(page)).toHaveText(["position > 1 · 2 not compared×"]);
    await tables(page).getByRole("button", { name: "remove position > 1", exact: true }).click();
    await add(page, "outcome", "is_not", "met");
    await expect(chips(page)).toHaveText(["outcome is not met, or empty×"]);
    await expect(refs(page)).toHaveText(["F3", "F4", "F6"]);
  });
});

test("a chip edits in place; is any of takes values one Enter at a time; Escape cancels a new condition and stays in the panel", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    await open(page, origin);
    await add(page, "outcome", "any_of", "met", "not_met");
    await expect(chips(page)).toHaveText(["outcome is any of met, not_met×"]);
    await expect(refs(page)).toHaveText(["F1", "F2", "F3", "F5", "F6"]);
    await chips(page).first().locator(".ui-chip__words").click();
    const editor = tables(page).getByRole("group", { name: "edit condition" });
    await choose(editor, "operator", "empty");
    await editor.getByRole("button", { name: "apply", exact: true }).click();
    await expect(chips(page)).toHaveText(["outcome is empty×"]);
    await expect(refs(page)).toHaveText(["F4"]);
    // Escape in a new condition cancels it; the tables panel stays open.
    await tables(page).getByRole("button", { name: "+ filter", exact: true }).click();
    await pressShown(tables(page).getByRole("group", { name: "new condition" }).getByRole("button", { name: /^column: / }), "Escape");
    await expect(tables(page).getByRole("group", { name: "new condition" })).toHaveCount(0);
    await expect(tables(page).getByRole("button", { name: "+ filter", exact: true })).toBeFocused();
    await expect(page.locator('[data-overlay="source-tables"]')).toHaveClass(/is-open/);
    await expect(chips(page)).toHaveCount(1);
  });
});

test("chips refine the set in place: Back after the table list returns with them", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    await open(page, origin);
    await add(page, "outcome", "is", "not_met");
    await expect(refs(page)).toHaveText(["F3", "F6"]);
    await tables(page).getByRole("button", { name: "tables", exact: true }).click();
    await tables(page).getByRole("button", { name: "Back", exact: true }).click();
    await expect(chips(page)).toHaveText(["outcome is not_met×"]);
    await expect(refs(page)).toHaveText(["F3", "F6"]);
  });
});

test("a new condition opens above the chips; + filter pressed again keeps it; clicking away cancels it and leaves focus there", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    await open(page, origin);
    await add(page, "outcome", "is", "met");
    const plus = tables(page).getByRole("button", { name: "+ filter", exact: true });
    await plus.click();
    const editor = tables(page).getByRole("group", { name: "new condition" });
    await expect(editor).toBeVisible();
    // Under the search row, beside the button that opened it, and above the chips.
    expect((await editor.boundingBox())!.y).toBeLessThan((await chips(page).first().boundingBox())!.y);
    await plus.click();
    await expect(editor).toBeVisible();
    await expect(editor.getByRole("button", { name: /^column: / })).toBeFocused();
    // Leaving an unfinished condition cancels it; focus stays where the click went.
    const search = tables(page).getByRole("searchbox", { name: "search finding" });
    await search.click();
    await expect(editor).toHaveCount(0);
    await expect(search).toBeFocused();
    await expect(chips(page)).toHaveText(["outcome is met×"]);
  });
});

test("a column's menu filters by it, hides it, and the hidden-columns cell shows it again", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    await open(page, origin);
    const headers = () => tables(page).locator("thead th[data-column]");
    // "filter by …" opens a new condition on that column, ready for its value.
    await columnMenu(tables(page), "outcome", "filter by outcome…");
    const editor = tables(page).getByRole("group", { name: "new condition" });
    await expect(editor.getByRole("button", { name: /^column: / })).toHaveAttribute("data-value", "outcome");
    await expect(editor.getByRole("textbox", { name: "value" })).toBeFocused();
    await editor.getByRole("textbox", { name: "value" }).fill("met");
    await pressShown(editor.getByRole("textbox", { name: "value" }), "Enter");
    await expect(chips(page)).toHaveText(["outcome is met×"]);
    // Hiding takes the column out of the rows; the cell that brings it back takes focus.
    await columnMenu(tables(page), "note", "hide column");
    await expect(headers()).toHaveText(["ref▾", "outcome▾", "position▾"]);
    const hiddenCell = tables(page).locator("[data-hidden-columns]");
    await expect(hiddenCell).toHaveText("1 hidden▾");
    await expect(hiddenCell).toBeFocused();
    await expect(tables(page).locator("tbody tr").first().locator("td")).toHaveCount(5);
    // Not a step: it stays hidden after the table list and Back.
    await tables(page).getByRole("button", { name: "tables", exact: true }).click();
    await tables(page).getByRole("button", { name: "Back", exact: true }).click();
    await expect(hiddenCell).toHaveText("1 hidden▾");
    await hiddenCell.click();
    await page.getByRole("menu", { name: "hidden columns" }).getByRole("menuitem", { name: "show note" }).click();
    await expect(headers()).toHaveText(["ref▾", "outcome▾", "position▾", "note▾"]);
    await expect(tables(page).locator('thead th[data-column="note"] .source-column')).toBeFocused();
    await expect(hiddenCell).toHaveCount(0);
  });
});
