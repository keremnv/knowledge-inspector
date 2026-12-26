import { expect, type Locator, type Page } from "@playwright/test";

export const sourceCanvas = (page: Page) => page.getByRole("region", { name: "Source canvas", exact: true });
export const canvasFindInput = (page: Page) => page.getByRole("combobox", { name: "Find on canvas" });
/**
 * Press a key on a panel control once it is shown. `locator.press` focuses
 * without waiting for visibility, and content a panel swaps in stays
 * `visibility: hidden` for two frames: focus there fails and the key lands on
 * the page instead (the lost-keypress flake, 2026-12). Use it for every key
 * pressed on something in a panel.
 */
export async function pressShown(target: Locator, key: string) {
  await expect(target).toBeVisible();
  await target.press(key);
}
/** Focus a panel control once it is shown: `focus()` on hidden content fails without a word, as `press` does. */
export async function focusShown(target: Locator) {
  await expect(target).toBeVisible();
  await target.focus();
}
export const canvasFindList = (page: Page) => page.getByRole("listbox", { name: "On canvas" });

/** Focus canvas find to open the full canvas list (records and connections). */
export async function openCanvasFind(page: Page) {
  const input = canvasFindInput(page);
  await expect(input).toBeVisible();
  if ((await input.getAttribute("aria-expanded")) !== "true") {
    await input.focus();
    if ((await input.getAttribute("aria-expanded")) !== "true") await input.press("ArrowDown");
  }
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await expect(canvasFindList(page)).toBeVisible();
  return canvasFindList(page);
}

/** Close canvas find if open, without moving away from the workspace. */
export async function closeCanvasFind(page: Page) {
  const input = canvasFindInput(page);
  if (await input.count() && (await input.getAttribute("aria-expanded")) === "true") {
    await input.press("Escape");
    await expect(input).toHaveAttribute("aria-expanded", "false");
  }
}

/**
 * Pick one option from canvas find via keyboard (focus, ArrowDown to it, Enter)
 * so keyboard navigation focus travels into the Reader just as a keyboard user's does.
 */
export async function pickCanvasMark(page: Page, target: (list: Locator) => Locator) {
  const input = canvasFindInput(page);
  const list = await openCanvasFind(page);
  const desired = target(list);
  await expect(desired).toBeVisible();
  const wantedId = await desired.getAttribute("id");
  const options = list.getByRole("option");
  const total = await options.count();
  for (let step = 0; step < total; step++) {
    if ((await input.getAttribute("aria-activedescendant")) === wantedId) break;
    await input.press("ArrowDown");
  }
  await expect(input).toHaveAttribute("aria-activedescendant", wantedId!);
  await input.press("Enter");
}

/** Read placed record `[elementId, label]` pairs from canvas find, then close it. */
export async function readCanvasRecords(page: Page): Promise<[string | null, string][]> {
  const count = Number(await sourceCanvas(page).getAttribute("data-field-records") ?? "0");
  if (!count) return [];
  const list = await openCanvasFind(page);
  const rows = await list.locator("[data-field-record]").evaluateAll((items) =>
    items.map((item) => [item.getAttribute("data-field-record"), item.querySelector(".nodefind__label")?.textContent ?? ""] as [string | null, string]),
  );
  await closeCanvasFind(page);
  return rows;
}

/** Read placed record labels from canvas find, then close it. */
export async function readCanvasRecordLabels(page: Page): Promise<string[]> {
  return (await readCanvasRecords(page)).map(([, label]) => label);
}

/** Read placed record element ids from canvas find, then close it. */
export async function readCanvasRecordIds(page: Page): Promise<string[]> {
  return (await readCanvasRecords(page)).map(([id]) => id ?? "");
}

/** Expect exact count of placed records and optionally drawn connections, without stealing focus. */
export async function expectCanvasCounts(page: Page, records: number, references?: number, timeout?: number) {
  await expect(sourceCanvas(page)).toHaveAttribute("data-field-records", String(records), timeout ? { timeout } : undefined);
  if (references !== undefined) {
    await expect(sourceCanvas(page)).toHaveAttribute("data-field-references", String(references), timeout ? { timeout } : undefined);
  }
}

/** Expect the currently selected mark element id on the canvas. */
export async function expectSelectedMark(page: Page, elementId: string) {
  await expect(sourceCanvas(page)).toHaveAttribute("data-selected-mark", elementId);
}

/** The catalogue and the table are successive subjects in one dock. */
export async function chooseSourceTable(page: Page, name: string, kind = "table") {
  const catalogue = page.locator('#source-tables .source-table-slot > .motion-swap > .motion-swap__is.is-in [data-catalogue]');
  const target = page.getByRole("button", { name: `${name} ${kind}`, exact: true });
  await expect.poll(async () => await catalogue.isVisible() || await target.isVisible()).toBe(true);
  if (await catalogue.isVisible()) await catalogue.click();
  await target.click();
}
export async function preciseSourceLookup(page: Page) {
  const details = page.locator('#source-tables .source-table-slot > .motion-swap > .motion-swap__is.is-in .source-filter-options details');
  if (!await details.getAttribute("open").then((value) => value !== null)) await details.locator('summary').click();
}

/** Wait for the existing dock motion to finish before measuring its geometry. */
export async function settleSourceDocks(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    let last = "", still = 0, frames = 0;
    const tick = () => {
      const current = JSON.stringify([...document.querySelectorAll('.ov__body, .ov__handle')].map((el) => {
        const b = el.getBoundingClientRect(); return [b.left, b.right, b.width];
      }));
      still = current === last ? still + 1 : 0; last = current;
      if (still >= 12) return resolve();
      if (++frames > 600) return reject(new Error('source docks did not settle'));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
}
