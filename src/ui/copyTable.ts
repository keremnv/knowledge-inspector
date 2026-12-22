/**
 * The copy table (docs/DECISIONS.md, 2026-11-28 "Prose cleanup"): every sentence
 * the Source interface says, what it becomes, where, and its details sentence.
 * Read from the code (file and component in `where`), not from the older
 * inventory. Shown on the controls gallery (/controls#copy).
 *
 * Kept as the record, so the words can be come back to:
 * - Kerem approved every row as proposed on COPY_APPROVED, including the
 *   suggestions on rows with a question.
 * - Applying a row sets `applied` (the change that applied it). `current` keeps
 *   the words as they were, so the row still says what changed.
 * - A later change of words updates `proposed` (or `details`) and adds a line to
 *   `revised`, with its date and why.
 * - New copy in the interface gets a new row; a row is never deleted. A sentence
 *   that goes keeps its row, with fate "silence".
 *
 * Kinds (DECISIONS 2026-11-26): A a standing truth, said once where its subject
 * is; B absence or normality, silence; C an exception, a short label in place
 * with its reason under a disclosure. One cause gets one label (2026-11-28).
 */

export type CopyKind = "A" | "B" | "C";
/** once: said once at `home`; label: a short label in place; silence: removed; keep: stays as it is or nearly; deferred: not in this cleanup. */
export type CopyFate = "once" | "label" | "silence" | "keep" | "deferred";

export type CopyRow = {
  id: string;
  area: string;
  /** The words today; [brackets] mark what is filled in. */
  current: string;
  /** Where it is said today: what a person sees, then the file. */
  where: string;
  kind: CopyKind;
  fate: CopyFate;
  /** The words it becomes: a label, or the sentence said once. Empty for silence. */
  proposed?: string;
  /** Where it is said afterwards, when that changes. */
  home?: string;
  /** The one sentence under a disclosure, when there is one. */
  details?: string;
  /** Something Kerem was asked to decide, beyond approving the words; approved with the row unless `revised` says otherwise. */
  question?: string;
  /** The change that put the proposed words into the interface (a pull request or commit); absent until then. */
  applied?: string;
  /** Later changes to the approved words: when, and why. */
  revised?: { date: string; note: string }[];
};

/** When Kerem approved the table as proposed. */
export const COPY_APPROVED = "2026-11-28";

/** The change that applied the first pass of the table (every row not kept as it was or left for later). */
const FIRST_PASS = "prose cleanup, PR #14";
/** Where the first pass built something slightly different from the approved row: said, so the row stays true. */
const FIRST_PASS_REVISED: Record<string, string> = {
  A7: "Capture details stay in the table list and in the empty Reader, whose only content they are.",
  R1: "The \"repeated key\" label was already there; its sentence stays as the label's hover title, which repeats it.",
  W1: "\"ties unordered\" sits beside the footer's order as its own disclosure.",
  N2: "The details sentence is one line after the tables not searched: \"search those from their own tables\".",
  I13: "A window unordered for no named cause still says \"unordered rows\".",
};

export const COPY_AREAS = [
  "standing truths",
  "why rows cannot be placed",
  "why a reference is not followed",
  "record in the Reader",
  "table info",
  "reference in the Reader",
  "referenced by",
  "rows and search",
  "find",
  "canvas",
  "failures",
  "not in this cleanup",
] as const;

export const COPY: CopyRow[] = [
  // ---------------------------------------------------------------- standing truths
  {
    id: "A1", area: "standing truths", kind: "A", fate: "once",
    current: "Connections on the canvas are references you followed or expanded. Other recorded references between these records may not be drawn.",
    where: "under the show band, and in a drawn reference's Reader (SourceReferences.tsx CANVAS_CONNECTIONS)",
    proposed: "A line is a reference you followed or kept. Other references between these records may not be drawn.",
    home: "the show band, under \"connections\"; no longer in the Reader",
  },
  {
    id: "A2", area: "standing truths", kind: "A", fate: "once",
    current: "hide connection on canvas · the recorded reference is unchanged",
    where: "hover title of \"hide connection\" and of a connection's × (SourceReferences.tsx HIDE_CONNECTION)",
    proposed: "Hiding changes only what is drawn; the recorded reference is unchanged.",
    home: "the show band, after A1; the action is just \"hide connection\"",
  },
  {
    id: "A3", area: "standing truths", kind: "A", fate: "silence",
    current: "Source grounding supports addressability, not independent factual verification or semantic endorsement.",
    where: "every record's identity details (SourceDetails.tsx RecordDetails)",
    revised: [{ date: "2026-12-22", note: "The glossary under the schema's show is gone (owner). It said: verified identity: the row is found again by its key in this capture. It says nothing about whether its values are true." }],
  },
  {
    id: "A4", area: "standing truths", kind: "A", fate: "silence",
    current: "Resolution describes this capture under the checked SQLite parent-affinity and collation rules, not independent factual verification.",
    where: "every reference's details (SourceReferences.tsx ReferenceEvidence)",
    revised: [{ date: "2026-12-22", note: "The glossary under the schema's show is gone (owner). It said: resolved: the referenced row was found in this capture, compared as SQLite compares the parent key. It says nothing about whether the link is true." }],
  },
  {
    id: "A5", area: "standing truths", kind: "A", fate: "silence",
    current: "Historical enforcement is not established.",
    where: "every declaration's details (SourceDetails.tsx DeclarationDetails)",
    revised: [{ date: "2026-12-22", note: "The glossary under the schema's show is gone (owner). It said: A declared foreign key says what the file declares, not that SQLite enforced it when the rows were written." }],
  },
  {
    id: "A6", area: "standing truths", kind: "A", fate: "silence",
    current: "Declared types are schema metadata; values can have other SQLite storage classes.",
    where: "every table's schema details (SourceDetails.tsx TableDetails)",
    revised: [{ date: "2026-12-22", note: "The glossary under the schema's show is gone (owner). It said: A column's declared type is what the schema says; each value is stored as its own class, which may differ." }],
  },
  {
    id: "A7", area: "standing truths", kind: "A", fate: "once",
    current: "Fixed capture. A new capture requires an operator restart and explicit workspace reopening.",
    where: "every \"source details\" disclosure: table list, table info, record, reference (SourceDetails.tsx CaptureDetails)",
    proposed: "This is a fixed capture of the file. To see later changes, open the file again.",
    home: "capture details, once: in the table list only",
  },
  {
    id: "A8", area: "standing truths", kind: "A", fate: "keep",
    current: "time basis · capture observation, not producer commit time",
    where: "capture details (SourceDetails.tsx CaptureDetails)",
    proposed: "captured · [time] (when the file was read, not when it was written)",
    home: "capture details, once, as A7",
  },
  {
    id: "A9", area: "standing truths", kind: "A", fate: "silence",
    current: "display text; identity is binary64 bits [hex]",
    where: "a REAL value's details (SourceValue.tsx)",
    revised: [{ date: "2026-12-22", note: "The glossary under the schema's show is gone (owner). It said: A REAL is shown rounded for reading; its exact bits are under value details." }],
  },

  // ---------------------------------------------------- why rows cannot be placed
  {
    id: "I1", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "no primary key · This table declares no primary key, so its rows have no record identity and cannot be placed or followed. Its rows can still be read in the table.",
    where: "table info, above the rows, row identity details (sourceExplain.ts identityExplanation)",
    proposed: "no primary key", home: "beside the table's name: \"evidence · no primary key\"",
    details: "Its rows have no record identity, so they cannot be placed on the canvas or followed.",
  },
  {
    id: "I2", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "computed view output · A view's rows are computed output without a record identity, so they cannot be placed. Its rows can still be read in the table.",
    where: "table info, above the rows, Reader caption \"view · computed output\", row details (sourceExplain.ts)",
    proposed: "view", home: "beside the table's name: \"link · view\"",
    details: "A view's rows are computed by its SQL and have no record identity: they cannot be placed, and a row's position holds only on its page. Where its values come from is not recorded.",
  },
  {
    id: "I3", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "primary key contains NULL · Some rows have NULL in the declared primary key, so the key does not identify each row. …",
    where: "as I1 (sourceExplain.ts)",
    proposed: "primary key has NULL", home: "beside the table's name",
    details: "Some rows have NULL in the primary key, so the key does not identify each row and none can be placed.",
  },
  {
    id: "I4", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "primary key is not a valid record identity · The declared primary key does not identify exactly one row for every value in this file. …",
    where: "as I1 (sourceExplain.ts)",
    proposed: "primary key not unique", home: "beside the table's name",
    details: "The primary key does not identify exactly one row for every value in this file, so no row can be placed.",
  },
  {
    id: "I5", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "key type unsupported · Some key values are stored as a type that cannot serve as a record identity. …",
    where: "as I1 (sourceExplain.ts)",
    proposed: "key type unsupported", home: "beside the table's name",
    details: "Some key values are stored as a class that cannot identify a record (a REAL or a BLOB), so no row can be placed.",
  },
  {
    id: "I6", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "key lookup unsupported · The primary key cannot be looked up through an index, so its rows cannot be checked one by one. …",
    where: "as I1 (sourceExplain.ts)",
    proposed: "key cannot be looked up", home: "beside the table's name",
    details: "The primary key has no index to look a row up by, so rows cannot be checked one by one or placed.",
  },
  {
    id: "I7", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "identity check unsupported · The primary key could not be checked. …",
    where: "as I1 (sourceExplain.ts)",
    proposed: "key not checked", home: "beside the table's name",
    details: "The primary key could not be checked, so no row can be placed.",
  },
  {
    id: "I8", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "this session's record limit is reached · This session has handed out as many records as it can hold, so no more rows can be placed until the file is opened again. Records already placed stay. …",
    where: "as I1 (sourceExplain.ts)",
    proposed: "session record limit", home: "beside the table's name",
    details: "This session holds as many records as it can; no more can be placed until the file is opened again. Records already placed stay.",
  },
  {
    id: "I9", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "key verification incomplete · too large to verify within its limits · Checking every key of this table did not finish within its limits, so its rows cannot be placed in this session. …",
    where: "as I1 (sourceExplain.ts)",
    proposed: "key check too large", home: "beside the table's name",
    details: "Checking every key of this table did not finish within its limits, so its rows cannot be placed in this session.",
  },
  {
    id: "I10", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "key check cut short · Checking this table's keys was cut short by the limit of the request that needed it. Nothing was recorded; opening the table tries again.",
    where: "as I1 (sourceExplain.ts)",
    proposed: "key check cut short", home: "beside the table's name",
    details: "Checking this table's keys stopped at the limit of the read that needed it. Opening the table tries again.",
  },
  {
    id: "I11", area: "why rows cannot be placed", kind: "B", fate: "silence",
    current: "Its rows can still be read in the table.",
    where: "the end of every sentence I1–I9 (sourceExplain.ts READABLE)",
    question: "Said while the rows are on show beside it; I'd drop it everywhere.",
  },
  {
    id: "I12", area: "why rows cannot be placed", kind: "C", fate: "silence",
    current: "[cause] · rows stay on this page",
    where: "table info, under the table's key (SourceDetails.tsx TableDetails)",
    question: "The cause moves beside the table's name (I1–I10) and what follows is its details sentence; this suffix goes.",
  },
  {
    id: "I13", area: "why rows cannot be placed", kind: "C", fate: "silence",
    current: "[cause] · positions apply to this page only / unordered rows · positions apply to this page only",
    where: "a line above the rows (SourceRowsView.tsx)",
    question: "Same cause, a third wording; the label beside the table's name replaces it.",
  },
  {
    id: "I14", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "canvas placement unavailable · [cause] · this page only",
    where: "the Reader, where \"show on canvas\" would be (SourceFieldControls.tsx SourceUnplaceable)",
    proposed: "[cause label]", home: "the Reader's caption: \"row 3 · view\"",
    details: "As the cause's own details sentence (I1–I10).",
  },
  {
    id: "I15", area: "why rows cannot be placed", kind: "C", fate: "silence",
    current: "No registered source handle. This selection is local to this window; its position is not a persistent record identity. (+ Computed output; lineage not recorded.)",
    where: "a row's identity details when it has no record identity (SourceDetails.tsx RecordDetails)",
    question: "Said by the cause label and its details sentence (I14); this paragraph goes.",
  },
  {
    id: "I16", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "row [n] · this page only",
    where: "the Reader's caption for a row without a record identity (SourceWorkspace.tsx readerCaption)",
    proposed: "row [n] · [cause label]",
  },
  {
    id: "I17", area: "why rows cannot be placed", kind: "C", fate: "label",
    current: "This file declares no primary keys and no foreign keys. Its tables can be read, but records cannot be placed on the canvas or followed through declared references. This describes the recorded constraints only, not whether the data relates.",
    where: "a note over the canvas (SourceWorkspace.tsx declarationNote; also the \"no primary keys\" and \"no foreign keys\" forms)",
    proposed: "no primary keys · no foreign keys", home: "the table list's caption: \"34 tables · no primary keys · no foreign keys\"",
    details: "No record can be placed or followed. This describes what the file declares, not whether its data relates.",
  },

  // --------------------------------------------- why a reference is not followed
  ...([
    ["F1", "This foreign key references columns that do not uniquely identify a parent record.", "parent not unique", "The columns it references do not identify one parent record, so it is not followed."],
    ["F2", "This foreign key names a parent table that is not in this file.", "parent table missing", "The table it names is not in this file, so it is not followed."],
    ["F3", "This foreign key names a parent that is not a table.", "parent is not a table", "It names a view or other object, not a table, so it is not followed."],
    ["F4", "This foreign key leaves out its parent columns, and the parent's primary key has a different number of columns.", "key length mismatch", "It leaves out its parent columns, and the parent's primary key has a different number of columns, so it is not followed."],
    ["F5", "This foreign key names a column that does not exist.", "column missing", "It names a column that does not exist, so it is not followed."],
    ["F6", "This foreign key names the same parent column more than once.", "repeated parent column", "It names the same parent column more than once, so it is not followed."],
    ["F7", "This foreign key's recorded column order is malformed.", "column order malformed", "Its recorded column order cannot be read, so it is not followed."],
    ["F8", "The parent column's text comparison could not be determined, so matches cannot be checked.", "parent comparison unknown", "How the parent column compares text could not be determined, so matches cannot be checked and it is not followed."],
    ["F9", "The parent key's text comparison differs from its column's, so matches cannot be checked reliably.", "parent comparison differs", "The parent key compares text differently from its column, so matches cannot be checked reliably and it is not followed."],
    ["F10", "This foreign key declaration could not be verified, so it is not followed.", "declaration not verified", "This declaration could not be verified, so it is not followed."],
  ] as const).map(([id, current, proposed, details]): CopyRow => ({
    id, area: "why a reference is not followed", kind: "C", fate: "label", current,
    where: "table info, a reference's Reader, referenced by (sourceExplain.ts declarationExplanation)",
    proposed, home: "beside the declaration, in place of \"[status] declaration\"", details,
  })),
  {
    id: "F11", area: "why a reference is not followed", kind: "C", fate: "silence",
    current: "It stays listed as recorded; it is not followed. / No count, and its rows are not followed.",
    where: "after F1–F10 in table info and referenced by (SourceDetails.tsx, SourceReferences.tsx)",
    question: "\"not followed\" moves into each details sentence once; these suffixes go.",
  },
  {
    id: "F12", area: "why a reference is not followed", kind: "C", fate: "label",
    current: "[status] declaration (e.g. \"invalid_declaration declaration\")",
    where: "the small label on a declaration in table info (SourceDetails.tsx)",
    proposed: "[cause label from F1–F10]",
    details: "The code stays under details: \"declaration check · [status] · [reason]\".",
  },

  // ---------------------------------------------------------- record in the Reader
  {
    id: "R1", area: "record in the Reader", kind: "C", fate: "label",
    current: "This key appears more than once in this object; each is shown as recorded.",
    where: "hover title on a repeated JSON key (SourceJson.tsx)",
    proposed: "repeated key", home: "beside the key",
    details: "This key appears more than once in the object; each is shown as recorded.",
    question: "A reason said only in a title today; under \"disclosures only\" it needs a label.",
  },
  {
    id: "R2", area: "record in the Reader", kind: "C", fate: "keep",
    current: "nonfinite REAL",
    where: "a REAL value that is NaN or infinite (SourceValue.tsx)",
    proposed: "not a finite number",
  },
  {
    id: "R3", area: "record in the Reader", kind: "C", fate: "keep",
    current: "BLOB · [n] bytes · preview only",
    where: "a BLOB value (SourceValue.tsx)",
    proposed: "BLOB · [n] bytes · preview",
  },
  {
    id: "R4", area: "record in the Reader", kind: "A", fate: "silence",
    current: "not a complete recoverable value",
    where: "a BLOB's details (SourceValue.tsx)",
    question: "\"preview\" (R3) already says it.",
  },
  {
    id: "R5", area: "record in the Reader", kind: "C", fate: "keep",
    current: "digest not computed",
    where: "a BLOB's details when no SHA-256 was computed (SourceValue.tsx)",
    proposed: "SHA-256 not computed",
  },
  {
    id: "R6", area: "record in the Reader", kind: "B", fate: "keep",
    current: "declared type · [type] / not declared / metadata unavailable",
    where: "value details, per column (SourceDetails.tsx RecordDetails)",
    proposed: "declared type · [type] / none / unavailable",
  },
  {
    id: "R7", area: "record in the Reader", kind: "B", fate: "keep",
    current: "verified rows · not established",
    where: "identity details (SourceDetails.tsx Identity)",
    proposed: "verified rows · not checked",
  },

  // ------------------------------------------------------------------- table info
  {
    id: "T1", area: "table info", kind: "B", fate: "silence",
    current: "references · none declared",
    where: "table info, when a table declares no foreign key (SourceDetails.tsx TableDetails)",
  },
  {
    id: "T2", area: "table info", kind: "B", fate: "silence",
    current: "row count · not computed",
    where: "schema details (SourceDetails.tsx TableDetails)",
  },
  {
    id: "T3", area: "table info", kind: "B", fate: "silence",
    current: "default SQL · not declared",
    where: "schema details, per column (SourceDetails.tsx)",
    question: "Only columns with a default would show the line.",
  },
  {
    id: "T4", area: "table info", kind: "B", fate: "keep",
    current: "NOT NULL · recorded / not recorded",
    where: "schema details, per column (SourceDetails.tsx)",
    proposed: "NOT NULL · yes / no",
  },
  {
    id: "T5", area: "table info", kind: "B", fate: "keep",
    current: "[column] · not declared (declared type)",
    where: "the columns list (SourceDetails.tsx)",
    proposed: "[column] · none",
  },
  {
    id: "T6", area: "table info", kind: "C", fate: "keep",
    current: "read unavailable · [reason]",
    where: "table info and the table panel for an unsupported table (SourceDetails.tsx, SourceWorkspace.tsx)",
    proposed: "cannot be read", details: "The reason code stays under details.",
  },
  {
    id: "T7", area: "table info", kind: "C", fate: "keep",
    current: "key · metadata unavailable / column metadata unavailable / reference metadata unavailable / definition unavailable",
    where: "table info (SourceDetails.tsx)",
    proposed: "key unavailable / columns unavailable / references unavailable / definition unavailable",
  },
  {
    id: "T8", area: "table info", kind: "C", fate: "silence",
    current: "Computed output; lineage not recorded.",
    where: "a view's schema details, under its SQL (SourceDetails.tsx)",
    question: "Said once by the \"view\" details sentence (I2).",
  },
  {
    id: "T9", area: "table info", kind: "B", fate: "keep",
    current: "→ [table].(implicit key) / (target omitted)",
    where: "a declaration that names no parent columns (SourceDetails.tsx)",
    proposed: "→ [table] · its primary key",
  },

  // ------------------------------------------------------- reference in the Reader
  {
    id: "S1", area: "reference in the Reader", kind: "B", fate: "silence",
    current: "resolved",
    where: "a reference's status line when it resolves (SourceReferences.tsx REFERENCE_STATUS)",
    question: "The target record beside it says it.",
  },
  {
    id: "S2", area: "reference in the Reader", kind: "B", fate: "silence",
    current: "NULL reference · no target required",
    where: "a reference whose value is NULL (SourceReferences.tsx)",
    question: "The NULL value itself shows it.",
  },
  ...([
    ["S3", "matching row has no verified record identity", "match has no record identity", "A row matches, but it has no record identity, so it cannot be opened."],
    ["S4", "no matching record in this capture", "no matching record", "No row in this capture has the referenced key."],
    ["S5", "multiple matching records · no single target", "several matching records", "More than one row has the referenced key, so there is no single record to open."],
    ["S6", "invalid reference declaration", "declaration not verified", "As the declaration's own cause (F1–F10)."],
    ["S7", "reference could not be checked", "not checked", "The reason code stays under details."],
    ["S8", "reference check incomplete · query limit reached", "not checked · query limit", "Checking it did not finish within the query limit."],
  ] as const).map(([id, current, proposed, details]): CopyRow => ({
    id, area: "reference in the Reader", kind: "C", fate: "label", current,
    where: "a reference's status line (SourceReferences.tsx REFERENCE_STATUS)", proposed, details,
  })),
  {
    id: "S9", area: "reference in the Reader", kind: "C", fate: "keep",
    current: "unresolved parent table / unresolved column / row without a verified key / value unavailable / no matched value / unavailable",
    where: "a reference's ends and pairs (SourceReferences.tsx)",
    proposed: "parent table unknown / column unknown / no verified key / value unavailable / no match / unavailable",
  },
  {
    id: "S10", area: "reference in the Reader", kind: "B", fate: "keep",
    current: "loading child record… / loading referenced record… / loading reference…",
    where: "while a reference's ends are read (SourceReferences.tsx, SourceWorkspace.tsx)",
    proposed: "loading…",
  },
  {
    id: "S11", area: "reference in the Reader", kind: "C", fate: "keep",
    current: "coverage incomplete / coverage incomplete · declaration limit / checking declarations…",
    where: "under references and referenced by while a list is incomplete (SourceReferences.tsx DiscoveryState)",
    proposed: "list incomplete / list incomplete · declaration limit / checking…",
  },

  // ------------------------------------------------------------------ referenced by
  {
    id: "B1", area: "referenced by", kind: "C", fate: "label",
    current: "[child · columns] · [declaration sentence] No count, and its rows are not followed. · declaration [status]",
    where: "an unverified incoming declaration (SourceReferences.tsx IncomingReferences)",
    proposed: "[child · columns] · [cause label]",
    details: "As the cause's own details sentence (F1–F10).",
  },
  ...([
    ["B2", "no count · invalid declaration", "no count"],
    ["B3", "count not checked · page limit reached", "count not checked · page limit"],
    ["B4", "count unavailable · query limit reached", "count unavailable · query limit"],
    ["B5", "count unavailable · page limit reached", "count unavailable · page limit"],
    ["B6", "count unavailable · BLOB values too large to check", "count unavailable · BLOB too large"],
  ] as const).map(([id, current, proposed]): CopyRow => ({
    id, area: "referenced by", kind: "C", fate: "label", current,
    where: "an incoming group's count, the related-set chip (SourceReferences.tsx incomingCountText)", proposed,
  })),

  // -------------------------------------------------------------- rows and search
  {
    id: "W1", area: "rows and search", kind: "C", fate: "label",
    current: "ties in [column] keep no fixed order · positions apply to this page only",
    where: "a line above the rows when sorting by a column with ties (SourceRowsView.tsx)",
    proposed: "· ties unordered", home: "the footer, after the order: \"1–50 · by outcome ↑ · ties unordered\"",
    details: "Rows with the same [column] may come in a different order each time, so a position holds only on its page.",
  },
  {
    id: "W2", area: "rows and search", kind: "C", fate: "label",
    current: "filter incomplete · no absence claim / filter incomplete",
    where: "above the rows, and the empty-rows text, when a search did not finish (SourceRowsView.tsx)",
    proposed: "search incomplete",
    details: "The search did not finish, so a row not listed may still match.",
  },
  {
    id: "W3", area: "rows and search", kind: "C", fate: "label",
    current: "Narrow it: under precise lookup, search one column, or look up an exact key.",
    where: "after a search over its query limit (SourceRowsView.tsx)",
    proposed: "add a condition to narrow it",
    question: "Today it points to controls that are hidden; conditions are the way to narrow now.",
  },
  {
    id: "W4", area: "rows and search", kind: "C", fate: "keep",
    current: "Choose fewer rows per page.",
    where: "after a page too large to read (SourceRowsView.tsx)",
    proposed: "choose fewer rows per page",
  },
  {
    id: "W5", area: "rows and search", kind: "B", fate: "label",
    current: "no matches · matches case / ignores case; NULL and BLOB excluded",
    where: "the empty rows of a search (SourceRowsView.tsx)",
    proposed: "no matches",
    home: "how search matches (ignores case, NULL and BLOB not searched) said once",
    question: "Where should how search matches live? Search is its own subject, not one of the three homes. I'd put one line in table info, under \"search\".",
  },
  {
    id: "W6", area: "rows and search", kind: "B", fate: "keep",
    current: "no further matches / no referencing rows in this capture / no matches / no rows on this page",
    where: "the empty rows (SourceRowsView.tsx)",
    proposed: "no further matches / no referencing rows / no matches / no rows",
  },
  {
    id: "W7", area: "rows and search", kind: "C", fate: "label",
    current: "[n] rows with a BLOB over 1 MiB could not be checked · not listed",
    where: "above the rows of a related set (SourceRowsView.tsx)",
    proposed: "[n] not checked · BLOB over 1 MiB",
  },
  {
    id: "W8", area: "rows and search", kind: "C", fate: "label",
    current: "further rows exceed the offset limit",
    where: "under the footer (SourceRowsView.tsx)",
    proposed: "offset limit", home: "the footer, beside a greyed ›",
  },
  {
    id: "W9", area: "rows and search", kind: "C", fate: "label",
    current: "bounded results",
    where: "the footer, when a search stopped at its bound (SourceRowsView.tsx)",
    proposed: "stopped at its limit",
  },
  {
    id: "W10", area: "rows and search", kind: "A", fate: "label",
    current: "the search still looks in hidden columns",
    where: "hover title on the \"N hidden\" cell while searching (SourceRowsView.tsx)",
    proposed: "the search also looks here", home: "a muted line at the end of the hidden-columns menu",
    question: "A title-only fact today.",
  },
  {
    id: "W11", area: "rows and search", kind: "B", fate: "silence",
    current: "[table] records are named by [column] on the canvas: your choice, in this tab",
    where: "hover title on the header's \"name\" tag (SourceRowsView.tsx)",
    proposed: "named by [column]",
    question: "\"your choice, in this tab\" is true of every display setting; I'd keep only the repeat of the tag.",
  },
  {
    id: "W12", area: "rows and search", kind: "B", fate: "keep",
    current: "Canvas placement · All tables / Can place on canvas / Cannot place on canvas",
    where: "the table list's filter (SourceWorkspace.tsx)",
    proposed: "placement · all tables / can be placed / cannot be placed",
  },
  {
    id: "W13", area: "rows and search", kind: "B", fate: "keep",
    current: "No tables match. / no tables or views",
    where: "the table list (SourceWorkspace.tsx)",
    proposed: "no tables match / no tables or views",
  },

  // -------------------------------------------------------------------------- find
  {
    id: "N1", area: "find", kind: "A", fate: "silence",
    current: "Tables by name, records by any value; ignores case",
    where: "hover title on the canvas's find field (SourceGlobalFind.tsx)",
    proposed: "tables by name · records by any value · ignores case", home: "the find list's first line while it is open",
    question: "Title-only today. It may change anyway with the find's scope (roadmap 6).",
    revised: [{ date: "2026-11-29", note: "Canvas find is now scoped to placed records and connections in memory; global find left the UI (DECISIONS 2026-11-29)." }],
  },
  ...([
    ["N2", "too large to search here; use its table's filter", "not searched · too large"],
    ["N3", "its search ran out of its query limit; use its table's filter", "not searched · query limit"],
    ["N4", "a virtual table, which is not read", "not searched · virtual table"],
    ["N5", "could not be searched", "not searched"],
  ] as const).map(([id, current, proposed]): CopyRow => ({
    id, area: "find", kind: "C", fate: "silence", current,
    where: "the find list, per table not searched (SourceGlobalFind.tsx)", proposed,
    details: "Search it from its own table.",
    revised: [{ date: "2026-11-29", note: "Removed with global find; canvas find reads placed marks in memory and never skips a table (DECISIONS 2026-11-29)." }],
  })),
  {
    id: "N6", area: "find", kind: "C", fate: "silence",
    current: "could not continue: [failure]",
    where: "the find list and field (SourceGlobalFind.tsx)",
    proposed: "search stopped · [failure label]",
    revised: [{ date: "2026-11-29", note: "Removed with global find; canvas find makes no server requests (DECISIONS 2026-11-29)." }],
  },
  {
    id: "N7", area: "find", kind: "B", fate: "keep",
    current: "searching every table… / no tables or records match / no matches in the tables searched",
    where: "the find list (SourceCanvasFind.tsx, previously SourceGlobalFind.tsx)",
    proposed: "no matches",
    revised: [{ date: "2026-11-29", note: "Canvas find is instant in memory, so only \"no matches\" stays (DECISIONS 2026-11-29)." }],
  },
  {
    id: "N9", area: "find", kind: "C", fate: "silence",
    current: "the search stopped early · continue",
    where: "the find list's last option when a search stopped at its limit (SourceGlobalFind.tsx); found while applying",
    proposed: "stopped early · continue",
    revised: [{ date: "2026-11-29", note: "Removed with global find; canvas find has no request limit (DECISIONS 2026-11-29)." }],
  },
  {
    id: "N8", area: "find", kind: "C", fate: "silence",
    current: "[table] · no verified key",
    where: "a found row without a record identity (SourceWorkspace.tsx)",
    applied: "canvas find, PR #16",
    revised: [{ date: "2026-11-29", note: "Removed with global find; only verified records stand on the canvas (DECISIONS 2026-11-29)." }],
  },
  {
    id: "N10", area: "find", kind: "B", fate: "label",
    current: "records / connections / hidden (canvas find list)",
    where: "canvas find's section headers and hidden-mark tag (SourceCanvasFind.tsx)",
    proposed: "records / connections / hidden",
    applied: "canvas find, PR #16",
  },

  // ------------------------------------------------------------------------ canvas
  {
    id: "C1", area: "canvas", kind: "B", fate: "silence",
    current: "restored [n] records from the last visit",
    where: "a note over the canvas after a refresh (SourceWorkspace.tsx)",
    question: "A success: the canvas itself shows it.",
  },
  {
    id: "C2", area: "canvas", kind: "C", fate: "label",
    current: "· [n] not found in this capture · [n] cannot be placed in this session · [n] connections not restored",
    where: "the same note, when something did not come back (SourceWorkspace.tsx)",
    proposed: "restore incomplete · [n] not found · [n] cannot be placed · [n] connections not restored",
  },
  {
    id: "C3", area: "canvas", kind: "C", fate: "label",
    current: "the canvas from your last visit could not be read yet: [failure] It is kept as it was. / start without it",
    where: "a note over the canvas when restoring fails (SourceWorkspace.tsx)",
    proposed: "restore pending · [failure label] / try again / start without it",
  },
  {
    id: "C4", area: "canvas", kind: "C", fate: "label",
    current: "the linked record was not opened: [problem] / … more than one [table] row has that key / the linked record was not found: no [table] row has that key in this capture / the linked [table] row has no verified record identity in this session",
    where: "a note over the canvas for a record link in the address (SourceWorkspace.tsx)",
    proposed: "link not opened · [problem] / link not opened · several rows have that key / link not found / linked row has no record identity",
  },
  {
    id: "C5", area: "canvas", kind: "B", fate: "keep",
    current: "restoring the canvas… / reading the schema… / choose a table to inspect",
    where: "the canvas (SourceWorkspace.tsx)",
    proposed: "restoring… / reading the schema… / choose a table to inspect",
  },
  {
    id: "C6", area: "canvas", kind: "C", fate: "keep",
    current: "Right-click takes this row off the canvas / Every row is on the canvas. Right-click takes every row of [table] off the canvas",
    where: "hover titles on a placed row and on a table in the list (SourceRowsView.tsx, SourceWorkspace.tsx)",
    proposed: "right-click takes it off the canvas",
    question: "A shortcut, not a reason, so a title may carry it; the action is also in the Reader (\"remove\"). Keep as a title?",
  },
  {
    id: "C8", area: "canvas", kind: "C", fate: "label",
    current: "the schema could not be read",
    where: "over the schema view when its read fails (SourceWorkspace.tsx); found while applying",
    proposed: "schema unavailable",
  },
  {
    id: "C7", area: "canvas", kind: "B", fate: "keep",
    current: "Back to the records on the canvas / Every table and its declared foreign keys / Push apart only what is sitting on top of something else / Put back what separate displaced",
    where: "hover titles on clear and schema (SourceWorkspace.tsx); separate and undo separate removed 2026-12-01",
    question: "Titles that describe canvas chrome; I'd keep them, lowercase.",
    revised: [{ date: "2026-12-01", note: "separate and undo separate removed from the Source toolbar (deferred to presentation/layout research); only clear and schema titles remain." }],
  },
  {
    id: "C9", area: "canvas", kind: "C", fate: "label",
    current: "all hidden · show all",
    where: "the records canvas when show hides every placed record (SourceWorkspace.tsx); new with the canvas stability fixes",
    proposed: "all hidden · show all",
    question: "New: the canvas used to go blank with no way back but the show band. A label and one action; approve the words?",
  },

  // ---------------------------------------------------------------------- failures
  ...([
    ["E1", "The source service is busy with another read. Nothing on the canvas changed; try again.", "service busy", "It was busy with another read; nothing changed."],
    ["E2", "This source session has ended, so reads have stopped.", "session ended", "Reads have stopped; the steps to continue follow."],
    ["E3", "The private capture of the file is missing, changed or unreadable, so reads have stopped.", "capture unavailable", "The private copy of the file is missing, changed or unreadable, so reads have stopped."],
    ["E4", "The source service answered for a different session, capture or record than this page holds, so reads have stopped.", "different session answered", "The service answered for a session, capture or record this page does not hold, so reads have stopped."],
    ["E5", "The source service describes its session in a form this page cannot read. Use the page the service itself prints.", "service not readable", "Open the address the service prints."],
    ["E6", "The source service did not answer. Nothing on the canvas changed. Check that it is still running, then try again.", "service not answering", "Check that it is still running; nothing changed."],
    ["E7", "The source service could not complete this read. Nothing on the canvas changed. Its terminal may say why; try again.", "service error", "Its terminal may say why; nothing changed."],
    ["E8", "These rows are too large to read in one page. Choose fewer rows per page.", "page too large", "Choose fewer rows per page."],
    ["E9", "This read did not finish within the query limit, so nothing is claimed about what it did not reach.", "query limit reached", "Nothing is claimed about what it did not reach."],
    ["E10", "This read is not supported here.", "not supported here", ""],
    ["E11", "Not found in this capture.", "not found in this capture", ""],
    ["E12", "The source service has reached its session limit.", "session limit reached", ""],
    ["E13", "The source service returned an unexpected answer. / This read failed.", "unexpected answer / read failed", ""],
  ] as const).map(([id, current, proposed, details]): CopyRow => ({
    id, area: "failures", kind: "C", fate: "label", current,
    where: "wherever a read fails, with \"details · [code]\" (sourceExplain.ts readFailure)", proposed, details: details || undefined,
  })),
  {
    id: "E14", area: "failures", kind: "C", fate: "keep",
    current: "source reads stopped · Nothing was read from another capture or the original file, and the canvas was cleared. · To continue, restart the source service … / To continue, reload this page …",
    where: "the stopped workspace (SourceWorkspace.tsx, sourceExplain.ts stoppedRecovery)",
    proposed: "reads stopped · [E2–E4 label] · then the steps to continue, as now",
    question: "Steps to recover have to be said in full; I'd keep them as sentences.",
  },

  // ------------------------------------------------------------ not in this cleanup
  {
    id: "X1", area: "not in this cleanup", kind: "C", fate: "deferred",
    current: "keeping… [n] of [m] / kept [n] / stopped · [n] of [m] · kept [k] / [n] already on the canvas / [n] rows without a record identity · not placed / The rest of this group was not read: … / failure sentences after a run",
    where: "keep all and its outcome (SourceOutcome.tsx, SourceWorkspace.tsx)",
    question: "Hidden; decided again with keep all's rework (roadmap 11).",
  },
  {
    id: "X2", area: "not in this cleanup", kind: "A", fate: "deferred",
    current: "Literal TEXT substring, … / All primary-key components are required … / exact key lookup / press enter to filter",
    where: "precise lookup's help and prompt (SourceFind.tsx, SourceWorkspace.tsx)",
    question: "Its controls are hidden; left as is until they return.",
  },
];

// The first pass, applied: every row except those kept as they were or left for later.
for (const row of COPY) {
  if (row.fate === "deferred" || (row.fate === "keep" && !row.proposed)) continue;
  row.applied ??= FIRST_PASS;
  const note = FIRST_PASS_REVISED[row.id];
  if (note && !row.revised?.some((change) => change.note === note)) row.revised = [{ date: "2026-11-28", note }, ...(row.revised ?? [])];
}
