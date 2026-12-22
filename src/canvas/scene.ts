/**
 * What is on the canvas, in KI's words: marks, the lines between them, and
 * their names. This is what the rest of KI hands to a renderer, and all a
 * renderer is told. Plain data: no renderer's vocabulary, no React, no DOM.
 *
 * The one renderer is `src/g6`, which turns a scene into AntV G6's (`toG6.ts`).
 * A native app would replace that folder and keep this.
 */
import type { LinePattern, MarkLook } from "../design/language";
import { reflected } from "../design/light";
import type { Roles } from "../design/roles";
import { LINE, MARK } from "../design/sizes";
import type { Point } from "./fieldPlacement";
import { PAINT_LAYER_MARK, PAINT_LAYER_NAME, PAINT_LAYER_STROKE } from "./fieldLayers";
import type { LineNameStation } from "./lineNames";
import { lineNameWidth } from "./text";

/** The greys a scene is drawn in: one room's roles for matter. */
export type Matter = Pick<Roles, "field" | "mark" | "onMark">;

export type SceneMark = {
  id: string;
  shape: MarkLook["shape"];
  at: Point;
  /** Across, in canvas pixels. */
  size: number;
  /** The body's colour, and how strongly it is laid over `ground`. */
  fill: string;
  strength: number;
  /** Opaque under the body, so nothing beneath a mark shows through it. */
  ground: string;
  /** Paint order: higher is in front (`fieldLayers.ts`). */
  depth: number;
  name: { text: string; ink: string };
};

type LineEnds = {
  id: string;
  from: string;
  to: string;
  depth: number;
};

/** The one stroke between two marks, however many names share it. */
export type SceneStroke = LineEnds & {
  kind: "stroke";
  ink: string;
  width: number;
  strength: number;
  /** What the stroke is mixed against, so crossing strokes do not darken. */
  ground: string;
  pattern: LinePattern;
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
  station: LineNameStation;
};

export type SceneLine = SceneStroke | SceneLineName;

export type Scene = { marks: SceneMark[]; lines: SceneLine[] };

export const emptyScene = (): Scene => ({ marks: [], lines: [] });

export const isLineName = (line: SceneLine): line is SceneLineName => line.kind !== "stroke";

export function sceneMark(id: string, at: Point, name: string, look: MarkLook, matter: Matter): SceneMark {
  const open = look.body === "outline";
  return {
    id,
    shape: look.shape,
    at,
    size: MARK.diameter,
    // No edge of its own. A mark is a mass, not an outline: an edge in the
    // fill's colour is invisible at full strength and grows a dark rim at any
    // other, because fill and stroke are painted one over the other. An open
    // mark is drawn by the ring around it.
    fill: open ? matter.field : matter.mark,
    strength: open ? 1 : MARK.strength,
    ground: matter.field,
    depth: PAINT_LAYER_MARK,
    name: { text: name, ink: open ? matter.mark : matter.onMark },
  };
}

/** Light reaching a mark lifts its body. Never its name: a name is not lit, it is read. */
export function lightMark(mark: SceneMark, lift: number): void {
  mark.strength = reflected(mark.strength, lift);
}

export function sceneStroke(id: string, from: string, to: string, pattern: LinePattern, matter: Matter): SceneStroke {
  return { kind: "stroke", id, from, to, depth: PAINT_LAYER_STROKE,
    ink: matter.mark, width: LINE.width, strength: LINE.strength, ground: matter.field, pattern };
}

export function sceneLineName(id: string, from: string, to: string, matter: Matter, options: {
  text: string;
  shown: boolean;
  station: LineNameStation;
}): SceneLineName {
  const shown = options.shown && Boolean(options.text);
  return { kind: "name", id, from, to, depth: PAINT_LAYER_NAME, text: options.text, shown, pressable: shown,
    ink: matter.mark, ground: matter.field, width: options.text ? lineNameWidth(options.text) : 0,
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
    pressable: options.pressable, ink: matter.mark, ground: matter.field, width: lineNameWidth(options.text),
    station: options.station };
}
