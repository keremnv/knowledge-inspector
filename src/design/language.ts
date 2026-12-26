/**
 * What a meaning looks like. Layer 3 of the design, and the only place that
 * answers it: a component asks for "a row" or "an unverified reference",
 * never for a disc or a dotted line.
 *
 * The register (DECISIONS.md, 2026-12-22). Every signal has one meaning:
 *
 *   round          meaning: a concept, or a thing in it
 *   square         storage: a table, or a row in it
 *   outline        a kind
 *   solid          one of them
 *   dotted         stated, with nothing recorded or verified behind it
 *   double edge    a kind with no table of its own: what is in it is in its
 *                  narrower kinds. What Palantir calls an interface
 *   dots moving    selected: the mark's own edge, never a second one round it
 *   cup            is a kind of, as in A ⊂ B: it opens toward the broader kind.
 *                  With the line run into it, as in a ∈ B, is one of
 *   open head      which way a link or a join was declared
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
 * `open` is a selected mark of either body: its edge is the travelling dots
 * (`canvas/SelectionRing.tsx`), so no edge is drawn beneath them.
 */
export type MarkBody = "solid" | "outline" | "open";

/** Made of dots (`DOTS` in `sizes.ts` says how large and how far apart), or, when null, unbroken. */
export type LinePattern = "dotted" | null;

/**
 * What a square does with the room inside it. A disc has only its name.
 *
 *   plain       its name, in the middle
 *   listed      its name in a strip along the top, and under it what it holds:
 *               a table's columns, a row's values
 *   ruled       its name between two lines, as on ruled paper
 *   key column  a narrow column down the left, and its name beside it
 *
 * The owner leans to `listed` (2026-12-22). The others stay on `/controls#marks`
 * until it is settled.
 */
export const SQUARE_FACES = ["listed", "ruled", "key column", "plain"] as const;
export type SquareFace = typeof SQUARE_FACES[number];

/** `edge` is how an outline is drawn. A solid or open mark has none. */
/** `double`: a second, thinner edge just inside the first. It is there whether the mark is selected or not. */
export type MarkLook = { shape: MarkShape; body: MarkBody; edge: LinePattern; double: boolean; face: SquareFace };

export type MarkMeaning = "concept" | "thing" | "table" | "row";

const MARKS: Record<MarkMeaning, { shape: MarkShape; body: "solid" | "outline" }> = {
  concept: { shape: "round", body: "outline" },
  thing: { shape: "round", body: "solid" },
  table: { shape: "square", body: "outline" },
  row: { shape: "square", body: "solid" },
};

/**
 * What a mark looks like. `recorded: false` is a kind that nothing is recorded
 * under at all. `through` is one with nothing of its own, whose narrower kinds
 * have it. A selected mark's own edge becomes the dots; a solid one opens so
 * they can be seen.
 */
export function markLook(meaning: MarkMeaning, { recorded = true, through = false, selected = false, face = "plain" }:
  { recorded?: boolean; through?: boolean; selected?: boolean; face?: SquareFace } = {}): MarkLook {
  const look = MARKS[meaning];
  return { ...look, ...(selected ? { body: "open" } : {}), edge: look.body === "outline" && !recorded && !selected ? "dotted" : null, double: look.body === "outline" && through, face: look.shape === "square" ? face : "plain" };
}

/** The Source workspace's marks, for now. */
export const markLookToday = (selected: boolean): MarkLook =>
  ({ shape: "round", body: selected ? "open" : "solid", edge: null, double: false, face: "plain" });

export type LineMeaning =
  /** Between tables, or rows. */
  | "reference" | "unverified reference"
  /** Between concepts, or things: what the ontology says joins them. */
  | "link" | "unverified link"
  /** From meaning to storage: where a concept or a thing is read from. */
  | "mapping"
  /** From an item to one of the things it joins, drawn as one line while the item is folded onto it. */
  | "folded"
  /** From the narrower kind to the broader one. */
  | "is a kind of"
  /** From a thing to its concept. The two are never on one canvas (decided 2026-12-22), so only the marks page draws it. */
  | "is one of";

/**
 * What stands at the end a line goes to. An arrowhead, `->`, only for which way
 * something was declared. For kinds, the signs of set theory: a cup open toward
 * the larger set (owner, 2026-12-22, in place of UML's hollow arrowhead).
 */
export type LineHead = "open" | "subset" | "member" | null;
export type LineLook = { head: LineHead; pattern: LinePattern };

/** A link, a join and a mapping are told apart by what they join, round or square. */
const LINES: Record<LineMeaning, LineLook> = {
  reference: { head: "open", pattern: null },
  "unverified reference": { head: "open", pattern: "dotted" },
  link: { head: "open", pattern: null },
  "unverified link": { head: "open", pattern: "dotted" },
  // Between a round mark and a square one, which end is the data is plain.
  mapping: { head: null, pattern: null },
  // The item points at both its ends, so neither is where the line goes.
  folded: { head: null, pattern: null },
  "is a kind of": { head: "subset", pattern: null },
  "is one of": { head: "member", pattern: null },
};

export const lineLook = (meaning: LineMeaning): LineLook => LINES[meaning];

/** The Source workspace's lines, for now: which way a reference goes is said in the Reader. */
export const lineLookToday = (meaning: "reference" | "unverified reference"): LineLook => ({ ...LINES[meaning], head: null });
