/** What the docks cover of the canvas, and how the bars keep clear of them. */
import type { CSSProperties } from "react";

/**
 * The clearance a camera move leaves around a mark it brings into view.
 *
 * Measured against the *visible remainder* — what the docks leave — not the
 * host, because the panels sit over the canvas rather than shrinking it.
 */
export const FOCUS_PAD = 48;

/** What a closed TABLES dock still occupies: its handle. */
export const TABLES_HANDLE_RESERVE = 44;

/**
 * CSS variables that park the identity and instrument bars in the canvas
 * remainder, not the window.
 *
 * The bars read `--chrome-inset-*`, which CSS derives from these docks and
 * from whether a drawer is still `.is-open` (including through absorb). That
 * is how a closing TABLES panel keeps the bar displaced until the drawer has
 * actually left, rather than overlapping for the duration of the slide.
 */
export function chromeDockVars(dock: {
  tablesWidth: number;
  readerWidth: number;
}): CSSProperties {
  return {
    "--chrome-dock-left": `${dock.tablesWidth}px`,
    "--chrome-dock-right": `${dock.readerWidth}px`,
    "--chrome-dock-left-closed": `${TABLES_HANDLE_RESERVE}px`,
  } as CSSProperties;
}
