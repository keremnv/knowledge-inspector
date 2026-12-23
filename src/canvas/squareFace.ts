/**
 * What a square shows inside it, for each face of `design/language.ts`: lines,
 * words, where its name stands, and how large that makes it. Geometry only,
 * from the square's middle.
 */
import type { SquareFace } from "../design/language";
import { FACE, MARK } from "../design/sizes";
import { FONT_MONO_FAMILY } from "../design/type";
import type { Point } from "./fieldPlacement";
import type { NamePlace } from "./scene";
import { fitted, textWidth } from "./text";

export type SceneFace = {
  rules: [from: Point, to: Point][];
  /** Recorded characters, so in the mono face; `ours` is KI's own word, a count. Each starts at its place and runs right. */
  words: { text: string; at: Point; ours: boolean }[];
};
type Faced = SceneFace & { place?: NamePlace; width: number; height: number };

const across = (y: number, width: number): [Point, Point] => [{ x: -width / 2, y }, { x: width / 2, y }];

/**
 * `holds` is what is inside: a table's columns, or a row's values. A listed
 * square is drawn round its words: as wide as the widest of them, and a line
 * high for each. What is past the last line is counted.
 */
export function squareFace(face: SquareFace, name: string, holds: readonly string[]): Faced {
  const side = MARK.side, half = side / 2, square = { width: side, height: side };
  if (face === "listed") {
    const { step, top, size } = FACE, larger = (FACE.name - size) / 2, weight = MARK.name.weight, room = FACE.widest - 2 * FACE.side;
    const shown = holds.length > FACE.words ? holds.slice(0, FACE.words - 1) : holds, more = holds.length - shown.length;
    const lines = [...shown.map((text) => ({ text: fitted(text, size, weight, room, FONT_MONO_FAMILY), ours: false })),
      ...(more ? [{ text: `+ ${more} more`, ours: true }] : [])];
    const widest = Math.max(Math.min(room, textWidth(name, FACE.name, weight)), ...lines.map((line) => textWidth(line.text, size, weight, line.ours ? undefined : FONT_MONO_FAMILY)));
    // Whole pixels, so its edges are drawn sharp.
    const width = Math.max(FACE.narrowest, 2 * Math.ceil(widest / 2 + FACE.side)), height = 2 * (top + larger) + step * lines.length;
    const left = -width / 2 + FACE.side, first = -height / 2 + top + larger;
    return {
      width, height,
      // A little more than it measures, or the renderer cuts a name that just fits.
      place: { x: left, y: first, align: "left", size: FACE.name, width: width - 2 * FACE.side + 2, lines: 1 },
      rules: lines.length ? [across(first + step / 2 + larger, width)] : [],
      words: lines.map((line, i) => ({ ...line, at: { x: left, y: first + larger + step * (i + 1) } })),
    };
  }
  // Thirds: the middle one has room for a name of two lines.
  if (face === "ruled") return { ...square, rules: [across(-side / 6, side), across(side / 6, side)], words: [] };
  if (face === "key column") {
    const at = -half + FACE.key;
    return { ...square, rules: [[{ x: at, y: -half }, { x: at, y: half }]], words: [],
      place: { x: FACE.key / 2, y: 0, align: "center", size: MARK.name.size, width: side - FACE.key - 8, lines: MARK.name.lines } };
  }
  return { ...square, rules: [], words: [] };
}
