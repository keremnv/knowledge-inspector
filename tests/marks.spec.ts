/**
 * The register of signals (src/design/language.ts), and the page that draws it
 * with the application's renderer (/controls#marks).
 */
import { expect, test, type Page } from "@playwright/test";
import { beadNameStation } from "../src/canvas/lineNames";
import { lineLook, lineLookToday, markLook, markLookToday, type MarkMeaning } from "../src/design/language";
import { BEAD, FACE, LINE, LINE_NAME, MARK } from "../src/design/sizes";

test("round is meaning and square is storage; an outline is a kind and a solid mark one of them", () => {
  const looks = (["concept", "thing", "table", "row"] as MarkMeaning[]).map((meaning) => { const { shape, body } = markLook(meaning); return `${shape} ${body}`; });
  expect(looks).toEqual(["round outline", "round solid", "square outline", "square solid"]);
});

test("dotted says one thing, on a mark and on a line; only a kind can be dotted", () => {
  expect([markLook("concept", { recorded: false }).edge, lineLook("unverified reference").pattern, lineLook("unverified link").pattern]).toEqual(["dotted", "dotted", "dotted"]);
  expect(markLook("concept").edge).toBeNull();
  expect(markLook("thing", { recorded: false }).edge).toBeNull();
});

test("two heads: a hollow one for 'is a kind of', an open one for a declared direction", () => {
  expect(lineLook("is a kind of").head).toBe("hollow");
  for (const meaning of ["reference", "unverified reference", "link"] as const) expect(lineLook(meaning).head).toBe("open");
  for (const meaning of ["mapping", "folded"] as const) expect(lineLook(meaning).head).toBeNull();
});

test("a selected mark has no edge under its dots, whatever it is", () => {
  for (const meaning of ["concept", "thing", "table", "row"] as const) {
    expect(markLook(meaning, { selected: true, recorded: false })).toMatchObject({ body: "open", edge: null });
    expect(markLook(meaning, { selected: true }).shape).toBe(markLook(meaning).shape);
  }
});

test("only a square has a face; what does not fit in a listed one is counted", async ({ page }) => {
  expect(markLook("concept", { face: "listed" }).face).toBe("plain");
  expect(markLook("row", { face: "listed" }).face).toBe("listed");
  // In a page, because words are measured by the browser.
  await page.goto("/controls#marks");
  const words = (holds: string[]) => page.evaluate(async (holds) => {
    const module = "/src/canvas/squareFace.ts";
    const { squareFace } = await import(/* @vite-ignore */ module) as typeof import("../src/canvas/squareFace");
    return squareFace("listed", holds).words;
  }, holds);
  expect((await words(["a", "b", "c", "d"])).map((word) => word.text)).toEqual(["a", "b", "c", "d"]);
  const cut = await words(["a", "Theodor-Heuss-Straße 34", "c", "d", "e"]);
  expect(cut.map((word) => word.text)).toEqual(["a", expect.stringMatching(/^Theodor.*…$/), "c", "+ 2 more"]);
  // Even: edge to name, name to rule, rule to first line, and, when full, last line to edge.
  const half = MARK.side / 2, rule = -half + FACE.strip;
  expect((await words(["a"]))[0].at.y - rule).toBeCloseTo(FACE.strip / 2);
  expect(half - cut.at(-1)!.at.y).toBeCloseTo(FACE.strip / 2);
  // Recorded characters are set in mono; the count is KI's own word.
  expect(cut.map((word) => word.ours)).toEqual([false, false, false, true]);
  for (const { at } of cut) expect(Math.abs(at.y) + MARK.note.size / 2).toBeLessThan(MARK.side / 2);
});

test("a mark's name breaks where its words meet, and nothing is added or left out", async ({ page }) => {
  await page.goto("/controls#marks");
  const lines = (name: string) => page.evaluate(async (name) => {
    const module = "/src/canvas/text.ts";
    const { nameLines } = await import(/* @vite-ignore */ module) as typeof import("../src/canvas/text");
    return nameLines(name).text;
  }, name);
  expect(await lines("Wellbore")).toBe("Wellbore");
  expect(await lines("ProductionLicence")).toBe("Production\nLicence");
  expect(await lines("development_wellbore")).toBe("development_\nwellbore");
  expect(await lines("Ünïvërsitätskrankenhaus")).toBe("Ünïvërsitätskrankenhaus");
  for (const name of ["PlanForDevelopmentAndOperationOfPetroleumDeposits", "NPDSurvey2024Area", "two words and more words"]) expect((await lines(name)).replace(/\s/g, "")).toBe(name.replace(/\s/g, ""));
});

test("a square has the area of a disc", () => {
  expect(Math.abs(MARK.side ** 2 / (Math.PI * (MARK.diameter / 2) ** 2) - 1)).toBeLessThan(0.02);
});

test("the Source workspace's marks and lines have not changed yet", () => {
  expect(markLookToday(false)).toEqual({ shape: "round", body: "solid", edge: null, face: "plain" });
  expect(markLookToday(true)).toEqual({ shape: "round", body: "open", edge: null, face: "plain" });
  expect(lineLookToday("reference")).toEqual({ head: null, pattern: null });
});

test("a bead's name clears its line and its bead at every angle", () => {
  const half = 32;
  for (let degrees = 0; degrees < 360; degrees += 5) {
    const angle = degrees * Math.PI / 180, to = { x: 300 * Math.cos(angle), y: 300 * Math.sin(angle) };
    const { share, offset } = beadNameStation({ x: 0, y: 0 }, to, half);
    expect(share).toBe(0.5);
    expect(offset.y, `${degrees} degrees`).toBeLessThanOrEqual(1e-9);
    // How far the name's words reach back toward the line, against how far off they stand.
    const across = Math.abs(-Math.sin(angle) * offset.x + Math.cos(angle) * offset.y);
    const reach = Math.abs(Math.sin(angle)) * (half - LINE_NAME.padding) + Math.abs(Math.cos(angle)) * LINE_NAME.height / 2;
    expect(across - reach, `${degrees} degrees`).toBeGreaterThanOrEqual(BEAD.size / 2);
  }
});

type Drawn = { attributes: Record<string, number> };
type Graph = {
  getNodeData: () => { id: string; type: string }[];
  getEdgeData: () => { id: string }[];
  getElementPosition: (id: string) => number[];
  getViewportByCanvas: (at: number[]) => number[];
  getZoom: () => number;
  context: { element: { getElement: (id: string) => { getShape: (name: string) => Drawn } } };
};

async function open(page: Page, drawing: "every sign" | "definitions" | "things") {
  await page.goto("/controls#marks");
  await page.getByRole("button", { name: drawing, exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __marksGraph?: Graph }).__marksGraph?.getNodeData().length ?? 0)).toBeGreaterThan(4);
  // The drawing is fitted to its stage once, after its first frame.
  let last = "";
  await expect.poll(async () => { const now = JSON.stringify(await at(page, "invoice").catch(() => null) ?? await zoom(page)), still = now === last; last = now; return still; }, { intervals: [200] }).toBe(true);
}
const zoom = (page: Page) => page.evaluate(() => (window as unknown as { __marksGraph: Graph }).__marksGraph.getZoom());
const ids = (page: Page) => page.evaluate(() => (window as unknown as { __marksGraph: Graph }).__marksGraph.getNodeData().map((node) => node.id));
/** Where a mark, or the bead of a line, is on the page. */
const at = (page: Page, id: string) => page.evaluate((id) => {
  const graph = (window as unknown as { __marksGraph: Graph }).__marksGraph, host = document.querySelector(".world__surface")!.getBoundingClientRect();
  const bead = id.startsWith("stroke:") ? graph.context.element.getElement(id).getShape("reach").attributes : null;
  const [x, y] = graph.getViewportByCanvas(bead ? [bead.cx, bead.cy] : graph.getElementPosition(id));
  return { x: x + host.x, y: y + host.y };
}, id);

test("pressing a bead opens the item in place, with its two lines", async ({ page }) => {
  await open(page, "things");
  expect(await ids(page)).not.toContain("line1");
  const bead = await at(page, "stroke:invoice:balls");
  await page.mouse.click(bead.x, bead.y);
  await expect.poll(() => ids(page)).toContain("line1");
  const lines = await page.evaluate(() => (window as unknown as { __marksGraph: Graph }).__marksGraph.getEdgeData().map((edge) => edge.id));
  expect(lines).toEqual(expect.arrayContaining(["stroke:line1:invoice", "stroke:line1:balls"]));
  expect(lines).not.toContain("stroke:invoice:balls");
});

test("a bead stays at the middle of its line while a mark is dragged", async ({ page }) => {
  await open(page, "things");
  const start = await at(page, "balls");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y - 90, { steps: 8 });
  await expect.poll(async () => {
    const [a, b, bead] = [await at(page, "invoice"), await at(page, "balls"), await at(page, "stroke:invoice:balls")];
    return Math.hypot(bead.x - (a.x + b.x) / 2, bead.y - (a.y + b.y) / 2);
  }).toBeLessThan(1.5);
  await page.mouse.up();
  expect((await at(page, "balls")).x).toBeGreaterThan(start.x + 40);
});

for (const [id, shape, size] of [["leonie", "round", MARK.diameter], ["r:customer", "square", MARK.side]] as const) {
  test(`selecting a ${shape} mark turns its own edge to dots, in its shape, with no second edge`, async ({ page }) => {
    await open(page, "things");
    const mark = await at(page, id);
    await page.mouse.click(mark.x, mark.y);
    const ring = page.locator('.ants__mark[d^="M"]');
    await expect(ring).toBeVisible();
    const scale = await zoom(page);
    await expect.poll(async () => (await ring.evaluate((path: SVGPathElement) => path.getBBox().width)) / scale).toBeCloseTo(size, 0);
    // A square's dots stand on its corners; nothing of a disc comes near its box's.
    const corner = await ring.evaluate((path: SVGPathElement) => {
      const { x, y, width } = path.getBBox();
      return Math.min(...[...path.getAttribute("d")!.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Math.hypot(Number(m[1]) - x, Number(m[2]) - y))) / width;
    });
    expect(corner < 0.05 ? "square" : "round").toBe(shape);
    const body = await page.evaluate((id) => (window as unknown as { __marksGraph: Graph }).__marksGraph.context.element.getElement(id).getShape("key").attributes, id);
    expect(body.lineWidth).toBe(0);
  });
}

test("a head points at the end its line goes to, and 'is a kind of' can be said in words instead", async ({ page }) => {
  await open(page, "definitions");
  const head = (id: string) => page.evaluate((id) => {
    const graph = (window as unknown as { __marksGraph: Graph }).__marksGraph, shape = graph.context.element.getElement(id).getShape("head");
    const path = shape.attributes.d as unknown as (string | number)[][], [, x, y] = path[1] as [string, number, number];
    const [cx, cy] = graph.getElementPosition(id.split(":").at(-1)!);
    return { closed: path.length === 4, tipToMark: Math.hypot(x - cx, y - cy) };
  }, id);
  const kind = await head("stroke:Customer:Person"), link = await head("stroke:Customer:Invoice");
  expect([kind.closed, link.closed]).toEqual([true, false]);
  for (const { tipToMark } of [kind, link]) expect(Math.abs(tipToMark - MARK.diameter / 2)).toBeLessThan(1.5);
  await page.getByRole("button", { name: "words", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __marksGraph: Graph }).__marksGraph.getEdgeData().map((edge) => edge.id))).not.toContain("stroke:Customer:Person");
});

test("the cup on trial opens toward the broader kind, clear of it, and the line stops at its back; for 'is one of' the line runs in", async ({ page }) => {
  await open(page, "definitions");
  await page.getByRole("button", { name: "⊂", exact: true }).click();
  const cup = (id: string) => page.evaluate((id) => {
    const graph = (window as unknown as { __marksGraph: Graph }).__marksGraph, edge = graph.context.element.getElement(id);
    const [cx, cy] = graph.getElementPosition(id.split(":").at(-1)!), off = (at: unknown[]) => Math.hypot(Number(at.at(-2)) - cx, Number(at.at(-1)) - cy);
    const head = edge.getShape("head").attributes.d as unknown as unknown[][], line = edge.getShape("key").attributes.d as unknown as unknown[][];
    return { steps: head.length, arms: [off(head[0]), off(head.at(-1)!)], back: off(head[1]), line: off(line.at(-1)!) };
  }, id);
  await expect.poll(async () => (await cup("stroke:Customer:Person")).steps).toBe(4);
  const { arms, back, line } = await cup("stroke:Customer:Person"), rim = MARK.diameter / 2, { length, gap } = LINE.head.cup;
  for (const arm of arms) { expect(arm).toBeGreaterThan(rim + 2); expect(arm).toBeLessThan(back); }
  expect(line).toBeCloseTo(rim + gap + length, 0);
  await page.getByRole("button", { name: "every sign", exact: true }).click();
  await expect.poll(async () => (await cup("stroke:i1:i2").catch(() => null))?.line ?? 0).toBeCloseTo(rim + gap, 0);
});

test("changing what is inside a square leaves nothing of the last behind", async ({ page }) => {
  await open(page, "things");
  const inside = () => page.evaluate(() => {
    const square = (window as unknown as { __marksGraph: Graph }).__marksGraph.context.element.getElement("r:customer");
    return { rules: Boolean(square.getShape("rules")), words: [0, 1, 2, 3].filter((i) => square.getShape(`word-${i}`)).length, name: square.getShape("label").attributes.x };
  });
  await expect.poll(inside).toMatchObject({ rules: true, words: 4 });
  await page.getByRole("button", { name: "ruled", exact: true }).click();
  await expect.poll(inside).toEqual({ rules: true, words: 0, name: 0 });
  await page.getByRole("button", { name: "plain", exact: true }).click();
  await expect.poll(inside).toEqual({ rules: false, words: 0, name: 0 });
});
