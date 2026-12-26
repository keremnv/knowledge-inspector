/**
 * What is drawn over what, on every canvas. Two rules (DECISIONS.md, 2026-12-26):
 *
 * 1. Three layers that never change places: lines, the names on lines, marks.
 *    A name belongs to its line, so nothing that is about something else is
 *    ever drawn on a mark.
 * 2. Inside each, what one looks at is in front: what is selected, then what
 *    is pointed at, then what was put down last. A mark takes its lines and
 *    their names with it.
 *
 * The numbers are stated for every element, because G6 inserts each batch after
 * everything standing and works out the ones that are not stated by itself.
 */
export const PAINT_LAYER_STROKE = 0;
export const PAINT_LAYER_NAME = 1;
export const PAINT_LAYER_MARK = 2;
/** How far over the mark layer marks that were put down may rise. What one looks at stands over that. */
export const MARK_DEPTH_SPAN = 0.9;
export const MARK_POINTED = PAINT_LAYER_MARK + 0.92;
export const MARK_SELECTED = PAINT_LAYER_MARK + 0.94;
/** How far over its layer a line, or its name, rises with what one looks at. Under each step, names have an order that stays the same. */
export const LINE_RISE = { rest: 0, pointed: 0.3, selected: 0.6 } as const;

/**
 * How much one drop takes: the mark goes one step over the highest and nothing
 * else moves. A hundredth, so ninety drops before the stack is laid out anew.
 */
export const MARK_DEPTH_STEP = 0.01;
/** The highest a drop may go; one past it lays the stack out anew, with the same order. */
export const MARK_DEPTH_CEILING =
  PAINT_LAYER_MARK + MARK_DEPTH_SPAN - MARK_DEPTH_STEP;

/** A mark's depth from its rank, from 0, in a stack of `count` laid out anew. */
export function markDepthZ(rank: number, count: number): number {
  return PAINT_LAYER_MARK + ((rank + 1) / (count + 1)) * MARK_DEPTH_SPAN;
}
