/**
 * Marks laid out again go to their places at once (src/canvas/ways.ts), and an
 * arrangement is turned to stay near the one it replaces.
 */
import { expect, test } from "@playwright/test";
import { planWays, type Way } from "../src/canvas/ways";
import { MARK, MARK_ROOM } from "../src/design/sizes";

const closest = (ways: Way[]) => {
  const at = planWays(ways);
  let least = Infinity;
  for (let i = 0; i <= 200; i++) { const now = [...at(i / 200).values()]; now.forEach((a, k) => now.slice(k + 1).forEach((b) => { least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y)); })); }
  return least;
};
const way = (id: string, a: [number, number], b: [number, number]): Way => ({ id, from: { x: a[0], y: a[1] }, to: { x: b[0], y: b[1] } });

test("each starts where it stood and ends exactly where it belongs", () => {
  const ways = [way("a", [0, 0], [500, 0]), way("b", [500, 0], [0, 0]), way("c", [250, 300], [250, -300])], at = planWays(ways);
  for (const { id, from, to } of ways) { expect(at(0).get(id)).toEqual(from); expect(at(1).get(id)).toEqual(to); }
});

test("two that change places go round each other, and one in the way is gone round while it stays", () => {
  expect(closest([way("a", [0, 0], [500, 0]), way("b", [500, 0], [0, 0])])).toBeGreaterThan(MARK.diameter);
  const stays = [way("a", [0, 0], [600, 0]), way("still", [300, 10], [300, 10])], at = planWays(stays);
  expect(closest(stays)).toBeGreaterThan(MARK.diameter);
  for (const share of [0.2, 0.5, 0.8]) expect(at(share).get("still")).toEqual({ x: 300, y: 10 });
});

test("a crowd shuffled into other places keeps apart, without a jolt", () => {
  const places = Array.from({ length: 16 }, (_, i): [number, number] => [(i % 4) * MARK_ROOM * 3.2, Math.floor(i / 4) * MARK_ROOM * 3.2]);
  const ways = places.map((from, i) => way(String(i), from, places[(i * 7 + 3) % 16])), at = planWays(ways);
  expect(closest(ways)).toBeGreaterThan(MARK.diameter * 0.75);
  // No frame turns a mark more than its own speed: neighbours in time are near each other.
  for (const { id, from, to } of ways) {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    for (let i = 1; i <= 60; i++) { const a = at((i - 1) / 60).get(id)!, b = at(i / 60).get(id)!; expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(length / 60 + MARK_ROOM / 3); }
  }
});
