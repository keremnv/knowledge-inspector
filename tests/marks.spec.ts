/**
 * The register of signals (src/design/language.ts), and the page that draws it
 * with the application's renderer (/controls#marks).
 */
import { expect, test, type Page } from "@playwright/test";
import { beadNameStation } from "../src/canvas/lineNames";
import { lineLook, markLook, markLookToday, type MarkMeaning } from "../src/design/language";
import { BEAD, LINE, LINE_NAME, MARK, SELECTION } from "../src/design/sizes";

test("round is meaning and square is storage; an outline is a kind and a solid mark one of them", () => {
  const looks = (["concept", "thing", "table", "row"] as MarkMeaning[]).map((meaning) => { const { shape, body } = markLook(meaning); return `${shape} ${body}`; });
  expect(looks).toEqual(["round outline", "round solid", "square outline", "square solid"]);
});

test("dashed says one thing, on a mark and on a line; only a kind can be dashed", () => {
  expect(markLook("concept", { recorded: false }).edge).toEqual(lineLook("unverified reference").pattern);
  expect(markLook("concept").edge).toBeNull();
  expect(markLook("thing", { recorded: false }).edge).toBeNull();
});

test("only 'is a kind of' has a form of its own", () => {
  expect(lineLook("is a kind of").form).toBe("tapered");
  for (const meaning of ["reference", "link", "mapping"] as const) expect(lineLook(meaning)).toEqual({ form: "even", pattern: null });
});

test("a square has the area of a disc", () => {
  expect(Math.abs(MARK.side ** 2 / (Math.PI * (MARK.diameter / 2) ** 2) - 1)).toBeLessThan(0.02);
});

test("the Source workspace's marks have not changed yet", () => {
  expect(markLookToday(false)).toEqual({ shape: "round", body: "solid", edge: null });
  expect(markLookToday(true)).toEqual({ shape: "round", body: "open", edge: null });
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
  expect(lines).toEqual(expect.arrayContaining(["stroke:invoice:line1", "stroke:line1:balls"]));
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
  test(`selecting a ${shape} mark puts dots outside it, in its shape, and leaves the mark solid`, async ({ page }) => {
    await open(page, "things");
    const mark = await at(page, id);
    await page.mouse.click(mark.x, mark.y);
    const ring = page.locator(".ants__mark");
    await expect(ring).toBeVisible();
    const scale = await zoom(page);
    await expect.poll(async () => (await ring.evaluate((path: SVGPathElement) => path.getBBox().width)) / scale).toBeCloseTo(size + 2 * SELECTION.clear, 0);
    expect(await ring.evaluate((path) => /A/.test(path.getAttribute("d")!) ? "round" : "square")).toBe(shape);
    const body = await page.evaluate((id) => (window as unknown as { __marksGraph: Graph }).__marksGraph.context.element.getElement(id).getShape("key").attributes, id);
    expect(body.lineWidth).toBe(0);
  });
}

test("a tapered line is wide at the broader kind, and can be said in words instead", async ({ page }) => {
  await open(page, "definitions");
  const widths = await page.evaluate(() => {
    const path = (window as unknown as { __marksGraph: Graph }).__marksGraph.context.element.getElement("stroke:Customer:Person").getShape("key").attributes.d as unknown;
    const points = (typeof path === "string" ? [...path.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])])
      : (path as (string | number)[][]).filter((step) => step.length === 3).map((step) => [Number(step[1]), Number(step[2])]));
    const across = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    return { narrower: across(points[0], points[3]), broader: across(points[1], points[2]) };
  });
  expect(widths.narrower).toBeCloseTo(LINE.taper.from, 1);
  expect(widths.broader).toBeCloseTo(LINE.taper.to, 1);
  await page.getByRole("button", { name: "words", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __marksGraph: Graph }).__marksGraph.getEdgeData().map((edge) => edge.id))).not.toContain("stroke:Customer:Person");
});
