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
 * Each rule holds wherever it can: a folded table is a square bead, a folded
 * concept an outlined one. `/controls#marks` draws all of it.
 *
 * The Source workspace still draws every row and table as a solid disc that
 * opens when it is selected (`markLookToday`), until the owner has judged these.
 */

export type MarkShape = "round" | "square";
/**
 * `solid` is a mass with no edge. `outline` is an edge round the field.
 * `open` is an outline drawn by something else: today's selected mark, whose
 * edge is the ring around it.
 */
export type MarkBody = "solid" | "outline" | "open";

/** Drawn, and left out, in pixels along the line; null is unbroken. */
export type LinePattern = readonly [drawn: number, gap: number] | null;

/** `edge` is how an outline is drawn. A solid or open mark has none. */
export type MarkLook = { shape: MarkShape; body: MarkBody; edge: LinePattern };

/** Stated, with nothing recorded or verified behind it: the same on a line and round a mark. */
const DASHED: LinePattern = [4, 4];

export type MarkMeaning = "concept" | "thing" | "table" | "row";

const MARKS: Record<MarkMeaning, { shape: MarkShape; body: "solid" | "outline" }> = {
  concept: { shape: "round", body: "outline" },
  thing: { shape: "round", body: "solid" },
  table: { shape: "square", body: "outline" },
  row: { shape: "square", body: "solid" },
};

/**
 * What a mark looks like. `recorded: false` is a kind that nothing is recorded
 * under directly, such as a concept that only has narrower kinds. Selection is
 * not asked for: it is a ring outside the mark, and what a thing is does not
 * change by being selected.
 */
export function markLook(meaning: MarkMeaning, { recorded = true }: { recorded?: boolean } = {}): MarkLook {
  const look = MARKS[meaning];
  return { ...look, edge: look.body === "outline" && !recorded ? DASHED : null };
}

/** The Source workspace's marks, for now. */
export const markLookToday = (selected: boolean): MarkLook =>
  ({ shape: "round", body: selected ? "open" : "solid", edge: null });

export type LineMeaning =
  /** Between tables, or rows. */
  | "reference" | "unverified reference"
  /** Between concepts, or things: what the ontology says joins them. */
  | "link"
  /** From meaning to storage: where a concept or a thing is read from. */
  | "mapping"
  /** From the narrower kind to the broader one. */
  | "is a kind of";

/** `tapered` widens toward the end the line goes to. */
export type LineLook = { form: "even" | "tapered"; pattern: LinePattern };

const EVEN: LineLook = { form: "even", pattern: null };

/** A link, a join and a mapping are told apart by what they join, round or square, and need no form of their own. */
const LINES: Record<LineMeaning, LineLook> = {
  reference: EVEN,
  "unverified reference": { form: "even", pattern: DASHED },
  link: EVEN,
  mapping: EVEN,
  "is a kind of": { form: "tapered", pattern: null },
};

export const lineLook = (meaning: LineMeaning): LineLook => LINES[meaning];
