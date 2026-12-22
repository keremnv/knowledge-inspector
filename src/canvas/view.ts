/**
 * What a renderer lets the rest of KI read back. Overlays (the selection ring,
 * lines passing beneath a mark) are drawn over the canvas from what is really
 * painted there, so they ask this instead of a graph library.
 *
 * Canvas coordinates are the scene's own. Screen coordinates are pixels from
 * the canvas's top-left corner, after panning and zooming.
 */
import type { Point } from "./fieldPlacement";

export type CanvasBox = { min: Point; max: Point };

export interface CanvasView {
  /** The renderer is gone: ask nothing more of it. */
  readonly closed: boolean;
  zoom(): number;
  toScreen(at: Point): Point;
  /** Where a mark stands now, a drag in flight included. Null until it is drawn. */
  markAt(id: string): Point | null;
  /** Whether the canvas has painted an edge round a mark, so an overlay that takes it over knows when to begin and when it may go. */
  hasEdge(id: string): boolean;
  /** The two marks a line joins, and what it says. Null when there is no such line. */
  line(id: string): { from: string; to: string; text: string } | null;
  /** The box a line's name is painted in. Null when none is. */
  nameBox(id: string): CanvasBox | null;
  /** Every mark's painted body and name. A mark fading in or out is left out. */
  paintedMarks(): { id: string; body: CanvasBox; name: CanvasBox | null }[];
  /** Every painted stroke, as straight legs. One fading in or out is left out. */
  paintedStrokes(): { id: string; from: string; to: string; legs: [Point, Point][] }[];
  /**
   * Call back whenever something painted may have moved: a draw, a drag, the
   * camera, the fan, or the canvas's size. Returns how to stop.
   */
  onPainted(changed: () => void): () => void;
}
