/**
 * What a person is looking at in the Source workspace, and every way it changes.
 *
 * Plain data and plain functions: each change takes the state and gives back
 * the next. Nothing here reads a source, draws, moves focus or knows a
 * framework. `SourceWorkspace.tsx` does those and calls these, so what an
 * action means can be read, and tested, in one place.
 *
 * The state has two halves. `at` is where the person is: the table and the
 * Reader subject, with how the table is narrowed, sorted and paged. It is kept
 * whole for Back. `canvas` is what they have put on the canvas and how they
 * see it. Back never touches that: going back does not undo work.
 */
import type { SourceCell, SourceFKDeclaration, SourceFKObservation, SourceIncomingCount, SourceOrder, SourceRecord, SourceRow, SourceSearchRequest } from "../api/source";
import {
  adoptSourceRecords, emptySourceField, hideSourceReference, placedRecord, removeSourceRecord, showSourceReference,
  type PlacedRecord, type SourceField,
} from "./sourceField";
import { emptySourceFind, type SourceFindDraft } from "./sourceFindDraft";
import type { Relation } from "./sourceRelations";

/** Rows in a table window until a person chooses otherwise. */
export const PAGE = 50;
/** Steps kept for Back. */
const HISTORY = 50;

export type Dock = "tables" | "reader";
export type RecordSubject = Pick<PlacedRecord, "recordId" | "table" | "key">;
export type ObservationSubject = { childId: string; declarationId: string; observationId: string };
/** What it takes to open a thing of a reading in the Reader. */
export type ThingSubject = { concept: string; id: string; name: string };
/** The rows of a child table that reference one record. The count is the Reader's, from this same capture; the rows are read anew. */
export type IncomingSubject = { parent: RecordSubject; declaration: SourceFKDeclaration; count: SourceIncomingCount };

/** Which column names each table's records (O17), as the person chose it. */
export type SourceNaming = Readonly<Record<string, string>>;
/** What the canvas draws (O8.10): connections, and each table's records. `namedAtRest` is the schema's own "names" toggle (O12). */
export type SourceShow = { connections: boolean; hiddenTables: string[]; namedAtRest?: boolean };
/** Schema names are on unless turned off (O12, 2026-10-25). */
export const schemaNamed = (show: SourceShow) => show.namedAtRest ?? true;

export type Place = {
  /** The table on show and its window. `window` counts reads asked for: a person asking again reads again. */
  browse: { relation: Relation | null; offset: number; limit: number; window: number };
  /** Whether the tables panel shows the catalogue rather than the table. */
  catalogueVisible: boolean;
  /** What the filter controls hold, submitted or not. */
  draft: SourceFindDraft;
  /** undefined: every row. null: a filter being written. Otherwise the filter in force. */
  search: SourceSearchRequest | null | undefined;
  searchPage: { offset: number; limit: number };
  sort: SourceOrder | null;
  incoming: IncomingSubject | null;
  /** The Reader's subject, in this order of precedence: a thing, a connection, a record by its handle, a row of the table. */
  thing: ThingSubject | null;
  observation: ObservationSubject | null;
  record: RecordSubject | null;
  row: SourceRow | null;
  readerOpen: boolean;
  /** The dock opened or used last: the other gives way when there is not room for both. */
  primary: Dock;
  /** Which level the tables panel shows: the source's tables or a reading of them. */
  level: "tables" | "reading";
};

export type CanvasState = {
  /** The records placed, where they stand and what joins them. */
  field: SourceField;
  /** Set by the first placement and kept, so the last removal can be seen to leave. */
  drawn: boolean;
  show: SourceShow;
  /** The definitions' canvas is in view rather than the records'. */
  schemaView: boolean;
  /** The definitions as marks, once read, and the one selected. */
  schema: SourceField | null;
  schemaSelected: string | null;
  /** A mark to bring into view. The token makes asking twice two requests. */
  reveal: { id: string; token: number } | null;
};

export type WorkspaceState = {
  at: Place;
  history: Place[];
  tablesOpen: boolean;
  canvas: CanvasState;
  /** Which column names each table's records (O17), and which columns are hidden, per table. Kept across visits; not a step. */
  naming: SourceNaming;
  hiddenColumns: Readonly<Record<string, readonly string[]>>;
};

const FIRST_PAGE = { offset: 0, limit: PAGE };

export const SHOW_EVERYTHING: SourceShow = { connections: true, hiddenTables: [] };

export function openWorkspace(context: string, kept: { naming: SourceNaming; show: SourceShow | null; schemaView: boolean }): WorkspaceState {
  return {
    at: {
      browse: { relation: null, ...FIRST_PAGE, window: 0 }, catalogueVisible: true,
      draft: emptySourceFind, search: undefined, searchPage: FIRST_PAGE, sort: null, incoming: null,
      thing: null, observation: null, record: null, row: null, readerOpen: false, primary: "tables", level: "tables",
    },
    history: [], tablesOpen: true,
    canvas: { field: emptySourceField(context), drawn: false, show: kept.show ?? SHOW_EVERYTHING, schemaView: kept.schemaView,
      schema: null, schemaSelected: null, reveal: null },
    naming: kept.naming, hiddenColumns: {},
  };
}

/** A lost or mismatched context leaves nothing standing as though it were still current. */
export const stopWorkspace = (s: WorkspaceState, context: string): WorkspaceState => ({
  ...s, history: [], at: { ...s.at, observation: null, incoming: null, record: null },
  canvas: { ...s.canvas, field: emptySourceField(context), drawn: false, reveal: null },
});

/* ------------------------------------------------------------ where a person is */

const go = (s: WorkspaceState, to: Partial<Place>): WorkspaceState => ({ ...s, at: { ...s.at, ...to } });
const LEAVE_READER: Partial<Place> = { observation: null, thing: null };
const LEAD_READER: Partial<Place> = { readerOpen: true, primary: "reader" };
/** The same table read again, from the start or where it stood. */
const again = (at: Place, window: Partial<Place["browse"]> = {}) => ({ ...at.browse, ...window, window: at.browse.window + 1 });

/**
 * Note where the person is, for Back. The catalogue is a step like any other:
 * Back after choosing a table in it returns to the catalogue.
 */
export const remember = (s: WorkspaceState): WorkspaceState => ({
  ...s, history: [...s.history.slice(-(HISTORY - 1)), { ...s.at, catalogueVisible: s.at.catalogueVisible || !s.at.browse.relation }],
});

/** One Back for both panels: the Reader's subject, the table's scope, filter, sort and window, and which dock leads. */
export function goBack(s: WorkspaceState): WorkspaceState {
  const previous = s.history.at(-1);
  // A row without a handle is a place in one window, not something a fresh read can find again.
  // The view moves only if it is now something else that is read.
  return previous ? centred({ ...s, history: s.history.slice(0, -1), at: { ...previous, row: previous.row?.record_id ? previous.row : null } }, markRead(s)) : s;
}

export const openReader = (s: WorkspaceState): WorkspaceState => go(s, LEAD_READER);
export const closeReader = (s: WorkspaceState): WorkspaceState => go(s, { readerOpen: false });
export const openTables = (s: WorkspaceState): WorkspaceState => ({ ...go(s, { primary: "tables" }), tablesOpen: true });
export const closeTables = (s: WorkspaceState): WorkspaceState => ({ ...s, tablesOpen: false });
export const leadWith = (s: WorkspaceState, primary: Dock): WorkspaceState => s.at.primary === primary ? s : go(s, { primary });
export const showLevel = (s: WorkspaceState, level: Place["level"]): WorkspaceState => go(s, { level });

/** Opening the catalogue from a table is a move. */
export function openCatalogue(s: WorkspaceState): WorkspaceState {
  const from = s.at.browse.relation && !s.at.catalogueVisible ? remember(s) : s;
  return openTables(go(from, { catalogueVisible: true }));
}

/** Choose a table. The one the catalogue was opened from is returned to: the step the catalogue noted is used up, so Back does not repeat it. */
export function openTable(s: WorkspaceState, relation: Relation): WorkspaceState {
  if (s.at.browse.relation?.name === relation.name) {
    const top = s.history.at(-1), returns = top && !top.catalogueVisible && top.browse.relation?.name === relation.name;
    return { ...go(s, { catalogueVisible: false }), history: returns ? s.history.slice(0, -1) : s.history };
  }
  return go(remember(s), { ...LEAVE_READER, catalogueVisible: false, draft: emptySourceFind, search: undefined, searchPage: FIRST_PAGE,
    incoming: null, sort: null, browse: again(s.at, { relation, ...FIRST_PAGE }), row: null, record: null, readerOpen: true });
}

/** Filter the table on show, or stop. Refining a set is not a step. */
export const filterRows = (s: WorkspaceState, search: Place["search"]): WorkspaceState =>
  go(s, { ...LEAVE_READER, search, searchPage: FIRST_PAGE, incoming: null, browse: again(s.at), row: null });
export const draftFilter = (s: WorkspaceState, draft: SourceFindDraft): WorkspaceState => go(s, { draft });

/** A new order is a new table, so its window starts again at the first page. */
export const sortRows = (s: WorkspaceState, sort: SourceOrder | null): WorkspaceState =>
  go(s, { ...LEAVE_READER, sort, row: null, searchPage: { ...s.at.searchPage, offset: 0 }, browse: again(s.at, { offset: 0 }) });

/** Paging moves through the set in place: not a step. */
export const turnPage = (s: WorkspaceState, offset: number, limit: number): WorkspaceState => go(s, {
  ...LEAVE_READER, row: null, readerOpen: true,
  ...(s.at.search === undefined ? { browse: again(s.at, { offset, limit }) } : { searchPage: { offset, limit }, browse: again(s.at) }),
});

/** Whether the table on show is already the rows referencing this record through this declaration. */
export const showsReferencing = (at: Place, recordId: string, fk: SourceFKDeclaration): boolean =>
  !at.catalogueVisible && at.browse.relation?.name === fk.child_table &&
  at.incoming?.declaration.declaration_id === fk.declaration_id && at.incoming.parent.recordId === recordId;

/** Narrow the child table to the rows referencing a record. The Reader keeps the record, by its handle. */
export function openReferencing(s: WorkspaceState, incoming: IncomingSubject, child: Relation): WorkspaceState {
  const { parent, declaration: fk } = incoming;
  if (showsReferencing(s.at, parent.recordId, fk)) return openTables(s);
  return openTables(go(remember(s), {
    catalogueVisible: false, draft: emptySourceFind, search: { mode: "reference", record: parent.recordId, fk: fk.declaration_id },
    searchPage: FIRST_PAGE, incoming, sort: s.at.browse.relation?.name === fk.child_table ? s.at.sort : null,
    browse: again(s.at, { relation: child, ...FIRST_PAGE }), row: null, record: parent,
  }));
}

/** The mark of what the Reader reads, if it stands on the canvas. */
function markRead({ at, canvas: { field } }: WorkspaceState): string | null {
  if (at.thing) return null;
  if (at.observation) return field.references.find((item) => item.observation.observation_id === at.observation!.observationId)?.elementId ?? null;
  const id = at.record?.recordId ?? at.row?.record_id;
  return id ? placedRecord(field, id)?.elementId ?? null : null;
}
/** What is read now was asked for from a panel, a link or Back: it goes to the middle of the view. What is pressed on the canvas does not (`selectMark`). */
const centred = (s: WorkspaceState, before?: string | null): WorkspaceState => { const id = markRead(s); return id && id !== before ? revealMark(s, id) : s; };

const openSubject = (s: WorkspaceState, subject: Partial<Place>): WorkspaceState => centred(go(remember(s), { ...LEAVE_READER, ...subject, ...LEAD_READER }));
export const openRow = (s: WorkspaceState, row: SourceRow): WorkspaceState => openSubject(s, { row, record: null });
export const openThing = (s: WorkspaceState, thing: ThingSubject): WorkspaceState => openSubject(s, { row: null, record: null, thing });
/** Open a record by its handle. `row: "kept"` leaves the table's row selected: the record was reached from it. */
export const openRecord = (s: WorkspaceState, record: RecordSubject, row: "kept" | "cleared" = "cleared"): WorkspaceState =>
  openSubject(s, row === "kept" ? { record } : { record, row: null });
export const openObservation = (s: WorkspaceState, observation: ObservationSubject): WorkspaceState => openSubject(s, { observation });
/** The table itself in the Reader. */
export function openTableInfo(s: WorkspaceState): WorkspaceState {
  const from = s.at.row || s.at.record || s.at.observation ? remember(s) : s;
  return go(from, { ...LEAVE_READER, row: null, record: null, ...LEAD_READER });
}
/** The record the address asked for: the first place there is, with nothing before it to go back to. */
export const arriveAtRecord = (s: WorkspaceState, record: RecordSubject): WorkspaceState =>
  go(s, { ...LEAVE_READER, record, row: null, ...LEAD_READER });

/* ------------------------------------------------------------------- the canvas */

const onCanvas = (s: WorkspaceState, to: Partial<CanvasState>): WorkspaceState => ({ ...s, canvas: { ...s.canvas, ...to } });
const revealing = (s: WorkspaceState, id: string) => ({ id, token: (s.canvas.reveal?.token ?? 0) + 1 });

/** Change what is placed. Taking the last record off leaves the canvas drawn, so it can be seen to go. */
export const changeField = (s: WorkspaceState, change: (field: SourceField) => SourceField): WorkspaceState =>
  onCanvas(s, { field: change(s.canvas.field) });
export const markDrawn = (s: WorkspaceState): WorkspaceState => s.canvas.drawn ? s : onCanvas(s, { drawn: true });
export const revealMark = (s: WorkspaceState, id: string): WorkspaceState => onCanvas(s, { reveal: revealing(s, id) });
/** Bring a record into view, if it stands. */
export function revealRecord(s: WorkspaceState, recordId: string): WorkspaceState {
  const placed = placedRecord(s.canvas.field, recordId);
  return placed ? revealMark(s, placed.elementId) : s;
}

export const showOnCanvas = (s: WorkspaceState, show: SourceShow): WorkspaceState => onCanvas(s, { show });
const unhide = (show: SourceShow, tables: readonly string[]): SourceShow =>
  show.hiddenTables.some((table) => tables.includes(table)) ? { ...show, hiddenTables: show.hiddenTables.filter((table) => !tables.includes(table)) } : show;

/**
 * Records a person asked to see, placed: in view, their tables shown again if
 * they were hidden, and the schema giving way to them. They are the person's
 * own from here on, so no set placement takes them back off (O8.9).
 */
export const standRecords = (s: WorkspaceState, field: SourceField, marks: string[], tables: string[]): WorkspaceState => onCanvas(s, {
  field: adoptSourceRecords(field, marks), drawn: true, show: unhide(s.canvas.show, tables), schemaView: false, reveal: revealing(s, marks[0]),
});

/**
 * One connection a person followed, drawn between its two records, all three
 * their own. Throws, as `showSourceReference` does, when it cannot stand: check
 * it against the field first.
 */
export function drawReference(s: WorkspaceState, context: string, observation: SourceFKObservation, child: SourceRecord, parent: SourceRecord,
  grounded: (record: SourceRecord) => boolean): WorkspaceState {
  const shown = showSourceReference(s.canvas.field, context, observation, child, parent, grounded);
  const ends = [child, parent].map((end) => placedRecord(shown.field, end.record_id)!.elementId);
  return onCanvas(s, { field: adoptSourceRecords(shown.field, [...ends, shown.elementId]), drawn: true, reveal: revealing(s, shown.elementId) });
}

/** A connection's removal hides only it; a record's takes it and its connections. */
export const removeMark = (s: WorkspaceState, id: string): WorkspaceState => changeField(s, (field) =>
  field.references.some((reference) => reference.elementId === id) ? hideSourceReference(field, id) : removeSourceRecord(field, id));

/** The records come back as they were kept, unless the person has already placed some. */
export const restoreField = (s: WorkspaceState, field: SourceField): WorkspaceState =>
  onCanvas(s, { field: s.canvas.field.records.length ? s.canvas.field : field, drawn: s.canvas.drawn || field.records.length > 0 });

export const viewSchema = (s: WorkspaceState, schemaView: boolean): WorkspaceState => s.canvas.schemaView === schemaView ? s : onCanvas(s, { schemaView });
export const readSchema = (s: WorkspaceState, schema: SourceField): WorkspaceState => onCanvas(s, { schema });
export const selectDefinition = (s: WorkspaceState, schemaSelected: string | null): WorkspaceState => onCanvas(s, { schemaSelected });

/** Show a mark that a hidden table, or hidden connections, keep off the canvas. */
export function unhideMark(s: WorkspaceState, id: string): WorkspaceState {
  const { field, show } = s.canvas, reference = field.references.find((item) => item.elementId === id);
  const marks = reference ? [reference.child, reference.parent] : [id];
  const next = unhide(show, field.records.filter((placed) => marks.includes(placed.elementId)).map((placed) => placed.table));
  return onCanvas(s, { show: reference && !next.connections ? { ...next, connections: true } : next });
}

/** Select a mark on the canvas, a connection, or nothing; the Reader follows. `travel` also brings it into view. */
export function selectMark(s: WorkspaceState, id: string | null, travel = false): WorkspaceState {
  const { field } = s.canvas;
  const from = go(id || s.at.row || s.at.record || s.at.observation ? remember(s) : s, LEAVE_READER);
  if (!id) return go(from, { record: null, row: null });
  const reference = field.references.find((item) => item.elementId === id);
  const record = field.records.find((item) => item.elementId === (reference ? reference.child : id));
  if (!record) return from;
  const to = go(from, { record, ...(reference ? { observation: { childId: record.recordId,
    declarationId: reference.observation.declaration.declaration_id, observationId: reference.observation.observation_id } } : { row: null }), ...LEAD_READER });
  return travel ? revealMark(to, id) : to;
}

/* ---------------------------------------------------------- how a table is shown */

/** A person names a table's records by one of its columns, or by their key (null). */
export function nameRecordsBy(s: WorkspaceState, table: string, column: string | null): WorkspaceState {
  const { [table]: _, ...rest } = s.naming;
  return { ...s, naming: column ? { ...rest, [table]: column } : rest };
}
export const hideColumn = (s: WorkspaceState, table: string, column: string): WorkspaceState =>
  ({ ...s, hiddenColumns: { ...s.hiddenColumns, [table]: [...(s.hiddenColumns[table] ?? []), column] } });
export const showColumns = (s: WorkspaceState, table: string, columns: readonly string[]): WorkspaceState =>
  ({ ...s, hiddenColumns: { ...s.hiddenColumns, [table]: (s.hiddenColumns[table] ?? []).filter((column) => !columns.includes(column)) } });

/** A record as something to open: the mark it already has, or its handle. */
export const subjectOf = (field: SourceField, recordId: string, table: string, key: SourceCell[]): RecordSubject =>
  placedRecord(field, recordId) ?? { recordId, table, key };
