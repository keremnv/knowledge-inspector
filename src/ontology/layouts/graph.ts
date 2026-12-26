/** What every arrangement works on, and how separate parts of one are put together. */
import type { Point } from "../../canvas/fieldPlacement";
import { MARK } from "../../design/sizes";
import { BETWEEN, costOf, pairsOf, type Box, type Tie } from "../arrange";

export type Graph = {
  ids: readonly string[];
  /** Between marks in `ids` only. */
  ties: readonly Tie[];
  box: (id: string) => Box;
  /** Width over height of the canvas it has to fit. */
  aspect: number;
};
export type Laid = Map<string, Point>;

/** Its part with these marks alone. */
export function only(graph: Graph, ids: readonly string[]): Graph {
  const here = new Set(ids);
  return { ...graph, ids, ties: graph.ties.filter(({ from, to }) => here.has(from) && here.has(to)) };
}

/** What hangs together, the largest first; those tied to nothing are each alone. */
export function parts(graph: Graph): string[][] {
  const near = new Map(graph.ids.map((id) => [id, [] as string[]]));
  for (const { from, to } of graph.ties) if (from !== to) { near.get(from)!.push(to); near.get(to)!.push(from); }
  const seen = new Set<string>(), found: string[][] = [];
  for (const id of graph.ids) {
    if (seen.has(id)) continue;
    const part = [id]; seen.add(id);
    for (let i = 0; i < part.length; i++) for (const next of near.get(part[i])!) if (!seen.has(next)) { seen.add(next); part.push(next); }
    found.push(part);
  }
  return found.sort((a, b) => b.length - a.length);
}

type Edges = { left: number; right: number; top: number; bottom: number };
export function edgesOf(laid: Laid, box: Graph["box"]): Edges {
  const all = [...laid].map(([id, { x, y }]) => { const { width, height } = box(id); return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 }; });
  return { left: Math.min(...all.map((e) => e.left)), right: Math.max(...all.map((e) => e.right)), top: Math.min(...all.map((e) => e.top)), bottom: Math.max(...all.map((e) => e.bottom)) };
}

/** The smaller, the larger it can be drawn on this canvas. */
const reach = (width: number, height: number, aspect: number) => Math.max(width / aspect, height);

/**
 * Parts side by side, in rows, as large as the canvas lets them be drawn. In
 * the order given: what comes first is at the top left. `align`: whether a row
 * is set in the middle, or each part stands where its column does.
 */
export function pack(laid: readonly Laid[], { box, aspect }: Pick<Graph, "box" | "aspect">, gap: number = MARK.diameter, align: "middle" | "columns" = "middle"): Laid {
  const blocks = laid.filter((one) => one.size).map((one) => ({ one, ...edgesOf(one, box) }));
  if (!blocks.length) return new Map();
  const wide = (block: Edges) => block.right - block.left, high = (block: Edges) => block.bottom - block.top;
  const rowsWithin = (limit: number) => {
    const rows: (typeof blocks)[] = [[]];
    let used = 0;
    for (const block of blocks) {
      if (rows.at(-1)!.length && used + gap + wide(block) > limit) { rows.push([]); used = 0; }
      used += (rows.at(-1)!.length ? gap : 0) + wide(block);
      rows.at(-1)!.push(block);
    }
    const width = Math.max(...rows.map((row) => row.reduce((sum, block) => sum + wide(block), gap * (row.length - 1))));
    const height = rows.reduce((sum, row) => sum + Math.max(...row.map(high)), gap * (rows.length - 1));
    return { rows, width, height };
  };
  let limit = 0;
  const limits = blocks.map((block) => limit += wide(block) + gap);
  const best = [Math.max(...blocks.map(wide)), ...limits].map(rowsWithin).reduce((a, b) => reach(b.width, b.height, aspect) < reach(a.width, a.height, aspect) - 1 ? b : a);
  const at: Laid = new Map();
  let y = 0;
  for (const row of best.rows) {
    const width = row.reduce((sum, block) => sum + wide(block), gap * (row.length - 1)), height = Math.max(...row.map(high));
    let x = align === "middle" ? (best.width - width) / 2 : 0;
    for (const block of row) {
      const down = align === "middle" ? (height - high(block)) / 2 : 0;
      for (const [id, p] of block.one) at.set(id, { x: x + p.x - block.left, y: y + down + p.y - block.top });
      x += wide(block) + gap;
    }
    y += height + gap;
  }
  return at;
}

/** Marks tied to nothing, in even rows. */
export function rows(ids: readonly string[], { box, aspect }: Pick<Graph, "box" | "aspect">, most = Infinity): Laid {
  const width = Math.max(...ids.map((id) => box(id).width)) + BETWEEN, height = Math.max(...ids.map((id) => box(id).height)) + BETWEEN;
  const across = Math.max(1, Math.min(most, Math.round(Math.sqrt(ids.length * aspect * height / width))));
  return new Map(ids.map((id, i) => [id, { x: (i % across) * width, y: Math.floor(i / across) * height }]));
}

/** Around its own middle, on whole pixels. */
export function centred(laid: Laid, box: Graph["box"]): Laid {
  if (!laid.size) return laid;
  const { left, right, top, bottom } = edgesOf(laid, box);
  return new Map([...laid].map(([id, { x, y }]) => [id, { x: Math.round(x - (left + right) / 2), y: Math.round(y - (top + bottom) / 2) }]));
}

/**
 * Where each in a line would like to be, moved as little as keeps them in order
 * and clear of each other (pool adjacent violators: those that would meet share
 * the middle of what they want). `sizes` is the room each one takes.
 */
export function apart(wants: readonly number[], sizes: readonly number[]): number[] {
  const offset: number[] = [], pools: { sum: number; size: number }[] = [];
  const at = (pool: { sum: number; size: number }) => pool.sum / pool.size;
  wants.forEach((want, i) => {
    offset.push(i ? offset[i - 1] + (sizes[i - 1] + sizes[i]) / 2 : 0);
    pools.push({ sum: want - offset[i], size: 1 });
    while (pools.length > 1 && at(pools.at(-2)!) > at(pools.at(-1)!)) { const { sum, size } = pools.pop()!; pools.at(-1)!.sum += sum; pools.at(-1)!.size += size; }
  });
  return pools.flatMap((pool) => Array.from({ length: pool.size }, () => at(pool))).map((start, i) => start + offset[i]);
}

/**
 * Parts laid out by themselves, put together with each turned whichever way
 * suits the lines between them: over from left to right, and, where `freely`
 * says nothing in it means above, from top to bottom.
 */
export function turned(laid: readonly Laid[], together: (laid: readonly Laid[]) => Laid, graph: Graph, freely: (part: number) => boolean): Laid {
  const { pairs, looped } = pairsOf(graph.ids, graph.ties.map((tie) => ({ ...tie, above: false }))), boxes = graph.ids.map(graph.box);
  const judge = (parts: readonly Laid[]) => { const at = together(parts); return { at, cost: costOf(graph.ids.map((id) => at.get(id)!), pairs, looped, graph.aspect, boxes) }; };
  const flip = (part: Laid, x: number, y: number): Laid => new Map([...part].map(([id, at]) => [id, { x: at.x * x, y: at.y * y }]));
  let parts = [...laid], best = judge(parts);
  // Twice through: how one is turned changes what suits the one before.
  for (let turn = 0; turn < 2 && laid.length > 1 && graph.ids.length < 80; turn++) for (const i of parts.keys()) for (const [x, y] of freely(i) ? [[-1, 1], [1, -1], [-1, -1]] : [[-1, 1]]) {
    const next = parts.map((part, k) => k === i ? flip(part, x, y) : part), judged = judge(next);
    if (judged.cost < best.cost - 1e-6) { parts = next; best = judged; }
  }
  return best.at;
}
