/**
 * Type: sizes, leading, weights and faces.
 *
 * Two sizes for four jobs (DECISIONS.md, 2026-12-22). A stylesheet writes
 * `var(--type-label)` and never a number; `scripts/check_field_laws.py` holds
 * it to that.
 *
 *   count     9 px   a number beside a name; a name on a line, on the canvas
 *   label    11 px   controls, table cells, captions, a mark's name
 *   reading  11 px   what a person came to read: values in the Reader, prose
 *   title    11 px   what a panel is about
 *
 * The last two were 13 and 16; the owner prefers them at 11. So what is a
 * title is said by weight and place alone. The four names stay, so either can
 * be given a size of its own again here, in one number.
 *
 * There were five, of about 9, 10, 11, 12 and 15 px, and most text sat at the
 * two smallest. Neighbours a pixel apart were not told apart by anybody, so
 * they said nothing. Difference inside a size comes from ink, full or muted,
 * and from one heavier weight.
 *
 * Nothing is smaller than 9, but for the mono in a table on the canvas (`sizes.ts`, FACE). At that size contrast matters more, which is why
 * muted words are no longer as faint as they were (`roles.ts`).
 */

export type TypeStep = "count" | "label" | "reading" | "title";

/** In CSS pixels at the browser's default text size. Written as rem, so a reader's own size is respected. */
export const TYPE_SCALE: Record<TypeStep, number> = { count: 9, label: 11, reading: 11, title: 11 };

/** Multiples of the size: small type needs more air for its size than large type does. */
export const TYPE_LEADING: Record<TypeStep, number> = { count: 1.45, label: 1.45, reading: 1.5, title: 1.25 };

/**
 * The weight scale: three named steps, for the same reason size has four.
 *
 * `font-weight` had no scale at all: the inspector stylesheets
 * alone carried 400, 500 and 600 with no name for any of them, chosen per
 * rule rather than per intent, plus a lone 450 in the frozen product/ lineage
 * that nothing else agreed with. Three steps is what the actual live values
 * already collapse to once they are named instead of typed:
 *
 * ```text
 * regular   400   running text, most labels — the unmarked default
 * emphasis  500   a control that is live, active, or the current selection
 * strong    600   a heading, a primary number, a badge holding its own
 * ```
 *
 * Same rule as the size scale: a stylesheet writes `var(--weight-emphasis)`,
 * never `500`. `scripts/check_field_laws.py` enforces it, in CI.
 */
export type WeightStep = "regular" | "emphasis" | "strong";

export const WEIGHT_SCALE: Record<WeightStep, number> = {
  regular: 400,
  emphasis: 500,
  strong: 600,
};

/**
 * Faces.
 *
 * Jost for controls, prose, names, statuses, and numeric counts (tabular-nums
 * when numbers need alignment). Mono for code, raw technical identifiers and
 * paths, and diagrams whose characters must align. Small size or secondary
 * emphasis alone is never a reason to switch families.
 */
export const FONT_SANS_FAMILY =
  'Jost, "Helvetica Neue", Helvetica, sans-serif';

/** Red Hat Mono, on trial since 2026-12-23: its small letters are nearest Jost's in height (106%) and
 * its strokes are thinner (91%). Before it DM Mono, and as trials IBM Plex Mono and Space Mono. */
export const FONT_MONO_FAMILY =
  '"Red Hat Mono", ui-monospace, Menlo, Consolas, monospace';
