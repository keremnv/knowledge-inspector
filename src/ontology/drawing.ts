/**
 * A drawing described by meaning (a concept here, a link there), turned into
 * the scene the canvas is given. The definition canvas and the marks page both
 * draw through this, so they cannot come to look different.
 */
import { restingPlaces, type RestingName, type RestingPlace } from "../canvas/clearNames";
import type { Point } from "../canvas/fieldPlacement";
import { attentionOver, namedLines, poseStation, type NamedLine, type NamePose } from "../canvas/namedLines";
import { parallelGroupKey } from "../canvas/parallelLabels";
import { lightMark, rimOf, sceneLineName, sceneMark, sceneStroke, type Matter, type Scene, type SceneMark } from "../canvas/scene";
import type { OwnEdge } from "../canvas/SelectionRing";
import type { StationMemory, StationSubjects } from "../canvas/stations";
import { lineNameWidth, nameLines, noteFits } from "../canvas/text";
import { lineLook, markLook, type LineMeaning, type MarkMeaning, type SquareFace } from "../design/language";
import { LINE, LINE_NAME, MARK } from "../design/sizes";

export type Item = {
  id: string; is: MarkMeaning; name: string; at: [x: number, y: number];
  /** A few words under the name, there while it is looked at. */
  note?: string;
  /** How many others it is tied to that are not here. */
  more?: number;
  /** False when nothing is recorded under it. */
  recorded?: boolean;
  /** Nothing of its own is, and its narrower kinds' is. */
  through?: boolean;
  /** What a square lists: a table's columns, a row's values. */
  holds?: string[];
};
export type Join = {
  id: string; from: string; to: string; is: LineMeaning; name?: string;
  /** The item folded onto this line. */
  folded?: Omit<Item, "at">;
};
export type Drawing = { items: Item[]; joins: Join[] };

export type LookingAt = {
  /** Where marks are now: a drag in flight is ahead of the drawing. */
  positions: ReadonlyMap<string, Point>;
  /** By their ids on the canvas. */
  hovered: string | null;
  selected: string | null;
  subjects: StationSubjects;
  memory: StationMemory;
  opened: string | null;
  /** Marks no longer selected whose dots are still becoming the edge they have at rest: the overlay draws it until they have. */
  settling: ReadonlySet<string>;
  matter: Matter;
  face?: SquareFace;
  /** Whether lines say their names while nobody looks at them. */
  names?: boolean;
  /** Whether the words under a name show while nobody looks at the mark. */
  notes?: boolean;
  /** What is near the mark one looks at brightens a little too. */
  glow?: boolean;
  /** Light on a disc is as on a record: two wedges, faint and gentle. */
  grooves?: boolean;
};

/** A line is two things on the canvas: its stroke, and the name on it, which is what a person selects. */
export const strokeId = (join: string) => `stroke:${join}`;
export const nameId = (join: string) => `name:${join}`;
/** The join a stroke or a name on the canvas is for. */
export const joinOf = (id: string) => /^(?:stroke|name):/.test(id) ? id.slice(id.indexOf(":") + 1) : null;

/** Between two lines that join the same two marks. A little more than a name is high, so level lines keep their names apart. */
const ASIDE = LINE_NAME.height + 1;

/** What stands under a name: what is known of it, and how many others are not shown. One of them when both do not fit; the edge already says "not connected". */
function noteOf({ name, note = "", more = 0, recorded }: Omit<Item, "at">): string {
  const rest = more ? `+${more}` : "", both = [note, rest].filter(Boolean).join(" · ");
  return !note || !rest || noteFits(both, nameLines(name).text) ? both : recorded === false ? rest : note;
}

const textOf = (join: Join) => join.folded?.name ?? join.name ?? "";

/** The lines of a drawing a person can press, by their ids on the canvas. A bead is on the stroke, so there the stroke is one too. */
export const linesOf = ({ joins }: Drawing) => new Map(joins.flatMap((join) => {
  const ends = [join.from, join.to] as const;
  return [...(textOf(join) ? [[nameId(join.id), ends] as const] : []), ...(join.folded ? [[strokeId(join.id), ends] as const] : [])];
}));

/** What joins two tables is said by its columns. */
const isColumns = ({ is }: Join) => is === "reference" || is === "unverified reference";
const countLabel = (count: number) => `${count} links`;

/** Kept with the drawing: it changes when marks are put elsewhere, not when one looks at something. */
const kept = new WeakMap<readonly Item[], { of: string; places: Map<string, RestingPlace> }>();
function placesOf(names: RestingName[], bodies: Parameters<typeof restingPlaces>[1], items: readonly Item[]) {
  const of = JSON.stringify([names, [...bodies.values()].map(({ rim }) => rim)]), known = kept.get(items);
  if (known?.of === of) return known.places;
  const places = restingPlaces(names, bodies);
  kept.set(items, { of, places });
  return places;
}

export function drawScene({ items, joins }: Drawing, { positions: now, hovered, selected, subjects, memory, opened, settling, matter, face = "listed", names = true, notes = false, glow = false, grooves = false }: LookingAt) {
  const positions = new Map(items.map((item) => [item.id, now.get(item.id) ?? { x: item.at[0], y: item.at[1] }]));
  const at = (id: string) => positions.get(id)!;
  // Light, where it runs on at all, runs along every line, named or not.
  const attention = attentionOver(positions.keys(), joins.map((join) => ({ id: nameId(join.id), from: join.from, to: join.to })), hovered, selected, names, glow);

  /** The edge the overlay draws in the canvas's place, for a mark that would have one if it were left alone. */
  const edges = new Map<string, OwnEdge>();
  const marks = new Map<string, SceneMark>(items.map((item) => {
    const look = (selected: boolean) => markLook(item.is, { recorded: item.recorded, through: item.through, selected, face });
    const draw = (selected: boolean) => sceneMark(item.id, at(item.id), look(selected).face === "plain" ? nameLines(item.name).text : item.name, look(selected), matter,
      { holds: item.holds, note: noteOf(item), noteShown: notes || item.id === subjects.hovered || item.id === subjects.selected });
    const taken = item.id === selected || settling.has(item.id), mark = draw(taken);
    if (taken) {
      const left = draw(false);
      edges.set(item.id, { width: MARK.edge, resting: left.edge?.strength ?? null, dotted: Boolean(left.edge?.pattern), ground: left.ground });
      mark.left = left.edge;
    }
    // Selected is said by its dots alone, whether the pointer is on it or not. Light inside is for the others.
    if (attention.incident && item.id !== selected) lightMark(mark, attention.incident(item.id), grooves);
    return [item.id, mark];
  }));
  const scene: Scene = { marks: [...marks.values()], lines: [] };
  const poses = new Map<string, NamePose>(), named = new Set<string>();

  /**
   * What joins the same two marks. Lines of one kind share a stroke, as any
   * canvas's do; a tie between kinds and a folded item are each a line of
   * their own, side by side with the others.
   */
  const pairs = new Map<string, Join[][]>();
  for (const join of joins) {
    const key = parallelGroupKey(join.from, join.to), beside = pairs.get(key) ?? [];
    const alone = join.is === "is a kind of" || join.is === "is one of" || Boolean(join.folded);
    const shared = alone ? undefined : beside.find(([first]) => !first.folded && first.is !== "is a kind of" && first.is !== "is one of");
    if (shared) shared.push(join); else beside.push([join]);
    pairs.set(key, beside);
  }
  // One side for all of them, whichever way each goes, or two that go opposite ways would be moved onto each other.
  const asideOf = ({ from, to }: Join, place: number, count: number) => from === to ? 0 : (place - (count - 1) / 2) * ASIDE * (from < to ? 1 : -1);
  // The names a mark drew to it go back once another is looked at, or they would pile up wherever one has been.
  // Not before: they must be there while the pointer goes to one.
  if (subjects.hovered !== null && positions.has(subjects.hovered)) for (const { id, from, to } of joins)
    if (![from, to].some((end) => end === subjects.hovered || end === subjects.selected)) memory.delete(nameId(id));
  const bodies = new Map([...marks].map(([id, mark]) => [id, { at: at(id), rim: rimOf(mark) }]));
  const resting = names ? placesOf([...pairs.values()].flatMap((beside) => beside.flatMap((group, place): RestingName[] => {
    const [first] = group, text = group.length > 1 ? countLabel(group.length) : textOf(first);
    return first.folded || !text ? [] : [{ id: first.id, from: first.from, to: first.to, half: lineNameWidth(text, group.length === 1 && isColumns(first)) / 2, aside: asideOf(first, place, beside.length) }];
  })), new Map(items.map((item) => [item.id, { at: { x: item.at[0], y: item.at[1] }, rim: rimOf(marks.get(item.id)!) }])), items) : null;
  for (const beside of pairs.values()) beside.forEach((group, place) => {
    const [first] = group, { from, to, folded } = first, aside = asideOf(first, place, beside.length);
    if (folded || !textOf(first)) {
      scene.lines.push({ ...sceneStroke(strokeId(first.id), from, to, lineLook(first.is), matter, folded ? markLook(folded.is, { recorded: folded.recorded, through: folded.through }) : null, LINE.strength), aside, carries: folded?.id });
      const text = textOf(first), id = nameId(first.id);
      if (!folded || !text) return;
      const pose: NamePose = { from, to, near: undefined, offset: { x: 0, y: 0 }, half: lineNameWidth(text) / 2, owner: id, count: false, bead: true };
      // It is the item's name, not the line's, so it shows as a mark's does.
      poses.set(id, pose); named.add(id);
      scene.lines.push({ ...sceneLineName(id, from, to, matter, { text, shown: true, beside: true, station: poseStation(pose, at(from), at(to)) }), aside, carries: folded.id });
      return;
    }
    const said = group.map((join): NamedLine => ({ id: nameId(join.id), from: join.from, to: join.to, text: textOf(join), isData: isColumns(join) }));
    const unverified = group.every((join) => join.is.startsWith("unverified")), look = lineLook(unverified ? first.is : group.find((join) => !join.is.startsWith("unverified"))!.is);
    const bothWays = group.some((join) => join.from !== from);
    scene.lines.push(...namedLines(said, {
      at, rim: (id) => rimOf(marks.get(id)!), matter, attention, selected, selectedIsMark: positions.has(selected ?? ""), subjects, memory, opened, poses, named,
      rest: "middle", bodies, place: resting?.get(first.id), aside, look: bothWays ? { ...look, head: null } : look, strength: LINE.strength,
      strokeId: ({ id }) => strokeId(joinOf(id)!), summaryId: ({ id }) => `count:${id}`, countLabel,
    }));
  });
  return { scene, poses, named, edges };
}
