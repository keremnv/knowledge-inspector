/** What the catalogue shows first: which of a tree starts open, and which names answer a search. */
import type { Definitions } from "./definitions";
import { SMALL } from "./workingSet";

export const byName = (a: string, b: string) => a.localeCompare(b);

/** The nearest first: the name itself, then names that begin with what was typed, then any that hold it. */
export function matching(names: Iterable<string>, wanted: string): string[] {
  const rank = (name: string) => { const at = name.toLowerCase().indexOf(wanted); return at < 0 ? 3 : at ? 2 : name.length === wanted.length ? 0 : 1; };
  return [...names].filter((name) => rank(name) < 3).sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

/**
 * Which concepts of the tree start open: whole levels from the top, for as long
 * as what they show stays short enough to take in. So one root with everything
 * under it opens, and a level of fifty does not.
 */
export function openAtFirst({ concepts }: Definitions): Set<string> {
  const open = new Set<string>();
  let level = [...concepts.values()].filter((concept) => !concept.broader.length), rows = level.length;
  while (level.length) {
    const parents = level.filter((concept) => concept.narrower.length && !open.has(concept.id));
    rows += parents.reduce((sum, concept) => sum + concept.narrower.length, 0);
    if (rows > SMALL && concepts.size > SMALL) break;
    for (const concept of parents) open.add(concept.id);
    level = parents.flatMap((concept) => concept.narrower.map((id) => concepts.get(id)!));
  }
  return open;
}
