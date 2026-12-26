/**
 * What is on the canvas, in KI's words: marks, the lines between them, and
 * their names. This is what the rest of KI hands to a renderer, and all a
 * renderer is told. Plain data: no renderer's vocabulary, no React, no DOM.
 *
 * The one renderer is `src/g6`, which turns a scene into AntV G6's (`toG6.ts`).
 * A native app would replace that folder and keep this.
 */
import type { LineHead, LineLook, LinePattern, MarkLook } from "../design/language";
import { premixedInk } from "../design/ink";
import { reflected } from "../design/light";
import { OUTLINES, ROOMS, type Roles, type Room } from "../design/roles";
import { BEAD, DOTS, LINE, MARK } from "../design/sizes";
import { squareFace, type SceneFace } from "./squareFace";
import type { Point } from "./fieldPlacement";
import type { Rim } from "./lineNames";
import { PAINT_LAYER_MARK, PAINT_LAYER_NAME, PAINT_LAYER_STROKE } from "./fieldLayers";
import type { LineNameStation } from "./lineNames";
import { lineNameWidth, noteDrop } from "./text";

/** The greys a scene is drawn in: one room's roles for matter. */
export type Matter = Pick<Roles, "field" | "mark" | "onMark"> & { /** How strongly an outline is drawn at rest. */ outline: number };

const matterOf = (room: Room): Matter => ({ ...ROOMS[room], outline: OUTLINES[room] });
export const MATTER: Record<Room, Matter> = { light: matterOf("light"), dark: matterOf("dark"), black: matterOf("black") };

/** Where a name stands in its mark, from the middle, and the room it has. */
export type NamePlace = { x: number; y: number; align: "left" | "center"; size: number; width: number; lines: number; /** Its face, where that is not Jost. */ family?: string };

/** In the middle. A square is narrower than a disc and has no curve to clear, so the same words fit both. */
const MIDDLE: NamePlace = { x: 0, y: 0, align: "center", size: MARK.name.size, width: MARK.diameter * MARK.name.width, lines: MARK.name.lines };

/** An outline, and how strongly it is laid over the ground. */
export type SceneEdge = { ink: string; width: number; strength: number; pattern: LinePattern };

export type SceneMark = {
  id: string;
  shape: MarkLook["shape"];
  at: Point;
  /** In canvas pixels. As wide as it is high, unless it is a square drawn round what it lists. */
  width: number;
  height: number;
  /** The body's colour, and how strongly it is laid over `ground`. */
  fill: string;
  strength: number;
  /** For light that comes and goes gently (`GROOVES`): how much of it reaches the mark. Otherwise 0, and it answers the pointer at once, as a button does. */
  light: number;
  /** How strong the two wedges of light on a disc are (`shine.ts`), over the body and under the name, and what they are drawn in. */
  shine: number;
  shineInk: string;
  /** Opaque under the body, so nothing beneath a mark shows through it. */
  ground: string;
  /** Null for a mass, and for a mark something else draws the edge of. */
  edge: SceneEdge | null;
  /** A second edge inside the first, `inset` from the rim to its middle. The canvas draws it even where something else draws the first. */
  inner: { ink: string; width: number; strength: number; inset: number } | null;
  /** Paint order: higher is in front (`fieldLayers.ts`). */
  depth: number;
  name: { text: string; ink: string; place: NamePlace };
  /** What a square shows inside it besides its name. */
  face: SceneFace;
  /** What is known of its data, under the name, and whether it is showing now. */
  note: string;
  noteShown: boolean;
  /** How far under the middle they stand. */
  noteDrop: number;
  /** For a mark something else draws the edge of: the edge it is given back if it leaves the canvas so. */
  left: SceneEdge | null;
};

type LineEnds = {
  id: string;
  from: string;
  to: string;
  depth: number;
  /** The item folded onto it, so that opening it is seen to be that item leaving the line. */
  carries?: string;
  /** How far to the right of the straight way between its marks, seen going along it, when several lines join the same two. */
  aside?: number;
};

/** An item folded onto its line: drawn as its own mark would be, small. */
export type SceneBead = { shape: MarkLook["shape"]; size: number; reach: number; fill: string; edge: SceneEdge | null };

/** The one stroke between two marks, however many names share it. */
export type SceneStroke = LineEnds & {
  kind: "stroke";
  ink: string;
  width: number;
  strength: number;
  /** What the stroke is mixed against, so crossing strokes do not darken. */
  ground: string;
  pattern: LinePattern;
  /** At the end the line goes to. */
  head: LineHead;
  bead: SceneBead | null;
};

/**
 * A name standing on a line. It carries no stroke of its own: a name that drew
 * its line would paint it over the names placed before it.
 */
export type SceneLineName = LineEnds & {
  /** `count` stands in for several names at rest. It is not one of them, and is only a target while it can open them. */
  kind: "name" | "count";
  text: string;
  shown: boolean;
  /** Whether a press on it is meant for it. */
  pressable: boolean;
  ink: string;
  /** Under the word, so the line stops being read there. */
  ground: string;
  width: number;
  /** It is columns, and so in mono. */
  isData: boolean;
  /** It stands beside the line, at a bead, and does not break it. */
  beside: boolean;
  station: LineNameStation;
};

export type SceneLine = SceneStroke | SceneLineName;

export type Scene = { marks: SceneMark[]; lines: SceneLine[] };

export const emptyScene = (): Scene => ({ marks: [], lines: [] });

export const isLineName = (line: SceneLine): line is SceneLineName => line.kind !== "stroke";

export function sceneMark(id: string, at: Point, name: string, look: MarkLook, matter: Matter,
  { note = "", noteShown = true, holds = [] }: { note?: string; noteShown?: boolean; holds?: readonly string[] } = {}): SceneMark {
  const solid = look.body === "solid", ink = solid ? matter.onMark : matter.mark;
  const square = look.shape === "square" ? squareFace(look.face, name, holds) : null;
  const { place = MIDDLE, width = MARK.diameter, height = MARK.diameter, rules = [], words = [] } = square ?? {};
  return {
    id,
    shape: look.shape,
    at,
    width, height,
    // A mass has no edge of its own: one in the fill's colour is invisible at
    // full strength and grows a dark rim at any other, because fill and stroke
    // are painted one over the other.
    fill: solid ? matter.mark : matter.field,
    strength: solid ? MARK.strength : 1,
    light: 0, shine: 0, shineInk: matter.mark,
    ground: matter.field,
    edge: look.body === "outline" ? outlineOf(look, matter, MARK.edge) : null,
    inner: look.double ? { ink: matter.mark, width: MARK.inner.width, strength: matter.outline, inset: MARK.edge / 2 + MARK.inner.gap + MARK.inner.width / 2 } : null,
    depth: PAINT_LAYER_MARK,
    name: { text: name, ink, place },
    face: { rules, words },
    note, noteShown, noteDrop: noteDrop(name), left: null,
  };
}

const outlineOf = (look: MarkLook, matter: Matter, width: number): SceneEdge =>
  ({ ink: matter.mark, width, strength: matter.outline, pattern: look.edge });

/** The rim a line and its name measure from. */
export const rimOf = ({ shape, width, height }: Pick<SceneMark, "shape" | "width" | "height">): Rim =>
  shape === "square" ? { shape: "box", halfWidth: width / 2, halfHeight: height / 2 } : { shape: "round", radius: width / 2 };

/**
 * How much of the light an outline's body takes. The field inside it warms and
 * its edges stay as they are; it stays far from a solid mark: at most this
 * times `LIFT` of the way to one.
 */
const GLOW = 0.28;
/**
 * Light as on a record, off for now (`grooves` in `storage.ts`). An outlined
 * disc has a little of it all over and the rest in two wedges, `shine` in their
 * middle; a square has an even light still, faint enough to stand beside it.
 */
const GROOVES = { disc: 0.04, shine: 0.14, square: 0.12 };

/** Light reaching a mark lifts its body, never its edges, and never its name: a name is not lit, it is read. */
export function lightMark(mark: SceneMark, lift: number, grooves = false): void {
  const outline = mark.edge ?? mark.left, disc = mark.shape === "round";
  if (outline) mark.fill = premixedInk(outline.ink, mark.ground, (!grooves ? GLOW : disc ? GROOVES.disc : GROOVES.square) * lift);
  else mark.strength = reflected(mark.strength, lift);
  if (!grooves) return;
  mark.light = lift;
  if (outline && disc) mark.shine = GROOVES.shine * lift;
}

/**
 * `folded` is the look of an item folded onto the line, if there is one. A line
 * is the grey of a mark's body and edge, so what is drawn is one material; the
 * Source workspace still asks for its quieter line.
 */
export function sceneStroke(id: string, from: string, to: string, look: LineLook, matter: Matter, folded: MarkLook | null = null, strength: number = MARK.strength): SceneStroke {
  return { kind: "stroke", id, from, to, depth: PAINT_LAYER_STROKE, ink: matter.mark,
    width: look.pattern ? DOTS.size : LINE.width, head: look.head,
    strength, ground: matter.field, pattern: look.pattern,
    bead: folded && { shape: folded.shape, size: BEAD.size, reach: BEAD.reach,
      fill: folded.body === "solid" ? premixedInk(matter.mark, matter.field, MARK.strength) : matter.field,
      edge: folded.body === "outline" ? outlineOf(folded, matter, MARK.edge) : null } };
}

export function sceneLineName(id: string, from: string, to: string, matter: Matter, options: {
  text: string;
  shown: boolean;
  isData?: boolean;
  beside?: boolean;
  station: LineNameStation;
}): SceneLineName {
  const shown = options.shown && Boolean(options.text);
  return { kind: "name", id, from, to, depth: PAINT_LAYER_NAME, text: options.text, shown, pressable: shown,
    ink: matter.mark, ground: matter.field, width: options.text ? lineNameWidth(options.text, options.isData) : 0, isData: options.isData ?? false, beside: options.beside ?? false,
    station: options.station };
}

/**
 * How many names a line carries, said once for all of them.
 *
 * Several claims between the same two marks share one line, so at rest their
 * names are a stack for a line that has no name of its own. The count stands in
 * until someone looks. Its ink is a name's ink: light means nearness to what a
 * person touched, so a quieter count would claim something nothing on the
 * field explains.
 */
export function sceneCount(id: string, from: string, to: string, matter: Matter, options: {
  text: string;
  shown: boolean;
  pressable: boolean;
  station: LineNameStation;
}): SceneLineName {
  return { kind: "count", id, from, to, depth: PAINT_LAYER_NAME, text: options.text, shown: options.shown,
    pressable: options.pressable, ink: matter.mark, ground: matter.field, width: lineNameWidth(options.text), isData: false, beside: false,
    station: options.station };
}
