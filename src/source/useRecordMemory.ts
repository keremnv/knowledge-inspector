import { useCallback, useState } from "react";
import type { SourceCell, SourceIdentity, SourceRecord } from "../api/source";

/**
 * What the reads so far have said that is worth keeping beside the canvas.
 *
 * `cells`: every verified record's cells, by handle. A record's name is read
 * from them (O17), so naming needs no read of its own.
 * `tableRows`: a table's size, only where its verified key read reported an
 * exact count; no other count is claimed.
 */
export function useRecordMemory() {
  const [cells, setCells] = useState(new Map<string, readonly SourceCell[]>());
  const [tableRows, setTableRows] = useState(new Map<string, number>());
  const learnRows = useCallback((table: string, identity?: SourceIdentity | null) => {
    const rows = identity?.status === "verified" ? identity.verified_rows : null;
    if (typeof rows === "number") setTableRows((known) => known.get(table) === rows ? known : new Map([...known, [table, rows]]));
  }, []);
  const rememberCells = useCallback((record: SourceRecord) => {
    if (record.identity.status !== "verified") return;
    setCells((current) => current.get(record.record_id) === record.cells ? current : new Map([...current, [record.record_id, record.cells]]));
  }, []);
  /** A record read to be placed: its cells and its table's size. */
  const learn = useCallback((record: SourceRecord) => { rememberCells(record); learnRows(record.name, record.identity); }, [rememberCells, learnRows]);
  const forget = useCallback(() => setCells(new Map()), []);
  return { cells, tableRows, learnRows, rememberCells, learn, forget };
}
