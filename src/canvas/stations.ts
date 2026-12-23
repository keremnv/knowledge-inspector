/**
 * Which end of a filament its name stands at.
 *
 * A name appears because a person is looking at one of the two marks it joins,
 * and it stands a fixed distance from *that* mark. That is the whole rule, and
 * it is a question each filament answers about its own two ends. Nothing else
 * on the field has standing to answer it.
 *
 * It used to be answered globally: one anchor for the whole canvas, and every
 * filament asked "is the field's anchor one of my ends?". Most of the time the
 * answer was no — you were pointing at something else entirely — and a filament
 * that answered no had no end to measure from, so it fell to the midpoint of
 * its own stroke. Measured on a 30-mark field, pointing at one referent moved
 * the names on filaments it shares no mark with, out to their midpoints and
 * back again on release. The midpoint was never a resting position; it was the
 * value a filament got for being asked a question about somebody else.
 *
 * So the resolver takes a filament and its two ends, and reads no further.
 */

import type { LineEnd } from "./lineNames";

export type StationSubjects = {
  /** The mark under the pointer, if any. Ungated by press: see `holdsUnderLoad`. */
  hovered: string | null;
  /** The mark a person chose, which outlives the pointer moving away. */
  selected: string | null;
};

/**
 * What each filament last measured from, keyed by the assertion it draws.
 *
 * It exists because the renderer retargets hover from a disc to the plate as
 * the pointer crosses onto a name. Pointing at a name must not restation it.
 *
 * Per filament, not one latch for the field. A single latch went stale the
 * moment the pointer moved to unrelated matter, and then spoke for filaments
 * it had never been about.
 */
export type StationMemory = Map<string, LineEnd>;

/**
 * Whether this is the filament's own name, or a sibling's.
 *
 * Parallel claims share a stroke and a count, so any of them stands for all of
 * them: the group opens as one and it must not restation as several.
 */
function isOwnName(
  id: string,
  bond: { from: string; to: string },
  siblingsOf: (assertionId: string) => { from: string; to: string } | null,
): boolean {
  const at = siblingsOf(id);
  if (!at) return false;
  return (
    (at.from === bond.from && at.to === bond.to) ||
    (at.from === bond.to && at.to === bond.from)
  );
}

/**
 * The end a bond's name stands at. Null: the middle, where a canvas may rest a
 * name nobody has looked at yet.
 *
 * Order is the rule's meaning (owner, 2026-12-23):
 *
 * 1. **The selected mark keeps the names of its own lines.** With X selected,
 *    no name on a line of X's goes toward the other end, whatever is pointed
 *    at, pressed or dragged. Selection is what a person chose and is reading;
 *    the pointer only passes. (It was the other way round until then.)
 * 2. **A selected line keeps its name where it is.**
 * 3. With neither, the name comes to the mark pointed at.
 * 4. **Pointing at a name does not move it,** and one nobody looks at any more
 *    stays where it last was: it must not travel while it fades.
 *
 * `memory` is where a name last stood: written whenever a mark decides, read
 * only where the rule says a name stays.
 */
export function bondStation(
  bond: { from: string; to: string },
  subjects: StationSubjects,
  memory: StationMemory,
  key: string,
  siblingsOf: (assertionId: string) => { from: string; to: string } | null,
  rest: LineEnd | null,
): LineEnd | null {
  const { hovered, selected } = subjects;
  const at = (mark: string | null): LineEnd | null => mark === null ? null : mark === bond.from ? "from" : mark === bond.to ? "to" : null;
  const lineSelected = selected !== null && isOwnName(selected, bond, siblingsOf);
  const end = at(selected) ?? (lineSelected ? null : at(hovered));
  if (end) memory.set(key, end);
  return end ?? memory.get(key) ?? rest;
}
