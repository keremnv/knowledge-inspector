/** The menus of the bar: the seven rules in docs/CANVAS_BEHAVIOUR.md, "Menus". */
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MENU_WAIT } from "../src/ui/oneMenu";
import { serveSource } from "./source-serve";

let at: string;
test.beforeEach(() => { at = mkdtempSync(join(tmpdir(), "ki-menus-")); execFileSync("python3", ["-c", "import sqlite3,sys;sqlite3.connect(sys.argv[1]).execute('VACUUM')", join(at, "empty.sqlite")]); });
test.afterEach(() => rmSync(at, { recursive: true }));

async function open(page: Page, use: () => Promise<void>, files = "examples/chinook/ossie") {
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  await serveSource(join(at, "empty.sqlite"), async ({ origin }) => {
    await page.goto(`${origin}/definitions`);
    await expect(word(page, "arrange")).toBeVisible();
    await use();
  }, { files: [files] });
  expect(errors).toEqual([]);
}
/** Files in which nothing is a kind of anything, so `tree` cannot be used. */
const NO_KINDS = "examples/ossie/flights";
const word = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const ways = (page: Page) => page.getByRole("group", { name: "Ways to arrange" }), show = (page: Page) => page.getByRole("group", { name: "Show" });
const list = (page: Page) => page.getByRole("listbox", { name: "On canvas" });
const reader = (page: Page) => page.locator("[data-overlay=source-reader]");
const away = (page: Page) => page.mouse.move(720, 80);

test("one menu at a time, find's list among them", async ({ page }) => {
  await open(page, async () => {
    await word(page, "show").click();
    await expect(show(page)).toBeVisible();
    // Pressed or not, it gives way to the next.
    await word(page, "arrange").hover();
    await expect(ways(page)).toBeVisible();
    await expect(show(page)).toBeHidden();
    await page.getByLabel("Find on canvas").click();
    await expect(list(page)).toBeVisible();
    await expect(ways(page)).toBeHidden();
    await word(page, "arrange").hover();
    await expect(ways(page)).toBeVisible();
    await expect(list(page)).toBeHidden();
  });
});

test("a press on the word opens and closes; only a choice in the menu acts", async ({ page }) => {
  await open(page, async () => {
    const places = () => page.evaluate(() => { const graph = (window as unknown as { __definitionsGraph: { getNodeData: () => { id: string }[]; getElementPosition: (id: string) => number[] } }).__definitionsGraph; return graph.getNodeData().map(({ id }) => [id, ...graph.getElementPosition(id).slice(0, 2)]); });
    const before = await places();
    await word(page, "arrange").click();
    await expect(ways(page)).toBeVisible();
    // It stays when the pointer goes, until it is pressed again.
    await away(page);
    await page.waitForTimeout(MENU_WAIT.close + 200);
    await expect(ways(page)).toBeVisible();
    await word(page, "arrange").click();
    await expect(ways(page)).toBeHidden();
    // Not again under the pointer that has just closed it.
    await page.waitForTimeout(MENU_WAIT.open + 150);
    await expect(ways(page)).toBeHidden();
    expect(await places()).toEqual(before);
    await word(page, "arrange").click();
    await ways(page).getByRole("button", { name: "layers" }).click();
    await expect.poll(places).not.toEqual(before);
    // One can go on choosing.
    await expect(ways(page)).toBeVisible();
    await page.mouse.click(720, 80);
    await expect(ways(page)).toBeHidden();
  });
});

test("the pointer resting on a word opens it, one crossing it does not, and the next word follows at once", async ({ page }) => {
  await open(page, async () => {
    const { x, y } = (await word(page, "arrange").boundingBox())!;
    /** When each menu first opened, from the moment the pointer reached its word. */
    await page.evaluate(() => {
      const seen: Record<string, number> = (window as unknown as { opened: Record<string, number> }).opened = {};
      for (const button of document.querySelectorAll<HTMLElement>(".world-filter__summary")) {
        const name = button.textContent!; let since = 0;
        button.addEventListener("pointerenter", () => { since = performance.now(); });
        new MutationObserver(() => { if (button.getAttribute("aria-expanded") === "true") seen[name] ??= performance.now() - since; }).observe(button, { attributes: true });
      }
    });
    const opened = () => page.evaluate(() => (window as unknown as { opened: Record<string, number> }).opened);
    await page.mouse.move(x + 10, y + 8);
    await page.mouse.move(x + 10, y - 200);
    await page.waitForTimeout(MENU_WAIT.open + 150);
    expect(await opened()).toEqual({});
    await word(page, "arrange").hover();
    await expect(ways(page)).toBeVisible();
    await word(page, "show").hover();
    await expect(show(page)).toBeVisible();
    const { arrange, show: next } = await opened();
    expect(arrange).toBeGreaterThanOrEqual(MENU_WAIT.open - 5);
    expect(next).toBeLessThan(MENU_WAIT.open / 2);
    await away(page);
    await expect(show(page)).toBeHidden();
  });
});

test("Escape closes the menu, then the panels, and the focus goes back to the word", async ({ page }) => {
  await open(page, async () => {
    await page.locator('#source-tables [data-definition="Track"]').first().click();
    await expect(reader(page)).toHaveClass(/is-open/);
    await word(page, "show").click();
    await show(page).getByRole("button", { name: "names" }).click();
    await page.keyboard.press("Escape");
    await expect(show(page)).toBeHidden();
    await expect(word(page, "show")).toBeFocused();
    await expect(reader(page)).toHaveClass(/is-open/);
    await page.keyboard.press("Escape");
    await expect(reader(page)).not.toHaveClass(/is-open/);
  });
});

test("a menu comes and goes as one thing, its box with its words; one for the next is on hold", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, async () => {
    const menu = (name: string) => page.locator(".world-filter", { has: word(page, name) }).locator(".world-filter__menu");
    const look = (name: string) => menu(name).evaluate((node) => {
      const { opacity, transitionDuration } = getComputedStyle(node), box = getComputedStyle(node.querySelector(".instrument__group")!).backgroundColor;
      return { opacity: Number(opacity), time: transitionDuration.split(", ")[0], box };
    });
    // Its box is whole before it is seen at all, so it cannot come after the words.
    const { opacity, box } = await look("arrange");
    expect(opacity).toBe(0);
    expect(box).not.toMatch(/ \/ |rgba/);
    await word(page, "arrange").hover();
    await expect.poll(async () => (await look("arrange")).opacity).toBe(1);
    expect(await look("arrange")).toEqual({ opacity: 1, time: "0.21s", box });
    await word(page, "show").hover();
    await expect.poll(async () => (await look("show")).opacity).toBe(1);
    expect([(await look("arrange")).time, (await look("show")).time]).toEqual(["0.068s", "0.068s"]);
    await away(page);
    await expect.poll(async () => (await look("show")).opacity).toBe(0);
    expect((await look("show")).time).toBe("0.142s");
  });
});

test("the keyboard reaches all of it", async ({ page }) => {
  await open(page, async () => {
    await page.getByLabel("Find on canvas").focus();
    await expect(list(page)).toHaveClass(/is-in/);
    await page.keyboard.press("Tab");
    await expect(list(page)).toBeHidden();
    await expect(word(page, "arrange")).toBeFocused();
    // Passing over a word opens nothing.
    await expect(ways(page)).toBeHidden();
    await page.keyboard.press("ArrowUp");
    await expect(ways(page).getByRole("button", { name: "near" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(ways(page).getByRole("button", { name: "tree" })).toBeFocused();
    await expect(page.locator("#arrange-says")).toHaveText("every kind over its narrower ones");
    await page.keyboard.press("End");
    await expect(ways(page).getByRole("button", { name: "tables" })).toBeFocused();
    // Out of its end, on to the next word.
    await page.keyboard.press("Tab");
    await expect(word(page, "show")).toBeFocused();
    await expect(ways(page)).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(show(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(show(page).getByRole("button").first()).toBeFocused();
  });
});

test("on, off and unavailable each look different, and the same in every menu", async ({ page }) => {
  await open(page, async () => {
    const look = (key: ReturnType<typeof word>) => key.evaluate((node) => { const { color, boxShadow } = getComputedStyle(node), { opacity } = getComputedStyle(node.querySelector(".world-show__name")!); return { color, line: boxShadow !== "none", opacity: Number(opacity) }; });
    await word(page, "arrange").click();
    await away(page);
    const [current, other, refused] = [await look(ways(page).getByRole("button", { name: "near" })), await look(ways(page).getByRole("button", { name: "layers" })), await look(ways(page).getByRole("button", { name: "tree" }))];
    expect(current.line && !other.line && !refused.line).toBe(true);
    expect(other.color).not.toBe(current.color);
    expect(other.opacity).toBe(1);
    expect(refused.opacity).toBeLessThan(0.7);
    await word(page, "show").click();
    await away(page);
    expect(await look(show(page).getByRole("button", { name: "names" }))).toEqual(current);
    expect(await look(show(page).getByRole("button", { name: "neighbour glow" }))).toEqual(other);
  }, NO_KINDS);
});

test.describe("by touch", () => {
  test.use({ hasTouch: true });
  test("a tap opens each menu and closes it, and what cannot be used says why", async ({ page }) => {
    await open(page, async () => {
      await word(page, "arrange").tap();
      await expect(ways(page)).toBeVisible();
      await ways(page).getByRole("button", { name: "tree" }).tap({ force: true });
      await expect(page.locator("#arrange-says")).toHaveText("tree: nothing here is a kind of anything");
      await word(page, "show").tap();
      await expect(show(page)).toBeVisible();
      await expect(ways(page)).toBeHidden();
      await word(page, "show").tap();
      await expect(show(page)).toBeHidden();
      await word(page, "show").tap();
      await expect(show(page)).toBeVisible();
    }, NO_KINDS);
  });
});
