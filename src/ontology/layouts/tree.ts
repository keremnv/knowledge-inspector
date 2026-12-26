/**
 * `tree`: every kind over its narrower ones, and only the lines that say so.
 * What is neither broader nor narrower than anything here stands in rows by
 * itself: it has no place in a tree, and nothing should seem to be meant by it.
 *
 * Where each has one broader kind it is a tidy tree, every branch as narrow as
 * it can be without marks of one level meeting (Reingold and Tilford): branches
 * are pushed together until they touch at some level, not until their widest
 * parts do. Where some have several, no tree is true to it, and it is laid out
 * in layers with as few crossings as can be found (`layers.ts`).
 */
import { MARK } from "../../design/sizes";
import { BETWEEN, roomFor } from "../arrange";
import { PLAIN_WORDS } from "../workingSet";
import { only, pack, parts, rows, type Graph, type Laid } from "./graph";
import { layersOfPart, STEEPEST } from "./layers";

export function tree(whole: Graph): Laid {
  const graph = { ...whole, ties: whole.ties.filter((tie) => tie.above && tie.from !== tie.to) };
  const all = parts(graph), rest = all.filter((part) => part.length === 1).flat();
  const laid = all.filter((part) => part.length > 1).map((ids) => {
    const part = only(graph, ids), under = new Map<string, string[]>();
    for (const { from, to } of part.ties) if (!under.get(to)?.includes(from)) under.set(to, [...under.get(to) ?? [], from]);
    const roots = ids.filter((id) => !part.ties.some((tie) => tie.from === id)), lines = [...under.values()].flat().length;
    // One top and one line fewer than there are marks: each has one broader kind.
    return roots.length === 1 && lines === ids.length - 1 ? spaced(branch(roots[0], under, graph.box).at, under) : layersOfPart(part, true);
  });
  if (rest.length) laid.push(rows(rest, graph));
  return pack(laid, graph, MARK.diameter);
}

/** Levels far enough apart that a line to the outermost of many does not run behind the others. */
function spaced(at: Laid, under: ReadonlyMap<string, readonly string[]>): Laid {
  const apart: number[] = [];
  for (const [id, { x, y }] of at) for (const below of under.get(id) ?? []) apart[y] = Math.max(apart[y] ?? roomFor(PLAIN_WORDS["is a kind of"]), Math.abs(at.get(below)!.x - x) / STEEPEST);
  const down = apart.reduce((sum, next) => [...sum, sum.at(-1)! + next], [0]);
  return new Map([...at].map(([id, { x, y }]) => [id, { x, y: down[y] }]));
}

/** For each level under its top, how far it reaches to either side of it. `y` counts levels until all are known. */
type Branch = { at: Laid; left: number[]; right: number[] };

function branch(id: string, under: ReadonlyMap<string, readonly string[]>, box: Graph["box"]): Branch {
  const half = box(id).width / 2, at: Laid = new Map([[id, { x: 0, y: 0 }]]);
  const branches = [...under.get(id) ?? []].sort((a, b) => a.localeCompare(b)).map((one) => branch(one, under, box));
  if (!branches.length) return { at, left: [-half], right: [half] };
  const where = [0], right = [...branches[0].right];
  for (const next of branches.slice(1)) {
    const x = Math.max(...next.left.map((left, level) => level < right.length ? right[level] - left + BETWEEN : -Infinity));
    where.push(x);
    next.right.forEach((reach, level) => { right[level] = Math.max(level < right.length ? right[level] : -Infinity, x + reach); });
  }
  // Over the middle of what is directly under it.
  const middle = (where[0] + where.at(-1)!) / 2, reachLeft: number[] = [-half], reachRight: number[] = [half];
  branches.forEach((one, i) => {
    const x = where[i] - middle;
    for (const [below, p] of one.at) at.set(below, { x: p.x + x, y: p.y + 1 });
    one.left.forEach((left, level) => { reachLeft[level + 1] = Math.min(reachLeft[level + 1] ?? Infinity, left + x); reachRight[level + 1] = Math.max(reachRight[level + 1] ?? -Infinity, one.right[level] + x); });
  });
  return { at, left: reachLeft, right: reachRight };
}
