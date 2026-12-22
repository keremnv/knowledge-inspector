/**
 * How the canvas's matter is drawn: one source, for every surface that draws it.
 *
 * Two marks. A **disc** is a referent: something that can be named. A **plate**
 * is the name of a relation, sitting on the filament it makes between two
 * discs. Geometry comes from `GRAPH_DNA_CHIP`; paint comes from the theme the
 * caller is in.
 *
 * Plates that stood alone on the field, with a spoke for each role and a shelf
 * or crown for their origin, belonged to the removed World schema canvas and
 * went with it (2026-12-22).
 */

import { GRAPH_DNA_CHIP, GRAPH_DNA_GEOMETRY, radixValue } from "../styles/graphDna";
import type { GraphDnaTheme } from "../styles/graphDna";
import { FONT_MONO_FAMILY, FONT_SANS_FAMILY } from "../styles/typography";
import { WORLD_FILAMENT_EDGE, type RoleEnds } from "./filaments";
import { DISC_NODE } from "./disc";
import { premixedInk } from "../styles/premix";

/**
 * The weight the product canvas draws node labels at.
 *
 * Not 600. `ProductGraphCanvas` ships `labelFontWeight ?? 400`, and Jost at 400
 * is already the sharp geometric face the map is built on.
 */
export const DISC_LABEL_WEIGHT = 400;

import { PAINT_LAYER_STROKE, PAINT_LAYER_MARK, PAINT_LAYER_NAME } from "./fieldLayers";
export { PAINT_LAYER_STROKE, PAINT_LAYER_MARK, PAINT_LAYER_NAME, MARK_DEPTH_SPAN,
  MARK_DEPTH_STEP, MARK_DEPTH_CEILING, markDepthZ } from "./fieldLayers";

/**
 * How far above the name layer rank may rise on a pristine field.
 *
 * Nothing in G6 paints above the names, so the value is arbitrary room —
 * what matters is that higher rank means higher paint. Mirrors the mark
 * span below so the two stacked orders read as one scale.
 */
export const NAME_RANK_SPAN = 0.9;

export type MarkParams = typeof GRAPH_DNA_CHIP & {
  discDiameter: number;
  edgeWidth: number;
  edgeOpacity: number;
  /** What a node rests at, so light has room. See `GRAPH_DNA_GEOMETRY`. */
  nodeAlbedo: number;
  dottedGap: number;
  /**
   * Whether a mechanical chip carries its own outline.
   *
   * On a filament the chip needs none — the line it interrupts is what holds
   * it. Detached on the field it may need one, or it floats.
   */
  mechanicalOutline: boolean;
};

export const MARK_DEFAULTS: MarkParams = {
  ...GRAPH_DNA_CHIP,
  discDiameter: GRAPH_DNA_GEOMETRY.nodeDiameter,
  edgeWidth: GRAPH_DNA_GEOMETRY.edgeWidth,
  edgeOpacity: GRAPH_DNA_GEOMETRY.edgeOpacity,
  nodeAlbedo: GRAPH_DNA_GEOMETRY.nodeAlbedo,
  dottedGap: GRAPH_DNA_GEOMETRY.dottedGap,
  mechanicalOutline: true,
};

/** The DNA palette, resolved to paint. */
export type Paint = {
  canvas: string;
  ink: string;
  field: string;
  chip: string;
  muted: string;
  /** Which polarity room the paint was resolved for. */
  dark: boolean;
};

export function paintOf(theme: GraphDnaTheme, dark = false): Paint {
  return {
    canvas: radixValue(theme.canvas),
    ink: radixValue(theme.node),
    field: radixValue(theme.nodeLabel),
    chip: radixValue(theme.chip),
    muted: radixValue(theme.lensLabel),
    dark,
  };
}

let measurer: CanvasRenderingContext2D | null = null;

function metricsOf(
  text: string,
  size: number,
  weight: number,
  family: string = FONT_SANS_FAMILY,
  baseline: CanvasTextBaseline = "alphabetic",
): TextMetrics | null {
  if (!measurer) {
    measurer = document.createElement("canvas").getContext("2d");
  }
  if (!measurer) return null;
  // The weight has to be the one that will be drawn. Measuring at one weight
  // and painting at another gives every plate a few pixels of padding it did
  // not ask for, on one side, which reads as a centring bug rather than a width.
  // Same for the face: a role measured in sans and painted in mono inherits
  // the wrong width the same way.
  measurer.font = `${weight} ${size}px ${family}`;
  measurer.textBaseline = baseline;
  return measurer.measureText(text);
}

/**
 * Chip width comes from the word in it.
 *
 * Measured rather than estimated: relation names in this world run from
 * `used_in` to `acceptable_replacement`, and a fixed plate wide enough for the
 * second is a lie about the first.
 */
export function textWidth(
  text: string,
  size: number,
  weight: number,
  family: string = FONT_SANS_FAMILY,
): number {
  return metricsOf(text, size, weight, family)?.width ?? text.length * size * 0.6;
}

/*
 * There was an `opticalNudge` here, and it was the miscentring rather than the
 * cure for it.
 *
 * The theory was that a label is placed on the font's baseline box, whose
 * middle sits above the ink's middle, so a name with a descender rides high in
 * a 10px plate and wants pushing down by `(ascent - descent) / 2`. Measured on
 * four plates at once, the ink's centre came out below the rect's centre by
 * *exactly* the offset applied — 1.5 for `requires_temperature`, 2.0 for
 * `candidate_replacement`, `eligible_part` and `viable_replacement`. Residual
 * equal to the correction means the correction is the whole error: G6 already
 * centres the label's ink box on the node, and every plate in the product was
 * being shoved 1.5–2px down a 10px plate, a sixth of its height.
 *
 * Distinguishing "centres the ink" from "centres the em box" matters, because
 * the second would still need a correction: for Jost at 7px the two differ by
 * 0.5px. A residual of exactly the offset, with no 0.5 left over, says it is
 * the ink.
 *
 * `chipLabelNudge` stays. It is the human residue, and it is 0.
 */

const centrings = new Map<string, number>();

/**
 * How far below a plate's middle a centred name is drawn, so that its
 * capitals stand in the middle rather than its em box.
 *
 * A plate is centred on its text box, and a middle-baseline text box puts the
 * middle of the font's em box there. The em box keeps room under the baseline
 * for descenders, so capitals ride high. Measured in pixels on 7px Jost
 * plates, `HIGH` stood 0.72px high and `AlbumId` 0.94px; this returns 0.81.
 * One shift per face and size, from a capital rather than each word's own ink,
 * so neighbouring plates share a baseline and descenders hang below it, as
 * they do on a button.
 */
export function capitalCentring(
  size: number,
  weight: number,
  family: string = FONT_SANS_FAMILY,
): number {
  const key = `${weight} ${size}px ${family}`;
  let shift = centrings.get(key);
  if (shift === undefined) {
    const metrics = metricsOf("H", size, weight, family, "middle");
    shift = metrics
      ? Math.round((metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) * 50) / 100
      : 0;
    centrings.set(key, shift);
  }
  return shift;
}

/** Forget measurements taken while a face was still loading. */
export function clearTextMeasures() {
  centrings.clear();
}

export function chipWidth(text: string, p: MarkParams): number {
  return Math.round(
    textWidth(text, p.chipLabelSize, p.chipLabelWeight) + p.chipPaddingX * 2,
  );
}

export type ChipKind =
  | "mechanical"
  | "unstated"
  | "semantic"
  | "unresolved"
  | "adjudicated";

/**
 * Whether a disc's name is longer than the disc will show.
 *
 * A referent's label wraps to `labelMaxLines` and ellipsises what is left, so
 * `Philips Respironics BiPAP A30 family` reads as `Philips Respironics …` and
 * the rest is only recoverable by selecting the mark. Knowing *that* it was cut
 * is what lets a surface offer the whole of it without offering a tooltip over
 * every name on the field, most of which say all they have to say.
 *
 * An estimate, and deliberately a slightly generous one: the wrap is the
 * renderer's and breaks on words, so the usable width of the last line is
 * always less than the box. Erring toward "not truncated" means the rare
 * borderline name goes without the offer, which is quieter than the reverse.
 */
export function discLabelTruncated(label: string, p: MarkParams): boolean {
  if (!label) return false;
  const box =
    p.discDiameter * (GRAPH_DNA_GEOMETRY.labelMaxWidth / 100) *
    GRAPH_DNA_GEOMETRY.labelMaxLines;
  return (
    textWidth(label, GRAPH_DNA_GEOMETRY.labelSize, DISC_LABEL_WEIGHT) > box
  );
}

export function discNode(
  id: string,
  x: number,
  y: number,
  label: string,
  paint: Paint,
  p: MarkParams,
  hollow = false,
) {
  return {
    id,
    type: DISC_NODE,
    style: {
      zIndex: PAINT_LAYER_MARK,
      x,
      y,
      size: p.discDiameter,
      // Presence, not brightness — see `filamentEdge` for the same split
      // on a line. A disc's material is its fill, and it rests below full so the
      // light law has somewhere to take it. Sending `opacity` down instead
      // would take the label with it: a name is not lit, it is read.
      opacity: 1,
      fill: hollow ? paint.canvas : paint.ink,
      fillOpacity: hollow ? 1 : p.nodeAlbedo,
      // Opaque underneath, so a disc is matter and not tinted glass: see `disc.ts`.
      groundFill: paint.canvas,
      /**
       * No stroke. A referent is a mass, not an outline.
       *
       * It used to carry `stroke: paint.ink` at `nodeLine` — the same colour
       * as the fill, so at rest it was invisible and cost nothing. Below full
       * opacity it stopped being invisible: a canvas paints fill and stroke as
       * two operations, and a stroke straddling the fill's edge composites
       * twice over its inner half, so any dimming grew a darker rim on every
       * disc. A border that can only ever be the fill colour is not a border.
       */
      lineWidth: 0,
      labelText: label,
      labelPlacement: "center" as const,
      labelTextAlign: "center" as const,
      labelTextBaseline: "middle" as const,
      // Contact scales the already-laid-out name with its body. Keeping a
      // canonical identity transform prevents G6 from inventing a transform
      // origin on the first pressed frame and changing line breaks mid-load.
      labelTransform: [["scale", 1, 1]] as [["scale", number, number]],
      labelTransformOrigin: "0px 0px",
      labelFill: hollow ? paint.ink : paint.field,
      // The ink's resting strength, stated so the visibility system can
      // multiply it rather than guess it. This is G6's own node default
      // (`labelFillOpacity: 0.85` in its base theme), written out so a theme
      // change cannot silently re-ink every name — see `visibility.ts`.
      labelFillOpacity: 0.85,
      labelFontFamily: FONT_SANS_FAMILY,
      labelFontSize: GRAPH_DNA_GEOMETRY.labelSize,
      labelFontWeight: DISC_LABEL_WEIGHT,
      labelLineHeight:
        GRAPH_DNA_GEOMETRY.labelSize * GRAPH_DNA_GEOMETRY.labelLineHeight,
      labelOffsetY: GRAPH_DNA_GEOMETRY.labelBaselineNudge,
      labelWordWrap: true,
      labelMaxWidth: p.discDiameter * (GRAPH_DNA_GEOMETRY.labelMaxWidth / 100),
      labelMaxLines: GRAPH_DNA_GEOMETRY.labelMaxLines,
      labelTextOverflow: "ellipsis" as const,
    },
  };
}

/**
 * Whether a plate is filled rather than outlined.
 *
 * Filled means a person authored the claim — the constructor for SEMANTIC, a
 * human for ADJUDICATED — and the two forms the plate can take, standing on
 * the field and riding a filament, both ask here so they cannot drift into
 * disagreeing about the same tuple.
 */
export function isAuthored(kind: ChipKind | undefined): boolean {
  return kind === "semantic" || kind === "adjudicated";
}

/*
 * What a filled plate rests at: the disc's own paint, in both rooms.
 *
 * There was a wash here — ink at 0.32 in a dark room — and full ink on a
 * bond's plate in a light one, and both were the mismatch: a filled plate
 * quieter than its disc in one room and louder in the other. A disc rests
 * at the albedo without reading as a slab, so a plate resting beside it
 * does too, and the name reads in the field for the same reason the
 * disc's does.
 *
 * A bond's plate wears that composite *opaque*, while a chip standing on
 * the field wears it translucent. The plate's background is also the gap
 * its line breaks in, and translucent ink over the stroke lets the line
 * ghost through the name — measured at 13 levels on a light field. The
 * chip has no line of its own to break, so it keeps the honest coat and
 * the light law that owns it; the bond's opaque mix is the same numbers
 * the disc composites to, just settled before they reach the renderer.
 * Unlit either way — a name is not lit, it is read — so only selection
 * light on the neighbouring discs can still part them, which is the law
 * working, not the paint disagreeing.
 */

/**
 * How far a bond's plate sits from the rim of the referent that named it.
 *
 * This is the product canvas's old, measured value. It is a distance rather
 * than a percentage: a named bond must not drift toward the midpoint merely
 * because somebody dragged its other end farther away. It is held against the
 * rim the renderer actually clips to — see `rimDistance` — because a share of
 * an assumed length is a percentage again, wearing a distance's clothes.
 */
export const BOND_LABEL_ALONG_PX = 52;

/**
 * The air a plate keeps between its *near edge* and the rim it stands off.
 *
 * `BOND_LABEL_ALONG_PX` is measured to the plate's centre, which is the right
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
 */
export const BOND_LABEL_RIM_GAP_PX = 18;

/**
 * Why there is no far-end allowance here, having measured for one.
 *
 * A spoke is asymmetric — its far end is the chip whose role this *is* — so a
 * name too wide to fit between the rim and the middle looked like it should be
 * allowed to travel past the midpoint and stand against its own chip instead.
 * Measured against real type metrics over every role name in this world and
 * every spoke length from 10 to 200px, that allowance changes the station in
 * **none** of 960 cases, and it cannot: it only ever extends the reach when
 * `half + gap < filament / 2`, and a plate that small never asks for more than
 * the near-rim station in the first place.
 *
 * What a plate wider than its own spoke gets instead is the midpoint, which is
 * where `Math.min` already puts it — the least-bad station, overlapping both
 * ends by the same small amount rather than one end by twice as much. A name
 * that does not fit between two rims is not a placement problem, and moving it
 * is not the fix.
 */

/**
 * A role plate's width. The same arithmetic as `chipWidth`, at role metrics.
 *
 * A role is set in the mono face at the same size and weight as a relation —
 * the family carries the kind distinction, nothing else. Measuring a role
 * with the chip's (sans) metrics misstates it, and the whole point of a
 * width-aware station is that the width is the real one.
 */
export function roleWidth(text: string, p: MarkParams): number {
  return Math.round(
    textWidth(text, p.roleLabelSize, p.roleLabelWeight, FONT_MONO_FAMILY) +
      p.chipPaddingX * 2,
  );
}

/**
 * Air between stacked plates that share a filament, in graph pixels.
 *
 * Four: the marching outline spills two past the plate it traces, so two was
 * no air at all once a member was selected — beads interleaved with the
 * neighbours' rows. These are cards sharing a line, not lines of type, and
 * cards want the air.
 */
export const BOND_LABEL_STACK_GAP = 4;

/**
 * How many of a group's plates the filament will carry.
 *
 * The count exists because a stack of names is not readable at rest; opening it
 * does not make an unbounded stack readable either, it only defers the same
 * problem to the pointer. Past this many, the filament says how many it is not
 * showing and the reader carries the rest — the reader is already open, because
 * opening the group requires having selected an endpoint.
 */
export const BOND_LABEL_STACK_MAX = 4;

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
export function bondLabelStep(p: MarkParams): { x: number; y: number } {
  return { x: 0, y: p.chipHeight + BOND_LABEL_STACK_GAP };
}

export type BondLabelLayout = {
  placement: number;
  offsetX: number;
  offsetY: number;
  /**
   * The station in pixels from the near rim, before the midpoint guard.
   *
   * What `placement` was resolved from, unstated as a share so a reader can
   * state it back: `filamentEdge` stores it as `bondAlong`, and the fan caps it
   * against the filament it finds. When no end is named the plate stands
   * mid-filament and this is the width rule alone, measured from nowhere.
   */
  along: number;
};

/**
 * Where a mark's rim is, as the renderer will actually clip to it.
 *
 * `labelPlacement` is a share of the *drawn* stroke, and the drawn stroke runs
 * rim to rim, so turning a distance into a share requires knowing where those
 * rims are. Assuming a radius is what made the distance drift: a plate is only
 * `chipHeight / 2` from its centre when the stroke arrives vertically, and up
 * to `chipWidth / 2` when it arrives along the plate, so a mark orbiting one
 * moved its own name while nothing about the station had changed.
 */
export type MarkRim =
  | { shape: "disc"; radius: number }
  | { shape: "plate"; halfWidth: number; halfHeight: number };

export function discRim(p: MarkParams): MarkRim {
  return { shape: "disc", radius: p.discDiameter / 2 };
}

/**
 * How far the rim is from the centre, along one direction.
 *
 * G6 clips an edge at the node's bounding box, so a rectangle's rim is
 * whichever of its two half-extents the ray leaves through first. Measured
 * against the running canvas: a 32×10 plate clips at 5px vertically and 16px
 * horizontally, which is exactly this.
 */
export function rimDistance(rim: MarkRim, dx: number, dy: number): number {
  if (rim.shape === "disc") return rim.radius;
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
export function rimStandoff(
  rim: MarkRim,
  dx: number,
  dy: number,
  want: number,
): number {
  if (rim.shape === "disc") return want;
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

/**
 * The drawn stroke's length: centre to centre, less both rims.
 */
export function filamentLength(
  source: { x: number; y: number },
  target: { x: number; y: number },
  fromRim: MarkRim,
  toRim: MarkRim,
): number {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const centres = Math.hypot(dx, dy);
  return Math.max(
    0,
    centres - rimDistance(fromRim, dx, dy) - rimDistance(toRim, dx, dy),
  );
}

/**
 * The station, in pixels from the rim that named it.
 *
 * `BOND_LABEL_ALONG_PX` unconditionally, with one geometric guard: a plate
 * cannot stand farther out than the midpoint or it would cross to the other
 * mark's side, and on a filament shorter than twice the station the midpoint
 * *is* the only station both ends can agree on. The two agree exactly at
 * `2 × BOND_LABEL_ALONG_PX`, so the guard engages without a step.
 *
 * There used to be a `filament * 0.45` cap here and it was the bug: it took
 * hold at a rim gap of 98px rather than 88px, and between those it made the
 * distance a *percentage*. Measured on the running canvas, dragging one end of
 * a bond in from 210px of air to 6px slid its name from 44px off the rim to
 * 2.7px — the plate crawling down its own filament as the mark moved.
 */
/**
 * What a label is allowed to hold clear at each end of the line it stands on.
 *
 * Absent means the bond's own tuned rim gap.
 */
export type LabelAir = { rimGap?: number };

/**
 * What the width rule asks for, before the midpoint guard.
 *
 * The station the plate would hold on a filament long enough to hold it: the
 * measured centre distance, or whatever this particular plate needs in order
 * to clear the rim by its air, stood off the shape it stands on. The guard —
 * no plate past the midpoint — stays with the consumers, which apply it to
 * the geometry in front of them rather than to the geometry at draw time.
 * Stored as `bondAlong` on edges whose station a bond's 52px does not
 * describe, so the fan measures the draw's own answer — see `filamentEdge`.
 */
function labelStand(
  source: { x: number; y: number },
  target: { x: number; y: number },
  station: number,
  halfPlate: number,
  /** The rim this station is measured from — see `rimStandoff`. */
  nearRim: MarkRim | null,
  air: LabelAir,
): number {
  // The plate's own width is part of where its centre has to be. Widening a
  // name must move it out, not let it grow back over the mark it names.
  const rimGap = air.rimGap ?? BOND_LABEL_RIM_GAP_PX;
  const wanted = Math.max(station, rimGap + halfPlate);
  // …and the shape of what it stands off is part of it too: past a rectangle,
  // travelling `wanted` along the ray is not clearing `wanted` of rectangle.
  return nearRim
    ? rimStandoff(nearRim, target.x - source.x, target.y - source.y, wanted)
    : wanted;
}

export function bondLabelAlong(
  source: { x: number; y: number },
  target: { x: number; y: number },
  p: MarkParams,
  fromRim: MarkRim = discRim(p),
  toRim: MarkRim = discRim(p),
  station = BOND_LABEL_ALONG_PX,
  halfPlate = 0,
  /** The rim this station is measured from — see `rimStandoff`. */
  nearRim: MarkRim | null = null,
  air: LabelAir = {},
): number {
  const filament = filamentLength(source, target, fromRim, toRim);
  const along = labelStand(source, target, station, halfPlate, nearRim, air);
  return filament > 1 ? Math.min(along, filament / 2) : 0;
}

export function bondLabelPlacement(
  source: { x: number; y: number },
  target: { x: number; y: number },
  near: "source" | "target" | undefined,
  p: MarkParams,
  fromRim: MarkRim = discRim(p),
  toRim: MarkRim = discRim(p),
  station = BOND_LABEL_ALONG_PX,
  halfPlate = 0,
  air: LabelAir = {},
): number {
  if (!near) return 0.5;
  const filament = filamentLength(source, target, fromRim, toRim);
  if (!(filament > 1)) return 0.5;
  const along = bondLabelAlong(
    source,
    target,
    p,
    fromRim,
    toRim,
    station,
    halfPlate,
    near === "source" ? fromRim : toRim,
    air,
  );
  return near === "source" ? along / filament : 1 - along / filament;
}

/**
 * Where a bond's plate sits: a fixed distance from the acted-on rim, plus
 * whatever shift its place in a stack of claims earns it.
 *
 * G6's `labelOffsetX/Y` are graph-space and are not rotated into the edge, so
 * the shift arrives already resolved into those two numbers — see
 * `bondLabelStep`, which decides how far and along what.
 *
 * The rims are the caller's to state. A spoke ends on a plate, and a plate
 * handed `discRim` — or its own height as a radius — puts its name somewhere
 * that depends on the angle the stroke arrives at.
 */
/*
 * There was an off-line escape here — endpoint-only, after the neighbour
 * solver was cut — and it was the flinging rather than the cure for it. A
 * plate stands on its line, always. What does not fit used to hide by a fit
 * rule; now it dims by rank instead — see `visibility.ts`.
 */

export function bondLabelLayout(
  source: { x: number; y: number },
  target: { x: number; y: number },
  near: "source" | "target" | undefined,
  stack: { x: number; y: number },
  p: MarkParams,
  fromRim: MarkRim = discRim(p),
  toRim: MarkRim = discRim(p),
  station = BOND_LABEL_ALONG_PX,
  /** Half the plate this layout is for, so the station clears its near edge. */
  halfPlate = 0,
  air: LabelAir = {},
): BondLabelLayout {
  const placement = bondLabelPlacement(
    source,
    target,
    near,
    p,
    fromRim,
    toRim,
    station,
    halfPlate,
    air,
  );
  const nudge = p.chipLabelNudge;
  return {
    placement,
    offsetX: stack.x,
    offsetY: stack.y + nudge,
    along: labelStand(
      source,
      target,
      station,
      halfPlate,
      near === "source" ? fromRim : near === "target" ? toRim : null,
      air,
    ),
  };
}

/**
 * One physical filament for parallel claims sharing a pair of ends.
 *
 * Several claims between the same two referents are still one stroke — two
 * wires would invent a geometry the tuples do not have. The stroke lives
 * here, on its own edge, drawn before every plate: a member that drew its
 * own line painted it over the plates of the members drawn before it, so
 * the later of two names knocked its line out and the earlier one did not.
 * Label-less on purpose — `labelText` stays empty so the fan reads no
 * plate off it and the knockout stays off with the name.
 */
export function bondFilament(
  id: string,
  source: string,
  target: string,
  paint: Paint,
  p: MarkParams,
) {
  return {
    id,
    type: WORLD_FILAMENT_EDGE,
    source,
    target,
    style: {
      zIndex: PAINT_LAYER_STROKE,
      stroke: paint.ink,
      lineWidth: p.edgeWidth,
      opacity: 1,
      strokeOpacity: p.edgeOpacity,
      // Drawn as the shade this ink makes over the field, opaque: see `strokeShade`.
      strokeGround: paint.canvas,
      increasedLineWidthForHitTesting: 2,
      lineCap: "round" as const,
      // Same create-order problem as a spoke: the filament is drawn through
      // the disc, on top of it. The line is not a grab target; the plate is.
      pointerEvents: "none" as const,
      labelText: "",
      labelOpacity: 0,
      roleEnds: null,
    },
  };
}

/** A plain filament, with or without its name showing. */
export function filamentEdge(
  id: string,
  source: string,
  target: string,
  paint: Paint,
  p: MarkParams,
  options: {
    label?: string;
    named: boolean;
    kind?: ChipKind;
    /** Placement derived from a fixed physical distance, after clipping. */
    labelPlacement?: number;
    /** Graph-space shift of the plate, from `bondLabelLayout`. */
    labelOffsetX?: number;
    labelOffsetY?: number;
    /** The roles its ends fill, shown the way a named plate shows its spokes'. */
    roles?: RoleEnds | null;
    /**
     * How far along the filament the plate stands, in pixels from its rim.
     * Stated so the fan and the drag path can re-derive the same station
     * without recomputing it — and always, so selection never moves it: the
     * roles it clears are a property of the bond whether they are showing.
     */
    bondAlong?: number;
    /**
     * Half the plate the station was derived for — the member's own, or the
     * widest member's when the filament is shared. Stored for the same
     * reader as `bondAlong`, for the same reason.
     */
    bondHalf?: number;
  },
) {
  const named = options.named && Boolean(options.label);
  // A plate a person authored is filled: see `isAuthored`.
  const filled = isAuthored(options.kind);
  const plateWidth = options.label ? chipWidth(options.label, p) : 0;
  return {
    id,
    type: WORLD_FILAMENT_EDGE,
    source,
    target,
    style: {
      zIndex: PAINT_LAYER_NAME,
      // Lineless: the stroke lives on the pair's filament edge, a layer
      // below — see `bondFilament`. A member that drew its own line painted
      // it over the plates of the members drawn before it.
      stroke: paint.ink,
      lineWidth: 0,
      // Two channels: presence, then material. The name states its own
      // strength below, and there is no stroke here for light to reflect off:
      // the filament is quiet so the name can be read over it.
      opacity: 1,
      strokeOpacity: 0,
      // G6's theme adds 2px of hit padding. A ghost filament that still
      // catches the pointer steals clicks from the plate sitting beside it.
      increasedLineWidthForHitTesting: 0,
      lineCap: "round" as const,
      // Same create-order problem as a spoke: the filament is drawn through
      // the disc, on top of it. The line is not a grab target; the plate is.
      pointerEvents: "none" as const,
      labelPointerEvents: named ? "auto" as const : "none" as const,
      labelCursor: named ? ("pointer" as const) : undefined,
      labelText: options.label ?? "",
      labelFontFamily: FONT_SANS_FAMILY,
      labelFontSize: p.chipLabelSize,
      labelFontWeight: p.chipLabelWeight,
      labelFill: filled ? paint.field : paint.ink,
      labelOffsetX: options.labelOffsetX ?? 0,
      labelOffsetY: options.labelOffsetY ?? p.chipLabelNudge,
      labelOpacity: named ? 1 : 0,
      // The visibility system's channel: a losing name dims its ink while the
      // ground stays opaque, so the whisper keeps its gap. See `visibility.ts`.
      // Always stated — the lanes overwrite it per frame.
      labelFillOpacity: 1,
      labelBackground: true,
      // The disc's composite, worn opaque so the line it breaks stays
      // broken — see above. The knockout inherits both channels, so the
      // notch and the plate are one coat with no seam between them.
      labelBackgroundOpacity: named ? 1 : 0,
      labelBackgroundFill: filled
        ? premixedInk(paint.ink, paint.canvas, p.nodeAlbedo)
        : paint.chip,
      labelBackgroundLineWidth: 0,
      labelBackgroundRadius: p.chipRadius,
      // Stated as the standing plate's size, not grown from the glyph box.
      // G6's label background otherwise paints an 8px rule around a 7px
      // word, and selection tracing a 10px chip around that is the box
      // that never quite sat on the plate.
      labelBackgroundWidth: plateWidth,
      labelBackgroundHeight: p.chipHeight,
      labelPadding: [p.chipPaddingY, p.chipPaddingX] as [number, number],
      // One line, whatever the length of the edge: G6 otherwise wraps an edge
      // label at 80% of it, inside a plate sized for the whole word.
      labelWordWrap: false,
      // Capitals centred in the plate; the plate is held at its station.
      labelDy: capitalCentring(p.chipLabelSize, p.chipLabelWeight),
      labelAutoRotate: false,
      labelTextAlign: "center" as const,
      labelTextBaseline: "middle" as const,
      labelPlacement: options.labelPlacement ?? 0.5,
      // Always stated, `null` when hidden: a key the last frame wrote and
      // this one omits sends the restyle lane back to a full draw.
      roleEnds: options.roles ?? null,
      // Same rule: the station in pixels, for the fan and the drag path.
      bondAlong: options.bondAlong ?? BOND_LABEL_ALONG_PX,
      bondHalf: options.bondHalf ?? 0,
    },
  };
}

/**
 * How many claims a filament carries — said by the observer, not by the world.
 *
 * Parallel assertions share one physical filament, so at rest their plates are
 * a stack of names for a line that has no name of its own. The count stands in
 * for them until someone looks, and the whole difficulty is that it must not be
 * mistaken for one of them.
 *
 * So it is not a plate. A plate is where construction origin lives — filled for
 * SEMANTIC and ADJUDICATED, knocked out for MECHANICAL — and a summary spanning
 * four origins that wore any one of them would be asserting a fifth thing that
 * nothing constructed. What is left is the knockout alone, square, so the
 * filament stops being read under the words without a card appearing where a
 * claim would be. Furniture is never a hit target either: the assertions
 * underneath stay the only things a person can take hold of.
 *
 * Its ink is a name's ink. Muting it was reading furniture as *quieter*, which
 * is a light claim, and light here means proximity to what a person acted on —
 * so a count standing exactly where its claims will stand, at the same moment,
 * was drawn dimmer than them for a reason nothing in the field could name. The
 * count is not a name because it has no plate, which is structure, and
 * structure is what carries meaning here. Legibility is not the axis it is
 * allowed to differ on.
 */
export function summaryEdge(
  id: string,
  source: string,
  target: string,
  paint: Paint,
  p: MarkParams,
  options: {
    label: string;
    shown: boolean;
    /**
     * Whether the pointer can reach it.
     *
     * Only while the count is visible. The caller keeps it visible for a
     * selected endpoint, and also while a hovered endpoint is being read, so
     * the pointer can move from the disc onto the count and open the claims.
     */
    interactive?: boolean;
    /** The station the claims it stands in for will use. */
    placement?: number;
    offsetX?: number;
    offsetY?: number;
    /**
     * The group's station and width rule, stored for the drag path — the
     * count rides the same station as its claims, in both lanes.
     */
    bondAlong?: number;
    bondHalf?: number;
  },
) {
  return {
    id,
    type: WORLD_FILAMENT_EDGE,
    source,
    target,
    style: {
      zIndex: PAINT_LAYER_NAME,
      // No filament of its own: the group's carrier already drew the one line
      // these claims share, and a second stroke would invent a second link.
      stroke: paint.ink,
      lineWidth: 0,
      opacity: 1,
      strokeOpacity: 0,
      increasedLineWidthForHitTesting: 0,
      pointerEvents: "none" as const,
      // An invisible label never intercepts the pointer, whatever the caller
      // asked for: a hit region with nothing drawn in it is a claim that
      // something is there.
      labelPointerEvents:
        options.interactive && options.shown ? ("auto" as const) : ("none" as const),
      // G6 renders the label background as a child shape. Give that shape the
      // same hit-test policy so the visible count can open its bundle.
      labelBackgroundPointerEvents:
        options.interactive && options.shown ? ("auto" as const) : ("none" as const),
      labelText: options.label,
      labelFontFamily: FONT_SANS_FAMILY,
      labelFontSize: p.chipLabelSize,
      labelFontWeight: p.chipLabelWeight,
      labelFill: paint.ink,
      labelCursor: options.interactive ? ("pointer" as const) : undefined,
      labelOffsetX: options.offsetX ?? 0,
      labelOffsetY: options.offsetY ?? p.chipLabelNudge,
      labelOpacity: options.shown ? 1 : 0,
      // Visibility strength — see `filamentEdge`. Always stated.
      labelFillOpacity: 1,
      labelBackground: true,
      labelBackgroundOpacity: options.shown ? 1 : 0,
      labelBackgroundFill: paint.chip,
      labelBackgroundLineWidth: 0,
      labelBackgroundRadius: 0,
      labelBackgroundWidth: chipWidth(options.label, p),
      labelBackgroundHeight: p.chipHeight,
      labelPadding: [p.chipPaddingY, p.chipPaddingX] as [number, number],
      // One line, whatever the length of the edge: G6 otherwise wraps an edge
      // label at 80% of it, inside a plate sized for the whole word.
      labelWordWrap: false,
      // Capitals centred in the plate; the plate is held at its station.
      labelDy: capitalCentring(p.chipLabelSize, p.chipLabelWeight),
      labelAutoRotate: false,
      labelTextAlign: "center" as const,
      labelTextBaseline: "middle" as const,
      labelPlacement: options.placement ?? 0.5,
      bondAlong: options.bondAlong ?? BOND_LABEL_ALONG_PX,
      bondHalf: options.bondHalf ?? 0,
    },
  };
}
