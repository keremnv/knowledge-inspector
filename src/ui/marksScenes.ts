/**
 * What the marks page draws: three small scenes, described by meaning and
 * turned into the same scene the application's canvas is given. The names and
 * counts are the Chinook sample database's; the concepts over it are made up.
 */
import type { Point } from "../canvas/fieldPlacement";
import { hopsFromGraph } from "../canvas/hops";
import { beadNameStation, lineNameStation, type LineEnd, type LineNameStation } from "../canvas/lineNames";
import { lightMark, rimOf, sceneLineName, sceneMark, sceneStroke, type Matter, type Scene, type SceneMark } from "../canvas/scene";
import { bondStation, type StationMemory } from "../canvas/stations";
import { lineNameWidth } from "../canvas/text";
import { lineLook, markLook, type LineMeaning, type MarkMeaning, type SquareFace } from "../design/language";
import { lift } from "../design/light";

type Item = { id: string; is: MarkMeaning; name: string; note?: string; recorded?: boolean; holds?: string[]; at: [x: number, y: number] };
type Join = {
  from: string; to: string; is: LineMeaning; name?: string;
  /** An item with these two ends, and where it stands when it is opened. */
  folded?: Omit<Item, "at"> & { at: [x: number, y: number] };
};
export type Drawing = { items: Item[]; joins: Join[] };
export type DrawingName = "signs" | "definitions" | "things";

const CUSTOMER = ["CustomerId", "FirstName", "LastName", "Company", "Address", "City", "State", "Country", "PostalCode", "Phone", "Fax", "Email", "SupportRepId"];
const INVOICE = ["InvoiceId", "CustomerId", "InvoiceDate", "BillingAddress", "BillingCity", "BillingState", "BillingCountry", "BillingPostalCode", "Total"];

export const DRAWINGS: Record<DrawingName, Drawing> = {
  signs: {
    items: [
      { id: "concept", is: "concept", name: "concept", at: [0, 0] },
      { id: "bare", is: "concept", name: "concept", note: "none recorded", recorded: false, at: [150, 0] },
      { id: "thing", is: "thing", name: "thing", at: [300, 0] },
      { id: "table", is: "table", name: "table", holds: ["column", "column", "column", "column", "column"], at: [450, 0] },
      { id: "row", is: "row", name: "row", holds: ["value", "value", "value"], at: [600, 0] },
      { id: "l1", is: "concept", name: "concept", at: [-20, 150] }, { id: "l2", is: "concept", name: "concept", at: [170, 150] },
      { id: "k1", is: "concept", name: "narrower", at: [-20, 265] }, { id: "k2", is: "concept", name: "broader", at: [170, 265] },
      { id: "m1", is: "concept", name: "concept", at: [430, 150] }, { id: "m2", is: "table", name: "table", holds: ["column", "column"], at: [620, 150] },
      { id: "j1", is: "table", name: "table", holds: ["column", "column"], at: [430, 265] }, { id: "j2", is: "table", name: "table", holds: ["column", "column"], at: [620, 265] },
      { id: "b1", is: "thing", name: "thing", at: [-20, 380] }, { id: "b2", is: "thing", name: "thing", at: [170, 380] },
      { id: "u1", is: "table", name: "table", holds: ["column", "column"], at: [430, 380] }, { id: "u2", is: "table", name: "table", holds: ["column", "column"], at: [620, 380] },
    ],
    joins: [
      { from: "l1", to: "l2", is: "link", name: "link" },
      { from: "k1", to: "k2", is: "is a kind of" },
      { from: "m1", to: "m2", is: "mapping", name: "read from" },
      { from: "j1", to: "j2", is: "reference", name: "join" },
      { from: "b1", to: "b2", is: "folded", folded: { id: "b", is: "thing", name: "folded thing", at: [75, 455] } },
      { from: "u1", to: "u2", is: "unverified reference", name: "unchecked" },
    ],
  },
  definitions: {
    items: [
      { id: "Person", is: "concept", name: "Person", note: "none recorded", recorded: false, at: [0, -170] },
      { id: "Customer", is: "concept", name: "Customer", note: "59", at: [-110, 0] },
      { id: "Employee", is: "concept", name: "Employee", note: "8", at: [110, 0] },
      { id: "Invoice", is: "concept", name: "Invoice", note: "412", at: [-110, 180] },
      { id: "Track", is: "concept", name: "Track", note: "3,503", at: [130, 180] },
      { id: "Album", is: "concept", name: "Album", note: "347", at: [320, 180] },
      { id: "Artist", is: "concept", name: "Artist", note: "275", at: [510, 180] },
      { id: "Label", is: "concept", name: "Record label", note: "not connected", recorded: false, at: [510, 0] },
      { id: "t:Customer", is: "table", name: "Customer", holds: CUSTOMER, at: [-300, 0] },
      { id: "t:Invoice", is: "table", name: "Invoice", holds: INVOICE, at: [-300, 180] },
    ],
    joins: [
      { from: "Customer", to: "Person", is: "is a kind of" },
      { from: "Employee", to: "Person", is: "is a kind of" },
      { from: "Employee", to: "Customer", is: "link", name: "supports" },
      { from: "Customer", to: "Invoice", is: "link", name: "receives" },
      { from: "Invoice", to: "Track", is: "folded", folded: { id: "InvoiceLine", is: "concept", name: "Invoice line", note: "2,240", at: [10, 320] } },
      { from: "Album", to: "Track", is: "link", name: "contains" },
      { from: "Artist", to: "Album", is: "link", name: "made" },
      { from: "Label", to: "Artist", is: "link", name: "signed" },
      { from: "Customer", to: "t:Customer", is: "mapping", name: "read from" },
      { from: "Invoice", to: "t:Invoice", is: "mapping", name: "read from" },
      { from: "t:Invoice", to: "t:Customer", is: "reference", name: "CustomerId" },
    ],
  },
  things: {
    items: [
      { id: "steve", is: "thing", name: "Steve Johnson", at: [-190, -130] },
      { id: "leonie", is: "thing", name: "Leonie Köhler", at: [0, -130] },
      { id: "invoice", is: "thing", name: "Invoice 1", at: [0, 60] },
      { id: "balls", is: "thing", name: "Balls to the Wall", at: [220, -10] },
      { id: "restless", is: "thing", name: "Restless and Wild", at: [220, 130] },
      { id: "album", is: "thing", name: "Restless and Wild", note: "album", at: [410, 130] },
      { id: "r:customer", is: "row", name: "Customer 2", holds: ["Leonie", "Köhler", "Theodor-Heuss-Straße 34", "Stuttgart", "Germany"], at: [190, -130] },
      { id: "r:invoice", is: "row", name: "Invoice 1", holds: ["2009-01-01", "Stuttgart", "Germany", "1.98"], at: [-190, 60] },
    ],
    joins: [
      { from: "steve", to: "leonie", is: "link", name: "supports" },
      { from: "leonie", to: "invoice", is: "link", name: "receives" },
      { from: "invoice", to: "balls", is: "folded", folded: { id: "line1", is: "thing", name: "Invoice line 1", at: [95, -45] } },
      { from: "invoice", to: "restless", is: "folded", folded: { id: "line2", is: "thing", name: "Invoice line 2", at: [100, 195] } },
      { from: "album", to: "restless", is: "link", name: "contains" },
      { from: "leonie", to: "r:customer", is: "mapping", name: "read from" },
      { from: "invoice", to: "r:invoice", is: "mapping", name: "read from" },
    ],
  },
};

export type Shown = {
  /** Folded items drawn as marks. */
  opened: ReadonlySet<string>;
  /** "Is a kind of" as an arrow, or as words under the narrower name. */
  kinds: "arrow" | "words";
  face: SquareFace;
  positions: ReadonlyMap<string, Point>;
  hovered: string | null;
  selected: string | null;
  memory: StationMemory;
};

export const strokeId = (join: Pick<Join, "from" | "to">) => `stroke:${join.from}:${join.to}`;

/** A line's name as it was placed, so a drag can place it again. */
export type Placed = { from: string; to: string; station: (positions: ReadonlyMap<string, Point>) => LineNameStation };

/** With what is opened opened, and what is said in words said. */
function arranged({ items, joins }: Drawing, { opened, kinds }: Pick<Shown, "opened" | "kinds">): Drawing {
  const all = [...items], lines: Join[] = [];
  for (const join of joins) {
    if (join.is === "is a kind of" && kinds === "words") {
      const broader = items.find((item) => item.id === join.to)!, at = all.findIndex((item) => item.id === join.from);
      all[at] = { ...all[at], note: `a ${broader.name}` };
    } else if (join.folded && opened.has(join.folded.id)) {
      all.push(join.folded);
      lines.push({ from: join.folded.id, to: join.from, is: "link" }, { from: join.folded.id, to: join.to, is: "link" });
    } else lines.push(join);
  }
  return { items: all, joins: lines };
}

export function marksScene(drawing: Drawing, shown: Shown, matter: Matter) {
  const { items, joins } = arranged(drawing, shown), { hovered, selected, memory, face } = shown;
  const positions = new Map(items.map((item) => [item.id, shown.positions.get(item.id) ?? { x: item.at[0], y: item.at[1] }]));
  const near = new Map(items.map((item) => [item.id, new Set(joins.flatMap((join) =>
    join.from === item.id ? [join.to] : join.to === item.id ? [join.from] : []))]));
  const looked = [hovered, selected].find((id) => id && near.has(id));
  const hops = looked ? hopsFromGraph(near, looked) : null;

  const marks = new Map<string, SceneMark>(items.map((item) => {
    const mark = sceneMark(item.id, positions.get(item.id)!, item.name, markLook(item.is, { recorded: item.recorded, selected: item.id === selected, face }), matter, item);
    if (hops) lightMark(mark, lift(hops.get(item.id) ?? null));
    return [item.id, mark];
  }));
  const scene: Scene = { marks: [...marks.values()], lines: [] };
  const names = new Map<string, Placed>(), folded = new Map<string, string>();
  for (const join of joins) {
    const { from, to } = join, id = strokeId(join), rims = { fromRim: rimOf(marks.get(from)!), toRim: rimOf(marks.get(to)!) };
    const item = join.folded;
    scene.lines.push(sceneStroke(id, from, to, lineLook(join.is), matter, item ? markLook(item.is, { recorded: item.recorded }) : null));
    if (item) folded.set(id, item.id);
    const text = item?.name ?? join.name ?? "";
    if (!text) continue;
    const half = lineNameWidth(text) / 2, name = `name:${from}:${to}`;
    // Any name but a folded item's stands by the mark being looked at.
    const end: LineEnd = hovered || selected ? bondStation({ from, to }, { hovered, selected }, memory, name, () => null, "from") : memory.get(name) ?? "from";
    const station: Placed["station"] = (at) => item ? beadNameStation(at.get(from)!, at.get(to)!, half)
      : lineNameStation(at.get(from)!, at.get(to)!, end, { x: 0, y: 0 }, { half, ...rims });
    names.set(name, { from, to, station });
    scene.lines.push(sceneLineName(name, from, to, matter, { text, shown: true, beside: Boolean(item), station: station(positions) }));
  }
  const ring = (id: string | null) => {
    const mark = id ? marks.get(id) : undefined;
    return mark ? { around: "mark" as const, id: mark.id, shape: mark.shape, size: mark.size } : null;
  };
  return { scene, positions, names, folded, ring };
}
