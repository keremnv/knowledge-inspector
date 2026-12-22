/**
 * What a meaning looks like. Layer 3 of the design, and the only place that
 * answers it: a component asks for "a row" or "an unverified reference",
 * never for a disc or a dash.
 *
 * The register (DECISIONS.md, 2026-12-22). Every signal has one meaning:
 *
 *   round          meaning: a concept, or a thing in it
 *   square         storage: a table, or a row in it
 *   outline        a kind
 *   solid          one of them
 *   dashed         stated, with nothing recorded or verified behind it
 *   dotted         selected
 *   tapered line   is a kind of; wide at the broader kind
 *   bead           an item folded onto the line it leads along
 *   light          near what a person touched
 *
 * Decided, and not all drawn yet. Today every mark is a row or a table drawn
 * as a solid disc, a selected mark also turns hollow, and there are no tapered
 * lines or beads. Those change here, and in the drawing that reads this.
 */

export type MarkShape = "round";
export type MarkBody = "solid" | "outline";
export type MarkLook = { shape: MarkShape; body: MarkBody };

export type MarkMeaning = "row" | "table";

/** To become square (and a table an outline) when the new marks are drawn. */
const MARKS: Record<MarkMeaning, MarkLook> = {
  row: { shape: "round", body: "solid" },
  table: { shape: "round", body: "solid" },
};

/** `selected` opens the body, for now: the dotted ring takes the place of its edge. */
export function markLook(meaning: MarkMeaning, selected: boolean): MarkLook {
  const look = MARKS[meaning];
  return selected ? { ...look, body: "outline" } : look;
}

export type LineMeaning = "reference" | "unverified reference";

/** Drawn, and left out, in pixels along the line; null is unbroken. */
export type LinePattern = readonly [drawn: number, gap: number] | null;

const LINES: Record<LineMeaning, LinePattern> = {
  reference: null,
  "unverified reference": [4, 4],
};

export const linePattern = (meaning: LineMeaning): LinePattern => LINES[meaning];
