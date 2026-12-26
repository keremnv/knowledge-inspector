/**
 * `tables`: types at the left, the tables they come from at the right, and only
 * the lines between the two. What comes from one table stands together. A type
 * with nothing across from it comes from no table, and a table with nothing
 * across from it gives nothing: the gaps are half the point.
 */
import { MARK } from "../../design/sizes";
import { BETWEEN, roomFor } from "../arrange";
import { PLAIN_WORDS } from "../workingSet";
import { only, parts, type Graph, type Laid } from "./graph";

export function tables(graph: Graph, isTable: (id: string) => boolean): Laid {
  const { ids, box, aspect } = graph, across = { ...graph, ties: graph.ties.filter(({ from, to }) => isTable(from) !== isTable(to)) };
  const groups = parts(across).map((part) => {
    const { ties } = only(across, part), left = part.filter((id) => !isTable(id)), right = part.filter(isTable);
    const middle = (id: string, others: readonly string[]) => { const at = ties.flatMap(({ from, to }) => from === id ? [others.indexOf(to)] : to === id ? [others.indexOf(from)] : []); return at.reduce((sum, i) => sum + i, 0) / (at.length || 1); };
    // Each side in the order of the other, until neither changes.
    for (let turn = 0; turn < 6; turn++) { right.sort((a, b) => middle(a, left) - middle(b, left)); left.sort((a, b) => middle(a, right) - middle(b, right)); }
    return { left, right };
  });
  // Joined ones first, the largest at the top; then types with no table, then tables with no type.
  const order = ({ left, right }: { left: string[]; right: string[] }) => left.length && right.length ? 0 : left.length ? 1 : 2;
  groups.sort((a, b) => order(a) - order(b));
  const tall = (side: readonly string[]) => side.reduce((sum, id) => sum + box(id).height + BETWEEN, 0);
  const heights = groups.map(({ left, right }) => Math.max(tall(left), tall(right)));
  const widest = (table: boolean) => Math.max(0, ...ids.filter((id) => isTable(id) === table).map((id) => box(id).width));
  const apart = roomFor(PLAIN_WORDS.mapping) + (widest(true) - MARK.diameter) / 2, width = apart + (widest(false) + widest(true)) / 2 + MARK.diameter;
  // Filled as a page of a newspaper is, with as many columns as let it be drawn largest.
  const fill = (limit: number) => { let column = 0, y = 0; return heights.map((height) => { if (y && y + height > limit) { column++; y = 0; } y += height; return { column, y: y - height, bottom: y }; }); };
  const total = heights.reduce((sum, height) => sum + height, 0), least = Math.max(0, ...heights);
  const reach = (filled: ReturnType<typeof fill>) => Math.max((filled.at(-1)!.column + 1) * width / aspect, ...filled.map(({ bottom }) => bottom));
  const limits = Array.from({ length: Math.min(8, groups.length) }, (_, i) => [1, 1.1, 1.2, 1.35, 1.5].map((slack) => Math.max(least, total / (i + 1) * slack))).flat();
  const best = limits.map(fill).reduce((a, b) => reach(b) < reach(a) - 1 ? b : a);
  const at: Laid = new Map();
  groups.forEach(({ left, right }, i) => {
    const stack = (side: readonly string[], x: number) => {
      let y = best[i].y + (heights[i] - tall(side)) / 2;
      for (const id of side) { const room = box(id).height + BETWEEN; at.set(id, { x: best[i].column * width + x, y: y + room / 2 }); y += room; }
    };
    stack(left, 0); stack(right, apart);
  });
  return at;
}
