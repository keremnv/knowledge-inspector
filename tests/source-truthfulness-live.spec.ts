/** The canvas says what its lines are, and a line is not read as joining a
 * record it only passes beneath: PR #60's real investigations, through the
 * actual SourceHTTPServer.
 *
 * I1 (PKDD financial) and I2 (Stack Exchange) use BIRD mini-dev's copies of
 * those files, located by KI_BIRD_DEV_DATABASES (the `dev_databases`
 * directory); Chinook is the repository's pinned file. Each spec skips, saying
 * why, when its file is not prepared. */
import { test, expect, type Page } from "@playwright/test";
import { choose as pick, nameBy } from "./menu";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { serveSource } from "./source-serve";
import { UPSTREAM, prepared } from "./chinook-serve";
import { canvasRest, closeCanvasDocks, sourceReader as reader, sourceTable as tables } from "./canvas-parity";
import { chooseSourceTable as choose, closeCanvasFind, expectCanvasCounts, openCanvasFind, pickCanvasMark, readCanvasRecordLabels, sourceCanvas, pressShown } from "./source-navigation";
// Precise lookup is hidden in the interface for now (SourceFind); these tests keep it working.
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("ki.source.preciseLookup", "on")));

const BIRD = process.env.KI_BIRD_DEV_DATABASES ?? join(homedir(), ".cache/ki-demo-databases/bird-mini-dev/minidev/MINIDEV/dev_databases");
const STACK_EXCHANGE = join(BIRD, "codebase_community/codebase_community.sqlite");
const FINANCIAL = join(BIRD, "financial/financial.sqlite");

const passes = (p: Page) => p.locator(".source-pass [data-pass-through]");

async function readCanvasConnections(p: Page) {
  const count = Number(await sourceCanvas(p).getAttribute("data-field-references") ?? "0");
  if (!count) return [];
  const list = await openCanvasFind(p);
  const rows = await list.locator("[data-field-reference]").evaluateAll((items) =>
    items.map((item) => [item.querySelector(".nodefind__label")?.textContent ?? "", item.querySelector(".nodefind__anchor")?.textContent ?? ""]),
  );
  await closeCanvasFind(p);
  return rows;
}
async function follow(p: Page, column: string, table: string) {
  const before = Number(await sourceCanvas(p).getAttribute("data-field-references") ?? "0");
  await reader(p).getByRole("button", { name: `go to ${table} referenced by ${column}` }).click();
  await expect.poll(async () => Number(await sourceCanvas(p).getAttribute("data-field-references") ?? "0")).toBeGreaterThan(before);
}
async function openMark(p: Page, name: string) {
  await pickCanvasMark(p, (list) => list.locator("[data-field-record]").filter({ has: p.locator(".nodefind__label", { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }).first());
  await expect(reader(p).locator("h2")).toBeVisible();
}
async function expand(p: Page, pattern: RegExp) {
  await reader(p).locator(".source-expand").getByRole("button", { name: pattern }).click();
  await expect(reader(p).locator(".source-expand [data-outcome]").first()).toBeVisible({ timeout: 30000 });
}
async function exactKey(p: Page, table: string, column: string, value: string) {
  await choose(p, table);
  const details = tables(p).locator(".source-filter-options details");
  if (await details.getAttribute("open") === null) await details.locator("summary").click();
  await tables(p).getByRole("combobox", { name: "lookup mode" }).selectOption("primary_key");
  await tables(p).getByRole("textbox", { name: `exact ${column}`, exact: true }).fill(value);
  await tables(p).getByRole("button", { name: "look up", exact: true }).click();
  await tables(p).locator('[data-row-position="1"]').click();
  await expect(reader(p).locator("h2")).toHaveAccessibleName(new RegExp(`${column}=${value}$`));
}
/** Every disc and every drawn line, by label, in canvas units. */
async function drawing(p: Page) {
  return p.evaluate(() => {
    const g = (window as any).__sourceFieldGraph;
    const nodes = new Map<string, any>(g.getNodeData().map((n: any) => [n.id, { label: String(n.style.labelText), at: g.getElementPosition(n.id) }]));
    const lines = g.getEdgeData().filter((e: any) => String(e.id).startsWith("source-carrier:"))
      .map((e: any) => ({ reference: String(e.id).slice("source-carrier:".length), ends: [nodes.get(e.source).label, nodes.get(e.target).label] }));
    return { nodes: [...nodes.entries()].map(([id, n]) => ({ id, ...n })), lines };
  });
}

/** PR #60's I2 screenshot positions (CSS px at 1440×900), disc centres. */
const PR60 = [
  ["Hbar", 373, 194], ["emakalic", 598, 162], ["Estimators for linear regres", 512, 297], ["posts 874", 659, 315],
  ["Gary", 967, 283], ["postLinks 2822060", 335, 450], ["When should I use lasso vs r", 525, 450], ["posts 876", 715, 448],
  ["Why does regularizatio", 811, 522], ["postLinks 2689392", 391, 583], ["posts 8480", 659, 583],
  ["postLinks 2545664", 525, 639], ["A statistical model for a s", 451, 736], ["Larry Wang", 642, 736],
] as const;

test("I2: a line passing beneath an unrelated answer is drawn through it, and its selected ends are named", async ({ page }) => {
  test.skip(!existsSync(STACK_EXCHANGE), `Stack Exchange (BIRD codebase_community) not found at ${STACK_EXCHANGE}`);
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await serveSource(STACK_EXCHANGE, async ({ origin }) => {
    // As in INVESTIGATIONS.md I2: the question, its answers and links, their owners and linked posts.
    await page.goto(`${origin}/source`);
    await choose(page, "users");
    await nameBy(tables(page), "DisplayName");
    await choose(page, "posts");
    await nameBy(tables(page), "Title");
    const details = tables(page).locator(".source-filter-options details");
    if (await details.getAttribute("open") === null) await details.locator("summary").click();
    await tables(page).getByRole("combobox", { name: "search columns" }).selectOption('"Title"');
    await tables(page).getByRole("searchbox", { name: "search posts", exact: true }).fill("lasso vs ridge");
    await pressShown(tables(page).getByRole("searchbox", { name: "search posts", exact: true }), "Enter");
    await tables(page).locator('[data-row-position="1"]').click();
    await expectCanvasCounts(page, 1);
    await expand(page, /^posts · ParentId, 3 rows, place on the canvas$/);
    await expectCanvasCounts(page, 4);
    await expand(page, /^postLinks · RelatedPostId, 3 rows, place on the canvas$/);
    await expectCanvasCounts(page, 7);
    await follow(page, "OwnerUserId", "users");
    for (const answer of ["posts 874", "posts 876", "posts 8480"]) { await openMark(page, answer); await follow(page, "OwnerUserId", "users"); }
    for (const link of (await readCanvasRecordLabels(page)).filter((name) => name.startsWith("postLinks "))) {
      await openMark(page, link); await follow(page, "PostId", "posts");
    }
    await expectCanvasCounts(page, 14, 13);
    // The arrangement PR #60 photographed, as a person dragging each disc there
    // would leave it in this tab's remembered canvas (O8.8); the reload reads
    // and verifies every record and connection again from the file.
    await closeCanvasDocks(page);
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 400)));
    const arranged = await page.evaluate((targets) => {
      const g = (window as any).__sourceFieldGraph;
      const key = Object.keys(sessionStorage).find((k) => k.startsWith("ki.source.field:"))!;
      const stored = JSON.parse(sessionStorage.getItem(key)!);
      const at = new Map<string, unknown>(stored.positions);
      for (const node of g.getNodeData()) {
        const target = targets.find(([prefix]) => String(node.style.labelText).startsWith(prefix))!;
        const [x, y] = g.getCanvasByClient([target[1], target[2]]);
        at.set(node.id, { x, y });
      }
      stored.positions = [...at];
      return { key, value: JSON.stringify(stored) };
    }, PR60 as unknown as [string, number, number][]);
    await page.addInitScript(({ key, value }) => {
      if (!sessionStorage.getItem("__i2_arranged")) { sessionStorage.setItem(key, value); sessionStorage.setItem("__i2_arranged", "1"); }
    }, arranged);
    await page.reload();
    // A full restore is silent (copy table C1): the records come back, and nothing is said.
    await expectCanvasCounts(page, 14, undefined, 60_000);
    await expect(page.locator(".source-restore")).toHaveCount(0);
    await closeCanvasDocks(page);
    await canvasRest(page, "source", 14);

    const drawn = await drawing(page);
    const id = (label: string) => drawn.nodes.find((n) => n.label.startsWith(label))!.id;
    const misread = drawn.lines.find((line) => line.ends.includes("emakalic") && line.ends.includes("posts 876"))!;
    expect(misread).toBeTruthy();
    // The emakalic → 876 line is drawn across 874, which it only passes beneath.
    await expect(passes(page).and(page.locator(`[data-pass-through="${misread.reference}"][data-pass-under="${id("posts 874")}"]`)).first()).toBeAttached();
    // No mark ever lies on a disc its own line joins; every crossing found is a real crossing.
    const marks = await passes(page).evaluateAll((lines) => lines.map((l) => [l.getAttribute("data-pass-through"), l.getAttribute("data-pass-under")]));
    for (const [reference, under] of marks) {
      const line = drawn.lines.find((item) => item.reference === reference)!;
      expect(line.ends).not.toContain(drawn.nodes.find((n) => n.id === under)!.label);
    }
    // Lines that end at 874 (its owner, the question) carry no mark there.
    for (const line of drawn.lines.filter((item) => item.ends.includes("posts 874"))) {
      await expect(page.locator(`[data-pass-through="${line.reference}"][data-pass-under="${id("posts 874")}"]`)).toHaveCount(0);
    }
    // After the restoring reload the canvas still says what its lines are.
    const filter = page.getByRole("region", { name: "Source canvas" }).getByRole("button", { name: "filter", exact: true });
    await filter.click();
    await expect(page.locator(".source-show [data-canvas-connections]")).toContainText("may not be drawn");
    await filter.click();
    // Selected from canvas find, by its ends: the Reader names both.
    await pickCanvasMark(page, (list) => list.locator("[data-field-reference]").filter({ hasText: "posts 876 → emakalic" }).filter({ hasText: "OwnerUserId" }).first());
    await expect(reader(page).locator("[data-reference-child]")).toHaveText("from posts · Id=876");
    await expect(reader(page).locator("[data-reference-parent]")).toHaveText(/^→ users · Id=\d+$/);
    await expect(reader(page).locator("[data-reference-parent] button")).toHaveAttribute("title", "emakalic");
    // What a line means is said once, at the show band, not again in the Reader (copy table A1).
    await expect(reader(page).locator("[data-canvas-connections]")).toHaveCount(0);
    await expect(page.locator(`.source-pass [data-pass-through="${misread.reference}"][data-selected]`).first()).toBeAttached();
    // Each end is reachable from the keyboard.
    await pressShown(reader(page).locator("[data-reference-child] button"), "Enter");
    await expect(reader(page).locator("h2")).toHaveAccessibleName(/posts.*Id=876$/);
  });
});

test("I1: records placed separately stay unconnected, and nothing says their references are absent", async ({ page }) => {
  test.skip(!existsSync(FINANCIAL), `PKDD financial (BIRD financial) not found at ${FINANCIAL}`);
  test.setTimeout(180_000);
  await serveSource(FINANCIAL, async ({ origin }) => {
    await page.goto(`${origin}/source`);
    await exactKey(page, "card", "card_id", "186");
    await follow(page, "disp_id", "disp");
    await follow(page, "account_id", "account");
    await expand(page, /^disp · account_id, 2 rows, place on the canvas$/);
    await exactKey(page, "client", "client_id", "1133");
    await exactKey(page, "district", "district_id", "37");
    await expectCanvasCounts(page, 6, 3);
    expect(await readCanvasRecordLabels(page)).toEqual(["card 186", "disp 1133", "account 940", "disp 1134", "client 1133", "district 37"]);
    // Only what was followed or expanded is drawn: the disposition's client and the
    // account's and client's district are recorded, resolve, and are not drawn.
    expect(await readCanvasConnections(page)).toEqual([
      ["card 186 → disp 1133", "disp_id"],
      ["disp 1133 → account 940", "account_id"],
      ["disp 1134 → account 940", "account_id"],
    ]);
    // The canvas says what its lines are, beside its show keys.
    await page.getByRole("region", { name: "Source canvas" }).getByRole("button", { name: "show", exact: true }).click();
    const note = page.locator(".source-show [data-canvas-connections]");
    await expect(note).toHaveText("A line is a reference you followed or kept. Other references between these records may not be drawn. Hiding changes only what is drawn; the recorded reference is unchanged.");
    await expect(page.locator('.source-show [data-layer="source-connections"]')).toHaveAttribute("aria-describedby", await note.getAttribute("id") as string);
    await page.getByRole("region", { name: "Source canvas" }).getByRole("button", { name: "show", exact: true }).click();
    // And the reference is still there to follow; following it draws it and moves nothing.
    await closeCanvasDocks(page);
    const before = new Map((await drawing(page)).nodes.map((n) => [n.label, n.at.slice(0, 2).map(Math.round).join(",")]));
    await openMark(page, "client 1133");
    await follow(page, "district_id", "district");
    expect((await readCanvasConnections(page)).filter(([label, cols]) => label === "client 1133 → district 37" && cols === "district_id")).toHaveLength(1);
    await closeCanvasDocks(page);
    const after = new Map((await drawing(page)).nodes.map((n) => [n.label, n.at.slice(0, 2).map(Math.round).join(",")]));
    expect(after).toEqual(before);
  });
});

test("Chinook: placing, following and hiding are unchanged; a connection is named by its ends; nothing crosses, nothing is marked", async ({ page }) => {
  test.skip(!prepared(), "Prepare pinned Chinook");
  await serveSource(UPSTREAM, async ({ origin }) => {
    await page.goto(`${origin}/source`);
    await choose(page, "Track");
    await tables(page).locator('[data-row-position="1"]').click();
    await follow(page, "AlbumId", "Album");
    await openMark(page, "Track 1");
    await follow(page, "GenreId", "Genre");
    await expectCanvasCounts(page, 3, 2);
    expect(await readCanvasRecordLabels(page)).toEqual(["Track 1", "Album 1", "Genre 1"]);
    expect(await readCanvasConnections(page)).toEqual([
      ["Track 1 → Album 1", "AlbumId"],
      ["Track 1 → Genre 1", "GenreId"],
    ]);
    await closeCanvasDocks(page);
    await canvasRest(page, "source", 3);
    await expect(passes(page)).toHaveCount(0);
    // Hiding a connection keeps both records (O2) and is said by its ends.
    await pickCanvasMark(page, (list) => list.locator("[data-field-reference]").filter({ hasText: "Track 1 → Genre 1" }).first());
    await expect(reader(page).locator("h2")).toBeFocused();
    await page.keyboard.press("Delete");
    await expectCanvasCounts(page, 3, 1);
    expect(await readCanvasConnections(page)).toEqual([["Track 1 → Album 1", "AlbumId"]]);
  });
});
