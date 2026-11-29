/**
 * In-memory matching for canvas find (DECISIONS 2026-11-29).
 *
 * Searches only what is placed on the record canvas: placed records first
 * (display name, table name or key ranked ahead of other loaded cell values,
 * skipping NULL and BLOB previews), then drawn connections. Empty query lists
 * everything on the canvas, in placement order.
 */
import type { SourceCell } from "../api/source";
import type { SourceShow } from "./SourceFieldControls";
import { sourceConnectionName, sourceKeyLabel, sourceKeyText, type PlacedRecord, type PlacedReference } from "./sourceField";

export type CanvasFindRecord = {
  kind: "record";
  elementId: string;
  label: string;
  anchor: string;
  hidden: boolean;
  /** 0 = unfiltered list; 1 = name, table or key match; 2 = loaded cell match. */
  matchTier: 0 | 1 | 2;
};

export type CanvasFindConnection = {
  kind: "connection";
  elementId: string;
  label: string;
  columns: string;
  anchor: string;
  hidden: boolean;
};

export type CanvasFindItem = CanvasFindRecord | CanvasFindConnection;

export type CanvasFindResult = {
  records: CanvasFindRecord[];
  connections: CanvasFindConnection[];
};

const MAX_SNIPPET = 64;
const SNIPPET_LEAD = 22;

function joinMeta(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}

function fkColumns(reference: PlacedReference): string {
  const fk = reference.observation.declaration;
  return (fk.pairs.length ? fk.pairs.map((pair) => pair.child_column ?? "?") : fk.recorded_pairs.map((pair) => pair.from)).join(" + ");
}

function cellSnippet(text: string, needle: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= MAX_SNIPPET) return flat;
  // The needle flattened as the text is, so a match across spaces or lines is found again.
  const hit = flat.toLowerCase().indexOf(needle.replace(/\s+/g, " ").trim());
  const start = hit < 0 ? 0 : Math.max(0, hit - SNIPPET_LEAD);
  const end = Math.min(flat.length, start + MAX_SNIPPET);
  return `${start > 0 ? "…" : ""}${flat.slice(start, end)}${end < flat.length ? "…" : ""}`;
}

function cellMatch(cells: readonly SourceCell[] | undefined, needle: string): string | null {
  if (!cells?.length) return null;
  for (const cell of cells) {
    if (cell.storage_class === "null" || cell.storage_class === "blob") continue;
    const raw = cell.storage_class === "real" ? (cell.finite ? cell.display : "") : cell.exact;
    if (!raw || !raw.toLowerCase().includes(needle)) continue;
    const snippet = cell.storage_class === "text" ? cellSnippet(raw, needle) : raw;
    return `${cell.column} · ${snippet}`;
  }
  return null;
}

export function findOnCanvas({
  records,
  references,
  names,
  cells,
  show,
  query,
}: {
  records: readonly PlacedRecord[];
  references: readonly PlacedReference[];
  names: ReadonlyMap<string, string>;
  cells: ReadonlyMap<string, readonly SourceCell[]>;
  show: SourceShow;
  query: string;
}): CanvasFindResult {
  const needle = query.trim().toLowerCase();
  const hiddenTables = new Set(show.hiddenTables);
  const recordById = new Map(records.map((record) => [record.elementId, record]));
  const nameOf = (elementId: string) => {
    const record = recordById.get(elementId);
    return names.get(elementId) ?? (record ? sourceKeyLabel(record.table, record.key) : "");
  };

  const tier1: CanvasFindRecord[] = [];
  const tier2: CanvasFindRecord[] = [];

  for (const record of records) {
    const keyLabel = sourceKeyLabel(record.table, record.key);
    const keyText = sourceKeyText(record.key);
    const label = names.get(record.elementId) ?? keyLabel;
    const hidden = hiddenTables.has(record.table);
    const baseAnchor = label !== keyLabel ? keyLabel : "";

    if (!needle) {
      tier1.push({
        kind: "record",
        elementId: record.elementId,
        label,
        anchor: joinMeta(baseAnchor, hidden && "hidden"),
        hidden,
        matchTier: 0,
      });
      continue;
    }

    const hitName = label.toLowerCase().includes(needle)
      || record.table.toLowerCase().includes(needle)
      || keyLabel.toLowerCase().includes(needle);
    const hitKeyText = !hitName && keyText.toLowerCase().includes(needle);
    if (hitName || hitKeyText) {
      tier1.push({
        kind: "record",
        elementId: record.elementId,
        label,
        anchor: joinMeta(hitKeyText ? keyText : baseAnchor, hidden && "hidden"),
        hidden,
        matchTier: 1,
      });
      continue;
    }

    const matchedCell = cellMatch(cells.get(record.recordId), needle);
    if (matchedCell) {
      tier2.push({
        kind: "record",
        elementId: record.elementId,
        label,
        anchor: joinMeta(matchedCell, hidden && "hidden"),
        hidden,
        matchTier: 2,
      });
    }
  }

  const matchedConnections: CanvasFindConnection[] = [];
  for (const reference of references) {
    const child = recordById.get(reference.child);
    const parent = recordById.get(reference.parent);
    const childName = nameOf(reference.child);
    const parentName = nameOf(reference.parent);
    const columns = fkColumns(reference);
    const label = `${childName} → ${parentName}`;
    const hidden = !show.connections
      || (!!child && hiddenTables.has(child.table))
      || (!!parent && hiddenTables.has(parent.table));

    if (needle) {
      const fk = reference.observation.declaration;
      const childKey = child ? sourceKeyLabel(child.table, child.key) : "";
      const parentKey = parent ? sourceKeyLabel(parent.table, parent.key) : "";
      const full = sourceConnectionName(reference, nameOf);
      const hit = label.toLowerCase().includes(needle)
        || columns.toLowerCase().includes(needle)
        || fk.child_table.toLowerCase().includes(needle)
        || (fk.parent_table ?? "").toLowerCase().includes(needle)
        || childKey.toLowerCase().includes(needle)
        || parentKey.toLowerCase().includes(needle)
        || full.toLowerCase().includes(needle);
      if (!hit) continue;
    }

    matchedConnections.push({
      kind: "connection",
      elementId: reference.elementId,
      label,
      columns,
      anchor: joinMeta(columns, hidden && "hidden"),
      hidden,
    });
  }

  return {
    records: [...tier1, ...tier2],
    connections: matchedConnections,
  };
}
