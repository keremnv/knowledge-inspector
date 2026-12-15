/** The reading level (roadmap 15, step 3) over pinned Chinook, the format-test
 * Chinook reading and the actual SourceHTTPServer, no route mocks: kinds of
 * thing, a thing read as the reading's own sentences, the way back to the row
 * that backs it, and from that row to the thing again. */
import { test, expect } from "@playwright/test";
import { serveSource } from "./source-serve";
import { UPSTREAM, prepared } from "./chinook-serve";
import { sourceReader as reader, sourceTable as tables } from "./canvas-parity";
import { expectCanvasCounts, readCanvasRecords } from "./source-navigation";

const READING = "docs/format-test/chinook/ossie";

// The reading level is hidden for now; its test turns it on.
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("ki.source.readingLevel", "on")));

test("a reading's things lead to their rows and back", async ({ page }) => {
  test.skip(!prepared(), "Prepare pinned Chinook");
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/source`);
    const levels = page.getByRole("navigation", { name: "level" });
    await levels.getByRole("button", { name: "chinook_reading" }).click();
    const kinds = tables(page).locator('[aria-label="kinds of thing"]');
    await expect(kinds.locator('[data-concept="Album"]')).toContainText("347");
    await kinds.locator('[data-concept="Album"]').click();
    await expect(tables(page).locator(".table__pager")).toContainText("1–50 of 347");
    await tables(page).locator("[data-thing]").first().click();

    // Album 1, in the reading's own sentences.
    const album = reader(page).locator('.reading-thing[data-thing="Album"]');
    await expect(album.locator('[data-facet="Album.title"]')).toHaveText("this is titled For Those About To Rock We Salute You");
    // On the canvas, a thing is the row it is read from: one Album record.
    await reader(page).getByRole("button", { name: "show on canvas", exact: true }).click();
    await expectCanvasCounts(page, 1);
    expect((await readCanvasRecords(page)).map(([, label]) => label)).toEqual(["Album 1"]);
    await reader(page).getByRole("button", { name: "remove", exact: true }).click();
    await expectCanvasCounts(page, 0);
    await expect(reader(page).getByRole("button", { name: "show on canvas", exact: true })).toBeFocused();
    await reader(page).getByRole("button", { name: "show on canvas", exact: true }).click();
    await expectCanvasCounts(page, 1);
    const listed = album.locator('[data-facet="Album.listed_under"]');
    await expect(listed).toHaveText("this is listed under AC/DC");
    await listed.getByRole("button", { name: "AC/DC" }).click();

    // The artist: two albums are listed under it, recorded on the albums' rows.
    const artist = reader(page).locator('.reading-thing[data-thing="Artist"]');
    const role = artist.locator('.reading-role[data-relationship="Album.listed_under"][data-role="1"]');
    await expect(role.locator(".reading-role__toggle")).toContainText("2");
    await role.locator(".reading-role__toggle").click();
    await expect(role.locator(".reading-links li")).toHaveCount(2);
    await expect(role.locator(".reading-links li").first()).toContainText("has For Those About To Rock We Salute You listed under it");

    // Read from: the Artist row at the Source level, which says what it is in the reading.
    await artist.locator('[data-backing="Artist"]').click();
    const backed = reader(page).locator("[data-backed]");
    await expect(backed).toContainText("in chinook_reading");
    await expect(backed.getByRole("button", { name: "AC/DC" })).toBeVisible();
    await reader(page).getByRole("button", { name: "Back", exact: true }).click();
    await expect(reader(page).locator('.reading-thing[data-thing="Artist"]')).toBeVisible();

    // The tables level is one step away and unchanged.
    await levels.getByRole("button", { name: "tables" }).click();
    await expect(tables(page).getByLabel("table catalogue")).toContainText("Album");
  }, { readings: [READING] });
  expect(errors).toEqual([]);
});

test("hidden by default: a reading given at startup shows nothing of itself and is never asked for", async ({ page }) => {
  test.skip(!prepared(), "Prepare pinned Chinook");
  await page.addInitScript(() => localStorage.removeItem("ki.source.readingLevel"));
  const asked: string[] = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/reading/v1/")) asked.push(request.url()); });
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/source`);
    await expect(tables(page).getByLabel("table catalogue")).toContainText("Album");
    await tables(page).getByLabel("table catalogue").getByText("Album", { exact: true }).first().click();
    await tables(page).locator("tbody tr").first().click();
    // The record is open in the Reader, and nothing of the reading is beside it.
    await expect(reader(page)).toContainText("For Those About To Rock We Salute You");
    await expect(reader(page).locator("[data-backed]")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "level" })).toHaveCount(0);
  }, { readings: [READING] });
  expect(asked).toEqual([]);
});
