/**
 * What KI keeps in the browser, and the only module that touches its storage.
 *
 * Two places. `tab` lasts through a refresh of one tab and holds everything
 * about an exploration: a new launch must never reopen the last one (O20).
 * `browser` is shared by every tab and outlives them; it holds only how a
 * person likes the workspace, never anything about their data.
 *
 * Every read may find nothing and every write may fail: private windows,
 * blocked storage and full quotas are ordinary. Callers carry on without.
 *
 * | key | where | holds |
 * | --- | --- | --- |
 * | `ki.source.field:<capture>` | tab | marks placed, where, and their connections |
 * | `ki.source.naming:<capture>` | tab | the column that names each table's records |
 * | `ki.source.show:<capture>` | tab | what is hidden from the canvas |
 * | `worldir.camera:field:<room>:1` | tab | the camera (its old name; stored cameras still open) |
 * | `ki.definitions.canvas:<capture>:<ontology>` | tab | definitions placed, where, and the lines hidden |
 * | `ki.definitions.names:<capture>`, `ki.definitions.ontology:<capture>` | tab | whether lines keep their names; the ontology open |
 * | `ki.source.tables.width`, `ki.source.reader.width` | browser | panel widths |
 * | `ki.canvas.neighbourGlow` | browser | whether what is near the mark looked at brightens too |
 * | `ki.definitions.room` | browser | whether definitions are black, dark or light |
 * | `ki.copy.review.v1` | browser | marks on the copy table (`/controls#copy`) |
 * | `ki.source.<feature>` = `on` | browser | a finished feature that is hidden for now |
 */
export type Place = "tab" | "browser";

const storageOf = (place: Place): Storage => place === "tab" ? window.sessionStorage : window.localStorage;

/** What is kept under a key, or null: nothing kept, unreadable, or storage unavailable. The caller checks its shape. */
export function recall(place: Place, key: string): unknown {
  try {
    if (place === "tab") retireOldKeys();
    return JSON.parse(storageOf(place).getItem(key) ?? "null");
  } catch {
    return null;
  }
}

/** Keep a value, or forget the key when it is null. */
export function keep(place: Place, key: string, value: unknown): void {
  try {
    if (place === "tab") retireOldKeys();
    if (value === null) storageOf(place).removeItem(key);
    else storageOf(place).setItem(key, JSON.stringify(value));
  } catch {
    // It lasts for this page only.
  }
}

/** Features whose code and tests stay while their interface is not offered. */
export type HiddenFeature = "preciseLookup" | "keepAll" | "readingLevel" | "folding" | "grooves";

/** Whether a hidden feature is turned on in this browser: `localStorage["ki.source.keepAll"] = "on"`. */
export function featureShown(feature: HiddenFeature): boolean {
  try { return window.localStorage.getItem(`ki.source.${feature}`) === "on"; } catch { return false; }
}

const RETIRED = /^ki\.source\.(field|naming|show):|^worldir\.camera:field:source:src1_[^:]+:[a-f0-9]{64}(?::schema)?:1$/;
let retired = false;

/** Explorations were once kept for the whole browser. Remove those, without reading their values. */
function retireOldKeys() {
  if (retired) return;
  try {
    for (const key of Object.keys(window.localStorage)) if (RETIRED.test(key)) window.localStorage.removeItem(key);
    retired = true;
  } catch {
    // Blocked, which says nothing about the tab's own storage.
  }
}
