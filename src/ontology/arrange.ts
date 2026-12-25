/**
 * `near`, the arrangement a canvas opens in: linked marks near each other,
 * broader kinds above narrower, few crossings. The same input always gives the
 * same picture.
 *
 * What makes one picture better than another is here too (`costOf`), and the
 * other arrangements are judged and touched up by it (`layouts/`).
 */
import type { Point } from "../canvas/fieldPlacement";
import { LINE_NAME, MARK, MARK_ROOM, RING } from "../design/sizes";

/** How large a mark is. */
export type Box = { width: number; height: number };
export type Tie = { from: string; to: string; /** What the line will say, which has to fit on it. */ name?: string; /** `to` is the broader kind, and belongs above. */ above?: boolean };

const STARTS = 60, STEPS = 260;
/** Between two marks that have nothing between them. */
export const BETWEEN = 24;
/** What one ring's distance more across the whole costs, beside a crossing at 2 and a name that cannot be read at 4: small words are not read either. */
const SIZE = 6;
/** Middle to middle. Between the two rims it leaves about a mark's own width. */
const SHORTEST = RING.radius * 0.92;

/** About how wide a name on a line is, in canvas pixels: near enough to leave room for it before anything is drawn. */
const wide = (name: string) => name ? name.length * 4.6 + 2 * LINE_NAME.padding : 0;
/** Middle to middle, so the name stands clear of both marks. */
export const roomFor = (name = "") => Math.max(RING.radius, Math.min(RING.radius * 1.6, 2 * MARK_ROOM + wide(name) + LINE_NAME.rimGap));

/** `aspect` is the width over the height of the canvas it has to fit. */
export function arrange(ids: readonly string[], ties: readonly Tie[], aspect = 1): Map<string, Point> {
  const { pairs, looped } = pairsOf(ids, ties);
  let best: { cost: number; at: Point[] } | null = null;
  // The work grows with the square of how many there are; a crowd gets fewer tries.
  const starts = Math.max(4, Math.round(STARTS * Math.min(1, (28 / Math.max(1, ids.length)) ** 2)));
  for (let start = 0; start < starts; start++) {
    const at = settle(ids.length, pairs, start, aspect), cost = costOf(at, pairs, looped, aspect);
    if (!best || cost < best.cost) best = { cost, at };
  }
  const marks = best ? refine(best.at, (at) => costOf(at, pairs, looped, aspect)) : [];
  const middle = { x: mean(marks.map((p) => p.x)), y: mean(marks.map((p) => p.y)) };
  return new Map(ids.map((id, i) => [id, { x: Math.round(marks[i].x - middle.x), y: Math.round(marks[i].y - middle.y) }]));
}

/** The pairs that are tied, once each, and the marks tied to themselves: that is drawn as a loop on top, which wants the room there. */
export function pairsOf(ids: readonly string[], ties: readonly Tie[]): { pairs: Pair[]; looped: Set<number> } {
  const index = new Map(ids.map((id, i) => [id, i]));
  const looped = new Set(ties.flatMap(({ from, to }) => from === to && index.has(from) ? [index.get(from)!] : []));
  const between = new Map<string, Pair>();
  for (const { from, to, above, name = "" } of ties) {
    const a = index.get(from), b = index.get(to);
    if (a === undefined || b === undefined || a === b) continue;
    // Several ties between the same two pull once, and leave room for the longest name.
    const key = `${Math.min(a, b)}:${Math.max(a, b)}`, same = between.get(key);
    if (same && !above) { if (roomFor(name) > same.room) Object.assign(same, { room: roomFor(name), name }); continue; }
    between.set(key, { a, b, above, name: same?.name || name, room: Math.max(same?.room ?? 0, roomFor(name)) });
  }
  return { pairs: [...between.values()], looped };
}

export type Pair = { a: number; b: number; above?: boolean; name: string; room: number };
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
    for (const { a, b, above, room } of pairs) {
      const dx = at[a].x - at[b].x, dy = at[a].y - at[b].y, d = Math.hypot(dx, dy) || 1, force = -(d - room) / d * 0.5;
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

/**
 * Move one mark at a time, or swap two, while it makes the picture better: the
 * pulling and pushing above settles into a shape, and does not see crossings or
 * names. By count and never by the clock, so the same input gives the same picture.
 *
 * `ways` are the directions a mark may move in, all round unless an arrangement
 * has marks that belong on a line; `alike` whether two may change places.
 */
const ALL_ROUND: readonly Point[] = Array.from({ length: 8 }, (_, turn) => ({ x: Math.cos(turn * Math.PI / 4), y: Math.sin(turn * Math.PI / 4) }));
export function refine(start: readonly Point[], cost: (at: readonly Point[]) => number, ways = ALL_ROUND, alike: (a: number, b: number) => boolean = () => true): Point[] {
  const at = start.map((p) => ({ ...p })), n = at.length;
  let now = cost(at), left = Math.round(90000 / Math.max(6, n) ** 1.3);
  const better = (change: () => void, back: () => void) => {
    left--;
    change();
    const next = cost(at);
    if (next < now - 1e-6) { now = next; return true; }
    back();
    return false;
  };
  for (let step = RING.radius; step > 12 && left > 0; ) {
    let moved = false;
    for (let i = 0; i < n && left > 0; i++) {
      for (const way of ways) {
        if (left <= 0) break;
        const { x, y } = at[i];
        const put = () => { at[i] = { x: x + way.x * step, y: y + way.y * step }; };
        if (better(put, () => { at[i] = { x, y }; })) moved = true;
      }
      if (step > RING.radius / 2) for (let k = i + 1; k < n && left > 0; k++) if (alike(i, k)) {
        const swap = () => { [at[i], at[k]] = [at[k], at[i]]; };
        if (better(swap, swap)) moved = true;
      }
    }
    if (!moved) step *= 0.6;
  }
  return at;
}

/** Where the renderer draws a link from a mark to itself: how far over its middle, and how far round that it reaches, its name included. */
const LOOP = { over: 82, reach: 34 };
const loopAt = ({ x, y }: Point): Point => ({ x, y: y - LOOP.over });

/** From a point to the nearest of a line between two others. */
function distance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y, along = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - along * dx, p.y - a.y - along * dy);
}

const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** `boxes`: how large each mark is, where they are not all discs. `crossing`: what one costs, more where an arrangement began without any. */
export function costOf(at: readonly Point[], pairs: readonly Pair[], looped: ReadonlySet<number>, aspect: number, boxes?: readonly Box[], crossing = 2): number {
  /** How near a line may pass to a mark it does not join. */
  const clear = (k: number) => boxes ? (Math.min(boxes[k].width, boxes[k].height) / 2 + 7) * 1.15 : MARK_ROOM * 1.15;
  const across = (values: number[]) => Math.max(...values) - Math.min(...values);
  // The smaller it is in the shape of the canvas, the larger it is drawn.
  let cost = at.length ? Math.max((across(at.map((p) => p.x)) + MARK.diameter) / aspect, across(at.map((p) => p.y)) + MARK.diameter) / RING.radius * SIZE : 0;
  pairs.forEach((one, i) => {
    const [a, b] = [at[one.a], at[one.b]];
    const length = Math.hypot(a.x - b.x, a.y - b.y);
    // Short enough to be all name and head, and a line no longer reads as one.
    cost += length / RING.radius * 0.6 + Math.max(0, SHORTEST - length) / 8 + (one.above && a.y < b.y + 60 ? 3 : 0);
    // A loop stands on top of its mark: nothing else may run through it, its own mark's lines included.
    for (const k of looped) if (distance(loopAt(at[k]), a, b) < LOOP.reach) cost += 4;
    for (const other of pairs.slice(i + 1)) {
      if (new Set([one.a, one.b, other.a, other.b]).size < 4) continue;
      const [c, d] = [at[other.a], at[other.b]];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) cost += crossing;
    }
    // A line that runs behind a mark it does not join reads as joining it.
    at.forEach((p, k) => {
      if (k === one.a || k === one.b) return;
      if (distance(p, a, b) < clear(k)) cost += 4;
    });
  });
  for (const k of looped) at.forEach((p, i) => { if (i !== k && Math.hypot(p.x - at[k].x, p.y - loopAt(at[k]).y) < MARK.diameter / 2 + LOOP.reach) cost += 5; });
  for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
    if (boxes && (boxes[a].width > MARK.diameter || boxes[b].width > MARK.diameter)
      ? Math.abs(at[a].x - at[b].x) < (boxes[a].width + boxes[b].width) / 2 + BETWEEN && Math.abs(at[a].y - at[b].y) < (boxes[a].height + boxes[b].height) / 2 + BETWEEN
      : Math.hypot(at[a].x - at[b].x, at[a].y - at[b].y) < (boxes ? MARK.diameter + BETWEEN * 0.8 : MARK_ROOM * 2.5)) cost += boxes ? 12 : 6;
  }
  // Names stand about the middle of their lines. Two that meet cannot be read, nor one across another line.
  const names = pairs.filter((pair) => pair.name).map((pair) => ({ pair, half: wide(pair.name) / 2, x: (at[pair.a].x + at[pair.b].x) / 2, y: (at[pair.a].y + at[pair.b].y) / 2 }));
  names.forEach((one, i) => {
    for (const other of names.slice(i + 1)) if (Math.abs(one.x - other.x) < one.half + other.half && Math.abs(one.y - other.y) < LINE_NAME.height + LINE_NAME.stackGap) cost += 4;
    at.forEach((p, k) => {
      // Its own two marks may come close to it, and no more: a name over a mark hides both.
      const own = k === one.pair.a || k === one.pair.b;
      if (Math.hypot(Math.max(0, Math.abs(p.x - one.x) - one.half), p.y - one.y) < (own ? MARK.diameter / 2 + LINE_NAME.padding : MARK_ROOM)) cost += 4;
    });
  });
  return cost;
}
