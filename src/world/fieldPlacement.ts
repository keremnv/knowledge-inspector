/**
 * Where an explicitly placed mark lands.
 *
 * Geometry only: a free slot on a deterministic ring round what the mark came
 * from. The captured-source field places verified records through it from its
 * own record field. What a mark *is* never reaches here — positions and the
 * room each one keeps are the whole of the input.
 *
 * There is no settle afterwards. The slot is clear when it is chosen, and
 * marks already standing never move; until 2026-12-08 a collision-only d3
 * settle ran after each placement, and over 716 measured placements it moved
 * nothing, so it was removed with `d3-force` (roadmap item 16).
 */

export type Point = { x: number; y: number };

/** Where new matter lands relative to what it came from. */
export const RING_RADIUS = 190;
export const RING_TIER = 120;
/**
 * The room a disc keeps around itself.
 *
 * Two discs stay at least the sum of theirs apart: 104, inside the ring's own
 * chord, which is 145 at eight slots to a tier.
 */
export const DISC_BODY = 52;

/** Whether a mark of this size could sit here without landing on anything. */
export function slotClear(
  positions: ReadonlyMap<string, Point>,
  radiusOf: (id: string) => number,
  at: Point,
  radius: number,
  ignore?: string,
): boolean {
  for (const [id, existing] of positions) {
    if (id === ignore) continue;
    const apart = Math.hypot(existing.x - at.x, existing.y - at.y);
    if (apart < radius + radiusOf(id)) return false;
  }
  return true;
}

/**
 * Free space around an anchor.
 *
 * Angles are taken in a fixed order and skipped when something already sits
 * near them, so a second expansion of the same referent fans into the gaps the
 * first left rather than landing on top of it. Deterministic: the same
 * expansions in the same order always produce the same picture, which is what
 * makes a canvas something you can return to.
 *
 * The skipping has to happen here rather than be left to a settle, because
 * pushing marks apart cannot get one *out* of somewhere it should not have
 * been put. A disc dropped into a pocket of marks that surround it is pushed
 * equally from every side and stays exactly where it landed — a stable place
 * to be, and the wrong one. Collision opens a gap; it does not find a door.
 * So the slot has to be free before anything is placed in it.
 *
 * The search always finds one: it walks outward tier by tier, and a slot
 * farther from the anchor than every standing mark plus both clearances
 * cannot touch anything.
 */
export function ringSlot(
  positions: ReadonlyMap<string, Point>,
  radiusOf: (id: string) => number,
  anchor: Point,
  taken: number,
  index: number,
): Point {
  let reach = 0;
  for (const [id, existing] of positions) {
    reach = Math.max(reach, Math.hypot(existing.x - anchor.x, existing.y - anchor.y) + radiusOf(id));
  }
  reach += DISC_BODY + 1;
  for (let probe = 0; ; probe += 1) {
    const slot = taken + index + probe;
    const tier = Math.floor(slot / 8);
    const angle = -Math.PI / 2 + ((slot % 8) * Math.PI * 2) / 8 + tier * 0.4;
    const radius = RING_RADIUS + tier * RING_TIER;
    const at = {
      x: Math.round(anchor.x + Math.cos(angle) * radius),
      y: Math.round(anchor.y + Math.sin(angle) * radius),
    };
    if (radius > reach || slotClear(positions, radiusOf, at, DISC_BODY)) return at;
  }
}
