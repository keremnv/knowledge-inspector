import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { designVariables } from "../src/design/css";
import { GREYS } from "../src/design/greys";
import { SHINE, shineAt } from "../src/design/light";
import { ROOMS } from "../src/design/roles";
import { FACE, LINE_NAME, MARK } from "../src/design/sizes";
import { TYPE_SCALE } from "../src/design/type";

const sheet = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

test("light comes back from a disc in two wedges, one towards the lamp and one away from it", () => {
  for (const middle of [SHINE.lamp, SHINE.lamp + 180]) {
    expect(shineAt(middle)).toBeCloseTo(1, 9);
    for (const side of [-1, 1]) {
      expect(shineAt(middle + side * SHINE.spread)).toBeCloseTo(0.5, 9);
      expect(shineAt(middle + side * 90)).toBeCloseTo(0, 9);
    }
  }
});

test("the colours painted before any script runs are the light room's", () => {
  const light = designVariables("light"), base = sheet("styles/base.css");
  const typed = Object.fromEntries([...base.matchAll(/@property (--[\w-]+) \{[^}]*initial-value: ([^;]+);/g)].map((match) => [match[1], match[2]]));
  expect(Object.keys(typed).sort()).toEqual(["--canvas", "--ink", "--ink-muted", "--panel", "--rule"]);
  for (const [name, value] of Object.entries(typed)) expect(value, name).toBe(light[name as `--${string}`]);
});

test("every room paints with greys from the scales, and says every role", () => {
  const greys = new Set<string>(["#000000", ...Object.values(GREYS).flatMap((scale) => Object.values(scale))]);
  for (const [room, roles] of Object.entries(ROOMS)) {
    expect(Object.keys(roles).sort(), room).toEqual(Object.keys(ROOMS.light).sort());
    for (const [role, colour] of Object.entries(roles)) expect(greys.has(colour), `${room} ${role} ${colour}`).toBe(true);
  }
});

/** WCAG 2 relative luminance and contrast. */
const luminance = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
  .map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
/** One colour laid over another at a strength: what is really painted. */
const over = (top: string, under: string, strength: number) => `#${[1, 3, 5].map((at) => Math.round(parseInt(top.slice(at, at + 2), 16) * strength
  + parseInt(under.slice(at, at + 2), 16) * (1 - strength)).toString(16).padStart(2, "0")).join("")}`;
const contrast = (a: string, b: string) => { const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (light + 0.05) / (dark + 0.05); };

test("words can be read in every room: 4.5:1 on the field and on a panel", () => {
  for (const [room, { field, panel, ink, muted, mark, onMark }] of Object.entries(ROOMS)) {
    // Bars at rest are drawn at --chrome-ink, and a mark rests below full strength.
    const body = over(mark, field, MARK.strength), resting = Number(sheet("panels/overlayChrome.css").match(/--chrome-ink: ([\d.]+)/)![1]);
    for (const [what, words, under] of [["ink on field", ink, field], ["ink on panel", ink, panel], ["muted on field", muted, field],
      ["muted on panel", muted, panel], ["a line's name", mark, field], ["a mark's name", over(onMark, body, MARK.name.strength), body],
      ["a selected mark's name", over(mark, field, MARK.name.strength), field], ["a bar at rest", over(muted, field, resting), field]]) {
      expect(contrast(words, under), `${room}: ${what}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("no text is smaller than 9 px, on the canvas or in a panel, but for mono on the canvas, at 8", () => {
  expect(Math.min(...Object.values(TYPE_SCALE), MARK.name.size, LINE_NAME.size)).toBe(9);
  expect([FACE.size, MARK.note.size]).toEqual([8, 8]);
});

test("every design name a stylesheet reads is one the design writes", () => {
  const written = new Set(Object.keys(designVariables("light")));
  const listed = [...sheet("styles/index.css").matchAll(/@import "([^"]+)";/g)].map((match) => match[1].startsWith("../") ? match[1].slice(3) : `styles/${match[1].slice(2)}`);
  for (const path of listed) {
    for (const [, name] of sheet(path).matchAll(/var\((--(?:canvas|panel|ink|rule|motion|type|lead|weight|font|tint|fade|layer|space|control-height|find-width)[\w-]*)/g)) {
      expect(written.has(name), `${path} reads ${name}`).toBe(true);
    }
  }
});
