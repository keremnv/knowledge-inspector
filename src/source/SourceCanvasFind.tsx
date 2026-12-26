/**
 * Find on the record canvas (`panels/CanvasFind.tsx`): placed records first,
 * then drawn connections, matching display name, table, key and loaded cell
 * values (name, table and key ranked first). Searches only what is placed, in
 * memory, with no server requests.
 */
import { useCallback } from "react";
import type { SourceCell } from "../api/source";
import { CanvasFind } from "../panels/CanvasFind";
import type { SourceShow } from "./workspaceState";
import { findOnCanvas, type CanvasFindItem } from "./sourceCanvasFind";
import type { PlacedRecord, PlacedReference } from "./sourceField";

export function SourceCanvasFind({ records, references, names, cells, show, selected, onPick }: {
  records: readonly PlacedRecord[];
  references: readonly PlacedReference[];
  /** Each placed record's name by element id (O17). */
  names: ReadonlyMap<string, string>;
  /** Loaded cells by record_id, used for cell-value matching. */
  cells: ReadonlyMap<string, readonly SourceCell[]>;
  show: SourceShow;
  selected: string | null;
  onPick: (elementId: string, keyboard: boolean) => void;
}) {
  const find = useCallback((query: string) => {
    const found = findOnCanvas({ records, references, names, cells, show, query });
    // Their names name marks; beside them are keys, columns and values.
    const items = (of: readonly CanvasFindItem[]) => of.map((item) => ({ ...item, data: "anchor" as const }));
    return [{ title: "records", lines: false, items: items(found.records) }, { title: "connections", lines: true, items: items(found.connections) }];
  }, [records, references, names, cells, show]);
  return <CanvasFind find={find} selected={selected} onPick={onPick} />;
}
