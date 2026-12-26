/** Ossie files opened with no database (`ki open FILES`): whichever there are,
 * drawn as they are written, with what is missing said and nothing counted. */
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serveSource } from "./source-serve";

const FLIGHTS = "examples/ossie/flights";
const catalogue = (page: Page) => page.locator("#source-tables");
const reader = (page: Page) => page.locator("#source-reader");
const part = (page: Page, name: string) => reader(page).getByRole("region", { name, exact: true });
const row = (page: Page, id: string) => catalogue(page).locator(`[data-definition="${id}"]`).first();
type Graph = { getNodeData: () => { id: string }[]; getEdgeData: () => { id: string }[] };
const marks = (page: Page) => page.evaluate(() => (window as unknown as { __definitionsGraph?: Graph }).__definitionsGraph?.getNodeData().map((node) => node.id).sort() ?? []);
const lines = (page: Page) => page.evaluate(() => (window as unknown as { __definitionsGraph: Graph }).__definitionsGraph.getEdgeData().map((edge) => edge.id).filter((id) => id.startsWith("stroke:")));

let at: string;
test.beforeEach(() => { at = mkdtempSync(join(tmpdir(), "ki-files-")); execFileSync("python3", ["-c", "import sqlite3,sys;sqlite3.connect(sys.argv[1]).execute('VACUUM')", join(at, "empty.sqlite")]); });
test.afterEach(() => rmSync(at, { recursive: true }));

/** The page over these files, with nothing going wrong in it. */
async function open(page: Page, files: string[], use: () => Promise<void>) {
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  await serveSource(join(at, "empty.sqlite"), async ({ origin }) => { await page.goto(`${origin}/definitions`); await use(); }, { files });
  expect(errors).toEqual([]);
}

test("the three together: types, the tables they come from, and one sentence on what that is worth", async ({ page }) => {
  await open(page, [FLIGHTS], async () => {
    await expect.poll(() => marks(page)).toHaveLength(12);
    await expect(part(page, "files")).toContainText("flights.semantic_model.json");
    await expect(part(page, "its data")).toContainText("No database is open here, so none of it was checked against one.");
    // Nothing was counted, so there is no number to take for a count, and nowhere to go to see rows.
    await expect(row(page, "Runway")).toHaveText("Runway");
    await expect(page.getByRole("link", { name: "source" })).toHaveCount(0);
    await row(page, "Runway").click();
    await expect(reader(page)).toContainText("told apart by designator and airport");
    await expect(part(page, "properties")).toContainText("RUNWAY.length");
    await expect(part(page, "comes from")).toContainText("RUNWAY");
    await reader(page).getByRole("button", { name: "show its tables" }).click();
    await expect.poll(() => lines(page)).toContain("stroke:Runway from RUNWAY");
  });
});

test("a semantic model alone is its tables, joined, with its metrics to read", async ({ page }) => {
  await open(page, ["examples/ossie/shop"], async () => {
    await expect.poll(() => marks(page)).toEqual(["table:customer", "table:date_dim", "table:item", "table:store", "table:store_sales"]);
    expect(await lines(page)).toHaveLength(4);
    await expect(catalogue(page)).toContainText("5 tables");
    await row(page, "table:store_sales").click();
    await expect(part(page, "columns")).toContainText("Ticket number identifying the sales transaction");
    await part(page, "joins").getByRole("button", { name: "ss_customer_sk" }).click();
    await expect(part(page, "where these are the same")).toContainText("c_customer_sk");
    await expect(reader(page)).toContainText("Each row of store_sales has at most one row of customer.");
    await reader(page).getByRole("button", { name: "hide its line" }).click();
    await expect.poll(() => lines(page)).toHaveLength(3);
    await catalogue(page).getByLabel("search definitions").fill("gross sales");
    await row(page, "metric:total_sales").click();
    await expect(part(page, "worked out as")).toContainText("SUM(store_sales.ss_ext_sales_price)");
    // A metric is read and has no place of its own.
    expect(await marks(page)).toHaveLength(5);
    await page.reload();
    await expect(reader(page).getByRole("heading", { name: "total_sales" })).toBeVisible();
  });
});

test("a mapping by itself shows what it names, and says which files it names that are not here", async ({ page }) => {
  copyFileSync(`${FLIGHTS}/flights.mapping.json`, join(at, "m.json"));
  await open(page, [join(at, "m.json")], async () => {
    await expect.poll(() => marks(page)).toHaveLength(12);
    await expect(part(page, "files")).toContainText("not here");
    await row(page, "Runway").click();
    await expect(reader(page)).toContainText("Only the mapping names it.");
    await expect(part(page, "properties")).toContainText("RUNWAY.length");
  });
});

test("what cannot be read is said, and the rest is shown; two sets are one press apart", async ({ page }) => {
  writeFileSync(join(at, "broken.json"), "{");
  writeFileSync(join(at, "a.json"), JSON.stringify({ version: "0.3.0", name: "wells", concepts: [{ name: "Well", type: "EntityType", extends: ["Hole"], derived_by: ["Well(w) :- Hole(w)"] }] }));
  await open(page, [at, "examples/ossie/people"], async () => {
    await expect.poll(() => marks(page)).toEqual(["Well"]);
    await expect(part(page, "what KI could not follow")).toContainText("extends no concept: Hole");
    await expect(part(page, "what KI could not follow")).toContainText("broken.json");
    await row(page, "Well").click();
    await expect(part(page, "worked out by a rule")).toContainText("Well(w) :- Hole(w)");
    await page.getByRole("button", { name: "people" }).click();
    await expect.poll(() => marks(page)).toEqual(["Department", "Employee", "ExitEvent"]);
    await expect(part(page, "what must hold")).toContainText("EmploymentStatus");
  });
});

test("definitions are black until dark or light is asked for: panels and canvas together, at once, and kept", async ({ page }) => {
  const field = () => page.locator("main").evaluate((main) => getComputedStyle(main).getPropertyValue("--canvas").trim()).then((said) => said.startsWith("rgb") ? `#${said.match(/\d+/g)!.map((part) => Number(part).toString(16).padStart(2, "0")).join("")}` : said);
  /** What the inside of a mark is filled with: the field, so that lines pass behind it. */
  const inside = () => page.evaluate(() => {
    const graph = (window as unknown as { __definitionsGraph: { context: { element: { getElement: (id: string) => { getShape: (name: string) => { attributes: { fill: string } } } } } } }).__definitionsGraph;
    return graph.context.element.getElement("Employee").getShape("key").attributes.fill;
  });
  await open(page, ["examples/ossie/people"], async () => {
    await expect.poll(() => marks(page)).toHaveLength(3);
    expect([await field(), await inside()]).toEqual(["#000000", "#000000"]);
    const words = page.locator(".product-shell__theme");
    await expect(words).toHaveText(["dark", "light"]);
    for (const [name, colour] of [["light", "#f9f9f9"], ["dark", "#111113"]]) {
      await page.getByRole("button", { name: `Use ${name} appearance` }).click();
      // On a busy machine the page can answer a moment after the press.
      await expect.poll(field).toBe(colour);
      await expect.poll(inside).toBe(colour);
    }
    await page.reload();
    await expect.poll(() => marks(page)).toHaveLength(3);
    expect(await field()).toBe("#111113");
    await expect(words).toHaveText(["black", "light"]);
  });
});

test("arrange offers other ways, says what each does or why it cannot, and a refresh keeps the one chosen", async ({ page }) => {
  await open(page, ["examples/chinook/ossie"], async () => {
    await expect.poll(() => marks(page)).toHaveLength(12);
    const arrange = page.getByRole("button", { name: "arrange", exact: true }), ways = page.getByRole("group", { name: "Ways to arrange" }), says = page.locator("#arrange-says");
    const way = async (name: string) => { await arrange.hover(); await ways.getByRole("button", { name, exact: true }).click(); };
    await arrange.hover();
    await ways.getByRole("button", { name: "rings" }).hover();
    await expect(says).toHaveText("rings: select the one to stand in the middle");
    // It answers when pointed at, and does nothing when pressed.
    await ways.getByRole("button", { name: "rings" }).click({ force: true });
    await expect(ways.getByRole("button", { name: "near" })).toHaveAttribute("aria-pressed", "true");
    await way("sides");
    await expect.poll(() => marks(page)).toHaveLength(23);
    // Each type, and the table it comes from; Person and RecordLabel come from none.
    await expect.poll(() => lines(page)).toHaveLength(10);
    await page.reload();
    await expect.poll(() => marks(page)).toHaveLength(23);
    await expect.poll(() => lines(page)).toHaveLength(10);
    // What it draws is said in `show`, one switch for each type there is here, and others can be added.
    const types = page.getByRole("group", { name: "Show" }).locator('[data-layer^="lines-"]'), shown = () => types.evaluateAll((keys) => keys.map((key) => [key.textContent, key.getAttribute("aria-pressed")]));
    await page.getByRole("button", { name: "show", exact: true }).hover();
    await expect.poll(shown).toEqual([["links", "false"], ["kind of", "false"], ["comes from", "true"], ["joins", "false"]]);
    await types.filter({ hasText: "joins" }).click();
    await expect.poll(async () => (await lines(page)).length).toBe(21);
    await types.filter({ hasText: "links" }).click();
    await expect.poll(async () => (await lines(page)).length).toBeGreaterThan(30);
    await way("near");
    await expect.poll(() => marks(page)).toHaveLength(12);
    // Chosen anew, one draws what it is about again.
    await way("tree");
    await expect.poll(() => lines(page)).toHaveLength(2);
    // Asked for by name, a link is drawn, and the others with it.
    await row(page, "Invoice").click();
    await page.locator(".nodefind__input").fill("is billed to");
    await page.keyboard.press("Enter");
    await expect.poll(() => lines(page)).toContain("stroke:Invoice.billed_to");
  });
});
