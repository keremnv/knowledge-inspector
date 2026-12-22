/**
 * A drawing described by meaning (a concept here, a link there), turned into
 * the scene a renderer is given. The definition canvas and the marks page both
 * draw through this, so they cannot come to look different.
 */
import type { Point } from "../canvas/fieldPlacement";
import { hopsFromGraph } from "../canvas/hops";
import { beadNameStation, lineNameStation, NAME_STEP, type LineNameStation } from "../canvas/lineNames";
import { lightMark, rimOf, sceneLineName, sceneMark, sceneStroke, type Matter, type Scene, type SceneMark } from "../canvas/scene";
import type { OwnEdge } from "../canvas/SelectionRing";
import { lineNameWidth, nameLines, noteFits } from "../canvas/text";
import { lineLook, markLook, type LineHead, type LineMeaning, type MarkMeaning, type SquareFace } from "../design/language";
import { lift } from "../design/light";
import { LINE_NAME, MARK } from "../design/sizes";

export type Item = {
  id: string; is: MarkMeaning; name: string; at: [x: number, y: number];
  /** A few words under the name. */
  note?: string;
  /** How many others it is tied to that are not here. */
  more?: number;
  /** False when nothing is recorded under it directly. */
  recorded?: boolean;
  /** What a square lists: a table's columns, a row's values. */
  holds?: string[];
};
export type Join = {
  id: string; from: string; to: string; is: LineMeaning; name?: string;
  /** It stands for links that go both ways, so neither end is where it goes. */
  bothWays?: boolean;
  /** Another head than its meaning has, for one on trial. */
  head?: LineHead;
  /** The item folded onto this line. */
  folded?: Omit<Item, "at">;
};
export type Drawing = { items: Item[]; joins: Join[] };

export type Looking = {
  /** Where marks are now: a drag in flight is ahead of the drawing. */
  positions: ReadonlyMap<string, Point>;
  hovered: string | null;
  /** A mark's id or a join's. */
  selected: string | null;
  /** Marks no longer selected whose dots are still coming to rest: the overlay draws their edge until they have. */
  settling?: ReadonlySet<string>;
  face?: SquareFace;
};

export const strokeId = (join: string) => `stroke:${join}`;
export const nameId = (join: string) => `name:${join}`;

/** Between two lines that join the same two marks. A little more than a name is high, so level lines keep their names apart. */
const ASIDE = LINE_NAME.height + 1;

/** What stands under a name: what is known of it, and how many others are not shown. One of them when both do not fit; the edge already says "not connected". */
function noteOf({ note = "", more = 0, recorded }: Omit<Item, "at">): string {
  const rest = more ? `+${more}` : "", both = [note, rest].filter(Boolean).join(" · ");
  return !note || !rest || noteFits(both) ? both : recorded === false ? rest : note;
}

/** A line's name as it was placed, so a drag can place it again. */
export type Placed = { from: string; to: string; station: (positions: ReadonlyMap<string, Point>) => LineNameStation };

export function drawScene({ items, joins }: Drawing, { positions: now, hovered, selected, settling, face = "listed" }: Looking, matter: Matter) {
  const positions = new Map(items.map((item) => [item.id, now.get(item.id) ?? { x: item.at[0], y: item.at[1] }]));
  const near = new Map(items.map((item) => [item.id, new Set(joins.flatMap((join) =>
    join.from === item.id ? [join.to] : join.to === item.id ? [join.from] : []))]));
  const looked = [hovered, selected].find((id) => id && near.has(id));
  const hops = looked ? hopsFromGraph(near, looked) : null;

  /** The edge the overlay draws in the canvas's place, for a mark that would be dotted if it were left alone. */
  const edges = new Map<string, OwnEdge>();
  const marks = new Map<string, SceneMark>(items.map((item) => {
    const look = (selected: boolean) => markLook(item.is, { recorded: item.recorded, selected, face });
    const draw = (selected: boolean) => sceneMark(item.id, positions.get(item.id)!, look(selected).face === "plain" ? nameLines(item.name).text : item.name, look(selected), matter, { ...item, note: noteOf(item) });
    const taken = item.id === selected || Boolean(settling?.has(item.id)), mark = draw(taken);
    if (hops) lightMark(mark, lift(hops.get(item.id) ?? null));
    if (taken) {
      const left = draw(false);
      // As lit as it is without its selection: how it was drawn a moment ago, or will be in a moment.
      lightMark(left, item.id === selected ? lift(hovered === item.id ? 0 : null) : lift(hops?.get(item.id) ?? null));
      edges.set(item.id, { width: MARK.edge, resting: left.edge?.pattern ? left.edge.strength : null });
    }
    return [item.id, mark];
  }));
  const scene: Scene = { marks: [...marks.values()], lines: [] };
  const names = new Map<string, Placed>(), joinOf = new Map<string, Join>();
  /** The lines that join the same two marks, side by side. */
  const pair = ({ from, to }: Join) => JSON.stringify([from, to].sort());
  const together = new Map<string, string[]>();
  for (const join of joins) if (join.from !== join.to) together.set(pair(join), [...together.get(pair(join)) ?? [], join.id]);
  for (const join of joins) {
    const { id, from, to, folded } = join, rims = { fromRim: rimOf(marks.get(from)!), toRim: rimOf(marks.get(to)!) };
    joinOf.set(strokeId(id), join); joinOf.set(nameId(id), join);
    const beside = together.get(pair(join)) ?? [id], place = beside.indexOf(id), 
      // One side for all of them, whichever way each goes, or two that go opposite ways would be moved onto each other.
      aside = (place - (beside.length - 1) / 2) * ASIDE * (from < to ? 1 : -1);
    const look = { ...lineLook(join.is), ...(join.head ? { head: join.head } : {}) };
    scene.lines.push({ ...sceneStroke(strokeId(id), from, to, join.bothWays ? { ...look, head: null } : look, matter,
      folded ? markLook(folded.is, { recorded: folded.recorded }) : null), aside });
    const text = folded?.name ?? join.name ?? "";
    if (!text) continue;
    const half = lineNameWidth(text) / 2;
    /** Side by side is enough on level lines. On steep ones names, which lie level, also step along. */
    const step = (a: Point, b: Point) => ({ x: 0, y: place * NAME_STEP * Math.abs(b.y - a.y) / (Math.hypot(b.x - a.x, b.y - a.y) || 1) });
    // At the middle, whoever looks: it is where the arrangement left room for it, and a name that does not move can be found again.
    const station: Placed["station"] = (at) => folded ? beadNameStation(at.get(from)!, at.get(to)!, half)
      : lineNameStation(at.get(from)!, at.get(to)!, undefined, step(at.get(from)!, at.get(to)!), { half, ...rims });
    names.set(nameId(id), { from, to, station });
    scene.lines.push({ ...sceneLineName(nameId(id), from, to, matter, { text, shown: true, beside: Boolean(folded), station: station(positions) }), aside });
  }
  /** What the selection's dots go round. */
  const ring = (id: string | null) => {
    const mark = id ? marks.get(id) : undefined;
    return mark ? { around: "mark" as const, id: mark.id, shape: mark.shape, size: mark.size }
      : id && names.has(nameId(id)) ? { around: "name" as const, id: nameId(id) } : null;
  };
  return { scene, positions, names, joinOf, ring, edges };
}
