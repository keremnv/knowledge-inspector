/**
 * Which paints in front of which. Every canvas shares this order; none tunes
 * its own.
 */
import { compareRanks, type VisibilityRank } from "./visibility";
import { paintDepths, rankedDepths } from "./fieldDepth";
import { MARK_DEPTH_STEP, NAME_RANK_SPAN, PAINT_LAYER_MARK, PAINT_LAYER_NAME } from "./fieldLayers";
import { isLineName, type Scene } from "./scene";

/** `dropped` is the marks a person put down, in the order they were put down. */
export function orderScene(scene: Scene, dropped: ReadonlyMap<string, number>, rank: (id: string) => VisibilityRank): void {
  /**
   * Depth, stated: drops restack within the mark layer — see `restackDepths`.
   *
   * The renderer fronts the held mark for the gesture and the drop's redraw would
   * otherwise sink it back to its creation slot, behind whatever it now
   * overlaps. Ranked, not sequenced: the fractions always land strictly
   * between the mark layer and the name layer however many drops land, so
   * no normalization pass ever owes anyone a visit. Marks with no entry
   * keep the layer's own depth and paint in creation order behind every
   * restacked mark — an empty stack is exactly today's drawing.
   */
  const stacked = rankedDepths(dropped, scene.marks.map((mark) => mark.id));
  // Stamped verbatim: these numbers are the drops' own record, and
  // restating anything else's is the reshuffle step two killed.
  const depths = paintDepths(dropped);
  const marks = new Map(scene.marks.map((mark) => [mark.id, mark]));
  for (const { id } of stacked) {
    const mark = marks.get(id), depth = depths.get(id);
    if (mark && depth !== undefined) mark.depth = depth;
  }
  /**
   * Labels sink with occluded owners, and rise with rank.
   *
   * A label at the name layer paints over every mark, including one
   * stacked above the mark it names — a hidden plate impersonating the
   * disc hiding it. So a labeled edge lifts half a drop step above its
   * fronter endpoint: over its own marks, under any mark stacked above
   * them, because the next band up is always at least a step away. A
   * fixed lift, not half the band it stands in — a new top landing
   * overhead must not move it, and half the band would halve with every
   * ceiling the stack climbs toward. Past eighty-nine stacked marks the
   * dense bands narrow below a step, and the lift takes half the band
   * instead: the same floor the marks stand on. Strictly between the
   * bands by construction, and the span cap keeps the topmost label below
   * the names. Unlabeled strokes keep the stroke layer — they never
   * needed to beat a mark.
   *
   * Within the lift, rank decides: the labels sort strongest-first by the
   * same rank the strength pass settles, so the brighter of two
   * overlapping names is also the one on top. Endpoint depth still
   * dominates — rank only orders labels that share a base — because a
   * bright plate over the disc hiding its endpoint would be the same
   * impersonation. With no restack every label shares the name layer as
   * its base, and rank orders the whole field instead of creation order.
   */
  const names = scene.lines.filter(isLineName).filter((line) => line.text);
  const share = new Map(names
    .map((line) => ({ id: line.id, rank: rank(line.id) }))
    .sort((a, b) => compareRanks(a.rank, b.rank) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((entry, index, all) => [entry.id, (all.length - index) / all.length] as const));
  // Half the room above the base, capped at half a drop step: the cap is what
  // keeps a new top from moving every label standing under it.
  const liftOver = (over: number): number => {
    let next = PAINT_LAYER_NAME;
    for (const { depth } of scene.marks) if (depth > over && depth < next) next = depth;
    return Math.min(MARK_DEPTH_STEP / 2, (next - over) / 2);
  };
  for (const line of names) {
    const over = stacked.length
      ? Math.max(marks.get(line.from)?.depth ?? PAINT_LAYER_MARK, marks.get(line.to)?.depth ?? PAINT_LAYER_MARK)
      : PAINT_LAYER_NAME;
    line.depth = over + (stacked.length ? liftOver(over) : NAME_RANK_SPAN) * (share.get(line.id) ?? 1);
  }
}
