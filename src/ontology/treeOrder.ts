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
 * What to open so that a concept can be seen: the shortest way down to it, or
 * nothing when one of its ways is open already. One with several broader kinds
 * stands in several places, and one of them is enough to find it.
 */
export function wayDown({ concepts }: Definitions, id: string, open: ReadonlySet<string>): string[] {
  const seen = new Set([id]);
  let ways: string[][] = [[]], shortest: string[] | null = null;
  while (ways.length) {
    const next: string[][] = [];
    for (const way of ways) {
      const broader = concepts.get(way[0] ?? id)?.broader ?? [];
      if (!broader.length) {
        if (way.every((above) => open.has(above))) return [];
        shortest ??= way;
      }
      for (const above of broader) if (!seen.has(above) || open.has(above) && !way.includes(above)) { seen.add(above); next.push([above, ...way]); }
    }
    ways = next;
  }
  return shortest ?? [];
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
