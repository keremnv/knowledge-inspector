import { expect, test } from "@playwright/test";

/**
 * The panel controls (src/ui/controls.tsx), on their gallery page (/controls).
 * The drawing is checked by eye there; these hold the behaviour.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/controls");
});

test("a button keeps its faint box and has no fill", async ({ page }) => {
  const button = page.locator(".controls-gallery__surface--panel .ui-button", { hasText: "table info" }).first();
  const look = await button.evaluate((element) => {
    const style = getComputedStyle(element);
    return { fill: style.backgroundColor, border: style.borderTopWidth, height: element.getBoundingClientRect().height };
  });
  expect(look).toEqual({ fill: "rgba(0, 0, 0, 0)", border: "1px", height: 26 });
});

test("a menu button opens the menu on its choice, moves by keys, chooses, and gives focus back", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "rows per page: 50 rows" }).first();
  await trigger.click();
  const menu = page.getByRole("menu", { name: "rows per page" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitemradio", { name: "50 rows" })).toBeFocused();
  await expect(menu.getByRole("menuitemradio", { name: "50 rows" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("ArrowUp");
  await expect(menu.getByRole("menuitemradio", { name: "25 rows" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(menu.getByRole("menuitemradio", { name: "1 rows" })).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitemradio", { name: "1 rows" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  const chosen = page.getByRole("button", { name: "rows per page: 1 rows" }).first();
  await expect(chosen).toBeFocused();
  await expect(chosen).toHaveAttribute("aria-expanded", "false");
});

test("Escape closes a menu without choosing; a press elsewhere closes it and keeps that focus", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "name records by: key" }).first();
  await trigger.press("ArrowDown");
  const menu = page.getByRole("menu", { name: "name records by" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(menu).toBeVisible();
  const search = page.getByRole("searchbox", { name: "search span" }).first();
  await search.click();
  await expect(menu).toBeHidden();
  await expect(search).toBeFocused();
});

test("a menu offers sort, filter, naming and hiding as radio, action and checkbox items", async ({ page }) => {
  await page.locator(".controls-gallery__column").first().click();
  const menu = page.getByRole("menu", { name: "record column" });
  await expect(menu.getByRole("menuitemradio")).toHaveText(["✓sort ascending", "sort descending"]);
  await expect(menu.getByRole("menuitemcheckbox", { name: "name records by this" })).toHaveAttribute("aria-checked", "false");
  await menu.getByRole("menuitem", { name: "stop sorting" }).click();
  await page.locator(".controls-gallery__column").first().click();
  await expect(menu.getByRole("menuitem", { name: "stop sorting" })).toHaveCount(0);
});

test("+ filter opens a condition above the chips; pressing it again keeps it; Enter adds a chip; × removes it", async ({ page }) => {
  const panel = page.locator(".controls-gallery__panel");
  const plus = panel.getByRole("button", { name: "+ filter" });
  await plus.click();
  const editor = panel.getByRole("group", { name: "new condition" });
  await expect(editor).toBeVisible();
  await plus.click();
  await expect(editor).toBeVisible();
  // Under the search row, above the chips.
  const [editorTop, chipsTop] = await Promise.all([editor.boundingBox(), panel.getByRole("list", { name: "filter conditions" }).boundingBox()]);
  expect(editorTop!.y).toBeLessThan(chipsTop!.y);
  await editor.getByRole("button", { name: /^column/ }).click();
  await page.getByRole("menuitemradio", { name: "ref" }).click();
  await editor.getByLabel("value").fill("s0");
  await page.keyboard.press("Enter");
  await expect(editor).toBeHidden();
  const chips = panel.getByRole("list", { name: "filter conditions" }).getByRole("listitem");
  await expect(chips).toHaveText(["field is text×", "ref is s0×"]);
  await panel.getByRole("button", { name: "remove ref is s0" }).click();
  await expect(chips).toHaveText(["field is text×"]);
});

test("clicking away from an unfinished condition cancels it and leaves focus where the click went", async ({ page }) => {
  const panel = page.locator(".controls-gallery__panel");
  await panel.getByRole("button", { name: "+ filter" }).click();
  await expect(panel.getByRole("group", { name: "new condition" })).toBeVisible();
  const search = panel.getByRole("searchbox", { name: "search span" });
  await search.click();
  await expect(panel.getByRole("group", { name: "new condition" })).toBeHidden();
  await expect(search).toBeFocused();
});

test("the copy table lists every row, keeps marks in this browser, and copies them as text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/controls#copy");
  await expect(page.getByRole("heading", { name: "copy" })).toBeVisible();
  const rows = page.locator(".copy-line");
  expect(await rows.count()).toBeGreaterThan(100);
  // Kept as the record: a row is never deleted or reused, so ids stay unique.
  const ids = await rows.evaluateAll((items) => items.map((item) => item.getAttribute("data-copy-row")));
  expect(new Set(ids).size).toBe(ids.length);
  await expect(page.locator(".copy-review__top p")).toContainText("Approved as proposed on 2026-11-28");
  await page.locator('[data-copy-row="A1"]').getByRole("button", { name: "approve" }).click();
  await page.locator('[data-copy-row="I2"]').getByRole("button", { name: "change" }).click();
  await page.locator('[data-copy-row="I2"]').getByRole("textbox").fill("keep the word computed");
  await expect(page.locator(".copy-review__count")).toHaveText(/^1 approved · 1 to change · \d+ rows$/);
  await page.reload();
  await expect(page.locator('[data-copy-row="A1"]').getByRole("button", { name: "approve" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "copy marks" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("copy table marks\nA1 approve\nI2 change: keep the word computed");
  // The gallery's two pages switch in place and keep the address.
  await page.getByRole("button", { name: "controls", exact: true }).click();
  await expect(page.getByRole("heading", { name: "controls" })).toBeVisible();
  await expect(rows).toHaveCount(0);
});
