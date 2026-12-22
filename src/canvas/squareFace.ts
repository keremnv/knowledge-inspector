/**
 * What a square shows inside it, for each face of `design/language.ts`: lines,
 * words, and where its name stands. Geometry only, from the square's middle.
 */
import type { SquareFace } from "../design/language";
import { FACE, MARK } from "../design/sizes";
import { FONT_MONO_FAMILY } from "../design/type";
import type { Point } from "./fieldPlacement";
import type { NamePlace } from "./scene";
import { fitted } from "./text";

export type SceneFace = {
  rules: [from: Point, to: Point][];
  /** Recorded characters, so in the mono face, at the size of the name; `ours` is KI's own word, a count. Each starts at its place and runs right. */
  words: { text: string; at: Point; ours: boolean }[];
};

const across = (y: number): [Point, Point] => [{ x: -MARK.side / 2, y }, { x: MARK.side / 2, y }];

/** `holds` is what is inside: a table's columns, or a row's values. What does not fit is counted. The lines stand in the middle of the room under the strip. */
export function squareFace(face: SquareFace, holds: readonly string[]): SceneFace & { place?: NamePlace } {
  const half = MARK.side / 2;
  if (face === "listed") {
    const left = -half + FACE.side, width = MARK.side - 2 * FACE.side, top = -half + FACE.strip;
    const shown = holds.length > FACE.words ? holds.slice(0, FACE.words - 1) : holds, more = holds.length - shown.length;
    const lines = shown.length + (more ? 1 : 0), middle = (top + half) / 2;
    return {
      place: { x: left, y: -half + FACE.strip / 2, align: "left", size: FACE.size, width, lines: 1 },
      rules: [across(top)],
      words: [...shown.map((text) => ({ text: fitted(text, FACE.size, MARK.name.weight, width, FONT_MONO_FAMILY), ours: false })),
        ...(more ? [{ text: `+ ${more} more`, ours: true }] : [])]
        .map((word, i) => ({ ...word, at: { x: left, y: middle + (i - (lines - 1) / 2) * FACE.step } })),
    };
  }
  // Thirds: the middle one has room for a name of two lines.
  if (face === "ruled") return { rules: [across(-MARK.side / 6), across(MARK.side / 6)], words: [] };
  if (face === "key column") {
    const at = -half + FACE.key;
    return { rules: [[{ x: at, y: -half }, { x: at, y: half }]], words: [],
      place: { x: FACE.key / 2, y: 0, align: "center", size: MARK.name.size, width: MARK.side - FACE.key - 8, lines: MARK.name.lines } };
  }
  return { rules: [], words: [] };
}
