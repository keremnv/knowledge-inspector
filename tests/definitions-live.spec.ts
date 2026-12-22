/** The definition canvas (/definitions) over pinned Chinook, the demo ontology
 * in examples/chinook/ossie and the actual server: found in the catalogue, held
 * on the canvas, read in the Reader, and led back to tables. */
import { expect, test, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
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

test("a right press in the catalogue takes a marked one off the canvas, and leaves an unmarked one alone", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect.poll(() => marks(page)).toContain("Genre");
    await row(page, "Genre").click({ button: "right" });
    await expect.poll(() => marks(page)).not.toContain("Genre");
    await expect(row(page, "Genre")).not.toHaveAttribute("data-present");
    await row(page, "Genre").click({ button: "right" });
    await page.waitForTimeout(300);
    expect(await marks(page)).not.toContain("Genre");
  });
});

/** NPD: 342 concepts, 24 links from one to itself, a tree of eleven levels, and no data (examples/npd). */
test("a large ontology on its own opens on its core, says once that it has no data, and leaves nothing behind when cleared", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !/has been destroyed|WebSocket/.test(message.text())) errors.push(message.text()); });
  expect(existsSync("examples/npd/ossie/npd.ontology.json")).toBe(true);
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect.poll(() => marks(page)).toEqual(["Company", "DevelopmentWellbore", "Discovery", "ExplorationWellbore", "Field", "ProductionLicence", "PtlTuFacility", "Wellbore"]);
    await expect(reader(page)).toContainText("This is an ontology on its own");
    await expect(page.locator("main")).not.toContainText("not connected");
    // OWL's "anything at all" is over everything and says nothing: the tree begins under it, and what it held is said of the ontology.
    await expect(row(page, "Thing")).toHaveCount(0);
    await expect(catalogue(page)).toContainText("341 concepts");
    await expect(reader(page).getByRole("region", { name: "properties of nothing in particular" })).toContainText("32 more");
    // Open down to where a level would be too long to take in.
    await expect(row(page, "Entity")).toContainText("323 kinds");
    await expect(row(page, "Continuant")).toBeVisible();
    await expect(row(page, "Wellbore")).toHaveCount(0);
    await catalogue(page).getByLabel("search definitions").fill("wellbore");
    await expect(catalogue(page).locator("[data-definition]").first()).toHaveAttribute("data-definition", "Wellbore");
    await catalogue(page).getByLabel("search definitions").fill("spatialobject");
    await row(page, "SpatialObject").click();
    // What is read is found in the tree once the search is over.
    await catalogue(page).getByLabel("search definitions").fill("");
    await expect(row(page, "SpatialObject")).toBeInViewport();
    expect((await lines(page)).filter((id) => id.includes("SpatialObject"))).toHaveLength(1);
    await page.getByRole("button", { name: "clear", exact: true }).click();
    const left = () => page.evaluate(() => (window as unknown as { __definitionsGraph: { context: { canvas: { getRoot: () => { childNodes: { childNodes: unknown[] }[] } } } } }).__definitionsGraph.context.canvas.getRoot().childNodes[0].childNodes.length);
    await expect.poll(left).toBe(0);
  }, { readings: ["examples/npd/ossie"] });
  expect(errors).toEqual([]);
});

/** Mondial: 49 concepts over a real database, with links declared between broad kinds and recorded between narrow ones (examples/mondial). */
test("links are drawn between what the data joins, and a property is read where it is recorded for that kind", async ({ page }) => {
  const database = "examples/mondial/data/mondial.sqlite";
  test.skip(!existsSync(database), "Prepare Mondial");
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !/has been destroyed|WebSocket/.test(message.text())) errors.push(message.text()); });
  await serveSource(database, async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect.poll(() => marks(page)).toEqual(["City", "Continent", "Country", "Island", "Lake", "Province", "River", "Sea"]);
    expect(await lines(page)).toContain("stroke:Water.flows_into:River:Sea");
    await catalogue(page).getByLabel("search definitions").fill("river");
    await row(page, "River").click();
    await expect(reader(page).getByRole("region", { name: "links" })).toContainText("River flows into Sea");
    await expect(reader(page).getByRole("region", { name: "links" })).not.toContainText("(flows_into)");
    await expect(reader(page).getByRole("region", { name: "properties" })).toContainText("length as Line");
    await expect(reader(page).getByRole("region", { name: "properties" })).toContainText("river.length");
    // Told apart by three columns, and still its name is in one.
    await catalogue(page).getByLabel("search definitions").fill("city");
    await row(page, "City").click();
    await expect(reader(page).getByRole("region", { name: "properties" })).toContainText("city.name");
    // It stands in the tree under four broader kinds. One way to it opens, and no row is left behind as others come and go.
    await catalogue(page).getByLabel("search definitions").fill("");
    await expect(row(page, "City")).toBeVisible();
    for (const id of ["Country", "Sea", "Mountain"]) { await catalogue(page).getByLabel("search definitions").fill(id); await row(page, id).click(); }
    await catalogue(page).getByLabel("search definitions").fill("");
    const depths = await catalogue(page).locator(".definition-row").evaluateAll((rows) => rows.map((item) => Number(getComputedStyle(item).getPropertyValue("--depth"))));
    expect(depths.every((depth, i) => depth <= (i ? depths[i - 1] : -1) + 1)).toBe(true);
    // With the broad kind there, its own link says it for them all.
    await catalogue(page).getByLabel("search definitions").fill("water");
    await row(page, "Water").click();
    await expect.poll(() => lines(page)).toContain("stroke:Water.flows_into");
    expect(await lines(page)).not.toContain("stroke:Water.flows_into:River:Sea");
  }, { readings: ["examples/mondial/ossie"] });
  expect(errors).toEqual([]);
});

test("without an ontology the page says how to give one", async ({ page }) => {
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect(page.locator("main")).toContainText("No ontology was given");
  });
});
