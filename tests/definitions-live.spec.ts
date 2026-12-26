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
/** The first fit is over: on a busy machine it can come late, and until it has, nothing is where it will be. */
const settled = async (page: Page) => {
  await expect.poll(() => marks(page)).toContain("Track");
  let last = "", still = 0;
  await expect.poll(async () => {
    const now = await page.evaluate(() => { const graph = (window as unknown as { __definitionsGraph: Graph }).__definitionsGraph; return graph.getViewportByCanvas(graph.getElementPosition("Track")).map(Math.round).join(); });
    still = now === last ? still + 1 : 0; last = now;
    return still;
  }, { intervals: [150], timeout: 10_000 }).toBeGreaterThan(5);
};

const open = (use: (page: { origin: string }) => Promise<void>) => serveSource(UPSTREAM, use, { readings: [ONTOLOGY] });

test.beforeEach(() => { test.skip(!prepared(), "Prepare pinned Chinook"); });

test("a small ontology is drawn whole, with live counts, and says what is not connected", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect(row(page, "Track")).toContainText("3,503");
    await expect(row(page, "Person")).toContainText("67");
    await expect(row(page, "RecordLabel")).toContainText("not connected");
    // Every concept is a mark: nothing is folded onto a line (owner, 2026-12-23: off for now).
    await expect.poll(() => marks(page)).toEqual(["Album", "Artist", "Customer", "Employee", "Genre", "Invoice", "InvoiceLine", "MediaType", "Person", "Playlist", "RecordLabel", "Track"]);
    expect(await lines(page)).not.toContain("stroke:InvoiceLine");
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
  await page.addInitScript(() => window.localStorage.setItem("ki.source.folding", "on"));
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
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
    await expect(page.locator("main")).toContainText("No Ossie files were given");
  });
});

type Shape = { attributes: Record<string, unknown> };
type Full = Graph & { getEdgeData: () => { id: string; source: string; target: string; style: Record<string, unknown> }[]; getZoom: () => number; getClientByCanvas: (at: number[]) => number[];
  context: { element: { getElement: (id: string) => { getShape: (name: string) => Shape | undefined } | undefined } } };
const graphOf = () => (window as unknown as { __definitionsGraph: Full }).__definitionsGraph;
/** Where a mark is on the screen, or the name of a link. */
const onScreen = (page: Page, id: string) => page.evaluate(([id, of]) => {
  const graph = (new Function(`return (${of})()`) as () => Full)(), name = graph.getEdgeData().find((edge) => edge.id === `name:${id}`);
  if (!name) return graph.getClientByCanvas(graph.getElementPosition(id));
  const box = (graph.context.element.getElement(name.id)!.getShape("label") as unknown as { getRenderBounds: () => { min: number[]; max: number[] } }).getRenderBounds();
  return graph.getClientByCanvas([(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2]);
}, [id, graphOf.toString()] as const);
const drag = async (page: Page, id: string, dx: number, dy: number) => {
  const [x, y] = await onScreen(page, id);
  await page.mouse.move(x, y); await page.mouse.down();
  // The renderer takes a press for a drag only after a tenth of a second.
  await page.waitForTimeout(140);
  await page.mouse.move(x + dx, y + dy, { steps: 6 }); await page.mouse.up();
};
/** Watch every frame until `done`, or for a while: what `look` says of each. */
const watch = <T>(page: Page, look: (graph: Full) => T, ms: number) => page.evaluateHandle(([look, of, ms]) => {
  const seen: unknown[] = [], each = new Function("graph", `return (${look})(graph)`) as (graph: Full) => unknown, graph = (new Function(`return (${of})()`) as () => Full)();
  return { seen, done: new Promise<void>((resolve) => {
    const end = performance.now() + (ms as number), step = () => { try { seen.push(each(graph)); } catch (problem) { seen.push(String(problem)); } if (performance.now() < end) requestAnimationFrame(step); else resolve(); };
    requestAnimationFrame(step);
  }) };
}, [look.toString(), graphOf.toString(), ms] as const).then((handle) => async () => handle.evaluate(async ({ seen, done }) => { await done; return seen; }) as Promise<T[]>);

test("laid out again, marks go to their places with their lines on them and the camera with them", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    const places = () => page.evaluate(() => { const graph = (window as unknown as { __definitionsGraph: Full }).__definitionsGraph; return graph.getNodeData().map(({ id }) => [id, ...graph.getElementPosition(id).slice(0, 2)]); });
    const before = await places();
    await drag(page, "Track", -40, -170);
    await page.waitForTimeout(300);
    const frames = await watch(page, (graph) => {
      const at = (id: string) => graph.getElementPosition(id);
      // How far each stroke starts from the middle of the mark it leaves, at its rim when it is attached.
      const off = graph.getEdgeData().filter((edge) => Number(edge.style.lineWidth) > 0 && edge.source !== edge.target).map((edge) => {
        const path = graph.context.element.getElement(edge.id)!.getShape("key")!.attributes.d as unknown as (string | number)[][], [x, y] = at(edge.source);
        return Math.abs(Math.hypot(Number(path[0][1]) - x, Number(path[0][2]) - y) - 45);
      });
      return { track: at("Track").slice(0, 2), off: Math.max(...off), zoom: graph.getZoom() };
    }, 2500);
    await page.getByRole("button", { name: "arrange", exact: true }).click();
    await page.getByRole("button", { name: "near", exact: true }).click();
    const seen = await frames(), stops = new Set(seen.map(({ track }) => track.map(Math.round).join()));
    expect(stops.size).toBeGreaterThan(2);
    expect(Math.max(...seen.map(({ off }) => off))).toBeLessThan(1.5);
    // Back where it was, exactly: the same ontology gives the same picture.
    await expect.poll(places).toEqual(before);
  });
});

test("an item opened off its line is that bead growing into its mark, and folded it goes back: never both, never neither", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("ki.source.folding", "on"));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    const look = (graph: Full) => {
      const line = graph.context.element.getElement("stroke:InvoiceLine")?.getShape("bead"), mark = graph.context.element.getElement("InvoiceLine")?.getShape("key");
      return { bead: Boolean(line), size: mark ? Number(mark.attributes.r) * 2 : null };
    };
    const [x, y] = await onScreen(page, "InvoiceLine");
    const opening = await watch(page, look, 1000);
    await page.mouse.click(x, y);
    const opened = await opening();
    for (const { bead, size } of opened) expect(Number(bead) + Number(size !== null)).toBe(1);
    const sizes = opened.flatMap(({ size }) => size === null ? [] : [size]);
    expect(sizes[0]).toBeLessThan(40);
    sizes.forEach((size, i) => { if (i) expect(size).toBeGreaterThanOrEqual(sizes[i - 1] - 0.01); });
    expect(sizes.at(-1)).toBe(90);
    const closing = await watch(page, look, 1200);
    await reader(page).getByRole("button", { name: "fold", exact: true }).click();
    const closed = await closing();
    for (const { bead, size } of closed) expect(Number(bead) + Number(size !== null)).toBe(1);
    expect(closed.at(-1)).toEqual({ bead: true, size: null });
  });
});

test("a link is hidden from the canvas and comes back; nothing else goes with it", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    const link = (await lines(page)).find((id) => id.startsWith("stroke:Track") && !id.includes(" "))!.slice("stroke:".length), [x, y] = await onScreen(page, link);
    await page.mouse.click(x, y, { button: "right" });
    await expect.poll(() => lines(page)).not.toContain(`stroke:${link}`);
    const canvas = page.locator(".source-canvas"), show = page.getByRole("button", { name: "show", exact: true });
    await expect(canvas).toHaveAttribute("data-hidden-lines", "1");
    // Find lists it as hidden, and choosing it there shows it again.
    await page.getByLabel("Find on canvas").click();
    await page.locator('.nodefind__list [data-hidden-on-canvas="true"]').click();
    await expect.poll(() => lines(page)).toContain(`stroke:${link}`);
    await expect(reader(page).getByRole("button", { name: "hide its line" })).toBeVisible();
    // Delete hides what is selected; the bar's `show` brings all of them back.
    await canvas.focus();
    await page.keyboard.press("Delete");
    await expect.poll(() => lines(page)).not.toContain(`stroke:${link}`);
    await show.click();
    await page.getByRole("button", { name: "1 hidden line" }).click();
    await expect.poll(() => lines(page)).toContain(`stroke:${link}`);
    expect((await marks(page)).length).toBe(12);
  });
});

test("a refresh brings back what was placed, where, what was hidden, what is read, and the view", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    await row(page, "Genre").click({ button: "right" });
    await expect.poll(() => marks(page)).not.toContain("Genre");
    await drag(page, "Playlist", -60, 50);
    await row(page, "Album").click();
    await page.mouse.move(800, 200); await page.mouse.wheel(0, -200);
    await page.waitForTimeout(700);
    const state = () => page.evaluate(() => { const graph = (window as unknown as { __definitionsGraph: Full }).__definitionsGraph;
      return { at: graph.getNodeData().map(({ id }) => [id, ...graph.getElementPosition(id).slice(0, 2).map(Math.round)]).sort(), view: graph.getClientByCanvas([0, 0]).map(Math.round), zoom: Math.round(graph.getZoom() * 100) }; });
    const before = await state();
    await page.reload();
    await expect(reader(page).getByRole("heading", { name: "Album" })).toBeVisible();
    await expect.poll(state).toEqual(before);
    expect(before.at.map(([id]) => id)).not.toContain("Genre");
  });
});

test("Back, Escape and the hide key do here what they do everywhere", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    await row(page, "Album").click();
    await reader(page).getByRole("button", { name: "Artist", exact: true }).first().click();
    await expect(reader(page).getByRole("heading", { name: "Artist" })).toBeVisible();
    await reader(page).getByRole("button", { name: "Back" }).click();
    await expect(reader(page).getByRole("heading", { name: "Album" })).toBeVisible();
    await reader(page).getByRole("button", { name: "Back" }).click();
    await expect(reader(page).getByRole("heading", { name: "chinook_shop" })).toBeVisible();
    await expect(reader(page).getByRole("button", { name: "Back" })).toHaveCount(0);
    await page.keyboard.press(".");
    await expect(page.locator("main")).toHaveClass(/is-chrome-hidden/);
    await page.keyboard.press(".");
    await expect(page.locator("main")).not.toHaveClass(/is-chrome-hidden/);
    await page.keyboard.press("Escape");
    await expect(page.locator("#source-reader")).not.toBeInViewport();
    await expect(catalogue(page)).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(catalogue(page)).not.toBeInViewport();
  });
});

test("names on lines can wait until one looks, and that is kept", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    const shown = () => page.evaluate(() => (window as unknown as { __definitionsGraph: Full }).__definitionsGraph.getEdgeData().filter((edge) => edge.style.labelText && Number(edge.style.labelOpacity) > 0).length);
    const all = await shown();
    expect(all).toBeGreaterThan(8);
    await page.getByRole("button", { name: "show", exact: true }).click();
    await page.getByRole("button", { name: "names", exact: true }).click();
    await expect.poll(shown).toBe(0);
    await page.reload();
    await settled(page);
    expect(await shown()).toBe(0);
    const [x, y] = await onScreen(page, "Track");
    await page.mouse.move(x, y);
    await expect.poll(shown).toBeGreaterThan(3);
  });
});

test("light in a mark comes and goes on hold, as a button's answer does", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    type Fades = { __fades: { fill: string[]; ms: number }[]; __definitionsGraph: { context: { element: { getElement: (id: string) => { getShape: (name: string) => { animate: (frames: { fill: string }[], how: { duration: number }) => unknown } } } } } };
    await page.evaluate(() => {
      const at = window as unknown as Fades, body = at.__definitionsGraph.context.element.getElement("Track").getShape("key"), animate = body.animate.bind(body);
      at.__fades = [];
      body.animate = (frames, how) => { if (frames[0].fill) at.__fades.push({ fill: frames.map(({ fill }) => fill), ms: how.duration }); return animate(frames, how); };
    });
    const fades = () => page.evaluate(() => (window as unknown as Fades).__fades);
    const [x, y] = await onScreen(page, "Track");
    await page.mouse.move(x - 5, y); await page.mouse.move(x, y);
    await expect.poll(async () => (await fades()).length).toBe(1);
    await page.waitForTimeout(150);
    await page.mouse.move(5, 5);
    await expect.poll(async () => (await fades()).length).toBe(2);
    const [up, down] = await fades();
    expect([up.ms, down.ms]).toEqual([68, 68]);
    // Between the two shades it has always had: the field, and lit.
    expect([up.fill[0], down.fill[1]]).toEqual(["#000000", "#000000"]);
    expect(down.fill[0]).toBe(up.fill[1]);
  });
});

test("grooves, hidden for now: a disc shines as a record does, two wedges opposite each other, under its name, that go out as they came", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("ki.source.grooves", "on"));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    type Shape = { className: string; style: { opacity: number }; attributes: { opacity: number }; parentNode: { childNodes: Shape[] } };
    type Live = { __definitionsGraph: { context: { element: { getElement: (id: string) => { getShape: (name: string) => Shape | undefined } } } } };
    const [x, y] = await onScreen(page, "Track");
    /** How bright it is, from its middle, so many degrees round from the right and so far out in shares of its radius. */
    const bright = (degrees: number, out: number) => page.evaluate(({ x, y, degrees, out }) => {
      const graph = (window as unknown as { __definitionsGraph: { getZoom: () => number } }).__definitionsGraph, r = 45 * graph.getZoom() * out, turn = degrees * Math.PI / 180;
      let most = 0;
      for (const canvas of document.querySelectorAll<HTMLCanvasElement>(".world__surface canvas")) {
        const box = canvas.getBoundingClientRect(), scale = canvas.width / box.width;
        const [red, , , alpha] = canvas.getContext("2d")!.getImageData(Math.round((x + r * Math.cos(turn) - box.x) * scale), Math.round((y - r * Math.sin(turn) - box.y) * scale), 1, 1).data;
        most = Math.max(most, red * alpha / 255);
      }
      return most;
    }, { x, y, degrees, out });
    const shine = () => page.evaluate(() => { const shape = (window as unknown as Live).__definitionsGraph.context.element.getElement("Track").getShape("shine"); return shape ? Number(shape.style.opacity) : null; });
    // None is made for a mark that has not been lit.
    expect(await shine()).toBeNull();
    // It comes and goes as things arrive and leave, the whole of it at one time.
    await page.evaluate(() => {
      type Body = { animate: (frames: { fill?: string }[], how: { duration: number }) => unknown };
      const at = window as unknown as { __times: number[] } & Live, body = at.__definitionsGraph.context.element.getElement("Track").getShape("key") as unknown as Body, animate = body.animate.bind(body);
      at.__times = [];
      body.animate = (frames, how) => { if (frames[0].fill) at.__times.push(how.duration); return animate(frames, how); };
    });
    await page.mouse.move(x - 5, y); await page.mouse.move(x, y);
    await expect.poll(async () => await bright(135, 0.75)).toBeGreaterThan(18);
    await page.waitForTimeout(250);
    const [lit, across, beside, other] = [await bright(135, 0.75), await bright(315, 0.75), await bright(45, 0.75), await bright(225, 0.75)];
    expect(Math.abs(lit - across)).toBeLessThan(3);
    expect(Math.abs(beside - other)).toBeLessThan(3);
    expect(lit).toBeGreaterThan(beside + 10);
    // And no more than a hint.
    expect(lit).toBeLessThan(32);
    // The whole of it is a little lit, and the name lies over the light.
    expect(beside).toBeGreaterThan(2);
    const order = await page.evaluate(() => (window as unknown as Live).__definitionsGraph.context.element.getElement("Track").getShape("shine")!.parentNode.childNodes.map(({ className }) => className));
    expect(order.indexOf("key")).toBeLessThan(order.indexOf("shine"));
    expect(order.indexOf("shine")).toBeLessThan(order.indexOf("label"));
    await page.mouse.move(5, 5);
    await expect.poll(shine).toBe(0);
    await expect.poll(async () => await bright(135, 0.75)).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __times: number[] }).__times)).toEqual([210, 142]);
  });
});

test("a mark is not left lit when the pointer jumps from it onto a panel", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    /** A body at rest is the field itself. */
    const lit = () => page.evaluate(() => {
      const nodes = (window as unknown as { __definitionsGraph: { getNodeData: () => { id: string; style: { fill: string; groundFill: string } }[] } }).__definitionsGraph.getNodeData();
      return nodes.filter(({ style }) => style.fill !== style.groundFill).map(({ id }) => id);
    });
    const [x, y] = await onScreen(page, "Track");
    await page.mouse.move(x - 5, y); await page.mouse.move(x, y);
    await expect.poll(lit).toEqual(["Track"]);
    // In one step, with no canvas in between.
    await page.mouse.move(5, 5);
    await expect.poll(lit).toEqual([]);
  });
});

test("every button answers the pointer in the same short time; rows of a list at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(async ({ origin }) => {
    const times = (selector: string) => page.locator(selector).first().evaluate((node) => { const { transitionProperty, transitionDuration } = getComputedStyle(node); return [transitionProperty, ...new Set(transitionDuration.split(", "))].join(" "); });
    await page.goto(`${origin}/definitions`);
    await settled(page);
    await row(page, "Person").click();
    await expect(reader(page).getByRole("heading", { name: "Person" })).toBeVisible();
    for (const button of [".product-shell__theme", ".world-filter__summary", ".panel__close", ".definition-row__fold", "#source-reader .source-reach", "#source-reader .node-reader__link"])
      expect(await times(button), button).toMatch(/(color).* 0\.068s$/);
    expect(await times(".source-table-list .table__row, #source-tables .table__row")).toBe("all 0s");
  });
});

test("only the mark pointed at brightens; its neighbours too once that is asked for, here and in Source, and it is kept", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    /** The marks lit now: a body at rest is the field itself. */
    const lit = () => page.evaluate(() => {
      const nodes = (window as unknown as { __definitionsGraph: { getNodeData: () => { id: string; style: { fill: string; groundFill: string } }[] } }).__definitionsGraph.getNodeData();
      return nodes.filter(({ style }) => style.fill !== style.groundFill).map(({ id }) => id).sort();
    });
    const pointAt = async (id: string) => { const [x, y] = await onScreen(page, id); await page.mouse.move(x - 5, y); await page.mouse.move(x, y); };
    const glow = page.getByRole("group", { name: "Show" }).getByRole("button", { name: "neighbour glow", exact: true });
    await pointAt("Track");
    await expect.poll(lit).toEqual(["Track"]);
    // Pressed, it is selected and no longer lit, though the pointer is still on it. Another can be pointed at beside it.
    await page.mouse.down(); await page.mouse.up();
    await expect(reader(page).getByRole("heading", { name: "Track" })).toBeVisible();
    await expect.poll(lit).toEqual([]);
    await pointAt("Album");
    await expect.poll(lit).toEqual(["Album"]);
    // Onto a panel in one leap, and straight back to the same one.
    const [x0, y0] = await onScreen(page, "Album");
    await page.mouse.move(60, 500);
    await expect.poll(lit).toEqual([]);
    await page.mouse.move(x0, y0); await page.mouse.move(x0 + 3, y0);
    await expect.poll(lit).toEqual(["Album"]);
    await pointAt("Track");
    await expect.poll(lit).toEqual([]);
    await row(page, "Artist").click();
    await page.getByRole("button", { name: "show", exact: true }).click();
    await expect(glow).toHaveAttribute("aria-pressed", "false");
    await glow.click();
    await expect(glow).toHaveAttribute("aria-pressed", "true");
    await pointAt("Track");
    await expect.poll(async () => (await lit()).length).toBeGreaterThan(4);
    await page.reload();
    await settled(page);
    await pointAt("Track");
    await expect.poll(async () => (await lit()).length).toBeGreaterThan(4);
    // Source has the same key, and already the same answer; turned off there, it is off here.
    await page.goto(`${origin}/source`);
    const strengths = () => page.evaluate(() => {
      const graph = (window as unknown as { __sourceSchemaGraph?: { getNodeData: () => { style: { fillOpacity: number } }[] } }).__sourceSchemaGraph, all = graph?.getNodeData().map(({ style }) => style.fillOpacity) ?? [];
      return all.filter((one) => one > Math.min(...all) + 0.001).length;
    });
    const table = async () => page.evaluate(() => {
      const graph = (window as unknown as { __sourceSchemaGraph?: Graph }).__sourceSchemaGraph, id = graph?.getNodeData().find(({ id }) => /Track/.test(id) && !/Playlist/.test(id))?.id;
      if (!graph || !id) return null;
      const host = document.querySelector(".source-schema .world__surface")!.getBoundingClientRect(), [x, y] = graph.getViewportByCanvas(graph.getElementPosition(id));
      return [x + host.x, y + host.y];
    });
    await expect.poll(table).not.toBeNull();
    await page.waitForTimeout(600);
    const [x, y] = (await table())!;
    const pointAtTable = async () => { await page.mouse.move(x - 5, y); await page.mouse.move(x, y); };
    await pointAtTable();
    await expect.poll(strengths).toBeGreaterThan(3);
    await page.getByRole("button", { name: "show", exact: true }).click();
    await expect(glow).toHaveAttribute("aria-pressed", "true");
    await glow.click();
    await pointAtTable();
    await expect.poll(strengths).toBe(1);
    await page.goto(`${origin}/definitions`);
    await settled(page);
    await pointAt("Track");
    await expect.poll(lit).toEqual(["Track"]);
  });
});

test("the other page is one press away and back again, with nothing loaded anew and nothing lost", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    await row(page, "Genre").click({ button: "right" });
    await expect.poll(() => marks(page)).not.toContain("Genre");
    await page.evaluate(() => { (window as unknown as { same: boolean }).same = true; });
    await page.getByRole("link", { name: "source", exact: true }).click();
    await expect(page.locator("main.source-workspace:not(.definitions-page)")).toBeVisible();
    await page.goBack();
    await expect(row(page, "Track")).toBeVisible();
    await expect.poll(() => marks(page)).toContain("Track");
    expect(await marks(page)).not.toContain("Genre");
    expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
  });
});

test("when the database is no longer the one that was open, the page stops and says so", async ({ page }) => {
  await open(async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await settled(page);
    await page.route("**/things*", (route) => route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "source_context_mismatch" }) }));
    await row(page, "Album").click();
    await expect(page.getByRole("heading", { name: "reads stopped" })).toBeVisible();
    await expect(page.locator("[data-stopped-recovery]")).not.toBeEmpty();
  });
});
