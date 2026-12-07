/** Canvas selection, drag recovery, animation cleanup and resize stability. */
import { test, expect, type Page } from "@playwright/test";
import { prepared, UPSTREAM } from "./chinook-serve";
import { serveSource } from "./source-serve";
import { canvasPoint, canvasRest, closeCanvasDocks, sourceReader, sourceTable } from "./canvas-parity";
import { chooseSourceTable, expectSelectedMark } from "./source-navigation";

async function placeThree(page: Page, origin: string) {
  await page.goto(`${origin}/source`);
  await chooseSourceTable(page, "Track");
  await sourceTable(page).locator('[data-row-position="1"]').click();
  await expect(sourceReader(page).locator('[data-placement="remove"]')).toBeVisible();
  await sourceReader(page).getByRole("button", { name: /Album/i }).first().click();
  await expect(sourceReader(page).locator("h2")).toHaveAccessibleName(/^Album\s*, AlbumId=1$/);
  await sourceTable(page).locator('[data-row-position="2"]').click();
  await expect(sourceReader(page).locator("h2")).toHaveAccessibleName(/^Track\s*, TrackId=2$/);
  await canvasRest(page, "source", 3);
}

async function nodePaint(page: Page, id: string) {
  return page.evaluate((nodeId) => {
    const g = (window as any).__sourceFieldGraph;
    const datum = g.getNodeData(nodeId);
    const el = g.context.element.getElement(nodeId);
    const key = el?.getShape?.("key");
    const label = el?.getShape?.("label");
    return {
      modelFill: datum?.style?.fill ?? null,
      keyFill: key?.attributes?.fill ?? null,
      labelFill: label?.attributes?.fill ?? null,
      isBatching: Boolean(g.context?.batch?.isBatching),
      at: g.getElementPosition(nodeId)?.slice(0, 2) ?? null,
    };
  }, id);
}

test("orphaned drag on a mark destroyed mid-gesture recovers so selection hollows and opens Reader", async ({ page }) => {
  test.skip(!prepared(), "Prepare pinned Chinook");
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "light" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await serveSource(UPSTREAM, async ({ origin }) => {
    await placeThree(page, origin);
    await closeCanvasDocks(page);
    await canvasRest(page, "source", 3);

    const p1 = await canvasPoint(page, "record-1");
    const p2 = await canvasPoint(page, "record-2");

    // Start two-stage removal of record-1 (edge fade + collapse), then grab and
    // drag record-1 before Stage 3 destroys it so G6 drops its `node:dragend`.
    await page.mouse.click(p1.x, p1.y, { button: "right" });
    await page.waitForTimeout(30);
    await page.mouse.move(p1.x, p1.y);
    await page.mouse.down();
    await page.waitForTimeout(120);
    await page.mouse.move(p1.x + 35, p1.y + 15, { steps: 6 });
    await page.waitForTimeout(450);
    await page.mouse.up();
    await canvasRest(page, "source", 2);

    // Click record-2: selection ring, hollow paint, and Reader must all respond.
    await page.mouse.click(p2.x, p2.y);
    await expectSelectedMark(page, "record-2");
    await expect(page.locator('[data-overlay="source-reader"]')).toHaveClass(/is-open/);
    await expect(sourceReader(page).locator("h2")).toHaveAccessibleName(/^Album\s*, AlbumId=1$/);
    await expect(page.locator(".ants__mark")).toBeVisible();
    await expect.poll(async () => nodePaint(page, "record-2")).toMatchObject({
      modelFill: "#f9f9f9",
      keyFill: "#f9f9f9",
      labelFill: "#202020",
      isBatching: false,
    });
    expect(errors).toEqual([]);
  });
});

test("dragging a standing mark during another mark's removal does not snap back", async ({ page }) => {
  test.skip(!prepared(), "Prepare pinned Chinook");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await serveSource(UPSTREAM, async ({ origin }) => {
    await placeThree(page, origin);
    await closeCanvasDocks(page);
    await canvasRest(page, "source", 3);

    const before = await nodePaint(page, "record-4");
    const p1 = await canvasPoint(page, "record-1");
    const p4 = await canvasPoint(page, "record-4");

    // Remove record-1 (triggers two-stage edge fade + collapse), then drag record-4
    // across the canvas while the withdrawal stages complete.
    await page.mouse.click(p1.x, p1.y, { button: "right" });
    await page.waitForTimeout(25);
    await page.mouse.move(p4.x, p4.y);
    await page.mouse.down();
    await page.waitForTimeout(120);
    await page.mouse.move(p4.x + 160, p4.y, { steps: 14 });
    await page.waitForTimeout(350);
    await page.mouse.up();
    await canvasRest(page, "source", 2);

    const after = await nodePaint(page, "record-4");
    expect(after.at![0] - before.at![0]).toBeGreaterThan(120);
    expect(errors).toEqual([]);
  });
});

test("restored canvas with a linked selection paints the mark hollow with its ring and Reader", async ({ page }) => {
  test.skip(!prepared(), "Prepare pinned Chinook");
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "light" });
  await serveSource(UPSTREAM, async ({ origin }) => {
    await placeThree(page, origin);
    // Wait for debounced sessionStorage persistence (250ms).
    await page.waitForTimeout(400);
    const key = encodeURIComponent(JSON.stringify([{ column: "TrackId", storage_class: "integer", exact: "1" }]));
    await page.goto(`${origin}/source?record_table=Track&record_key=${key}`);
    await expectSelectedMark(page, "record-1");
    await expect(page.locator('[data-overlay="source-reader"]')).toHaveClass(/is-open/);
    await expect(page.locator(".ants__mark")).toBeVisible();
    await canvasRest(page, "source", 3);
    await expect.poll(async () => nodePaint(page, "record-1")).toMatchObject({
      modelFill: "#f9f9f9",
      keyFill: "#f9f9f9",
      labelFill: "#202020",
    });
  });
});

test("hovering edges leaves no finished animations behind, and resize during draw stays clean", async ({ page }) => {
  test.skip(!prepared(), "Prepare pinned Chinook");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  let recordConsole = false;
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (msg) => {
    if (recordConsole && msg.type() === "error" && !msg.text().includes("404")) consoleErrors.push(msg.text());
  });
  await serveSource(UPSTREAM, async ({ origin }) => {
    await placeThree(page, origin);
    await closeCanvasDocks(page);
    await canvasRest(page, "source", 3);
    // Start checking console errors after React StrictMode's initial mount/unmount pass.
    recordConsole = true;

    // Deselect on empty canvas, hover record-1 to fade edge label in, then leave to fade it out.
    await page.mouse.click(720, 60);
    await canvasRest(page, "source", 3);
    const p1 = await canvasPoint(page, "record-1");
    await page.mouse.move(p1.x, p1.y);
    await page.waitForTimeout(350);
    await page.mouse.move(720, 60);
    await page.waitForTimeout(550);

    const leftoverAnimations = await page.evaluate(() => {
      const g = (window as any).__sourceFieldGraph;
      const counts: { id: string; shape: string; state: string }[] = [];
      for (const edge of g.getEdgeData()) {
        const el = g.context.element.getElement(edge.id);
        const label = el?.getShape?.("label");
        for (const child of label?.children ?? []) {
          for (const anim of child.getAnimations?.() ?? []) {
            counts.push({ id: edge.id, shape: child.nodeName, state: anim.playState });
          }
        }
      }
      return counts;
    });
    expect(leftoverAnimations).toEqual([]);

    // Resize viewport mid-removal: serialized on the lane, no console or page errors.
    await page.mouse.click(p1.x, p1.y, { button: "right" });
    await page.setViewportSize({ width: 1100, height: 860 });
    await page.waitForTimeout(80);
    await page.setViewportSize({ width: 1440, height: 960 });
    await canvasRest(page, "source", 2);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
