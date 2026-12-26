/**
 * The ways a canvas can be laid out, chosen in the bar's `arrange`. Each places
 * the marks that are there: it changes where things stand and never what they
 * are, and a person can go on moving them. Nothing moves until one is asked
 * for.
 *
 * Two also bring marks, because without them there would be nothing to see:
 * `tree` the kinds over those here, `tables` the tables they come from. What
 * was brought goes again when another way is chosen. They are about one type of
 * line and draw only that; the others go by the lines that are drawn.
 */
import { squareFace } from "../../canvas/squareFace";
import { MARK } from "../../design/sizes";
import type { Box } from "../arrange";
import { broaderOf, type Definitions } from "../definitions";
import { arrangeAgain, offFor, PLAIN_WORDS, remove, tableMark, tableOf, tiesHere, type WorkingSet } from "../workingSet";
import { centred, type Graph, type Laid } from "./graph";
import { layers } from "./layers";
import { tables } from "./tables";
import { tree } from "./tree";

export const LAYOUTS = ["near", "tree", "layers", "tables"] as const;
export type LayoutName = typeof LAYOUTS[number];

export const LAYOUT_SAYS: Record<LayoutName, string> = {
  near: "what is linked stands near each other",
  tree: "every kind over its narrower ones",
  layers: "left to right: each before all it links to",
  tables: "concepts at the left, the tables they come from at the right",
};

const disc: Box = { width: MARK.diameter, height: MARK.diameter };

export function graphOf(definitions: Definitions, set: WorkingSet, aspect = 1): Graph {
  const boxes = new Map([...set.at.keys()].map((id) => { const table = tableOf(id); return [id, table === null ? disc : squareFace("listed", table, definitions.tables.get(table)?.columns ?? []) as Box]; }));
  const mapped = set.off.has("mapping") ? [] : [...set.at.keys()].flatMap((id) => (definitions.concepts.get(id)?.tables ?? []).map((table) => ({ from: id, to: tableMark(table), name: PLAIN_WORDS.mapping })));
  return { ids: [...set.at.keys()], ties: [...tiesHere(definitions, set), ...mapped.filter(({ to }) => set.at.has(to))], box: (id) => boxes.get(id)!, aspect };
}

/** Why one cannot be used now, or null when it can. */
export function whyNot(definitions: Definitions, set: WorkingSet, how: LayoutName): string | null {
  const ids = [...set.at.keys()], concepts = ids.filter((id) => tableOf(id) === null);
  if (how === "tables") return !definitions.concepts.size ? "there are only tables here" : !definitions.connected ? "no file says which tables these come from"
    : concepts.length ? null : "no concept is on the canvas";
  if (how === "tree") return concepts.some((id) => { const { broader, narrower } = definitions.concepts.get(id)!; return broader.length || narrower.some((kind) => set.at.has(kind)); }) ? null : "nothing here is a kind of anything";
  if (ids.length < 2) return "there is one thing on the canvas";
  if (how === "layers") {
    const linked = (now: WorkingSet) => graphOf(definitions, now).ties.some(({ from, to }) => from !== to);
    return linked({ ...set, ...offFor(set, how) }) ? null : linked({ ...set, off: new Set() }) ? "no line is shown" : "nothing here is linked";
  }
  return null;
}

export function layOut(definitions: Definitions, now: WorkingSet, how: LayoutName, aspect?: number): WorkingSet {
  // What was brought for the last one goes, unless it has been picked up since.
  const kept = [...now.brought].reduce((so, id) => id === now.selected || now.depth.has(id) ? so : { ...remove(so, id), began: now.began, selected: now.selected }, { ...now, brought: NONE, ...offFor(now, how) });
  const brought = new Set((how === "tables" ? tablesFor(definitions, kept) : how === "tree" ? kindsOver(definitions, kept) : []).filter((id) => !kept.at.has(id)));
  const set: WorkingSet = brought.size ? { ...kept, at: new Map([...kept.at, ...[...brought].map((id) => [id, now.at.get(id) ?? { x: 0, y: 0 }] as const)]) } : kept;
  if (how === "near") return { ...arrangeAgain(definitions, set, aspect), how, brought };
  const graph = graphOf(definitions, set, aspect);
  const laid: Laid = how === "tree" ? tree(graph) : how === "layers" ? layers(graph) : tables(graph, (id) => tableOf(id) !== null);
  const at = centred(laid, graph.box);
  return { ...set, at: new Map([...set.at.keys()].map((id) => [id, at.get(id)!])), how, brought };
}

const NONE: ReadonlySet<string> = new Set();

/** The tables the types here come from; and, once every type is here, those that give nothing, or that gap would not be seen. */
function tablesFor(definitions: Definitions, set: WorkingSet): string[] {
  const all = [...definitions.concepts.keys()].every((id) => set.at.has(id));
  return (all ? [...definitions.tables.keys()] : [...set.at.keys()].flatMap((id) => definitions.concepts.get(id)?.tables ?? [])).map(tableMark);
}

const kindsOver = (definitions: Definitions, set: WorkingSet) => [...set.at.keys()].flatMap((id) => tableOf(id) === null ? broaderOf(definitions, id) : []);
