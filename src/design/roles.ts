/**
 * What each grey is for, in each room. Layer 2 of the design: it reads the
 * greys and nothing else, and everything that paints reads this.
 *
 * Three rooms. `light` and `dark` follow the browser. `black` is where
 * definitions are drawn unless a person asks for another (DECISIONS.md,
 * 2026-12-22 and 2026-12-25): Source's schema is always in it. It is grey where
 * `dark` is slate, and black where `dark` is not, so opening it never looks
 * like dimming the lights.
 *
 * Monochrome on purpose. Shape, fill and pattern carry meaning
 * (`language.ts`); a colour would have to earn one.
 */
import { BLACK, GREYS } from "./greys";
import { LINE, MARK } from "./sizes";

export type Appearance = "light" | "dark";
export type Room = Appearance | "black";

export type Roles = {
  /** The canvas, and the Reader that stands on it. */
  field: string;
  /** Tables and other panels. */
  panel: string;
  /** Words. */
  ink: string;
  /**
   * Words that are not the point: labels, counts, what a control says at rest.
   * Quieter than ink, and still easy to read: at least 4.5:1 against the field
   * and the panel (WCAG AA, held by `tests/design.spec.ts`). It was about 3:1.
   */
  muted: string;
  /** Hairlines. */
  rule: string;
  /** A mark's body, a line, and the name of a line. */
  mark: string;
  /** A name inside a solid mark. */
  onMark: string;
};

const { gray, slateDark, grayDark } = GREYS;

export const ROOMS: Record<Room, Roles> = {
  light: {
    // Step 2, not step 3. A mark that reflects light has to rest below full
    // strength, and what it rests *against* sets how much of that reading
    // survives: on a step 3 ground a disc at 0.78 and the same disc at 0.84
    // were four levels apart, which is nothing. A lighter field is not a
    // lighter look: it is the room the light law needs to be seen at all.
    field: gray[2],
    panel: gray[3],
    ink: gray[12],
    muted: gray[11],
    rule: gray[6],
    mark: gray[12],
    onMark: gray[2],
  },
  dark: {
    field: slateDark[1],
    panel: slateDark[2],
    ink: slateDark[12],
    muted: slateDark[11],
    rule: slateDark[6],
    mark: slateDark[11],
    onMark: slateDark[1],
  },
  black: {
    // Off the scale, so it cannot share a colour with the dark room's field.
    field: BLACK,
    panel: BLACK,
    ink: grayDark[12],
    muted: grayDark[11],
    rule: grayDark[4],
    mark: grayDark[12],
    onMark: grayDark[1],
  },
};

/**
 * How strongly a mark's outline is drawn at rest, over the field. In light and
 * dark it is the grey of the lines, so that marks and lines are one drawing
 * (owner, 2026-12-25). Black keeps outlines brighter than lines: it is the
 * stark one.
 */
export const OUTLINES: Record<Room, number> = { light: LINE.strength, dark: LINE.strength, black: MARK.strength };

/**
 * Ink laid thinly over whatever is beneath, in percent, so it shows on the
 * field and on a panel alike. A tint says something about a control; light on
 * the canvas is a different thing (`light.ts`).
 */
export const TINTS = { hover: 7, selected: 12, found: 14, scrollbar: 30 } as const;

/** How strongly something is drawn that is there and not in use: a control that cannot be pressed, a choice that is off. */
export const FADES = { disabled: 0.42, off: 0.28 } as const;
