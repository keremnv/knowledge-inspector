import type { SourceFKObservation, SourceRecord } from "../api/source";
import { SourceReadError, type SourceClient } from "../api/sourceClient";
import { readFailure } from "./sourceExplain";
import type { StoredSourceField } from "./sourceFieldMemory";

/** What reading a kept canvas again found: the records and connections that still hold, and how many did not. */
export type StoredFieldRead = {
  records: Map<string, SourceRecord>; observations: Map<string, SourceFKObservation>;
  lost: number; unplaceable: number; lostConnections: number;
};

/**
 * Read a kept canvas again (O8.8), every record and connection verified first.
 * A record is found by its handle when the generation is unchanged, otherwise
 * by its table and key. A read that could pass (busy, unreachable, a server
 * fault, a limit) is no answer about a record: the whole read stops and says so
 * (`unread`). A stopped context is reported to `onFailure` and answers null, as
 * an aborted read does; any other failure leaves that record or connection lost.
 */
export async function rereadStoredField(api: SourceClient, stored: StoredSourceField, generation: string, signal: AbortSignal,
  onFailure: (error: SourceReadError) => void): Promise<StoredFieldRead | { unread: Error } | null> {
  let unread: Error | null = null;
  const PASSING = new Error("a read that could pass");
  /** One read: a stopped context stops the workspace; a passing failure stops the restore; anything else is no answer. */
  const attempt = async <T,>(read: () => Promise<T>): Promise<T | null> => {
    try { return await read(); } catch (error) {
      if (error instanceof SourceReadError && error.stopsContext) { onFailure(error); throw error; }
      if (error instanceof SourceReadError && ["retry", "narrow", "smaller"].includes(readFailure(error).recovery)) { unread = error; throw PASSING; }
      return null;
    }
  };
  const records = new Map<string, SourceRecord>(), observations = new Map<string, SourceFKObservation>();
  let lost = 0, unplaceable = 0, lostConnections = 0;
  try {
    for (const entry of stored.records) {
      let found: SourceRecord | null = null, keyless = false;
      if (stored.generation === generation) found = await attempt(() => api.record(entry.recordId, signal));
      if (!found && entry.key.every((cell) => (cell.storage_class === "integer" || cell.storage_class === "text") && "exact" in cell)) {
        const key = entry.key.map((cell) => ({ column: cell.column, storage_class: cell.storage_class as "integer" | "text", exact: (cell as { exact: string }).exact }));
        const row = (await attempt(() => api.search(entry.table, { mode: "primary_key", key }, 1, 0, signal)))?.rows[0];
        // Found by its key, but its table's rows have no record identity in this session.
        keyless = !!row && !row.record_id;
        found = row?.record_id ? await attempt(() => api.record(row.record_id!, signal)) : null;
      }
      if (signal.aborted) return null;
      if (found && found.name === entry.table && JSON.stringify(found.grounding.key) === JSON.stringify(entry.key)) records.set(entry.elementId, found);
      else if (keyless) unplaceable += 1;
      else lost += 1;
    }
    for (const reference of stored.references) {
      const child = records.get(reference.child), parent = records.get(reference.parent);
      const observation = child && parent ? await attempt(() => api.reference(child.record_id, reference.declarationId, signal)) : null;
      if (signal.aborted) return null;
      if (observation?.status === "resolved" && observation.parent?.record_id === parent?.record_id) observations.set(reference.elementId, observation);
      else lostConnections += 1;
    }
  } catch (error) {
    if (error === PASSING && !signal.aborted && unread) return { unread };
    return null; // or the context stopped, and the workspace says so
  }
  return { records, observations, lost, unplaceable, lostConnections };
}
