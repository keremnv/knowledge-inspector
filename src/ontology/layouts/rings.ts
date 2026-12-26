/**
 * `rings`: one in the middle, what it is tied to round it, what those are tied
 * to round them. How far out a mark stands is how many lines away it is. What
 * no line leads to stands underneath.
 */
import { MARK } from "../../design/sizes";
import { BETWEEN, costOf, pairsOf } from "../arrange";
import { apart, only, pack, rows, type Graph, type Laid } from "./graph";

/** From one ring to the next, unless a ring needs more to hold its marks apart. */
const NEXT = 165;

export function rings(graph: Graph, middle: string): Laid {
  const near = new Map(graph.ids.map((id) => [id, new Set<string>()]));
  for (const { from, to } of graph.ties) if (from !== to) { near.get(from)!.add(to); near.get(to)!.add(from); }
  const from = new Map<string, string>(), around: string[][] = [[middle]], seen = new Set([middle]);
  for (let ring = around[0]; ring.length;) {
    const next: string[] = [];
    for (const id of ring) for (const other of near.get(id)!) if (!seen.has(other)) { seen.add(other); from.set(other, id); next.push(other); }
    if (next.length) around.push(next);
    ring = next;
  }
  const { box } = graph, at: Laid = new Map([[middle, { x: 0, y: 0 }]]);
  /** How much stands beyond a mark: a branch gets as much of the circle as it holds. */
  const holds = new Map<string, number>();
  for (const ring of [...around].reverse()) for (const id of ring) holds.set(id, Math.max(1, [...from].reduce((sum, [child, parent]) => parent === id ? sum + holds.get(child)! : sum, 0)));
  /** Each mark's part of the circle: where it begins, and how much. */
  const part = new Map([[middle, { start: -Math.PI / 2, turn: 2 * Math.PI }]]);
  let radius = 0;
  for (const ring of around.slice(1)) {
    const wide = Math.max(...ring.map((id) => Math.hypot(box(id).width, box(id).height) * 0.75)) + BETWEEN;
    radius = Math.max(radius + NEXT, wide / (2 * Math.sin(Math.PI / Math.max(2, ring.length))));
    // Each in the middle of its share of what it came from; where a share is too narrow for a mark, its neighbours make room.
    const used = new Map<string, number>(), order = [...ring];
    for (const id of order) {
      const parent = from.get(id)!, whole = part.get(parent)!, turn = whole.turn * holds.get(id)! / holds.get(parent)!, before = used.get(parent) ?? 0;
      part.set(id, { start: whole.start + before, turn }); used.set(parent, before + turn);
    }
    const least = 2 * Math.asin(Math.min(1, wide / 2 / radius)), wants = order.map((id) => part.get(id)!.start + part.get(id)!.turn / 2);
    let angles = apart(wants, order.map(() => least));
    // All the way round and into the first: then they stand evenly.
    if (angles.at(-1)! - angles[0] > 2 * Math.PI - least) angles = order.map((_, i) => wants[0] + i * 2 * Math.PI / order.length);
    order.forEach((id, i) => at.set(id, { x: Math.cos(angles[i]) * radius, y: Math.sin(angles[i]) * radius }));
  }
  const untied = graph.ids.filter((id) => !seen.has(id));
  const whole = uncross(only(graph, [...at.keys()]), at, around);
  return untied.length ? pack([whole, rows(untied, graph)], graph, MARK.diameter) : whole;
}

/** Two of one ring change places while that makes the picture better. The places stay as they are. */
function uncross(graph: Graph, laid: Laid, around: readonly (readonly string[])[]): Laid {
  const ids = [...laid.keys()], at = ids.map((id) => laid.get(id)!), index = new Map(ids.map((id, i) => [id, i]));
  const { pairs, looped } = pairsOf(ids, graph.ties.map((tie) => ({ ...tie, above: false }))), boxes = ids.map(graph.box), cost = () => costOf(at, pairs, looped, graph.aspect, boxes);
  let now = cost(), left = Math.round(60000 / Math.max(8, ids.length) ** 1.5);
  for (let better = true; better && left > 0;) {
    better = false;
    for (const ring of around) for (let a = 0; a < ring.length; a++) for (let b = a + 1; b < ring.length && left > 0; b++, left--) {
      const i = index.get(ring[a])!, k = index.get(ring[b])!;
      [at[i], at[k]] = [at[k], at[i]];
      const next = cost();
      if (next < now - 1e-6) { now = next; better = true; } else [at[i], at[k]] = [at[k], at[i]];
    }
  }
  return new Map(ids.map((id, i) => [id, at[i]]));
}
