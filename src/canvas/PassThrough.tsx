/**
 * Where a line runs beneath a mark it does not join, say so.
 *
 * Strokes lie beneath marks, so a line that crosses an unrelated disc
 * vanishes at its rim and reappears on the far side: read at a glance it ends
 * there. In PR #60's Stack Exchange investigation (I2) the line from
 * emakalic to answer 876 crossed answer 874 and was read as "emakalic → 874".
 *
 * This draws the hidden part of such a line across the disc it passes under,
 * in the disc's own label colour, faint at rest and plain while that
 * connection is selected, broken around the disc's name so the name stays
 * readable. Nothing moves and nothing is joined: positions, endpoints, layout,
 * and the strokes themselves are untouched. Like the selection ring, it is
 * drawn over the canvas from what is painted there, so it follows every pan,
 * zoom, drag and fan. It speaks only of what is drawn: a hidden connection or a hidden
 * table's records draw nothing to cross or be crossed.
 */
import { useEffect, useRef, useState } from "react";
import { LINE } from "../design/sizes";
import type { Point } from "./fieldPlacement";
import type { CanvasView } from "./view";

type Vec = [number, number];
const vec = ({ x, y }: Point): Vec => [x, y];
type Box = { min: Vec; max: Vec };
/** One visible piece of a line, where it passes beneath a disc it does not join. */
export type PassThroughPiece = { stroke: string; under: string; from: Vec; to: Vec };

/** The part of segment a→b inside the circle, as a parameter range, or null. */
function insideCircle(a: Vec, b: Vec, centre: Vec, radius: number): [number, number] | null {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const fx = a[0] - centre[0], fy = a[1] - centre[1];
  const qa = dx * dx + dy * dy;
  if (!(qa > 0)) return null;
  const qb = 2 * (fx * dx + fy * dy), qc = fx * fx + fy * fy - radius * radius;
  const disc = qb * qb - 4 * qa * qc;
  if (disc <= 0) return null;
  const root = Math.sqrt(disc);
  const t0 = Math.max(0, (-qb - root) / (2 * qa)), t1 = Math.min(1, (-qb + root) / (2 * qa));
  return t1 > t0 ? [t0, t1] : null;
}

/** The parameter range of segment a→b inside an axis-aligned box (Liang–Barsky), or null. */
function insideBox(a: Vec, b: Vec, box: Box): [number, number] | null {
  let t0 = 0, t1 = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const axis of [0, 1] as const) {
    if (Math.abs(d[axis]) < 1e-9) {
      if (a[axis] < box.min[axis] || a[axis] > box.max[axis]) return null;
      continue;
    }
    let u0 = (box.min[axis] - a[axis]) / d[axis], u1 = (box.max[axis] - a[axis]) / d[axis];
    if (u0 > u1) [u0, u1] = [u1, u0];
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
    if (t0 >= t1) return null;
  }
  return [t0, t1];
}

const lerp = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * The pieces of each drawn line that lie beneath a disc other than its own two,
 * minus the box of that disc's name. Canvas coordinates in, canvas coordinates out.
 * A graze shorter than `least` is left alone: it touches no more than a rim.
 */
export function passThroughs(
  lines: ReadonlyArray<{ stroke: string; ends: [string, string]; legs: ReadonlyArray<[Vec, Vec]> }>,
  discs: ReadonlyArray<{ id: string; centre: Vec; radius: number; name: Box | null }>,
  least = 2,
): PassThroughPiece[] {
  const found: PassThroughPiece[] = [];
  // Discs by grid cell, so a line meets only the discs near it: an uncapped
  // expansion (O8.9) can put thousands of records and lines on one canvas.
  // A cell is the widest disc across, so a disc the segment touches has its
  // centre within one cell of a point sampled every half cell along it.
  type Disc = (typeof discs)[number];
  const cell = Math.max(1, ...discs.map((disc) => disc.radius * 2));
  const keyOf = (x: number, y: number) => x * 1_000_003 + y;
  const grid = new Map<number, Disc[]>();
  for (const disc of discs) {
    const key = keyOf(Math.floor(disc.centre[0] / cell), Math.floor(disc.centre[1] / cell));
    const bucket = grid.get(key);
    if (bucket) bucket.push(disc); else grid.set(key, [disc]);
  }
  const near = (a: Vec, b: Vec) => {
    const cells = new Set<number>(), found = new Set<Disc>();
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cell / 2)));
    for (let i = 0; i <= steps; i++) {
      const x = Math.floor((a[0] + (b[0] - a[0]) * i / steps) / cell), y = Math.floor((a[1] + (b[1] - a[1]) * i / steps) / cell);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) cells.add(keyOf(x + dx, y + dy));
    }
    for (const key of cells) for (const disc of grid.get(key) ?? []) found.add(disc);
    return found;
  };
  for (const line of lines) {
    for (const [a, b] of line.legs) {
      for (const disc of near(a, b)) {
        if (line.ends.includes(disc.id)) continue;
        const span = insideCircle(a, b, disc.centre, disc.radius);
        if (!span) continue;
        const from = lerp(a, b, span[0]), to = lerp(a, b, span[1]);
        if (Math.hypot(to[0] - from[0], to[1] - from[1]) < least) continue;
        const named = disc.name ? insideBox(from, to, disc.name) : null;
        const pieces: [Vec, Vec][] = named ? [[from, lerp(from, to, named[0])], [lerp(from, to, named[1]), to]] : [[from, to]];
        for (const [p, q] of pieces) {
          if (Math.hypot(q[0] - p[0], q[1] - p[1]) >= least) found.push({ stroke: line.stroke, under: disc.id, from: p, to: q });
        }
      }
    }
  }
  return found;
}

/** Air around a name, so the line stops short of its letters. */
const NAME_AIR = 2;

/** What is painted now, in canvas coordinates. */
function measure(view: CanvasView) {
  const lines = view.paintedStrokes().map((stroke) => ({ stroke: stroke.id, ends: [stroke.from, stroke.to] as [string, string],
    legs: stroke.legs.map(([a, b]) => [vec(a), vec(b)] as [Vec, Vec]) }));
  const discs = view.paintedMarks().map(({ id, body, name }) => ({ id, radius: (body.max.x - body.min.x) / 2,
    centre: [(body.min.x + body.max.x) / 2, (body.min.y + body.max.y) / 2] as Vec,
    name: name && { min: [name.min.x - NAME_AIR, name.min.y - NAME_AIR] as Vec, max: [name.max.x + NAME_AIR, name.max.y + NAME_AIR] as Vec } }));
  return { lines, discs };
}

/** The overlay. `referenceOf` says which connection a stroke belongs to, and `lit` whether a person selected it. */
export function PassThrough({ view, referenceOf, lit, color, traceToken }: {
  view: CanvasView | null;
  referenceOf: (stroke: string) => string;
  lit: (stroke: string) => boolean;
  color: string;
  /** Changes with every scene, so the overlay reads the canvas again. */
  traceToken: unknown;
}) {
  const [pieces, setPieces] = useState<(PassThroughPiece & { width: number })[]>([]);
  const retrace = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!view || view.closed) { setPieces([]); return; }
    let frame = 0, still = 0, last = "";
    const update = () => {
      frame = 0;
      if (view.closed) return;
      let next: typeof pieces = [];
      try {
        const { lines, discs } = measure(view);
        const width = Math.max(1, LINE.width * view.zoom());
        const screen = ([x, y]: Vec) => vec(view.toScreen({ x, y }));
        next = passThroughs(lines, discs).map((piece) => ({ ...piece, from: screen(piece.from), to: screen(piece.to), width }));
      } catch {
        next = [];
      }
      const signature = JSON.stringify(next.map((p) => [p.stroke, p.under, ...p.from.map(Math.round), ...p.to.map(Math.round)]));
      if (signature !== last) { last = signature; still = 0; setPieces(next); } else still += 1;
      // Marks arrive, leave and settle over several frames: keep reading until still.
      if (still < 8) frame = requestAnimationFrame(update);
    };
    const schedule = () => {
      still = 0;
      if (!frame) frame = requestAnimationFrame(update);
    };
    retrace.current = schedule;
    const stop = view.onPainted(schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      stop();
      if (retrace.current === schedule) retrace.current = null;
    };
  }, [view]);

  useEffect(() => { retrace.current?.(); }, [traceToken]);

  if (!pieces.length) return null;
  return <svg className="source-pass" style={{ color }} aria-hidden="true">
    {pieces.map((piece, index) => {
      const selected = lit(piece.stroke);
      return <line key={`${piece.stroke}:${piece.under}:${index}`} data-pass-through={referenceOf(piece.stroke)} data-pass-under={piece.under}
        data-selected={selected || undefined} className={`source-pass__line${selected ? " is-selected" : ""}`}
        x1={piece.from[0]} y1={piece.from[1]} x2={piece.to[0]} y2={piece.to[1]} strokeWidth={piece.width} />;
    })}
  </svg>;
}
