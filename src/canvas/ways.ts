/**
 * The ways marks take when a person has them laid out again. Each goes from
 * where it stands to where it will, all at once, and none runs over another on
 * the way: where two straight ways would meet, both bend a little, early, and
 * straighten again. Geometry only; `g6/glide.ts` moves them.
 */
import { MARK_ROOM } from "../design/sizes";
import type { Point } from "./fieldPlacement";

export type Way = { id: string; from: Point; to: Point };

const STEPS = 28, PASSES = 120;
/** Between two middles on the way: marks may come close, and not over each other. */
const APART = MARK_ROOM * 2;

/** Where each mark is, given how much of the way is behind it, 0 to 1. */
export function planWays(ways: readonly Way[]): (share: number) => Map<string, Point> {
  const straight = (way: Way, share: number): Point => ({ x: way.from.x + (way.to.x - way.from.x) * share, y: way.from.y + (way.to.y - way.from.y) * share });
  const bend = ways.map(() => Array.from({ length: STEPS + 1 }, () => ({ x: 0, y: 0 })));
  for (let pass = 0; pass < PASSES; pass++) {
    let met = false;
    for (let step = 1; step < STEPS; step++) for (let a = 0; a < ways.length; a++) for (let b = a + 1; b < ways.length; b++) {
      const p = straight(ways[a], step / STEPS), q = straight(ways[b], step / STEPS);
      const dx = q.x + bend[b][step].x - p.x - bend[a][step].x, dy = q.y + bend[b][step].y - p.y - bend[a][step].y, d = Math.hypot(dx, dy);
      if (d >= APART) continue;
      met = true;
      // Head on, there is no side to give way to: each keeps to its right.
      const along = { x: ways[a].to.x - ways[a].from.x, y: ways[a].to.y - ways[a].from.y }, length = Math.hypot(along.x, along.y) || 1;
      const [ux, uy] = d > 1 ? [dx / d, dy / d] : [-along.y / length, along.x / length];
      // A mark that stays where it is does not step aside: only the one that moves does.
      const move = (way: Way) => Math.hypot(way.to.x - way.from.x, way.to.y - way.from.y) > 1 ? 1 : 0, [ma, mb] = [move(ways[a]), move(ways[b])];
      const give = (APART - d) * 0.8 / Math.max(1, ma + mb);
      bend[a][step].x -= ux * give * ma; bend[a][step].y -= uy * give * ma;
      bend[b][step].x += ux * give * mb; bend[b][step].y += uy * give * mb;
    }
    if (!met) break;
    // Smooth, so that giving way is one curve and not a jolt. Both ends are fixed.
    for (const line of bend) for (let step = 1; step < STEPS; step++) {
      line[step] = { x: (line[step - 1].x + 2 * line[step].x + line[step + 1].x) / 4, y: (line[step - 1].y + 2 * line[step].y + line[step + 1].y) / 4 };
    }
  }
  return (share) => new Map(ways.map((way, i) => {
    const at = straight(way, share), place = Math.max(0, Math.min(1, share)) * STEPS, step = Math.min(STEPS - 1, Math.floor(place)), rest = place - step;
    const [one, two] = [bend[i][step], bend[i][step + 1]];
    return [way.id, { x: at.x + one.x + (two.x - one.x) * rest, y: at.y + one.y + (two.y - one.y) * rest }];
  }));
}
