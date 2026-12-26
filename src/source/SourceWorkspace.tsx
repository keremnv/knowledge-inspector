import { Data } from "../ui/Data";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SourceCell, SourceSearch, SourceContext, SourceRecordWindow, SourceRecord, SourceRow, SourceFKObservation,
  SourceFKDeclaration, SourceIncomingGroup } from "../api/source";
import { sourceClient, sourceContextKey, sourceSession, sourceGrounded, SourceReadError } from "../api/sourceClient";
import { readingClient, type ReadingBacking, type Thing } from "../api/reading";
import { BackedBy, ReadingDock, ThingDetails, useReadingCatalogue } from "./SourceReading";
import { Swap } from "../styles/Swap";
import { OverlayPanel } from "../panels/Overlay";
import { PanelBack } from "../panels/panelChrome";
import { Chip, MenuButton } from "../ui/controls";
import { TableAction, TableFooter, TableHeader, TableSearch } from "../panels/tableChrome";
import { usePresence } from "../styles/usePresence";
import { useBrowserTheme } from "../styles/useBrowserTheme";
import { useNavigationFocus } from "../panels/useNavigationFocus";
import { chromeDockVars } from "../panels/chrome";
import { designVariables } from "../design/css";
import { chromeClass, OverlayChromeProvider, OVERLAY_RANK, useDismissableLayer, useOverlayChrome } from "../panels/overlayChrome";
import { CaptureDetails, Cause, Loading, Problem, RecordDetails, TableDetails } from "./SourceDetails";
import { ReaderDisclosure } from "../panels/ReaderDisclosure";
import { SourceReaderPanel, useSourceScroll, type SourceScrollPosition } from "./SourcePanel";
import { featureShown } from "../storage";
import { SourceFind } from "./SourceFind";
import { SourceRowsView } from "./SourceRowsView";
import { BulkOutcomeNote } from "./SourceOutcome";
import { identityBlocksPlacement, identityExplanation, readFailure, stoppedRecovery, tableCause } from "./sourceExplain";
import { IncomingLedger, IncomingReferences, OutgoingReferences, ReferenceActions, ReferenceDetails, addressableReference, incomingColumns, incomingCountText, referenceName } from "./SourceReferences";
import { DISCOVERY_PAGE, useIncomingDiscovery, useOutgoingDiscovery } from "./useReferenceDiscovery";
import { sourcePresentation } from "./sourcePresentation";
import { SourceCanvas } from "./SourceCanvas";
import { sourceCarrierId, sourceSummaryId } from "./sourceScene";
import { SourcePlacement, SourceShowBand } from "./SourceFieldControls";
import { SourceCanvasFind } from "./SourceCanvasFind";
import { schemaElement, sourceSchemaField } from "./sourceSchemaField";
import { Instrument } from "../panels/Instrument";
import {
  clearSourceField, contributeSourceRecords, emptySourceField, expandSourceGroup, expansionKey, expansionShown, hideSourceReference,
  moveSourceRecords, placedRecord, placeSourceRecord, placeSourceRecords, removeSourceRecord, removeSourceTable, retractSourceExpansion,
  sourceKeyText, sourceRecordName, type PlacedRecord,
} from "./sourceField";
import { SOURCE_DOCK_MIN } from "./sourceLayout";
import { useDockLayout } from "./useDockLayout";
import { useKeptCanvas } from "./useKeptCanvas";
import { useRecordLink } from "./useRecordLink";
import { useRecordMemory } from "./useRecordMemory";
import { useSourceRead } from "./useSourceRead";
import { readSourceField, readSourceNaming, readSourceShow, sourceCameraRoom, writeSourceNaming, writeSourceShow } from "./sourceFieldMemory";
import { useFocusRequest } from "./useFocusRequest";
import { useBulkRuns } from "./useBulkRuns";
import { childRelation, declaredStructureNote, placeableTable, placedRelation, type Relation } from "./sourceRelations";
import * as state from "./workspaceState";
import { useNeighbourGlow } from "../panels/useNeighbourGlow";
import { PAGE, schemaNamed, subjectOf, type IncomingSubject, type ThingSubject } from "./workspaceState";

const FOCUS_TARGETS = {
  readerPanel: 'source-reader', tablePanel: 'source-tables',
  reader: '#source-reader > .motion-swap > .motion-swap__is [data-focus-subject]',
  table: '#source-tables .source-table-slot > .motion-swap > .motion-swap__is [data-focus-subject]',
  readerReturn: '#source-tables .motion-swap__is button[aria-pressed="true"][data-row], #source-tables .source-catalogue-heading h2, [data-overlay="source-tables"] > .ov__handle',
  tableReturn: '[data-overlay="source-tables"] > .ov__handle',
  fallback: '#source-tables .motion-swap__is [data-focus-subject], [data-overlay="source-tables"] > .ov__handle',
};
/** A Reader opened from the canvas returns to canvas find, as World does (DECISIONS 2026-11-29). */
const FIELD_FOCUS_TARGETS = {
  ...FOCUS_TARGETS,
  readerReturn: `.source-canvas-find .nodefind__input, ${FOCUS_TARGETS.readerReturn}`,
};

function Workspace({ context }: { context: SourceContext }) {
  const { hidden } = useOverlayChrome();
  const contextKey = sourceContextKey(context);
  const [presentation] = useState(() => sourcePresentation(window.location.search));
  // What the person is looking at, and the canvas they have built: plain data,
  // changed only by the named changes of `workspaceState.ts`.
  const [now, change] = useState(() => state.openWorkspace(contextKey, {
    naming: readSourceNaming(context), show: readSourceShow(context),
    // The schema is what an empty canvas shows (O12, changed 2026-10-25). It
    // gives way to the first record placed and comes back when the last one
    // leaves. A canvas about to be restored opens on its records, never on the
    // schema first.
    schemaView: !readSourceField(context),
  }));
  const { at, history, tablesOpen, naming, hiddenColumns } = now;
  const { browse, search, sort, incoming, catalogueVisible, row, readerOpen, primary, level,
    record: recordSubject, observation: observationSubject, thing: thingSubject } = at;
  const { field, show, schemaView, schema: schemaField, reveal } = now.canvas;
  const { relation } = browse;
  const [glow, toggleGlow] = useNeighbourGlow();
  /** The state now, for work that waited on a read. */
  const nowRef = useRef(now);
  nowRef.current = now;
  useEffect(() => writeSourceNaming(context, naming), [context, naming]);
  useEffect(() => writeSourceShow(context, show), [context, show]);
  const { cells: recordCells, tableRows, learnRows, rememberCells, learn, forget } = useRecordMemory();
  const nameOf = useCallback((table: string, key: SourceCell[], recordId: string | null, cells?: readonly SourceCell[]) =>
    sourceRecordName(table, key, (recordId ? recordCells.get(recordId) : undefined) ?? cells, naming[table]), [recordCells, naming]);
  const api = useMemo(() => sourceClient(context), [context]);
  const [fatal, setFatal] = useState<SourceReadError | null>(null);
  const onFailure = useCallback((error: SourceReadError) => { if (error.stopsContext) setFatal(error); }, []);
  // The readings given at startup (docs/READING_CONTRACT.md §9): the dock's second
  // level, and the things the Reader can open. One is shown at a time.
  const readingApi = useMemo(() => readingClient(context), [context]);
  const readingsLoad = useCallback((signal: AbortSignal) => readingApi.readings(signal), [readingApi]);
  // Asked once the workspace's first Source reads have answered: the service
  // refuses requests beyond its concurrent slots, and a page load already
  // fills several. A failed readings read never stops the workspace: Source's
  // own reads say when the context has gone.
  const [readingsReady, setReadingsReady] = useState(false);
  const readings = useSourceRead(readingsLoad, undefined, readingsReady);
  const [readingId, setReadingId] = useState<string | null>(null);
  const reading = readings?.data?.find((item) => item.reading_id === readingId)
    ?? readings?.data?.find((item) => item.state === "accepted") ?? readings?.data?.[0] ?? null;
  const readingCatalogue = useReadingCatalogue(readingApi, reading?.state === "accepted" ? reading.reading_id : null);
  // The thing open in the Reader, once read: its rows are what "show on canvas" places.
  const [thingRead, setThingRead] = useState<Thing | null>(null);
  const readRecord = useCallback((recordId: string, signal: AbortSignal) => api.record(recordId, signal), [api]);
  const [catalogueOffset, setCatalogueOffset] = useState(0);
  const loadOverview = useCallback((signal: AbortSignal) => api.overview(1, 0, signal), [api]);
  const overview = useSourceRead(loadOverview, onFailure, !fatal);
  const loadCatalogue = useCallback((signal: AbortSignal) => api.schema(PAGE, catalogueOffset, signal), [api, catalogueOffset]);
  const catalogue = useSourceRead(loadCatalogue, onFailure, !fatal);
  // World's catalogue search and placement filter (O8.6), over the loaded page.
  const [catalogueQuery, setCatalogueQuery] = useState("");
  const [placementFilter, setPlacementFilter] = useState<"all" | "placeable" | "other">("all");
  const shownTables = useMemo(() => (catalogue?.data?.relations ?? []).filter((item) =>
    (placementFilter === "all" || placeableTable(item) === (placementFilter === "placeable")) &&
    item.name.toLowerCase().includes(catalogueQuery.trim().toLowerCase())), [catalogue?.data, placementFilter, catalogueQuery]);
  // The schema view (O8.12): every table of the capture and its declared
  // foreign keys, on its own canvas, read whole, page after page. The record
  // canvas stays as it was underneath. With records on the canvas it is
  // entered on purpose and left with "clear" or Escape.
  const loadSchema = useCallback(async (signal: AbortSignal) => {
    const relations: Relation[] = [];
    for (let offset: number | null = 0; offset !== null;) {
      const page = await api.schema(100, offset, signal);
      relations.push(...page.relations);
      offset = page.has_more ? page.next_offset : null;
    }
    return relations;
  }, [api]);
  const schemaRead = useSourceRead(loadSchema, onFailure, !fatal);
  // What the file declares, said once at the start when it changes what can be
  // done: no keys, nothing can be placed; no references, nothing can be followed.
  const declarationNote = useMemo(() => declaredStructureNote(schemaRead?.data), [schemaRead?.data]);
  useEffect(() => { if (schemaRead?.data) change((s) => state.readSchema(s, sourceSchemaField(contextKey, schemaRead.data!))); }, [schemaRead?.data, contextKey]);
  useEffect(() => {
    if (!readingsReady && overview && catalogue && schemaRead && featureShown("readingLevel")) setReadingsReady(true);
  }, [readingsReady, overview, catalogue, schemaRead]);
  const schemaLabels = useMemo(() => new Map((schemaRead?.data ?? []).map((item) => [schemaElement(item.name), item.name])), [schemaRead?.data]);
  // "filter by …" from a column's menu: opens a new condition on that column (the nonce makes a repeat a new request).
  const [filterBy, setFilterBy] = useState<{ column: string; nonce: number } | null>(null);
  const { offset, limit } = search === undefined ? browse : at.searchPage;
  // The set on show is the rows referencing one record through one declaration.
  const referencing = search?.mode === "reference" && incoming && search.record === incoming.parent.recordId &&
    search.fk === incoming.declaration.declaration_id ? incoming : null;
  const placementOwner = useRef<{ sequence: number; controller?: AbortController }>({ sequence: 0 });
  const [placementRead, setPlacementRead] = useState<{ subject: string; pending: boolean; error?: Error } | null>(null);
  const cancelPlacement = () => {
    placementOwner.current.sequence += 1;
    placementOwner.current.controller?.abort();
    setPlacementRead(null);
  };
  const loadRows = useCallback(async (signal: AbortSignal) => {
    if (!relation || relation.read_status !== "available") return null;
    if (search === null) return null;
    const rows = search === undefined ? await api.rows(relation.name, limit, offset, signal, sort)
      : await api.search(relation.name, search, limit, offset, signal, sort);
    if (rows.name !== relation.name || rows.offset !== offset) throw new SourceReadError("source_window_mismatch", 409);
    return rows;
  }, [api, relation?.name, relation?.read_status, limit, offset, browse.window, search, sort]);
  const windowResult = useSourceRead(loadRows, onFailure, !fatal);
  const windowRows = windowResult?.data;
  const readerTable = recordSubject?.table ?? relation?.name ?? null;
  const handle = recordSubject ? recordSubject.recordId : row?.record_id;
  const grounded = useCallback((record: SourceRecord) =>
    sourceGrounded(context, record.grounding), [context]);
  // A record a follow has just read, handed to the Reader it opens in, so the same record is not read
  // twice (once to place it, once to show it). For that handle only, checked as any read is, and let go
  // once the Reader holds its record, so a retry reads again.
  const handedRecord = useRef<SourceRecord | null>(null);
  const loadRecord = useCallback(async (signal: AbortSignal) => {
    if (!handle || !readerTable) return null;
    const handed = handedRecord.current?.record_id === handle ? handedRecord.current : null;
    const record = handed ?? await api.record(handle, signal);
    if (record.record_id !== handle || record.name !== readerTable || record.grounding.table !== readerTable || !grounded(record)) {
      throw new SourceReadError("source_context_mismatch", 409);
    }
    return record;
  }, [api, handle, readerTable, grounded]);
  const recordResult = useSourceRead(loadRecord, onFailure, !fatal);
  useEffect(() => { if (recordResult?.data) rememberCells(recordResult.data); }, [recordResult?.data, rememberCells]);
  useEffect(() => { if (recordResult) handedRecord.current = null; }, [recordResult]);
  const readerRelation = recordSubject
    ? catalogue?.data?.relations.find((item) => item.name === recordSubject.table) ?? placedRelation(recordSubject.table, recordResult?.data ?? undefined)
    : relation;
  const readerRecordSubject = Boolean(row || recordSubject);
  // Placement needs the verified record in hand, read in this context.
  const record = recordResult?.data && recordResult.data.record_id === handle ? recordResult.data : null;

  // Every declared reference of the record in hand, both directions, page after
  // page (decision 4): the outgoing ones make its values ways to their records,
  // the incoming ones list what refers to it. Each direction can fail alone.
  const readOutgoing = useCallback((id: string, at: number, signal: AbortSignal) => api.outgoingReferences(id, DISCOVERY_PAGE, at, signal), [api]);
  const outgoing = useOutgoingDiscovery(record?.record_id, !fatal && !observationSubject, readOutgoing, onFailure);
  const readIncoming = useCallback(async (id: string, at: number, signal: AbortSignal) => {
    const page = await api.incomingReferences(id, DISCOVERY_PAGE, at, signal);
    if (page.groups.some((group) => group.declaration.parent_table !== readerTable)) throw new SourceReadError("source_reference_mismatch", 409);
    return page;
  }, [api, readerTable]);
  const incomingDiscovery = useIncomingDiscovery(record?.record_id, !fatal && !!record?.actions.incoming_references && !observationSubject, readIncoming, onFailure);
  const loadObservation = useCallback(async (signal: AbortSignal) => {
    if (!observationSubject) return null;
    const observation = await api.reference(observationSubject.childId, observationSubject.declarationId, signal);
    if (observation.observation_id !== observationSubject.observationId) throw new SourceReadError("source_reference_mismatch", 409);
    return observation;
  }, [api, observationSubject]);
  const observationResult = useSourceRead(loadObservation, onFailure, !fatal && !!observationSubject);
  const observation = observationResult?.data ?? null;

  // Expiry, a mismatched generation or a lost capture leaves nothing placed:
  // a stale field is never left standing as though it were still current.
  useEffect(() => {
    if (!fatal) return;
    cancelPlacement();
    setFocusRequest(null);
    change((s) => state.stopWorkspace(s, contextKey));
    forget();
  }, [fatal, contextKey]);

  const { stageRef, motionReady, layout, resizeDock } = useDockLayout({ tablesOpen, readerOpen, primary }, (dock) => change((s) => state.leadWith(s, dock)));
  const closeTables = () => change(state.closeTables);
  const browserTheme = useBrowserTheme();
  const [localTheme, setLocalTheme] = useState<"light" | "dark" | null>(null);
  const mode = localTheme ?? browserTheme;
  const dismissReader = () => {
    cancelPlacement();
    // Compact hands the one dock back to Tables: return keyboard focus to the
    // record the Reader was opened from, as the desktop return does.
    if (layout.compact && tablesOpen && document.activeElement?.closest("#source-reader")) {
      setFocusRequest(['.source-canvas-find .nodefind__input',
        '#source-tables .motion-swap__is button[aria-pressed="true"][data-row]', "#source-tables .source-table-slot .motion-swap__is h2"]);
    }
    change(state.closeReader);
  };
  useDismissableLayer(layout.reader.open && !fatal, OVERLAY_RANK.reader, dismissReader);
  useDismissableLayer(layout.tables.open && !fatal, OVERLAY_RANK.drawer, closeTables);
  const tableSubject = JSON.stringify([contextKey, catalogueVisible ? ["catalogue"] : ["table", relation?.name ?? null]]);
  const readerSubject = JSON.stringify([contextKey, thingSubject?.id ?? null, observationSubject?.observationId ?? null, readerTable, readerRecordSubject ? handle ?? ["window", browse.window, row ? windowRows?.rows.indexOf(row) : null] : "schema"]);
  const currentSubjectRef = useRef(readerSubject);
  currentSubjectRef.current = readerSubject;
  useEffect(() => {
    cancelPlacement();
    return () => { placementOwner.current.sequence += 1; placementOwner.current.controller?.abort(); };
  }, [readerSubject, fatal]);
  // Presentation memory only, bounded and scoped to this complete context.
  const scrollMemory = useRef(new Map<string, SourceScrollPosition>());
  const scrollFor = (key: string) => {
    let position = scrollMemory.current.get(key);
    if (!position) {
      position = { top: 0, left: 0 }; scrollMemory.current.set(key, position);
      if (scrollMemory.current.size > 64) scrollMemory.current.delete(scrollMemory.current.keys().next().value!);
    }
    return position;
  };
  const tableScroll = scrollFor(`table:${relation?.name}`);
  const catalogueScroll = scrollFor("catalogue");
  const readerScroll = scrollFor(readerSubject);
  const catalogueViewport = useSourceScroll(catalogueScroll);
  const targets = fatal ? { ...FOCUS_TARGETS, reader: ".source-fatal h2", table: ".source-fatal h2", fallback: ".source-fatal h2" }
    : recordSubject || observationSubject ? FIELD_FOCUS_TARGETS : FOCUS_TARGETS;
  const navigation = useNavigationFocus({ reader: fatal ? "stopped" : readerSubject, table: `${tableSubject}:${catalogueOffset}`, readerOpen: Boolean(fatal) || layout.reader.open, tablesOpen: layout.tables.open }, targets);
  // Explicit focus for a control that a removal takes away: after the navigation hook, so its effect runs later.
  const setFocusRequest = useFocusRequest();
  /** A change that leaves the Reader's subject also stops a placement on its way. */
  const move = (next: (s: state.WorkspaceState) => state.WorkspaceState) => { cancelPlacement(); change(next); };
  const changeSearch = (next: typeof search) => move((s) => state.filterRows(s, next));
  const goBack = (keyboard = false) => {
    const previous = history.at(-1);
    if (!previous) return;
    move(state.goBack);
    if (keyboard) setFocusRequest([previous.readerOpen ? FOCUS_TARGETS.reader : FOCUS_TARGETS.table]);
  };
  const choose = (item: Relation, keyboard = false) => {
    if (relation?.name === item.name) {
      change((s) => state.openTable(s, item));
      if (keyboard) setFocusRequest([FOCUS_TARGETS.table]);
      return;
    }
    move((s) => state.openTable(s, item));
    if (keyboard) { change(state.openReader); setFocusRequest([FOCUS_TARGETS.reader]); }
  };
  // Referenced by: the child table, narrowed to rows whose FK resolves to the
  // Reader's record.
  const openIncoming = (group: SourceIncomingGroup, keyboard = false) => {
    if (!record || group.declaration.validation.status !== "verified_declaration") return;
    const fk = group.declaration;
    if (!state.showsReferencing(at, record.record_id, fk)) cancelPlacement();
    change((s) => state.openReferencing(s, { parent: subjectOf(s.canvas.field, record.record_id, record.name, record.key), declaration: fk, count: group.count },
      catalogue?.data?.relations.find((item) => item.name === fk.child_table) ?? childRelation(fk.child_table)));
    if (keyboard) setFocusRequest([FOCUS_TARGETS.table]);
  };
  // A row chosen from a set opens in the Reader. With direct placement it is
  // placed; chosen from the rows referencing a record, the exact observation
  // joining it to that record is drawn, wherever the Reader has been since.
  const select = (next: SourceRow) => {
    move((s) => state.openRow(s, next));
    if (presentation.placement !== "direct" || !next.record_id) return;
    if (referencing) void drawFromSet(next.record_id, referencing);
    else setDirectRow(next.record_id);
  };
  const openThing = (subject: ThingSubject) => move((s) => state.openThing(s, subject));
  // A backing row opens at the Source level: the record itself, exactly as a record link opens it.
  const openBacking = ({ record_id: recordId, table, key }: ReadingBacking) => {
    if (recordId) move((s) => state.openRecord(s, { recordId, table, key: key as SourceCell[] }));
  };
  const shownPlaced = placedRecord(field, handle);
  // A thing on the canvas is the rows it is read from (roadmap item 9): the
  // canvas draws recorded rows, and a reading adds no marks of its own.
  const thingRows = [...new Set((thingRead?.id === thingSubject?.id ? thingRead?.backings ?? [] : [])
    .map((backing) => backing.record_id).filter((id): id is string => !!id))];
  const thingMarks = thingRows.map((id) => placedRecord(field, id)).filter((mark): mark is PlacedRecord => !!mark);
  const showThing = async () => {
    if (fatal || !thingRows.length) return;
    cancelPlacement();
    const controller = new AbortController();
    placementOwner.current.controller = controller;
    const sequence = placementOwner.current.sequence;
    const subject = readerSubject;
    const owns = () => !controller.signal.aborted && sequence === placementOwner.current.sequence && currentSubjectRef.current === subject;
    setPlacementRead({ subject, pending: true });
    try {
      const records = await Promise.all(thingRows.map((id) => api.record(id, controller.signal)));
      if (!owns()) return;
      let placed: ReturnType<typeof placeSourceRecords>;
      try { placed = placeSourceRecords(field, contextKey, records, grounded); }
      catch { throw new SourceReadError("source_record_unplaceable", 409); }
      records.forEach(learn);
      change((s) => state.standRecords(s, placed.field, placed.elementIds, records.map((record) => record.name)));
      setPlacementRead(null);
    } catch (error) {
      if (!owns()) return;
      const failure = error instanceof Error ? error : new Error(String(error));
      setPlacementRead({ subject, pending: false, error: failure });
      if (failure instanceof SourceReadError) onFailure(failure);
    }
  };
  const removeThing = () => {
    move((s) => state.changeField(s, (current) => thingMarks.reduce((next, mark) => removeSourceRecord(next, mark.elementId), current)));
    setFocusRequest(['#source-reader .motion-swap__is [data-placement="show"]', FOCUS_TARGETS.reader]);
  };
  useEffect(() => { if (windowRows) learnRows(windowRows.name, windowRows.identity); }, [windowRows, learnRows]);
  // What the table panel marks as on the canvas: each placed record's row, and
  // each table whose every row is placed.
  const placedHandles = useMemo(() => new Set(field.records.map((placed) => placed.recordId)), [field.records]);
  const wholeTables = useMemo(() => {
    const counts = new Map<string, number>();
    for (const placed of field.records) counts.set(placed.table, (counts.get(placed.table) ?? 0) + 1);
    return new Set([...counts].filter(([table, count]) => tableRows.get(table) === count).map(([table]) => table));
  }, [field.records, tableRows]);
  const tablesOnCanvas = useMemo(() => new Set(field.records.map((placed) => placed.table)), [field.records]);
  // O8.10: what the canvas draws. Hidden records stay in the field and on its
  // list; only the drawing leaves them out, with the connections drawn to them.
  const setShow = (next: (current: state.SourceShow) => state.SourceShow) => change((s) => state.showOnCanvas(s, next(s.canvas.show)));
  const shownField = useMemo(() => {
    if (show.connections && !show.hiddenTables.length) return field;
    const hidden = new Set(show.hiddenTables);
    const records = field.records.filter((placed) => !hidden.has(placed.table));
    const drawn = new Set(records.map((placed) => placed.elementId));
    return { ...field, records,
      references: show.connections ? field.references.filter((reference) => drawn.has(reference.child) && drawn.has(reference.parent)) : [],
      positions: new Map([...field.positions].filter(([id]) => drawn.has(id))),
      depth: new Map([...field.depth].filter(([id]) => drawn.has(id))) };
  }, [field, show]);
  // Every placed mark, drawn or not: what `show` hides is still on the canvas.
  // A connection is its observation's line, the pair's carrier and its count.
  const fieldMembers = useMemo(() => new Set([...field.positions.keys(),
    ...field.references.flatMap((reference) => [reference.elementId, sourceCarrierId(reference), sourceSummaryId(reference)])]),
  [field.positions, field.references]);
  const { restore, retry: retryRestore, startWithout } = useKeptCanvas({ context, api, field, stopped: !!fatal, grounded, onFailure, onRead: learn,
    onRestored: (restored) => change((s) => state.restoreField(s, restored)) });
  const link = useRecordLink({ api, ready: !restore.reading && !fatal, onFound: (found) => {
    move((s) => state.arriveAtRecord(s, found));
    if (presentation.placement === "direct") setDirectRow(found.recordId);
  } });
  const showOnCanvas = () => {
    if (!record || fatal) return;
    learnRows(record.name, record.identity);
    const placed = placeSourceRecord(field, contextKey, record, grounded);
    change((s) => state.standRecords(s, placed.field, [placed.elementId], [record.name]));
  };
  // Direct placement (the default, O1): selecting a row also places its record once
  // the verified exact read is in hand. A row without a handle stays in its table.
  const [directRow, setDirectRow] = useState<string | null>(null);
  useEffect(() => {
    if (!directRow) return;
    if (handle !== directRow || recordResult?.error) { setDirectRow(null); return; }
    if (!record) return;
    setDirectRow(null);
    showOnCanvas();
  });
  const removeMark = (elementId: string, focus?: string) => {
    move((s) => state.removeMark(s, elementId));
    if (focus) setFocusRequest([focus]);
  };
  const removeFromList = (elementId: string) => {
    removeMark(elementId, ".source-canvas");
  };
  /** Picking from canvas find (DECISIONS 2026-11-29): what hides the mark is shown again, so it can come into view. */
  const pickFromCanvasFind = (elementId: string, keyboard: boolean) => {
    move((s) => state.selectMark(state.unhideMark(s, elementId), elementId, true));
    if (keyboard) setFocusRequest([FOCUS_TARGETS.reader]);
  };
  // A right press in the tables takes a marked row's record, or every record of
  // a table, off the canvas.
  const takeOffRecord = (recordId: string) => {
    const placed = placedRecord(field, recordId);
    if (placed) removeMark(placed.elementId);
  };
  const takeOffTable = (table: string) => {
    move((s) => state.changeField(s, (current) => removeSourceTable(current, table)));
    setOutcomes((current) => new Map([...current].filter(([, outcome]) => outcome.table !== table)));
  };
  const clearCanvas = () => { move((s) => state.changeField(s, clearSourceField)); setOutcomes(new Map()); };
  const tableShown = JSON.stringify([relation?.name ?? null, search ?? null, sort]);
  const { bulk, outcomes, setOutcomes, setOutcome, stopBulk, runBulk } = useBulkRuns({
    fatal, tableShown, isPlaced: (recordId) => !!placedRecord(nowRef.current.canvas.field, recordId), onFailure,
    placed: (first) => change((s) => first ? state.revealRecord(state.markDrawn(s), first) : state.markDrawn(s)),
  });
  // Every page is checked whole before it is placed: one bad record places none.
  // What the set introduces is noted under its key, so "remove set" takes off only that.
  const contributePage = (key: string, records: SourceRecord[]) => {
    try { placeSourceRecords(emptySourceField(contextKey), contextKey, records, grounded); }
    catch { throw new SourceReadError("source_context_mismatch", 409); }
    records.forEach(learn);
    change((s) => state.changeField(s, (current) => contributeSourceRecords(current, contextKey, key, records, grounded)));
  };
  /** Every row referencing `parentId` through `fk`, each with its connection: the whole group. */
  const expandGroup = async (parentId: string, fk: SourceFKDeclaration, total: number | null) => {
    const key = expansionKey(parentId, fk.declaration_id);
    let parent: SourceRecord | null = null;
    await runBulk("expand", key, key, fk.child_table, async (offset) => {
      parent ??= await api.record(parentId);
      return api.recordWindow(fk.child_table, { mode: "reference" as const, record: parentId, fk: fk.declaration_id }, 100, offset);
    }, (page) => {
      const members = page.records.map((entry) => ({ record: entry.record, observation: entry.observation! }));
      try { expandSourceGroup(emptySourceField(contextKey), contextKey, key, parent!, members, grounded); }
      catch { throw new SourceReadError("source_reference_mismatch", 409); }
      [parent!, ...members.map((entry) => entry.record)].forEach(learn);
      change((s) => state.changeField(s, (current) => expandSourceGroup(current, contextKey, key, parent!, members, grounded)));
    }, total);
  };
  /** Take off exactly what one set placement contributed. */
  const removeSet = (key: string) => {
    move((s) => state.changeField(s, (current) => retractSourceExpansion(current, key))); setOutcome(key, null);
  };
  // A table read with verified keys, or one that should verify: the rows decide.
  const canAddAll = !!relation && !identityBlocksPlacement(windowRows?.identity) && (windowRows?.identity?.status === "verified" || placeableTable(relation));
  const blockedCause = !canAddAll && identityBlocksPlacement(windowRows?.identity) && windowRows?.ordering !== "unspecified_window_only"
    ? identityExplanation(windowRows?.identity)?.short ?? null : null;
  // The set on show in Tables: the rows referencing a record through one
  // declaration, or a table, whole or filtered. Its size is claimed only when
  // known: the group's exact count, or a whole table's verified row count.
  const setKey = !relation || search === null ? null : referencing ? expansionKey(referencing.parent.recordId, referencing.declaration.declaration_id)
    : `set:${relation.name}:${JSON.stringify(search ?? null)}`;
  const setTotal = referencing ? referencing.count.status === "exact" ? referencing.count.value : null
    : relation && search === undefined ? tableRows.get(relation.name) ?? null : null;
  /** Keep every row of the set on show on the canvas (decision 4), page after page, stoppable. */
  const keepAll = () => {
    if (!relation || !setKey) return;
    if (referencing) { void expandGroup(referencing.parent.recordId, referencing.declaration, setTotal); return; }
    const table = relation.name, request = search ?? null, key = setKey;
    void runBulk("add", key, key, table, (at) => api.recordWindow(table, request, 100, at),
      (window) => contributePage(key, window.records.map((entry) => entry.record)), setTotal);
  };
  const selectMark = (elementId: string | null) => move((s) => state.selectMark(s, elementId));

  const inspectReference = (next: SourceFKObservation) => {
    if (!record || next.child_record_id !== record.record_id) return;
    // Inspecting audits the reference: it leaves the canvas alone (decision 4).
    move((s) => state.openObservation(s, { childId: record.record_id, declarationId: next.declaration.declaration_id, observationId: next.observation_id }));
  };
  const openParent = () => {
    if (!observation || !addressableReference(observation)) return;
    const parent = observation.parent!;
    move((s) => state.openRecord(s, subjectOf(s.canvas.field, parent.record_id!, parent.name, parent.key), "kept"));
  };
  /** The record holding the reference: the other end of a connection. */
  const openChild = () => {
    if (!observation) return;
    move((s) => state.openRecord(s, subjectOf(s.canvas.field, observation.child_record_id, observation.grounding.table, observation.grounding.key), "kept"));
  };
  const showReference = async () => {
    if (!observation || !record) return;
    await placeReference(observation, record);
  };
  /** Show one addressable observation of `child` on the canvas; the parent record read, once it stands. */
  const placeReference = async (observation: SourceFKObservation, record: SourceRecord): Promise<SourceRecord | false> => {
    if (fatal || !addressableReference(observation)) return false;
    cancelPlacement();
    const controller = new AbortController();
    placementOwner.current.controller = controller;
    const sequence = placementOwner.current.sequence;
    const subject = readerSubject;
    const owns = () => !controller.signal.aborted && sequence === placementOwner.current.sequence && currentSubjectRef.current === subject;
    setPlacementRead({ subject, pending: true });
    try {
      const parent = await api.record(observation.parent!.record_id!, controller.signal);
      if (!owns()) return false;
      if (parent.name !== observation.declaration.parent_table) throw new SourceReadError("source_reference_mismatch", 409);
      if (!drawFollowed(observation, record, parent)) throw new SourceReadError("source_reference_mismatch", 409);
      setPlacementRead(null);
      return parent;
    } catch (error) {
      if (!owns()) return false;
      const failure = error instanceof Error ? error : new Error(String(error));
      setPlacementRead({ subject, pending: false, error: failure });
      if (failure instanceof SourceReadError) onFailure(failure);
      return false;
    }
  };
  /**
   * Draw one followed observation between two verified records already read.
   * False when it cannot stand, checked before the change so that a refused
   * payload is a contained read failure and never an exception while rendering.
   */
  const drawFollowed = (observation: SourceFKObservation, child: SourceRecord, parent: SourceRecord): boolean => {
    if (fatal || !addressableReference(observation)) return false;
    const draw = (s: state.WorkspaceState) => state.drawReference(s, contextKey, observation, child, parent, grounded);
    try { draw(nowRef.current); } catch { return false; }
    learn(child); learn(parent);
    change((s) => { try { return draw(s); } catch { return s; } });
    return true;
  };
  // The placement last asked for, so one that failed on the way can be asked again.
  const lastPlacement = useRef<(() => void) | null>(null);
  const drawController = useRef<AbortController | null>(null);
  /** A row chosen from the rows referencing a record: draw the exact observation joining them. */
  const drawFromSet = async (childId: string, set: IncomingSubject) => {
    lastPlacement.current = () => void drawFromSet(childId, set);
    drawController.current?.abort();
    const controller = new AbortController(), signal = controller.signal;
    drawController.current = controller;
    const subject = JSON.stringify([contextKey, null, set.declaration.child_table, childId]);
    try {
      const [child, reference, parent] = await Promise.all([api.record(childId, signal),
        api.reference(childId, set.declaration.declaration_id, signal), api.record(set.parent.recordId, signal)]);
      if (signal.aborted) return;
      if (reference.parent?.record_id !== parent.record_id || !drawFollowed(reference, child, parent)) throw new SourceReadError("source_reference_mismatch", 409);
      setPlacementRead(null);
    } catch (error) {
      if (signal.aborted) return;
      const failure = error instanceof Error ? error : new Error(String(error));
      setPlacementRead({ subject, pending: false, error: failure });
      if (failure instanceof SourceReadError) onFailure(failure);
    }
  };
  // Following an incoming group: exactly one row with a verified handle opens
  // in the Reader, its connection drawn; anything else opens in Tables.
  const handleRef = useRef(handle);
  handleRef.current = handle;
  const followController = useRef<AbortController | null>(null);
  const [following, setFollowing] = useState<string | null>(null);
  const followIncoming = async (group: SourceIncomingGroup, keyboard = false) => {
    if (!record || group.declaration.validation.status !== "verified_declaration") return;
    const fk = group.declaration, parent = record;
    if (!(group.count.status === "exact" && group.count.value === 1)) { openIncoming(group, keyboard); return; }
    followController.current?.abort();
    const controller = new AbortController();
    followController.current = controller;
    setFollowing(fk.declaration_id);
    let only: SourceRecordWindow["records"][number] | null = null;
    try {
      // The count says one; the row read establishes it: complete, exactly one, with a verified handle.
      const window = await api.recordWindow(fk.child_table, { mode: "reference", record: parent.record_id, fk: fk.declaration_id }, 2, 0, controller.signal);
      if (window.records.length === 1 && window.skipped === 0 && !window.has_more && window.records[0].observation) only = window.records[0];
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof SourceReadError && error.stopsContext) { onFailure(error); return; }
      // Otherwise Tables reads the group itself and says what failed there.
    }
    if (followController.current !== controller) return;
    followController.current = null; setFollowing(null);
    if (handleRef.current !== parent.record_id) return;
    if (!only) { openIncoming(group, keyboard); return; }
    const child = only.record;
    handedRecord.current = child;
    move((s) => state.openRecord(s, subjectOf(s.canvas.field, child.record_id, child.name, child.grounding.key)));
    if (keyboard) setFocusRequest([FOCUS_TARGETS.reader]);
    if (presentation.placement === "direct") drawFollowed(only.observation!, child, parent);
  };
  // World's reader: a value naming a disc goes to it. Here a foreign-key value
  // whose reference resolves goes to the record it names; with direct
  // placement the connection is shown on the way.
  const reachReference = async (next: SourceFKObservation) => {
    if (!record || next.child_record_id !== record.record_id || !addressableReference(next)) return;
    lastPlacement.current = () => void reachReference(next);
    const read = presentation.placement === "direct" ? await placeReference(next, record) : null;
    if (read === false) return;
    const parent = next.parent!;
    if (read) handedRecord.current = read;
    move((s) => state.openRecord(s, subjectOf(s.canvas.field, parent.record_id!, parent.name, parent.key), "kept"));
  };
  // Each FK column of a resolved reference, with every reference it takes part
  // in: one makes the value a way to its record, several offer a choice.
  const reach = useMemo(() => {
    const byColumn = new Map<string, SourceFKObservation[]>();
    for (const observation of outgoing?.items ?? []) {
      if (!addressableReference(observation)) continue;
      for (const pair of observation.declaration.pairs) {
        if (!pair.child_column) continue;
        byColumn.set(pair.child_column, [...(byColumn.get(pair.child_column) ?? []), observation]);
      }
    }
    return byColumn;
  }, [outgoing?.items]);
  // The full references list waits behind a closed disclosure, kept open once opened.
  const [referencesOpen, setReferencesOpen] = useState(false);
  const shownReference = observationSubject ? field.references.find((item) => item.observation.observation_id === observationSubject.observationId) : undefined;
  const selectedElement = observationSubject ? shownReference?.elementId ?? null : shownPlaced?.elementId ?? null;
  const activePlacement = placementRead?.subject === readerSubject ? placementRead : null;
  // World's Delete: the selected mark leaves the canvas (a connection is hidden,
  // O2). Never while typing.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // World's: Escape leaves the schema room; on the empty canvas there is no room to leave.
      if (event.key === "Escape" && schemaView && field.records.length && !event.defaultPrevented &&
          !(event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable='true'], .ov")) {
        event.preventDefault(); change((s) => state.viewSchema(s, false)); return;
      }
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      if ((event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (!selectedElement || fatal || schemaView) return;
      event.preventDefault();
      removeFromList(selectedElement);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // A table chosen on the schema opens in the Tables dock, as one chosen in the
  // catalogue does; a chosen declaration is only selected.
  const chooseSchemaMark = (elementId: string | null) => {
    change((s) => state.selectDefinition(s, elementId));
    const item = schemaRead?.data?.find((candidate) => schemaElement(candidate.name) === elementId);
    if (item) { choose(item); change(state.openTables); }
  };
  const hasRecords = field.records.length > 0;
  // Each placed record's name, by mark (O17): canvas discs and the records list.
  const recordNames = useMemo(() => new Map(field.records.map((placed) => [placed.elementId, nameOf(placed.table, placed.key, placed.recordId)])),
    [field.records, nameOf]);
  // The first record in and the last one out swap the two canvases, once any
  // remembered canvas has been read back.
  useEffect(() => { if (!restore.reading) change((s) => state.viewSchema(s, !hasRecords)); }, [hasRecords, restore.reading]);

  const counts = overview?.data?.counts;
  // The table panel shows the result of the action it offers: add all for this
  // window, or the group it is narrowed to (whichever control started it).
  const dockOutcome = setKey ? outcomes.get(setKey) : undefined;
  const setShown = !!setKey && expansionShown(field, setKey);
  const readerTitle = thingSubject ? thingSubject.concept : observationSubject ? "reference" : readerTable ?? "reader";
  const readerKey = recordSubject?.key ?? row?.key;
  // A table's or a row's cause is said beside it, in the one label it has everywhere (copy table I2, I14, I16).
  const readerCause = tableCause(readerRelation?.kind, windowRows?.identity ?? readerRelation?.identity)?.short;
  const readerCaption = thingSubject ? thingSubject.name : observationSubject ? observation ? referenceName(observation) : "loading…"
    : !readerRecordSubject ? [readerRelation?.kind, readerCause !== readerRelation?.kind ? readerCause : null].filter(Boolean).join(" · ") || undefined
    : handle && readerKey ? sourceKeyText(readerKey)
    : `row ${offset + (row ? windowRows?.rows.indexOf(row) ?? 0 : 0) + 1}${readerCause ? ` · ${readerCause}` : ""}`;
  const readerActions = thingSubject ? thingRows.length > 0 && <SourcePlacement
      placed={thingMarks.length === thingRows.length ? thingMarks[0] : null} onShow={() => void showThing()} onRemove={removeThing} />
    : observationSubject ? observationResult?.error ? null
    : observation && <ReferenceActions observation={observation} childReady={!!record} visible={!!shownReference} pending={!!activePlacement?.pending}
      onCancel={() => {
        cancelPlacement(); setFocusRequest(['#source-reader .motion-swap__is .source-reference-actions [data-reference-show]', FOCUS_TARGETS.reader]);
      }} onShow={() => void showReference()} onHide={() => {
        cancelPlacement();
        if (shownReference) change((s) => state.changeField(s, (current) => hideSourceReference(current, shownReference.elementId)));
        setFocusRequest(['#source-reader .motion-swap__is .source-reference-actions [data-reference-show]', FOCUS_TARGETS.reader]);
      }} />

    : record && readerRecordSubject ? <SourcePlacement placed={shownPlaced} onShow={showOnCanvas} onRemove={() => shownPlaced && removeMark(shownPlaced.elementId, '#source-reader .motion-swap__is [data-placement="show"]')} /> : null;
  const readerBody = thingSubject && reading ? <>{activePlacement?.error && <div className="source-placement-problem" data-placement-problem>
      <Problem error={activePlacement.error} onRetry={() => void showThing()} /></div>}
      <ThingDetails client={readingApi} reading={reading} subject={thingSubject} concepts={readingCatalogue?.data?.concepts}
        relationships={readingCatalogue?.data?.relationships} onOpen={openThing} onOpenRow={openBacking} readRecord={readRecord} onLoaded={setThingRead} /></>
    : observationSubject ? observationResult?.error ? <Problem error={observationResult.error} onRetry={observationResult.retry} />
    : observation ? <ReferenceDetails observation={observation} childReady={!!record} childError={recordResult?.error} onRetryChild={recordResult?.retry} pending={!!activePlacement?.pending} error={activePlacement?.error}
      onRetryPlacement={() => void showReference()}
      drawn={!!shownReference} ends={observation.parent?.record_id ? {
        child: nameOf(observation.grounding.table, observation.grounding.key, observation.child_record_id),
        parent: nameOf(observation.parent.name, observation.parent.key, observation.parent.record_id),
        onChild: openChild, onParent: openParent } : undefined} /> : <Loading />
    : !readerTable || !readerRelation ? <CaptureDetails context={context} />
    : !readerRecordSubject ? <TableDetails relation={readerRelation} identity={windowRows?.identity} />
    : !handle && row ? <RecordDetails row={row} relation={readerRelation} identity={windowRows?.identity} columns={windowRows?.columns} />
    : recordResult?.error ? <Problem error={recordResult.error} onRetry={recordResult.retry} />
    : record ? <>{activePlacement?.error && <div className="source-placement-problem" data-placement-problem>
      <Problem error={activePlacement.error} onRetry={() => lastPlacement.current?.()} /></div>}
    <RecordDetails row={record} record={record} relation={readerRelation} reach={reach} onReach={(observation) => void reachReference(observation)} nameOf={nameOf}>
      {reading?.state === "accepted" && <BackedBy client={readingApi} reading={reading} record={record.record_id} onOpen={openThing} />}
      {record.actions.incoming_references && <IncomingReferences groups={incomingDiscovery?.total !== null ? incomingDiscovery?.items : undefined} done={!!incomingDiscovery?.done}
        capped={incomingDiscovery?.capped} error={incomingDiscovery?.error} onRetry={incomingDiscovery?.retry} following={following}
        open={!catalogueVisible && incoming?.parent.recordId === record.record_id && relation?.name === incoming.declaration.child_table ? incoming.declaration.declaration_id : null}
        onFollow={(group, keyboard) => void followIncoming(group, keyboard)} />}
      {/* "on this disc" (O8.7) is paused by the owner: kept, not shown. */}
      {/* The complete list of declared references, both directions, statuses
          and counts (zeros included), behind a disclosure: the values above
          reach what resolves, and "referenced by" lists what leads somewhere. */}
      <ReaderDisclosure data-own-state className="source-details source-references" label="references"
        open={referencesOpen} onToggle={(event) => {
          // Only the live Reader speaks: the outgoing copy a swap keeps for its
          // exit reports its own toggles, and must not close the new one.
          if (event.currentTarget.closest(".motion-swap__was")) return;
          const open = event.currentTarget.open; if (open !== referencesOpen) setReferencesOpen(open);
        }}>
        <OutgoingReferences observations={outgoing?.total !== null ? outgoing?.items : undefined} total={outgoing?.total ?? null} done={!!outgoing?.done}
          capped={outgoing?.capped} error={outgoing?.error} onRetry={outgoing?.retry} onInspect={inspectReference} />
        {record.actions.incoming_references && <IncomingLedger groups={incomingDiscovery?.items} />}
      </ReaderDisclosure>
      </RecordDetails></> : <Loading />;
  // Presentation restoration waits for asynchronous content, not just the
  // initial loading panel. This neither starts nor authorizes a source read.
  const readerReady = observationSubject ? !!observationResult?.error || !!observation && !!(record || recordResult?.error)
    : !readerRecordSubject || !handle || !!recordResult?.error || !!record && !!outgoing && (outgoing.total !== null || !!outgoing.error) &&
      (!record.actions.incoming_references || !!incomingDiscovery && (incomingDiscovery.total !== null || !!incomingDiscovery.error));
  const canvasStyle = { left: layout.left, right: layout.right };
  const invitation = usePresence(!relation && field.records.length === 0 && !fatal && !schemaView);
  // Every placed record hidden by `show`: the canvas is not empty, so it says so and offers them back.
  const allHidden = usePresence(!fatal && !schemaView && field.records.length > 0 && shownField.records.length === 0);

  return <main {...navigation} onPointerDownCapture={() => { setFocusRequest(null); navigation.onPointerDownCapture(); }} onKeyDownCapture={(event) => {
    // A handled filter Escape is editing, not travel to the Reader subject
    // that clearing the selected row reveals. An empty filter still dismisses.
    const target = event.target as Element;
    const filtering = target.closest(".source-find");
    // Escape in a condition being built cancels that condition, and goes no further.
    const clearsFilter = event.key === "Escape" && filtering && (target.closest(".source-condition-editor") || target.matches('input[type="search"]') &&
      Boolean(at.draft.text || at.draft.column || at.draft.mode === "primary_key"));
    if (event.key !== "Escape" || clearsFilter) setFocusRequest(null);
    if ((filtering && (event.key !== "Escape" || clearsFilter)) ||
        ((event.key === "Enter" || event.key === " ") && target.closest('[aria-label="Row windows"]'))) navigation.onPointerDownCapture();
    else navigation.onKeyDownCapture(event);
  }} className={`product-shell source-workspace${schemaView ? " is-schema" : ""}${hidden ? " is-chrome-hidden" : ""}${mode === "dark" ? " is-dark" : ""}${motionReady ? " is-motion-ready" : ""}${layout.compact ? " is-compact" : ""}`} style={{ ...designVariables(schemaView ? "black" : mode), ...chromeDockVars({ tablesWidth: layout.tables.width, readerWidth: layout.reader.width }) }}>
    <header className={chromeClass("product-shell__top")}><div className="product-shell__bar">
      <span className="product-shell__workspace">Knowledge Inspector</span><span>source</span>
      <div className="product-shell__utils"><button type="button" className="product-shell__theme" onClick={() => setLocalTheme(mode === "light" ? "dark" : "light")} aria-label={`Use ${mode === "light" ? "dark" : "light"} appearance`}>{mode === "light" ? "dark" : "light"}</button></div>
    </div></header>
    <div className="source-stage" ref={stageRef}>
      <section className="source-canvas" tabIndex={-1} aria-label="Source canvas" data-unobscured={layout.canvas} data-camera-insets={JSON.stringify(layout.camera)}
        data-field-records={field.records.length} data-field-references={field.references.length} data-selected-mark={selectedElement ?? undefined}>
        {!schemaView && restore.reading && <p className="source-restore" role="status">restoring…</p>}
        {link.note && <div className="source-restore source-restore--problem" role="alert" data-record-link-problem><p>{link.note}</p>
          {link.retry && <TableAction className="source-retry" data-retry onClick={link.retry}>try again</TableAction>}</div>}
        {/* A restore that brought everything back is silent: the canvas shows it. Only what did not come back is said. */}
        {!schemaView && restore.field && restore.field === field && (restore.lost || restore.unplaceable || restore.lostConnections) ? <p className="source-restore" role="status">
          restore incomplete{restore.lost ? ` · ${restore.lost} not found` : ""}{restore.unplaceable ? ` · ${restore.unplaceable} cannot be placed` : ""}
          {restore.lostConnections ? ` · ${restore.lostConnections} ${restore.lostConnections === 1 ? "connection" : "connections"} not restored` : ""}</p> : null}
        {restore.unread && <div className="source-restore source-restore--problem" role="alert" data-restore-problem>
          <p>restore pending · {readFailure(restore.unread).label}
            <small className="source-problem__code"> · <code>{(restore.unread as SourceReadError).code}</code></small></p>
          <TableAction className="source-retry" onClick={retryRestore}>try again</TableAction>
          <TableAction onClick={startWithout}>start without it</TableAction></div>}
        {/* Both canvases stay mounted once drawn, the one not in view parked,
            as World keeps its field and its schema. */}
        {!fatal && now.canvas.drawn && <div className={`source-layer${schemaView ? " is-parked" : ""}`} inert={schemaView || undefined}>
          <SourceCanvas passThrough glow={glow} cameraRoom={sourceCameraRoom(context)} standing={!!restore.field && restore.field === field} presentation={presentation} labels={recordNames} field={shownField} members={fieldMembers} room={mode} handleName="__sourceFieldGraph" selected={selectedElement} reveal={reveal} insets={layout.camera}
          onSelect={(elementId) => selectMark(elementId)} onRemove={(elementId) => removeMark(elementId)}
          onPositions={(moved, dropped) => change((s) => state.changeField(s, (current) => moveSourceRecords(current, moved, dropped)))} /></div>}
        {!fatal && schemaField && <div className={`source-layer source-schema${schemaView ? "" : " is-parked"}`} inert={!schemaView || undefined} data-schema-tables={schemaField.records.length} data-schema-references={schemaField.references.length}>
          {/* Table names are the labels: a schema disc has no key to show. The
              schema arrives whole, so it stands rather than being born: centred,
              or framed as last left. */}
          <SourceCanvas standing room="black" fit namedAtRest={schemaNamed(show)} glow={glow} handleName="__sourceSchemaGraph" cameraRoom={`${sourceCameraRoom(context)}:schema`} presentation={presentation} labels={schemaLabels} field={schemaField}
            selected={now.canvas.schemaSelected} reveal={null} insets={layout.camera} onSelect={chooseSchemaMark} onRemove={() => {}}
            onPositions={(moved, dropped) => change((s) => s.canvas.schema ? state.readSchema(s, moveSourceRecords(s.canvas.schema, moved, dropped)) : s)} /></div>}
        {schemaView && !schemaRead?.data && <p className="source-restore" role="status">{schemaRead?.error ? "schema unavailable" : "reading the schema…"}</p>}
        {schemaView && schemaRead?.error && <div className="source-schema-problem"><Problem error={schemaRead.error} onRetry={schemaRead.retry} /></div>}
        {invitation.mounted && <div className={`source-quiet motion-layer motion-layer--fade${invitation.shown ? " is-in" : ""}`} aria-hidden={!invitation.shown} inert={!invitation.shown || undefined} style={canvasStyle}><h1 tabIndex={-1}>choose a table to inspect</h1></div>}
        {allHidden.mounted && <div className={`source-quiet motion-layer motion-layer--fade${allHidden.shown ? " is-in" : ""}`} aria-hidden={!allHidden.shown} inert={!allHidden.shown || undefined} style={canvasStyle} data-all-hidden>
          <div className="source-quiet__hidden"><p>all hidden</p><TableAction onClick={() => setShow((current) => ({ ...current, hiddenTables: [] }))}>show all</TableAction></div></div>}
        {!fatal && <Instrument>
          {!schemaView && hasRecords && <div className="instrument__group" role="group" aria-label="find">
            <SourceCanvasFind records={field.records} references={field.references} names={recordNames} cells={recordCells}
              show={show} selected={selectedElement} onPick={pickFromCanvasFind} /></div>}
          {/* World's: nothing to press on the empty canvas, whose screen the schema
              is; with records, "schema" enters it and "clear" leaves. */}
          {hasRecords && (schemaView
            ? <div className="instrument__group" role="group" aria-label="Clear focus"><button type="button" onClick={() => change((s) => state.viewSchema(s, false))} title="back to the records on the canvas">clear</button></div>
            : <div className="instrument__group" role="group" aria-label="View"><button type="button" onClick={() => change((s) => state.viewSchema(s, true))} title="every table and its declared foreign keys">schema</button></div>)}
          {schemaView ? <SourceShowBand schema glow={glow} onGlow={toggleGlow} show={show} tables={[]} onShow={setShow} />
            : hasRecords && <SourceShowBand glow={glow} onGlow={toggleGlow} show={show} tables={[...tablesOnCanvas]} onShow={setShow} />}
        </Instrument>}
      </section>
      {fatal ? <div className="source-fatal"><h2 tabIndex={-1} data-focus-subject>reads stopped</h2><Problem error={fatal} /><p data-stopped-recovery>Nothing was read from another capture or the original file, and the canvas was cleared. {stoppedRecovery(fatal)}</p></div> : <>
        <OverlayPanel id="source-tables" title="tables" open={layout.tables.open} onToggle={(open) => change(open ? state.openTables : state.closeTables)} handleWhen="closed" width={layout.tables.width} onWidthChange={(size) => resizeDock("tables", size)} minWidth={SOURCE_DOCK_MIN} maxWidth={layout.tables.maxWidth} reserve={layout.right} flush surface="panel">
          <div className="table source-dock">
          {reading && <nav className="source-levels" aria-label="level">
            <button type="button" aria-pressed={level === "tables"} data-level="tables" onClick={() => change((s) => state.showLevel(s, "tables"))}>tables</button>
            {readings!.data!.length > 1 ? readings!.data!.map((item) => <button type="button" key={item.reading_id} data-level="reading"
              aria-pressed={level === "reading" && item.reading_id === reading.reading_id} title={item.description ?? item.name}
              onClick={() => { setReadingId(item.reading_id); change((s) => state.showLevel(s, "reading")); }}>{item.name}</button>)
              : <button type="button" aria-pressed={level === "reading"} data-level="reading" title={reading.description ?? reading.name} onClick={() => change((s) => state.showLevel(s, "reading"))}>{reading.name}</button>}
          </nav>}
          {level === "reading" && reading ? <div className="source-table-slot"><Swap id={JSON.stringify([contextKey, "reading", reading.reading_id])} className="motion-swap--fill">
            <ReadingDock key={reading.reading_id} client={readingApi} reading={reading} catalogue={readingCatalogue} selected={thingSubject?.id ?? null}
              onOpen={openThing} onClose={closeTables} />
          </Swap></div> :
          <div className="source-table-slot"><Swap id={tableSubject} className="motion-swap--fill">
            {catalogueVisible ? <div className="source-table-view">
              <TableHeader className="source-catalogue-heading" title="tables" heading onClose={closeTables}
                meta={counts ? `${counts.tables} tables · ${counts.views} views${counts.unsupported_virtual_or_shadow ? ` · ${counts.unsupported_virtual_or_shadow} unsupported objects` : ""}${declarationNote ? ` · ${declarationNote.label}` : ""}` : undefined}
                subjects={history.length > 0 && <nav className="table__subjects" aria-label="table navigation"><PanelBack onBack={(event) => goBack(event.detail === 0)} /></nav>} />
              {/* The search stands where a table's filter stands: moving from the catalogue to a table keeps the panel's structure. */}
              <TableSearch value={catalogueQuery} onChange={setCatalogueQuery} label="search tables" placeholder="search tables…" clearLabel="clear" />
              <div className="table__scroll table__scroll--flow source-catalogue" {...catalogueViewport}>
                {declarationNote && <Cause label={declarationNote.label} sentence={declarationNote.sentence} data-declared-note />}
                {overview?.error && <Problem error={overview.error} onRetry={overview.retry} />}
                <div className="table__filters source-placement-filter">
                  <MenuButton label="Canvas placement" prefix="placement" value={placementFilter} onChange={setPlacementFilter} options={[
                    { value: "all", label: "all tables" }, { value: "placeable", label: "can be placed" }, { value: "other", label: "cannot be placed" }]} />
                  <span role="status">{shownTables.length} of {catalogue?.data?.relations.length ?? 0}{catalogue?.data && catalogue.data.total > catalogue.data.relations.length ? " on this page" : ""}</span></div>
                {catalogue?.error ? <Problem error={catalogue.error} onRetry={catalogue.retry} /> : catalogue?.data ? <>
                  {(catalogueQuery || placementFilter !== "all") && !shownTables.length && <p className="table__empty">no tables match</p>}
                  <div className="table__catalogue source-table-list" aria-label="table catalogue">{shownTables.map((item) => <button type="button" className="table__row" data-loaded key={item.name} aria-pressed={relation?.name === item.name} data-present={wholeTables.has(item.name) || undefined}
                    title={tablesOnCanvas.has(item.name) ? `${wholeTables.has(item.name) ? "every row is on the canvas · " : ""}right-click takes it off the canvas` : undefined}
                    onContextMenu={tablesOnCanvas.has(item.name) ? (event) => { event.preventDefault(); takeOffTable(item.name); } : undefined}
                    onClick={(event) => choose(item, event.detail === 0)}><span title={item.name}><Data>{item.name}</Data></span><span className="table__origin">{item.kind}{item.read_status === "unsupported" && " · unsupported"}</span></button>)}</div>
                  {catalogue.data.total === 0 && <p>no tables or views</p>}
                  {catalogue.data.total > PAGE && <TableFooter className="table__foot table__pager"><button type="button" disabled={catalogueOffset === 0} onClick={() => setCatalogueOffset(Math.max(0, catalogueOffset - PAGE))}>previous tables</button>
                    <span>{catalogueOffset + 1}–{catalogueOffset + catalogue.data.relations.length} of {catalogue.data.total}</span>
                    <button type="button" disabled={!catalogue.data.has_more} onClick={() => setCatalogueOffset(catalogue.data!.next_offset!)}>next tables</button></TableFooter>}
                </> : <Loading />}
                <CaptureDetails context={context} />
              </div>
              {/* World's catalogue footer: one action takes everything off the canvas. */}
              <TableFooter className="table__foot source-canvas-clear"><button type="button" disabled={!field.records.length} onClick={clearCanvas} title="Clear the canvas">clear</button></TableFooter>
            </div> : relation ? <div className="source-table-view">
              <TableHeader className="source-table-heading" title={relation.name} titleIsData heading
                meta={tableCause(relation.kind, windowRows?.identity ?? relation.identity)?.short /* the table's cause, beside its name (copy table I1–I10) */} onClose={closeTables} subjects={<nav className="table__subjects" aria-label="table navigation">
                <TableAction data-catalogue onClick={() => move(state.openCatalogue)}>tables</TableAction>
                {history.length > 0 && <PanelBack onBack={(event) => goBack(event.detail === 0)} />}
              </nav>} actions={<>
                <TableAction data-table-info onClick={() => {
                move(state.openTableInfo);
              }}>table info</TableAction></>} />
              {relation.read_status === "available" && <SourceFind filterBy={filterBy} draft={at.draft} onDraft={(draft) => change((s) => state.draftFilter(s, draft))} name={relation.name} columns={relation.columns ?? []} onEdit={() => changeSearch(null)} onSubmit={changeSearch} onClear={() => changeSearch(undefined)}
                notCompared={(windowRows as { filter?: SourceSearch["filter"] } | null | undefined)?.filter?.not_compared}
                origin={referencing && <Chip className="source-chip source-chip--origin" removeLabel="whole table" onRemove={(event) => {
                    // Widening the set is a move: Back recovers the narrowed set.
                    move((s) => state.filterRows(state.remember(s), undefined));
                    if (event.detail === 0) setFocusRequest(['#source-tables .source-table-slot .motion-swap__is .source-find input[type="search"]', FOCUS_TARGETS.table]);
                  }}>
                  {/* The set's origin, first in the sentence (World's "mentioning"); its × is World's
                      "whole relation". It stands alone for now: conditions on a related set come later. */}
                  <span data-incoming-subject>{referencing.count.status === "exact" ? incomingCountText(referencing.count) : "rows"} referencing{" "}
                    <b>{nameOf(referencing.parent.table, referencing.parent.key, referencing.parent.recordId)}</b>{" "}
                    through <Data>{incomingColumns(referencing.declaration)}</Data>{referencing.count.status !== "exact" && ` · ${incomingCountText(referencing.count)}`}</span>
                </Chip>} />}
              {relation.read_status === "available" ? search === null ? <p className="source-find-prompt" role="status">press enter to filter</p> : <SourceRowsView searching={search !== undefined} named={naming[relation.name]} name={relation.name} rows={windowRows} error={windowResult?.error} onRetry={windowResult?.retry} selected={row} placed={placedHandles} onTakeOff={takeOffRecord} order={sort} onSort={(next) => move((s) => state.sortRows(s, next))}
                onName={canAddAll ? (column) => change((s) => state.nameRecordsBy(s, relation.name, column)) : undefined}
                hidden={hiddenColumns[relation.name] ?? []}
                onHide={(column) => change((s) => state.hideColumn(s, relation.name, column))}
                onShow={(columns) => change((s) => state.showColumns(s, relation.name, columns))}
                onFilterBy={referencing ? undefined : (column) => setFilterBy((current) => ({ column, nonce: (current?.nonce ?? 0) + 1 }))}
                rowName={(item) => item.record_id ? nameOf(relation.name, item.key, item.record_id, item.cells) : null} offset={offset} limit={limit} onPage={(nextOffset, nextLimit) => move((s) => state.turnPage(s, nextOffset, nextLimit))} onSelect={select} scroll={tableScroll}
                actions={featureShown("keepAll") && (canAddAll || setShown || bulk?.key === setKey || blockedCause) && <span className="source-bulk__actions">
                  {/* Where rows cannot be placed there is nothing to keep: no button, and no sentence about one.
                      The cause is said once in this panel: above the rows when the row window already names it
                      (a view, a table without a key), otherwise here, where the action would be. */}
                  {blockedCause && <small className="source-limitation" data-placement-limit>{blockedCause}</small>}
                  {bulk && bulk.key === setKey ? <>
                    <span role="status" data-keeping style={{ fontVariantNumeric: "tabular-nums" }}>keeping… {bulk.reached.toLocaleString("en-US")}{bulk.total !== null ? ` of ${bulk.total.toLocaleString("en-US")}` : ""}</span>
                    <button type="button" onClick={stopBulk}>stop</button></>
                    : canAddAll && <button type="button" data-keep-all onClick={keepAll} disabled={!!bulk} style={{ fontVariantNumeric: "tabular-nums" }}>
                      keep all{setTotal !== null ? ` ${setTotal.toLocaleString("en-US")}` : ""}</button>}
                  {setShown && !(bulk?.key === setKey) && <button type="button" data-remove-set onClick={() => removeSet(setKey!)}>remove set</button>}
                </span>} /> : <p role="alert">read unavailable · {relation.reason}</p>}
              {featureShown("keepAll") && relation.read_status === "available" && search !== null && <div className="source-bulk">
                {bulk?.key === setKey && bulk.skipped ? <p className="source-note">{bulk.skipped} {bulk.skipped === 1 ? "row" : "rows"} without a verified key · not placed</p> : null}
                {!(bulk?.key === setKey) && dockOutcome && <BulkOutcomeNote outcome={dockOutcome} />}
              </div>}
            </div> : <div />}
          </Swap></div>}</div>
        </OverlayPanel>
        <OverlayPanel id="source-reader" title="reader" side="right" open={layout.reader.open} onToggle={(open) => open ? change(state.openReader) : dismissReader()} handleWhen="closed" width={layout.reader.width} onWidthChange={(size) => resizeDock("reader", size)} minWidth={SOURCE_DOCK_MIN} maxWidth={layout.reader.maxWidth} reserve={layout.left} flush>
          <Swap id={readerSubject} className="motion-swap--fill">
            <SourceReaderPanel title={readerTitle} titleIsData={!thingSubject && !observationSubject && !!readerTable} caption={readerCaption} captionIsData={!thingSubject && !!(observationSubject ? observation : handle && readerKey)} onClose={dismissReader} onBack={history.length > 0 ? () => goBack() : undefined} scroll={readerScroll} ready={readerReady} actions={readerActions}>{readerBody}</SourceReaderPanel>
          </Swap>
        </OverlayPanel>
      </>}
    </div>
  </main>;
}

export function SourceWorkspace() {
  const result = useSourceRead(sourceSession);
  return <OverlayChromeProvider>{result?.data ? <Workspace key={sourceContextKey(result.data)} context={result.data} /> : <main className="source-start" style={designVariables("light")}><h1>source</h1>{result?.error ? <Problem error={result.error} onRetry={result.retry} /> : <Loading />}</main>}</OverlayChromeProvider>;
}
