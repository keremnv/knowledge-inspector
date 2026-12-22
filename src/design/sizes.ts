/**
 * How big things are on the canvas, and how strongly they are drawn. Numbers
 * that follow from another number are computed from it, so changing one does
 * not leave the others silently wrong.
 *
 * In canvas pixels: what is drawn at 100% zoom.
 */

export const MARK = {
  /** Across the disc. */
  diameter: 90,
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
    size: 11,
    /** Regular, not semibold: Jost at 400 is already the sharp geometric face. */
    weight: 400,
    /** The share of the diameter a name may occupy. */
    width: 0.8,
    /** Lines a name may wrap to before it is cut short. */
    lines: 2,
    /** Multiple of the size between wrapped lines. */
    leading: 1.15,
    /** Optical centring inside the mark. */
    nudge: 2,
    /** The ink's resting strength. */
    strength: 0.85,
  },
} as const;

/** The space a mark keeps around itself: two marks stand at least twice this apart. */
export const MARK_ROOM = MARK.diameter / 2 + 7;

/** Where new matter lands round what it came from: the first ring, and each one after. */
export const RING = { radius: 190, tier: 120, slots: 8 } as const;

export const LINE = {
  width: 1,
  /** Quieter than a mark, so names read over it. */
  strength: 0.5,
} as const;

/** The name of a line, sitting on it. */
export const LINE_NAME = {
  /**
   * Below a mark's name, not beside it. Relation names are long, and a plate
   * wide enough to hold one at 10px starts competing with the marks.
   */
  size: 7,
  /** Not heavier than a mark's name: the marks are the matter. */
  weight: 400,
  /**
   * The plate under the word: the field's own colour, so the line stops being
   * read under it. Stated outright rather than grown from the word, so nothing
   * pads it a second time.
   */
  height: 10,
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

export const SELECTION = {
  /** The dots: how far apart, how thick, and how fast they travel (screen pixels a second). */
  dotGap: 4.5,
  line: 1.5,
  speed: 8,
} as const;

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
