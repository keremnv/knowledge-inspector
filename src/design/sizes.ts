/**
 * How big things are on the canvas, and how strongly they are drawn. Numbers
 * that follow from another number are computed from it, so changing one does
 * not leave the others silently wrong.
 *
 * In canvas pixels: what is drawn at 100% zoom.
 */

import { TYPE_SCALE } from "./type";

/** Mono on the canvas, in tables and under a mark's name. The one text below 9, and not a step of the scale: the owner's choice (2026-12-23 and 2026-12-25). */
const SMALL_MONO = 8;

export const MARK = {
  /** Across the disc. */
  diameter: 90,
  /**
   * Along the side of a square that shows only its name: the same area as the
   * disc. At 90 a square is a quarter more ink, and rows would look weightier
   * than things. One that lists what it holds is as large as that (`FACE`).
   */
  side: 80,
  /** An outline, drawn astride the rim. A little more than a line, so a kind is not mistaken for a loop of line. */
  edge: 1.5,
  /** The second edge of a kind with no table of its own: half as thick, and far enough inside the first to be told from it at half zoom. */
  inner: { width: 0.75, gap: 3 },
  /**
   * What a mark rests at, so that light has somewhere to take it.
   *
   * A disc used to be drawn at full strength, which meant the light law could
   * not touch it: `reflected` adds a share of what is *left*, and nothing was
   * left. Every visible lift was happening on the lines, which are one pixel
   * wide.
   *
   * Lower than it sounds, because a mark is an area and a line is a line. A
   * disc moving four levels of grey reads louder than a hairline moving
   * twelve, so equal numbers here would not be equal to a person.
   */
  strength: 0.78,
  name: {
    size: TYPE_SCALE.label,
    /** Regular, not semibold: Jost at 400 is already the sharp geometric face. */
    weight: 400,
    /** The share of the diameter a name may occupy. */
    width: 0.8,
    /** Lines a name may wrap to before it is cut short. */
    lines: 2,
    /** Multiple of the size between wrapped lines. */
    leading: 1.15,
    /** The ink's resting strength. */
    strength: 0.85,
  },
  /**
   * What is known of the data behind it, under its name: how many, or "not
   * connected". In mono, as what is said of data is, at the size mono has on
   * the canvas. `under` is from the middle of the name's last line to theirs.
   */
  note: { size: SMALL_MONO, under: 15 },
} as const;

/** Inside a square, for each face (`design/language.ts`). Distances from its edges. */
export const FACE = {
  /**
   * `listed`: drawn as large as its words ask for, in two rooms with a rule between them: the name
   * in the middle of its own, and what the thing holds under it, one `step` apart. `top` is from an
   * edge or the rule to the middle of the line of words beside it, so capitals clear every line
   * drawn, above, below and at the sides, by the same 7. The name stands by it too.
   */
  step: 13, top: 10, side: 7, words: 4,
  /** No narrower, or a table called `id` is a sliver; no wider, and what does not fit is cut. */
  narrowest: 40, widest: 130,
  /**
   * The name and what is under it: one size, in mono. What is the name is said by the rule under it.
   */
  size: SMALL_MONO,
  /** `key column`: how wide the column is. */
  key: 15,
} as const;

/** An item folded onto a line, and how near a press must be to mean it. */
export const BEAD = { size: 11, reach: 24, /** Between it and its name. */ gap: 3 } as const;

/** The space a mark keeps around itself: two marks stand at least twice this apart. */
export const MARK_ROOM = MARK.diameter / 2 + 7;

/** Where new matter lands round what it came from: the first ring, and each one after. */
export const RING = { radius: 190, tier: 120, slots: 8 } as const;

export const LINE = {
  width: 1,
  /** Quieter than a mark, so names read over it. */
  strength: 0.5,
  /** The two heads: along the line, and across it. The cup is larger, because it says more, and twice as wide as it is long: half a circle. Its arms end on the mark's edge. */
  head: { open: { length: 7, width: 8 }, cup: { length: 6, width: 12 } },
} as const;

/** The name of a line, sitting on it. */
export const LINE_NAME = {
  /**
   * Below a mark's name, not beside it: relation names are long, and a large
   * one competes with the marks. It was 7, which was smaller than anything in a
   * panel and hard to read at 100% zoom; 9 is the smallest text KI has.
   */
  size: TYPE_SCALE.count,
  /** One that is columns is in mono, as columns are wherever they stand, at the size mono has on the canvas. */
  dataSize: SMALL_MONO,
  /** Not heavier than a mark's name: the marks are the matter. */
  weight: 400,
  /**
   * The plate under the word: the field's own colour, so the line stops being
   * read under it. Stated outright rather than grown from the word, so nothing
   * pads it a second time.
   */
  height: 13,
  /** Air beside the word, per side. */
  padding: 4,
  /**
   * What an eye can still see after the word is centred by measurement. It
   * should stay near zero: a large value means the measurement is wrong.
   */
  nudge: 0,
  /**
   * How far the name stands from the rim of the mark it was asked from.
   *
   * A distance rather than a share: a name must not drift toward the middle
   * merely because somebody dragged the other end farther away.
   */
  along: 52,
  /** Air between the name's near edge and that rim, for names wider than `along` allows. */
  rimGap: 18,
  /** Between names stacked on one line, and how many stand in a stack. */
  stackGap: 4,
  stackMax: 4,
} as const;

/** An edge or a line made of dots: from one to the next, and across one. As thick as an outline, so dots are an edge too. */
export const DOTS = { gap: 5.5, size: MARK.edge } as const;

export const SELECTION = {
  /** How fast the dots travel, in screen pixels a second, and how long they take to reach it, in seconds. 0: they go at that speed from the first moment and stop from it (owner, 2026-12-25, for now; it was 0.4). */
  speed: 8,
  start: 0,
  /** Across a dot that may not move, for a person who asked for less motion: larger, since stillness cannot say it. */
  still: 2.5,
} as const;

/**
 * The distances between things in a panel, `--space-1` to `--space-8`, in CSS
 * pixels at the browser's default text size (written as rem, so they grow with
 * the text). Every margin, padding and gap is one of these, an `em` that follows
 * the word it sits beside, or a 1px hairline.
 *
 * There were about sixty lengths in use, many a fraction of a pixel apart. The
 * steps widen as they grow, because the eye reads distances by ratio: 2 and 4
 * are different, 14 and 16 are not.
 *
 *   1 2 3   inside a line: a word and its count, a control's own parts
 *   4 5     between lines and controls; the edge of a panel's rows
 *   6 7 8   between blocks; a panel's own margins
 */
export const SPACES = [2, 4, 6, 8, 12, 16, 24, 32] as const;

/**
 * How wide the canvas's find is while in use, in CSS pixels: room for about
 * twenty letters, two short names and the arrow between them. At rest it is as
 * wide as its word.
 */
export const FIND_WIDTH = 160;

/** Every control a panel puts on a line has one height: fields, chips, buttons, menus. In CSS pixels. */
export const CONTROL_HEIGHT = 26;

/**
 * What stands in front of what, back to front. Only things that can overlap
 * across the page: how a component stacks its own parts is its own business.
 */
export const LAYERS = {
  /** Over the canvas: the first invitation, what a restore says, lines passing beneath a mark, the selection. */
  quiet: 1, note: 2, pass: 7, ring: 8,
  /** Lists and menus opened from the instrument bar, inside it. */
  list: 20,
  panel: 30,
  /** Reads have stopped: over the panels, under the bars. */
  stopped: 35,
  bar: 40,
  menu: 60,
} as const;
