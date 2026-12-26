/**
 * Where a name stands on its line (src/canvas/stations.ts): the rule both
 * canvases share.
 */
import { expect, test } from "@playwright/test";
import { bondStation, type StationMemory } from "../src/canvas/stations";

const LINE = { from: "x", to: "y" };
/** One line, looked at in turn: what is pointed at, and what is selected. */
const line = (rest: "from" | "to" | null = null) => {
  const memory: StationMemory = new Map();
  return (hovered: string | null, selected: string | null) => bondStation(LINE, { hovered, selected }, memory, "xy", (id) => ["xy", "xy2"].includes(id) ? LINE : null, rest);
};

test("with a mark selected, the names of its lines stay at it, whatever is pointed at", () => {
  for (const [selected, end] of [["x", "from"], ["y", "to"]] as const) {
    const at = line();
    for (const hovered of [null, "x", "y", "xy", "elsewhere", "y", null]) expect(at(hovered, selected)).toBe(end);
  }
  // Also when the pointer had already brought it to the other one.
  const at = line();
  expect(at("y", null)).toBe("to");
  expect(at("y", "x")).toBe("from");
});

test("with none selected, or one elsewhere, a name comes to the mark pointed at", () => {
  for (const selected of [null, "elsewhere"]) {
    const at = line();
    expect(at("x", selected)).toBe("from");
    expect(at("y", selected)).toBe("to");
    // Nobody looks: it stays where it was.
    expect(at(null, selected)).toBe("to");
  }
});

test("a name does not move because it is pointed at, or because it is selected", () => {
  const untouched = line();
  expect(untouched("xy", null)).toBeNull();
  expect(untouched(null, "xy")).toBeNull();
  expect(untouched("y", "xy")).toBeNull();
  const at = line();
  expect(at("x", null)).toBe("from");
  expect(at("xy", null)).toBe("from");
  // Selecting one of several on a line holds them all.
  for (const hovered of ["y", null, "x", "y"]) expect(at(hovered, "xy2")).toBe("from");
  expect(line("from")(null, null)).toBe("from");
});
