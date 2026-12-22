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
import type { Roles } from "../design/roles";
import { BEAD, DOTS, LINE, MARK } from "../design/sizes";
import { squareFace, type SceneFace } from "./squareFace";
import type { Point } from "./fieldPlacement";
import type { Rim } from "./lineNames";
import { PAINT_LAYER_MARK, PAINT_LAYER_NAME, PAINT_LAYER_STROKE } from "./fieldLayers";
import type { LineNameStation } from "./lineNames";
import { lineNameWidth } from "./text";

/** The greys a scene is drawn in: one room's roles for matter. */
export type Matter = Pick<Roles, "field" | "mark" | "onMark">;

/** Where a name stands in its mark, from the middle, and the room it has. */
export type NamePlace = { x: number; y: number; align: "left" | "center"; size: number; width: number; lines: number };

/** In the middle. A square is narrower than a disc and has no curve to clear, so the same words fit both. */
const MIDDLE: NamePlace = { x: 0, y: 0, align: "center", size: MARK.name.size, width: MARK.diameter * MARK.name.width, lines: MARK.name.lines };

/** An outline, and how strongly it is laid over the ground. */
export type SceneEdge = { ink: string; width: number; strength: number; pattern: LinePattern };

export type SceneMark = {
  id: string;
  shape: MarkLook["shape"];
  at: Point;
  /** Across a disc, or along a square's side, in canvas pixels. */
  size: number;
  /** The body's colour, and how strongly it is laid over `ground`. */
  fill: string;
  strength: number;
  /** Opaque under the body, so nothing beneath a mark shows through it. */
  ground: string;
  /** Null for a mass, and for a mark something else draws the edge of. */
  edge: SceneEdge | null;
  /** Paint order: higher is in front (`fieldLayers.ts`). */
  depth: number;
  name: { text: string; ink: string; place: NamePlace };
  /** What a square shows inside it besides its name. */
  face: SceneFace;
  /** A few words under the name. */
  note: string;
};

type LineEnds = {
  id: string;
  from: string;
  to: string;
  depth: number;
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
  /** It stands beside the line, at a bead, and does not break it. */
  beside: boolean;
  station: LineNameStation;
};

export type SceneLine = SceneStroke | SceneLineName;

export type Scene = { marks: SceneMark[]; lines: SceneLine[] };

export const emptyScene = (): Scene => ({ marks: [], lines: [] });

export const isLineName = (line: SceneLine): line is SceneLineName => line.kind !== "stroke";

export function sceneMark(id: string, at: Point, name: string, look: MarkLook, matter: Matter,
  { note = "", holds = [] }: { note?: string; holds?: readonly string[] } = {}): SceneMark {
  const solid = look.body === "solid", ink = solid ? matter.onMark : matter.mark;
  const { place = MIDDLE, ...face } = squareFace(look.face, holds);
  return {
    id,
    shape: look.shape,
    at,
    size: look.shape === "square" ? MARK.side : MARK.diameter,
    // A mass has no edge of its own: one in the fill's colour is invisible at
    // full strength and grows a dark rim at any other, because fill and stroke
    // are painted one over the other.
    fill: solid ? matter.mark : matter.field,
    strength: solid ? MARK.strength : 1,
    ground: matter.field,
    edge: look.body === "outline" ? outlineOf(look, matter, MARK.edge) : null,
    depth: PAINT_LAYER_MARK,
    name: { text: name, ink, place },
    face,
    note,
  };
}

const outlineOf = (look: MarkLook, matter: Matter, width: number): SceneEdge =>
  ({ ink: matter.mark, width, strength: MARK.strength, pattern: look.edge });

/** The rim a line and its name measure from. */
export const rimOf = ({ shape, size }: Pick<SceneMark, "shape" | "size">): Rim =>
  shape === "square" ? { shape: "box", halfWidth: size / 2, halfHeight: size / 2 } : { shape: "round", radius: size / 2 };

/** Light reaching a mark lifts what it is drawn in, its body or its edge. Never its name: a name is not lit, it is read. */
export function lightMark(mark: SceneMark, lift: number): void {
  if (mark.edge) mark.edge.strength = reflected(mark.edge.strength, lift);
  else mark.strength = reflected(mark.strength, lift);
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
  beside?: boolean;
  station: LineNameStation;
}): SceneLineName {
  const shown = options.shown && Boolean(options.text);
  return { kind: "name", id, from, to, depth: PAINT_LAYER_NAME, text: options.text, shown, pressable: shown,
    ink: matter.mark, ground: matter.field, width: options.text ? lineNameWidth(options.text) : 0, beside: options.beside ?? false,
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
    pressable: options.pressable, ink: matter.mark, ground: matter.field, width: lineNameWidth(options.text), beside: false,
    station: options.station };
}
