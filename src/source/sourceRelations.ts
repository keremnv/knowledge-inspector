import type { SourceCatalogue, SourceRecord } from "../api/source";

/**
 * A table of the catalogue, and what the workspace concludes from one without
 * reading further: plain functions, no React (roadmap item 10).
 */
export type Relation = SourceCatalogue["relations"][number];

/** A referencing table when the catalogue page holding it is not loaded. Its
 * identity is the one its own rows report, never assumed. */
export function childRelation(table: string): Relation {
  return {
    name: table, kind: "table", read_status: "available", reason: null, row_count: null, row_count_status: "not_computed",
    identity: { status: "not_started", key_columns: [], verified_rows: null, reason: null },
  };
}

/**
 * Whether a table's rows can stand on the canvas: a readable table with a
 * declared primary key whose identity has not already failed. Verification
 * still decides each row; this only sorts the catalogue.
 */
export function placeableTable(item: Relation): boolean {
  return item.kind === "table" && item.read_status === "available" && (item.primary_key?.length ?? 0) > 0 &&
    !["invalid", "no_declared_key", "unsupported"].includes(item.identity?.status ?? "");
}

/**
 * What the whole file does not declare, as a label for the table list's caption
 * and its one sentence (copy table I17): said when the file's declarations
 * decide what can be done at all. Only what is recorded as constraints: the
 * data may still hold relationships no declaration names.
 */
export function declaredStructureNote(relations?: Relation[]): { label: string; sentence: string } | null {
  const tables = (relations ?? []).filter((item) => item.kind === "table" && item.read_status === "available");
  if (!tables.length) return null;
  const keys = tables.some((item) => (item.primary_key?.length ?? 0) > 0);
  const references = tables.some((item) => (item.foreign_keys?.length ?? 0) > 0);
  const caveat = " This describes what the file declares, not whether its data relates.";
  if (!keys && !references) return { label: "no primary keys · no foreign keys", sentence: "No record can be placed or followed." + caveat };
  if (!keys) return { label: "no primary keys", sentence: "No record can be placed on the canvas or followed." + caveat };
  if (!references) return { label: "no foreign keys", sentence: "Records can be placed, but there are no declared references to follow." + caveat };
  return null;
}

/** A placed record's table when the catalogue page holding it is not loaded. */
export function placedRelation(table: string, record?: SourceRecord): Relation {
  return {
    name: table, kind: "table", read_status: "available", reason: null, row_count: null, row_count_status: "not_computed",
    identity: record?.identity ?? { status: "verified", key_columns: [], verified_rows: null, reason: null },
    columns: record?.columns,
  };
}
