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

/** Open a column's menu from its header and choose an item by its name ("sort descending", "hide column"). */
export async function columnMenu(scope: Page | Locator, column: string, item: string | RegExp) {
  const page = "page" in scope ? scope.page() : scope;
  await scope.locator(`thead th[data-column="${column}"] .source-column`).click();
  await page.getByRole("menu", { name: `${column} column` }).getByRole(/^name records by/.test(String(item)) ? "menuitemcheckbox" : /^sort /.test(String(item)) ? "menuitemradio" : "menuitem", { name: item }).click();
}

/** Name a table's records by a column, from that column's menu (O17). */
export async function nameBy(scope: Page | Locator, column: string) {
  await columnMenu(scope, column, "name records by this");
}
