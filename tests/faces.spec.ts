/** Mono for what stands in the data, Jost for everything else (`src/ui/Data.tsx`), on both pages and on the canvas. */
import { expect, test, type Page } from "@playwright/test";
import { UPSTREAM } from "./chinook-serve";
import { serveSource } from "./source-serve";

/** The faces the words of these are set in: of the innermost elements, as that is what is drawn. */
const faces = (page: Page, selector: string) => page.evaluate((selector) => {
  const found = new Set<string>(), all = [...document.querySelectorAll(selector)];
  for (const element of all) {
    const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (walk.currentNode.textContent!.trim()) found.add(getComputedStyle(walk.currentNode.parentElement!).fontFamily.includes("Mono") ? "mono" : "jost");
  }
  return [...found].sort();
}, selector);
const on = (page: Page, graph: string) => page.evaluate((graph) => {
  const g = (window as unknown as Record<string, { getEdgeData: () => { id: string; style: Record<string, unknown> }[] }>)[graph];
  return g.getEdgeData().filter(({ style }) => style.labelText).map(({ style }) => [String(style.labelText), String(style.labelFontFamily).includes("Mono") ? "mono" : "jost"] as const);
}, graph);

test("definitions: tables, columns, counts and joins are in mono; concepts, links and KI's own words are not", async ({ page }) => {
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    const list = '#source-tables [role="group"]';
    await expect(page.locator(`${list}[aria-label="tables"] [data-definition]`).first()).toBeVisible();
    expect(await faces(page, `${list}[aria-label="concepts"] .definition-row__name`)).toEqual(["jost"]);
    expect(await faces(page, `${list}[aria-label="concepts"] .table__origin`)).toEqual(["mono"]);
    expect(await faces(page, `${list}[aria-label="tables"] .definition-row__name`)).toEqual(["mono"]);
    expect(await faces(page, `${list}[aria-label="tables"] .table__origin`)).toEqual(["jost"]);
    await page.locator(`${list}[aria-label="concepts"] [data-definition="Track"]`).click();
    await expect(page.locator("#source-reader h2")).toHaveText("Track");
    expect(await faces(page, "#source-reader h2, #source-reader h3, #source-reader .definition-sentence")).toEqual(["jost"]);
    expect(await faces(page, "#source-reader .source-facts dt")).toEqual(["jost"]);
    expect(await faces(page, '#source-reader [aria-label="links"] li > small')).toEqual(["mono"]);
    await page.locator(`${list}[aria-label="tables"] [data-definition]`, { hasText: /^InvoiceLine/ }).click();
    await expect(page.locator("#source-reader h2")).toHaveText("InvoiceLine");
    expect(await faces(page, "#source-reader h2, #source-reader .source-facts dt")).toEqual(["mono"]);
    await expect.poll(async () => (await on(page, "__definitionsGraph")).length).toBeGreaterThan(3);
    for (const [words, face] of await on(page, "__definitionsGraph")) expect(face, words).toBe("jost");
  }, { readings: ["examples/chinook/ossie"] });
});

test("Source: names of tables and columns, keys and every value are in mono", async ({ page }) => {
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/source`);
    const tables = page.locator("#source-tables .source-table-list .table__row");
    await tables.filter({ hasText: /^Track/ }).click();
    await expect(page.locator("#source-tables tbody tr").first()).toBeVisible();
    expect(await faces(page, "#source-tables h2, #source-tables tbody .source-value")).toEqual(["mono"]);
    await page.locator("#source-tables tbody tr").first().locator("td").nth(2).click();
    await expect(page.locator("#source-reader .source-cells")).toBeVisible();
    expect(await faces(page, "#source-reader h2, #source-reader .source-cells .source-value, #source-reader .source-cells dt .ui-data")).toEqual(["mono"]);
    expect(await faces(page, "#source-reader h3, #source-reader summary, #source-reader dt small")).toEqual(["jost"]);
    for (const [words, face] of (await on(page, "__sourceSchemaGraph")).filter(([words]) => !/references/.test(words))) expect(face, words).toBe("mono");
  });
});
