/**
 * A first arrangement for a small set of marks: linked ones near each other,
 * broader kinds above narrower, few crossings. The same input always gives the
 * same picture.
 *
 * For the prototype. How the canvas lays things out is a discussion of its own
 * (roadmap items 13 and 14), and this decides nothing about it.
 */
import type { Point } from "../canvas/fieldPlacement";
import { MARK_ROOM, RING } from "../design/sizes";

export type Tie = { from: string; to: string; /** `to` is the broader kind, and belongs above. */ above?: boolean };

const STARTS = 60, STEPS = 260;

/** `aspect` is the width over the height of the canvas it has to fit. */
export function arrange(ids: readonly string[], ties: readonly Tie[], aspect = 1): Map<string, Point> {
  const index = new Map(ids.map((id, i) => [id, i]));
  /** Marks with a link to themselves: it is drawn as a loop on top, which wants the room there. */
  const looped = new Set(ties.flatMap(({ from, to }) => from === to && index.has(from) ? [index.get(from)!] : []));
  const pairs = ties.flatMap(({ from, to, above }) => {
    const a = index.get(from), b = index.get(to);
    return a === undefined || b === undefined || a === b ? [] : [{ a, b, above }];
  });
  let best: { cost: number; at: Point[] } | null = null;
  for (let start = 0; start < STARTS; start++) {
    const at = settle(ids.length, pairs, start, aspect), cost = costOf(at, pairs, looped, aspect);
    if (!best || cost < best.cost) best = { cost, at };
  }
  const marks = best?.at ?? [];
  const middle = { x: mean(marks.map((p) => p.x)), y: mean(marks.map((p) => p.y)) };
  return new Map(ids.map((id, i) => [id, { x: Math.round(marks[i].x - middle.x), y: Math.round(marks[i].y - middle.y) }]));
}

type Pair = { a: number; b: number; above?: boolean };
const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

/** Linked marks pull to one ring's distance, all marks push apart, cooling as it goes. */
function settle(count: number, pairs: readonly Pair[], start: number, aspect: number): Point[] {
  const ideal = RING.radius, spread = ideal * Math.sqrt(count) / 1.6;
  // Each start walks the circle with another stride, so it begins with other neighbours.
  const at = Array.from({ length: count }, (_, i) => {
    const angle = (i * (start * 2 + 1) + start * 0.37) * 2.399963;
    return { x: Math.cos(angle) * spread * Math.sqrt((i + 1) / count), y: Math.sin(angle) * spread * Math.sqrt((i + 1) / count) };
  });
  for (let step = 0; step < STEPS; step++) {
    const move = at.map(() => ({ x: 0, y: 0 })), heat = ideal * 0.4 * (1 - step / STEPS) + 1;
    const push = (a: number, b: number, x: number, y: number) => { move[a].x += x; move[a].y += y; move[b].x -= x; move[b].y -= y; };
    for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) {
      const dx = at[a].x - at[b].x || 0.1 * (a - b), dy = at[a].y - at[b].y || 0.1, d = Math.hypot(dx, dy);
      // Marks far apart leave each other alone: pushing everything from everything draws a chain out to its full length.
      if (d > ideal * 1.9) continue;
      const force = ideal * ideal * 0.16 / (d * d) + (d < ideal * 0.85 ? (ideal * 0.85 - d) / d * 0.5 : 0);
      push(a, b, dx * force, dy * force);
    }
    for (const { a, b, above } of pairs) {
      const dx = at[a].x - at[b].x, dy = at[a].y - at[b].y, d = Math.hypot(dx, dy) || 1, force = -(d - ideal) / d * 0.5;
      push(a, b, dx * force, dy * force);
      if (above && dy < ideal * 0.7) push(a, b, 0, (ideal * 0.7 - dy) * 0.4);
    }
    at.forEach((p, i) => {
      const length = Math.hypot(move[i].x, move[i].y) || 1, step = Math.min(length, heat);
      p.x += move[i].x / length * step - p.x * 0.02 / aspect;
      p.y += move[i].y / length * step - p.y * 0.02 * aspect;
    });
  }
  return at;
}

const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

function costOf(at: readonly Point[], pairs: readonly Pair[], looped: ReadonlySet<number>, aspect: number): number {
  const across = (values: number[]) => Math.max(...values) - Math.min(...values);
  // The smaller it is in the shape of the canvas, the larger it is drawn.
  let cost = at.length ? Math.max(across(at.map((p) => p.x)) / aspect, across(at.map((p) => p.y))) / RING.radius * 2 : 0;
  pairs.forEach((one, i) => {
    const [a, b] = [at[one.a], at[one.b]];
    cost += Math.hypot(a.x - b.x, a.y - b.y) / RING.radius * 0.6 + (one.above && a.y < b.y + 60 ? 3 : 0);
    for (const [end, far, k] of [[a, b, one.a], [b, a, one.b]] as const) {
      if (looped.has(k) && far.y < end.y && Math.abs(far.x - end.x) < Math.abs(far.y - end.y) * 0.8) cost += 3;
    }
    for (const other of pairs.slice(i + 1)) {
      if (new Set([one.a, one.b, other.a, other.b]).size < 4) continue;
      const [c, d] = [at[other.a], at[other.b]];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) cost += 2;
    }
    // A line that runs behind a mark it does not join reads as joining it.
    at.forEach((p, k) => {
      if (k === one.a || k === one.b) return;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1)));
      if (Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y)) < MARK_ROOM * 1.15) cost += 4;
    });
  });
  for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
    if (Math.hypot(at[a].x - at[b].x, at[a].y - at[b].y) < MARK_ROOM * 2.2) cost += 6;
  }
  return cost;
}
