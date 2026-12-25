/** The ways a canvas can be laid out (`src/ontology/layouts`): what each one promises, on the examples' own files. */
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { OssieDocuments } from "../src/api/ossie";
import { broaderOf, fromFiles, type Definitions } from "../src/ontology/definitions";
import { graphOf, LAYOUTS, layOut, whyNot, type LayoutName } from "../src/ontology/layouts";
import * as canvas from "../src/ontology/workingSet";

const CHARACTER = 4.8;
// How wide words are is measured on a page. Here every character is as wide as another, which mono's are.
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => ({ font: "", measureText: (text: string) => ({ width: text.length * CHARACTER, actualBoundingBoxAscent: 6, actualBoundingBoxDescent: 2, fontBoundingBoxAscent: 8, fontBoundingBoxDescent: 3 }) }) }) };

const files = new Map<string, Definitions>();
function definitions(path: string): Definitions {
  if (!files.has(path)) {
    const said = JSON.parse(execFileSync("python3", ["-c", "import json,sys; from adapters.ossie.documents import read_documents; print(json.dumps(read_documents([sys.argv[1]])))", path], { maxBuffer: 2 ** 26 }).toString()) as OssieDocuments;
    files.set(path, fromFiles(said.sets[0], false));
  }
  return files.get(path)!;
}
const CHINOOK = "examples/chinook/ossie", FLIGHTS = "examples/ossie/flights", SHOP = "examples/ossie/shop", MONDIAL = "examples/mondial/ossie", NPD = "examples/npd/ossie";

/** Two marks that touch, by name. */
function touching(all: Definitions, set: canvas.WorkingSet): string[] {
  const { box, ids } = graphOf(all, set), found: string[] = [];
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
    const p = set.at.get(a)!, q = set.at.get(b)!, x = Math.abs(p.x - q.x), y = Math.abs(p.y - q.y), round = canvas.tableOf(a) === null && canvas.tableOf(b) === null;
    if (round ? Math.hypot(x, y) < box(a).width : x < (box(a).width + box(b).width) / 2 && y < (box(a).height + box(b).height) / 2) found.push(`${a} ${b}`);
  }));
  return found;
}
const crossings = (all: Definitions, set: canvas.WorkingSet) => {
  const lines = [...new Map(canvas.drawingOf(all, set).joins.filter(({ from, to }) => from !== to).map(({ from, to }) => [[from, to].sort().join("|"), [from, to]])).values()];
  const side = (a: string, b: string, c: string) => { const [p, q, r] = [a, b, c].map((id) => set.at.get(id)!); return Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)); };
  return lines.reduce((sum, [a, b], i) => sum + lines.slice(i + 1).filter(([c, d]) => new Set([a, b, c, d]).size === 4 && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0).length, 0);
};

test("no arrangement lets two marks touch, and each gives the same picture every time", () => {
  for (const path of [CHINOOK, FLIGHTS, SHOP, MONDIAL, NPD]) {
    const all = definitions(path), began = canvas.start(all, 0.9), set = { ...began, selected: [...began.at.keys()][0] };
    for (const how of LAYOUTS) {
      if (whyNot(all, set, how)) continue;
      const laid = layOut(all, set, how, 0.9);
      expect(touching(all, laid), `${path} ${how}`).toEqual([]);
      expect([...layOut(all, set, how, 0.9).at], `${path} ${how}`).toEqual([...laid.at]);
      expect(laid.selected).toBe(set.selected);
    }
  }
});

test("tree stands every kind over its narrower ones, brings those that are not there, and draws nothing else", () => {
  for (const path of [CHINOOK, MONDIAL, NPD]) {
    const all = definitions(path), before = canvas.start(all, 0.9), set = layOut(all, before, "tree", 0.9);
    for (const id of set.at.keys()) for (const kind of broaderOf(all, id)) expect(set.at.get(kind)!.y, `${kind} over ${id}`).toBeLessThan(set.at.get(id)!.y);
    expect(new Set(canvas.drawingOf(all, set).joins.map((join) => join.is))).toEqual(new Set(["is a kind of"]));
    expect(canvas.drawingOf(all, { ...set, others: true }).joins.length).toBeGreaterThan(canvas.drawingOf(all, set).joins.length);
    // What it brought goes with it.
    expect([...layOut(all, set, "near", 0.9).at.keys()].sort()).toEqual([...before.at.keys()].sort());
  }
  expect(crossings(definitions(NPD), layOut(definitions(NPD), canvas.start(definitions(NPD), 0.9), "tree", 0.9))).toBe(0);
});

test("layers go left to right along every link, and none of these needs to cross", () => {
  for (const path of [CHINOOK, FLIGHTS, SHOP]) {
    const all = definitions(path), set = layOut(all, canvas.start(all, 0.9), "layers", 0.9);
    for (const { from, to } of canvas.drawingOf(all, set).joins) if (from !== to) expect(set.at.get(from)!.x, `${from} before ${to}`).toBeLessThan(set.at.get(to)!.x);
    expect(crossings(all, set), path).toBe(0);
  }
});

test("sides has types at the left and tables at the right, joined ones across from each other, and shows both gaps", () => {
  const all = definitions(CHINOOK), before = canvas.start(all, 0.9), set = layOut(all, before, "sides", 0.9), at = (id: string) => set.at.get(id)!;
  expect(set.at.size).toBe(23);
  for (const { from, to, is } of canvas.drawingOf(all, set).joins) { expect(is).toBe("mapping"); expect(at(from).x).toBeLessThan(at(to).x); expect(at(from).y).toBe(at(to).y); }
  const lefts = new Set([...set.at.keys()].filter((id) => canvas.tableOf(id) === null).map((id) => at(id).x)), rights = new Set([...set.at.keys()].filter((id) => canvas.tableOf(id) !== null).map((id) => at(id).x));
  expect([...lefts].filter((x) => rights.has(x))).toEqual([]);
  expect([...layOut(all, set, "layers", 0.9).at.keys()].sort()).toEqual([...before.at.keys()].sort());
  // One picked up since is a person's own, and stays.
  expect(layOut(all, canvas.move(set, new Map(), "table:Track"), "near", 0.9).at.has("table:Track")).toBe(true);
});

test("rings stand farther out the more lines away, round the selected one", () => {
  const all = definitions(CHINOOK), set = layOut(all, { ...canvas.start(all, 0.9), selected: "Track" }, "rings", 0.9), middle = set.at.get("Track")!;
  const out = (id: string) => Math.hypot(set.at.get(id)!.x - middle.x, set.at.get(id)!.y - middle.y);
  expect(Math.max(...["Album", "Genre", "Playlist", "InvoiceLine", "MediaType"].map(out))).toBeLessThan(Math.min(...["Artist", "Invoice", "RecordLabel"].map(out)));
  expect(Math.max(...["Artist", "Invoice", "RecordLabel"].map(out))).toBeLessThan(out("Customer"));
});

test("one that has nothing to go by says so", () => {
  const says = (path: string, how: LayoutName) => { const all = definitions(path); return whyNot(all, canvas.start(all, 0.9), how); };
  expect(says(FLIGHTS, "tree")).toBe("nothing here is a kind of anything");
  expect(says(SHOP, "sides")).toBe("there are only tables here");
  expect(says(NPD, "sides")).toBe("no file says which tables these come from");
  expect(says(CHINOOK, "rings")).toBe("select the one to stand in the middle");
  expect(says(FLIGHTS, "groups")).toBe("nothing sets these apart into kinds");
  expect(says(CHINOOK, "layers")).toBeNull();
});
