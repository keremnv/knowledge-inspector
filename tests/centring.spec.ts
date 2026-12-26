/** What is selected from a panel, a link, find or Back goes to the middle of what the panels leave, at the same zoom; a press on the canvas moves nothing. */
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toMiddle } from "../src/canvas/framing";
import { chooseSourceTable, pressShown } from "./source-navigation";
import { serveSource } from "./source-serve";

let at: string, db: string;
test.beforeEach(() => {
  at = mkdtempSync(join(tmpdir(), "ki-centring-")); db = join(at, "library.sqlite");
  execFileSync("python3", ["-c", "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.executescript(sys.argv[2]); c.close()", db, `
    CREATE TABLE author(id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE book(id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES author(id));
    INSERT INTO author VALUES (1, 'Ada'); INSERT INTO book VALUES (1, 'Notes', 1), (2, 'Letters', 1);`]);
});
test.afterEach(() => rmSync(at, { recursive: true }));

type Graph = { getZoom: () => number; hasEdge: (id: string) => boolean; hasNode: (id: string) => boolean; getEdgeData: (id: string) => { source: string; target: string }; getElementPosition: (id: string) => number[]; getViewportByCanvas: (at: number[]) => number[]; getCanvasByViewport: (at: number[]) => number[]; translateBy: (by: number[], animated: boolean) => Promise<void> };
type Handle = "__definitionsGraph" | "__sourceFieldGraph";
/** How far a mark, or the middle of a line, is from the middle of the canvas the panels leave. */
const off = (page: Page, handle: Handle, id: string) => page.evaluate(([handle, id]) => {
  const graph = (window as unknown as Record<string, Graph>)[handle];
  // Not drawn yet.
  if (!graph.hasEdge(id) && !graph.hasNode(id)) return [Infinity];
  const ends = graph.hasEdge(id) ? [graph.getEdgeData(id).source, graph.getEdgeData(id).target] : [id];
  const host = document.querySelector(".source-canvas .world__surface")!.getBoundingClientRect(), points = ends.map((end) => graph.getViewportByCanvas(graph.getElementPosition(end)));
  const side = (panel: string) => document.querySelector(`[data-overlay="${panel}"].is-open`)?.getBoundingClientRect();
  const left = side("source-tables")?.right ?? 0, right = side("source-reader")?.left ?? innerWidth;
  return [host.x + (points[0][0] + points.at(-1)![0]) / 2 - (left + right) / 2, host.y + (points[0][1] + points.at(-1)![1]) / 2 - (host.top + host.bottom) / 2].map((by) => Math.round(Math.abs(by)));
}, [handle, id] as const);
/** To within what a panel's closed edge or a pixel's rounding takes. */
const centred = (page: Page, handle: Handle, id: string) => expect.poll(async () => Math.max(...await off(page, handle, id)), id).toBeLessThanOrEqual(2);
const view = (page: Page, handle: Handle) => page.evaluate((handle) => { const graph = (window as unknown as Record<string, Graph>)[handle]; return { zoom: graph.getZoom(), corner: graph.getCanvasByViewport([0, 0]).map(Math.round) }; }, handle);

test("the middle of what is asked for goes to the middle of what is left", () => {
  const room = { left: 400, right: 1000, top: 0, bottom: 800 };
  expect(toMiddle([[700, 400]], room)).toEqual([0, 0]);
  expect(toMiddle([[100, 100]], room)).toEqual([600, 300]);
  expect(toMiddle([[0, 0], [200, 400]], room)).toEqual([600, 200]);
});

test("definitions: the list, a link in the Reader, find, a line and Back", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    const on = "__definitionsGraph" as const, list = (id: string) => page.locator(`#source-tables [data-definition="${id}"]`).first(), reader = page.locator("#source-reader .motion-swap__is");
    await page.goto(`${origin}/definitions`);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __definitionsGraph?: { getNodeData: () => unknown[] } }).__definitionsGraph?.getNodeData().length ?? 0)).toBe(12);
    await list("Track").click(); await centred(page, on, "Track");
    const { zoom } = await view(page, on);
    await reader.getByRole("button", { name: "Album", exact: true }).first().click(); await centred(page, on, "Album");
    await page.getByRole("button", { name: "Back" }).last().click(); await centred(page, on, "Track");
    await page.getByLabel("Find on canvas").fill("is supported by");
    await page.getByRole("option").first().click(); await centred(page, on, "stroke:Customer.supported_by");
    await page.getByLabel("Find on canvas").fill("Genre"); await expect(page.getByRole("option").first()).toContainText("Genre");
    // The pointer still rests where the last one was picked: it does not choose, and the first answer is taken.
    await expect(page.locator(".nodefind__list")).toHaveClass(/is-in/); await page.waitForTimeout(400);
    await page.keyboard.press("Enter"); await centred(page, on, "Genre");
    // Never nearer or farther.
    expect((await view(page, on)).zoom).toBe(zoom);
    // Pressed where it stands, it is only selected.
    const before = await view(page, on), [x, y] = await page.evaluate(() => { const graph = (window as unknown as { __definitionsGraph: Graph }).__definitionsGraph, host = document.querySelector(".source-canvas .world__surface")!.getBoundingClientRect(), [x, y] = graph.getViewportByCanvas(graph.getElementPosition("Track")); return [x + host.x, y + host.y]; });
    await page.mouse.click(x, y);
    await expect(reader.getByRole("heading", { name: "Track", exact: true })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await view(page, on)).toEqual(before);
  }, { files: ["examples/chinook/ossie"] });
});

test("a line that says from is read as any other, and its ends lead on", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    const reader = page.locator("#source-reader .motion-swap__is"), type = page.getByRole("group", { name: "Show" }).locator('[data-layer="lines-is-a-kind-of"]');
    await expect(page.locator(".source-canvas")).toHaveAttribute("data-marks", "12");
    await page.waitForTimeout(800);
    const [x, y] = await page.evaluate(() => { const graph = (window as unknown as { __definitionsGraph: Graph }).__definitionsGraph, host = document.querySelector(".source-canvas .world__surface")!.getBoundingClientRect(), [a, b] = ["Customer", "Person"].map((id) => graph.getViewportByCanvas(graph.getElementPosition(id))); return [(a[0] + b[0]) / 2 + host.x, (a[1] + b[1]) / 2 + host.y]; });
    await page.mouse.click(x, y);
    await expect(reader).toContainText("Customer is a kind of Person");
    await reader.getByRole("button", { name: "hide its line" }).click();
    await expect(page.locator(".source-canvas")).toHaveAttribute("data-hidden-lines", "1");
    await reader.getByRole("button", { name: "show its line" }).click();
    await expect(page.locator(".source-canvas")).toHaveAttribute("data-hidden-lines", "0");
    await page.getByRole("button", { name: "show", exact: true }).click();
    await expect(type).toHaveText("kind of");
    await page.keyboard.press("Escape");
    await reader.getByRole("button", { name: "Person", exact: true }).click(); await centred(page, "__definitionsGraph", "Person");
  }, { files: ["examples/chinook/ossie"] });
});

test("Source: a row, a link in the Reader, and Back go to a record that stands on the canvas", async ({ page }) => {
  await serveSource(db, async ({ origin }) => {
    const on = "__sourceFieldGraph" as const, tables = page.locator("#source-tables .source-table-slot > .motion-swap > .motion-swap__is.is-in"), reader = page.locator("#source-reader > .motion-swap > .motion-swap__is.is-in");
    await page.goto(`${origin}/source`);
    await chooseSourceTable(page, "book");
    await pressShown(tables.locator('[data-row-position="1"]'), "Enter");
    const selected = async () => (await page.locator(".source-canvas").getAttribute("data-selected-mark"))!;
    await expect.poll(selected).toBeTruthy();
    const book = await selected();
    await centred(page, on, book);
    // The value that names its author leads there, and the author is drawn.
    await reader.getByRole("button", { name: /author/ }).first().click();
    await expect.poll(selected).not.toBe(book);
    const author = await selected();
    await expect(page.locator(".source-canvas")).toHaveAttribute("data-field-records", "2");
    await centred(page, on, author);
    await reader.getByRole("button", { name: "Back" }).click();
    await expect.poll(selected).toBe(book); await centred(page, on, book);
    // Moved off by hand, a link to one that already stands brings it back.
    await page.evaluate(() => (window as unknown as { __sourceFieldGraph: Graph }).__sourceFieldGraph.translateBy([500, 200], false));
    await reader.getByRole("button", { name: /author/ }).first().click();
    await expect.poll(selected).toBe(author); await centred(page, on, author);
  });
});
