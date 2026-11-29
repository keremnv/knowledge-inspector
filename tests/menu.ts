import type { Locator, Page } from "@playwright/test";

/**
 * Choose in a panel menu button (src/ui/controls.tsx MenuButton), as a person
 * does: press the button named by its label, then the item standing for
 * `value`. The button's accessible name is "<label>: <choice>".
 */
export async function choose(scope: Page | Locator, label: string | RegExp, value: string | number) {
  const page = "page" in scope ? scope.page() : scope;
  const name = typeof label === "string" ? new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}: `) : label;
  await scope.getByRole("button", { name }).first().click();
  await page.getByRole("menu").locator(`[data-value="${String(value).replace(/"/g, '\\"')}"]`).click();
}

/** The menu button for `label`, to read its choice (`data-value`) or press it. */
export function menuButton(scope: Page | Locator, label: string | RegExp) {
  const name = typeof label === "string" ? new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}: `) : label;
  return scope.getByRole("button", { name }).first();
}
