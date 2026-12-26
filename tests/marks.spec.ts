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

test("a second edge is for a kind whose narrower kinds alone are recorded; it is unbroken, and stays when selected", async ({ page }) => {
  expect([markLook("concept", { through: true }), markLook("concept"), markLook("concept", { recorded: false })].map((look) => [look.edge, look.double])).toEqual([[null, true], [null, false], ["dotted", false]]);
  expect(markLook("thing", { through: true }).double).toBe(false);
  await open(page, "definitions");
  const inner = (id: string) => page.evaluate((id) => { const shape = (window as unknown as { __marksGraph: Graph }).__marksGraph.context.element.getElement(id).getShape("inner"); return shape && { r: shape.attributes.r, width: shape.attributes.lineWidth }; }, id);
  const drawn = (await inner("Person")) as { r: number; width: number };
  expect(drawn.width).toBe(MARK.edge / 2);
  // Clear of the first edge, and very near it.
  const gap = MARK.diameter / 2 - MARK.edge / 2 - (drawn.r + drawn.width / 2);
  expect(gap).toBeCloseTo(MARK.inner.gap, 5);
  for (const id of ["Customer", "Label"]) expect(await inner(id), id).toBeFalsy();
  const mark = await at(page, "Person");
  await page.mouse.click(mark.x, mark.y);
  await expect(page.locator('.ants__mark[d^="M"]')).toBeVisible();
  expect(await inner("Person")).toEqual(drawn);
});

test("in light and dark every border is the grey of the lines; in black it is brighter", async ({ page }) => {
  await page.goto("/controls#marks");
  const greys = await page.evaluate(async () => {
    const at = (path: string) => import(/* @vite-ignore */ path), [{ MATTER, sceneMark, sceneStroke }, { markLook, lineLook }, { LINE }, { premixedInk }] = await Promise.all(["/src/canvas/scene.ts", "/src/design/language.ts", "/src/design/sizes.ts", "/src/design/ink.ts"].map(at));
    return Object.fromEntries(["light", "dark", "black"].map((room) => {
      const matter = MATTER[room], painted = ({ ink, strength }: { ink: string; strength: number }) => premixedInk(ink, matter.field, strength);
      const marks = [markLook("concept"), markLook("concept", { through: true }), markLook("concept", { recorded: false }), markLook("table")].map((look: unknown) => sceneMark("m", { x: 0, y: 0 }, "a", look, matter));
      return [room, { line: painted(sceneStroke("l", "a", "b", lineLook("link"), matter, null, LINE.strength)), borders: [...new Set([...marks.map(({ edge }) => painted(edge)), painted(marks[1].inner)])] }];
    }));
  }) as Record<string, { line: string; borders: string[] }>;
  for (const room of ["light", "dark"]) expect(greys[room].borders, room).toEqual([greys[room].line]);
  expect(greys.black.borders).toHaveLength(1);
  expect(greys.black.borders[0]).not.toBe(greys.black.line);
});

test("an arrowhead only for a declared direction; a cup for kinds", () => {
  expect([lineLook("is a kind of").head, lineLook("is one of").head]).toEqual(["subset", "member"]);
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
  const face = (holds: string[], name = "Customer") => page.evaluate(async ({ holds, name }) => {
    const module = "/src/canvas/squareFace.ts";
    const { squareFace } = await import(/* @vite-ignore */ module) as typeof import("../src/canvas/squareFace");
    return squareFace("listed", name, holds);
  }, { holds, name });
  expect((await face(["a", "b", "c", "d"])).words.map((word) => word.text)).toEqual(["a", "b", "c", "d"]);
  const cut = await face(["a", "Theodor-Heuss-Straße 34, Stuttgart", "c", "d", "e"]);
  expect(cut.words.map((word) => word.text)).toEqual(["a", expect.stringMatching(/^Theodor.*…$/), "c", "+ 2 more"]);
  for (const { place, rules, words, width, height } of [cut, await face(["a"]), await face(["id", "name"], "t"), await face(["x"], "A table of some length")]) {
    // One face for all of it.
    expect(place!.family).toContain("Red Hat Mono");
    // Two rooms: the name in the middle of its own, the fields as far from the rule as from the bottom edge.
    expect(place!.size).toBe(FACE.size);
    const rows = words.map((word) => word.at.y);
    for (let i = 1; i < rows.length; i++) expect(rows[i] - rows[i - 1]).toBeCloseTo(FACE.step);
    expect(rules).toHaveLength(1);
    const rule = rules[0][0].y;
    expect([place!.y + height / 2, rule - place!.y]).toEqual([FACE.top, FACE.top]);
    expect([rows[0] - rule, height / 2 - rows.at(-1)!]).toEqual([FACE.top, FACE.top]);
    expect(width).toBeLessThanOrEqual(FACE.widest);
  }
  // As wide as the widest of its words and no wider, so a longer one makes it wider.
  const [short, long] = [await face(["a"], "t"), await face(["a_much_longer_name"], "t")];
  expect(short.width).toBe(FACE.narrowest);
  expect(long.width).toBeGreaterThan(short.width);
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
  expect(markLookToday(false)).toEqual({ shape: "round", body: "solid", edge: null, double: false, face: "plain" });
  expect(markLookToday(true)).toEqual({ shape: "round", body: "open", edge: null, double: false, face: "plain" });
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
/** A drawing as the canvas is handed it, with nothing looked at unless said. */
const scene = (page: Page, looking: { hovered?: string; selected?: string; opened?: string; names?: boolean; glow?: boolean; grooves?: boolean } = {}) => page.evaluate(async (looking) => {
  const [drawing, roles] = ["/src/ontology/drawing.ts", "/src/canvas/scene.ts"];
  const { drawScene } = await import(/* @vite-ignore */ drawing) as typeof import("../src/ontology/drawing");
  const { MATTER } = await import(/* @vite-ignore */ roles) as typeof import("../src/canvas/scene");
  const { hovered = null, selected = null, opened = null, names = true, glow = false, grooves = false } = looking;
  const link = (id: string, from: string, to: string) => ({ id, from, to, is: "link" as const, name: id });
  const drawn = drawScene({
    items: [{ id: "A", is: "concept", name: "A", note: "12", at: [0, 0] }, { id: "B", is: "concept", name: "B", note: "3", at: [400, 0] }, { id: "C", is: "concept", name: "C", at: [0, 400] }],
    joins: [link("one", "A", "B"), link("two", "B", "A"), link("three", "A", "B"), { id: "kind", from: "A", to: "B", is: "is a kind of" }, link("alone", "A", "C")],
  }, { positions: new Map(), hovered, selected, opened, names, glow, grooves, subjects: { hovered, selected }, memory: new Map(), settling: new Set(), matter: MATTER.black });
  const said = drawn.scene.lines.flatMap((line) => line.kind === "stroke" || !line.shown ? [] : [line.text]).sort();
  return { said, strokes: drawn.scene.lines.flatMap((line) => line.kind === "stroke" ? [{ from: line.from, to: line.to, head: line.head, aside: line.aside }] : []),
    notes: drawn.scene.marks.filter((mark) => mark.noteShown).map((mark) => mark.id), strengths: [...new Set(drawn.scene.lines.flatMap((line) => line.kind === "stroke" ? [line.strength] : []))],
    fills: drawn.scene.marks.map((mark) => mark.fill), shines: drawn.scene.marks.map((mark) => mark.shine), edges: drawn.scene.marks.map((mark) => mark.edge?.strength), alone: drawn.scene.lines.find((line) => line.id === "name:alone" && line.kind !== "stroke")! as { station: { share: number } } };
}, looking);

test("several links between two share one line and are counted on it until one looks; an 'is a kind of' keeps its own, beside", async ({ page }) => {
  await page.goto("/controls#marks");
  const rest = await scene(page);
  expect(rest.said).toEqual(["3 links", "alone"]);
  // They go both ways, so the line they share points neither way.
  expect(rest.strokes.map(({ head }) => head)).toEqual([null, "subset", "open"]);
  expect(rest.strokes[0].aside).toBe(-rest.strokes[1].aside!);
  expect((await scene(page, { selected: "A" })).said).toEqual(["alone", "one", "three", "two"]);
  expect((await scene(page, { selected: "name:two" })).said).toEqual(["alone", "one", "three", "two"]);
  expect((await scene(page, { opened: "count:name:one" })).said).toEqual(["alone", "one", "three", "two"]);
});

test("names stay on lines, or wait until one looks; either way they come to the mark that is looked at", async ({ page }) => {
  await page.goto("/controls#marks");
  expect((await scene(page)).alone.station.share).toBe(0.5);
  expect((await scene(page, { hovered: "A" })).alone.station.share).toBeLessThan(0.3);
  expect((await scene(page, { hovered: "C" })).alone.station.share).toBeGreaterThan(0.7);
  expect((await scene(page, { names: false })).said).toEqual([]);
  expect((await scene(page, { names: false, hovered: "C" })).said).toEqual(["alone"]);
  expect((await scene(page)).strengths).toEqual([LINE.strength]);
});

test("what is known of a mark's data is in mono, as near to a name of two lines as to one of one", async ({ page }) => {
  await page.goto("/controls#marks");
  const [one, two, fits] = await page.evaluate(async () => {
    const at = (path: string) => import(/* @vite-ignore */ path), [{ noteDrop, noteFits }] = await Promise.all(["/src/canvas/text.ts"].map(at));
    return [noteDrop("Person"), noteDrop("Administrative\nSubdivision"), ["Person", "Administrative\nSubdivision"].map((name) => noteFits("not connected", name))] as const;
  });
  expect(two - one).toBeCloseTo(MARK.name.size * MARK.name.leading / 2, 5);
  expect(fits).toEqual([true, true]);
  await open(page, "definitions");
  const words = await page.evaluate(() => { const { fontFamily, fontSize } = (window as unknown as { __marksGraph: { context: { element: { getElement: (id: string) => { getShape: (name: string) => { attributes: { fontFamily: string; fontSize: number } } } } } } }).__marksGraph.context.element.getElement("Label").getShape("words").attributes; return { fontFamily, fontSize }; });
  expect(words.fontFamily).toContain("Mono");
  expect(words.fontSize).toBe(MARK.note.size);
});

test("what is known of a mark stands under its name only while one looks at it; the field inside it warms, and its neighbours' a little if that is asked for", async ({ page }) => {
  await page.goto("/controls#marks");
  expect((await scene(page)).notes).toEqual([]);
  expect((await scene(page, { hovered: "A" })).notes).toEqual(["A"]);
  expect((await scene(page, { hovered: "A", selected: "B" })).notes).toEqual(["A", "B"]);
  const grey = (fill: string) => parseInt(fill.replace("#", "").slice(0, 2), 16), [rest, looked] = [(await scene(page)).fills.map(grey), (await scene(page, { hovered: "B", glow: true })).fills.map(grey)];
  expect(new Set(rest)).toEqual(new Set([0]));
  // B, then A one step away, then C at two. None of it near a solid mark.
  expect(looked[1]).toBeGreaterThan(looked[0]);
  expect(looked[0]).toBeGreaterThan(looked[2]);
  expect(looked[1]).toBeLessThan(60);
  // Not asked for: B as lit as before, and nothing else.
  expect((await scene(page, { hovered: "B" })).fills.map(grey)).toEqual([rest[0], looked[1], rest[2]]);
  // Selected is dots and no light, with the pointer on it or not; another one pointed at has its light.
  expect((await scene(page, { selected: "B" })).fills.map(grey)).toEqual(rest);
  expect((await scene(page, { selected: "B", hovered: "B" })).fills.map(grey)).toEqual(rest);
  expect((await scene(page, { selected: "B", hovered: "A", glow: true })).fills.map(grey)[1]).toBe(rest[1]);
  expect((await scene(page, { selected: "B", hovered: "A" })).fills.map(grey)).toEqual([looked[1], rest[1], rest[2]]);
  // With grooves, hidden for now, a disc shines by the same light: most where one points, and not at all where that is selected.
  const shines = async (looking: Parameters<typeof scene>[1]) => (await scene(page, { ...looking, grooves: true })).shines;
  expect((await scene(page, { hovered: "B", glow: true })).shines).toEqual([0, 0, 0]);
  expect(await shines({})).toEqual([0, 0, 0]);
  const [a, b, c] = await shines({ hovered: "B", glow: true });
  expect(b).toBeGreaterThan(a); expect(a).toBeGreaterThan(c); expect(c).toBeGreaterThan(0);
  expect(await shines({ hovered: "B" })).toEqual([0, b, 0]);
  expect(await shines({ hovered: "B", selected: "B" })).toEqual([0, 0, 0]);
  // The light is inside: no border changes with it.
  expect((await scene(page, { hovered: "B", glow: true })).edges).toEqual((await scene(page)).edges);
  // Its lines are named all the same.
  expect((await scene(page, { hovered: "B", names: false })).said).toEqual((await scene(page, { hovered: "B", names: false, glow: true })).said);
});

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

test("with folding off, everything on the page stands open and nothing offers to fold", async ({ page }) => {
  await open(page, "things");
  expect(await ids(page)).toContain("line1");
  await expect(page.getByRole("group", { name: "folded items" })).toHaveCount(0);
});

/**
 * G lifts a name by half of what the font measures over its line's height, and
 * that is each machine's own: about 3px for a 9px name on a Mac. So the font
 * is made to measure as tall as any, and names must stand where they are put.
 */
for (const taller of [1, 1.4, 2]) test(`names stand where they are put, whatever height the font is said to have: ${taller}`, async ({ page }) => {
  await open(page, "things");
  await page.evaluate(async (taller) => {
    const source = await (await fetch("/src/g6/fonts.ts")).text(), at = /from "([^"]*antv_g\.js[^"]*)"/.exec(source)![1], { runtime } = await import(/* @vite-ignore */ at);
    const real = runtime.textService.measureFont.bind(runtime.textService);
    runtime.textService.measureFont = (...args: unknown[]) => { const said = real(...args); return { ...said, fontSize: said.fontSize * taller }; };
    document.fonts.dispatchEvent(new Event("loadingdone"));
  }, taller);
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => {
    type Text = { attributes: Record<string, unknown>; getBounds: () => void; parsedStyle: { metrics: { height: number; lineHeight: number; lines: string[] } }; getShape: (name: string) => Text };
    const graph = (window as unknown as { __marksGraph: Graph }).__marksGraph, element = (id: string) => graph.context.element.getElement(id) as unknown as { getShape: (name: string) => Text | undefined };
    // The middle of the first line, as G's canvas draws it.
    const first = (text: Text) => { text.getBounds(); const { height, lineHeight } = text.parsedStyle.metrics; return Number(text.attributes.y ?? 0) + Number(text.attributes.dy ?? 0) - height / 2 + lineHeight / 2; };
    return graph.getNodeData().map(({ id }) => {
      const label = element(id).getShape("label")!, text = label.getShape("text"), at = first(text), { lineHeight, lines, height } = text.parsedStyle.metrics, rows: number[] = [];
      for (let i = 0; i < 4; i++) { const word = element(id).getShape(`word-${i}`); if (word) rows.push(first(word)); }
      // For several lines, the middle of all of them.
      return { id, asked: Number(label.attributes.y ?? 0), dy: text.attributes.dy, name: Number(label.attributes.y ?? 0) + at + (lines.length - 1) * lineHeight / 2, rows, over: height - lines.length * lineHeight };
    });
  });
  const squares = seen.filter(({ rows }) => rows.length), discs = seen.filter(({ rows }) => !rows.length);
  expect(squares.length).toBeGreaterThan(0);
  if (taller > 1) expect(Math.max(...seen.map(({ over }) => over))).toBeGreaterThan(2);
  for (const { id, name, rows } of squares) [name, ...rows].forEach((at, i, all) => { if (i) expect(Math.abs(at - all[i - 1] - (i === 1 ? 2 * FACE.top : FACE.step)), `${id} line ${i}`).toBeLessThan(0.7); });
  for (const { id, name, asked } of discs) expect(Math.abs(name - asked), id).toBeLessThan(0.1);
});

test("pressing a bead opens the item in place, with its two lines", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("ki.source.folding", "on"));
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
  await page.addInitScript(() => window.localStorage.setItem("ki.source.folding", "on"));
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

for (const [id, shape] of [["leonie", "round"], ["r:customer", "square"]] as const) {
  test(`selecting a ${shape} mark turns its own edge to dots, in its shape, with no second edge`, async ({ page }) => {
    await open(page, "things");
    const mark = await at(page, id);
    await page.mouse.click(mark.x, mark.y);
    const ring = page.locator('.ants__mark[d^="M"]');
    await expect(ring).toBeVisible();
    const scale = await zoom(page);
    const size = await page.evaluate((id) => [(window as unknown as { __marksGraph: Graph }).__marksGraph.getNodeData(id).style.size].flat(), id);
    await expect.poll(async () => (await ring.evaluate((path: SVGPathElement) => path.getBBox().width)) / scale).toBeCloseTo(size[0], 0);
    await expect.poll(async () => (await ring.evaluate((path: SVGPathElement) => path.getBBox().height)) / scale).toBeCloseTo(size.at(-1)!, 0);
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

test("an arrowhead points at the end its line goes to", async ({ page }) => {
  await open(page, "definitions");
  const tipToMark = await page.evaluate(() => {
    const graph = (window as unknown as { __marksGraph: Graph }).__marksGraph, path = graph.context.element.getElement("stroke:Customer:Invoice").getShape("head").attributes.d as unknown as (string | number)[][];
    const [cx, cy] = graph.getElementPosition("Invoice"), [, x, y] = path[1] as [string, number, number];
    return Math.hypot(x - cx, y - cy);
  });
  expect(Math.abs(tipToMark - MARK.diameter / 2)).toBeLessThan(1.5);
});

/** A cup as drawn: how long and wide it is, how far each arm ends from its mark's edge, and how far the line's end is from the middle of its back. */
const cup = (page: Page, id: string) => page.evaluate((id) => {
  const graph = (window as unknown as { __marksGraph: Graph }).__marksGraph, edge = graph.context.element.getElement(id);
  type At = [number, number];
  const between = (a: At, b: At) => Math.hypot(a[0] - b[0], a[1] - b[1]), middle = (a: At, b: At): At => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const points = (shape: string) => (edge.getShape(shape).attributes.d as unknown as unknown[][]).map((step) => [Number(step.at(-2)), Number(step.at(-1))] as At);
  const [cx, cy] = graph.getElementPosition(id.split(":").at(-1)!), [one, turnOne, turnTwo, two] = points("head"), line = points("key");
  const mouth = middle(one, two), turn = middle(turnOne, turnTwo), round = between(turnOne, turnTwo) / 2;
  // The way the line goes: its cup may have no straight part to tell it by.
  const [before, end] = line.slice(-2), leg = between(before, end);
  const back: At = [turn[0] - (end[0] - before[0]) / leg * round, turn[1] - (end[1] - before[1]) / leg * round];
  return { length: between(mouth, back), width: between(turnOne, turnTwo), arms: [between(one, [cx, cy]), between(two, [cx, cy])], mouth: between(mouth, [cx, cy]), back: between(back, [cx, cy]),
    join: between(line.at(-1)!, back), lineEnd: between(line.at(-1)!, [cx, cy]), widths: [edge.getShape("head").attributes.lineWidth, edge.getShape("key").attributes.lineWidth] };
}, id);

/** Twice as wide as it is long, both arms on the edge of the mark, open toward it, and the line on the middle of its back. */
function expectJoined(drawn: Awaited<ReturnType<typeof cup>>, where: string) {
  expect(drawn.length, `${where}: length`).toBeCloseTo(LINE.head.cup.width / 2, 1);
  expect(drawn.width, `${where}: width`).toBeCloseTo(LINE.head.cup.width, 1);
  for (const arm of drawn.arms) expect(Math.abs(arm - MARK.diameter / 2), `${where}: an arm and the edge`).toBeLessThan(0.1);
  expect(drawn.join, `${where}: the line and the back`).toBeLessThan(0.1);
  expect(drawn.mouth, `${where}: opens toward the mark`).toBeLessThan(drawn.back);
}

test("a cup is twice as wide as it is long, its arms end on the broader kind's edge, and its line on the middle of its back; for 'is one of' the line runs in", async ({ page }) => {
  await open(page, "definitions");
  await expect.poll(async () => (await cup(page, "stroke:Customer:Person")).join).toBeLessThan(0.1);
  for (const id of ["stroke:Customer:Person", "stroke:Employee:Person"]) {
    const drawn = await cup(page, id);
    expectJoined(drawn, id);
    expect(drawn.widths[0]).toBe(drawn.widths[1]);
  }
  await page.getByRole("button", { name: "every sign", exact: true }).click();
  await expect.poll(async () => (await cup(page, "stroke:i1:i2").catch(() => null))?.lineEnd ?? 0).toBeCloseTo(MARK.diameter / 2, 0);
});

test("a cup stays joined to its line and its mark at every angle, while either mark is dragged", async ({ page }) => {
  await open(page, "definitions");
  for (const [dragged, id] of [["Customer", "stroke:Customer:Person"], ["Person", "stroke:Employee:Person"]]) {
    // `open` waits for the zoom; the press needs the mark itself to stand still.
    let start = await at(page, dragged);
    await expect.poll(async () => { const now = await at(page, dragged), still = Math.hypot(now.x - start.x, now.y - start.y) < 0.01; start = now; return still; }, { intervals: [250] }).toBe(true);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const angle = degrees * Math.PI / 180;
      await page.mouse.move(start.x + 70 * Math.cos(angle), start.y + 70 * Math.sin(angle), { steps: 8 });
      // Measured where the mark has got to, not where it was before the canvas took the movement in.
      await expect.poll(async () => { const now = await at(page, dragged); return Math.hypot(now.x - start.x - 70 * Math.cos(angle), now.y - start.y - 70 * Math.sin(angle)); }, { message: `${dragged} follows the pointer` }).toBeLessThan(10);
      expectJoined(await cup(page, id), `${dragged} at ${degrees} degrees`);
    }
    await page.mouse.up();
  }
});

test("a cup's arms meet its mark's edge at every angle, and on a line set aside from the middle", async ({ page }) => {
  await page.goto("/controls#marks");
  const off = await page.evaluate(async ({ radius, half }) => {
    const module = "/src/g6/line.ts";
    const { cupStands } = await import(/* @vite-ignore */ module) as typeof import("../src/g6/line");
    let worst = 0;
    for (let degrees = 0; degrees < 360; degrees += 5) for (const aside of [-8, 0, 8]) {
      const angle = degrees * Math.PI / 180, ux = Math.cos(angle), uy = Math.sin(angle), dx = -uy * aside, dy = ux * aside;
      const tip: [number, number] = [-ux * radius + dx, -uy * radius + dy], from: [number, number] = [-ux * 200 + dx, -uy * 200 + dy];
      const { arms } = cupStands(from, tip, { at: [0, 0], radius });
      [half, -half].forEach((across, i) => { worst = Math.max(worst, Math.abs(Math.hypot(tip[0] - ux * arms[i] - uy * across, tip[1] - uy * arms[i] + ux * across) - radius)); });
    }
    return worst;
  }, { radius: MARK.diameter / 2, half: LINE.head.cup.width / 2 });
  expect(off).toBeLessThan(1e-6);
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

test("letters past basic Latin are drawn in KI's own faces, not the machine's", async ({ page }) => {
  await page.goto("/controls#marks");
  const loaded = await page.evaluate(async () => {
    const got: Record<string, number> = {};
    for (const font of ['400 11px Jost', '500 11px Jost', '600 11px Jost', '400 9px "Red Hat Mono"']) for (const letter of "a\u015f\u011f\u0130\u0142") got[`${font} ${letter}`] = (await document.fonts.load(font, letter)).length;
    return got;
  });
  for (const [what, faces] of Object.entries(loaded)) expect(faces, what).toBeGreaterThan(0);
});
