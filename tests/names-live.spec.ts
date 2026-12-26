/**
 * With a mark selected, the names of its lines stay at it (owner, 2026-12-23),
 * measured on the drawn canvas: on Source and on definitions, while the other
 * marks are pointed at and dragged.
 */
import { expect, test, type Page } from "@playwright/test";
import { UPSTREAM } from "./chinook-serve";
import { serveSource } from "./source-serve";

type Edge = { id: string; source: string; target: string; style: Record<string, unknown> };
type Graph = {
  getNodeData: () => { id: string }[]; getRelatedEdgesData: (id: string) => Edge[]; getElementPosition: (id: string) => number[]; getClientByCanvas: (at: number[]) => number[];
  context: { element: { getElement: (id: string) => { getShape: (name: string) => { getRenderBounds: () => { min: number[]; max: number[] } } } } };
};

const where = (page: Page, graph: string, id: string) => page.evaluate(([graph, id]) => {
  const g = (window as unknown as Record<string, Graph>)[graph]; return g.getClientByCanvas(g.getElementPosition(id)).slice(0, 2);
}, [graph, id]);
/** For each name showing on a line of this mark: how far its middle is from this mark, and from the other. */
const names = (page: Page, graph: string, mark: string) => page.evaluate(([graph, mark]) => {
  const g = (window as unknown as Record<string, Graph>)[graph];
  return Object.fromEntries(g.getRelatedEdgesData(mark).filter((edge) => edge.source !== edge.target && edge.style.labelText && Number(edge.style.labelOpacity) > 0).map((edge) => {
    const { min, max } = g.context.element.getElement(edge.id).getShape("label").getRenderBounds();
    const to = (id: string) => { const [x, y] = g.getElementPosition(id); return Math.hypot(x - (min[0] + max[0]) / 2, y - (min[1] + max[1]) / 2); };
    return [edge.id, { here: to(mark), there: to(edge.source === mark ? edge.target : edge.source) }];
  }));
}, [graph, mark]);

for (const { path, graph, mark, other } of [
  { path: "/source", graph: "__sourceSchemaGraph", mark: "table:Track", other: "table:Album" },
  { path: "/definitions", graph: "__definitionsGraph", mark: "Track", other: "Album" },
]) test(`${path}: the names of a selected mark's lines do not go to the marks at the other end`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}${path}`);
    await expect.poll(() => page.evaluate((graph) => (window as unknown as Record<string, Graph | undefined>)[graph]?.getNodeData().length ?? 0, graph)).toBeGreaterThan(5);
    let last = "", still = 0;
    await expect.poll(async () => { const now = (await where(page, graph, mark)).map(Math.round).join(); still = now === last ? still + 1 : 0; last = now; return still; }, { intervals: [150], timeout: 10_000 }).toBeGreaterThan(5);
    const drag = async (dx: number, dy: number, each: () => Promise<void> = async () => {}) => {
      const [x, y] = await where(page, graph, other);
      await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(140);
      for (let i = 1; i <= 8; i++) { await page.mouse.move(x + dx * i / 8, y + dy * i / 8); await each(); }
      await page.mouse.up(); await page.waitForTimeout(300);
    };
    // A line long enough that its two ends are different places.
    const [x, y] = await where(page, graph, mark), [ox, oy] = await where(page, graph, other), far = 130 / Math.hypot(ox - x, oy - y);
    await drag((ox - x) * far, (oy - y) * far);
    await page.mouse.click(x, y);
    await expect.poll(async () => Object.keys(await names(page, graph, mark)).length).toBeGreaterThan(3);
    await page.waitForTimeout(500);
    const base = await names(page, graph, mark);
    const held = async () => {
      for (const [id, { here, there }] of Object.entries(await names(page, graph, mark))) {
        expect(here, id).toBeLessThan(there + 3);
        if (base[id]) expect(Math.abs(here - base[id].here), id).toBeLessThan(1);
      }
    };
    expect(Object.values(base).some(({ here, there }) => here < there - 40)).toBe(true);
    const ends = await page.evaluate(([graph, mark]) => [...new Set((window as unknown as Record<string, Graph>)[graph].getRelatedEdgesData(mark).flatMap((edge) => [edge.source, edge.target]))].filter((id) => id !== mark), [graph, mark]);
    for (const end of ends) {
      const [ex, ey] = await where(page, graph, end);
      await page.mouse.move(ex, ey, { steps: 3 });
      await page.waitForTimeout(150);
      await held();
    }
    await drag(30, -20, held);
    await held();
  }, { readings: ["examples/chinook/ossie"] });
});
