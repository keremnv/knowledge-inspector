/**
 * Where a line's name stands: how far along, clear of what, and how several
 * names share one line. Geometry only, in canvas coordinates.
 */
import { BEAD, LINE_NAME, MARK } from "../design/sizes";
import type { Point } from "./fieldPlacement";

/**
 * The end of a line a name measures from. Total: every filament always has one.
 *
 * There is deliberately no "none" here. The absent case is what produced the
 * midpoint — a filament with no end to measure from fell back to a ratio of
 * its own stroke — and it is also wrong on the way out: a name that is fading
 * because you looked away must fade *where it stands*, not slide somewhere
 * else while it goes. A filament nobody is looking at keeps the last station
 * it had, which costs nothing, because nobody is looking at it.
 */
export type LineEnd = "from" | "to";

/**
 * Where a mark's rim is, as the renderer will actually clip to it.
 *
 * A name is placed by its share of the *drawn* stroke, and the drawn stroke
 * runs rim to rim, so turning a distance into a share requires knowing where
 * those rims are. Assuming a radius is what made the distance drift: a plate is only
 * half its height from its centre when the stroke arrives vertically, and up
 * to half its width when it arrives along the plate, so a mark orbiting one
 * moved its own name while nothing about the station had changed.
 */
export type Rim =
  | { shape: "round"; radius: number }
  | { shape: "box"; halfWidth: number; halfHeight: number };

export const ROUND_RIM: Rim = { shape: "round", radius: MARK.diameter / 2 };

/**
 * How far the rim is from the centre, along one direction.
 *
 * G6 clips an edge at the node's bounding box, so a rectangle's rim is
 * whichever of its two half-extents the ray leaves through first. Measured
 * against the running canvas: a 32×10 plate clips at 5px vertically and 16px
 * horizontally, which is exactly this.
 */
export function rimDistance(rim: Rim, dx: number, dy: number): number {
  if (rim.shape === "round") return rim.radius;
  const len = Math.hypot(dx, dy);
  if (!(len > 1e-6)) return rim.halfHeight;
  const cos = Math.abs(dx) / len;
  const sin = Math.abs(dy) / len;
  const byWidth = cos > 1e-6 ? rim.halfWidth / cos : Number.POSITIVE_INFINITY;
  const byHeight = sin > 1e-6 ? rim.halfHeight / sin : Number.POSITIVE_INFINITY;
  return Math.min(byWidth, byHeight);
}

/**
 * How far past the rim a point must sit to clear the *body* by `want`.
 *
 * For a disc these are the same number, and always have been: the rim is a
 * constant distance from the centre in every direction, so a point `want` past
 * it along one ray is `want` from the mark in every other direction too.
 *
 * A plate is not that shape, and stationing against it along the ray is what
 * made a role name look pinned to a relation while the identical station read
 * as roomy beside a referent. A 60×10 plate exits a 45° ray about 7px from its
 * centre — through the *short* edge, close to the middle of a box that then
 * goes on extending 30px sideways underneath. Standing 16px further along that
 * ray leaves the plate's long edge only 11px below the name, and the 30px of
 * box under it is what the eye reads. The disc has no such overhang; the gap
 * it shows is the gap that was asked for.
 *
 * So the clearance is measured to the box, not along the ray: the returned
 * distance is whatever it takes for the true distance from the plate's
 * boundary to be `want`. Head-on it changes nothing — a ray leaving straight
 * up already clears by exactly what it travelled — and it pays out most where
 * the overhang is worst, at the shallow angles that produced the complaint.
 */
function rimStandoff(
  rim: Rim,
  dx: number,
  dy: number,
  want: number,
): number {
  if (rim.shape === "round") return want;
  const len = Math.hypot(dx, dy);
  if (!(len > 1e-6)) return want;
  const ux = Math.abs(dx) / len;
  const uy = Math.abs(dy) / len;
  const w = rim.halfWidth;
  const h = rim.halfHeight;
  // Distance from the centre at which the point clears the box by `want`.
  let centre: number;
  if (uy < 1e-6) centre = (w + want) / ux;
  else if (ux < 1e-6) centre = (h + want) / uy;
  else {
    const byFace = (w + want) / ux;
    const byEdge = (h + want) / uy;
    if (byFace * uy <= h) centre = byFace;
    else if (byEdge * ux <= w) centre = byEdge;
    else {
      // The point clears a corner, so both extents are in play at once:
      // |t·u − (w, h)| = want, solved for the far root.
      const b = w * ux + h * uy;
      const disc = b * b - (w * w + h * h - want * want);
      centre = disc > 0 ? b + Math.sqrt(disc) : b + want;
    }
  }
  return Math.max(want, centre - rimDistance(rim, dx, dy));
}

/** The drawn line's length: centre to centre, less both rims. */
function drawnLength(from: Point, to: Point, fromRim: Rim, toRim: Rim): number {
  const dx = to.x - from.x, dy = to.y - from.y;
  return Math.max(0, Math.hypot(dx, dy) - rimDistance(fromRim, dx, dy) - rimDistance(toRim, dx, dy));
}

/**
 * The step from one plate to the next when a filament carries several names.
 *
 * Screen-Y, one plate height plus its air, and nothing else. Two axis-aligned
 * boxes of equal height separated by more than that height in Y cannot
 * overlap, whatever their widths and whatever the filament is doing — so this
 * is both provably safe and the shortest step that is.
 *
 * It replaced a stack along the filament's own normal, which was the intuitive
 * answer and was wrong twice. A normal has to clear by plate *width* when it
 * turns horizontal, which on a near-vertical filament flung a pair of names 85
 * pixels apart — measured on this field. And a normal turns as its mark is
 * dragged, so the offsets moved under a stack that was supposed to be still.
 * Constant offsets make the whole stack rigid: the station travels, the plates
 * ride it, and nothing inside the group moves relative to anything else.
 *
 * What it costs: on a steep filament a Y offset slides a plate *along* the
 * line, so a stacked plate sits up to one step nearer or further from the rim
 * than the station it was given. Every rule that spreads plates at all pays
 * some version of that, and one plate height is the least any of them pays.
 */
export const NAME_STEP = LINE_NAME.height + LINE_NAME.stackGap;

export type LineNameStation = {
  /** Its share of the drawn line, 0 at `from` and 1 at `to`. */
  share: number;
  /** Shift off the line, for its place in a stack. */
  offset: Point;
  /**
   * The station in pixels from the near rim, before the midpoint guard. Kept
   * so a drag and the fan can state the same station again without solving it
   * again. When no end is near, the name stands mid-line and this is the width
   * rule alone.
   */
  along: number;
};

/**
 * Where a name stands: `LINE_NAME.along` from the rim it was asked from, with
 * one geometric guard. It cannot stand farther out than the midpoint, or it
 * would cross to the other mark's side; on a line shorter than twice the
 * station the midpoint *is* the only place both ends can agree on. The two
 * agree exactly at twice the station, so the guard engages without a step.
 *
 * There used to be a share-of-the-line cap here and it was the bug: between
 * two lengths it made the distance a *percentage*. Measured on the running
 * canvas, dragging one end in from 210px of air to 6px slid the name from 44px
 * off the rim to 2.7px, crawling down its own line as the mark moved.
 *
 * It also keeps air between its *near edge* and that rim (`LINE_NAME.rimGap`).
 *
 * `LINE_NAME.along` is measured to the plate's centre, which is the right
 * thing for a short name and wrong for a long one: `checkout_authorization` is
 * wider than twice the station, so centring it 52px off the rim puts its near
 * edge *inside* the disc. The plate then reads as a badge stuck to the mark
 * rather than as a name standing on the filament, and the disc's own label
 * competes with it.
 *
 * So the station is the larger of the two: the measured centre distance, or
 * whatever centre distance this particular plate needs in order to clear the
 * rim by this gap. A short name keeps the tuned value exactly; only a name
 * wide enough to reach the rim is pushed out, and it is pushed out by exactly
 * as much as its own width demands.
 *
 * A name always stands on its line. An escape to one side was tried, and flung
 * names about; what does not fit is ordered by rank instead (`visibility.ts`).
 */
export function lineNameStation(from: Point, to: Point, near: LineEnd | undefined, offset: Point, options: {
  /** Half the width of the name this is for, so its near edge clears the rim. */
  half: number;
  station?: number;
  fromRim?: Rim;
  toRim?: Rim;
  /** Where along the line it stands when it is at neither end: the middle, or the nearest clear place to it (`clearNames.ts`). */
  rest?: number;
  /** How far from the rim it is asked from, where the usual place is on another mark. It may be past the middle. */
  past?: number;
}): LineNameStation {
  const { half, station = LINE_NAME.along, fromRim = ROUND_RIM, toRim = ROUND_RIM, rest = 0.5, past } = options;
  const nearRim = near === "from" ? fromRim : near === "to" ? toRim : null;
  // The name's own width is part of where its centre has to be: widening a name
  // must move it out, not let it grow back over the mark. So is the shape of
  // what it stands off: travelling past a box along a ray is not clearing it.
  const wanted = Math.max(station, LINE_NAME.rimGap + half);
  const along = nearRim ? rimStandoff(nearRim, to.x - from.x, to.y - from.y, wanted) : wanted;
  const length = drawnLength(from, to, fromRim, toRim);
  const reach = past === undefined ? Math.min(along, length / 2) : Math.min(past, length);
  const share = !(length > 1) ? 0.5 : !near ? rest : near === "from" ? reach / length : 1 - reach / length;
  return { share, offset: { x: offset.x, y: offset.y + LINE_NAME.nudge }, along: past ?? along };
}

/**
 * Where a folded item's name stands: beside its bead at the middle of the line,
 * on the upper side, square to the line. It belongs to the bead and not to the
 * line, so it breaks neither. How far off follows from its box: a name beside a
 * steep line needs half its width, and one over a level line half its height.
 */
export function beadNameStation(from: Point, to: Point, half: number): LineNameStation {
  const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy) || 1;
  // The normal that points up the screen; to the right of a vertical line.
  let nx = dy / length, ny = -dx / length;
  if (ny > 0 || ny === 0 && nx < 0) { nx = -nx; ny = -ny; }
  const off = Math.abs(nx) * half + Math.abs(ny) * LINE_NAME.height / 2 + BEAD.size / 2 + BEAD.gap - LINE_NAME.padding * Math.abs(nx);
  return { share: 0.5, offset: { x: nx * off, y: ny * off }, along: length / 2 };
}
