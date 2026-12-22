/**
 * A drawing described by meaning (a concept here, a link there), turned into
 * the scene a renderer is given. The definition canvas and the marks page both
 * draw through this, so they cannot come to look different.
 */
import type { Point } from "../canvas/fieldPlacement";
import { hopsFromGraph } from "../canvas/hops";
import { beadNameStation, lineNameStation, NAME_STEP, type LineEnd, type LineNameStation } from "../canvas/lineNames";
import { lightMark, rimOf, sceneLineName, sceneMark, sceneStroke, type Matter, type Scene, type SceneMark } from "../canvas/scene";
import { bondStation, type StationMemory } from "../canvas/stations";
import { lineNameWidth } from "../canvas/text";
import { lineLook, markLook, type LineMeaning, type MarkMeaning, type SquareFace } from "../design/language";
import { lift } from "../design/light";

export type Item = {
  id: string; is: MarkMeaning; name: string; at: [x: number, y: number];
  /** A few words under the name. */
  note?: string;
  /** False when nothing is recorded under it directly. */
  recorded?: boolean;
  /** What a square lists: a table's columns, a row's values. */
  holds?: string[];
};
export type Join = {
  id: string; from: string; to: string; is: LineMeaning; name?: string;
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
  memory: StationMemory;
  face?: SquareFace;
};

export const strokeId = (join: string) => `stroke:${join}`;
export const nameId = (join: string) => `name:${join}`;

/** A line's name as it was placed, so a drag can place it again. */
export type Placed = { from: string; to: string; station: (positions: ReadonlyMap<string, Point>) => LineNameStation };

export function drawScene({ items, joins }: Drawing, { positions: now, hovered, selected, memory, face = "listed" }: Looking, matter: Matter) {
  const positions = new Map(items.map((item) => [item.id, now.get(item.id) ?? { x: item.at[0], y: item.at[1] }]));
  const near = new Map(items.map((item) => [item.id, new Set(joins.flatMap((join) =>
    join.from === item.id ? [join.to] : join.to === item.id ? [join.from] : []))]));
  const looked = [hovered, selected].find((id) => id && near.has(id));
  const hops = looked ? hopsFromGraph(near, looked) : null;

  const marks = new Map<string, SceneMark>(items.map((item) => {
    const mark = sceneMark(item.id, positions.get(item.id)!, item.name,
      markLook(item.is, { recorded: item.recorded, selected: item.id === selected, face }), matter, item);
    if (hops) lightMark(mark, lift(hops.get(item.id) ?? null));
    return [item.id, mark];
  }));
  const scene: Scene = { marks: [...marks.values()], lines: [] };
  const names = new Map<string, Placed>(), joinOf = new Map<string, Join>();
  /** How many names already stand between the same two marks. */
  const between = new Map<string, number>();
  for (const join of joins) {
    const { id, from, to, folded } = join, rims = { fromRim: rimOf(marks.get(from)!), toRim: rimOf(marks.get(to)!) };
    joinOf.set(strokeId(id), join); joinOf.set(nameId(id), join);
    scene.lines.push(sceneStroke(strokeId(id), from, to, lineLook(join.is), matter, folded ? markLook(folded.is, { recorded: folded.recorded }) : null));
    const text = folded?.name ?? join.name ?? "";
    if (!text) continue;
    const half = lineNameWidth(text) / 2, pair = [from, to].sort().join("\u0000"), before = between.get(pair) ?? 0;
    between.set(pair, before + 1);
    // Any name but a folded item's stands by the mark being looked at.
    const end: LineEnd = hovered || selected ? bondStation({ from, to }, { hovered, selected }, memory, id, () => null, "from") : memory.get(id) ?? "from";
    const station: Placed["station"] = (at) => folded ? beadNameStation(at.get(from)!, at.get(to)!, half)
      : lineNameStation(at.get(from)!, at.get(to)!, end, { x: 0, y: before * NAME_STEP }, { half, ...rims });
    names.set(nameId(id), { from, to, station });
    scene.lines.push(sceneLineName(nameId(id), from, to, matter, { text, shown: true, beside: Boolean(folded), station: station(positions) }));
  }
  /** What the selection's dots go round. */
  const ring = (id: string | null) => {
    const mark = id ? marks.get(id) : undefined;
    return mark ? { around: "mark" as const, id: mark.id, shape: mark.shape, size: mark.size }
      : id && names.has(nameId(id)) ? { around: "name" as const, id: nameId(id) } : null;
  };
  return { scene, positions, names, joinOf, ring };
}
