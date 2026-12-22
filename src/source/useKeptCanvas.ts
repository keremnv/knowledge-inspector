import { useEffect, useState } from "react";
import type { SourceContext, SourceRecord } from "../api/source";
import { sourceContextKey, type SourceClient, type SourceReadError } from "../api/sourceClient";
import { emptySourceField, restoreSourceField, type SourceField } from "./sourceField";
import { readSourceField, writeSourceField } from "./sourceFieldMemory";
import { rereadStoredField } from "./sourceRestore";

type Restore = { reading: boolean; field?: SourceField; restored?: number; lost?: number; unplaceable?: number; lostConnections?: number; unread?: Error };

/**
 * O8.8: the canvas left on this identical capture comes back, every record and
 * connection read and verified again first. Nothing is written back until that
 * read ends, so an empty opening never erases what was kept; and a person who
 * starts placing first keeps theirs. A read that could pass (busy, unreachable,
 * a server fault, a limit) is no answer about a record: then nothing is stood,
 * nothing kept is written over, and the person chooses to try again or to start
 * without it.
 */
export function useKeptCanvas({ context, api, field, stopped, grounded, onFailure, onRead, onRestored }: {
  context: SourceContext;
  api: SourceClient;
  /** The canvas now, to keep. */
  field: SourceField;
  /** A stopped context keeps nothing. */
  stopped: boolean;
  grounded: (record: SourceRecord) => boolean;
  onFailure: (error: SourceReadError) => void;
  onRead: (record: SourceRecord) => void;
  onRestored: (field: SourceField) => void;
}) {
  const [restore, setRestore] = useState<Restore>(() => ({ reading: !!readSourceField(context) }));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const stored = readSourceField(context);
    if (!stored) return;
    const controller = new AbortController();
    void (async () => {
      const read = await rereadStoredField(api, stored, context.generation, controller.signal, onFailure);
      if (!read || controller.signal.aborted) return;
      if ("unread" in read) { setRestore({ reading: false, unread: read.unread }); return; }
      const { records, observations, unplaceable, lostConnections } = read;
      const contextKey = sourceContextKey(context);
      let { lost } = read;
      let restored: SourceField;
      try { restored = restoreSourceField(contextKey, stored, records, observations, grounded); }
      catch { restored = emptySourceField(contextKey); lost = stored.records.length; }
      for (const record of records.values()) onRead(record);
      onRestored(restored);
      setRestore({ reading: false, field: restored, restored: restored.records.length, lost, unplaceable, lostConnections });
    })();
    return () => controller.abort();
  }, [attempt]);
  // Writing back waits for the restore to end, and for a person's choice when it could not read.
  useEffect(() => {
    if (restore.reading || restore.unread || stopped) return;
    const timer = window.setTimeout(() => writeSourceField(context, field), 250);
    return () => window.clearTimeout(timer);
  }, [field, restore.reading, restore.unread, stopped, context]);
  return {
    restore,
    retry: () => { setRestore({ reading: true }); setAttempt((count) => count + 1); },
    startWithout: () => setRestore({ reading: false }),
  };
}
