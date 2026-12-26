/**
 * Where the names of a drawing stand while nobody looks at them: each on its
 * own line, as near its middle as it can be read. The name moves and never the
 * line or a mark. It keeps clear of marks and of other names; other lines it
 * may cross. Where there is no such place it is left out until someone looks
 * at it, so every name that shows can be read.
 *
 * Worked out for the whole drawing at once and from nothing one looks at, so
 * no name moves because something was pointed at or selected.
 */
import { LINE_NAME } from "../design/sizes";
import type { Point } from "./fieldPlacement";
import { lineNameStation, rimDistance, type LineEnd, type Rim } from "./lineNames";

type Line = { from: string; to: string; aside: number };
export type RestingName = { id: string; from: string; to: string; half: number; aside: number };
export type Body = { at: Point; rim: Rim };
/** `clear` is false when there is no place for it. `share` is then where it shows once someone looks. */
export type RestingPlace = { share: number; clear: boolean };

/** Air to a mark the line does not belong to, and to another name. */
export const AIR = 4;
/** From one place that is tried to the next. */
export const STEP = 4;

export type Box = { x: number; y: number; w: number; h: number };
export const overName = (a: Box, b: Box) => Math.abs(a.x - b.x) < a.w + b.w + AIR && Math.abs(a.y - b.y) < a.h + b.h + AIR / 2;

/** How far a name is into a mark; 0 when it is clear of it. */
export function into(box: Box, { at, rim }: Body, air: number): number {
  const dx = Math.max(0, Math.abs(box.x - at.x) - box.w), dy = Math.max(0, Math.abs(box.y - at.y) - box.h);
  if (rim.shape === "round") return Math.max(0, rim.radius + air - Math.hypot(dx, dy));
  return Math.max(0, Math.min(rim.halfWidth + air - dx, rim.halfHeight + air - dy));
}

/** The boxes a name may have along its line, and how far each is into marks. The two marks it joins may be near it, not under it. */
function along({ from, to, aside }: Line, half: number, tall: number, bodies: ReadonlyMap<string, Body>) {
  const a = bodies.get(from), b = bodies.get(to);
  if (!a || !b || from === to) return null;
  const dx = b.at.x - a.at.x, dy = b.at.y - a.at.y, length = Math.hypot(dx, dy);
  if (length < 1) return null;
  const start = rimDistance(a.rim, dx, dy), drawn = Math.max(0, length - start - rimDistance(b.rim, dx, dy)), ux = dx / length, uy = dy / length;
  const at = (share: number): Box => { const far = start + share * drawn; return { x: a.at.x + ux * far - uy * aside, y: a.at.y + uy * far + ux * aside, w: half, h: tall }; };
  const cost = (share: number) => { const box = at(share); let sum = 0; for (const [id, body] of bodies) sum += into(box, body, id === from || id === to ? 0 : AIR); return sum; };
  return { at, cost, drawn, a, b };
}

/**
 * How far from its mark a name stands that has come to it, when its usual
 * place there is on another mark: the first clear one going out. Undefined
 * when the usual one will do, or no other is better. `tall` is half the height
 * of everything that stands there.
 */
export function clearPast(line: Line, near: LineEnd, half: number, tall: number, bodies: ReadonlyMap<string, Body>): number | undefined {
  const way = along(line, half, tall, bodies);
  if (!way || way.drawn < 1) return undefined;
  const { cost, drawn, a, b } = way, share = lineNameStation(a.at, b.at, near, { x: 0, y: 0 }, { half, fromRim: a.rim, toRim: b.rim }).share;
  const usual = (near === "from" ? share : 1 - share) * drawn, price = (past: number) => cost(near === "from" ? past / drawn : 1 - past / drawn);
  if (price(usual) === 0) return undefined;
  for (let past = usual + STEP; past < drawn; past += STEP) if (price(past) === 0) return past;
  return undefined;
}

export function restingPlaces(names: readonly RestingName[], bodies: ReadonlyMap<string, Body>): Map<string, RestingPlace> {
  const out = new Map<string, RestingPlace>(), taken: Box[] = [];
  const tried = [...names].sort((a, b) => a.id < b.id ? -1 : 1).flatMap((name) => {
    const way = along(name, name.half, LINE_NAME.height / 2, bodies);
    return way ? [{ id: name.id, ...way, middle: way.cost(0.5) }] : [];
  });
  const put = (id: string, box: Box, share: number) => { taken.push(box); out.set(id, { share, clear: true }); };
  // Those that can stay in the middle do, so as few as possible move.
  const rest = tried.filter(({ id, at, middle }) => { const box = at(0.5); if (middle > 0 || taken.some((other) => overName(box, other))) return true; put(id, box, 0.5); return false; });
  for (const { id, at, cost, drawn, middle } of rest) {
    let free: number | null = null, best = { share: 0.5, cost: middle }, placed = false;
    for (let off = 0; off <= drawn / 2 && !placed; off += STEP) for (const share of off ? [0.5 - off / drawn, 0.5 + off / drawn] : [0.5]) {
      const price = cost(share);
      if (price < best.cost) best = { share, cost: price };
      if (price > 0) continue;
      free ??= share;
      const box = at(share);
      if (taken.some((other) => overName(box, other))) continue;
      put(id, box, share); placed = true;
      break;
    }
    if (!placed) out.set(id, { share: free ?? best.share, clear: false });
  }
  return out;
}
