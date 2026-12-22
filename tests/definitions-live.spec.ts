/** The definition canvas (/definitions) over pinned Chinook, the demo ontology
 * in examples/chinook/ossie and the actual server: found in the catalogue, held
 * on the canvas, read in the Reader, and led back to tables. */
import { expect, test, type Page } from "@playwright/test";
import { prepared, UPSTREAM } from "./chinook-serve";
import { serveSource } from "./source-serve";

const ONTOLOGY = "examples/chinook/ossie";
const catalogue = (page: Page) => page.locator("#source-tables");
const reader = (page: Page) => page.locator("#source-reader");
const row = (page: Page, id: string) => catalogue(page).locator(`[data-definition="${id}"]`).first();
type Graph = { getNodeData: () => { id: string }[]; getEdgeData: () => { id: string }[]; getElementPosition: (id: string) => number[]; getViewportByCanvas: (at: number[]) => number[] };
const marks = (page: Page) => page.evaluate(() => (window as unknown as { __definitionsGraph?: Graph }).__definitionsGraph?.getNodeData().map((node) => node.id).sort() ?? []);
const lines = (page: Page) => page.evaluate(() => (window as unknown as { __definitionsGraph: Graph }).__definitionsGraph.getEdgeData().map((edge) => edge.id).filter((id) => id.startsWith("stroke:")));

const open = (use: (page: { origin: string }) => Promise<void>) => serveSource(UPSTREAM, use, { readings: [ONTOLOGY] });

test.beforeEach(() => { test.skip(!prepared(), "Prepare pinned Chinook"); });

test("a small ontology is drawn whole, with live counts, and says what is not connected", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect(row(page, "Track")).toContainText("3,503");
    await expect(row(page, "Person")).toContainText("67");
    await expect(row(page, "RecordLabel")).toContainText("not connected");
    // Every concept but the folded one is a mark, and it is on its line.
    await expect.poll(() => marks(page)).toEqual(["Album", "Artist", "Customer", "Employee", "Genre", "Invoice", "MediaType", "Person", "Playlist", "RecordLabel", "Track"]);
    expect(await lines(page)).toContain("stroke:InvoiceLine");
    await expect(reader(page)).toContainText("Written by hand for demonstration");
  });
  expect(errors).toEqual([]);
});

test("a concept is read with its sentences, some of its things, and its tables; links lead on", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await row(page, "Customer").click();
    await expect(reader(page).getByRole("heading", { name: "Customer" })).toBeVisible();
    await expect(reader(page).getByRole("region", { name: "links" })).toContainText("Customer is supported by Employee");
    await expect(reader(page).getByRole("region", { name: "some of them" })).toContainText("Köhler");
    await expect(reader(page).getByRole("region", { name: "properties" })).toContainText("Customer.LastName");
    await reader(page).getByRole("button", { name: "show its tables" }).click();
    await expect.poll(() => marks(page)).toContain("table:Customer");
    expect(await lines(page)).toContain("stroke:Customer from Customer");
    await reader(page).getByRole("region", { name: "links" }).getByRole("button", { name: "Invoice" }).click();
    await expect(reader(page).getByRole("heading", { name: "Invoice" })).toBeVisible();
  });
});

test("a folded item opens from its bead and folds again; a removed concept is counted on what it was linked to", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect.poll(() => marks(page)).toContain("Track");
    // Let the first fit finish before aiming at the canvas.
    await page.waitForTimeout(800);
    const bead = await page.evaluate(() => {
      const graph = (window as unknown as { __definitionsGraph: Graph }).__definitionsGraph, host = document.querySelector(".world__surface")!.getBoundingClientRect();
      const [a, b] = ["Invoice", "Track"].map((id) => graph.getViewportByCanvas(graph.getElementPosition(id)));
      return { x: (a[0] + b[0]) / 2 + host.x, y: (a[1] + b[1]) / 2 + host.y };
    });
    await page.mouse.click(bead.x, bead.y);
    await expect.poll(() => marks(page)).toContain("InvoiceLine");
    await reader(page).getByRole("button", { name: "fold", exact: true }).click();
    await expect.poll(() => marks(page)).not.toContain("InvoiceLine");
    expect(await lines(page)).toContain("stroke:InvoiceLine");

    await row(page, "Genre").click();
    await reader(page).getByRole("button", { name: "remove", exact: true }).click();
    await expect.poll(() => marks(page)).not.toContain("Genre");
    const note = () => page.evaluate(() => (window as unknown as { __definitionsGraph: { getNodeData: (id: string) => { style: { noteText: string } } } }).__definitionsGraph.getNodeData("Track").style.noteText);
    await expect.poll(note).toBe("3,503 · +1");
  });
});

test("without an ontology the page says how to give one", async ({ page }) => {
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect(page.locator("main")).toContainText("No ontology was given");
  });
});
