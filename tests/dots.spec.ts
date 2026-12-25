/**
 * An edge of dots (src/canvas/dots.ts), and what a person sees when a mark that
 * is dotted at rest is selected and left: nothing may jump, however it is timed.
 */
import { expect, test, type Page } from "@playwright/test";
import { dotsOf, dotsPath, restingPlace, settle, travel, type Outline, type Travel } from "../src/canvas/dots";
import { DOTS, MARK, SELECTION } from "../src/design/sizes";

const places = (path: string) => [...path.matchAll(/M(-?[\d.]+) (-?[\d.]+)h/g)].map((m) => [Number(m[1]), Number(m[2])]);
const middle = { x: 0, y: 0 };

const DISC: Outline = { shape: "round", width: MARK.diameter, height: MARK.diameter }, SQUARE: Outline = { shape: "square", width: MARK.side, height: MARK.side };
/** A table drawn round its words is hardly ever as wide as it is high. */
const WIDE: Outline = { shape: "square", width: 94, height: 62 };

test("dots are evenly spaced, near the gap asked for, and a square has one on each corner", () => {
  for (const outline of [DISC, SQUARE, WIDE]) {
    const { count } = dotsOf(outline), at = places(dotsPath(outline, middle));
    expect(at).toHaveLength(count);
    const gaps = at.map(([x, y], i) => { const [a, b] = at[(i + 1) % count]; return Math.hypot(a - x, b - y); });
    for (const gap of gaps) expect(Math.abs(gap - DOTS.gap)).toBeLessThan(0.25);
    if (outline.shape === "square") for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) expect(at).toContainEqual([x * outline.width / 2, y * outline.height / 2]);
  }
});

test("a whole number of gaps along, dots stand where they stood", () => {
  for (const outline of [DISC, SQUARE, WIDE]) {
    const sorted = (gone: number) => places(dotsPath(outline, middle, 1, gone)).map((at) => at.map((n) => Math.round(n * 100)).join()).sort();
    expect(sorted(7)).toEqual(sorted(0));
    expect(sorted(7.5)).not.toEqual(sorted(0));
  }
});

test("dots never go back, and stop on a resting place without a jump", () => {
  const cruise = SELECTION.speed / DOTS.gap;
  // Left at every moment, from the first frame on, and on slow and fast screens.
  for (const frame of [1 / 30, 1 / 60, 1 / 120]) for (let held = 0; held < 1.5; held += 0.037) {
    let now: Travel = { at: 0, speed: 0 };
    for (let t = 0; t < held; t += frame) {
      const next = travel(now, frame, cruise);
      expect(next.at).toBeGreaterThanOrEqual(now.at);
      now = next;
    }
    const rest = restingPlace(now, cruise);
    expect(Number.isInteger(rest)).toBe(true);
    let frames = 0;
    while (now.at !== rest) {
      const next = settle(now, frame, cruise, rest);
      expect(next.at).toBeGreaterThanOrEqual(now.at - 1e-9);
      expect(next.speed).toBeLessThanOrEqual(cruise + 1e-9);
      // The last step onto the resting place is one nobody can see.
      if (next.at === rest) expect((rest - now.at) * DOTS.gap).toBeLessThan(0.4);
      now = next;
      expect(++frames * frame).toBeLessThan(1.4);
    }
  }
});

test("for now they go at one speed: no picking it up, no losing it", () => {
  const cruise = SELECTION.speed / DOTS.gap, frame = 1 / 60;
  const first = travel({ at: 0, speed: 0 }, frame, cruise);
  expect(first.at).toBeCloseTo(cruise * frame, 9);
  const left = settle({ at: 3.4, speed: cruise }, frame, cruise, 4);
  expect(left.at - 3.4).toBeCloseTo(cruise * frame, 9);
  // A frame of no time at all moves nothing.
  expect(travel(first, 0, cruise).at).toBe(first.at);
});

type Graph = { getNodeData: () => { id: string }[]; getElementPosition: (id: string) => number[]; getViewportByCanvas: (at: number[]) => number[];
  context: { element: { getElement: (id: string) => { getShape: (name: string) => unknown } } } };

/** The definitions drawing, with `Label` dotted at rest, and time that passes only when told to. */
async function open(page: Page) {
  await page.clock.install();
  await page.goto("/controls#marks");
  await page.getByRole("button", { name: "definitions", exact: true }).click();
  await expect.poll(async () => { await page.clock.runFor(50); return page.evaluate(() => {
    const graph = (window as unknown as { __marksGraph?: Graph }).__marksGraph;
    return Boolean(graph?.getNodeData().some((node) => node.id === "Label") && graph.context.element.getElement("Label")?.getShape("dots"));
  }); }).toBe(true);
  await page.clock.runFor(1500);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  return page.evaluate(() => {
    const graph = (window as unknown as { __marksGraph: Graph }).__marksGraph, host = document.querySelector(".world__surface")!.getBoundingClientRect();
    const [x, y] = graph.getViewportByCanvas(graph.getElementPosition("Label"));
    return { x: x + host.x, y: y + host.y };
  });
}
/** Who draws its dots now, and where the overlay's first one is. */
const hands = (page: Page) => page.evaluate(() => {
  const ring = [...document.querySelectorAll<SVGPathElement>(".ants__mark")].find((path) => path.getAttribute("d") && path.style.visibility !== "hidden");
  const canvas = Boolean((window as unknown as { __marksGraph: Graph }).__marksGraph.context.element.getElement("Label").getShape("dots"));
  const first = ring?.getAttribute("d")?.match(/M(-?[\d.]+) (-?[\d.]+)/);
  return { canvas, ring: Boolean(ring), strength: Number(ring?.style.strokeOpacity ?? 0), first: first ? [Number(first[1]), Number(first[2])] : null };
});

test("a dotted mark is selected and left without its dots jumping, doubling or going missing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const at = await open(page);
  expect(await hands(page)).toMatchObject({ canvas: true, ring: false });
  await page.mouse.move(at.x, at.y + 12);
  await page.clock.runFor(100);
  await page.mouse.down(); await page.mouse.up();
  const start = await hands(page);
  let last: number[] | null = null, both = 0;
  /** How far round from the first dot's place at rest, in gaps: whole when every dot is on one the canvas draws. */
  const { count } = dotsOf(DISC), host = (await page.locator(".world__surface").boundingBox())!;
  const gapsRound = ([x, y]: number[]) => Math.atan2(-(y - (at.y - host.y)), x - (at.x - host.x)) / (2 * Math.PI) * count;
  const watch = async (frames: number, until: () => Promise<boolean> = async () => false) => {
    for (let i = 0; i < frames; i++) {
      const now = await hands(page);
      expect(now.canvas || now.ring, `frame ${i}: ${JSON.stringify(now)}`).toBe(true);
      // Both is the moment after the canvas was told and before it paints: once, with every dot at rest under its other.
      both = now.canvas && now.ring ? both + 1 : 0;
      expect(both, `frame ${i}: ${JSON.stringify(now)}`).toBeLessThan(2);
      if (both) expect(Math.abs(gapsRound(now.first!) - Math.round(gapsRound(now.first!)))).toBeLessThan(0.01);
      if (now.first && last) expect(Math.hypot(now.first[0] - last[0], now.first[1] - last[1])).toBeLessThan(0.6);
      last = now.first ?? last;
      if (await until()) return i;
      await page.clock.runFor(16);
    }
    return frames;
  };
  // The first dot is where the canvas had it: at the mark's right.
  expect(start.first![1]).toBeCloseTo(at.y - host.y, 1);
  expect(start.strength).toBeLessThan(0.95);
  await watch(30);
  expect((await hands(page)).strength).toBe(1);
  // Left, and taken up again before the dots have stopped: they go on from where they are.
  const leave = async () => { await page.mouse.move(host.x + 12, host.y + host.height - 12); await page.mouse.down(); await page.mouse.up(); };
  await leave();
  await watch(6);
  await page.mouse.move(at.x, at.y + 12); await page.mouse.down(); await page.mouse.up();
  await watch(20);
  expect((await hands(page)).ring).toBe(true);
  await leave();
  expect(await watch(120, async () => (await hands(page)).canvas)).toBeLessThan(90);
  await page.clock.runFor(16);
  expect(await hands(page)).toMatchObject({ canvas: true, ring: false });
});

test("with less motion the dots stand still, larger, so what is selected can still be told", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const at = await open(page);
  await page.mouse.click(at.x, at.y + 12);
  await page.clock.runFor(300);
  const ring = page.locator('.ants__mark[d^="M"]'), look = () => ring.evaluate((path: SVGPathElement) => [path.getAttribute("d"), Number(path.style.strokeWidth)] as const);
  const before = await look();
  await page.clock.runFor(700);
  expect(await look()).toEqual(before);
  expect(before[1]).toBeGreaterThan(DOTS.size * 1.2);
});
