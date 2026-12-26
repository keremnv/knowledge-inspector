/**
 * `groups`: what is of one kind stands together, and each group is laid out by
 * itself. Which group a mark is in is what the ontology says of it and nothing
 * else: the broadest kinds that set the marks here apart.
 */
import { MARK } from "../../design/sizes";
import { arrange } from "../arrange";
import { only, pack, turned, type Graph, type Laid } from "./graph";

/** `groupOf` names a mark's group; those with one name are together, and those of none last. */
export function groups(graph: Graph, groupOf: (id: string) => string | null): Laid {
  const inside = new Map<string | null, string[]>();
  for (const id of graph.ids) { const group = groupOf(id); inside.set(group, [...inside.get(group) ?? [], id]); }
  const order = [...inside].sort(([a, x], [b, y]) => Number(a === null) - Number(b === null) || y.length - x.length);
  return turned(order.map(([, ids]) => { const part = only(graph, ids); return arrange(ids, part.ties, 1); }), (parts) => pack(parts, graph, MARK.diameter * 1.6), graph, () => true);
}
