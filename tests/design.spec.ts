import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { designVariables } from "../src/design/css";
import { GREYS } from "../src/design/greys";
import { ROOMS } from "../src/design/roles";

const sheet = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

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

test("every design name a stylesheet reads is one the design writes", () => {
  const written = new Set(Object.keys(designVariables("light")));
  const listed = [...sheet("styles/index.css").matchAll(/@import "([^"]+)";/g)].map((match) => match[1].startsWith("../") ? match[1].slice(3) : `styles/${match[1].slice(2)}`);
  for (const path of listed) {
    for (const [, name] of sheet(path).matchAll(/var\((--(?:canvas|panel|ink|rule|motion|type|lead|weight|font|tint|fade|layer|control-height)[\w-]*)/g)) {
      expect(written.has(name), `${path} reads ${name}`).toBe(true);
    }
  }
});
