/**
 * Plain words for the limitation codes a person meets while placing or
 * following records. Each explains what the code means for them; the exact
 * code stays in the details where it is shown. Only the cases met in use are
 * written out; anything else falls back to the code itself.
 */
import type { SourceIdentity } from "../api/source";
import { SourceReadError } from "../api/sourceClient";

export type Explanation = { short: string; sentence: string };

/**
 * Why a table's rows cannot stand on the canvas, or null when nothing stops them yet. One cause, one label
 * (`short`, said beside the table's name), and one sentence under its disclosure (`sentence`); the copy
 * table rows I1–I10 (src/ui/copyTable.ts) hold the approved words.
 */
export function identityExplanation(identity?: SourceIdentity | null): Explanation | null {
  const reason = identity?.reason ?? "";
  switch (identity?.status) {
    case "no_declared_key":
      return { short: "no primary key", sentence: "Its rows have no record identity, so they cannot be placed on the canvas or followed." };
    case "view_table_only":
      return { short: "view", sentence: "A view's rows are computed by its SQL and have no record identity: they cannot be placed, and a row's position holds only on its page. Where its values come from is not recorded." };
    case "invalid":
      return reason === "null_primary_key_component"
        ? { short: "primary key has NULL", sentence: "Some rows have NULL in the primary key, so the key does not identify each row and none can be placed." }
        : { short: "primary key not unique", sentence: "The primary key does not identify exactly one row for every value in this file, so no row can be placed." };
    case "unsupported":
      return reason === "unsupported_identity_component"
        ? { short: "key type unsupported", sentence: "Some key values are stored as a class that cannot identify a record (a REAL or a BLOB), so no row can be placed." }
        : reason === "identity_lookup_plan_unsupported"
          ? { short: "key cannot be looked up", sentence: "The primary key has no index to look a row up by, so rows cannot be checked one by one or placed." }
          : { short: "key not checked", sentence: "The primary key could not be checked, so no row can be placed." };
    case "budget_exceeded":
      return reason === "identity_registry_budget_exceeded"
        ? { short: "session record limit", sentence: "This session holds as many records as it can; no more can be placed until the file is opened again. Records already placed stay." }
        : { short: "key check too large", sentence: "Checking every key of this table did not finish within its limits, so its rows cannot be placed in this session." };
    case "interrupted":
      return { short: "key check cut short", sentence: "Checking this table's keys stopped at the limit of the read that needed it. Opening the table tries again." };
    default:
      return null;
  }
}

/** A table's cause: a view is always "view" (copy table I2); otherwise its identity's. */
export function tableCause(kind?: string | null, identity?: SourceIdentity | null): Explanation | null {
  return kind === "view" ? identityExplanation({ status: "view_table_only" } as SourceIdentity) : identityExplanation(identity);
}

/** Identity states that keep every row of a table off the canvas for this session. */
export function identityBlocksPlacement(identity?: SourceIdentity | null): boolean {
  return !!identity && ["no_declared_key", "view_table_only", "invalid", "unsupported", "budget_exceeded"].includes(identity.status);
}

/** A declaration's cause: its label, said beside it, and its sentence under the disclosure (copy table F1–F10). */
const DECLARATIONS: Record<string, Explanation> = {
  parent_key_not_eligible_unique_constraint: { short: "parent not unique", sentence: "The columns it references do not identify one parent record, so it is not followed." },
  missing_parent_table: { short: "parent table missing", sentence: "The table it names is not in this file, so it is not followed." },
  parent_is_not_base_table: { short: "parent is not a table", sentence: "It names a view or other object, not a table, so it is not followed." },
  implicit_parent_key_arity_mismatch: { short: "key length mismatch", sentence: "It leaves out its parent columns, and the parent's primary key has a different number of columns, so it is not followed." },
  missing_constraint_column: { short: "column missing", sentence: "It names a column that does not exist, so it is not followed." },
  duplicate_parent_target_column: { short: "repeated parent column", sentence: "It names the same parent column more than once, so it is not followed." },
  malformed_component_order: { short: "column order malformed", sentence: "Its recorded column order cannot be read, so it is not followed." },
  parent_collation_unavailable: { short: "parent comparison unknown", sentence: "How the parent column compares text could not be determined, so matches cannot be checked and it is not followed." },
  implicit_pk_collation_differs_from_column: { short: "parent comparison differs", sentence: "The parent key compares text differently from its column, so matches cannot be checked reliably and it is not followed." },
};
const UNVERIFIED: Explanation = { short: "declaration not verified", sentence: "This declaration could not be verified, so it is not followed." };

/** A declaration's validation reason as its label and sentence; the code itself stays in the details. */
export function declarationCause(reason?: string | null): Explanation {
  return (reason && DECLARATIONS[reason]) || UNVERIFIED;
}
/** The sentence alone (keep all's outcome still uses it). */
export function declarationExplanation(reason?: string | null): string {
  return declarationCause(reason).sentence;
}

/** A failed placement or expansion, in a person's words. */
export function failureSentence(error: Error): string {
  if (error instanceof SourceReadError) {
    if (error.busy) return "The source service was busy. Nothing more was placed; try again.";
    if (error.status === 0) return "The source service did not answer. Nothing more was placed; run it again once the service answers.";
    if (error.status >= 500 && !error.stopsContext) return "The source service could not complete the read. Nothing more was placed; run it again.";
    if (error.code === "source_query_budget_exceeded") return "Reading the next rows did not finish within the query limit.";
    if (error.code === "source_page_budget_exceeded" || error.code === "source_response_budget_exceeded") return "The next rows were too large to read in one page.";
    if (error.code === "source_context_mismatch" || error.code === "source_reference_mismatch") return "The rows read did not match this capture, so none of that page was placed.";
  }
  return "Reading the rows failed.";
}

/**
 * What a person can do about a failed read. `retry` repeats the same read once,
 * when asked: safe for any read (reads change nothing) and useful only when the
 * cause can pass (busy, unreachable, a server fault). `narrow` and `smaller` ask
 * for a different read instead. `stopped` is a context failure: no read in this
 * workspace can recover it.
 */
export type Recovery = "retry" | "narrow" | "smaller" | "none" | "stopped";
/** `label` is said where the read failed; `sentence` is its details, under a disclosure with the code (copy table E1–E13). */
export type ReadFailure = { label: string; sentence: string; recovery: Recovery; code: string | null; detail?: string };

/** A failed read in a person's words, with the recovery that fits it. The code stays for the details. */
export function readFailure(error: Error): ReadFailure {
  if (!(error instanceof SourceReadError)) return { label: "read failed", sentence: "", recovery: "none", code: null };
  const { code, status } = error;
  const detail = error.detail;
  const failure = (label: string, sentence: string, recovery: Recovery): ReadFailure => ({ label, sentence, recovery, code, detail });
  if (error.busy) return failure("service busy", "It was busy with another read; nothing changed.", "retry");
  if (error.stopsContext) {
    return status === 410 ? failure("session ended", "Reads have stopped; the steps to continue follow.", "stopped")
      : status === 503 ? failure("capture unavailable", "The private copy of the file is missing, changed or unreadable, so reads have stopped.", "stopped")
      : failure("different session answered", "The service answered for a session, capture or record this page does not hold, so reads have stopped.", "stopped");
  }
  // A session description this page cannot read: a different or newer service, not a passing fault.
  if (code === "source_invalid_context") return failure("service not readable", "Open the address the service prints.", "none");
  if (status === 0) return failure("service not answering", "Check that it is still running; nothing changed.", "retry");
  if (status >= 500 || code === "source_invalid_response") return failure("service error", "Its terminal may say why; nothing changed.", "retry");
  if (status === 413) return failure("page too large", "Choose fewer rows per page.", "smaller");
  if (status === 422 && code.includes("budget")) return failure("query limit reached", "Nothing is claimed about what it did not reach.", "narrow");
  if (status === 422) return failure("not supported here", "", "none");
  if (status === 404) return failure("not found in this capture", "", "none");
  if (status === 429) return failure("session limit reached", "", "none");
  return failure("unexpected answer", "", "none");
}

/**
 * The manual recovery from a stopped context. Nothing in the page reconnects by
 * itself: a reload asks the service for its current session, and a restarted
 * service captures the file again, starting with an empty canvas.
 */
export function stoppedRecovery(error: Error): string {
  return error instanceof SourceReadError && (error.status === 410 || error.status === 503)
    ? "To continue, restart the source service (for ki, run ki open with the file again) and open the address it prints. The new session starts with an empty canvas."
    : "To continue, reload this page: it asks the source service for its current session and reads every record again. If the service has stopped, restart it first.";
}
