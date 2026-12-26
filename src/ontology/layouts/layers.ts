/**
 * `layers`: what depends on nothing here at the right, and everything else to
 * the left of all it depends on, so a line runs left to right. An order's line
 * is before the order, and that before the customer.
 *
 * The steps are Sugiyama's: put what goes round in a circle in some order, give
 * each mark a layer, order each layer so that few lines cross, then stand every
 * mark across from what it is tied to. KI's lines are straight, so the last
 * step also moves marks out of the way of lines that pass a layer by.
 */
import { MARK, RING } from "../../design/sizes";
import { BETWEEN, costOf, pairsOf, refine, roomFor, type Tie } from "../arrange";
import { apart, only, pack, parts, rows, type Graph, type Laid } from "./graph";

/** What is tied to nothing stands by itself underneath. */
export function layers(graph: Graph): Laid {
  const all = parts(graph), tied = all.filter((part) => part.length > 1), alone = all.filter((part) => part.length === 1).flat();
  const laid = tied.map((part) => layersOfPart(only(graph, part)));
  if (alone.length) laid.push(rows(alone, graph));
  return pack(laid, graph);
}

/** How far a line climbs for each step across, at most. Steeper, and marks one place apart stand on each other's lines. */
export const STEEPEST = 2;

/** Between two layers, middle to middle, where no line between them has a name. */
export const UNNAMED = RING.radius * 0.8;

type Arc = { from: string; to: string };

/** Every tie as an arc that never leads back: where some go round in a circle, the ones that would are turned. */
function acyclic(ids: readonly string[], ties: readonly Tie[]): Arc[] {
  const seen = new Set<string>(), arcs: Arc[] = [];
  for (const { from, to } of ties) {
    const key = JSON.stringify([from, to]);
    if (from !== to && !seen.has(key)) { seen.add(key); arcs.push({ from, to }); }
  }
  // Eades, Lin and Smyth: take away what nothing points to and what points to nothing; else the one that points out most.
  const left = new Set(ids), first: string[] = [], last: string[] = [];
  const count = (id: string, end: "from" | "to") => arcs.filter((arc) => arc[end] === id && left.has(arc.from) && left.has(arc.to)).length;
  while (left.size) {
    const here = [...left], sink = here.find((id) => !count(id, "from")), source = here.find((id) => !count(id, "to"));
    const next = sink ?? source ?? here.reduce((best, id) => count(id, "from") - count(id, "to") > count(best, "from") - count(best, "to") ? id : best);
    if (next === sink) last.unshift(next); else first.push(next);
    left.delete(next);
  }
  const place = new Map([...first, ...last].map((id, i) => [id, i]));
  return arcs.map(({ from, to }) => place.get(from)! < place.get(to)! ? { from, to } : { from: to, to: from });
}

/** The layer of each, 0 at the right: as few layers as there can be, and then every mark as near as it can be to what it is tied to. */
function layerOf(ids: readonly string[], arcs: readonly Arc[]): Map<string, number> {
  const layer = new Map<string, number>(), outOf = new Map(ids.map((id) => [id, arcs.filter((arc) => arc.from === id).map((arc) => arc.to)]));
  const depth = (id: string): number => {
    const known = layer.get(id);
    if (known !== undefined) return known;
    const found = Math.max(-1, ...outOf.get(id)!.map(depth)) + 1;
    layer.set(id, found);
    return found;
  };
  ids.forEach(depth);
  // One that could stand farther left, nearer to what depends on it, does.
  const into = new Map(ids.map((id) => [id, arcs.filter((arc) => arc.to === id).map((arc) => arc.from)]));
  for (let pass = 0, moved = true; moved && pass < ids.length; pass++) {
    moved = false;
    for (const id of ids) {
      const above = into.get(id)!, below = outOf.get(id)!;
      if (above.length <= below.length) continue;
      const farthest = Math.min(...above.map((other) => layer.get(other)!)) - 1;
      if (farthest > layer.get(id)!) { layer.set(id, farthest); moved = true; }
    }
  }
  return layer;
}

/** A line that passes a layer by has a place in it too, or marks are ordered as if it were not there. */
type Slot = { id: string; real: boolean; before: Slot[]; after: Slot[] };

function ordered(ids: readonly string[], arcs: readonly Arc[], layer: ReadonlyMap<string, number>): Slot[][] {
  const last = Math.max(...layer.values()), start: Slot[][] = Array.from({ length: last + 1 }, () => []);
  const slots = new Map(ids.map((id) => { const slot: Slot = { id, real: true, before: [], after: [] }; start[layer.get(id)!].push(slot); return [id, slot]; }));
  arcs.forEach(({ from, to }, i) => {
    let slot = slots.get(to)!;
    for (let at = layer.get(to)! + 1; at < layer.get(from)!; at++) {
      const passing: Slot = { id: `${i}:${at}`, real: false, before: [], after: [slot] };
      slot.before.push(passing); start[at].push(passing); slot = passing;
    }
    slot.before.push(slots.get(from)!); slots.get(from)!.after.push(slot);
  });
  const crossings = (order: readonly Slot[][]) => order.slice(1).reduce((sum, here, i) => {
    const place = new Map(order[i].map((slot, k) => [slot, k])), ends = here.flatMap((slot) => slot.after.map((to) => place.get(to)!).sort((a, b) => a - b));
    let found = 0;
    // Ends come in the order of their beginnings: two cross where a later one ends before.
    let k = 0;
    here.forEach((slot) => { const size = slot.after.length; for (let a = 0; a < k; a++) for (let b = k; b < k + size; b++) if (ends[a] > ends[b]) found++; k += size; });
    return sum + found;
  }, 0);
  const sweep = (order: Slot[][], down: boolean) => {
    const side = down ? "after" : "before", steps = order.map((_, i) => i).slice(1);
    for (const i of down ? steps : steps.map((i) => order.length - 1 - i)) {
      const place = new Map(order[down ? i - 1 : i + 1].map((slot, k) => [slot, k]));
      const middle = new Map(order[i].map((slot, k) => {
        const at = slot[side].map((other) => place.get(other)!).sort((a, b) => a - b), half = at.length >> 1;
        return [slot, at.length ? at.length % 2 ? at[half] : (at[half - 1] + at[half]) / 2 : k];
      }));
      order[i] = [...order[i]].sort((a, b) => middle.get(a)! - middle.get(b)!);
    }
  };
  /** Two beside each other change places while that uncrosses something. */
  const swap = (order: Slot[][]) => {
    let now = crossings(order);
    for (let better = true; better && now;) {
      better = false;
      for (const here of order) for (let i = 1; i < here.length; i++) {
        [here[i - 1], here[i]] = [here[i], here[i - 1]];
        const next = crossings(order);
        if (next < now) { now = next; better = true; } else [here[i - 1], here[i]] = [here[i], here[i - 1]];
      }
    }
    return now;
  };
  let best = { order: start, count: Infinity };
  for (const flip of [false, true]) {
    const order = start.map((slot) => flip ? [...slot].reverse() : [...slot]);
    for (let turn = 0; turn < 12; turn++) {
      sweep(order, turn % 2 === 0);
      const tried = order.map((slot) => [...slot]), count = tried.flat().length < 90 ? swap(tried) : crossings(tried);
      if (count < best.count) best = { order: tried, count };
      if (!count) break;
    }
  }
  return best.order;
}

/** From left to right; or `falling`, what the others lead to at the top. */
export function layersOfPart(graph: Graph, falling = false): Laid {
  if (!falling) return across(graph);
  const box = (id: string) => { const { width, height } = graph.box(id); return { width: height, height: width }; };
  return new Map([...across({ ...graph, box, aspect: 1 / graph.aspect })].map(([id, { x, y }]) => [id, { x: y, y: -x }]));
}

function across(graph: Graph): Laid {
  const { ids, ties, box, aspect } = graph, arcs = acyclic(ids, ties), layer = layerOf(ids, arcs), order = ordered(ids, arcs, layer);
  // Straight across: each stands at the middle of what it is tied to, as far as its neighbours let it.
  const high = (slot: Slot) => slot.real ? box(slot.id).height + BETWEEN : 20;
  const y = new Map<Slot, number>();
  for (const here of order) { let at = 0; for (const slot of here) { y.set(slot, at + high(slot) / 2); at += high(slot); } for (const slot of here) y.set(slot, y.get(slot)! - at / 2); }
  for (let turn = 0; turn < 24; turn++) {
    const down = turn % 2 === 0;
    for (const here of down ? order : [...order].reverse()) {
      const wants = here.map((slot) => { const near = turn < 16 ? slot[down ? "after" : "before"] : [...slot.after, ...slot.before]; return near.length ? near.reduce((sum, other) => sum + y.get(other)!, 0) / near.length : y.get(slot)!; });
      apart(wants, here.map(high)).forEach((at, i) => y.set(here[i], at));
    }
  }
  // Names stand on the lines between two layers, so the widest says how far apart they are. Without names they can be nearer.
  const column = order.map((here) => Math.max(...here.map((slot) => slot.real ? box(slot.id).width : 0)));
  // And so does the farthest a line has to climb: too steep, it runs behind those beside the one it goes to.
  const fan = (i: number) => Math.max(0, ...order[i].flatMap((slot) => slot.after.map((to) => Math.abs(y.get(slot)! - y.get(to)!)))) / STEEPEST - MARK.diameter;
  const x = [0];
  for (let i = 1; i < order.length; i++) {
    const names = ties.filter(({ from, to }) => Math.abs(layer.get(from)! - layer.get(to)!) === 1 && Math.max(layer.get(from)!, layer.get(to)!) === i).map(({ name }) => name ? roomFor(name) : UNNAMED);
    x.push(x[i - 1] - Math.max(UNNAMED - MARK.diameter, ...names.map((room) => room - MARK.diameter), fan(i)) - (column[i] + column[i - 1]) / 2);
  }
  const start = ids.map((id) => {
    const i = layer.get(id)!;
    return { x: x[i], y: y.get(order[i].find((slot) => slot.real && slot.id === id)!)! };
  });
  const { pairs, looped } = pairsOf(ids, ties.map((tie) => ({ ...tie, above: false }))), boxes = ids.map(box);
  const at = refine(start, (now) => costOf(now, pairs, looped, aspect, boxes, 12), [{ x: 0, y: 1 }, { x: 0, y: -1 }], (a, b) => start[a].x === start[b].x);
  // That weighs one thing against another, and may let two touch. Here none do.
  for (const place of new Set(start.map((p) => p.x))) {
    const here = ids.map((_, i) => i).filter((i) => start[i].x === place).sort((a, b) => at[a].y - at[b].y);
    apart(here.map((i) => at[i].y), here.map((i) => boxes[i].height + BETWEEN)).forEach((y, k) => { at[here[k]] = { x: place, y }; });
  }
  return new Map(ids.map((id, i) => [id, at[i]]));
}
