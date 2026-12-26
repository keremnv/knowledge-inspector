/**
 * The definition canvas as a working set: which definitions a person has placed
 * and where. One plain value and the named ways it changes, each returning the
 * next. A concept that can fold has no place of its own while it is folded: it
 * is the line between its two ends, wherever they stand.
 */
import { restackDepths } from "../canvas/fieldDepth";
import type { Point } from "../canvas/fieldPlacement";
import { MARK_ROOM, RING } from "../design/sizes";
import { arrange, type Tie } from "./arrange";
import { joinedTo, linksBetween, neighboursOf, type Concept, type Definitions, type Link, type TableJoin } from "./definitions";
import type { Drawing, Item, Join } from "./drawing";
import type { LayoutName } from "./layouts";

export type WorkingSet = {
  /** Marks on the canvas, by concept, or by `tableMark` for a table. */
  at: ReadonlyMap<string, Point>;
  selected: string | null;
  /** The marks a person put down, in the order they were put down. */
  depth: ReadonlyMap<string, number>;
  /** Lines a person took away, and the two each joins. Nothing about the ontology changed, so there is a way back. */
  hidden: ReadonlyMap<string, readonly [string, string]>;
  /** How it began, while nothing has been added or taken away. */
  began: "whole" | "most linked" | null;
  /** How it was last laid out (`layouts/`). */
  how: LayoutName;
  /** The types of line not drawn now. */
  off: ReadonlySet<LineType>;
  /** What was off before an arrangement about one type of line (`ABOUT`) said so itself; it is so again with the next one. */
  offBefore: ReadonlySet<LineType> | null;
  /** Tables `tables` put here and nobody asked for by name. */
  brought: ReadonlySet<string>;
};

/** The types of line there are here, in the order `show` lists them. */
export const LINE_TYPES = ["link", "is a kind of", "mapping", "reference"] as const;
export type LineType = typeof LINE_TYPES[number];
/** What the lines say that the files have no words of their own for: the same words `show` has for their switches. */
export const PLAIN_WORDS = { "is a kind of": "kind of", mapping: "from" } as const;
/** One of those lines: what it goes from and to, on the canvas. */
export type PlainLine = { id: string; is: keyof typeof PLAIN_WORDS; from: string; to: string };
const kindLine = (id: string, to: string): PlainLine => ({ id: `${id} is a ${to}`, is: "is a kind of", from: id, to });
const tableLine = (id: string, table: string): PlainLine => ({ id: `${id} from ${table}`, is: "mapping", from: id, to: tableMark(table) });
const plainOf = ({ id, broader, tables }: Pick<Concept, "id" | "broader" | "tables">): PlainLine[] => [...broader.map((to) => kindLine(id, to)), ...tables.map((table) => tableLine(id, table))];
export function plainLine(definitions: Definitions, line: string): PlainLine | null {
  for (const concept of definitions.concepts.values()) if (line.startsWith(`${concept.id} `)) { const found = plainOf(concept).find(({ id }) => id === line); if (found) return found; }
  return null;
}
/** Whether an id is a line's, of any type, and not a mark's. */
export const isLine = (definitions: Definitions, id: string) => [...definitions.links, ...definitions.joins].some((line) => line.id === id) || plainLine(definitions, id) !== null;
const NO_TYPES: ReadonlySet<LineType> = new Set();
/** That nobody has checked a link is something about it, and not another type. */
const typeOf = (is: Join["is"]): LineType => is === "is a kind of" || is === "mapping" || is === "reference" ? is : "link";

/** Up to this many concepts are shown whole. A guess for the prototype to test (about 25 to 30). */
export const SMALL = 28;
/** A larger ontology starts with this many, those linked to the most others. */
const STARTERS = 8;

const TABLE = "table:";
export const tableMark = (table: string) => `${TABLE}${table}`;
export const tableOf = (id: string) => id.startsWith(TABLE) ? id.slice(TABLE.length) : null;

export const emptySet: WorkingSet = { at: new Map(), selected: null, depth: new Map(), hidden: new Map(), began: null, how: "near", off: NO_TYPES, offBefore: null, brought: new Set() };

/** The two ends of a folded item, when both are on the canvas and it is not. */
function foldedEnds(definitions: Definitions, { at }: WorkingSet, id: string): [string, string] | null {
  const pair = definitions.foldable.get(id);
  return pair && !at.has(id) && at.has(pair[0].to) && at.has(pair[1].to) ? [pair[0].to, pair[1].to] : null;
}

export const isShown = (definitions: Definitions, set: WorkingSet, id: string) => set.at.has(id) || !!foldedEnds(definitions, set, id);

const several = (count: number) => `${count} links`;

/** What a join says on its line: the columns it is made on, as a connection between tables does everywhere in KI. */
export const joinWords = ({ from_columns, name }: TableJoin) => from_columns.join(", ") || name;

export function tiesOf(definitions: Definitions): (Tie & { is: LineType })[] {
  const { concepts, links, foldable, joins } = definitions;
  return [
    ...joins.map((join) => ({ from: tableMark(join.from), to: tableMark(join.to), name: joinWords(join), is: "reference" as const })),
    ...links.filter((link) => !foldable.has(link.from)).map((link) => {
      const count = linksBetween(definitions, link.from, link.to).length;
      return { from: link.from, to: link.to, name: count > 1 ? several(count) : link.words, is: "link" as const };
    }),
    ...[...foldable.values()].map(([one, other]) => ({ from: one.to, to: other.to, is: "link" as const })),
    ...[...concepts.values()].flatMap(({ id, broader }) => broader.map((to) => ({ from: id, to, above: true, name: PLAIN_WORDS["is a kind of"], is: "is a kind of" as const }))),
  ];
}
/** Those between marks that are here, of the types that are drawn: what an arrangement goes by. */
export const tiesHere = (definitions: Definitions, { at, off }: Pick<WorkingSet, "at" | "off">) => tiesOf(definitions).filter(({ from, to, is }) => at.has(from) && at.has(to) && !off.has(is));

/** Squares are larger than discs, so what holds only them is spread as much. */
const SPREAD = { x: 1.45, y: 1.15 };
const spread = (laid: Map<string, Point>) => new Map([...laid].map(([id, { x, y }]) => [id, { x: Math.round(x * SPREAD.x), y: Math.round(y * SPREAD.y) }]));

/** A semantic model alone: its tables, those joined to the most others when there are many. */
function startWithTables(definitions: Definitions, aspect?: number): WorkingSet {
  const all = [...definitions.tables.keys()], whole = all.length <= SMALL;
  const ids = whole ? all : [...all].sort((a, b) => joinedTo(definitions, b).size - joinedTo(definitions, a).size || a.localeCompare(b)).slice(0, STARTERS);
  return { ...emptySet, at: spread(arrange(ids.map(tableMark), tiesOf(definitions), aspect && aspect * SPREAD.y / SPREAD.x)), began: whole ? "whole" : "most linked" };
}

export function start(definitions: Definitions, aspect?: number): WorkingSet {
  if (!definitions.concepts.size) return startWithTables(definitions, aspect);
  const all = [...definitions.concepts.keys()].filter((id) => !definitions.foldable.has(id));
  const whole = definitions.concepts.size <= SMALL;
  // How many others it is linked to, not how many links it has: in NPD the most links by far are 24 from one concept to itself.
  const others = new Map(all.map((id) => [id, new Set(definitions.links.flatMap(({ from, to }) => from === to ? [] : from === id ? [to] : to === id ? [from] : [])).size]));
  const ids = whole ? all : [...all].sort((a, b) => others.get(b)! - others.get(a)! || a.localeCompare(b)).slice(0, STARTERS);
  return { ...emptySet, at: arrange(ids, tiesOf(definitions), aspect), began: whole ? "whole" : "most linked" };
}

/**
 * The same picture, turned over if that leaves it nearer to what a person has
 * in front of them: left for right says nothing about an arrangement, so it
 * should not cost them their bearings. Never top for bottom while something in
 * it means above (a broader kind, a link to itself, which is drawn on top).
 */
export function nearest(laid: ReadonlyMap<string, Point>, now: ReadonlyMap<string, Point>, upright: boolean): Map<string, Point> {
  const ids = [...laid.keys()].filter((id) => now.has(id)), middle = (at: ReadonlyMap<string, Point>, key: "x" | "y") => ids.reduce((sum, id) => sum + at.get(id)![key], 0) / (ids.length || 1);
  const [cx, cy, nx, ny] = [middle(laid, "x"), middle(laid, "y"), middle(now, "x"), middle(now, "y")];
  const turned = (x: number, y: number) => new Map([...laid].map(([id, at]) => [id, { x: at.x * x, y: at.y * y }]));
  const off = (x: number, y: number) => ids.reduce((sum, id) => { const a = laid.get(id)!, b = now.get(id)!; return sum + Math.hypot((a.x - cx) * x - (b.x - nx), (a.y - cy) * y - (b.y - ny)); }, 0);
  const [x, y] = ([[1, 1], [-1, 1], ...(upright ? [] : [[1, -1], [-1, -1]])] as [number, number][]).reduce((best, one) => off(...one) < off(...best) - 1 ? one : best);
  return turned(x, y);
}

/** Every concept on the canvas laid out again. Tables go back beside what is read from them. */
export function arrangeAgain(definitions: Definitions, set: WorkingSet, aspect?: number): WorkingSet {
  const ids = [...set.at.keys()].filter((id) => tableOf(id) === null), tables = [...set.at.keys()].filter((id) => tableOf(id) !== null);
  if (!ids.length) {
    const laid = spread(arrange(tables, tiesHere(definitions, set), aspect && aspect * SPREAD.y / SPREAD.x));
    return { ...set, at: nearest(laid, set.at, false) };
  }
  const ties = tiesHere(definitions, set);
  let next: WorkingSet = { ...set, at: nearest(arrange(ids, ties, aspect), set.at, ties.some((tie) => tie.above || tie.from === tie.to)) };
  for (const id of tables) next = place(definitions, next, id);
  return { ...next, selected: set.selected, began: set.began };
}

/** Between two marks' middles: room for a short name on the line between them. */
const APART = MARK_ROOM * 2.9;

/** What is drawn from this one to marks already there. */
function drawnTo(definitions: Definitions, set: WorkingSet, id: string): string[] {
  const table = tableOf(id);
  if (table !== null) return [...definitions.tables.get(table)?.concepts ?? [], ...[...joinedTo(definitions, table)].map(tableMark)].filter((near) => set.at.has(near));
  return [...neighboursOf(definitions, id), ...(definitions.concepts.get(id)?.tables ?? []).map(tableMark)].filter((near) => set.at.has(near));
}

function distanceTo(line: readonly [Point, Point], { x, y }: Point): number {
  const [a, b] = line, dx = b.x - a.x, dy = b.y - a.y;
  const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a.x - along * dx, y - a.y - along * dy);
}

/**
 * A free place near `anchor`: clear of every mark, and, as far as it can be,
 * off the lines already drawn, with its own lines passing behind nothing. Marks
 * already standing never move for it.
 */
function freePlace(definitions: Definitions, set: WorkingSet, id: string, anchor: Point): Point {
  const marks = [...set.at], ends = drawnTo(definitions, set, id).map((near) => set.at.get(near)!);
  const lines = drawingOf(definitions, set).joins.map((join) => [set.at.get(join.from)!, set.at.get(join.to)!] as const);
  let best: { at: Point; cost: number } | null = null;
  for (let radius = marks.some(([, at]) => at.x === anchor.x && at.y === anchor.y) ? RING.radius * 0.75 : 0; radius <= RING.radius * 6; radius += RING.radius * 0.25) {
    for (let turn = 0; turn < 16; turn++) {
      const angle = -Math.PI / 2 + turn * Math.PI / 8;
      const at = { x: Math.round(anchor.x + Math.cos(angle) * radius), y: Math.round(anchor.y + Math.sin(angle) * radius) };
      if (marks.some(([, other]) => Math.hypot(other.x - at.x, other.y - at.y) < APART)) continue;
      const cost = radius / RING.radius
        + 3 * lines.filter((line) => distanceTo(line, at) < MARK_ROOM * 1.15).length
        + 4 * ends.reduce((sum, end) => sum + marks.filter(([, other]) => other !== end && distanceTo([at, end], other) < MARK_ROOM).length, 0)
        + 0.15 * ends.reduce((sum, end) => sum + Math.hypot(end.x - at.x, end.y - at.y) / RING.radius, 0);
      if (!best || cost < best.cost) best = { at, cost };
      if (!radius) break;
    }
    // Nothing farther out can cost less.
    if (best && best.cost <= (radius + RING.radius * 0.25) / RING.radius) break;
  }
  return best?.at ?? anchor;
}

/** Put one on the canvas, beside `near` or something it is tied to. A folded item opens where its line was. */
export function place(definitions: Definitions, set: WorkingSet, id: string, near?: string): WorkingSet {
  if (set.at.has(id)) return { ...set, selected: id };
  const ends = foldedEnds(definitions, set, id)?.map((end) => set.at.get(end)!);
  const beside = [near, ...drawnTo(definitions, set, id)].find((item) => item && set.at.has(item));
  const anchor = ends ? { x: (ends[0].x + ends[1].x) / 2, y: (ends[0].y + ends[1].y) / 2 } : (beside && set.at.get(beside)) || { x: 0, y: 0 };
  return { ...set, at: new Map([...set.at, [id, freePlace(definitions, set, id, anchor)]]), selected: id, began: null };
}

/** Take one off. An opened item whose two ends are there goes back onto its line. */
export function remove(set: WorkingSet, id: string): WorkingSet {
  const at = new Map(set.at), depth = new Map(set.depth);
  at.delete(id); depth.delete(id);
  return { ...set, at, depth, hidden: new Map([...set.hidden].filter(([, ends]) => !ends.includes(id))), selected: set.selected === id ? null : set.selected, began: null, brought: new Set([...set.brought].filter((one) => one !== id)) };
}

/** Take a line away, and bring back one, or all of them. */
export function hide(definitions: Definitions, set: WorkingSet, line: string): WorkingSet {
  const join = drawingOf(definitions, set).joins.find((join) => join.id === line && !join.folded);
  return join ? { ...set, hidden: new Map([...set.hidden, [line, [join.from, join.to]]]), selected: set.selected === line ? null : set.selected } : set;
}
export const unhide = (set: WorkingSet, line?: string): WorkingSet =>
  set.hidden.size && (line === undefined || set.hidden.has(line)) ? { ...set, hidden: new Map([...set.hidden].filter(([id]) => line !== undefined && id !== line)) } : set;

export const select = (set: WorkingSet, id: string | null): WorkingSet => ({ ...set, selected: id });
/** Where marks stand after a drag, and which one was put down: it goes in front. */
export const move = (set: WorkingSet, moved: ReadonlyMap<string, Point>, dropped?: string): WorkingSet =>
  ({ ...set, at: new Map([...set.at].map(([id, at]) => [id, moved.get(id) ?? at])), depth: dropped && set.at.has(dropped) ? restackDepths(set.depth, dropped) : set.depth });
export const clear = (): WorkingSet => emptySet;

/** The tables a concept is read from, or a metric is worked out from. */
export const tablesOf = ({ concepts, metrics }: Definitions, id: string) => concepts.get(id)?.tables ?? metrics.get(id)?.datasets ?? [];

/** Those tables placed beside it; or, once they are all there, taken off. */
export function toggleTables(definitions: Definitions, set: WorkingSet, id: string): WorkingSet {
  const marks = tablesOf(definitions, id).map(tableMark);
  const next = marks.every((mark) => set.at.has(mark)) ? marks.reduce(remove, set)
    : marks.reduce((so, mark) => place(definitions, so, mark, id), set);
  // Asked for, they come with the lines to them.
  return { ...next, off: next.at.size > set.at.size ? new Set([...set.off].filter((type) => type !== "mapping")) : set.off, selected: set.selected };
}

export const groundingWords = { written: "", "not connected": "not connected", "cannot be read": "can't be read", "no data given": "" } as const;

/** False when it is stated and nothing says where any of it is recorded. An ontology on its own says that of none of them. */
export const isRecorded = ({ grounding }: Concept) => grounding !== "not connected" && grounding !== "cannot be read";
/** It has no table and follows no rule: what is in it is in its narrower kinds. Only a mapping tells that, so an ontology on its own never says it. */
export const isThrough = ({ grounding, own }: Concept) => (grounding === "read" || grounding === "written") && !own;

/** What an arrangement is about, when it is one kind of line: with all the others drawn too, it could not be seen. */
export const ABOUT: Partial<Record<LayoutName, LineType>> = { tree: "is a kind of", tables: "mapping" };

/** Which types are off once it is laid out this way. One about a type draws that alone; any other goes by what a person left on. */
export function offFor({ how: now, off, offBefore }: WorkingSet, how: LayoutName): Pick<WorkingSet, "off" | "offBefore"> {
  const about = ABOUT[how];
  if (!about) return { off: offBefore ?? off, offBefore: null };
  // Laid out so again, what was added to it stays.
  if (how === now) return { off: new Set([...off].filter((type) => type !== about)), offBefore };
  return { off: new Set(LINE_TYPES.filter((type) => type !== about)), offBefore: offBefore ?? off };
}

export function toggleType(set: WorkingSet, type: LineType): WorkingSet {
  const off = new Set(set.off);
  if (!off.delete(type)) off.add(type);
  return { ...set, off };
}
/** The types of line between marks that are here, drawn or not. */
export function typesHere(definitions: Definitions, set: WorkingSet): LineType[] {
  const here = new Set(everyLine(definitions, set).map(({ is }) => typeOf(is)));
  return LINE_TYPES.filter((type) => here.has(type));
}
const everyLine = (definitions: Definitions, set: WorkingSet) => drawingOf(definitions, { ...set, hidden: new Map(), off: NO_TYPES }).joins;

/** What a line is, by its id. */
const typeOfLine = (definitions: Definitions, line: string): LineType => definitions.joins.some(({ id }) => id === line) ? "reference" : plainLine(definitions, line)?.is ?? "link";
/** Whether one is there to be seen, when both its ends are. */
export const isDrawn = (definitions: Definitions, set: WorkingSet, line: string) => !set.hidden.has(line) && !set.off.has(typeOfLine(definitions, line));
/** Asked for by name: it is drawn, and so is its type, or nothing would answer. */
export const showLine = (definitions: Definitions, set: WorkingSet, line: string): WorkingSet =>
  isDrawn(definitions, set, line) ? set : { ...unhide(set, line), off: new Set([...set.off].filter((type) => type !== typeOfLine(definitions, line))) };

/** What is on the canvas, by meaning (`drawing.ts`). */
export function drawingOf(definitions: Definitions, set: WorkingSet): Drawing {
  const { concepts, links, foldable, tables } = definitions, { at } = set;
  const items: Item[] = [], joins: Join[] = [];
  const item = (id: string): Omit<Item, "at"> => {
    const concept = concepts.get(id)!;
    const hidden = [...neighboursOf(definitions, id)].filter((near) => !isShown(definitions, set, near)).length;
    const said = concept.grounding === "read" ? concept.count?.toLocaleString("en-US") : groundingWords[concept.grounding];
    return { id, is: "concept", name: id, recorded: isRecorded(concept), through: isThrough(concept), note: said ?? "", more: hidden };
  };
  for (const [id, where] of at) {
    const table = tableOf(id);
    if (table === null) items.push({ ...item(id), at: [where.x, where.y] });
    else items.push({ id, is: "table", name: table, holds: tables.get(table)?.columns ?? [], at: [where.x, where.y] });
  }
  // What was declared stands for the pairs it covers while both its ends are here: rivers and seas are waters.
  const said = new Set(links.filter((link) => !link.narrower && at.has(link.from) && at.has(link.to)).map((link) => link.relationship.id));
  const standsFor = (link: Link) => link.narrower && said.has(link.relationship.id);
  for (const link of links) {
    if (!at.has(link.from) || !at.has(link.to) || standsFor(link)) continue;
    joins.push({ id: link.id, from: link.from, to: link.to, is: link.grounding === "read" || link.grounding === "written" || link.grounding === "no data given" ? "link" : "unverified link", name: link.words });
  }
  for (const join of definitions.joins) {
    const from = tableMark(join.from), to = tableMark(join.to);
    if (at.has(from) && at.has(to)) joins.push({ id: join.id, from, to, is: "reference", name: joinWords(join) });
  }
  for (const id of foldable.keys()) {
    const ends = foldedEnds(definitions, set, id);
    if (ends) joins.push({ id, from: ends[0], to: ends[1], is: "folded", folded: item(id) });
  }
  for (const concept of concepts.values()) for (const line of plainOf(concept)) if (at.has(line.from) && at.has(line.to)) joins.push({ ...line, name: PLAIN_WORDS[line.is] });
  return { items, joins: set.hidden.size || set.off.size ? joins.filter((join) => !set.hidden.has(join.id) && !set.off.has(typeOf(join.is))) : joins };
}

const LAYOUT_NAMES: Record<LayoutName, true> = { near: true, tree: true, layers: true, tables: true };

/** As it is kept through a refresh (`storage.ts`), and read back: what the ontology no longer defines is left out. (1 was kept while items folded, and lacks those.) */
export const putAway = ({ at, selected, depth, hidden, began, how, off, offBefore, brought }: WorkingSet) => ({ version: 2, how, off: [...off], offBefore: offBefore && [...offBefore], brought: [...brought], at: [...at], selected, depth: [...depth], hidden: [...hidden], began });
export function takeOut(definitions: Definitions, kept: unknown): WorkingSet | null {
  const { version, at, depth, hidden, selected, began, how: was, off, offBefore, brought } = (kept ?? {}) as Record<string, unknown>;
  if (version !== 2 || !Array.isArray(at) || !Array.isArray(depth) || !Array.isArray(hidden)) return null;
  const known = (id: unknown) => typeof id === "string" && (definitions.concepts.has(id) || definitions.tables.has(tableOf(id) ?? ""));
  const standing = new Map((at as [string, Point][]).filter(([id, where]) => known(id) && Number.isFinite(where?.x) && Number.isFinite(where?.y)));
  const how = typeof was === "string" && was in LAYOUT_NAMES ? was as LayoutName : "near", types = (kept: unknown[]) => new Set(LINE_TYPES.filter((type) => kept.includes(type)));
  // Kept before types could be turned off one by one: as the arrangement has them.
  const lines = Array.isArray(off) ? { off: types(off), offBefore: Array.isArray(offBefore) ? types(offBefore) : null } : offFor(emptySet, how);
  const set: WorkingSet = { ...emptySet, ...lines, at: standing, depth: new Map((depth as [string, number][]).filter(([id, z]) => standing.has(id) && Number.isFinite(z))),
    hidden: new Map((hidden as [string, [string, string]][]).filter(([, ends]) => Array.isArray(ends) && ends.every((id) => standing.has(id)))),
    began: began === "whole" || began === "most linked" ? began : null, how,
    brought: new Set((Array.isArray(brought) ? brought : []).filter((id) => standing.has(id))) };
  const there = typeof selected === "string" && (isShown(definitions, set, selected) || definitions.metrics.has(selected) || isLine(definitions, selected));
  return { ...set, selected: there ? selected : null };
}
