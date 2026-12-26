import { useEffect, useRef, useState } from "react";
import type { SourceCell } from "../api/source";
import { SourceReadError, type SourceClient } from "../api/sourceClient";
import { readFailure } from "./sourceExplain";
import { sourceRecordLink } from "./sourcePresentation";

/**
 * A record asked for by the address (`?record_table=&record_key=`), followed
 * once per page load, when `ready`: looked up only by the exact primary-key
 * search, then handed to `onFound`. A key that matches no verified row opens
 * nothing and says so (`note`). `retry` is there only when the lookup was
 * refused for a reason that can pass.
 */
export function useRecordLink({ api, ready, onFound }: {
  api: SourceClient; ready: boolean; onFound: (record: { recordId: string; table: string; key: SourceCell[] }) => void;
}): { note: string | null; retry: (() => void) | null } {
  const [asked] = useState(() => sourceRecordLink(window.location.search));
  const [note, setNote] = useState<string | null>(() => asked && "problem" in asked ? `link not opened · ${asked.problem}` : null);
  const [again, setAgain] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const followed = useRef(false);
  useEffect(() => {
    if (!asked || !("link" in asked) || followed.current || !ready) return;
    followed.current = true; setAgain(false);
    const { table, key } = asked.link;
    const controller = new AbortController();
    let settled = false;
    (async () => {
      try {
        const page = await api.search(table, { mode: "primary_key", key }, 2, 0, controller.signal);
        settled = true;
        const exact = page.rows.filter((item) => item.key.length === key.length && item.key.every((cell, index) =>
          cell.column === key[index].column && cell.storage_class === key[index].storage_class &&
          "exact" in cell && cell.exact === key[index].exact));
        if (page.name !== table || exact.length !== 1) {
          setNote(exact.length ? "link not opened · several rows have that key" : "link not found");
          return;
        }
        const found = exact[0];
        if (!found.record_id) { setNote("linked row has no record identity"); return; }
        onFound({ recordId: found.record_id, table, key: found.key });
        setNote(null);
      } catch (error) {
        if (controller.signal.aborted) return;
        setNote(`link not opened · ${readFailure(error instanceof Error ? error : new Error(String(error))).label}`);
        if (error instanceof SourceReadError && readFailure(error).recovery === "retry") { followed.current = false; setAgain(true); }
      }
    })();
    // A lookup abandoned before it answered (an effect run again, as React's
    // development mode does) has not followed the link: the next run asks again.
    return () => { if (!controller.signal.aborted) { controller.abort(); if (!settled) followed.current = false; } };
  }, [ready, attempt]);
  return { note, retry: again ? () => { setNote(null); setAttempt((count) => count + 1); } : null };
}
