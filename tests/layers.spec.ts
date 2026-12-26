/**
 * What is drawn over what, and where names stand so that they can be read:
 * the two rules of `src/canvas/fieldLayers.ts`, and `src/canvas/clearNames.ts`.
 */
import { expect, test } from "@playwright/test";
import { clearPast, restingPlaces, type Body } from "../src/canvas/clearNames";
import { paintDepths, restackDepths } from "../src/canvas/fieldDepth";
import { orderScene } from "../src/canvas/paintOrder";
import type { Scene } from "../src/canvas/scene";

const round = (x: number, y: number): Body => ({ at: { x, y }, rim: { shape: "round", radius: 45 } });
const box = (x: number, y: number): Body => ({ at: { x, y }, rim: { shape: "box", halfWidth: 60, halfHeight: 40 } });
const name = (id: string, from: string, to: string, half = 20) => ({ id, from, to, half, aside: 0 });

/** a - b and b - c, as strokes with a name each. */
function drawn(dropped: ReadonlyMap<string, number>, selected: string | null, hovered: string | null) {
  const line = (kind: string, id: string, from: string, to: string) => ({ kind, id, from, to, depth: 0 });
  const scene = { marks: ["a", "b", "c"].map((id) => ({ id, depth: 0 })), lines: [line("stroke", "s1", "a", "b"), line("name", "n1", "a", "b"), line("stroke", "s2", "b", "c"), line("name", "n2", "b", "c")] } as unknown as Scene;
  orderScene(scene, dropped, { selected, hovered });
  return new Map([...scene.marks, ...scene.lines].map(({ id, depth }) => [id, depth]));
}
const dropped = (...ids: string[]) => ids.reduce<ReadonlyMap<string, number>>((depth, id) => restackDepths(depth, id), new Map());

test("lines are under their names and names under every mark, whatever is looked at or was put down", () => {
  for (const down of [dropped(), dropped("c"), dropped("a", "b", "c", "a")]) for (const selected of [null, "a", "n2"]) for (const hovered of [null, "b", "n1"]) {
    const at = drawn(down, selected, hovered);
    const [strokes, names, marks] = [["s1", "s2"], ["n1", "n2"], ["a", "b", "c"]].map((ids) => ids.map((id) => at.get(id)!));
    expect(Math.max(...strokes)).toBeLessThan(Math.min(...names));
    expect(Math.max(...names)).toBeLessThan(Math.min(...marks));
  }
});

test("in each layer the selected is in front, then what is pointed at, then what was put down last", () => {
  const at = drawn(dropped("a", "b"), "c", "a");
  expect([..."abc"].sort((one, other) => at.get(other)! - at.get(one)!)).toEqual(["c", "a", "b"]);
  const left = drawn(dropped("a", "b"), null, null);
  expect([..."abc"].sort((one, other) => left.get(other)! - left.get(one)!)).toEqual(["b", "a", "c"]);
});

test("a mark brings its lines and their names forward, and putting marks down does not change that", () => {
  for (const down of [dropped(), dropped("a", "b"), dropped("c", "b", "a")]) {
    for (const [looked, front, back] of [["a", "n1", "n2"], ["c", "n2", "n1"], ["n1", "n1", "n2"], ["n2", "n2", "n1"]] as const) {
      expect(drawn(down, looked, null).get(front)).toBeGreaterThan(drawn(down, looked, null).get(back)!);
      expect(drawn(down, null, looked).get(front)).toBeGreaterThan(drawn(down, null, looked).get(back)!);
    }
    // Selected before pointed at.
    expect(drawn(down, "a", "c").get("n1")).toBeGreaterThan(drawn(down, "a", "c").get("n2")!);
  }
});

test("depths kept from before the layers changed places keep their order", () => {
  const kept = paintDepths(new Map([["x", 1.4], ["y", 1.1], ["z", 1.7]]));
  expect([...kept].sort((a, b) => a[1] - b[1]).map(([id]) => id)).toEqual(["y", "x", "z"]);
});

test("a name stays in the middle when it can be read there, and else takes the nearest place on its line", () => {
  const free = restingPlaces([name("n", "a", "b")], new Map([["a", round(0, 0)], ["b", round(400, 0)]]));
  expect(free.get("n")).toEqual({ share: 0.5, clear: true });
  for (const other of [round(200, 0), box(200, 0)]) {
    const moved = restingPlaces([name("n", "a", "b")], new Map([["a", round(0, 0)], ["b", round(400, 0)], ["c", other]])).get("n")!;
    expect(moved.clear).toBe(true);
    const from = Math.abs((45 + moved.share * 310) - 200), clear = (other.rim.shape === "round" ? 45 : 60) + 20;
    expect(from).toBeGreaterThanOrEqual(clear);
    expect(from).toBeLessThan(clear + 12);
  }
});

test("names keep clear of each other, and one with no clear place is left out", () => {
  const bodies = new Map([["a", round(0, 0)], ["b", round(400, 0)], ["c", round(0, 6)], ["d", round(400, 6)]]);
  const two = restingPlaces([name("n1", "a", "b"), name("n2", "c", "d")], bodies);
  expect([...two.values()].every(({ clear }) => clear)).toBe(true);
  expect(Math.abs(two.get("n1")!.share - two.get("n2")!.share) * 310).toBeGreaterThanOrEqual(40);
  // Marks along the whole of its line.
  const full = new Map([["a", round(0, 0)], ["b", round(400, 0)], ...[110, 200, 290].map((x) => [`m${x}`, round(x, 0)] as const)]);
  expect(restingPlaces([name("n", "a", "b")], full).get("n")!.clear).toBe(false);
});

test("a name that comes to a mark goes on along its line past another mark, and only then", () => {
  const bodies = new Map([["a", round(0, 0)], ["b", round(600, 0)]]), line = { from: "a", to: "b", aside: 0 };
  expect(clearPast(line, "from", 20, 7, bodies)).toBeUndefined();
  bodies.set("c", round(120, 0));
  expect(45 + clearPast(line, "from", 20, 7, bodies)!).toBeGreaterThanOrEqual(120 + 45 + 20);
  expect(clearPast(line, "to", 20, 7, bodies)).toBeUndefined();
});
