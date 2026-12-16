import { useCallback, useRef, useState } from "react";
import type { SourceIdentity, SourceRecordWindow } from "../api/source";
import { SourceReadError } from "../api/sourceClient";
import { identityBlocksPlacement } from "./sourceExplain";
import type { BulkOutcome } from "./SourceOutcome";

/** A run in progress: what it has placed, skipped and reached, of `total` when the set's size is known. */
export type BulkRun = { kind: "add" | "expand"; key?: string; placed: number; skipped: number; reached: number; total: number | null };

type BulkOptions = {
  /** A stopped context runs nothing. */
  fatal: unknown;
  /** The table on show; a run started from the table stops when it changes. */
  tableShown: string;
  /** Whether a record already stands on the canvas, read when each page arrives. */
  isPlaced: (recordId: string) => boolean;
  /** After each page is placed: the first record of the run's first page, to bring into view, else null. */
  placed: (first: string | null) => void;
  onFailure: (error: SourceReadError) => void;
};

/**
 * One bulk run at a time: keep all, or a group expansion. Each page is one
 * field update; a run started from the table stops when the table on show
 * changes under it. What each run did is kept by the action it answers (an
 * expansion key, or the table window a keep all read) and shown where that
 * action is offered. What a page places is the caller's: `runBulk` reads,
 * counts and stops.
 */
export function useBulkRuns({ fatal, tableShown, isPlaced, placed: onPlaced, onFailure }: BulkOptions) {
  const [bulk, setBulk] = useState<BulkRun | null>(null);
  const [outcomes, setOutcomes] = useState(new Map<string, BulkOutcome>());
  const setOutcome = useCallback((origin: string, outcome: BulkOutcome | null) => setOutcomes((current) => {
    if (!outcome && !current.has(origin)) return current;
    const next = new Map(current);
    if (outcome) next.set(origin, outcome); else next.delete(origin);
    return next;
  }), []);
  const bulkToken = useRef(0);
  const stopRequest = useRef(0);
  const tableShownRef = useRef(tableShown);
  tableShownRef.current = tableShown;
  const stopBulk = () => { stopRequest.current = bulkToken.current; bulkToken.current += 1; setBulk(null); };
  /** Place what `read` returns, page after page, the whole set (decision 4); `total` when the set's size is known. */
  const runBulk = async (kind: "add" | "expand", key: string | undefined, origin: string, table: string,
    read: (offset: number) => Promise<SourceRecordWindow>, place: (page: SourceRecordWindow) => void, total: number | null) => {
    if (bulk || fatal) return;
    const token = ++bulkToken.current, shownAtStart = tableShownRef.current;
    const live = () => bulkToken.current === token && (kind === "expand" || tableShownRef.current === shownAtStart);
    // A new run answers for its action: the last result of it is not this one's.
    setOutcome(origin, null); setBulk({ kind, key, placed: 0, skipped: 0, reached: 0, total });
    let offset = 0, placed = 0, skipped = 0, already = 0, unread = false;
    let identity: SourceIdentity | undefined;
    const finish = (state: BulkOutcome["state"], extra: Partial<BulkOutcome> = {}) =>
      setOutcome(origin, { kind, origin, table, state, placed, already, skipped, unread, identity, total, ...extra });
    const stopped = () => finish("stopped", { stopped: stopRequest.current === token ? "person" : "table_changed" });
    try {
      for (;;) {
        const page = await read(offset);
        if (!live()) { stopped(); return; }
        identity = page.identity ?? identity;
        const fresh = page.records.filter((entry) => !isPlaced(entry.record.record_id)).length;
        place(page);
        // Bring the run into view where it starts, as a single placement is.
        onPlaced(!offset && page.records.length ? page.records[0].record.record_id : null);
        placed += fresh; already += page.records.length - fresh; skipped += page.skipped;
        setBulk({ kind, key, placed, skipped, reached: placed + already + skipped, total });
        // No row of this window had a record identity, and the table says none
        // will: further pages would be read only to be skipped.
        if (!page.records.length && page.skipped && identityBlocksPlacement(page.identity)) { unread = page.has_more; break; }
        if (!page.has_more || page.next_offset === null) break;
        offset = page.next_offset;
      }
      finish(skipped ? (placed || already ? "partial" : "nothing") : placed || already ? "complete" : "nothing");
    } catch (error) {
      if (!live()) { stopped(); return; }
      const failure = error instanceof Error ? error : new Error(String(error));
      finish("failed", { error: failure });
      if (failure instanceof SourceReadError) onFailure(failure);
    } finally {
      if (bulkToken.current === token) setBulk(null);
    }
  };
  return { bulk, outcomes, setOutcomes, setOutcome, stopBulk, runBulk };
}
